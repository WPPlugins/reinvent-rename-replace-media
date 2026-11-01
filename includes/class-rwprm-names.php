<?php
/**
 * File names: cleaning, spotting bad names, suggestions and patterns.
 *
 * @package RenameReplaceMedia
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Pure helpers around file names.
 */
class Rwprm_Names {

	/**
	 * Camera, phone and app default name prefixes (followed by digits).
	 */
	const CAMERA = 'img|dsc|dscn|dscf|dcim|pxl|mvimg|gopr|dji|sam|photo|image|pic|picture|screenshot|screen-shot|capture|untitled|unnamed|download|whatsapp-image|fb-img|fbimg|signal';

	/**
	 * Words that say nothing about the image.
	 */
	const GENERIC = 'image|photo|picture|img|file|untitled|default|placeholder|unnamed|download|new|copy';

	/**
	 * Clean a name for use as a file stem: lowercase, no accents, a-z0-9 and hyphens.
	 *
	 * @param string $name Raw name (no extension).
	 * @param int    $max  Maximum length.
	 * @return string
	 */
	public static function clean( $name, $max = 0 ) {
		$max  = $max > 0 ? $max : (int) Rwprm_Settings::get( 'max_length' );
		$name = remove_accents( wp_strip_all_tags( (string) $name ) );
		$name = strtolower( $name );
		$name = preg_replace( '/[^a-z0-9]+/', '-', $name );
		$name = trim( (string) $name, '-' );
		if ( strlen( $name ) > $max ) {
			$name = rtrim( substr( $name, 0, $max ), '-' );
			// Don't cut a word in half when a hyphen is close.
			$cut = strrpos( $name, '-' );
			if ( false !== $cut && $cut > $max * 0.6 ) {
				$name = substr( $name, 0, $cut );
			}
		}
		return $name;
	}

	/**
	 * Base stem of a file name, without size, scaled, rotated or edit suffixes.
	 *
	 * @param string $basename File name with extension.
	 * @return string
	 */
	public static function stem( $basename ) {
		$stem = pathinfo( (string) $basename, PATHINFO_FILENAME );
		$stem = preg_replace( '/-(scaled|rotated)$/', '', $stem );
		$stem = preg_replace( '/-e\d{10,}$/', '', $stem );
		return (string) $stem;
	}

	/**
	 * Why a name is bad for SEO, or '' when it's fine.
	 *
	 * @param string $basename File name with extension.
	 * @return string
	 */
	public static function problem( $basename ) {
		$stem = strtolower( self::stem( $basename ) );
		if ( preg_match( '/^screen-?shot/', $stem ) ) {
			return __( 'Screenshot name', 'reinvent-rename-replace-media' );
		}
		if ( preg_match( '/^(' . self::CAMERA . ')[-_ ]?\d/', $stem ) ) {
			return __( 'Camera or app default name', 'reinvent-rename-replace-media' );
		}
		if ( preg_match( '/[0-9a-f]{16,}/', $stem ) || preg_match( '/^[0-9a-f]{8}-[0-9a-f]{4}-/', $stem ) ) {
			return __( 'Random characters', 'reinvent-rename-replace-media' );
		}
		if ( preg_match( '/^[0-9_\-]+$/', $stem ) ) {
			return __( 'Only numbers', 'reinvent-rename-replace-media' );
		}
		if ( preg_match( '/^(' . self::GENERIC . ')(-\d+)?$/', $stem ) ) {
			return __( 'Too generic', 'reinvent-rename-replace-media' );
		}
		return '';
	}

	/**
	 * MySQL/MariaDB regular expression matching bad names in _wp_attached_file.
	 * Kept in sync with problem().
	 *
	 * @return string
	 */
	public static function sql_regexp() {
		$suffix = '(-scaled|-rotated)?(-e[0-9]{10,})?';
		return '(^|/)((' . self::CAMERA . ')[-_ ]?[0-9][^/]*|screen-?shot[^/]*|[0-9_-]+' . $suffix . '\\.[a-z0-9]+|(' . self::GENERIC . ')(-[0-9]+)?' . $suffix . '\\.[a-z0-9]+|[^/]*[0-9a-f]{16,}[^/]*)$';
	}

	/**
	 * A better name for an attachment, from its title, ALT text or parent post.
	 *
	 * @param int $id Attachment ID.
	 * @return array{name:string,source:string}
	 */
	public static function suggest( $id ) {
		$current = self::stem( wp_basename( (string) get_attached_file( $id ) ) );
		$options = array(
			'title'      => get_the_title( $id ),
			'alt'        => (string) get_post_meta( $id, '_wp_attachment_image_alt', true ),
			'post_title' => wp_get_post_parent_id( $id ) ? get_the_title( wp_get_post_parent_id( $id ) ) : '',
		);
		foreach ( $options as $source => $text ) {
			$clean = self::clean( $text );
			if ( '' === $clean || $clean === $current || '' !== self::problem( $clean . '.jpg' ) ) {
				continue;
			}
			return array(
				'name'   => $clean,
				'source' => $source,
			);
		}
		return array(
			'name'   => '',
			'source' => '',
		);
	}

	/**
	 * Fill a pattern for an attachment.
	 *
	 * @param string $pattern Pattern with {tokens}.
	 * @param int    $id      Attachment ID.
	 * @param int    $counter Position in the batch (1-based).
	 * @return string Clean name, or '' when it comes out empty.
	 */
	public static function from_pattern( $pattern, $id, $counter = 1 ) {
		$post   = get_post( $id );
		$parent = $post && $post->post_parent ? get_the_title( $post->post_parent ) : '';
		$date   = $post ? strtotime( $post->post_date ) : time();
		$tokens = array(
			'{title}'      => get_the_title( $id ),
			'{alt}'        => (string) get_post_meta( $id, '_wp_attachment_image_alt', true ),
			'{post_title}' => $parent,
			'{name}'       => self::stem( wp_basename( (string) get_attached_file( $id ) ) ),
			'{date}'       => gmdate( 'Y-m-d', $date ),
			'{year}'       => gmdate( 'Y', $date ),
			'{month}'      => gmdate( 'm', $date ),
			'{counter}'    => (string) $counter,
			'{site}'       => get_bloginfo( 'name' ),
			'{id}'         => (string) $id,
		);
		$filled = strtr( (string) $pattern, array_map( 'strval', $tokens ) );
		return self::clean( $filled );
	}
}
