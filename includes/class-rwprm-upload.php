<?php
/**
 * Name new uploads well from the start.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Cleans file names on upload (lowercase, no accents, hyphens), or names them after
 * the post they're uploaded to.
 */
class Rwprm_Upload {

	/**
	 * Hooks.
	 *
	 * @return void
	 */
	public static function init() {
		add_filter( 'wp_handle_upload_prefilter', array( __CLASS__, 'rename_upload' ) );
		add_filter( 'wp_handle_sideload_prefilter', array( __CLASS__, 'rename_upload' ) );
	}

	/**
	 * Adjust the uploaded file name before WordPress saves it.
	 *
	 * @param array $file Upload array (name, type, tmp_name, …).
	 * @return array
	 */
	public static function rename_upload( $file ) {
		$mode = Rwprm_Settings::get( 'upload_naming' );
		if ( 'keep' === $mode || empty( $file['name'] ) || ! empty( $file['error'] ) ) {
			return $file;
		}
		$ext  = strtolower( (string) pathinfo( $file['name'], PATHINFO_EXTENSION ) );
		$stem = pathinfo( $file['name'], PATHINFO_FILENAME );
		$name = '';

		if ( 'post_title' === $mode ) {
			// phpcs:ignore WordPress.Security.NonceVerification.Recommended, WordPress.Security.NonceVerification.Missing -- The upload request itself is nonce-checked by WordPress; we only read the target post ID.
			$post_id = isset( $_REQUEST['post_id'] ) ? absint( $_REQUEST['post_id'] ) : 0;
			if ( $post_id && current_user_can( 'edit_post', $post_id ) ) {
				$name = Rwprm_Names::clean( get_the_title( $post_id ) );
			}
		}
		if ( '' === $name ) {
			$name = Rwprm_Names::clean( $stem );
		}
		if ( '' !== $name ) {
			$file['name'] = $name . ( '' !== $ext ? '.' . $ext : '' );
		}
		return $file;
	}
}
