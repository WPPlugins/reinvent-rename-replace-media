<?php
/**
 * Bulk renames as a resumable background job.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * One job at a time. Each step renames until the time budget is used, then saves its place.
 */
class Rwprm_Jobs {

	const LOCK = 'rwprm_job_lock';

	/**
	 * Hooks.
	 *
	 * @return void
	 */
	public static function init() {
		add_action( RWPRM_CRON_TICK, array( __CLASS__, 'cron_tick' ) );
	}

	/**
	 * Current job, or an idle state.
	 *
	 * @return array
	 */
	public static function job() {
		$job = get_option( RWPRM_OPTION_JOB );
		return is_array( $job ) && ! empty( $job['status'] ) ? $job : array( 'status' => 'idle' );
	}

	/**
	 * Persist job state.
	 *
	 * @param array $job Job.
	 * @return void
	 */
	private static function save( $job ) {
		$job['updated_at'] = time();
		update_option( RWPRM_OPTION_JOB, $job, false );
	}

	/**
	 * Start a rename job from explicit names or a pattern.
	 *
	 * @param array  $params  {items:[{id,name}]} or {ids:int[], pattern}.
	 * @param string $trigger manual|cli.
	 * @return array Progress.
	 */
	public static function start( $params, $trigger = 'manual' ) {
		$items = array();
		if ( ! empty( $params['items'] ) && is_array( $params['items'] ) ) {
			foreach ( $params['items'] as $item ) {
				if ( isset( $item['id'] ) ) {
					$items[] = array(
						'id'   => absint( $item['id'] ),
						'name' => isset( $item['name'] ) ? sanitize_text_field( (string) $item['name'] ) : '',
					);
				}
			}
		} elseif ( ! empty( $params['ids'] ) ) {
			$pattern = isset( $params['pattern'] ) ? sanitize_text_field( (string) $params['pattern'] ) : '{title}';
			Rwprm_Settings::save( array( 'bulk_pattern' => $pattern ) );
			$counter = 0;
			foreach ( array_map( 'absint', (array) $params['ids'] ) as $id ) {
				$items[] = array(
					'id'   => $id,
					'name' => Rwprm_Names::from_pattern( $pattern, $id, ++$counter ),
				);
			}
		}
		$items = array_slice( array_values( array_filter( $items, fn( $i ) => $i['id'] > 0 ) ), 0, 5000 );

		$job = array(
			'status'       => 'running',
			'trigger'      => $trigger,
			'items'        => $items,
			'index'        => 0,
			'total'        => count( $items ),
			'stats'        => array(),
			'current'      => null,
			'errors'       => array(),
			'started_at'   => time(),
			'last_step_at' => 0,
		);
		delete_transient( self::LOCK );
		self::save( $job );
		self::schedule_tick();
		return self::progress( $job );
	}

	/**
	 * Stop. Renames already done stay done (and can be undone from History).
	 *
	 * @return array
	 */
	public static function cancel() {
		delete_option( RWPRM_OPTION_JOB );
		delete_transient( self::LOCK );
		wp_clear_scheduled_hook( RWPRM_CRON_TICK );
		return self::progress( array( 'status' => 'idle' ) );
	}

	/**
	 * Rename until the time budget is used.
	 *
	 * @param float|null $budget Seconds.
	 * @return array Progress.
	 */
	public static function step( $budget = null ) {
		$job = self::job();
		if ( 'running' !== $job['status'] ) {
			return self::progress( $job );
		}
		if ( get_transient( self::LOCK ) ) {
			$progress         = self::progress( $job );
			$progress['busy'] = true;
			return $progress;
		}
		$budget = null === $budget ? rwprm_time_budget() : (float) $budget;
		set_transient( self::LOCK, 1, (int) ceil( $budget ) + 60 );
		$deadline = microtime( true ) + $budget;

		while ( $job['index'] < $job['total'] && microtime( true ) < $deadline && ! rwprm_memory_tight() ) {
			$item           = $job['items'][ $job['index'] ];
			$job['current'] = array(
				'id'    => $item['id'],
				'title' => get_the_title( $item['id'] ),
			);
			try {
				if ( '' === $item['name'] ) {
					self::bump( $job, 'skipped' );
				} else {
					$res = Rwprm_Renamer::rename( $item['id'], $item['name'] );
					if ( is_wp_error( $res ) ) {
						$code = $res->get_error_code();
						self::bump( $job, in_array( $code, array( 'same_name', 'locked' ), true ) ? 'skipped' : 'failed' );
						if ( ! in_array( $code, array( 'same_name', 'locked' ), true ) && count( $job['errors'] ) < 50 ) {
							$job['errors'][] = array(
								/* translators: 1: item title, 2: error */
								'message' => sprintf( __( '%1$s: %2$s', 'reinvent-rename-replace-media' ), $job['current']['title'], $res->get_error_message() ),
								'time'    => time(),
							);
						}
					} else {
						self::bump( $job, 'renamed' );
						self::bump( $job, 'refs_updated', $res['refs_updated'] );
					}
				}
			} catch ( Throwable $e ) {
				self::bump( $job, 'failed' );
				Rwprm_Error_Log::add( 'Rename job: ' . $e->getMessage(), 'PHP jobs' );
			}
			++$job['index'];
			self::save( $job );
		}

		if ( $job['index'] >= $job['total'] ) {
			$job['status']      = 'done';
			$job['finished_at'] = time();
			$job['current']     = null;
		}
		$job['last_step_at'] = time();
		self::save( $job );
		delete_transient( self::LOCK );
		if ( 'running' === $job['status'] ) {
			self::schedule_tick();
		} else {
			wp_clear_scheduled_hook( RWPRM_CRON_TICK );
		}
		return self::progress( $job );
	}

	/**
	 * Continue from WP-Cron when no browser has driven the job recently.
	 *
	 * @return void
	 */
	public static function cron_tick() {
		$job = self::job();
		if ( 'running' !== $job['status'] ) {
			return;
		}
		if ( time() - (int) $job['last_step_at'] < 20 ) {
			self::schedule_tick();
			return;
		}
		self::step();
	}

	/**
	 * Queue the next cron tick if none is pending.
	 *
	 * @return void
	 */
	private static function schedule_tick() {
		if ( ! wp_next_scheduled( RWPRM_CRON_TICK ) ) {
			wp_schedule_single_event( time() + 30, RWPRM_CRON_TICK );
		}
	}

	/**
	 * Progress payload for the UI.
	 *
	 * @param array $job Job.
	 * @return array
	 */
	public static function progress( $job ) {
		$total = isset( $job['total'] ) ? (int) $job['total'] : 0;
		$done  = isset( $job['index'] ) ? (int) $job['index'] : 0;
		return array(
			'status'      => $job['status'],
			'percent'     => 'done' === $job['status'] ? 100 : ( $total ? (int) min( 99, floor( $done / $total * 100 ) ) : 0 ),
			'done'        => $done,
			'total'       => $total,
			'label'       => __( 'Renaming files and updating links…', 'reinvent-rename-replace-media' ),
			'current'     => isset( $job['current'] ) ? $job['current'] : null,
			'stats'       => isset( $job['stats'] ) ? $job['stats'] : array(),
			'errors'      => isset( $job['errors'] ) ? $job['errors'] : array(),
			'started_at'  => isset( $job['started_at'] ) ? (int) $job['started_at'] : 0,
			'finished_at' => isset( $job['finished_at'] ) ? (int) $job['finished_at'] : 0,
		);
	}

	/**
	 * Increment a stat.
	 *
	 * @param array  $job Job.
	 * @param string $key Stat.
	 * @param int    $by  Amount.
	 * @return void
	 */
	private static function bump( &$job, $key, $by = 1 ) {
		$job['stats'][ $key ] = ( isset( $job['stats'][ $key ] ) ? (int) $job['stats'][ $key ] : 0 ) + (int) $by;
	}
}
