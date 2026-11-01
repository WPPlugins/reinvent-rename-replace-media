<?php
/**
 * Plugin settings: defaults, sanitizing and storage.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * All settings live in one option array, rwprm_settings.
 */
class Rwprm_Settings {

	/**
	 * Default values. The React admin mirrors these in src/constants.ts.
	 *
	 * @return array
	 */
	public static function defaults() {
		return array(
			'ui_profile'               => 'simple',
			'has_onboard'              => false,
			'upload_naming'            => 'clean',
			'max_length'               => 80,
			'update_references'        => true,
			'update_title'             => false,
			'redirect_old_urls'        => true,
			'bulk_pattern'             => '{title}',
			'delete_data_on_uninstall' => false,
		);
	}

	/**
	 * Allowed values for enum settings.
	 *
	 * @return array<string,string[]>
	 */
	private static function enums() {
		return array(
			'ui_profile'    => array( 'simple', 'advanced' ),
			'upload_naming' => array( 'keep', 'clean', 'post_title' ),
		);
	}

	/**
	 * Store defaults on first activation without touching existing values.
	 *
	 * @return void
	 */
	public static function ensure_defaults() {
		if ( false === get_option( RWPRM_OPTION_SETTINGS ) ) {
			add_option( RWPRM_OPTION_SETTINGS, self::defaults(), '', true );
		}
	}

	/**
	 * Current settings merged with defaults.
	 *
	 * @return array
	 */
	public static function all() {
		$stored = get_option( RWPRM_OPTION_SETTINGS, array() );
		if ( ! is_array( $stored ) ) {
			$stored = array();
		}
		return array_merge( self::defaults(), array_intersect_key( $stored, self::defaults() ) );
	}

	/**
	 * One setting value.
	 *
	 * @param string $key Setting key.
	 * @return mixed
	 */
	public static function get( $key ) {
		$all = self::all();
		return isset( $all[ $key ] ) ? $all[ $key ] : null;
	}

	/**
	 * Validate incoming settings against the defaults' types.
	 *
	 * @param array $input Raw settings.
	 * @return array{settings:array,unrecognized_keys:string[]}
	 */
	public static function sanitize( $input ) {
		$defaults = self::defaults();
		$enums    = self::enums();
		$clean    = array();
		$unknown  = array();
		foreach ( (array) $input as $key => $value ) {
			if ( ! array_key_exists( $key, $defaults ) ) {
				$unknown[] = sanitize_key( $key );
				continue;
			}
			$default = $defaults[ $key ];
			if ( isset( $enums[ $key ] ) ) {
				$value = in_array( $value, $enums[ $key ], true ) ? $value : $default;
			} elseif ( is_bool( $default ) ) {
				$value = true === $value || 'true' === $value || 1 === $value || '1' === $value;
			} elseif ( 'max_length' === $key ) {
				$value = max( 20, min( 200, absint( $value ) ) );
			} else {
				$value = mb_substr( sanitize_text_field( (string) $value ), 0, 200 );
			}
			$clean[ $key ] = $value;
		}
		return array(
			'settings'          => $clean,
			'unrecognized_keys' => $unknown,
		);
	}

	/**
	 * Merge and store settings.
	 *
	 * @param array $input   Raw settings.
	 * @param bool  $replace Replace everything instead of merging.
	 * @return array{settings:array,unrecognized_keys:string[]}
	 */
	public static function save( $input, $replace = false ) {
		$result = self::sanitize( $input );
		$base   = $replace ? self::defaults() : self::all();
		$next   = array_merge( $base, $result['settings'] );
		// Read on every upload and front-end 404, so keep it autoloaded.
		update_option( RWPRM_OPTION_SETTINGS, $next, true );
		$result['settings'] = $next;
		return $result;
	}
}
