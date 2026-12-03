<?php
/**
 * Plugin Name:       Reinvent Rename & Replace Media
 * Plugin URI:        https://wordpress.org/plugins/reinvent-rename-replace-media
 * Description:       Give images SEO-friendly file names and replace files without breaking links. Updates every link (page builders included), keeps old URLs working with redirects, and every change can be undone.
 * Version:           1.1.0
 * Requires at least: 6.2
 * Requires PHP:      7.4
 * Author:            Reinvent WP
 * Author URI:        https://reinventwp.com
 * License:           GPLv2 or later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       reinvent-rename-replace-media
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'RWPRM_VERSION', '1.1.0' );
define( 'RWPRM_FILE', __FILE__ );
define( 'RWPRM_DIR', plugin_dir_path( __FILE__ ) );
define( 'RWPRM_URL', plugin_dir_url( __FILE__ ) );

require_once RWPRM_DIR . 'constants.php';
require_once RWPRM_DIR . 'includes/utils.php';
require_once RWPRM_DIR . 'includes/class-rwprm-db.php';
require_once RWPRM_DIR . 'includes/class-rwprm-settings.php';
require_once RWPRM_DIR . 'includes/class-rwprm-names.php';
require_once RWPRM_DIR . 'includes/class-rwprm-files.php';
require_once RWPRM_DIR . 'includes/class-rwprm-references.php';
require_once RWPRM_DIR . 'includes/class-rwprm-history.php';
require_once RWPRM_DIR . 'includes/class-rwprm-renamer.php';
require_once RWPRM_DIR . 'includes/class-rwprm-replacer.php';
require_once RWPRM_DIR . 'includes/class-rwprm-redirects.php';
require_once RWPRM_DIR . 'includes/class-rwprm-upload.php';
require_once RWPRM_DIR . 'includes/class-rwprm-jobs.php';
require_once RWPRM_DIR . 'includes/class-rwprm-error-log.php';
require_once RWPRM_DIR . 'includes/class-rwprm-rest.php';
require_once RWPRM_DIR . 'includes/class-rwprm-abilities.php';
require_once RWPRM_DIR . 'includes/class-rwprm-hub.php';
require_once RWPRM_DIR . 'includes/class-rwprm-admin.php';
require_once RWPRM_DIR . 'includes/class-rwprm-media-library.php';

if ( defined( 'WP_CLI' ) && WP_CLI ) {
	require_once RWPRM_DIR . 'includes/class-rwprm-cli.php';
}

register_activation_hook( __FILE__, 'rwprm_activate' );
register_deactivation_hook( __FILE__, 'rwprm_deactivate' );

/**
 * Create tables, default settings and the one-time redirect flag.
 *
 * @return void
 */
function rwprm_activate() {
	Rwprm_DB::install();
	Rwprm_Settings::ensure_defaults();
	add_option( 'rwprm_do_activation_redirect', true );
}

/**
 * Stop background work. Data stays until the plugin is uninstalled.
 *
 * @return void
 */
function rwprm_deactivate() {
	wp_clear_scheduled_hook( RWPRM_CRON_TICK );
}

add_action( 'plugins_loaded', 'rwprm_boot' );

/**
 * Wire up every component.
 *
 * @return void
 */
function rwprm_boot() {
	Rwprm_DB::maybe_upgrade();
	Rwprm_Upload::init();
	Rwprm_Redirects::init();
	Rwprm_Jobs::init();
	Rwprm_Rest::init();
	Rwprm_Abilities::init();
	Rwprm_Hub::init();
	Rwprm_Admin::init();
	Rwprm_Media_Library::init();
}
