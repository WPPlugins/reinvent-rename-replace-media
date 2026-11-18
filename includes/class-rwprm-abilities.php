<?php
/**
 * WordPress Abilities API: lets AI agents (the Reinvent WP Assistant through AI Agent, or MCP clients) read and
 * change Rename & Replace Media settings and read its error log summary, from any wp-admin page.
 *
 * The same three tools exist as page tools in the plugin's admin (admin/src/UI/WPAdmin/assistant), for sites
 * without AI Agent; on the plugin's own page the assistant uses those, because they work on the page's live
 * state. Both read the same allowlist (includes/assistant/settings.json, copied there by the admin build):
 * nothing outside it is ever returned or changed.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Abilities under the "reinvent-rename-replace-media" category.
 */
class Rwprm_Abilities {

	/**
	 * Ability category slug (also the ability namespace).
	 */
	const CATEGORY = 'reinvent-rename-replace-media';

	/**
	 * Days the error log summary covers.
	 */
	const DAYS = 30;

	/**
	 * Most problems the error log summary returns.
	 */
	const MAX_PROBLEMS = 10;

	/**
	 * Hooks. Does nothing on WordPress versions without the Abilities API (before 6.9).
	 *
	 * @return void
	 */
	public static function init() {
		if ( ! function_exists( 'wp_register_ability' ) ) {
			return;
		}
		add_action( 'wp_abilities_api_categories_init', array( __CLASS__, 'register_category' ) );
		add_action( 'wp_abilities_api_init', array( __CLASS__, 'register' ) );
	}

	/**
	 * Register the category.
	 *
	 * @return void
	 */
	public static function register_category() {
		wp_register_ability_category(
			self::CATEGORY,
			array(
				'label'       => __( 'Rename & Replace Media', 'reinvent-rename-replace-media' ),
				'description' => __( 'Read and change Rename & Replace Media settings, and read its error log summary.', 'reinvent-rename-replace-media' ),
			)
		);
	}

	/**
	 * Register the abilities.
	 *
	 * @return void
	 */
	public static function register() {
		$permission = array( 'Rwprm_Rest', 'can_manage' );
		$read       = array(
			'show_in_rest' => true,
			'annotations'  => array(
				'readonly'    => true,
				'destructive' => false,
				'idempotent'  => true,
			),
		);

		wp_register_ability(
			self::CATEGORY . '/get-settings',
			array(
				'label'               => __( 'Get Rename & Replace Media settings', 'reinvent-rename-replace-media' ),
				'description'         => 'Rename & Replace Media settings on this site that you can change: each with its key, label, what it does (about), where it is in the plugin, current value, allowed values and what each option means. Call this before set-settings; once you know the keys, pass `keys` to get only those (smaller). Read-only.',
				'category'            => self::CATEGORY,
				'input_schema'        => array(
					'type'                 => 'object',
					'properties'           => array(
						'keys' => array(
							'type'        => 'array',
							'items'       => array( 'type' => 'string' ),
							'description' => 'Only these settings (keys from an earlier get-settings). Leave out for all.',
						),
					),
					'additionalProperties' => false,
					'default'              => array(),
				),
				'execute_callback'    => array( __CLASS__, 'get_settings' ),
				'permission_callback' => $permission,
				'meta'                => $read,
			)
		);

		wp_register_ability(
			self::CATEGORY . '/set-settings',
			array(
				'label'               => __( 'Set Rename & Replace Media settings', 'reinvent-rename-replace-media' ),
				'description'         => 'Change Rename & Replace Media settings and save them. Send every change in `changes`: a key from get-settings and its new value (true/false, a whole number in range, or one of the options). The admin approves first.',
				'category'            => self::CATEGORY,
				'input_schema'        => array(
					'type'                 => 'object',
					'properties'           => array(
						'changes' => array(
							'type'     => 'array',
							'minItems' => 1,
							'maxItems' => 10,
							'items'    => array(
								'type'       => 'object',
								'properties' => array(
									'key'   => array(
										'type'        => 'string',
										'description' => 'A key from get-settings.',
									),
									'value' => array(
										'type'        => array( 'boolean', 'number', 'string' ),
										'description' => 'The new value.',
									),
								),
								'required'   => array( 'key', 'value' ),
							),
						),
					),
					'required'             => array( 'changes' ),
					'additionalProperties' => false,
				),
				'execute_callback'    => array( __CLASS__, 'set_settings' ),
				'permission_callback' => $permission,
				'meta'                => array(
					'show_in_rest' => true,
					'annotations'  => array(
						'readonly'    => false,
						'destructive' => false,
						'idempotent'  => true,
					),
				),
			)
		);

		wp_register_ability(
			self::CATEGORY . '/get-error-log-summary',
			array(
				'label'               => __( 'Get Rename & Replace Media error log summary', 'reinvent-rename-replace-media' ),
				'description'         => "Rename & Replace Media's error log for the last 30 days, grouped into problems (most frequent first): how many times, the latest message, where it happened (admin = the plugin's page, server = e.g. a bulk rename job), when it was last seen and on which page. Use it when the admin asks why renaming or replacing a file isn't working. Read-only.",
				'category'            => self::CATEGORY,
				'input_schema'        => array(
					'type'                 => 'object',
					'properties'           => array(),
					'additionalProperties' => false,
					'default'              => array(),
				),
				'execute_callback'    => array( __CLASS__, 'get_error_log_summary' ),
				'permission_callback' => $permission,
				'meta'                => $read,
			)
		);
	}

	/**
	 * The allowlist: settings the assistant may read and change, with what they mean and the allowed values.
	 *
	 * @return array[]
	 */
	public static function allowlist() {
		static $settings = null;
		if ( null === $settings ) {
			$file     = RWPRM_DIR . 'includes/assistant/settings.json';
			$data     = file_exists( $file ) ? json_decode( (string) file_get_contents( $file ), true ) : null; // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- A file inside the plugin.
			$settings = is_array( $data ) && isset( $data['settings'] ) && is_array( $data['settings'] ) ? $data['settings'] : array();
		}
		return $settings;
	}

	/**
	 * Checks one requested change against the allowlist.
	 *
	 * @param mixed $key   Setting key.
	 * @param mixed $value New value.
	 * @return array|WP_Error { setting, value } or the reason it was refused.
	 */
	public static function check_change( $key, $value ) {
		$setting = null;
		foreach ( self::allowlist() as $item ) {
			if ( $item['key'] === $key ) {
				$setting = $item;
				break;
			}
		}
		if ( ! $setting ) {
			return new WP_Error( 'rwprm_not_allowed', sprintf( '"%s" isn\'t a setting the assistant can change.', is_scalar( $key ) ? (string) $key : 'that' ) );
		}
		switch ( $setting['type'] ) {
			case 'boolean':
				if ( ! is_bool( $value ) ) {
					return new WP_Error( 'rwprm_invalid', $setting['key'] . ' needs true or false.' );
				}
				break;
			case 'number':
				// JSON sends 60 or 60.0; both are whole numbers.
				if ( is_float( $value ) && floor( $value ) === $value ) {
					$value = (int) $value;
				}
				if ( ! is_int( $value ) || $value < $setting['min'] || $value > $setting['max'] ) {
					return new WP_Error( 'rwprm_invalid', sprintf( '%s needs a whole number from %s to %s.', $setting['key'], $setting['min'], $setting['max'] ) );
				}
				break;
			case 'choice':
				if ( ! is_string( $value ) || ! in_array( $value, $setting['options'], true ) ) {
					return new WP_Error( 'rwprm_invalid', $setting['key'] . ' must be one of: ' . implode( ', ', $setting['options'] ) . '.' );
				}
				break;
			default:
				return new WP_Error( 'rwprm_not_allowed', 'Unknown setting type.' );
		}
		return array(
			'setting' => $setting,
			'value'   => $value,
		);
	}

	/**
	 * Ability: the allowlisted settings with their values, meaning and allowed values; only `keys` when given.
	 *
	 * @param array $input { keys?: string[] }.
	 * @return array
	 */
	public static function get_settings( $input = array() ) {
		$config = Rwprm_Settings::all();
		$keys   = isset( $input['keys'] ) && is_array( $input['keys'] ) ? array_filter( $input['keys'], 'is_string' ) : array();
		$out    = array();
		foreach ( self::allowlist() as $setting ) {
			if ( $keys && ! in_array( $setting['key'], $keys, true ) ) {
				continue;
			}
			$item = array(
				'key'   => $setting['key'],
				'label' => $setting['label'],
				'about' => $setting['about'],
			);
			if ( ! empty( $setting['where'] ) ) {
				$item['where'] = $setting['where'];
			}
			$item['type']  = $setting['type'];
			$item['value'] = isset( $config[ $setting['key'] ] ) ? $config[ $setting['key'] ] : null;
			if ( 'choice' === $setting['type'] ) {
				$item['options'] = array_values( (array) $setting['options'] );
			}
			if ( ! empty( $setting['option_info'] ) ) {
				$item['option_info'] = $setting['option_info'];
			}
			if ( 'number' === $setting['type'] ) {
				$item['min'] = $setting['min'];
				$item['max'] = $setting['max'];
			}
			$out[] = $item;
		}
		return array( 'settings' => $out );
	}

	/**
	 * Ability: checks and saves the given settings (only those keys), through the plugin's own sanitising.
	 *
	 * @param array $input { changes: [{ key, value }] }.
	 * @return array|WP_Error
	 */
	public static function set_settings( $input ) {
		$changes = isset( $input['changes'] ) && is_array( $input['changes'] ) ? $input['changes'] : array();
		if ( empty( $changes ) ) {
			return new WP_Error( 'rwprm_invalid', 'No changes were given.' );
		}
		$before  = Rwprm_Settings::all();
		$checked = array();
		foreach ( $changes as $change ) {
			$change = is_array( $change ) ? $change : array();
			$result = self::check_change( isset( $change['key'] ) ? $change['key'] : null, isset( $change['value'] ) ? $change['value'] : null );
			if ( is_wp_error( $result ) ) {
				return $result;
			}
			$checked[ $result['setting']['key'] ] = $result['value'];
		}

		// Merges only these keys into the stored settings, the same save as the plugin's REST route.
		$saved   = Rwprm_Settings::save( $checked );
		$changed = array();
		foreach ( array_keys( $checked ) as $key ) {
			$changed[] = array(
				'key'  => $key,
				'from' => isset( $before[ $key ] ) ? $before[ $key ] : null,
				'to'   => $saved['settings'][ $key ],
			);
		}
		return array(
			'saved'   => true,
			'changed' => $changed,
		);
	}

	/**
	 * Masks emails, keys, tokens, IP addresses and query strings in error text (same rules as the admin's assistantErrorLog.ts).
	 *
	 * @param string $text Text.
	 * @return string
	 */
	public static function mask( $text ) {
		$mask = '••••';
		$text = preg_replace( '/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i', $mask, (string) $text );
		$text = preg_replace( '/\b(sk|pk|rk|key|token|secret)[_-][A-Za-z0-9_-]{6,}/i', $mask, $text );
		$text = preg_replace( '/\b(Bearer|Basic)\s+[A-Za-z0-9._~+\/=-]+/i', '$1 ' . $mask, $text );
		$text = preg_replace( '/\b\d{1,3}(\.\d{1,3}){3}\b/', $mask, $text );
		$text = preg_replace( '/(https?:\/\/[^\s?#"\')]+)[?#][^\s"\')]*/i', '$1', $text );
		return preg_replace( '/\b[A-Za-z0-9_-]{32,}\b/', $mask, $text );
	}

	/**
	 * Ability: the error log of the last 30 days grouped into problems (the error log's Summary View grouping), top 10.
	 * Only message, page, status, location and time; no browser, stack or request bodies.
	 *
	 * @return array
	 */
	public static function get_error_log_summary() {
		$since  = time() - self::DAYS * DAY_IN_SECONDS;
		$groups = array();
		$total  = 0;
		foreach ( Rwprm_Error_Log::all() as $item ) {
			if ( ! is_array( $item ) || ! isset( $item['message'] ) || ! is_string( $item['message'] ) || (int) ( $item['timestamp'] ?? 0 ) < $since ) {
				continue;
			}
			++$total;
			$group_key = trim( preg_replace( '/\s+/', ' ', preg_replace( '/[^a-z\s]+/i', ' ', preg_replace( '/\d+(\.\d+)?/', '', strtolower( $item['message'] ) ) ) ) );
			$group_key = '' === $group_key ? 'empty message' : $group_key;
			if ( ! isset( $groups[ $group_key ] ) ) {
				$groups[ $group_key ] = array(
					'count'  => 0,
					'latest' => $item,
				);
			}
			++$groups[ $group_key ]['count'];
			if ( (int) $item['timestamp'] > (int) $groups[ $group_key ]['latest']['timestamp'] ) {
				$groups[ $group_key ]['latest'] = $item;
			}
		}
		$groups = array_values( $groups );
		usort(
			$groups,
			function ( $a, $b ) {
				$by_count = $b['count'] <=> $a['count'];
				return 0 !== $by_count ? $by_count : (int) $b['latest']['timestamp'] <=> (int) $a['latest']['timestamp'];
			}
		);

		$problems = array();
		foreach ( array_slice( $groups, 0, self::MAX_PROBLEMS ) as $group ) {
			$latest  = $group['latest'];
			$message = trim( self::mask( $latest['message'] ) );
			$problem = array(
				'count'     => $group['count'],
				'message'   => mb_strlen( $message ) > 300 ? mb_substr( $message, 0, 299 ) . '…' : $message,
				'source'    => false !== strpos( (string) ( $latest['plugin'] ?? '' ), 'JS Admin' ) ? 'admin' : 'server',
				'last_seen' => gmdate( 'c', (int) $latest['timestamp'] ),
			);
			if ( ! empty( $latest['url'] ) ) {
				$problem['page'] = self::mask( strtok( (string) $latest['url'], '?#' ) );
			}
			if ( isset( $latest['status'] ) && '' !== $latest['status'] ) {
				$problem['status'] = $latest['status'];
			}
			if ( ! empty( $latest['location'] ) ) {
				$problem['where'] = mb_substr( self::mask( (string) $latest['location'] ), 0, 120 );
			}
			$problems[] = $problem;
		}
		$result = array(
			'days'     => self::DAYS,
			'total'    => $total,
			'problems' => $problems,
		);
		if ( count( $groups ) > self::MAX_PROBLEMS ) {
			$result['more_problems'] = count( $groups ) - self::MAX_PROBLEMS;
		}
		return $result;
	}
}
