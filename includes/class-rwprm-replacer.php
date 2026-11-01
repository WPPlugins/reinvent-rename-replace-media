<?php
/**
 * Replace the file of an attachment while keeping its ID, with undo.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Old files move to a private folder first (never deleted), so a failure or an undo
 * can always put them back.
 */
class Rwprm_Replacer {

	/**
	 * Private folder for replaced files: uploads/reinvent-rename-replace-media/replaced-<secret>/.
	 *
	 * @return string|WP_Error
	 */
	public static function dir() {
		$secret = get_option( RWPRM_OPTION_TRASH_SECRET );
		if ( ! $secret ) {
			$secret = strtolower( wp_generate_password( 12, false, false ) );
			update_option( RWPRM_OPTION_TRASH_SECRET, $secret, false );
		}
		$base = rwprm_uploads()['basedir'] . '/' . RWPRM_SLUG;
		$dir  = $base . '/replaced-' . $secret;
		if ( ( is_dir( $dir ) || wp_mkdir_p( $dir ) ) && wp_is_writable( $dir ) ) {
			self::protect( $base );
			self::protect( $dir );
			return $dir;
		}
		return new WP_Error( 'replaced_dir', __( 'The folder for replaced files can\'t be created. Check that the uploads folder is writable.', 'reinvent-rename-replace-media' ) );
	}

	/**
	 * Block web access to the folder.
	 *
	 * @param string $dir Folder.
	 * @return void
	 */
	private static function protect( $dir ) {
		$files = array(
			'.htaccess'  => "Require all denied\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n",
			'web.config' => '<?xml version="1.0"?><configuration><system.webServer><authorization><deny users="*" /></authorization></system.webServer></configuration>',
			'index.php'  => "<?php\n// Silence is golden.\n",
		);
		foreach ( $files as $name => $content ) {
			if ( ! file_exists( $dir . '/' . $name ) ) {
				file_put_contents( $dir . '/' . $name, $content ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents -- Small guard files in our own folder.
			}
		}
	}

	/**
	 * Size name => file name from attachment metadata, plus the full file.
	 *
	 * @param mixed $meta Metadata.
	 * @return array<string,string>
	 */
	private static function size_files( $meta ) {
		$out = array();
		if ( ! is_array( $meta ) ) {
			return $out;
		}
		if ( ! empty( $meta['file'] ) ) {
			$out['__full'] = wp_basename( $meta['file'] );
		}
		if ( ! empty( $meta['original_image'] ) ) {
			$out['__original'] = wp_basename( $meta['original_image'] );
		}
		foreach ( isset( $meta['sizes'] ) && is_array( $meta['sizes'] ) ? $meta['sizes'] : array() as $name => $size ) {
			if ( ! empty( $size['file'] ) ) {
				$out[ $name ] = wp_basename( $size['file'] );
			}
		}
		return $out;
	}

	/**
	 * Replace an attachment's file.
	 *
	 * @param int    $id        Attachment ID.
	 * @param string $tmp       Uploaded temporary file.
	 * @param string $orig_name Uploaded file name.
	 * @param string $mode      keep_name|new_name.
	 * @return array|WP_Error RenameResult.
	 */
	public static function replace( $id, $tmp, $orig_name, $mode = 'keep_name' ) {
		if ( 'attachment' !== get_post_type( $id ) ) {
			return new WP_Error( 'not_found', __( 'Media item not found.', 'reinvent-rename-replace-media' ) );
		}
		if ( ! is_file( $tmp ) ) {
			return new WP_Error( 'no_upload', __( 'No file was uploaded.', 'reinvent-rename-replace-media' ) );
		}
		$check = wp_check_filetype_and_ext( $tmp, $orig_name );
		if ( empty( $check['type'] ) || empty( $check['ext'] ) ) {
			return new WP_Error( 'bad_type', __( 'This file type isn\'t allowed on your site.', 'reinvent-rename-replace-media' ) );
		}
		$set = Rwprm_Files::collect( $id );
		if ( is_wp_error( $set ) ) {
			return $set;
		}
		$old_mime = (string) get_post_mime_type( $id );
		if ( 'keep_name' === $mode && $check['type'] !== $old_mime ) {
			/* translators: 1: old type, 2: new type */
			return new WP_Error( 'type_mismatch', sprintf( __( 'To keep the same file name, the new file must be the same type (%1$s, not %2$s). Choose "Use the new file\'s name" instead.', 'reinvent-rename-replace-media' ), $old_mime, $check['type'] ) );
		}
		$store = self::dir();
		if ( is_wp_error( $store ) ) {
			return $store;
		}

		$old      = Rwprm_Files::snapshot( $id );
		$old_meta = $old['metadata'];
		$folder   = gmdate( 'Ymd-His' ) . '-' . $id;
		if ( ! wp_mkdir_p( $store . '/' . $folder ) ) {
			return new WP_Error( 'replaced_dir', __( 'The folder for replaced files can\'t be created. Check that the uploads folder is writable.', 'reinvent-rename-replace-media' ) );
		}

		// 1. Move the current files out of the way.
		$map = array_combine( $set['files'], $set['files'] );
		$out = Rwprm_Files::move( $set['dir'], $store . '/' . $folder, $map );
		if ( is_wp_error( $out ) ) {
			return $out;
		}
		$prefix = '' === $set['rel_dir'] ? '' : $set['rel_dir'] . '/';
		$trash  = array();
		foreach ( $set['files'] as $name ) {
			$trash[] = array( $folder . '/' . $name, $prefix . $name );
		}

		// 2. Put the new file in place.
		if ( 'keep_name' === $mode ) {
			$target_name = $set['stem'] . '.' . pathinfo( ! empty( $old_meta['original_image'] ) ? $old_meta['original_image'] : $old['attached_file'], PATHINFO_EXTENSION );
		} else {
			$stem        = Rwprm_Names::clean( pathinfo( $orig_name, PATHINFO_FILENAME ) );
			$stem        = '' === $stem ? $set['stem'] : $stem;
			$target_name = wp_unique_filename( $set['dir'], $stem . '.' . strtolower( $check['ext'] ) );
		}
		$target = $set['dir'] . '/' . $target_name;
		if ( ! @copy( $tmp, $target ) ) { // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged -- Failure handled: old files go back.
			Rwprm_Files::move( $store . '/' . $folder, $set['dir'], $map );
			return new WP_Error( 'copy_failed', __( 'The new file couldn\'t be saved, so nothing was changed. Check folder permissions.', 'reinvent-rename-replace-media' ) );
		}

		// 3. New attachment data and sizes.
		global $wpdb;
		delete_post_meta( $id, '_wp_attachment_backup_sizes' );
		update_attached_file( $id, $target );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Type and modified date only, without save hooks.
		$wpdb->update(
			$wpdb->posts,
			array(
				'post_mime_type'    => $check['type'],
				'post_modified'     => current_time( 'mysql' ),
				'post_modified_gmt' => current_time( 'mysql', true ),
			),
			array( 'ID' => $id )
		);
		clean_post_cache( $id );
		require_once ABSPATH . 'wp-admin/includes/image.php';
		$meta = wp_generate_attachment_metadata( $id, $target );
		wp_update_attachment_metadata( $id, $meta );

		// 4. Links: old files → the matching new size (or the full file when that size no longer exists).
		$new_meta  = wp_get_attachment_metadata( $id );
		$old_sizes = self::size_files( $old_meta );
		$new_sizes = self::size_files( $new_meta );
		$new_full  = wp_basename( (string) get_attached_file( $id, true ) );
		$pairs     = array();
		$files     = array();
		foreach ( $old_sizes as $size => $name ) {
			$to = isset( $new_sizes[ $size ] ) ? $new_sizes[ $size ] : $new_full;
			if ( '__original' === $size && ! isset( $new_sizes['__original'] ) ) {
				$to = $new_full;
			}
			$pairs[ $prefix . $name ] = $prefix . $to;
			$files[]                  = array( $prefix . $name, $prefix . $to );
		}
		$refs = array(
			'updated' => 0,
			'skipped' => 0,
		);
		if ( Rwprm_Settings::get( 'update_references' ) ) {
			$refs = Rwprm_References::replace( $pairs, $prefix . $set['stem'] );
		} else {
			Rwprm_References::purge_page_caches();
		}

		$history_id = Rwprm_History::add(
			array(
				'attachment_id' => $id,
				'action'        => 'replace',
				'old_rel'       => $old['attached_file'],
				'new_rel'       => (string) get_post_meta( $id, '_wp_attached_file', true ),
				'files'         => $files,
				'old_meta'      => $old,
				'new_meta'      => Rwprm_Files::snapshot( $id ),
				'trash'         => $trash,
				'refs_updated'  => $refs['updated'],
				'refs_skipped'  => $refs['skipped'],
			)
		);
		do_action( 'rwprm_replaced', $id, $history_id );

		return array(
			'history_id'   => $history_id,
			'id'           => (int) $id,
			'from'         => wp_basename( $old['attached_file'] ),
			'to'           => $new_full,
			'files'        => count( $files ),
			'refs_updated' => $refs['updated'],
			'refs_skipped' => $refs['skipped'],
			/* translators: %s: file name */
			'message'      => sprintf( __( 'File replaced. It\'s now %s.', 'reinvent-rename-replace-media' ), $new_full ),
		);
	}

	/**
	 * Undo a replace: set the new files aside and bring the old ones back.
	 *
	 * @param array $row History row (decoded).
	 * @return true|WP_Error
	 */
	public static function undo( $row ) {
		$id    = (int) $row['attachment_id'];
		$store = self::dir();
		if ( is_wp_error( $store ) ) {
			return $store;
		}
		$base = rwprm_uploads()['basedir'];
		foreach ( $row['trash'] as $pair ) {
			if ( ! is_file( $store . '/' . $pair[0] ) ) {
				/* translators: %s: file name */
				return new WP_Error( 'missing', sprintf( __( 'The old file "%s" is no longer stored, so this replace can\'t be undone.', 'reinvent-rename-replace-media' ), wp_basename( $pair[1] ) ) );
			}
		}
		// Never overwrite: an old name may have been taken by another file since the replace.
		$set  = Rwprm_Files::collect( $id );
		$mine = is_wp_error( $set ) ? array() : array_map(
			function ( $name ) use ( $set ) {
				return $set['dir'] . '/' . $name;
			},
			$set['files']
		);
		foreach ( $row['trash'] as $pair ) {
			$to = wp_normalize_path( $base . '/' . $pair[1] );
			if ( file_exists( $to ) && ! in_array( $to, $mine, true ) ) {
				/* translators: %s: file name */
				return new WP_Error( 'name_taken', sprintf( __( 'Another file is now called "%s", so this replace can\'t be undone without overwriting it.', 'reinvent-rename-replace-media' ), wp_basename( $pair[1] ) ) );
			}
		}
		// Set the current (new) files aside.
		if ( ! is_wp_error( $set ) ) {
			$aside = gmdate( 'Ymd-His' ) . '-' . $id . '-undone';
			wp_mkdir_p( $store . '/' . $aside );
			$moved = Rwprm_Files::move( $set['dir'], $store . '/' . $aside, array_combine( $set['files'], $set['files'] ) );
			if ( is_wp_error( $moved ) ) {
				return $moved;
			}
		}
		// Bring the old files back.
		foreach ( $row['trash'] as $pair ) {
			$to = $base . '/' . $pair[1];
			wp_mkdir_p( dirname( $to ) );
			if ( ! file_exists( $to ) ) {
				@rename( $store . '/' . $pair[0], $to ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged, WordPress.WP.AlternativeFunctions.rename_rename -- Restoring our own files.
			}
		}
		Rwprm_Files::restore_snapshot( $id, $row['old_meta'] );
		if ( Rwprm_Settings::get( 'update_references' ) ) {
			// Several old sizes may point at one new file; the full-size file (listed first) wins.
			$pairs = array();
			foreach ( $row['files'] as $pair ) {
				if ( ! isset( $pairs[ $pair[1] ] ) ) {
					$pairs[ $pair[1] ] = $pair[0];
				}
			}
			$rel_dir = dirname( $row['new_rel'] );
			$prefix  = '.' === $rel_dir ? '' : $rel_dir . '/';
			Rwprm_References::replace( $pairs, $prefix . Rwprm_Names::stem( wp_basename( $row['new_rel'] ) ) );
		} else {
			Rwprm_References::purge_page_caches();
		}
		return true;
	}
}
