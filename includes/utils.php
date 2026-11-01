<?php
/**
 * Shared helpers.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Uploads base dir/url without the date subfolder, cached per request.
 *
 * @return array{basedir:string,baseurl:string,basepath:string}
 */
function rwprm_uploads() {
	static $cache = null;
	if ( null === $cache ) {
		$uploads  = wp_get_upload_dir();
		$basedir  = wp_normalize_path( untrailingslashit( $uploads['basedir'] ) );
		$baseurl  = untrailingslashit( $uploads['baseurl'] );
		$basepath = (string) wp_parse_url( $baseurl, PHP_URL_PATH );
		$cache    = array(
			'basedir'  => $basedir,
			'baseurl'  => $baseurl,
			'basepath' => untrailingslashit( $basepath ),
		);
	}
	return $cache;
}

/**
 * Absolute path for a path relative to uploads.
 *
 * @param string $rel Relative path such as 2024/05/photo.jpg.
 * @return string
 */
function rwprm_abs_path( $rel ) {
	return rwprm_uploads()['basedir'] . '/' . ltrim( $rel, '/' );
}

/**
 * Path relative to uploads for an absolute path, or '' when outside uploads.
 *
 * @param string $abs Absolute path.
 * @return string
 */
function rwprm_rel_path( $abs ) {
	$abs  = wp_normalize_path( $abs );
	$base = rwprm_uploads()['basedir'] . '/';
	if ( 0 !== strpos( $abs, $base ) ) {
		return '';
	}
	return substr( $abs, strlen( $base ) );
}

/**
 * Seconds this request may keep working before it must yield.
 *
 * Uses 60% of max_execution_time, between 5 and 20 seconds, so slow hosts and
 * proxies with 30s limits never cut a step off midway.
 *
 * @return float
 */
function rwprm_time_budget() {
	$max = (int) ini_get( 'max_execution_time' );
	if ( $max <= 0 ) {
		$max = 30;
	}
	$budget = $max * 0.6;
	$budget = max( 5, min( 20, $budget ) );
	/**
	 * Filter the per-request time budget in seconds.
	 *
	 * @param float $budget Seconds.
	 */
	return (float) apply_filters( 'rwprm_time_budget', $budget );
}

/**
 * True when memory use is above 80% of the limit.
 *
 * @return bool
 */
function rwprm_memory_tight() {
	$limit = wp_convert_hr_to_bytes( (string) ini_get( 'memory_limit' ) );
	if ( $limit <= 0 ) {
		return false;
	}
	return memory_get_usage( true ) > $limit * 0.8;
}

/**
 * Whether the site runs on a local development host.
 *
 * @return bool
 */
function rwprm_is_localhost() {
	$host = (string) wp_parse_url( get_site_url(), PHP_URL_HOST );
	return in_array( $host, array( 'localhost', '127.0.0.1', '0.0.0.0' ), true ) || '.local' === substr( $host, -6 ) || '.test' === substr( $host, -5 );
}

/**
 * Allow the webpack dev server (localhost:3001) to call the REST API on local sites only.
 *
 * @return void
 */
function rwprm_dev_cors() {
	if ( ! rwprm_is_localhost() || empty( $_SERVER['HTTP_ORIGIN'] ) ) {
		return;
	}
	$origin = esc_url_raw( wp_unslash( $_SERVER['HTTP_ORIGIN'] ) );
	$host   = (string) wp_parse_url( $origin, PHP_URL_HOST );
	$port   = (int) wp_parse_url( $origin, PHP_URL_PORT );
	if ( ! in_array( $host, array( 'localhost', '127.0.0.1' ), true ) || ! in_array( $port, array( 3000, 3001, 3002, 3003, 3004 ), true ) ) {
		return;
	}
	header( 'Vary: Origin' );
	header( 'Access-Control-Allow-Origin: ' . $origin );
	header( 'Access-Control-Allow-Methods: GET, POST, OPTIONS' );
	header( 'Access-Control-Allow-Credentials: true' );
	header( 'Access-Control-Allow-Headers: Content-Type, X-WP-Nonce' );
	if ( isset( $_SERVER['REQUEST_METHOD'] ) && 'OPTIONS' === $_SERVER['REQUEST_METHOD'] ) {
		status_header( 200 );
		exit;
	}
}
add_action( 'rest_api_init', 'rwprm_dev_cors', 0 );

/**
 * Standard REST success payload.
 *
 * @param mixed  $data    Data.
 * @param string $message Message.
 * @return WP_REST_Response
 */
function rwprm_ok( $data = null, $message = '' ) {
	return new WP_REST_Response(
		array(
			'status'  => true,
			'message' => $message,
			'data'    => $data,
		),
		200
	);
}

/**
 * Standard REST error payload.
 *
 * @param string $message Message.
 * @param int    $status  HTTP status.
 * @param string $code    Machine code.
 * @return WP_REST_Response
 */
function rwprm_fail( $message, $status = 400, $code = 'error' ) {
	return new WP_REST_Response(
		array(
			'status'  => false,
			'code'    => $code,
			'message' => $message,
			'data'    => null,
		),
		$status
	);
}
