<?php
/**
 * Update links to renamed files everywhere WordPress and plugins store them.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Exact search & replace of relative upload paths in posts, meta, options and comments.
 *
 * Only full relative paths are replaced (e.g. "2024/05/beach-300x200.jpg", plus its
 * JSON-escaped "2024\/05\/beach-300x200.jpg"), longest first, so absolute URLs, relative
 * URLs and CDN URLs all follow and similar names are never touched.
 */
class Rwprm_References {

	/**
	 * Places that hold links: table, ID column, value column, a column to filter on,
	 * and the values of that column to leave alone.
	 *
	 * @return array<int,array{table:string,id:string,col:string,tag:string,skip:callable,kind:string}>
	 */
	private static function places() {
		global $wpdb;
		$post_types = function ( $tag ) {
			return in_array( $tag, array( 'revision', 'attachment' ), true );
		};
		$none       = function () {
			return false;
		};
		return array(
			array(
				'table' => $wpdb->posts,
				'id'    => 'ID',
				'col'   => 'post_content',
				'tag'   => 'post_type',
				'skip'  => $post_types,
				'kind'  => 'post',
			),
			array(
				'table' => $wpdb->posts,
				'id'    => 'ID',
				'col'   => 'post_excerpt',
				'tag'   => 'post_type',
				'skip'  => $post_types,
				'kind'  => 'post',
			),
			array(
				'table' => $wpdb->postmeta,
				'id'    => 'meta_id',
				'col'   => 'meta_value',
				'tag'   => 'meta_key',
				'skip'  => function ( $tag ) {
					// The attachment's own data is rewritten separately.
					return in_array( $tag, array( '_wp_attached_file', '_wp_attachment_metadata', '_wp_attachment_backup_sizes' ), true );
				},
				'kind'  => 'postmeta',
			),
			array(
				'table' => $wpdb->options,
				'id'    => 'option_id',
				'col'   => 'option_value',
				'tag'   => 'option_name',
				'skip'  => function ( $tag ) {
					return 0 === strpos( $tag, '_transient_' ) || 0 === strpos( $tag, '_site_transient_' ) || 0 === strpos( $tag, 'rwprm_' );
				},
				'kind'  => 'option',
			),
			array(
				'table' => $wpdb->termmeta,
				'id'    => 'meta_id',
				'col'   => 'meta_value',
				'tag'   => 'meta_key',
				'skip'  => $none,
				'kind'  => 'termmeta',
			),
			array(
				'table' => $wpdb->usermeta,
				'id'    => 'umeta_id',
				'col'   => 'meta_value',
				'tag'   => 'meta_key',
				'skip'  => $none,
				'kind'  => 'usermeta',
			),
			array(
				'table' => $wpdb->comments,
				'id'    => 'comment_ID',
				'col'   => 'comment_content',
				'tag'   => 'comment_type',
				'skip'  => $none,
				'kind'  => 'comment',
			),
		);
	}

	/**
	 * Replace pairs of relative paths everywhere.
	 *
	 * With $dry_run nothing is written: the counts are what a real run would update and skip, and `places`
	 * lists the rows (kind => IDs) that would change, for previews.
	 *
	 * @param array<string,string> $pairs   Old relative path => new relative path.
	 * @param string               $needle  Common prefix to find candidate rows, e.g. "2024/05/beach".
	 * @param bool                 $dry_run Only count, change nothing.
	 * @return array{updated:int,skipped:int,places?:array<string,int[]>}
	 */
	public static function replace( $pairs, $needle, $dry_run = false ) {
		global $wpdb;
		$out   = array(
			'updated' => 0,
			'skipped' => 0,
		);
		$pairs = array_filter(
			$pairs,
			function ( $to, $from ) {
				return '' !== $from && $from !== $to;
			},
			ARRAY_FILTER_USE_BOTH
		);
		if ( ! $pairs || '' === $needle ) {
			return $out;
		}

		// Both plain and JSON-escaped forms, longest first.
		$map = array();
		foreach ( $pairs as $old => $new ) {
			$map[ $old ]                            = $new;
			$map[ str_replace( '/', '\\/', $old ) ] = str_replace( '/', '\\/', $new );
		}
		uksort(
			$map,
			function ( $a, $b ) {
				return strlen( $b ) - strlen( $a );
			}
		);

		$like_plain   = '%' . $wpdb->esc_like( $needle ) . '%';
		$like_escaped = '%' . $wpdb->esc_like( str_replace( '/', '\\/', $needle ) ) . '%';
		$touched      = array();

		foreach ( self::places() as $place ) {
			$last = 0;
			do {
				// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Paged scan for rows that mention the file.
				$rows  = $wpdb->get_results( $wpdb->prepare( 'SELECT %i AS id, %i AS val, %i AS tag FROM %i WHERE %i > %d AND ( %i LIKE %s OR %i LIKE %s ) ORDER BY %i ASC LIMIT 200', $place['id'], $place['col'], $place['tag'], $place['table'], $place['id'], $last, $place['col'], $like_plain, $place['col'], $like_escaped, $place['id'] ), ARRAY_A );
				$found = count( $rows );
				foreach ( $rows as $row ) {
					$last = (int) $row['id'];
					if ( call_user_func( $place['skip'], (string) $row['tag'] ) ) {
						continue;
					}
					$new = self::replace_value( (string) $row['val'], $map );
					if ( null === $new ) {
						++$out['skipped'];
						continue;
					}
					if ( $new === $row['val'] ) {
						continue;
					}
					if ( $dry_run ) {
						++$out['updated'];
						$touched[ $place['kind'] ][] = $last;
						continue;
					}
					// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Targeted update of one row found above.
					$wpdb->update( $place['table'], array( $place['col'] => $new ), array( $place['id'] => $last ) );
					++$out['updated'];
					$touched[ $place['kind'] ][] = $last;
				}
			} while ( 200 === $found );
		}

		if ( $dry_run ) {
			$out['places'] = $touched;
			return $out;
		}
		self::flush_caches( $touched );
		return $out;
	}

	/**
	 * Replace inside one stored value. Serialized values are decoded (objects not
	 * allowed), walked and re-encoded so string lengths stay correct.
	 *
	 * @param string               $value Stored value.
	 * @param array<string,string> $map   Search => replace.
	 * @return string|null New value, or null when it can't be updated safely.
	 */
	public static function replace_value( $value, $map ) {
		if ( is_serialized( $value ) ) {
			$data = @unserialize( trim( $value ), array( 'allowed_classes' => false ) ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged, WordPress.PHP.DiscouragedPHPFunctions.serialize_unserialize -- allowed_classes=false prevents object injection; values with objects are skipped.
			if ( false === $data && 'b:0;' !== trim( $value ) ) {
				return null;
			}
			if ( self::has_object( $data ) ) {
				return null;
			}
			$data = self::walk( $data, $map );
			// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.serialize_serialize -- Re-encoding the value we decoded.
			return serialize( $data );
		}
		return strtr( $value, $map );
	}

	/**
	 * Replace in every string of an array.
	 *
	 * @param mixed                $data Data.
	 * @param array<string,string> $map  Search => replace.
	 * @return mixed
	 */
	private static function walk( $data, $map ) {
		if ( is_string( $data ) ) {
			// Nested serialized strings (some plugins double-encode).
			if ( is_serialized( $data ) ) {
				$inner = self::replace_value( $data, $map );
				return null === $inner ? $data : $inner;
			}
			return strtr( $data, $map );
		}
		if ( is_array( $data ) ) {
			$out = array();
			foreach ( $data as $key => $item ) {
				$out[ is_string( $key ) ? strtr( $key, $map ) : $key ] = self::walk( $item, $map );
			}
			return $out;
		}
		return $data;
	}

	/**
	 * Whether decoded data contains an object (re-encoding it would lose the class).
	 *
	 * @param mixed $data Data.
	 * @return bool
	 */
	private static function has_object( $data ) {
		if ( is_object( $data ) ) {
			return true;
		}
		if ( is_array( $data ) ) {
			foreach ( $data as $item ) {
				if ( self::has_object( $item ) ) {
					return true;
				}
			}
		}
		return false;
	}

	/**
	 * Clear caches for changed rows, Elementor's generated CSS and page caches.
	 *
	 * @param array<string,int[]> $touched Changed row IDs by kind.
	 * @return void
	 */
	private static function flush_caches( $touched ) {
		global $wpdb;
		if ( ! $touched ) {
			return;
		}
		foreach ( isset( $touched['post'] ) ? array_unique( $touched['post'] ) : array() as $post_id ) {
			clean_post_cache( $post_id );
		}
		if ( ! empty( $touched['postmeta'] ) ) {
			$ids          = array_values( array_unique( $touched['postmeta'] ) );
			$placeholders = implode( ',', array_fill( 0, count( $ids ), '%d' ) );
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.PreparedSQLPlaceholders.UnfinishedPrepare -- Placeholders built above.
			$posts = $wpdb->get_col( $wpdb->prepare( "SELECT DISTINCT post_id FROM {$wpdb->postmeta} WHERE meta_id IN ($placeholders)", $ids ) );
			foreach ( $posts as $post_id ) {
				wp_cache_delete( (int) $post_id, 'post_meta' );
				clean_post_cache( (int) $post_id );
			}
		}
		if ( ! empty( $touched['option'] ) ) {
			wp_cache_delete( 'alloptions', 'options' );
			wp_cache_delete( 'notoptions', 'options' );
			$ids          = array_values( array_unique( $touched['option'] ) );
			$placeholders = implode( ',', array_fill( 0, count( $ids ), '%d' ) );
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.PreparedSQLPlaceholders.UnfinishedPrepare -- Placeholders built above.
			foreach ( $wpdb->get_col( $wpdb->prepare( "SELECT option_name FROM {$wpdb->options} WHERE option_id IN ($placeholders)", $ids ) ) as $name ) {
				wp_cache_delete( $name, 'options' );
			}
		}
		foreach ( array(
			'termmeta' => 'term_meta',
			'usermeta' => 'user_meta',
		) as $kind => $group ) {
			if ( ! empty( $touched[ $kind ] ) ) {
				wp_cache_flush_group( $group );
			}
		}
		self::purge_page_caches();
	}

	/**
	 * Elementor CSS and common page-cache plugins.
	 *
	 * @return void
	 */
	public static function purge_page_caches() {
		if ( class_exists( '\Elementor\Plugin' ) && isset( \Elementor\Plugin::$instance->files_manager ) ) {
			\Elementor\Plugin::$instance->files_manager->clear_cache();
		}
		if ( function_exists( 'rocket_clean_domain' ) ) {
			rocket_clean_domain();
		}
		if ( function_exists( 'w3tc_flush_all' ) ) {
			w3tc_flush_all();
		}
		if ( function_exists( 'sg_cachepress_purge_cache' ) ) {
			sg_cachepress_purge_cache();
		}
		do_action( 'litespeed_purge_all' ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- LiteSpeed Cache's public purge hook.
		do_action( 'rwprm_purge_caches' );
	}
}
