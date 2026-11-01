<?php
/**
 * REST API used by the React admin. Every route requires manage_options.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * REST routes under rwprm/v1.
 */
class Rwprm_Rest {

	/**
	 * Hooks.
	 *
	 * @return void
	 */
	public static function init() {
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
	}

	/**
	 * Only administrators may use the plugin.
	 *
	 * @return bool
	 */
	public static function can_manage() {
		/**
		 * Filter the capability needed to use Rename & Replace Media.
		 *
		 * @param string $capability Capability.
		 */
		return current_user_can( apply_filters( 'rwprm_capability', 'manage_options' ) );
	}

	/**
	 * Register routes.
	 *
	 * @return void
	 */
	public static function routes() {
		$routes = array(
			array( '/settings', 'GET', 'get_settings' ),
			array( '/settings', 'POST', 'save_settings' ),
			array( '/status', 'GET', 'status' ),
			array( '/media', 'GET', 'media' ),
			array( '/preview', 'POST', 'preview' ),
			array( '/rename', 'POST', 'rename' ),
			array( '/job/start', 'POST', 'job_start' ),
			array( '/job/step', 'POST', 'job_step' ),
			array( '/job/cancel', 'POST', 'job_cancel' ),
			array( '/lock', 'POST', 'lock' ),
			array( '/replace', 'POST', 'replace' ),
			array( '/history', 'GET', 'history' ),
			array( '/history/undo', 'POST', 'undo' ),
			array( '/errors', 'GET', 'errors' ),
			array( '/errors', 'POST', 'errors_add' ),
			array( '/errors/clear', 'POST', 'errors_clear' ),
			array( '/reset', 'POST', 'reset' ),
		);
		foreach ( $routes as $route ) {
			register_rest_route(
				RWPRM_REST_NS,
				$route[0],
				array(
					'methods'             => $route[1],
					'callback'            => array( __CLASS__, $route[2] ),
					'permission_callback' => array( __CLASS__, 'can_manage' ),
				)
			);
		}
	}

	/**
	 * GET /settings
	 *
	 * @return WP_REST_Response
	 */
	public static function get_settings() {
		return rwprm_ok( Rwprm_Settings::all() );
	}

	/**
	 * POST /settings { settings, replace_existing }
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function save_settings( WP_REST_Request $request ) {
		$settings = $request->get_param( 'settings' );
		if ( ! is_array( $settings ) ) {
			return rwprm_fail( __( 'No settings were sent.', 'reinvent-rename-replace-media' ) );
		}
		$result = Rwprm_Settings::save( $settings, rest_sanitize_boolean( $request->get_param( 'replace_existing' ) ) );
		return rwprm_ok( $result['settings'], __( 'Settings saved.', 'reinvent-rename-replace-media' ) );
	}

	/**
	 * Counts by filter for the media list and dashboard.
	 *
	 * @param string $type   image|document|all.
	 * @param string $search Search text.
	 * @return array{all:int,needs_name:int,locked:int}
	 */
	private static function counts( $type = 'all', $search = '' ) {
		$out = array();
		foreach ( array( 'all', 'needs_name', 'locked' ) as $filter ) {
			$out[ $filter ] = self::query_ids( $filter, $type, $search, 0, 0, true );
		}
		return $out;
	}

	/**
	 * Media IDs (or their count) for the list filters.
	 *
	 * @param string $filter   all|needs_name|locked.
	 * @param string $type     image|document|all.
	 * @param string $search   Search text.
	 * @param int    $limit    Limit.
	 * @param int    $offset   Offset.
	 * @param bool   $count    Return the count instead.
	 * @return int[]|int
	 */
	private static function query_ids( $filter, $type, $search, $limit, $offset, $count = false ) {
		global $wpdb;
		$select = $count ? 'COUNT(*)' : 'p.ID';
		$mime   = 'image' === $type ? 'image/%' : ( 'document' === $type ? 'application/%' : '%' );
		$regexp = 'needs_name' === $filter ? Rwprm_Names::sql_regexp() : '.';
		$locked = 'locked' === $filter ? 1 : 0;
		$like   = '%' . $wpdb->esc_like( (string) $search ) . '%';
		$limit  = $count ? 1 : max( 1, $limit );
		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- $select is one of two fixed expressions; everything else is a placeholder.
		$sql = $wpdb->prepare(
			"SELECT {$select} FROM %i p INNER JOIN %i f ON f.post_id = p.ID AND f.meta_key = '_wp_attached_file'
			WHERE p.post_type = 'attachment' AND p.post_mime_type LIKE %s AND f.meta_value REGEXP %s
			AND ( %d = 0 OR EXISTS ( SELECT 1 FROM %i l WHERE l.post_id = p.ID AND l.meta_key = %s AND l.meta_value = '1' ) )
			AND ( p.post_title LIKE %s OR f.meta_value LIKE %s )",
			$wpdb->posts,
			$wpdb->postmeta,
			$mime,
			$regexp,
			$locked,
			$wpdb->postmeta,
			RWPRM_LOCK_META,
			$like,
			$like
		);
		if ( $count ) {
			$value = (int) $wpdb->get_var( $sql ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared -- Prepared above.
			// phpcs:enable
			return $value;
		}
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.PreparedSQL.NotPrepared -- Prepared above, paging added with prepare.
		return array_map( 'intval', $wpdb->get_col( $sql . $wpdb->prepare( ' ORDER BY p.ID DESC LIMIT %d OFFSET %d', $limit, $offset ) ) );
	}

	/**
	 * One item for the list.
	 *
	 * @param int $id Attachment ID.
	 * @return array
	 */
	private static function item( $id ) {
		$file   = (string) get_attached_file( $id, true );
		$base   = wp_basename( $file );
		$mime   = (string) get_post_mime_type( $id );
		$parent = wp_get_post_parent_id( $id );
		$set    = Rwprm_Files::collect( $id );
		$thumb  = wp_attachment_is_image( $id ) ? wp_get_attachment_image_src( $id, 'thumbnail' ) : false;
		$sug    = Rwprm_Names::suggest( $id );
		$reason = Rwprm_Names::problem( $base );
		return array(
			'id'                => (int) $id,
			'title'             => get_the_title( $id ),
			'alt'               => (string) get_post_meta( $id, '_wp_attachment_image_alt', true ),
			'file'              => $base,
			'ext'               => strtolower( (string) pathinfo( $base, PATHINFO_EXTENSION ) ),
			'rel'               => (string) get_post_meta( $id, '_wp_attached_file', true ),
			'url'               => (string) wp_get_attachment_url( $id ),
			'thumb'             => $thumb ? (string) $thumb[0] : (string) wp_mime_type_icon( $id ),
			'mime'              => $mime,
			'bytes'             => is_file( $file ) ? (int) filesize( $file ) : 0,
			'files'             => is_wp_error( $set ) ? 0 : count( $set['files'] ),
			'parent'            => $parent ? array(
				'id'    => (int) $parent,
				'title' => get_the_title( $parent ),
			) : null,
			'locked'            => Rwprm_Renamer::is_locked( $id ),
			'needs_name'        => '' !== $reason,
			'reason'            => $reason,
			'suggestion'        => $sug['name'],
			'suggestion_source' => $sug['source'],
			'uploaded_at'       => (string) get_post_time( 'c', true, $id ),
			'edit_url'          => (string) get_edit_post_link( $id, 'raw' ),
		);
	}

	/**
	 * GET /status
	 *
	 * @return WP_REST_Response
	 */
	public static function status() {
		global $wpdb;
		$counts = self::counts();
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Live count for the dashboard.
		$images  = (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$wpdb->posts} WHERE post_type = 'attachment' AND post_mime_type LIKE 'image/%'" );
		$history = Rwprm_History::counts();
		return rwprm_ok(
			array(
				'library'       => array(
					'files'      => $counts['all'],
					'images'     => $images,
					'needs_name' => $counts['needs_name'],
					'locked'     => $counts['locked'],
				),
				'history'       => array(
					'count' => $history['count'],
					'last'  => Rwprm_History::last(),
				),
				'redirects'     => array(
					'count'   => $history['redirects'],
					'enabled' => (bool) Rwprm_Settings::get( 'redirect_old_urls' ),
				),
				'job'           => Rwprm_Jobs::progress( Rwprm_Jobs::job() ),
				'upload_naming' => Rwprm_Settings::get( 'upload_naming' ),
			)
		);
	}

	/**
	 * GET /media
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public static function media( WP_REST_Request $request ) {
		$page     = max( 1, (int) $request->get_param( 'page' ) );
		$per_page = max( 1, min( 100, (int) ( $request->get_param( 'per_page' ) ? $request->get_param( 'per_page' ) : 30 ) ) );
		$filter   = in_array( $request->get_param( 'filter' ), array( 'needs_name', 'locked' ), true ) ? $request->get_param( 'filter' ) : 'all';
		$type     = in_array( $request->get_param( 'type' ), array( 'image', 'document' ), true ) ? $request->get_param( 'type' ) : 'all';
		$search   = sanitize_text_field( (string) $request->get_param( 'search' ) );
		$counts   = self::counts( $type, $search );
		$ids      = self::query_ids( $filter, $type, $search, $per_page, ( $page - 1 ) * $per_page );
		return rwprm_ok(
			array(
				'items'    => array_map( array( __CLASS__, 'item' ), $ids ),
				'total'    => $counts[ $filter ],
				'page'     => $page,
				'per_page' => $per_page,
				'counts'   => $counts,
			)
		);
	}

	/**
	 * POST /preview { items:[{id,name}] } or { ids, pattern }
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public static function preview( WP_REST_Request $request ) {
		$out   = array();
		$items = $request->get_param( 'items' );
		if ( is_array( $items ) ) {
			foreach ( array_slice( $items, 0, 200 ) as $item ) {
				if ( isset( $item['id'] ) ) {
					$out[] = Rwprm_Renamer::preview( absint( $item['id'] ), isset( $item['name'] ) ? (string) $item['name'] : '' );
				}
			}
		} else {
			$pattern = sanitize_text_field( (string) $request->get_param( 'pattern' ) );
			$counter = 0;
			foreach ( array_slice( array_map( 'absint', (array) $request->get_param( 'ids' ) ), 0, 200 ) as $id ) {
				$out[] = Rwprm_Renamer::preview( $id, Rwprm_Names::from_pattern( $pattern, $id, ++$counter ) );
			}
		}
		// Two items in one batch must not end up with the same name.
		$seen = array();
		foreach ( $out as $i => $row ) {
			if ( ! $row['ok'] ) {
				continue;
			}
			$key = dirname( (string) get_post_meta( $row['id'], '_wp_attached_file', true ) ) . '/' . $row['to'];
			if ( isset( $seen[ $key ] ) ) {
				$out[ $i ]['problem'] = __( 'Same name as another selected file; a number will be added.', 'reinvent-rename-replace-media' );
			}
			$seen[ $key ] = true;
		}
		return rwprm_ok( array( 'items' => $out ) );
	}

	/**
	 * POST /rename { id, name }
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function rename( WP_REST_Request $request ) {
		$res = Rwprm_Renamer::rename( absint( $request->get_param( 'id' ) ), (string) $request->get_param( 'name' ) );
		if ( is_wp_error( $res ) ) {
			return rwprm_fail( $res->get_error_message() );
		}
		return rwprm_ok( $res, $res['message'] );
	}

	/**
	 * POST /job/start
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public static function job_start( WP_REST_Request $request ) {
		return rwprm_ok(
			Rwprm_Jobs::start(
				array(
					'items'   => $request->get_param( 'items' ),
					'ids'     => $request->get_param( 'ids' ),
					'pattern' => $request->get_param( 'pattern' ),
				)
			)
		);
	}

	/**
	 * POST /job/step
	 *
	 * @return WP_REST_Response
	 */
	public static function job_step() {
		return rwprm_ok( Rwprm_Jobs::step() );
	}

	/**
	 * POST /job/cancel
	 *
	 * @return WP_REST_Response
	 */
	public static function job_cancel() {
		return rwprm_ok( Rwprm_Jobs::cancel() );
	}

	/**
	 * POST /lock { ids, locked }
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public static function lock( WP_REST_Request $request ) {
		$locked  = rest_sanitize_boolean( $request->get_param( 'locked' ) );
		$updated = 0;
		foreach ( array_map( 'absint', (array) $request->get_param( 'ids' ) ) as $id ) {
			if ( 'attachment' !== get_post_type( $id ) ) {
				continue;
			}
			$locked ? update_post_meta( $id, RWPRM_LOCK_META, '1' ) : delete_post_meta( $id, RWPRM_LOCK_META );
			++$updated;
		}
		return rwprm_ok( array( 'updated' => $updated ) );
	}

	/**
	 * POST /replace (multipart: id, file, mode)
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function replace( WP_REST_Request $request ) {
		$files = $request->get_file_params();
		if ( empty( $files['file']['tmp_name'] ) || ! empty( $files['file']['error'] ) ) {
			return rwprm_fail( __( 'The upload didn\'t arrive. The file may be larger than your server allows.', 'reinvent-rename-replace-media' ) );
		}
		if ( ! current_user_can( 'upload_files' ) ) {
			return rwprm_fail( __( 'You aren\'t allowed to upload files.', 'reinvent-rename-replace-media' ), 403 );
		}
		$tmp  = (string) $files['file']['tmp_name'];
		$name = sanitize_file_name( (string) $files['file']['name'] );
		$mode = 'new_name' === $request->get_param( 'mode' ) ? 'new_name' : 'keep_name';
		if ( ! is_uploaded_file( $tmp ) && ! ( defined( 'RWPRM_TESTING' ) && RWPRM_TESTING ) ) {
			return rwprm_fail( __( 'The upload couldn\'t be verified.', 'reinvent-rename-replace-media' ) );
		}
		$res = Rwprm_Replacer::replace( absint( $request->get_param( 'id' ) ), $tmp, $name, $mode );
		if ( is_wp_error( $res ) ) {
			return rwprm_fail( $res->get_error_message() );
		}
		return rwprm_ok( $res, $res['message'] );
	}

	/**
	 * GET /history
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public static function history( WP_REST_Request $request ) {
		return rwprm_ok( Rwprm_History::query( (int) $request->get_param( 'page' ), (int) ( $request->get_param( 'per_page' ) ? $request->get_param( 'per_page' ) : 30 ), sanitize_text_field( (string) $request->get_param( 'search' ) ) ) );
	}

	/**
	 * POST /history/undo { id }
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function undo( WP_REST_Request $request ) {
		$res = Rwprm_Renamer::undo( absint( $request->get_param( 'id' ) ) );
		if ( is_wp_error( $res ) ) {
			return rwprm_fail( $res->get_error_message() );
		}
		return rwprm_ok(
			array(
				'undone'  => true,
				'message' => __( 'Undone. The file and its links are back as they were.', 'reinvent-rename-replace-media' ),
			),
			__( 'Undone.', 'reinvent-rename-replace-media' )
		);
	}

	/**
	 * GET /errors
	 *
	 * @return WP_REST_Response
	 */
	public static function errors() {
		return rwprm_ok( Rwprm_Error_Log::all() );
	}

	/**
	 * POST /errors
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public static function errors_add( WP_REST_Request $request ) {
		$entry = Rwprm_Error_Log::add(
			sanitize_textarea_field( (string) $request->get_param( 'message' ) ),
			sanitize_text_field( (string) $request->get_param( 'plugin' ) ),
			(array) $request->get_params()
		);
		return rwprm_ok( $entry );
	}

	/**
	 * POST /errors/clear
	 *
	 * @return WP_REST_Response
	 */
	public static function errors_clear() {
		Rwprm_Error_Log::clear();
		return rwprm_ok( array() );
	}

	/**
	 * POST /reset: forget history and redirects. Files stay as they are.
	 *
	 * @return WP_REST_Response
	 */
	public static function reset() {
		global $wpdb;
		Rwprm_Jobs::cancel();
		foreach ( array( 'history', 'moves' ) as $table ) {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Plugin's own tables.
			$wpdb->query( $wpdb->prepare( 'TRUNCATE TABLE %i', Rwprm_DB::table( $table ) ) );
		}
		return rwprm_ok( array() );
	}
}
