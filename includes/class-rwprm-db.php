<?php
/**
 * Custom tables.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Tables: rwprm_history (every rename/replace, for undo) and rwprm_moves (old → new paths, for redirects).
 */
class Rwprm_DB {

	/**
	 * Full table name.
	 *
	 * @param string $name history|moves.
	 * @return string
	 */
	public static function table( $name ) {
		global $wpdb;
		return $wpdb->prefix . 'rwprm_' . $name;
	}

	/**
	 * Create or update tables.
	 *
	 * @return void
	 */
	public static function install() {
		global $wpdb;
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		$charset = $wpdb->get_charset_collate();
		$history = self::table( 'history' );
		$moves   = self::table( 'moves' );
		dbDelta(
			"CREATE TABLE $history (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			attachment_id bigint(20) unsigned NOT NULL DEFAULT 0,
			action varchar(20) NOT NULL DEFAULT '',
			old_rel varchar(1000) NOT NULL DEFAULT '',
			new_rel varchar(1000) NOT NULL DEFAULT '',
			files longtext NULL,
			old_meta longtext NULL,
			new_meta longtext NULL,
			trash longtext NULL,
			refs_updated int(11) unsigned NOT NULL DEFAULT 0,
			refs_skipped int(11) unsigned NOT NULL DEFAULT 0,
			user_id bigint(20) unsigned NOT NULL DEFAULT 0,
			created_at datetime NOT NULL DEFAULT '0000-00-00 00:00:00',
			undone_at datetime NULL DEFAULT NULL,
			PRIMARY KEY  (id),
			KEY attachment_id (attachment_id)
			) $charset;"
		);
		dbDelta(
			"CREATE TABLE $moves (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			history_id bigint(20) unsigned NOT NULL DEFAULT 0,
			old_hash char(32) NOT NULL DEFAULT '',
			old_rel varchar(1000) NOT NULL DEFAULT '',
			new_rel varchar(1000) NOT NULL DEFAULT '',
			PRIMARY KEY  (id),
			KEY old_hash (old_hash),
			KEY history_id (history_id)
			) $charset;"
		);
		update_option( RWPRM_OPTION_DB_VERSION, RWPRM_DB_VERSION, false );
	}

	/**
	 * Install tables after updates.
	 *
	 * @return void
	 */
	public static function maybe_upgrade() {
		if ( get_option( RWPRM_OPTION_DB_VERSION ) !== RWPRM_DB_VERSION ) {
			self::install();
		}
	}
}
