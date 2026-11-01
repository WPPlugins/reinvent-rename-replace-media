<?php
/**
 * The files of one attachment: finding them, planning new names, moving them safely.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Files and attachment data on disk and in the database.
 */
class Rwprm_Files {

	/**
	 * Every file that belongs to an attachment.
	 *
	 * Uses the attachment data (original, scaled copy, sizes, image-editor backups) plus
	 * files on disk that follow the same name (WebP/AVIF copies, retina @2x, older sizes).
	 *
	 * @param int $id Attachment ID.
	 * @return array{dir:string,rel_dir:string,stem:string,files:string[]}|WP_Error
	 */
	public static function collect( $id ) {
		$attached = (string) get_attached_file( $id, true );
		if ( '' === $attached ) {
			return new WP_Error( 'no_file', __( 'This item has no file.', 'reinvent-rename-replace-media' ) );
		}
		$attached = wp_normalize_path( $attached );
		$rel      = rwprm_rel_path( $attached );
		if ( '' === $rel ) {
			return new WP_Error( 'outside_uploads', __( 'This file is outside the uploads folder, so it can\'t be renamed here.', 'reinvent-rename-replace-media' ) );
		}
		$dir     = dirname( $attached );
		$rel_dir = dirname( $rel );
		$rel_dir = '.' === $rel_dir ? '' : $rel_dir;
		$meta    = wp_get_attachment_metadata( $id );
		$meta    = is_array( $meta ) ? $meta : array();
		$backups = get_post_meta( $id, '_wp_attachment_backup_sizes', true );

		$names = array( wp_basename( $attached ) );
		if ( ! empty( $meta['original_image'] ) ) {
			$names[] = wp_basename( $meta['original_image'] );
		}
		foreach ( isset( $meta['sizes'] ) && is_array( $meta['sizes'] ) ? $meta['sizes'] : array() as $size ) {
			if ( ! empty( $size['file'] ) ) {
				$names[] = wp_basename( $size['file'] );
			}
		}
		foreach ( is_array( $backups ) ? $backups : array() as $size ) {
			if ( ! empty( $size['file'] ) ) {
				$names[] = wp_basename( $size['file'] );
			}
		}

		$stem = Rwprm_Names::stem( ! empty( $meta['original_image'] ) ? $meta['original_image'] : wp_basename( $attached ) );
		// Copies made by optimizers and other plugins that follow the same name.
		$pattern = '/^' . preg_quote( $stem, '/' ) . '(-scaled|-rotated)?(-e\d{10,})?(-\d+x\d+)?(@2x)?\.[a-z0-9]{2,5}(\.(webp|avif))?$/i';
		foreach ( (array) glob( $dir . '/' . str_replace( array( '*', '?', '[' ), array( '\*', '\?', '\[' ), $stem ) . '*' ) as $path ) {
			$base = wp_basename( $path );
			if ( preg_match( $pattern, $base ) ) {
				$names[] = $base;
			}
		}

		$files = array();
		foreach ( array_unique( $names ) as $name ) {
			if ( is_file( $dir . '/' . $name ) ) {
				$files[] = $name;
			}
		}
		return array(
			'dir'     => $dir,
			'rel_dir' => $rel_dir,
			'stem'    => $stem,
			'files'   => $files,
		);
	}

	/**
	 * Old → new file names for a new stem. Files that don't start with the stem keep their name.
	 *
	 * @param array  $set      From collect().
	 * @param string $new_stem New stem.
	 * @return array<string,string> Basename map.
	 */
	public static function plan( $set, $new_stem ) {
		$map = array();
		$len = strlen( $set['stem'] );
		foreach ( $set['files'] as $name ) {
			if ( 0 === strpos( $name, $set['stem'] ) ) {
				$map[ $name ] = $new_stem . substr( $name, $len );
			}
		}
		return $map;
	}

	/**
	 * First free stem: the wanted one, or with -2, -3… when any planned file already exists.
	 *
	 * @param array  $set  From collect().
	 * @param string $stem Wanted stem.
	 * @return string '' when nothing free is found.
	 */
	public static function free_stem( $set, $stem ) {
		for ( $i = 1; $i <= 50; $i++ ) {
			$candidate = 1 === $i ? $stem : $stem . '-' . $i;
			// Same name or a case-only change: the "existing" files are this item's own, unless the
			// file system tells the names apart and another file already has the new name.
			if ( strtolower( $candidate ) === strtolower( $set['stem'] ) ) {
				if ( ! self::case_clash( $set, $candidate ) ) {
					return $candidate;
				}
				continue;
			}
			$clash = false;
			foreach ( self::plan( $set, $candidate ) as $new ) {
				if ( file_exists( $set['dir'] . '/' . $new ) ) {
					$clash = true;
					break;
				}
			}
			if ( ! $clash && ! self::stem_taken( $set['rel_dir'], $candidate ) ) {
				return $candidate;
			}
		}
		return '';
	}

	/**
	 * Whether a case-only rename would land on a different file that already exists with
	 * exactly the new name (possible on case-sensitive file systems such as Linux).
	 *
	 * @param array  $set  From collect().
	 * @param string $stem New stem that differs from the current one only in case.
	 * @return bool
	 */
	private static function case_clash( $set, $stem ) {
		$entries = (array) scandir( $set['dir'] );
		foreach ( self::plan( $set, $stem ) as $old => $new ) {
			if ( $new !== $old && in_array( $new, $entries, true ) && ! in_array( $new, $set['files'], true ) ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Whether another attachment already uses this stem in the same folder.
	 *
	 * @param string $rel_dir Folder relative to uploads.
	 * @param string $stem    Stem.
	 * @return bool
	 */
	private static function stem_taken( $rel_dir, $stem ) {
		global $wpdb;
		$prefix = ( '' === $rel_dir ? '' : $rel_dir . '/' ) . $stem;
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Live check before renaming.
		return (bool) $wpdb->get_var( $wpdb->prepare( "SELECT meta_id FROM {$wpdb->postmeta} WHERE meta_key = '_wp_attached_file' AND meta_value LIKE %s LIMIT 1", $wpdb->esc_like( $prefix ) . '.%' ) );
	}

	/**
	 * Move files; on any failure, move back the ones already moved.
	 *
	 * @param string               $from_dir Source folder.
	 * @param string               $to_dir   Target folder.
	 * @param array<string,string> $map      Basename map (old => new).
	 * @return true|WP_Error
	 */
	public static function move( $from_dir, $to_dir, $map ) {
		$done = array();
		foreach ( $map as $old => $new ) {
			$from = $from_dir . '/' . $old;
			$to   = $to_dir . '/' . $new;
			if ( $from === $to ) {
				continue;
			}
			$case_only = strtolower( $from ) === strtolower( $to );
			if ( $case_only ) {
				// Never overwrite: where names are case-sensitive, a different file may already have the new name.
				$ok = ! in_array( $new, (array) scandir( $to_dir ), true );
				if ( $ok ) {
					// Case-insensitive file systems (macOS, Windows) need a detour through a free temporary name.
					$tmp = $to . '.rwprm-tmp-' . wp_generate_password( 8, false, false );
					$ok  = ! file_exists( $tmp ) && @rename( $from, $tmp ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged, WordPress.WP.AlternativeFunctions.rename_rename -- Moving within the server; failure handled below.
					if ( $ok && ! @rename( $tmp, $to ) ) { // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged, WordPress.WP.AlternativeFunctions.rename_rename -- Moving within the server; failure handled below.
						@rename( $tmp, $from ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged, WordPress.WP.AlternativeFunctions.rename_rename -- Rolling back this file.
						$ok = false;
					}
				}
			} else {
				$ok = ! file_exists( $to ) && @rename( $from, $to ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged, WordPress.WP.AlternativeFunctions.rename_rename -- Moving within the server; failure handled below.
			}
			if ( ! $ok ) {
				foreach ( array_reverse( $done, true ) as $back_from => $back_to ) {
					@rename( $back_to, $back_from ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged, WordPress.WP.AlternativeFunctions.rename_rename -- Rolling back.
				}
				/* translators: %s: file name */
				return new WP_Error( 'move_failed', sprintf( __( '"%s" couldn\'t be moved, so nothing was changed. Check folder permissions.', 'reinvent-rename-replace-media' ), $old ) );
			}
			$done[ $from ] = $to;
		}
		return true;
	}

	/**
	 * Everything about an attachment that a rename or replace changes, to restore it later.
	 *
	 * @param int $id Attachment ID.
	 * @return array
	 */
	public static function snapshot( $id ) {
		$post = get_post( $id );
		return array(
			'attached_file' => (string) get_post_meta( $id, '_wp_attached_file', true ),
			'metadata'      => get_post_meta( $id, '_wp_attachment_metadata', true ),
			'backup_sizes'  => get_post_meta( $id, '_wp_attachment_backup_sizes', true ),
			'mime'          => $post ? $post->post_mime_type : '',
			'title'         => $post ? $post->post_title : '',
		);
	}

	/**
	 * Put back a snapshot.
	 *
	 * @param int   $id   Attachment ID.
	 * @param array $snap From snapshot().
	 * @return void
	 */
	public static function restore_snapshot( $id, $snap ) {
		global $wpdb;
		update_post_meta( $id, '_wp_attached_file', $snap['attached_file'] );
		update_post_meta( $id, '_wp_attachment_metadata', $snap['metadata'] );
		if ( empty( $snap['backup_sizes'] ) ) {
			delete_post_meta( $id, '_wp_attachment_backup_sizes' );
		} else {
			update_post_meta( $id, '_wp_attachment_backup_sizes', $snap['backup_sizes'] );
		}
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Restoring two columns without firing save hooks.
		$wpdb->update(
			$wpdb->posts,
			array(
				'post_mime_type' => $snap['mime'],
				'post_title'     => $snap['title'],
			),
			array( 'ID' => $id )
		);
		clean_post_cache( $id );
	}

	/**
	 * Point the attachment data at renamed files.
	 *
	 * @param int                  $id  Attachment ID.
	 * @param array<string,string> $map Basename map (old => new).
	 * @return void
	 */
	public static function rewrite_meta( $id, $map ) {
		$swap     = function ( $name ) use ( $map ) {
			$base = wp_basename( (string) $name );
			if ( ! isset( $map[ $base ] ) ) {
				return $name;
			}
			$dir = dirname( (string) $name );
			return ( '.' === $dir || '' === $dir ) ? $map[ $base ] : $dir . '/' . $map[ $base ];
		};
		$attached = (string) get_post_meta( $id, '_wp_attached_file', true );
		update_post_meta( $id, '_wp_attached_file', $swap( $attached ) );

		$meta = wp_get_attachment_metadata( $id );
		if ( is_array( $meta ) ) {
			if ( ! empty( $meta['file'] ) ) {
				$meta['file'] = $swap( $meta['file'] );
			}
			if ( ! empty( $meta['original_image'] ) ) {
				$meta['original_image'] = $swap( $meta['original_image'] );
			}
			foreach ( isset( $meta['sizes'] ) && is_array( $meta['sizes'] ) ? $meta['sizes'] : array() as $key => $size ) {
				if ( ! empty( $size['file'] ) ) {
					$meta['sizes'][ $key ]['file'] = $swap( $size['file'] );
				}
			}
			wp_update_attachment_metadata( $id, $meta );
		}

		$backups = get_post_meta( $id, '_wp_attachment_backup_sizes', true );
		if ( is_array( $backups ) ) {
			foreach ( $backups as $key => $size ) {
				if ( ! empty( $size['file'] ) ) {
					$backups[ $key ]['file'] = $swap( $size['file'] );
				}
			}
			update_post_meta( $id, '_wp_attachment_backup_sizes', $backups );
		}
		clean_post_cache( $id );
	}

	/**
	 * Total bytes of a set of files.
	 *
	 * @param string   $dir   Folder.
	 * @param string[] $names File names.
	 * @return int
	 */
	public static function bytes( $dir, $names ) {
		$total = 0;
		foreach ( $names as $name ) {
			$total += is_file( $dir . '/' . $name ) ? (int) filesize( $dir . '/' . $name ) : 0;
		}
		return $total;
	}
}
