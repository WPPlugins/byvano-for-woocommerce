<?php
/**
 * Removes every option the plugin created and its cached API responses
 * (short-lived transients; any not listed in the cache index expire on their own).
 *
 * Runs on all sites of a network when the plugin is deleted from a multisite
 * install. Videos, widgets and tags live in the Byvano account, not in
 * WordPress, so nothing on byvano.com is touched here.
 *
 * @package Byvano_For_WooCommerce
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

/**
 * Option names owned by this plugin.
 *
 * Kept inline rather than loading the plugin's classes, because uninstall.php
 * runs without the plugin bootstrapped.
 *
 * @return array
 */
function byvano_uninstall_option_names() {
	return array(
		'byvano_api_key',
		'byvano_connected',
		'byvano_account_name',
		'byvano_account_email',
		'byvano_account_plan',
		'byvano_widgets_cache', // Legacy, written by 2.4.0 and earlier.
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
 * Clean a single site.
 *
 * Cached responses are tracked in the byvano_cache_keys option, so they can be
 * removed through the transient API without querying the options table.
 */
function byvano_uninstall_site() {
	$cache_keys = get_option( 'byvano_cache_keys', array() );

	if ( is_array( $cache_keys ) ) {
		foreach ( $cache_keys as $cache_key ) {
			delete_transient( $cache_key );
		}
	}

	foreach ( byvano_uninstall_option_names() as $option ) {
		delete_option( $option );
	}
}

if ( is_multisite() ) {
	$byvano_site_ids = get_sites(
		array(
			'fields' => 'ids',
			'number' => 0,
		)
	);

	foreach ( $byvano_site_ids as $byvano_site_id ) {
		switch_to_blog( $byvano_site_id );
		byvano_uninstall_site();
		restore_current_blog();
	}
} else {
	byvano_uninstall_site();
}
