<?php
/**
 * WordPress Abilities API: lets AI agents (the Reinvent WP Assistant through AI Agent, or MCP clients) use
 * Rename & Replace Media from any wp-admin page: check the status, find media, preview and run renames (one by
 * one or as a bulk job), lock files, read the history, undo changes, replace a file with another Media Library
 * file, read and change the settings and read the error log summary. Every action runs through the plugin's own
 * classes (Rwprm_Renamer, Rwprm_Jobs, Rwprm_Replacer, Rwprm_History) and REST handlers, with the same capability.
 *
 * The get-settings, set-settings and get-error-log-summary abilities also exist as page tools in the plugin's
 * admin (admin/src/UI/WPAdmin/assistant), for sites without AI Agent; on the plugin's own page the assistant uses
 * those, because they work on the page's live state. Both read the same allowlist (includes/assistant/settings.json,
 * copied there by the admin build): nothing outside it is ever returned or changed.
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
	 * Most items one list, preview or lock call may cover.
	 */
	const MAX_ITEMS = 50;

	/**
	 * Most files one rename call renames (more go through a bulk job).
	 */
	const MAX_RENAME = 10;

	/**
	 * Most files one bulk job may cover (the admin page's preview cap).
	 */
	const MAX_BULK = 200;

	/**
	 * Most changes one undo call may undo.
	 */
	const MAX_UNDO = 10;

	/**
	 * Most files a preview counts the links of (each count searches the whole database).
	 */
	const MAX_LINK_COUNTS = 10;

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
		if ( ! function_exists( 'wp_register_ability_category' ) ) {
			return;
		}
		wp_register_ability_category(
			self::CATEGORY,
			array(
				'label'       => __( 'Rename & Replace Media', 'reinvent-rename-replace-media' ),
				'description' => __( 'Find media, preview and rename files with their links updated, run bulk renames, lock files, replace a file with another Media Library file, read the history and undo changes; read and change Rename & Replace Media settings and read its error log summary.', 'reinvent-rename-replace-media' ),
			)
		);
	}

	/**
	 * Annotations for the ability meta.
	 *
	 * @param bool $read_only   Nothing on the site changes.
	 * @param bool $destructive Removes or overwrites data.
	 * @param bool $idempotent  Running it twice has the same effect as once.
	 * @return array
	 */
	private static function meta( $read_only, $destructive = false, $idempotent = true ) {
		return array(
			'show_in_rest' => true,
			'annotations'  => array(
				'readonly'    => $read_only,
				'destructive' => $destructive,
				'idempotent'  => $idempotent,
			),
		);
	}

	/**
	 * Input schema for a list of { id, name? } items.
	 *
	 * @param int $max Most items.
	 * @return array
	 */
	private static function items_schema( $max ) {
		return array(
			'type'        => 'array',
			'minItems'    => 1,
			'maxItems'    => $max,
			'description' => sprintf( 'Files to rename (at most %d): the Media Library id and the new name without the extension. Leave out the name to use the plugin\'s suggested name (the "suggestion" from find-media).', $max ),
			'items'       => array(
				'type'                 => 'object',
				'properties'           => array(
					'id'   => array(
						'type'    => 'integer',
						'minimum' => 1,
					),
					'name' => array(
						'type'        => 'string',
						'maxLength'   => 200,
						'description' => 'New file name without the extension, e.g. "golden-retriever-in-the-park". It is cleaned the same way as on the plugin page (lowercase, hyphens).',
					),
				),
				'required'             => array( 'id' ),
				'additionalProperties' => false,
			),
		);
	}

	/**
	 * Register the abilities.
	 *
	 * @return void
	 */
	public static function register() {
		$permission = array( 'Rwprm_Rest', 'can_manage' );
		$read       = self::meta( true );
		$no_input   = array(
			'type'                 => 'object',
			'properties'           => array(),
			'additionalProperties' => false,
			'default'              => array(),
		);
		$pattern    = array(
			'type'        => 'string',
			'minLength'   => 1,
			'maxLength'   => 200,
			'description' => 'Name pattern instead of names, e.g. "{post_title}-{counter}". Tokens: {title} (Media Library title), {alt} (ALT text), {post_title} (title of the post it was uploaded to), {name} (current file name), {date}, {year}, {month}, {counter} (1, 2, 3… in the order of ids), {site} (site name), {id}. Use with `ids`.',
		);
		$ids        = function ( $max, $description ) {
			return array(
				'type'        => 'array',
				'minItems'    => 1,
				'maxItems'    => $max,
				'description' => $description,
				'items'       => array(
					'type'    => 'integer',
					'minimum' => 1,
				),
			);
		};

		wp_register_ability(
			self::CATEGORY . '/get-status',
			array(
				'label'               => __( 'Check Rename & Replace Media status', 'reinvent-rename-replace-media' ),
				'description'         => 'Overview of Rename & Replace Media: how many Media Library files there are, how many have a poor name for SEO (camera names like IMG_1234, screenshots, random characters, numbers only), how many are locked, how many changes are in the history (and the newest one), how many old file URLs redirect, the bulk rename job (idle, running or done, with progress) and the settings that decide what a rename does (update links, change the title, redirect old URLs). Use it first, and to follow a running bulk rename. Read-only.',
				'category'            => self::CATEGORY,
				'input_schema'        => $no_input,
				'execute_callback'    => array( __CLASS__, 'get_status' ),
				'permission_callback' => $permission,
				'meta'                => $read,
			)
		);

		wp_register_ability(
			self::CATEGORY . '/find-media',
			array(
				'label'               => __( 'Find media files', 'reinvent-rename-replace-media' ),
				'description'         => 'Lists Media Library files, newest first, with id, title, ALT text, current file name, folder, whether it is locked against renaming, whether the name is poor for SEO and why, and the plugin\'s suggested better name (from the title, ALT text or the post it was uploaded to). Search by title or file name; filter "needs_name" lists only files with a poor name, "locked" only locked files. Use the ids with preview-rename, rename-media, start-bulk-rename, lock-media or replace-from-library. Read-only.',
				'category'            => self::CATEGORY,
				'input_schema'        => array(
					'type'                 => 'object',
					'properties'           => array(
						'search'   => array(
							'type'        => 'string',
							'maxLength'   => 100,
							'description' => 'Part of the title or file name. Leave out for all.',
						),
						'filter'   => array(
							'type'        => 'string',
							'enum'        => array( 'all', 'needs_name', 'locked' ),
							'description' => 'all (default), needs_name (poor file name) or locked.',
						),
						'type'     => array(
							'type'        => 'string',
							'enum'        => array( 'all', 'image', 'document' ),
							'description' => 'all (default), image or document.',
						),
						'page'     => array(
							'type'    => 'integer',
							'minimum' => 1,
							'maximum' => 1000,
							'default' => 1,
						),
						'per_page' => array(
							'type'        => 'integer',
							'minimum'     => 1,
							'maximum'     => self::MAX_ITEMS,
							'default'     => 20,
							'description' => 'Files per page (1-50).',
						),
					),
					'additionalProperties' => false,
					'default'              => array(),
				),
				'execute_callback'    => array( __CLASS__, 'find_media' ),
				'permission_callback' => $permission,
				'meta'                => $read,
			)
		);

		wp_register_ability(
			self::CATEGORY . '/preview-rename',
			array(
				'label'               => __( 'Preview a rename', 'reinvent-rename-replace-media' ),
				'description'         => 'Shows what renaming files would do, without changing anything: the current and new file name (a number is added when the name is taken; locked files and invalid names show a problem), and for the first 10 files how many places link to the file and would be updated (posts and pages with their titles, page builder data, custom fields, settings), and how many can\'t be updated safely. Pass `items` (id + name, or id alone for the suggested name) or `ids` with a `pattern`. Call it before rename-media or start-bulk-rename and tell the admin the result. Read-only.',
				'category'            => self::CATEGORY,
				'input_schema'        => array(
					'type'                 => 'object',
					'properties'           => array(
						'items'   => self::items_schema( self::MAX_ITEMS ),
						'ids'     => $ids( self::MAX_ITEMS, 'Media Library ids to name with `pattern` (at most 50).' ),
						'pattern' => $pattern,
					),
					'additionalProperties' => false,
				),
				'execute_callback'    => array( __CLASS__, 'preview_rename' ),
				'permission_callback' => $permission,
				'meta'                => $read,
			)
		);

		wp_register_ability(
			self::CATEGORY . '/rename-media',
			array(
				'label'               => __( 'Rename media files', 'reinvent-rename-replace-media' ),
				'description'         => 'Renames up to 10 files right away, the same way as the Rename button on the plugin page: every size and copy of the file is renamed together, and (when the "update links" setting is on) every post, page, page builder, custom field and setting that links to the file is changed to the new name; old URLs redirect to the new file when that setting is on. Locked files are refused. If time runs out, the rest are listed in "not_done": call again with them. For more than 10 files use start-bulk-rename. Before approving, tell the admin the old and new names and how many places will be updated (from preview-rename). Each rename can be undone with undo-change using the returned history_id. The admin must approve this action.',
				'category'            => self::CATEGORY,
				'input_schema'        => array(
					'type'                 => 'object',
					'properties'           => array(
						'items' => self::items_schema( self::MAX_RENAME ),
					),
					'required'             => array( 'items' ),
					'additionalProperties' => false,
				),
				'execute_callback'    => array( __CLASS__, 'rename_media' ),
				'permission_callback' => $permission,
				'meta'                => self::meta( false, true, false ),
			)
		);

		wp_register_ability(
			self::CATEGORY . '/start-bulk-rename',
			array(
				'label'               => __( 'Start a bulk rename', 'reinvent-rename-replace-media' ),
				'description'         => 'Starts a bulk rename job for up to 200 files, like Bulk rename on the plugin page: `items` (id + name, or id alone for the suggested name) or `ids` with a `pattern` (the pattern is saved as the default bulk pattern). Each file is renamed with its links updated, exactly like rename-media; locked files and files without a name are skipped. This call already renames for up to about 20 seconds; if "finished" is false, call continue-bulk-rename until it is true (the job also continues in the background every 30 seconds or so; get-status shows the progress). Only one job runs at a time. Before approving, tell the admin how many files will be renamed and show a few names from preview-rename. Every rename can be undone one by one with undo-change (history ids in get-history). The admin must approve this action.',
				'category'            => self::CATEGORY,
				'input_schema'        => array(
					'type'                 => 'object',
					'properties'           => array(
						'items'   => self::items_schema( self::MAX_BULK ),
						'ids'     => $ids( self::MAX_BULK, 'Media Library ids to name with `pattern` (at most 200).' ),
						'pattern' => $pattern,
					),
					'additionalProperties' => false,
				),
				'execute_callback'    => array( __CLASS__, 'start_bulk_rename' ),
				'permission_callback' => $permission,
				'meta'                => self::meta( false, true, false ),
			)
		);

		wp_register_ability(
			self::CATEGORY . '/continue-bulk-rename',
			array(
				'label'               => __( 'Continue the bulk rename', 'reinvent-rename-replace-media' ),
				'description'         => 'Continues the running bulk rename job (started with start-bulk-rename, which the admin already approved) for up to about 20 seconds and returns the progress. Call again until "finished" is true, then tell the admin how many files were renamed, skipped and failed and how many links were updated. Does nothing when no job is running. Renames can be undone one by one with undo-change. The admin must approve this action.',
				'category'            => self::CATEGORY,
				'input_schema'        => $no_input,
				'execute_callback'    => array( __CLASS__, 'continue_bulk_rename' ),
				'permission_callback' => $permission,
				'meta'                => self::meta( false, true, false ),
			)
		);

		wp_register_ability(
			self::CATEGORY . '/cancel-bulk-rename',
			array(
				'label'               => __( 'Stop the bulk rename', 'reinvent-rename-replace-media' ),
				'description'         => 'Stops the running bulk rename job. Files already renamed stay renamed (each can be undone with undo-change); the rest are left as they are. Returns how far the job got. The admin must approve this action.',
				'category'            => self::CATEGORY,
				'input_schema'        => $no_input,
				'execute_callback'    => array( __CLASS__, 'cancel_bulk_rename' ),
				'permission_callback' => $permission,
				'meta'                => self::meta( false ),
			)
		);

		wp_register_ability(
			self::CATEGORY . '/lock-media',
			array(
				'label'               => __( 'Lock or unlock media files', 'reinvent-rename-replace-media' ),
				'description'         => 'Locks files so they are never renamed (by rename-media, bulk renames or the plugin page), or unlocks them (locked: false). Use it when the admin wants to keep a file name as it is, e.g. a file linked from other websites or emails. Nothing else changes and it can be reversed by calling it again with the opposite value. At most 50 ids per call. The admin must approve this action.',
				'category'            => self::CATEGORY,
				'input_schema'        => array(
					'type'                 => 'object',
					'properties'           => array(
						'ids'    => $ids( self::MAX_ITEMS, 'Media Library ids (at most 50).' ),
						'locked' => array(
							'type'        => 'boolean',
							'description' => 'true to lock, false to unlock.',
						),
					),
					'required'             => array( 'ids', 'locked' ),
					'additionalProperties' => false,
				),
				'execute_callback'    => array( __CLASS__, 'lock_media' ),
				'permission_callback' => $permission,
				'meta'                => self::meta( false ),
			)
		);

		wp_register_ability(
			self::CATEGORY . '/replace-from-library',
			array(
				'label'               => __( 'Replace a file with another Media Library file', 'reinvent-rename-replace-media' ),
				'description'         => 'Replaces the file of one Media Library item (`id`) with a copy of another Media Library file (`source_id`), keeping the item\'s id, title, ALT text and every place that uses it; new image sizes are made and links to the old sizes are updated. Mode "keep_name" (default) keeps the current file name and needs the same file type; "new_name" uses the source file\'s name (needed when the type differs, e.g. PNG to JPG). The source item is not changed. Use it when the admin wants to swap an image everywhere it is used; a new file can\'t be sent through the chat, so the admin uploads it to the Media Library first. The old files are kept privately and the replace can be undone with undo-change using the returned history_id. Before approving, tell the admin which file will replace which. The admin must approve this action.',
				'category'            => self::CATEGORY,
				'input_schema'        => array(
					'type'                 => 'object',
					'properties'           => array(
						'id'        => array(
							'type'        => 'integer',
							'minimum'     => 1,
							'description' => 'Media Library id of the item whose file is replaced.',
						),
						'source_id' => array(
							'type'        => 'integer',
							'minimum'     => 1,
							'description' => 'Media Library id of the file to use instead.',
						),
						'mode'      => array(
							'type'        => 'string',
							'enum'        => array( 'keep_name', 'new_name' ),
							'description' => 'keep_name (default): keep the current file name, same file type only. new_name: use the source file\'s name.',
						),
					),
					'required'             => array( 'id', 'source_id' ),
					'additionalProperties' => false,
				),
				'execute_callback'    => array( __CLASS__, 'replace_from_library' ),
				'permission_callback' => array( __CLASS__, 'can_replace' ),
				'meta'                => self::meta( false, true, false ),
			)
		);

		wp_register_ability(
			self::CATEGORY . '/get-history',
			array(
				'label'               => __( 'Get rename and replace history', 'reinvent-rename-replace-media' ),
				'description'         => 'The history of renames and replaces, newest first: history_id, Media Library id and title, rename or replace, old and new file name, how many links were updated, when, whether it was undone and whether it can be undone now (only the newest change of a file can be undone). Search by old or new file name. Use the history_id with undo-change. Read-only.',
				'category'            => self::CATEGORY,
				'input_schema'        => array(
					'type'                 => 'object',
					'properties'           => array(
						'search'   => array(
							'type'        => 'string',
							'maxLength'   => 100,
							'description' => 'Part of the old or new file name. Leave out for all.',
						),
						'page'     => array(
							'type'    => 'integer',
							'minimum' => 1,
							'maximum' => 1000,
							'default' => 1,
						),
						'per_page' => array(
							'type'        => 'integer',
							'minimum'     => 1,
							'maximum'     => self::MAX_ITEMS,
							'default'     => 20,
							'description' => 'Changes per page (1-50).',
						),
					),
					'additionalProperties' => false,
					'default'              => array(),
				),
				'execute_callback'    => array( __CLASS__, 'get_history' ),
				'permission_callback' => $permission,
				'meta'                => $read,
			)
		);

		wp_register_ability(
			self::CATEGORY . '/undo-change',
			array(
				'label'               => __( 'Undo a rename or replace', 'reinvent-rename-replace-media' ),
				'description'         => 'Undoes renames or replaces from the history (history_ids from get-history, rename-media, start-bulk-rename or replace-from-library; at most 10, the newest is undone first): the files get their old names back, or the old file comes back after a replace, and the links are changed back. Only the newest change of a file can be undone and only once ("can_undo" in get-history). Before approving, tell the admin which files go back to which names. The admin must approve this action.',
				'category'            => self::CATEGORY,
				'input_schema'        => array(
					'type'                 => 'object',
					'properties'           => array(
						'history_ids' => $ids( self::MAX_UNDO, 'History ids (at most 10).' ),
					),
					'required'             => array( 'history_ids' ),
					'additionalProperties' => false,
				),
				'execute_callback'    => array( __CLASS__, 'undo_change' ),
				'permission_callback' => $permission,
				'meta'                => self::meta( false, true, false ),
			)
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
				'meta'                => self::meta( false ),
			)
		);

		wp_register_ability(
			self::CATEGORY . '/get-error-log-summary',
			array(
				'label'               => __( 'Get Rename & Replace Media error log summary', 'reinvent-rename-replace-media' ),
				'description'         => "Rename & Replace Media's error log for the last 30 days, grouped into problems (most frequent first): how many times, the latest message, where it happened (admin = the plugin's page, server = e.g. a bulk rename job), when it was last seen and on which page. Use it when the admin asks why renaming or replacing a file isn't working. Read-only.",
				'category'            => self::CATEGORY,
				'input_schema'        => $no_input,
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

	/**
	 * Replacing also needs the right to upload files, like the plugin's /replace route.
	 *
	 * @return bool
	 */
	public static function can_replace() {
		return Rwprm_Rest::can_manage() && current_user_can( 'upload_files' );
	}

	/**
	 * The data of one of the plugin's REST handlers, called in-process (same code as the admin page).
	 *
	 * @param string $handler Rwprm_Rest method.
	 * @param string $method  HTTP method.
	 * @param array  $params  Request parameters.
	 * @return array
	 */
	private static function rest_data( $handler, $method = 'GET', $params = array() ) {
		$request = new WP_REST_Request( $method, '/' . RWPRM_REST_NS );
		foreach ( $params as $key => $value ) {
			$request->set_param( $key, $value );
		}
		$response = call_user_func( array( 'Rwprm_Rest', $handler ), $request );
		$body     = $response instanceof WP_REST_Response ? $response->get_data() : array();
		return isset( $body['data'] ) && is_array( $body['data'] ) ? $body['data'] : array();
	}

	/**
	 * Short text for the chat.
	 *
	 * @param string $text Text.
	 * @param int    $max  Most characters.
	 * @return string
	 */
	private static function short( $text, $max = 100 ) {
		$text = trim( (string) $text );
		return mb_strlen( $text ) > $max ? mb_substr( $text, 0, $max - 1 ) . '…' : $text;
	}

	/**
	 * Clean, unique, positive IDs (at most $max).
	 *
	 * @param mixed $ids IDs.
	 * @param int   $max Most IDs.
	 * @return int[]
	 */
	private static function ids( $ids, $max ) {
		$ids = array_map( 'absint', is_array( $ids ) ? $ids : array() );
		return array_slice( array_values( array_unique( array_filter( $ids ) ) ), 0, $max );
	}

	/**
	 * The files and wanted names of a request: { items: [{ id, name? }] } (a missing name takes the plugin's
	 * suggestion) or { ids, pattern }.
	 *
	 * @param array $input Input.
	 * @param int   $max   Most items.
	 * @return array{id:int,name:string}[]|WP_Error
	 */
	private static function plan( $input, $max ) {
		$input = is_array( $input ) ? $input : array();
		$out   = array();
		if ( ! empty( $input['items'] ) && is_array( $input['items'] ) ) {
			if ( ! empty( $input['ids'] ) || ! empty( $input['pattern'] ) ) {
				return new WP_Error( 'rwprm_invalid', 'Send either `items` or `ids` with `pattern`, not both.', array( 'status' => 400 ) );
			}
			$seen = array();
			foreach ( array_slice( $input['items'], 0, $max ) as $item ) {
				$id = is_array( $item ) && isset( $item['id'] ) ? absint( $item['id'] ) : 0;
				if ( ! $id || isset( $seen[ $id ] ) ) {
					continue;
				}
				$seen[ $id ] = true;
				$name        = isset( $item['name'] ) && is_string( $item['name'] ) ? sanitize_text_field( mb_substr( $item['name'], 0, 200 ) ) : '';
				if ( '' === trim( $name ) && 'attachment' === get_post_type( $id ) ) {
					$name = Rwprm_Names::suggest( $id )['name'];
				}
				$out[] = array(
					'id'   => $id,
					'name' => $name,
				);
			}
		} elseif ( ! empty( $input['ids'] ) ) {
			$pattern = isset( $input['pattern'] ) && is_string( $input['pattern'] ) ? sanitize_text_field( mb_substr( $input['pattern'], 0, 200 ) ) : '';
			if ( '' === trim( $pattern ) ) {
				return new WP_Error( 'rwprm_invalid', 'Send a `pattern` with `ids`, e.g. "{title}".', array( 'status' => 400 ) );
			}
			$counter = 0;
			foreach ( self::ids( $input['ids'], $max ) as $id ) {
				$out[] = array(
					'id'   => $id,
					'name' => Rwprm_Names::from_pattern( $pattern, $id, ++$counter ),
				);
			}
		}
		if ( empty( $out ) ) {
			return new WP_Error( 'rwprm_invalid', 'Send `items` (id and name) or `ids` with a `pattern`.', array( 'status' => 400 ) );
		}
		return $out;
	}

	/**
	 * Bulk job progress in a small shape.
	 *
	 * @param array $progress Rwprm_Jobs::progress() result.
	 * @return array
	 */
	private static function job_state( $progress ) {
		$stats = isset( $progress['stats'] ) ? (array) $progress['stats'] : array();
		$out   = array(
			'state'         => (string) $progress['status'],
			'percent'       => (int) $progress['percent'],
			'done'          => (int) $progress['done'],
			'total'         => (int) $progress['total'],
			'renamed'       => isset( $stats['renamed'] ) ? (int) $stats['renamed'] : 0,
			'skipped'       => isset( $stats['skipped'] ) ? (int) $stats['skipped'] : 0,
			'failed'        => isset( $stats['failed'] ) ? (int) $stats['failed'] : 0,
			'links_updated' => isset( $stats['refs_updated'] ) ? (int) $stats['refs_updated'] : 0,
		);
		if ( ! empty( $progress['current']['title'] ) && 'running' === $progress['status'] ) {
			$out['current'] = self::short( $progress['current']['title'], 80 );
		}
		if ( ! empty( $progress['errors'] ) ) {
			$out['errors'] = array_map(
				function ( $error ) {
					return self::short( isset( $error['message'] ) ? $error['message'] : '', 200 );
				},
				array_slice( (array) $progress['errors'], -5 )
			);
		}
		if ( ! empty( $progress['finished_at'] ) ) {
			$out['finished_at'] = gmdate( 'c', (int) $progress['finished_at'] );
		}
		return $out;
	}

	/**
	 * A history row in a small shape.
	 *
	 * @param array $row Rwprm_History::format() row.
	 * @return array
	 */
	private static function history_item( $row ) {
		return array(
			'history_id'    => (int) $row['id'],
			'id'            => (int) $row['attachment_id'],
			'title'         => self::short( $row['title'], 80 ),
			'action'        => (string) $row['action'],
			'from'          => (string) $row['from'],
			'to'            => (string) $row['to'],
			'links_updated' => (int) $row['refs_updated'],
			'links_skipped' => (int) $row['refs_skipped'],
			'when'          => (string) $row['created_at'],
			'undone'        => null !== $row['undone_at'],
			'can_undo'      => (bool) $row['can_undo'],
		);
	}

	/**
	 * Ability: get-status. The plugin's /status data in a small shape.
	 *
	 * @return array
	 */
	public static function get_status() {
		$status = self::rest_data( 'status' );
		$last   = isset( $status['history']['last'] ) && is_array( $status['history']['last'] ) ? $status['history']['last'] : null;
		return array(
			'library'   => array(
				'files'          => (int) $status['library']['files'],
				'images'         => (int) $status['library']['images'],
				'poor_file_name' => (int) $status['library']['needs_name'],
				'locked'         => (int) $status['library']['locked'],
			),
			'history'   => array(
				'changes' => (int) $status['history']['count'],
				'newest'  => $last ? self::history_item( $last ) : null,
			),
			'redirects' => array(
				'old_urls' => (int) $status['redirects']['count'],
				'enabled'  => (bool) $status['redirects']['enabled'],
			),
			'bulk_job'  => self::job_state( $status['job'] ),
			'rename'    => array(
				'update_links'      => (bool) Rwprm_Settings::get( 'update_references' ),
				'update_title'      => (bool) Rwprm_Settings::get( 'update_title' ),
				'max_length'        => (int) Rwprm_Settings::get( 'max_length' ),
				'upload_naming'     => (string) Rwprm_Settings::get( 'upload_naming' ),
				'bulk_pattern'      => (string) Rwprm_Settings::get( 'bulk_pattern' ),
				'redirect_old_urls' => (bool) Rwprm_Settings::get( 'redirect_old_urls' ),
			),
		);
	}

	/**
	 * Ability: find-media. The plugin's /media list in a small shape.
	 *
	 * @param array $input search, filter, type, page, per_page.
	 * @return array
	 */
	public static function find_media( $input = array() ) {
		$input  = is_array( $input ) ? $input : array();
		$filter = isset( $input['filter'] ) && in_array( $input['filter'], array( 'needs_name', 'locked' ), true ) ? $input['filter'] : 'all';
		$data   = self::rest_data(
			'media',
			'GET',
			array(
				'page'     => isset( $input['page'] ) ? max( 1, min( 1000, (int) $input['page'] ) ) : 1,
				'per_page' => isset( $input['per_page'] ) ? max( 1, min( self::MAX_ITEMS, (int) $input['per_page'] ) ) : 20,
				'filter'   => $filter,
				'type'     => isset( $input['type'] ) && is_string( $input['type'] ) ? $input['type'] : 'all',
				'search'   => isset( $input['search'] ) && is_string( $input['search'] ) ? mb_substr( $input['search'], 0, 100 ) : '',
			)
		);
		$items  = array();
		foreach ( isset( $data['items'] ) ? (array) $data['items'] : array() as $item ) {
			$folder = dirname( (string) $item['rel'] );
			$row    = array(
				'id'     => (int) $item['id'],
				'title'  => self::short( $item['title'], 80 ),
				'alt'    => self::short( $item['alt'], 100 ),
				'file'   => (string) $item['file'],
				'folder' => '.' === $folder ? '' : $folder,
				'locked' => (bool) $item['locked'],
			);
			if ( $item['needs_name'] ) {
				$row['poor_name'] = (string) $item['reason'];
			}
			if ( '' !== $item['suggestion'] ) {
				$row['suggestion']      = (string) $item['suggestion'];
				$row['suggestion_from'] = (string) $item['suggestion_source'];
			}
			if ( ! empty( $item['parent']['title'] ) ) {
				$row['uploaded_to'] = self::short( $item['parent']['title'], 60 );
			}
			$items[] = $row;
		}
		$counts = isset( $data['counts'] ) ? (array) $data['counts'] : array();
		return array(
			'total'    => isset( $data['total'] ) ? (int) $data['total'] : 0,
			'page'     => isset( $data['page'] ) ? (int) $data['page'] : 1,
			'per_page' => isset( $data['per_page'] ) ? (int) $data['per_page'] : 20,
			'counts'   => array(
				'all'            => isset( $counts['all'] ) ? (int) $counts['all'] : 0,
				'poor_file_name' => isset( $counts['needs_name'] ) ? (int) $counts['needs_name'] : 0,
				'locked'         => isset( $counts['locked'] ) ? (int) $counts['locked'] : 0,
			),
			'items'    => $items,
		);
	}

	/**
	 * Where a rename would update links, for the chat: post titles plus counts of other places.
	 *
	 * @param array $refs Rwprm_Renamer::preview_references() result.
	 * @return array
	 */
	private static function links( $refs ) {
		$out    = array( 'will_update' => (int) $refs['updated'] );
		$places = isset( $refs['places'] ) ? (array) $refs['places'] : array();
		if ( ! empty( $places['post'] ) ) {
			$posts = array();
			foreach ( array_unique( array_map( 'intval', $places['post'] ) ) as $post_id ) {
				$posts[] = self::short( get_the_title( $post_id ), 60 ) . ' (#' . $post_id . ', ' . get_post_type( $post_id ) . ')';
			}
			$out['posts'] = array_slice( $posts, 0, 5 );
			if ( count( $posts ) > 5 ) {
				$out['more_posts'] = count( $posts ) - 5;
			}
		}
		$labels = array(
			'postmeta' => 'custom_fields_and_page_builders',
			'option'   => 'settings_and_widgets',
			'termmeta' => 'category_data',
			'usermeta' => 'user_data',
			'comment'  => 'comments',
		);
		foreach ( $labels as $kind => $label ) {
			if ( ! empty( $places[ $kind ] ) ) {
				$out[ $label ] = count( $places[ $kind ] );
			}
		}
		if ( ! empty( $refs['skipped'] ) ) {
			$out['cannot_update_safely'] = (int) $refs['skipped'];
		}
		return $out;
	}

	/**
	 * Ability: preview-rename. The plugin's /preview (new names, same-name clashes) plus the links that would change.
	 *
	 * @param array $input items, or ids + pattern.
	 * @return array|WP_Error
	 */
	public static function preview_rename( $input ) {
		$plan = self::plan( $input, self::MAX_ITEMS );
		if ( is_wp_error( $plan ) ) {
			return $plan;
		}
		$names = wp_list_pluck( $plan, 'name', 'id' );
		$data  = self::rest_data( 'preview', 'POST', array( 'items' => $plan ) );
		$links = (bool) Rwprm_Settings::get( 'update_references' );
		$count = 0;
		$items = array();
		foreach ( isset( $data['items'] ) ? (array) $data['items'] : array() as $row ) {
			$item = array(
				'id'   => (int) $row['id'],
				'from' => (string) $row['from'],
			);
			if ( $row['ok'] ) {
				$item['to'] = (string) $row['to'];
			}
			if ( '' === $names[ $row['id'] ] && 'attachment' === get_post_type( (int) $row['id'] ) ) {
				$item['problem'] = 'No name given and the plugin has no suggestion for this file: pass a name.';
			} elseif ( '' !== $row['problem'] ) {
				$item['problem'] = (string) $row['problem'];
			}
			if ( $row['ok'] && $links ) {
				if ( $count < self::MAX_LINK_COUNTS ) {
					++$count;
					$refs = Rwprm_Renamer::preview_references( (int) $row['id'], $names[ $row['id'] ] );
					if ( ! is_wp_error( $refs ) ) {
						$item['links'] = self::links( $refs );
					}
				} else {
					$item['links'] = 'not counted (only the first 10 files are counted)';
				}
			}
			$items[] = $item;
		}
		$also = array();
		if ( ! $links ) {
			$also[] = 'The "update links" setting is off: posts and pages keep the old file names.';
		}
		if ( Rwprm_Settings::get( 'redirect_old_urls' ) ) {
			$also[] = 'Old file URLs will redirect to the new files.';
		}
		if ( Rwprm_Settings::get( 'update_title' ) ) {
			$also[] = 'The Media Library title of each file becomes its new name.';
		}
		return array(
			'items' => $items,
			'also'  => $also,
		);
	}

	/**
	 * Ability: rename-media. Rwprm_Renamer::rename() per file (same as the /rename route), time-boxed.
	 *
	 * @param array $input items.
	 * @return array|WP_Error
	 */
	public static function rename_media( $input ) {
		$plan = self::plan( array( 'items' => is_array( $input ) && isset( $input['items'] ) ? $input['items'] : array() ), self::MAX_RENAME );
		if ( is_wp_error( $plan ) ) {
			return $plan;
		}
		$deadline = microtime( true ) + rwprm_time_budget();
		$renamed  = array();
		$failed   = array();
		$not_done = array();
		foreach ( $plan as $item ) {
			if ( microtime( true ) >= $deadline || rwprm_memory_tight() ) {
				$not_done[] = $item['id'];
				continue;
			}
			if ( '' === $item['name'] && 'attachment' === get_post_type( $item['id'] ) ) {
				$failed[] = array(
					'id'    => $item['id'],
					'error' => 'No name given and the plugin has no suggestion for this file: pass a name.',
				);
				continue;
			}
			$res = Rwprm_Renamer::rename( $item['id'], $item['name'] );
			if ( is_wp_error( $res ) ) {
				$failed[] = array(
					'id'    => $item['id'],
					'error' => $res->get_error_message(),
				);
				continue;
			}
			$renamed[] = array(
				'history_id'    => (int) $res['history_id'],
				'id'            => (int) $res['id'],
				'from'          => (string) $res['from'],
				'to'            => (string) $res['to'],
				'links_updated' => (int) $res['refs_updated'],
				'links_skipped' => (int) $res['refs_skipped'],
			);
		}
		$out = array(
			'renamed' => $renamed,
			'failed'  => $failed,
		);
		if ( $not_done ) {
			$out['not_done'] = $not_done;
		}
		return $out;
	}

	/**
	 * Ability: start-bulk-rename. Rwprm_Jobs::start() (same as /job/start), then one time-boxed step.
	 *
	 * @param array $input items, or ids + pattern.
	 * @return array|WP_Error
	 */
	public static function start_bulk_rename( $input ) {
		if ( 'running' === Rwprm_Jobs::job()['status'] ) {
			return new WP_Error( 'rwprm_job_running', 'A bulk rename is already running. Call continue-bulk-rename until it is finished, or cancel-bulk-rename first.', array( 'status' => 409 ) );
		}
		$input = is_array( $input ) ? $input : array();
		$plan  = self::plan( $input, self::MAX_BULK );
		if ( is_wp_error( $plan ) ) {
			return $plan;
		}
		$no_name = array();
		foreach ( $plan as $item ) {
			if ( '' === $item['name'] ) {
				$no_name[] = $item['id'];
			}
		}
		// A pattern goes to the job as on the plugin page, which also saves it as the default bulk pattern.
		$params = empty( $input['items'] ) ? array(
			'ids'     => wp_list_pluck( $plan, 'id' ),
			'pattern' => sanitize_text_field( (string) $input['pattern'] ),
		) : array( 'items' => $plan );
		Rwprm_Jobs::start( $params );
		$progress = Rwprm_Jobs::step();
		$out      = array(
			'started'  => true,
			'finished' => 'running' !== $progress['status'],
			'job'      => self::job_state( $progress ),
		);
		if ( $no_name ) {
			$out['skipped_no_name'] = $no_name;
		}
		return $out;
	}

	/**
	 * Ability: continue-bulk-rename. One time-boxed Rwprm_Jobs::step() (same as /job/step).
	 *
	 * @return array
	 */
	public static function continue_bulk_rename() {
		$progress = Rwprm_Jobs::step();
		$out      = array(
			'finished' => 'running' !== $progress['status'],
			'job'      => self::job_state( $progress ),
		);
		if ( ! empty( $progress['busy'] ) ) {
			$out['busy'] = 'Another request is renaming right now; call again in a few seconds.';
		}
		return $out;
	}

	/**
	 * Ability: cancel-bulk-rename. Rwprm_Jobs::cancel() (same as /job/cancel), reporting how far the job got.
	 *
	 * @return array
	 */
	public static function cancel_bulk_rename() {
		$before = Rwprm_Jobs::progress( Rwprm_Jobs::job() );
		Rwprm_Jobs::cancel();
		return array(
			'cancelled'  => 'running' === $before['status'],
			'job_before' => self::job_state( $before ),
		);
	}

	/**
	 * Ability: lock-media. The plugin's /lock route.
	 *
	 * @param array $input ids, locked.
	 * @return array|WP_Error
	 */
	public static function lock_media( $input ) {
		$input = is_array( $input ) ? $input : array();
		$ids   = self::ids( isset( $input['ids'] ) ? $input['ids'] : array(), self::MAX_ITEMS );
		if ( empty( $ids ) || ! isset( $input['locked'] ) || ! is_bool( $input['locked'] ) ) {
			return new WP_Error( 'rwprm_invalid', 'Send `ids` and `locked` (true or false).', array( 'status' => 400 ) );
		}
		$found = array_values(
			array_filter(
				$ids,
				function ( $id ) {
					return 'attachment' === get_post_type( $id );
				}
			)
		);
		$data  = self::rest_data(
			'lock',
			'POST',
			array(
				'ids'    => $found,
				'locked' => $input['locked'],
			)
		);
		return array(
			'locked'    => $input['locked'],
			'updated'   => isset( $data['updated'] ) ? (int) $data['updated'] : 0,
			'ids'       => $found,
			'not_found' => array_values( array_diff( $ids, $found ) ),
		);
	}

	/**
	 * Ability: replace-from-library. Copies the source item's file to a temporary file and hands it to
	 * Rwprm_Replacer::replace(), the same code as the /replace upload.
	 *
	 * @param array $input id, source_id, mode.
	 * @return array|WP_Error
	 */
	public static function replace_from_library( $input ) {
		$input  = is_array( $input ) ? $input : array();
		$id     = isset( $input['id'] ) ? absint( $input['id'] ) : 0;
		$source = isset( $input['source_id'] ) ? absint( $input['source_id'] ) : 0;
		$mode   = isset( $input['mode'] ) && 'new_name' === $input['mode'] ? 'new_name' : 'keep_name';
		if ( ! $id || ! $source || $id === $source ) {
			return new WP_Error( 'rwprm_invalid', 'Send `id` (the item to replace) and a different `source_id` (the file to use).', array( 'status' => 400 ) );
		}
		if ( 'attachment' !== get_post_type( $id ) || 'attachment' !== get_post_type( $source ) ) {
			return new WP_Error( 'not_found', __( 'Media item not found.', 'reinvent-rename-replace-media' ), array( 'status' => 404 ) );
		}
		// The source's original upload (before WordPress scaled it), and only from the uploads folder.
		$file = function_exists( 'wp_get_original_image_path' ) && wp_attachment_is_image( $source ) ? wp_get_original_image_path( $source, true ) : '';
		$file = $file ? $file : (string) get_attached_file( $source, true );
		if ( '' === $file || '' === rwprm_rel_path( $file ) || ! is_file( $file ) || ! is_readable( $file ) ) {
			return new WP_Error( 'rwprm_no_source', 'The source file is missing or outside the uploads folder.', array( 'status' => 400 ) );
		}
		$name = wp_basename( $file );
		$tmp  = wp_tempnam( $name );
		if ( ! $tmp || ! @copy( $file, $tmp ) ) { // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged -- Failure handled below.
			if ( $tmp ) {
				wp_delete_file( $tmp );
			}
			return new WP_Error( 'rwprm_copy_failed', 'The source file couldn\'t be copied, so nothing was changed.', array( 'status' => 500 ) );
		}
		$res = Rwprm_Replacer::replace( $id, $tmp, $name, $mode );
		wp_delete_file( $tmp );
		if ( is_wp_error( $res ) ) {
			return $res;
		}
		return array(
			'history_id'    => (int) $res['history_id'],
			'id'            => (int) $res['id'],
			'from'          => (string) $res['from'],
			'to'            => (string) $res['to'],
			'source_file'   => $name,
			'links_updated' => (int) $res['refs_updated'],
			'links_skipped' => (int) $res['refs_skipped'],
		);
	}

	/**
	 * Ability: get-history. Rwprm_History::query() (same as /history) in a small shape.
	 *
	 * @param array $input search, page, per_page.
	 * @return array
	 */
	public static function get_history( $input = array() ) {
		$input = is_array( $input ) ? $input : array();
		$data  = Rwprm_History::query(
			isset( $input['page'] ) ? max( 1, min( 1000, (int) $input['page'] ) ) : 1,
			isset( $input['per_page'] ) ? max( 1, min( self::MAX_ITEMS, (int) $input['per_page'] ) ) : 20,
			isset( $input['search'] ) && is_string( $input['search'] ) ? sanitize_text_field( mb_substr( $input['search'], 0, 100 ) ) : ''
		);
		return array(
			'total'    => (int) $data['total'],
			'page'     => (int) $data['page'],
			'per_page' => (int) $data['per_page'],
			'items'    => array_map( array( __CLASS__, 'history_item' ), $data['items'] ),
		);
	}

	/**
	 * Ability: undo-change. Rwprm_Renamer::undo() per history id (same as /history/undo), newest first.
	 *
	 * @param array $input history_ids.
	 * @return array|WP_Error
	 */
	public static function undo_change( $input ) {
		$ids = self::ids( is_array( $input ) && isset( $input['history_ids'] ) ? $input['history_ids'] : array(), self::MAX_UNDO );
		if ( empty( $ids ) ) {
			return new WP_Error( 'rwprm_invalid', 'Send `history_ids` from get-history.', array( 'status' => 400 ) );
		}
		rsort( $ids );
		$undone = array();
		$failed = array();
		foreach ( $ids as $history_id ) {
			$row = Rwprm_History::get( $history_id );
			$res = Rwprm_Renamer::undo( $history_id );
			if ( is_wp_error( $res ) ) {
				$failed[] = array(
					'history_id' => $history_id,
					'error'      => $res->get_error_message(),
				);
				continue;
			}
			$undone[] = array(
				'history_id' => $history_id,
				'id'         => (int) $row['attachment_id'],
				'action'     => (string) $row['action'],
				'file_now'   => wp_basename( (string) get_attached_file( (int) $row['attachment_id'], true ) ),
			);
		}
		return array(
			'undone' => $undone,
			'failed' => $failed,
		);
	}
}
