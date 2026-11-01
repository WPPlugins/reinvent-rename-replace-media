<?php
/**
 * Admin page, script loading and plugin links.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Admin wiring.
 */
class Rwprm_Admin {

	/**
	 * Admin page hook suffix.
	 *
	 * @var string
	 */
	private static $hook = '';

	/**
	 * Hooks.
	 *
	 * @return void
	 */
	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ) );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'enqueue' ) );
		add_action( 'admin_init', array( __CLASS__, 'activation_redirect' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( RWPRM_FILE ), array( __CLASS__, 'action_links' ) );
	}

	/**
	 * Page URL.
	 *
	 * @param array $args Extra query args.
	 * @return string
	 */
	public static function url( $args = array() ) {
		return add_query_arg( array_merge( array( 'page' => RWPRM_MENU_SLUG ), $args ), admin_url( 'upload.php' ) );
	}

	/**
	 * Media > Rename & Replace.
	 *
	 * @return void
	 */
	public static function menu() {
		self::$hook = (string) add_media_page(
			__( 'Rename & Replace Media', 'reinvent-rename-replace-media' ),
			__( 'Rename & Replace', 'reinvent-rename-replace-media' ),
			apply_filters( 'rwprm_capability', 'manage_options' ),
			RWPRM_MENU_SLUG,
			array( __CLASS__, 'render' )
		);
		// Also listed under the shared "Reinvent WP" menu; the page itself stays under Media.
		Rwprm_Hub::add_app( __( 'Rename & Replace Media', 'reinvent-rename-replace-media' ), 'upload.php?page=' . RWPRM_MENU_SLUG, apply_filters( 'rwprm_capability', 'manage_options' ) );
	}

	/**
	 * Mount point for React.
	 *
	 * @return void
	 */
	public static function render() {
		echo '<div id="rwprm-admin"><noscript>' . esc_html__( 'Rename & Replace Media needs JavaScript.', 'reinvent-rename-replace-media' ) . '</noscript></div>';
	}

	/**
	 * Load the React bundle on our page only.
	 *
	 * @param string $hook Current admin page.
	 * @return void
	 */
	public static function enqueue( $hook ) {
		if ( $hook !== self::$hook ) {
			return;
		}
		$base   = 'public/js/rwprm-admin-v' . RWPRM_VERSION;
		$vendor = RWPRM_DIR . $base . '-vendor.js';
		$deps   = array();
		if ( file_exists( $vendor ) ) {
			wp_enqueue_script( 'rwprm-admin-vendor', RWPRM_URL . $base . '-vendor.js', array(), RWPRM_VERSION, true );
			$deps[] = 'rwprm-admin-vendor';
		}
		wp_enqueue_script( 'rwprm-admin', RWPRM_URL . $base . '-main.js', $deps, RWPRM_VERSION, true );

		$user = wp_get_current_user();
		wp_localize_script(
			'rwprm-admin',
			RWPRM_JS_GLOBAL,
			array(
				'rest_root'        => esc_url_raw( rest_url( RWPRM_REST_NS ) ),
				'nonce_rest'       => wp_create_nonce( 'wp_rest' ),
				'site_url'         => home_url(),
				'admin_url'        => admin_url(),
				'page_url'         => self::url(),
				'media_url'        => admin_url( 'upload.php' ),
				'uploads_url'      => rwprm_uploads()['baseurl'],
				'assets_url'       => RWPRM_URL . 'public/',
				'site_lang'        => get_bloginfo( 'language' ),
				'version'          => RWPRM_VERSION,
				'max_upload_bytes' => (int) wp_max_upload_size(),
				'email'            => $user->user_email,
				'name'             => $user->display_name,
				'is_premium'       => false,
				'credential'       => array(
					'license_id'  => '',
					'plugin_id'   => '',
					'user_id'     => '',
					'website_url' => home_url(),
					'version'     => RWPRM_VERSION,
					'email'       => '',
				),
			)
		);
	}

	/**
	 * Open the plugin once right after activation.
	 *
	 * @return void
	 */
	public static function activation_redirect() {
		if ( ! get_option( 'rwprm_do_activation_redirect' ) ) {
			return;
		}
		delete_option( 'rwprm_do_activation_redirect' );
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only check of the bulk activation flag.
		if ( wp_doing_ajax() || is_network_admin() || isset( $_GET['activate-multi'] ) ) {
			return;
		}
		wp_safe_redirect( self::url() );
		exit;
	}

	/**
	 * "Open" link on the Plugins screen.
	 *
	 * @param array $links Links.
	 * @return array
	 */
	public static function action_links( $links ) {
		array_unshift( $links, '<a href="' . esc_url( self::url() ) . '">' . esc_html__( 'Open', 'reinvent-rename-replace-media' ) . '</a>' );
		return $links;
	}
}
