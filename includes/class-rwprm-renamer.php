<?php
/**
 * Rename one attachment safely, preview a rename, and undo.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Rename = plan → move all files (all or nothing) → update attachment data → update links → history.
 */
class Rwprm_Renamer {

	/**
	 * Whether an item is locked against renaming.
	 *
	 * @param int $id Attachment ID.
	 * @return bool
	 */
	public static function is_locked( $id ) {
		return (bool) get_post_meta( $id, RWPRM_LOCK_META, true );
	}

	/**
	 * Resolve the final stem for a wanted name without changing anything.
	 *
	 * @param int    $id   Attachment ID.
	 * @param string $name Wanted name (no extension).
	 * @return array{set:array,stem:string}|WP_Error
	 */
	private static function resolve( $id, $name ) {
		if ( 'attachment' !== get_post_type( $id ) ) {
			return new WP_Error( 'not_found', __( 'Media item not found.', 'reinvent-rename-replace-media' ) );
		}
		$clean = Rwprm_Names::clean( $name );
		if ( '' === $clean ) {
			return new WP_Error( 'empty_name', __( 'The new name is empty after removing characters that can\'t be used in file names.', 'reinvent-rename-replace-media' ) );
		}
		$set = Rwprm_Files::collect( $id );
		if ( is_wp_error( $set ) ) {
			return $set;
		}
		if ( $clean === $set['stem'] ) {
			return new WP_Error( 'same_name', __( 'That\'s already the file name.', 'reinvent-rename-replace-media' ) );
		}
		$stem = Rwprm_Files::free_stem( $set, $clean );
		if ( '' === $stem ) {
			return new WP_Error( 'no_free_name', __( 'Every variation of that name is already taken in this folder.', 'reinvent-rename-replace-media' ) );
		}
		return array(
			'set'  => $set,
			'stem' => $stem,
		);
	}

	/**
	 * What a rename would do.
	 *
	 * @param int    $id   Attachment ID.
	 * @param string $name Wanted name.
	 * @return array{id:int,from:string,to:string,ok:bool,problem:string}
	 */
	public static function preview( $id, $name ) {
		$from = wp_basename( (string) get_attached_file( $id, true ) );
		$out  = array(
			'id'      => (int) $id,
			'from'    => $from,
			'to'      => '',
			'ok'      => false,
			'problem' => '',
		);
		if ( self::is_locked( $id ) ) {
			$out['problem'] = __( 'Locked', 'reinvent-rename-replace-media' );
			return $out;
		}
		$res = self::resolve( $id, $name );
		if ( is_wp_error( $res ) ) {
			$out['problem'] = $res->get_error_message();
			return $out;
		}
		$map       = Rwprm_Files::plan( $res['set'], $res['stem'] );
		$out['to'] = isset( $map[ $from ] ) ? $map[ $from ] : $res['stem'] . '.' . pathinfo( $from, PATHINFO_EXTENSION );
		$out['ok'] = true;
		return $out;
	}

	/**
	 * Old → new paths (relative to uploads) for a planned rename, and the text that finds the rows mentioning the file.
	 *
	 * @param array                $set Rwprm_Files::collect() result.
	 * @param array<string,string> $map Old file name => new file name.
	 * @return array{pairs:array<string,string>,files:array,needle:string}
	 */
	private static function paths( $set, $map ) {
		$prefix = '' === $set['rel_dir'] ? '' : $set['rel_dir'] . '/';
		$pairs  = array();
		$files  = array();
		foreach ( $map as $from => $to ) {
			$pairs[ $prefix . $from ] = $prefix . $to;
			$files[]                  = array( $prefix . $from, $prefix . $to );
		}
		return array(
			'pairs'  => $pairs,
			'files'  => $files,
			'needle' => $prefix . $set['stem'],
		);
	}

	/**
	 * The links a rename would update, without changing anything.
	 *
	 * @param int    $id   Attachment ID.
	 * @param string $name Wanted name (no extension).
	 * @return array{updated:int,skipped:int,places:array<string,int[]>}|WP_Error Rows that would change (kind => IDs).
	 */
	public static function preview_references( $id, $name ) {
		if ( self::is_locked( $id ) ) {
			return new WP_Error( 'locked', __( 'This item is locked. Unlock it to rename it.', 'reinvent-rename-replace-media' ) );
		}
		$res = self::resolve( $id, $name );
		if ( is_wp_error( $res ) ) {
			return $res;
		}
		$paths = self::paths( $res['set'], Rwprm_Files::plan( $res['set'], $res['stem'] ) );
		$refs  = Rwprm_References::replace( $paths['pairs'], $paths['needle'], true );
		return array(
			'updated' => (int) $refs['updated'],
			'skipped' => (int) $refs['skipped'],
			'places'  => isset( $refs['places'] ) ? $refs['places'] : array(),
		);
	}

	/**
	 * Rename an attachment and everything that points to it.
	 *
	 * @param int    $id    Attachment ID.
	 * @param string $name  Wanted name (no extension).
	 * @param bool   $force Ignore the lock.
	 * @return array|WP_Error RenameResult.
	 */
	public static function rename( $id, $name, $force = false ) {
		if ( ! $force && self::is_locked( $id ) ) {
			return new WP_Error( 'locked', __( 'This item is locked. Unlock it to rename it.', 'reinvent-rename-replace-media' ) );
		}
		$res = self::resolve( $id, $name );
		if ( is_wp_error( $res ) ) {
			return $res;
		}
		$set  = $res['set'];
		$stem = $res['stem'];
		$map  = Rwprm_Files::plan( $set, $stem );
		$old  = Rwprm_Files::snapshot( $id );

		$moved = Rwprm_Files::move( $set['dir'], $set['dir'], $map );
		if ( is_wp_error( $moved ) ) {
			return $moved;
		}
		Rwprm_Files::rewrite_meta( $id, $map );

		if ( Rwprm_Settings::get( 'update_title' ) ) {
			global $wpdb;
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Title only, without firing save hooks mid-rename.
			$wpdb->update( $wpdb->posts, array( 'post_title' => ucfirst( str_replace( '-', ' ', $stem ) ) ), array( 'ID' => $id ) );
			clean_post_cache( $id );
		}

		$paths = self::paths( $set, $map );
		$files = $paths['files'];
		$refs  = array(
			'updated' => 0,
			'skipped' => 0,
		);
		if ( Rwprm_Settings::get( 'update_references' ) ) {
			$refs = Rwprm_References::replace( $paths['pairs'], $paths['needle'] );
		}

		$old_rel    = $old['attached_file'];
		$new_rel    = (string) get_post_meta( $id, '_wp_attached_file', true );
		$history_id = Rwprm_History::add(
			array(
				'attachment_id' => $id,
				'action'        => 'rename',
				'old_rel'       => $old_rel,
				'new_rel'       => $new_rel,
				'files'         => $files,
				'old_meta'      => $old,
				'new_meta'      => Rwprm_Files::snapshot( $id ),
				'refs_updated'  => $refs['updated'],
				'refs_skipped'  => $refs['skipped'],
			)
		);

		do_action( 'rwprm_renamed', $id, $old_rel, $new_rel, $history_id );

		return array(
			'history_id'   => $history_id,
			'id'           => (int) $id,
			'from'         => wp_basename( $old_rel ),
			'to'           => wp_basename( $new_rel ),
			'files'        => count( $files ),
			'refs_updated' => $refs['updated'],
			'refs_skipped' => $refs['skipped'],
			'message'      => self::message( wp_basename( $new_rel ), $refs ),
		);
	}

	/**
	 * Result sentence.
	 *
	 * @param string $to   New name.
	 * @param array  $refs Reference counts.
	 * @return string
	 */
	private static function message( $to, $refs ) {
		/* translators: 1: new file name, 2: number of places updated */
		$text = sprintf( _n( 'Renamed to %1$s and updated %2$d place that linked to it.', 'Renamed to %1$s and updated %2$d places that linked to it.', $refs['updated'], 'reinvent-rename-replace-media' ), $to, $refs['updated'] );
		if ( $refs['skipped'] ) {
			/* translators: %d: number of places */
			$text .= ' ' . sprintf( _n( '%d place couldn\'t be updated safely.', '%d places couldn\'t be updated safely.', $refs['skipped'], 'reinvent-rename-replace-media' ), $refs['skipped'] );
		}
		return $text;
	}

	/**
	 * Undo a rename or a replace.
	 *
	 * @param int $history_id History ID.
	 * @return true|WP_Error
	 */
	public static function undo( $history_id ) {
		$row = Rwprm_History::get( $history_id );
		if ( ! $row ) {
			return new WP_Error( 'not_found', __( 'That change isn\'t in the history.', 'reinvent-rename-replace-media' ) );
		}
		if ( ! Rwprm_History::can_undo( $row ) ) {
			return new WP_Error( 'cant_undo', __( 'This change can\'t be undone because it was undone already, the image was deleted, or a newer change came after it. Undo the newer change first.', 'reinvent-rename-replace-media' ) );
		}
		if ( 'replace' === $row['action'] ) {
			$done = Rwprm_Replacer::undo( $row );
			if ( is_wp_error( $done ) ) {
				return $done;
			}
			Rwprm_History::mark_undone( (int) $row['id'] );
			return true;
		}

		$id   = (int) $row['attachment_id'];
		$base = rwprm_uploads()['basedir'];
		// Move every renamed file back. All files of one attachment share a folder.
		$map = array();
		$dir = '';
		foreach ( $row['files'] as $pair ) {
			$dir                            = dirname( $base . '/' . $pair[1] );
			$map[ wp_basename( $pair[1] ) ] = wp_basename( $pair[0] );
		}
		foreach ( $map as $current => $previous ) {
			if ( ! file_exists( $dir . '/' . $current ) ) {
				/* translators: %s: file name */
				return new WP_Error( 'missing', sprintf( __( '"%s" is no longer there, so this rename can\'t be undone automatically.', 'reinvent-rename-replace-media' ), $current ) );
			}
		}
		$moved = Rwprm_Files::move( $dir, $dir, $map );
		if ( is_wp_error( $moved ) ) {
			return $moved;
		}
		Rwprm_Files::restore_snapshot( $id, $row['old_meta'] );

		if ( Rwprm_Settings::get( 'update_references' ) ) {
			$pairs = array();
			foreach ( $row['files'] as $pair ) {
				$pairs[ $pair[1] ] = $pair[0];
			}
			$rel_dir = dirname( $row['new_rel'] );
			$prefix  = '.' === $rel_dir ? '' : $rel_dir . '/';
			Rwprm_References::replace( $pairs, $prefix . Rwprm_Names::stem( wp_basename( $row['new_rel'] ) ) );
		}
		Rwprm_History::mark_undone( (int) $row['id'] );
		do_action( 'rwprm_undone', $id, (int) $row['id'] );
		return true;
	}
}
