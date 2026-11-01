<?php
/**
 * Uninstall: remove plugin data only if the user asked for it. Renamed files keep
 * their new names; only the history (undo) and redirects go away.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

$rwprm_settings = get_option( 'rwprm_settings', array() );
if ( empty( $rwprm_settings['delete_data_on_uninstall'] ) ) {
	return;
}

global $wpdb, $wp_filesystem;
foreach ( array( 'rwprm_history', 'rwprm_moves' ) as $rwprm_table ) {
	// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.DirectDatabaseQuery.SchemaChange -- Removing our own tables on uninstall.
	$wpdb->query( $wpdb->prepare( 'DROP TABLE IF EXISTS %i', $wpdb->prefix . $rwprm_table ) );
}
foreach ( array( 'rwprm_settings', 'rwprm_job', 'rwprm_errors', 'rwprm_trash_secret', 'rwprm_db_version', 'rwprm_do_activation_redirect' ) as $rwprm_option ) {
	delete_option( $rwprm_option );
}
delete_post_meta_by_key( '_rwprm_locked' );

// Old files kept for undo go too: the user asked to remove everything.
require_once ABSPATH . 'wp-admin/includes/file.php';
if ( WP_Filesystem() ) {
	$rwprm_dir = trailingslashit( wp_get_upload_dir()['basedir'] ) . 'reinvent-rename-replace-media';
	if ( $wp_filesystem->is_dir( $rwprm_dir ) ) {
		$wp_filesystem->delete( $rwprm_dir, true );
	}
}
delete_transient( 'rwprm_job_lock' );
wp_clear_scheduled_hook( 'rwprm_job_tick' );
