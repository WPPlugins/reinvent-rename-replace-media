<?php
/**
 * Plugin-wide constants.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'RWPRM_SLUG', 'reinvent-rename-replace-media' );
define( 'RWPRM_PREFIX', 'rwprm' );
define( 'RWPRM_REST_NS', 'rwprm/v1' );
define( 'RWPRM_MENU_SLUG', 'rwprm-rename' );
define( 'RWPRM_JS_GLOBAL', 'rwprm_data' );
define( 'RWPRM_OPTION_SETTINGS', 'rwprm_settings' );
define( 'RWPRM_OPTION_JOB', 'rwprm_job' );
define( 'RWPRM_OPTION_ERRORS', 'rwprm_errors' );
define( 'RWPRM_OPTION_TRASH_SECRET', 'rwprm_trash_secret' );
define( 'RWPRM_OPTION_DB_VERSION', 'rwprm_db_version' );
define( 'RWPRM_DB_VERSION', '1' );
define( 'RWPRM_CRON_TICK', 'rwprm_job_tick' );
define( 'RWPRM_LOCK_META', '_rwprm_locked' );
define( 'RWPRM_REINVENT_BACKEND', 'https://services.reinventwp.com/api/reinvent' );
define( 'RWPRM_EMAIL', 'reinventwp@gmail.com' );
