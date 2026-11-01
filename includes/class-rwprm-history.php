<?php
/**
 * History of renames and replaces, used for undo and redirects.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Rows in rwprm_history and rwprm_moves.
 */
class Rwprm_History {

	/**
	 * Record a change and its old → new paths.
	 *
	 * @param array $row {attachment_id, action, old_rel, new_rel, files, old_meta, new_meta, trash, refs_updated, refs_skipped}.
	 * @return int History ID.
	 */
	public static function add( $row ) {
		global $wpdb;
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Plugin's own table.
		$wpdb->insert(
			Rwprm_DB::table( 'history' ),
			array(
				'attachment_id' => (int) $row['attachment_id'],
				'action'        => $row['action'],
				'old_rel'       => $row['old_rel'],
				'new_rel'       => $row['new_rel'],
				'files'         => wp_json_encode( $row['files'] ),
				'old_meta'      => wp_json_encode( $row['old_meta'] ),
				'new_meta'      => wp_json_encode( $row['new_meta'] ),
				'trash'         => wp_json_encode( isset( $row['trash'] ) ? $row['trash'] : array() ),
				'refs_updated'  => (int) $row['refs_updated'],
				'refs_skipped'  => (int) $row['refs_skipped'],
				'user_id'       => get_current_user_id(),
				'created_at'    => current_time( 'mysql', true ),
			),
			array( '%d', '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%d', '%d', '%d', '%s' )
		);
		$id = (int) $wpdb->insert_id;
		foreach ( $row['files'] as $pair ) {
			if ( $pair[0] === $pair[1] ) {
				continue;
			}
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Plugin's own table.
			$wpdb->insert(
				Rwprm_DB::table( 'moves' ),
				array(
					'history_id' => $id,
					'old_hash'   => md5( $pair[0] ),
					'old_rel'    => $pair[0],
					'new_rel'    => $pair[1],
				),
				array( '%d', '%s', '%s', '%s' )
			);
		}
		return $id;
	}

	/**
	 * One row with JSON fields decoded.
	 *
	 * @param int $id History ID.
	 * @return array|null
	 */
	public static function get( $id ) {
		global $wpdb;
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Plugin's own table.
		$row = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM %i WHERE id = %d', Rwprm_DB::table( 'history' ), $id ), ARRAY_A );
		if ( ! $row ) {
			return null;
		}
		foreach ( array( 'files', 'old_meta', 'new_meta', 'trash' ) as $key ) {
			$row[ $key ] = $row[ $key ] ? json_decode( $row[ $key ], true ) : array();
		}
		return $row;
	}

	/**
	 * Only the newest change of an attachment can be undone (older ones depend on it).
	 *
	 * @param array $row History row.
	 * @return bool
	 */
	public static function can_undo( $row ) {
		global $wpdb;
		if ( ! empty( $row['undone_at'] ) || ! get_post( (int) $row['attachment_id'] ) ) {
			return false;
		}
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Plugin's own table.
		$newer = $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM %i WHERE attachment_id = %d AND id > %d AND undone_at IS NULL LIMIT 1', Rwprm_DB::table( 'history' ), $row['attachment_id'], $row['id'] ) );
		return ! $newer;
	}

	/**
	 * Mark undone and drop its redirects.
	 *
	 * @param int $id History ID.
	 * @return void
	 */
	public static function mark_undone( $id ) {
		global $wpdb;
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Plugin's own table.
		$wpdb->update( Rwprm_DB::table( 'history' ), array( 'undone_at' => current_time( 'mysql', true ) ), array( 'id' => $id ) );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Plugin's own table.
		$wpdb->delete( Rwprm_DB::table( 'moves' ), array( 'history_id' => $id ), array( '%d' ) );
	}

	/**
	 * Where an old relative path lives now (follows chains of renames).
	 *
	 * @param string $rel Old path relative to uploads.
	 * @return string New relative path, or ''.
	 */
	public static function resolve( $rel ) {
		global $wpdb;
		$seen = array();
		$to   = '';
		for ( $i = 0; $i < 8; $i++ ) {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Lookup on a 404, indexed by hash.
			$next = $wpdb->get_var( $wpdb->prepare( 'SELECT new_rel FROM %i WHERE old_hash = %s AND old_rel = %s ORDER BY id DESC LIMIT 1', Rwprm_DB::table( 'moves' ), md5( $rel ), $rel ) );
			if ( ! $next || isset( $seen[ $next ] ) ) {
				break;
			}
			$seen[ $next ] = true;
			$to            = $next;
			$rel           = $next;
		}
		return $to;
	}

	/**
	 * Counts for the dashboard.
	 *
	 * @return array{count:int,redirects:int}
	 */
	public static function counts() {
		global $wpdb;
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Plugin's own table.
		$count = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM %i', Rwprm_DB::table( 'history' ) ) );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Plugin's own table.
		$moves = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM %i', Rwprm_DB::table( 'moves' ) ) );
		return array(
			'count'     => $count,
			'redirects' => $moves,
		);
	}

	/**
	 * Row for the admin.
	 *
	 * @param array $row History row (decoded).
	 * @return array
	 */
	public static function format( $row ) {
		$attachment = (int) $row['attachment_id'];
		return array(
			'id'            => (int) $row['id'],
			'attachment_id' => $attachment,
			'title'         => get_post( $attachment ) ? get_the_title( $attachment ) : __( '(deleted)', 'reinvent-rename-replace-media' ),
			'action'        => $row['action'],
			'from'          => wp_basename( $row['old_rel'] ),
			'to'            => wp_basename( $row['new_rel'] ),
			'files'         => is_array( $row['files'] ) ? count( $row['files'] ) : 0,
			'refs_updated'  => (int) $row['refs_updated'],
			'refs_skipped'  => (int) $row['refs_skipped'],
			'created_at'    => gmdate( 'c', (int) strtotime( $row['created_at'] . ' UTC' ) ),
			'undone_at'     => $row['undone_at'] ? gmdate( 'c', (int) strtotime( $row['undone_at'] . ' UTC' ) ) : null,
			'can_undo'      => self::can_undo( $row ),
			'edit_url'      => (string) get_edit_post_link( $attachment, 'raw' ),
		);
	}

	/**
	 * Paged list, newest first.
	 *
	 * @param int    $page     Page.
	 * @param int    $per_page Per page.
	 * @param string $search   File name search.
	 * @return array
	 */
	public static function query( $page = 1, $per_page = 30, $search = '' ) {
		global $wpdb;
		$table    = Rwprm_DB::table( 'history' );
		$page     = max( 1, (int) $page );
		$per_page = max( 1, min( 100, (int) $per_page ) );
		$like     = '%' . $wpdb->esc_like( (string) $search ) . '%';
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Plugin's own table.
		$total = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM %i WHERE old_rel LIKE %s OR new_rel LIKE %s', $table, $like, $like ) );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Plugin's own table.
		$ids   = $wpdb->get_col( $wpdb->prepare( 'SELECT id FROM %i WHERE old_rel LIKE %s OR new_rel LIKE %s ORDER BY id DESC LIMIT %d OFFSET %d', $table, $like, $like, $per_page, ( $page - 1 ) * $per_page ) );
		$items = array();
		foreach ( $ids as $id ) {
			$row = self::get( (int) $id );
			if ( $row ) {
				$items[] = self::format( $row );
			}
		}
		return array(
			'items'    => $items,
			'total'    => $total,
			'page'     => $page,
			'per_page' => $per_page,
		);
	}

	/**
	 * Newest entry, for the dashboard.
	 *
	 * @return array|null
	 */
	public static function last() {
		global $wpdb;
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Plugin's own table.
		$id  = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT id FROM %i ORDER BY id DESC LIMIT 1', Rwprm_DB::table( 'history' ) ) );
		$row = $id ? self::get( $id ) : null;
		return $row ? self::format( $row ) : null;
	}
}
