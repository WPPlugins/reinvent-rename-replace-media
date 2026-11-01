<?php
/**
 * Local error log shown on the Advanced > Error Log screen.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Error log stored in the rwprm_errors option (last 500 entries, 3 months).
 */
class Rwprm_Error_Log {

	/**
	 * Add an entry.
	 *
	 * @param string $message Message.
	 * @param string $plugin  Where it came from, e.g. "reinvent-rename-replace-media 1.0.0 JS Admin".
	 * @param array  $extra   Extra fields (url, location, stack, status…).
	 * @return array The stored entry.
	 */
	public static function add( $message, $plugin = 'PHP', $extra = array() ) {
		$errors = get_option( RWPRM_OPTION_ERRORS, array() );
		if ( ! is_array( $errors ) ) {
			$errors = array();
		}
		$entry = array(
			'message'   => mb_strimwidth( (string) $message, 0, 2000, '...' ),
			'plugin'    => substr( (string) $plugin, 0, 120 ),
			'timestamp' => time(),
		);
		foreach ( array( 'url', 'location', 'stack', 'status', 'method' ) as $key ) {
			if ( isset( $extra[ $key ] ) ) {
				$entry[ $key ] = mb_strimwidth( sanitize_textarea_field( (string) $extra[ $key ] ), 0, 4000, '...' );
			}
		}
		$errors[] = $entry;
		update_option( RWPRM_OPTION_ERRORS, array_slice( $errors, -500 ), false );
		return $entry;
	}

	/**
	 * Entries from the last 3 months, newest first.
	 *
	 * @return array
	 */
	public static function all() {
		$errors = get_option( RWPRM_OPTION_ERRORS, array() );
		if ( ! is_array( $errors ) ) {
			return array();
		}
		$since  = strtotime( '-3 months' );
		$recent = array_filter(
			$errors,
			function ( $e ) use ( $since ) {
				return isset( $e['timestamp'] ) && $e['timestamp'] >= $since;
			}
		);
		usort(
			$recent,
			function ( $a, $b ) {
				return $b['timestamp'] <=> $a['timestamp'];
			}
		);
		return array_values( $recent );
	}

	/**
	 * Remove every entry.
	 *
	 * @return void
	 */
	public static function clear() {
		update_option( RWPRM_OPTION_ERRORS, array(), false );
	}
}
