<?php
/**
 * Keep old file URLs working: 301 to the new name.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * When a request for a missing upload reaches WordPress, look the path up in the
 * rename history and redirect. Works for every size, not only the full image.
 */
class Rwprm_Redirects {

	/**
	 * Hooks.
	 *
	 * @return void
	 */
	public static function init() {
		// parse_request runs before canonical redirects and 404 handling, for any permalink setup.
		add_action( 'parse_request', array( __CLASS__, 'maybe_redirect' ), 0 );
	}

	/**
	 * Redirect requests for renamed files.
	 *
	 * @return void
	 */
	public static function maybe_redirect() {
		if ( is_admin() || wp_doing_ajax() || empty( $_SERVER['REQUEST_URI'] ) || ! Rwprm_Settings::get( 'redirect_old_urls' ) ) {
			return;
		}
		$path     = (string) wp_parse_url( esc_url_raw( wp_unslash( $_SERVER['REQUEST_URI'] ) ), PHP_URL_PATH );
		$path     = rawurldecode( $path );
		$uploads  = rwprm_uploads();
		$basepath = $uploads['basepath'] . '/';
		if ( '' === $uploads['basepath'] || 0 !== strpos( $path, $basepath ) ) {
			return;
		}
		$rel = substr( $path, strlen( $basepath ) );
		if ( '' === $rel || false !== strpos( $rel, '..' ) || is_file( rwprm_abs_path( $rel ) ) ) {
			return;
		}
		$to = Rwprm_History::resolve( $rel );
		if ( '' === $to || ! is_file( rwprm_abs_path( $to ) ) ) {
			return;
		}
		$url = $uploads['baseurl'] . '/' . implode( '/', array_map( 'rawurlencode', explode( '/', $to ) ) );
		wp_safe_redirect( $url, 301, 'Rename & Replace Media' );
		exit;
	}
}
