<?php
/**
 * Environment and connectivity diagnostics.
 *
 * @package Byvano_For_WooCommerce
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Diagnostics collector.
 */
class Byvano_Diagnostics {

	/**
	 * Minimum versions the plugin is built against.
	 */
	const MIN_PHP = '7.4';
	const MIN_WP  = '5.8';
	const MIN_WC  = '6.0';

	/**
	 * Collect environment facts. Read-only, makes no network calls.
	 *
	 * @return array
	 */
	public static function environment() {
		global $wp_version;

		$wc_version = self::woocommerce_version();

		return array(
			array(
				'label'  => __( 'Plugin version', 'byvano-for-woocommerce' ),
				'value'  => BYVANO_VERSION,
				'status' => 'ok',
			),
			array(
				'label'  => __( 'PHP version', 'byvano-for-woocommerce' ),
				'value'  => PHP_VERSION,
				'status' => version_compare( PHP_VERSION, self::MIN_PHP, '>=' ) ? 'ok' : 'error',
			),
			array(
				'label'  => __( 'WordPress version', 'byvano-for-woocommerce' ),
				'value'  => $wp_version,
				'status' => version_compare( $wp_version, self::MIN_WP, '>=' ) ? 'ok' : 'error',
			),
			array(
				'label'  => __( 'WooCommerce version', 'byvano-for-woocommerce' ),
				'value'  => $wc_version ? $wc_version : __( 'Not active', 'byvano-for-woocommerce' ),
				'status' => ( $wc_version && version_compare( $wc_version, self::MIN_WC, '>=' ) ) ? 'ok' : 'error',
			),
			array(
				'label'  => __( 'Site uses HTTPS', 'byvano-for-woocommerce' ),
				'value'  => is_ssl() ? __( 'Yes', 'byvano-for-woocommerce' ) : __( 'No', 'byvano-for-woocommerce' ),
				'status' => is_ssl() ? 'ok' : 'warning',
			),
			array(
				'label'  => __( 'Outgoing HTTP requests', 'byvano-for-woocommerce' ),
				'value'  => self::external_requests_blocked()
					? __( 'Blocked by WP_HTTP_BLOCK_EXTERNAL', 'byvano-for-woocommerce' )
					: __( 'Allowed', 'byvano-for-woocommerce' ),
				'status' => self::external_requests_blocked() ? 'error' : 'ok',
			),
			array(
				'label'  => __( 'Max upload size', 'byvano-for-woocommerce' ),
				'value'  => size_format( wp_max_upload_size() ),
				'status' => wp_max_upload_size() >= ( 8 * MB_IN_BYTES ) ? 'ok' : 'warning',
			),
			array(
				'label'  => __( 'Large file uploads', 'byvano-for-woocommerce' ),
				'value'  => Byvano_API::can_stream()
					? __( 'Streamed from disk (cURL)', 'byvano-for-woocommerce' )
					: __( 'In memory, limited to 20 MB (cURL not available)', 'byvano-for-woocommerce' ),
				'status' => Byvano_API::can_stream() ? 'ok' : 'warning',
			),
			array(
				'label'  => __( 'Storefront analytics', 'byvano-for-woocommerce' ),
				'value'  => Byvano_Settings::analytics_enabled()
					? __( 'On', 'byvano-for-woocommerce' )
					: __( 'Off', 'byvano-for-woocommerce' ),
				'status' => 'ok',
			),
			array(
				'label'  => __( 'API environment', 'byvano-for-woocommerce' ),
				'value'  => 'custom' === Byvano_Settings::environment()
					? __( 'Custom', 'byvano-for-woocommerce' )
					: __( 'Production', 'byvano-for-woocommerce' ),
				'status' => 'custom' === Byvano_Settings::environment() ? 'warning' : 'ok',
			),
			array(
				'label'  => __( 'API endpoint', 'byvano-for-woocommerce' ),
				'value'  => Byvano_Settings::api_base(),
				'status' => 'ok',
			),
			array(
				'label'  => __( 'Response cache', 'byvano-for-woocommerce' ),
				'value'  => Byvano_Settings::cache_ttl() > 0
					/* translators: %d: cache lifetime in seconds. */
					? sprintf( __( 'Enabled (%d seconds)', 'byvano-for-woocommerce' ), Byvano_Settings::cache_ttl() )
					: __( 'Disabled', 'byvano-for-woocommerce' ),
				'status' => 'ok',
			),
			array(
				'label'  => __( 'Debug logging', 'byvano-for-woocommerce' ),
				'value'  => Byvano_Settings::debug_enabled()
					? __( 'On', 'byvano-for-woocommerce' )
					: __( 'Off', 'byvano-for-woocommerce' ),
				'status' => 'ok',
			),
		);
	}

	/**
	 * Whether WooCommerce is loaded.
	 *
	 * @return bool
	 */
	public static function woocommerce_active() {
		return class_exists( 'WooCommerce' );
	}

	/**
	 * Active WooCommerce version, or an empty string.
	 *
	 * @return string
	 */
	public static function woocommerce_version() {
		if ( defined( 'WC_VERSION' ) ) {
			return WC_VERSION;
		}

		return '';
	}

	/**
	 * Whether WordPress is configured to block outgoing HTTP requests.
	 *
	 * @return bool
	 */
	public static function external_requests_blocked() {
		if ( ! defined( 'WP_HTTP_BLOCK_EXTERNAL' ) || ! WP_HTTP_BLOCK_EXTERNAL ) {
			return false;
		}

		$host = wp_parse_url( Byvano_Settings::api_base(), PHP_URL_HOST );

		if ( ! $host || ! defined( 'WP_ACCESSIBLE_HOSTS' ) ) {
			return true;
		}

		$allowed = array_map( 'trim', explode( ',', WP_ACCESSIBLE_HOSTS ) );

		foreach ( $allowed as $pattern ) {
			if ( '' === $pattern ) {
				continue;
			}

			// WP_ACCESSIBLE_HOSTS supports a leading wildcard.
			$regex = '/^' . str_replace( '\*', '.*', preg_quote( $pattern, '/' ) ) . '$/i';

			if ( preg_match( $regex, $host ) ) {
				return false;
			}
		}

		return true;
	}

	/**
	 * Human readable "time ago" for the last successful sync.
	 *
	 * @return string
	 */
	public static function last_sync_label() {
		$stamp = Byvano_Settings::last_sync();

		if ( ! $stamp ) {
			return __( 'Never', 'byvano-for-woocommerce' );
		}

		/* translators: %s: human readable time difference, e.g. "5 mins". */
		return sprintf( __( '%s ago', 'byvano-for-woocommerce' ), human_time_diff( $stamp, time() ) );
	}
}
