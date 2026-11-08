<?php
/**
 * Media Library entry points: "Rename" and "Replace file" links.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Links from the Media Library into the plugin's screens.
 */
class Rwprm_Media_Library {

	/**
	 * Hooks.
	 *
	 * @return void
	 */
	public static function init() {
		add_filter( 'media_row_actions', array( __CLASS__, 'row_actions' ), 10, 2 );
		add_filter( 'attachment_fields_to_edit', array( __CLASS__, 'details_field' ), 10, 2 );
	}

	/**
	 * Whether the current user may use the plugin.
	 *
	 * @return bool
	 */
	private static function allowed() {
		return current_user_can( apply_filters( 'rwprm_capability', 'manage_options' ) );
	}

	/**
	 * Admin URL of a screen with an item preselected.
	 *
	 * @param string $tab tab_rename|tab_replace.
	 * @param int    $id  Attachment ID.
	 * @return string
	 */
	public static function url( $tab, $id ) {
		// add_query_arg() doesn't encode values and esc_url() strips a raw ">", which turned
		// the path into "tabs_maintab_replace" and opened the Home tab instead.
		return add_query_arg(
			array(
				'page'      => RWPRM_MENU_SLUG,
				'path'      => rawurlencode( 'tabs_main>' . $tab ),
				'id'        => (int) $id,
				'highlight' => 0,
			),
			admin_url( 'upload.php' )
		);
	}

	/**
	 * Row actions in list view.
	 *
	 * @param array   $actions Actions.
	 * @param WP_Post $post    Attachment.
	 * @return array
	 */
	public static function row_actions( $actions, $post ) {
		if ( ! self::allowed() ) {
			return $actions;
		}
		$actions['rwprm_rename']  = '<a href="' . esc_url( self::url( 'tab_rename', $post->ID ) ) . '">' . esc_html__( 'Rename', 'reinvent-rename-replace-media' ) . '</a>';
		$actions['rwprm_replace'] = '<a href="' . esc_url( self::url( 'tab_replace', $post->ID ) ) . '">' . esc_html__( 'Replace file', 'reinvent-rename-replace-media' ) . '</a>';
		return $actions;
	}

	/**
	 * Links in the attachment details (grid modal and edit screen).
	 *
	 * @param array   $fields Fields.
	 * @param WP_Post $post   Attachment.
	 * @return array
	 */
	public static function details_field( $fields, $post ) {
		if ( ! self::allowed() ) {
			return $fields;
		}
		$fields['rwprm_links'] = array(
			'label' => __( 'File', 'reinvent-rename-replace-media' ),
			'input' => 'html',
			'html'  => '<a class="button" href="' . esc_url( self::url( 'tab_rename', $post->ID ) ) . '">' . esc_html__( 'Rename', 'reinvent-rename-replace-media' ) . '</a> <a class="button" href="' . esc_url( self::url( 'tab_replace', $post->ID ) ) . '">' . esc_html__( 'Replace file', 'reinvent-rename-replace-media' ) . '</a>',
		);
		return $fields;
	}
}
