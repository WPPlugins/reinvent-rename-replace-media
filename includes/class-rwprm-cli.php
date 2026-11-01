<?php
/**
 * WP-CLI: wp rename-media <find|rename|bulk|undo>.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Rename media from the command line.
 */
class Rwprm_CLI {

	/**
	 * List files with names that don't help SEO, and the suggested names.
	 *
	 * ## EXAMPLES
	 *
	 *     wp rename-media find
	 *
	 * @return void
	 */
	public function find() {
		global $wpdb;
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- CLI report.
		$rows = $wpdb->get_results( $wpdb->prepare( "SELECT post_id, meta_value FROM {$wpdb->postmeta} WHERE meta_key = '_wp_attached_file' AND meta_value REGEXP %s ORDER BY post_id DESC", Rwprm_Names::sql_regexp() ), ARRAY_A );
		$out  = array();
		foreach ( $rows as $row ) {
			$sug   = Rwprm_Names::suggest( (int) $row['post_id'] );
			$out[] = array(
				'id'         => $row['post_id'],
				'file'       => wp_basename( $row['meta_value'] ),
				'problem'    => Rwprm_Names::problem( wp_basename( $row['meta_value'] ) ),
				'suggestion' => $sug['name'],
			);
		}
		WP_CLI\Utils\format_items( 'table', $out, array( 'id', 'file', 'problem', 'suggestion' ) );
	}

	/**
	 * Rename one item.
	 *
	 * ## OPTIONS
	 *
	 * <id>
	 * : Attachment ID.
	 *
	 * <name>
	 * : New name without extension.
	 *
	 * @param array $args Args.
	 * @return void
	 */
	public function rename( $args ) {
		$res = Rwprm_Renamer::rename( absint( $args[0] ), (string) $args[1] );
		if ( is_wp_error( $res ) ) {
			WP_CLI::error( $res->get_error_message() );
		}
		WP_CLI::success( $res['message'] );
	}

	/**
	 * Rename items with a pattern, e.g. "{post_title}-{counter}".
	 *
	 * ## OPTIONS
	 *
	 * <pattern>
	 * : Pattern with {title} {alt} {post_title} {name} {date} {year} {month} {counter} {site} {id}.
	 *
	 * <id>...
	 * : Attachment IDs.
	 *
	 * @param array $args Args.
	 * @return void
	 */
	public function bulk( $args ) {
		$pattern  = array_shift( $args );
		$progress = Rwprm_Jobs::start(
			array(
				'ids'     => array_map( 'absint', $args ),
				'pattern' => $pattern,
			),
			'cli'
		);
		while ( 'running' === $progress['status'] ) {
			$progress = Rwprm_Jobs::step( 20 );
		}
		$s = $progress['stats'];
		WP_CLI::success( sprintf( 'Renamed %d, skipped %d, failed %d; %d links updated.', isset( $s['renamed'] ) ? $s['renamed'] : 0, isset( $s['skipped'] ) ? $s['skipped'] : 0, isset( $s['failed'] ) ? $s['failed'] : 0, isset( $s['refs_updated'] ) ? $s['refs_updated'] : 0 ) );
	}

	/**
	 * Undo a change from the history.
	 *
	 * ## OPTIONS
	 *
	 * <history-id>
	 * : History ID (see the History screen).
	 *
	 * @param array $args Args.
	 * @return void
	 */
	public function undo( $args ) {
		$res = Rwprm_Renamer::undo( absint( $args[0] ) );
		if ( is_wp_error( $res ) ) {
			WP_CLI::error( $res->get_error_message() );
		}
		WP_CLI::success( 'Undone.' );
	}
}

WP_CLI::add_command( 'rename-media', 'Rwprm_CLI' );
