<?php
/**
 * Lightweight activity log.
 *
 * Errors are always recorded; informational entries only when debug mode is
 * on. The log is a capped ring buffer kept in a single non-autoloaded option,
 * so it never grows unbounded and never joins the autoload payload.
 *
 * @package Byvano_For_WooCommerce
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Log store.
 */
class Byvano_Logger {

	const OPTION   = 'byvano_logs';
	const MAX_ROWS = 200;

	/**
	 * Record an error. Always stored.
	 *
	 * @param string $message Human readable message.
	 * @param array  $context Optional key/value context.
	 */
	public static function error( $message, $context = array() ) {
		self::write( 'error', $message, $context );
	}

	/**
	 * Record a warning. Always stored.
	 *
	 * @param string $message Human readable message.
	 * @param array  $context Optional key/value context.
	 */
	public static function warning( $message, $context = array() ) {
		self::write( 'warning', $message, $context );
	}

	/**
	 * Record an informational entry. Stored only when debug mode is enabled.
	 *
	 * @param string $message Human readable message.
	 * @param array  $context Optional key/value context.
	 */
	public static function info( $message, $context = array() ) {
		if ( ! Byvano_Settings::debug_enabled() ) {
			return;
		}

		self::write( 'info', $message, $context );
	}

	/**
	 * Append an entry to the ring buffer.
	 *
	 * @param string $level   One of error, warning, info.
	 * @param string $message Human readable message.
	 * @param array  $context Optional key/value context.
	 */
	private static function write( $level, $message, $context = array() ) {
		$rows = get_option( self::OPTION, array() );

		if ( ! is_array( $rows ) ) {
			$rows = array();
		}

		$rows[] = array(
			'time'    => time(),
			'level'   => $level,
			'message' => self::redact( (string) $message ),
			'context' => self::redact_context( $context ),
		);

		if ( count( $rows ) > self::MAX_ROWS ) {
			$rows = array_slice( $rows, -self::MAX_ROWS );
		}

		update_option( self::OPTION, $rows, false );
	}

	/**
	 * Strip anything that looks like an API key or bearer token from a string.
	 *
	 * @param string $text Raw text.
	 * @return string
	 */
	private static function redact( $text ) {
		$key = Byvano_Settings::api_key();

		if ( '' !== $key ) {
			$text = str_replace( $key, '[redacted]', $text );
		}

		$text = preg_replace( '/\b(bv|byv|rxk|rxc)_[A-Za-z0-9_\-]{8,}/', '[redacted]', $text );
		$text = preg_replace( '/(apiKey|api_key|token|secret)=[^&\s]+/i', '$1=[redacted]', $text );

		return (string) $text;
	}

	/**
	 * Redact a context array, keeping it small and scalar.
	 *
	 * @param array $context Raw context.
	 * @return array
	 */
	private static function redact_context( $context ) {
		if ( ! is_array( $context ) ) {
			return array();
		}

		$clean = array();

		foreach ( $context as $key => $value ) {
			if ( is_array( $value ) || is_object( $value ) ) {
				$value = wp_json_encode( $value );
			}

			$clean[ sanitize_key( $key ) ] = substr( self::redact( (string) $value ), 0, 300 );

			if ( count( $clean ) >= 8 ) {
				break;
			}
		}

		return $clean;
	}

	/**
	 * Stored entries, newest first.
	 *
	 * @param int $limit Maximum rows to return.
	 * @return array
	 */
	public static function get_entries( $limit = 100 ) {
		$rows = get_option( self::OPTION, array() );

		if ( ! is_array( $rows ) ) {
			return array();
		}

		$rows = array_reverse( $rows );

		return array_slice( $rows, 0, max( 1, (int) $limit ) );
	}

	/**
	 * Empty the log.
	 */
	public static function clear() {
		update_option( self::OPTION, array(), false );
	}
}
