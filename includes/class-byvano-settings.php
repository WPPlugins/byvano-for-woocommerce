<?php
/**
 * Plugin settings accessors.
 *
 * Central place for every option the plugin reads, so defaults live in one
 * spot and the rest of the plugin never touches get_option() directly.
 *
 * @package Byvano_For_WooCommerce
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Settings store.
 */
class Byvano_Settings {

	const DEFAULT_API_BASE = 'https://byvano.com/api/v1/woocommerce';
	const DEFAULT_SITE_URL = 'https://byvano.com';
	const DEFAULT_CACHE_TTL = 300;
	const MAX_CACHE_TTL     = 3600;

	/**
	 * Option name => default value.
	 *
	 * @var array
	 */
	private static $defaults = array(
		'byvano_environment'      => 'production',
		'byvano_api_base'         => '',
		'byvano_debug_mode'       => 0,
		'byvano_cache_ttl'        => self::DEFAULT_CACHE_TTL,
		'byvano_homepage_widget'  => '',
		'byvano_product_widget'   => '',
		'byvano_shop_widget'      => '',
		'byvano_homepage_layout'  => 'carousel',
		'byvano_product_layout'   => 'carousel',
		'byvano_shop_layout'      => 'carousel',
		'byvano_widget_analytics' => 'no',
	);

	/**
	 * Options that hold credentials or account details. They are only needed
	 * on Byvano screens and API calls, so they are stored with autoload off.
	 *
	 * @var array
	 */
	private static $private_options = array(
		'byvano_api_key',
		'byvano_account_name',
		'byvano_account_email',
		'byvano_account_plan',
	);

	/**
	 * Seed default options on activation. Never overwrites existing values.
	 */
	public static function install_defaults() {
		foreach ( self::$defaults as $option => $value ) {
			add_option( $option, $value );
		}
	}

	/**
	 * Resolved API base URL, without a trailing slash.
	 *
	 * The API key is sent to this address, so it is locked down:
	 * - the address must use https;
	 * - the host must be byvano.com (or a subdomain of it).
	 *
	 * A developer can lift the host restriction by defining
	 * BYVANO_DEV_API_BASE in wp-config.php: set it to true to allow any https
	 * address saved in the settings, or to a full URL to force that address.
	 * Anything that fails validation falls back to the production endpoint, so
	 * a bad setting can never break the connection or leak the key.
	 *
	 * @return string
	 */
	public static function api_base() {
		$base = '';

		if ( defined( 'BYVANO_DEV_API_BASE' ) && is_string( BYVANO_DEV_API_BASE ) && '' !== BYVANO_DEV_API_BASE ) {
			$dev = untrailingslashit( trim( BYVANO_DEV_API_BASE ) );

			if ( preg_match( '#^https?://[^\s/]+#i', $dev ) ) {
				return $dev;
			}
		}

		if ( 'custom' === self::environment() ) {
			$base = trim( (string) get_option( 'byvano_api_base', '' ) );
		}

		if ( '' === $base || ! self::is_allowed_api_base( $base ) ) {
			$base = self::DEFAULT_API_BASE;
		}

		/**
		 * Filters the Byvano API base URL.
		 *
		 * The filtered value is validated again; a value that is not allowed
		 * is replaced with the production endpoint.
		 *
		 * @param string $base API base URL without trailing slash.
		 */
		$filtered = (string) apply_filters( 'byvano_api_base', untrailingslashit( $base ) );

		if ( ! self::is_allowed_api_base( $filtered ) ) {
			$filtered = self::DEFAULT_API_BASE;
		}

		return untrailingslashit( $filtered );
	}

	/**
	 * Whether a URL may be used as the API base.
	 *
	 * @param string $url Candidate URL.
	 * @return bool
	 */
	public static function is_allowed_api_base( $url ) {
		$url   = trim( (string) $url );
		$parts = wp_parse_url( $url );

		if ( empty( $parts['scheme'] ) || empty( $parts['host'] ) ) {
			return false;
		}

		if ( 'https' !== strtolower( $parts['scheme'] ) ) {
			return false;
		}

		if ( ! empty( $parts['user'] ) || ! empty( $parts['pass'] ) ) {
			return false;
		}

		if ( self::dev_hosts_allowed() ) {
			return true;
		}

		$host = strtolower( $parts['host'] );

		return 'byvano.com' === $host || '.byvano.com' === substr( $host, -11 );
	}

	/**
	 * Whether wp-config.php opted in to non-Byvano API hosts.
	 *
	 * @return bool
	 */
	public static function dev_hosts_allowed() {
		return defined( 'BYVANO_DEV_API_BASE' ) && BYVANO_DEV_API_BASE;
	}

	/**
	 * Base URL of the key-authenticated Byvano API used by the scheduler,
	 * e.g. https://byvano.com/api/v1 (no trailing slash).
	 *
	 * @return string
	 */
	public static function public_api_base() {
		return self::site_url() . '/api/v1';
	}

	/**
	 * Public Byvano site URL, derived from the API base.
	 *
	 * @return string
	 */
	public static function site_url() {
		$parts = wp_parse_url( self::api_base() );

		if ( empty( $parts['scheme'] ) || empty( $parts['host'] ) ) {
			return self::DEFAULT_SITE_URL;
		}

		$url = $parts['scheme'] . '://' . $parts['host'];

		if ( ! empty( $parts['port'] ) ) {
			$url .= ':' . $parts['port'];
		}

		return $url;
	}

	/**
	 * Current environment identifier.
	 *
	 * @return string Either 'production' or 'custom'.
	 */
	public static function environment() {
		$env = (string) get_option( 'byvano_environment', 'production' );

		return 'custom' === $env ? 'custom' : 'production';
	}

	/**
	 * Whether verbose logging is enabled.
	 *
	 * @return bool
	 */
	public static function debug_enabled() {
		return (bool) get_option( 'byvano_debug_mode', 0 );
	}

	/**
	 * Cache lifetime for remote GET responses, in seconds. 0 disables caching.
	 *
	 * @return int
	 */
	public static function cache_ttl() {
		$ttl = (int) get_option( 'byvano_cache_ttl', self::DEFAULT_CACHE_TTL );

		if ( $ttl < 0 ) {
			$ttl = 0;
		}

		if ( $ttl > self::MAX_CACHE_TTL ) {
			$ttl = self::MAX_CACHE_TTL;
		}

		return $ttl;
	}

	/**
	 * Whether the storefront widget may send visitor analytics events.
	 *
	 * @return bool
	 */
	public static function analytics_enabled() {
		return 'yes' === get_option( 'byvano_widget_analytics', 'no' );
	}

	/**
	 * Save an option with autoload switched off.
	 *
	 * @param string $option Option name.
	 * @param mixed  $value  Option value.
	 */
	public static function set_private_option( $option, $value ) {
		if ( false === get_option( $option, false ) ) {
			add_option( $option, $value, '', false );
			return;
		}

		update_option( $option, $value, false );
	}

	/**
	 * Switch autoload off for credential and account options written by
	 * versions before 2.5.0.
	 */
	public static function unautoload_private_options() {
		if ( function_exists( 'wp_set_option_autoload_values' ) ) {
			$map = array();

			foreach ( self::$private_options as $option ) {
				if ( false !== get_option( $option, false ) ) {
					$map[ $option ] = false;
				}
			}

			if ( $map ) {
				wp_set_option_autoload_values( $map );
			}

			return;
		}

		// WordPress < 6.4: re-create the option, which is the only way to
		// change its autoload flag when the value itself is unchanged.
		foreach ( self::$private_options as $option ) {
			$value = get_option( $option, false );

			if ( false !== $value ) {
				delete_option( $option );
				add_option( $option, $value, '', false );
			}
		}
	}

	/**
	 * Run once per plugin version: seed new options and migrate old ones.
	 *
	 * Keyed on the stored `byvano_version` option, which exists from 2.5.0.
	 * A site with no stored version is either a fresh install or an upgrade
	 * from 2.4.0 or earlier. Either way storefront analytics starts off and
	 * only runs after the merchant switches it on. A choice that is already
	 * stored is never changed.
	 */
	public static function maybe_upgrade() {
		$stored = (string) get_option( 'byvano_version', '' );

		if ( BYVANO_VERSION === $stored ) {
			return;
		}

		if ( '' === $stored ) {
			self::unautoload_private_options();

			// Dropped in 2.5.0: it was written but never read.
			delete_option( 'byvano_widgets_cache' );
		}

		// 2.5.1 removed the storefront credit link; drop its old setting.
		delete_option( 'byvano_show_credit' );

		self::install_defaults();

		update_option( 'byvano_version', BYVANO_VERSION );
		update_option( 'byvano_plugin_version', BYVANO_VERSION );
	}

	/**
	 * Stored API key.
	 *
	 * @return string
	 */
	public static function api_key() {
		return (string) get_option( 'byvano_api_key', '' );
	}

	/**
	 * Whether the site is linked to a Byvano account.
	 *
	 * @return bool
	 */
	public static function is_connected() {
		return (bool) get_option( 'byvano_connected' ) && '' !== self::api_key();
	}

	/**
	 * A display-safe masked form of the API key.
	 *
	 * @return string
	 */
	public static function masked_api_key() {
		$key = self::api_key();

		if ( '' === $key ) {
			return '';
		}

		$visible = 6;

		if ( strlen( $key ) <= ( $visible + 4 ) ) {
			return str_repeat( '*', strlen( $key ) );
		}

		return substr( $key, 0, $visible ) . str_repeat( '*', 8 ) . substr( $key, -4 );
	}

	/**
	 * Record the timestamp of the last successful API read.
	 */
	public static function mark_synced() {
		update_option( 'byvano_last_sync', time(), false );
	}

	/**
	 * Timestamp of the last successful API read, or 0.
	 *
	 * @return int
	 */
	public static function last_sync() {
		return (int) get_option( 'byvano_last_sync', 0 );
	}

	/**
	 * Every option name the plugin owns. Used by reset and uninstall.
	 *
	 * @return array
	 */
	public static function option_names() {
		return array(
			'byvano_api_key',
			'byvano_connected',
			'byvano_account_name',
			'byvano_account_email',
			'byvano_account_plan',
			'byvano_cache_keys',
			'byvano_homepage_widget',
			'byvano_homepage_layout',
			'byvano_product_widget',
			'byvano_product_layout',
			'byvano_shop_widget',
			'byvano_shop_layout',
			'byvano_environment',
			'byvano_api_base',
			'byvano_debug_mode',
			'byvano_cache_ttl',
			'byvano_logs',
			'byvano_last_sync',
			'byvano_plugin_version',
			'byvano_version',
			'byvano_widget_analytics',
			'byvano_show_credit',
		);
	}

	/**
	 * Delete every option this plugin created, on the current site.
	 */
	public static function delete_all_options() {
		foreach ( self::option_names() as $option ) {
			delete_option( $option );
		}
	}
}
