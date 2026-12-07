<?php
/**
 * Plugin Name: Byvano for WooCommerce
 * Plugin URI: https://byvano.com
 * Description: Schedule social media posts from WordPress and show shoppable videos on your WooCommerce store, via the Byvano service.
 * Version: 2.7.0
 * Author: Seztech Inc
 * Author URI: https://seztech.com
 * License: GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: byvano-for-woocommerce
 * Domain Path: /languages
 * Requires at least: 5.8
 * Requires PHP: 7.4
 * Requires Plugins: woocommerce
 * WC requires at least: 6.0
 * WC tested up to: 11.3
 */

if (!defined('ABSPATH')) exit;

// HPOS compatibility
add_action('before_woocommerce_init', function () {
    if (class_exists(\Automattic\WooCommerce\Utilities\FeaturesUtil::class)) {
        \Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility('custom_order_tables', __FILE__, true);
    }
});

define('BYVANO_VERSION', '2.7.0');
define('BYVANO_PLUGIN_DIR', plugin_dir_path(__FILE__));
define('BYVANO_PLUGIN_URL', plugin_dir_url(__FILE__));
define('BYVANO_PLUGIN_FILE', __FILE__);

/**
 * Version string for a bundled asset: the plugin version plus the file's
 * modification time, so a browser never keeps running an old script or
 * stylesheet after the plugin files change.
 *
 * @param string $relative Path inside the plugin, e.g. 'assets/admin.js'.
 * @return string
 */
function byvano_asset_version($relative) {
    $file  = BYVANO_PLUGIN_DIR . ltrim($relative, '/');
    $mtime = file_exists($file) ? filemtime($file) : false;
    return $mtime ? BYVANO_VERSION . '.' . $mtime : BYVANO_VERSION;
}

/**
 * Line-icon path data (24x24, stroked) shared with the Byvano web dashboard.
 * The same map is handed to admin.js, so PHP and JS draw identical icons.
 *
 * @return array<string,string>
 */
function byvano_icon_paths() {
    return [
        'home'         => 'M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
        'video'        => 'M23 7l-7 5 7 5V7zM1 5h15v14H1z',
        'tag'          => 'M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L2 12V2h10l8.6 8.6a2 2 0 010 2.8zM7 7h.01',
        'widget'       => 'M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2zM3 9h18M9 21V9',
        'box'          => 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
        'list'         => 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
        'calendar'     => 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z',
        'image'        => 'M3 5a2 2 0 012-2h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2zM8.5 10a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM21 15l-5-5L5 21',
        'chart'        => 'M3 3v18h18M7 15l4-4 3 3 6-6',
        'plug'         => 'M9 2v6M15 2v6M6 8h12v4a6 6 0 01-12 0zM12 18v4',
        'gear'         => 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
        'help'         => 'M12 22a10 10 0 100-20 10 10 0 000 20zM9.1 9a3 3 0 015.8 1c0 2-3 3-3 3M12 17h.01',
        'external'     => 'M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3',
        'plus'         => 'M12 5v14M5 12h14',
        'check'        => 'M20 6L9 17l-5-5',
        'x'            => 'M18 6L6 18M6 6l12 12',
        'chevronLeft'  => 'M15 18l-6-6 6-6',
        'chevronRight' => 'M9 18l6-6-6-6',
        'chevronDown'  => 'M6 9l6 6 6-6',
        'chevronUp'    => 'M18 15l-6-6-6 6',
        'arrowRight'   => 'M5 12h14M13 5l7 7-7 7',
        'lock'         => 'M6 11h12a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2v-7a2 2 0 012-2zM8 11V7a4 4 0 018 0v4',
        'alert'        => 'M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
        'clock'        => 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2',
        'shield'       => 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
        'search'       => 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3',
        'upload'       => 'M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12',
        'download'     => 'M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3',
        'copy'         => 'M20 9h-9a2 2 0 00-2 2v9a2 2 0 002 2h9a2 2 0 002-2v-9a2 2 0 00-2-2zM5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1',
        'edit'         => 'M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7M18.5 2.5a2.1 2.1 0 013 3L12 15l-4 1 1-4z',
        'trash'        => 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
        'refresh'      => 'M23 4v6h-6M1 20v-6h6M20.5 9A9 9 0 006 5.3L1 10m22 4l-5 4.7A9 9 0 013.5 15',
        'send'         => 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
        'store'        => 'M3 9h18l-2-5H5zM4 9v11h16V9M9 20v-6h6v6',
        'card'         => 'M4 5h16a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V7a2 2 0 012-2zM2 10h20',
        'user'         => 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
        'sparkles'     => 'M12 3l1.9 4.6L18.5 9.5 13.9 11.4 12 16l-1.9-4.6L5.5 9.5l4.6-1.9zM19 15l.9 2.1 2.1.9-2.1.9L19 21l-.9-2.1-2.1-.9 2.1-.9z',
        'key'          => 'M21 2l-2 2m-7.6 7.6a5 5 0 11-7 7 5 5 0 017-7zm0 0L15 8m0 0l3 3 3-3-3-3',
        'eye'          => 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7zM12 15a3 3 0 100-6 3 3 0 000 6z',
        'folder'       => 'M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z',
        'text'         => 'M4 7V5h16v2M9 20h6M12 5v15',
        'zap'          => 'M13 2L4 14h7l-1 8 9-12h-7z',
        'link'         => 'M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.7 1.7M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7l1.7-1.7',
    ];
}

/**
 * Filled brand glyphs (24x24) for the social networks, as on the web dashboard.
 *
 * @return array<string,string>
 */
function byvano_platform_glyphs() {
    return [
        'facebook'  => 'M14 9h3l.5-3H14V4.4c0-.9.3-1.4 1.5-1.4H17.6V.2A20 20 0 0015.2 0C12.5 0 10.6 1.6 10.6 4.6V6H8v3h2.6v9H14z',
        'instagram' => 'M12 2.2c3.2 0 3.6 0 4.9.1 1.2.05 1.8.25 2.2.42.6.22 1 .48 1.4.9.43.42.7.82.9 1.4.18.42.38 1 .43 2.2.06 1.3.07 1.7.07 4.9s0 3.6-.07 4.9c-.05 1.2-.25 1.8-.42 2.2-.22.6-.48 1-.9 1.4-.42.43-.82.7-1.4.9-.42.18-1 .38-2.2.43-1.3.06-1.7.07-4.9.07s-3.6 0-4.9-.07c-1.2-.05-1.8-.25-2.2-.42-.6-.22-1-.48-1.4-.9-.43-.42-.7-.82-.9-1.4-.18-.42-.38-1-.43-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.07-4.9c.05-1.2.25-1.8.42-2.2.22-.6.48-1 .9-1.4.42-.43.82-.7 1.4-.9.42-.18 1-.38 2.2-.43C8.4 2.2 8.8 2.2 12 2.2zm0 3.1a6.7 6.7 0 100 13.4 6.7 6.7 0 000-13.4zm0 11a4.3 4.3 0 110-8.6 4.3 4.3 0 010 8.6zm8.5-11.3a1.6 1.6 0 11-3.1 0 1.6 1.6 0 013.1 0z',
        'youtube'   => 'M23.5 6.2a3 3 0 00-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 00.5 6.2 31.4 31.4 0 000 12a31.4 31.4 0 00.5 5.8 3 3 0 002.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 002.1-2.1A31.4 31.4 0 0024 12a31.4 31.4 0 00-.5-5.8zM9.6 15.6V8.4l6.3 3.6z',
        'tiktok'    => 'M16.6 2c.4 2.5 1.9 4 4.4 4.2v3.6c-1.6 0-3.1-.5-4.4-1.3v6.9a6.4 6.4 0 11-6.4-6.4c.3 0 .6 0 .9.1v3.7a2.7 2.7 0 10 1.9 2.6V2z',
        'telegram'  => 'M21.9 4.2l-3.2 15.2c-.2 1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.1l-4.8-1.5c-1-.3-1-1 .2-1.5l18.9-7.3c.9-.3 1.6.2 1.4 1.4z',
        'twitter'   => 'M18.2 2.5h3.3l-7.2 8.2 8.5 11.3h-6.7l-5.2-6.8-6 6.8H1.6l7.7-8.8L1.2 2.5H8l4.7 6.2zM17 20h1.8L7 4.4H5z',
        'linkedin'  => 'M4.98 3.5a2.5 2.5 0 11-.02 5 2.5 2.5 0 01.02-5zM2.4 21h5.1V9.5H2.4zM9.6 9.5h4.9v1.6h.07c.68-1.2 2.35-2.5 4.83-2.5 5.17 0 6.12 3.2 6.12 7.4V21h-5.1v-4.9c0-1.2 0-2.7-1.7-2.7s-2 1.3-2 2.6V21H9.6z',
    ];
}

/**
 * Elements and attributes an inline icon may contain.
 *
 * @return array
 */
function byvano_icon_kses() {
    return [
        'svg'  => [
            'class'           => true,
            'width'           => true,
            'height'          => true,
            'viewbox'         => true,
            'fill'            => true,
            'stroke'          => true,
            'stroke-width'    => true,
            'stroke-linecap'  => true,
            'stroke-linejoin' => true,
            'aria-hidden'     => true,
            'focusable'       => true,
        ],
        'path' => [
            'd' => true,
        ],
        'rect' => [
            'width'  => true,
            'height' => true,
            'rx'     => true,
            'fill'   => true,
        ],
    ];
}

/**
 * Inline SVG for one of the dashboard line icons, already escaped.
 *
 * @param string $name Icon key from byvano_icon_paths().
 * @param int    $size Width and height in pixels.
 * @return string Empty when the icon is unknown.
 */
function byvano_icon($name, $size = 18) {
    $paths = byvano_icon_paths();
    if (!isset($paths[$name])) {
        return '';
    }
    $size = max(8, min(96, (int) $size));
    $svg  = '<svg class="byvano-icon" width="' . $size . '" height="' . $size . '" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
        . ' stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'
        . '<path d="' . esc_attr($paths[$name]) . '"></path></svg>';

    return wp_kses($svg, byvano_icon_kses());
}

/**
 * Print a dashboard line icon.
 *
 * @param string $name Icon key from byvano_icon_paths().
 * @param int    $size Width and height in pixels.
 */
function byvano_the_icon($name, $size = 18) {
    echo wp_kses(byvano_icon($name, $size), byvano_icon_kses());
}

/**
 * Print the Byvano mark (dark rounded square, white "B", coral play triangle).
 *
 * @param int $size Width and height in pixels.
 */
function byvano_the_logo($size = 32) {
    $size = max(16, min(96, (int) $size));
    $svg  = '<svg class="byvano-logo-mark" width="' . $size . '" height="' . $size . '" viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">'
        . '<rect width="48" height="48" rx="11" fill="#111110"></rect>'
        . '<path fill="#ffffff" d="M11 11h11.5c4.6 0 7.5 2.4 7.5 6.2 0 2.6-1.4 4.5-3.6 5.4 3 .7 4.9 2.9 4.9 6 0 4.5-3.4 7.4-8.7 7.4H11zm5.6 4.6v5.6h4.9c2 0 3.1-1 3.1-2.8s-1.1-2.8-3.1-2.8zm0 9.9v6h5.6c2.2 0 3.4-1.1 3.4-3s-1.2-3-3.4-3z"></path>'
        . '<path fill="#E5484D" d="M33 19l9 5.5-9 5.5z"></path></svg>';

    $allowed                 = byvano_icon_kses();
    $allowed['path']['fill'] = true;

    echo wp_kses($svg, $allowed);
}

require_once BYVANO_PLUGIN_DIR . 'includes/class-byvano-settings.php';
require_once BYVANO_PLUGIN_DIR . 'includes/class-byvano-logger.php';
require_once BYVANO_PLUGIN_DIR . 'includes/class-byvano-diagnostics.php';
require_once BYVANO_PLUGIN_DIR . 'includes/class-byvano-api.php';
require_once BYVANO_PLUGIN_DIR . 'includes/class-byvano-scheduler.php';

/**
 * Legacy constant kept for backward compatibility with 2.2.x and earlier.
 * New code should call Byvano_Settings::api_base(), which honours the
 * environment setting.
 */
if (!defined('BYVANO_API_BASE')) {
    define('BYVANO_API_BASE', Byvano_Settings::DEFAULT_API_BASE);
}

class ByvanoVideoCommerce {

    private static $instance = null;

    public static function instance() {
        if (null === self::$instance) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    private function __construct() {
        // Seed new options / migrate old ones once per version. Runs on
        // every request type because plugin updates do not fire activation.
        add_action('init', ['Byvano_Settings', 'maybe_upgrade'], 5);

        // Admin hooks
        add_action('admin_menu', [$this, 'add_admin_menu']);
        add_action('admin_init', [$this, 'privacy_policy_content']);
        add_action('admin_enqueue_scripts', [$this, 'admin_assets']);
        add_action('admin_notices', [$this, 'dependency_notice']);

        // AJAX handlers
        add_action('wp_ajax_byvano_validate_key', [$this, 'ajax_validate_key']);
        add_action('wp_ajax_byvano_fetch_account', [$this, 'ajax_fetch_account']);
        add_action('wp_ajax_byvano_fetch_overview', [$this, 'ajax_fetch_overview']);
        add_action('wp_ajax_byvano_get_oauth_url', [$this, 'ajax_get_oauth_url']);
        add_action('wp_ajax_byvano_check_connection', [$this, 'ajax_check_connection']);
        add_action('wp_ajax_byvano_save_plugin_settings', [$this, 'ajax_save_plugin_settings']);
        add_action('wp_ajax_byvano_disconnect_account', [$this, 'ajax_disconnect_account']);
        add_action('wp_ajax_byvano_reset_plugin', [$this, 'ajax_reset_plugin']);
        add_action('wp_ajax_byvano_clear_cache', [$this, 'ajax_clear_cache']);
        add_action('wp_ajax_byvano_api_test', [$this, 'ajax_api_test']);
        add_action('wp_ajax_byvano_fetch_diagnostics', [$this, 'ajax_fetch_diagnostics']);
        add_action('wp_ajax_byvano_fetch_logs', [$this, 'ajax_fetch_logs']);
        add_action('wp_ajax_byvano_clear_logs', [$this, 'ajax_clear_logs']);
        add_action('wp_ajax_byvano_save_settings', [$this, 'ajax_save_settings']);
        add_action('wp_ajax_byvano_fetch_connections', [$this, 'ajax_fetch_connections']);
        add_action('wp_ajax_byvano_disconnect', [$this, 'ajax_disconnect']);
        add_action('wp_ajax_byvano_fetch_videos', [$this, 'ajax_fetch_videos']);
        add_action('wp_ajax_byvano_fetch_available_videos', [$this, 'ajax_fetch_available_videos']);
        add_action('wp_ajax_byvano_import_videos', [$this, 'ajax_import_videos']);
        add_action('wp_ajax_byvano_upload_video', [$this, 'ajax_upload_video']);
        add_action('wp_ajax_byvano_add_video_url', [$this, 'ajax_add_video_url']);
        add_action('wp_ajax_byvano_fetch_tags', [$this, 'ajax_fetch_tags']);
        add_action('wp_ajax_byvano_add_tag', [$this, 'ajax_add_tag']);
        add_action('wp_ajax_byvano_remove_tag', [$this, 'ajax_remove_tag']);
        add_action('wp_ajax_byvano_fetch_widgets', [$this, 'ajax_fetch_widgets']);
        add_action('wp_ajax_byvano_create_widget', [$this, 'ajax_create_widget']);
        add_action('wp_ajax_byvano_delete_widget', [$this, 'ajax_delete_widget']);
        add_action('wp_ajax_byvano_fetch_analytics', [$this, 'ajax_fetch_analytics']);
        add_action('wp_ajax_byvano_fetch_billing', [$this, 'ajax_fetch_billing']);
        add_action('wp_ajax_byvano_search_products', [$this, 'ajax_search_products']);
        add_action('wp_ajax_byvano_fetch_catalog', [$this, 'ajax_fetch_catalog']);
        add_action('wp_ajax_byvano_rename_video', [$this, 'ajax_rename_video']);
        add_action('wp_ajax_byvano_delete_video', [$this, 'ajax_delete_video']);
        add_action('wp_ajax_byvano_fetch_widget', [$this, 'ajax_fetch_widget']);
        add_action('wp_ajax_byvano_update_widget', [$this, 'ajax_update_widget']);
        add_action('wp_ajax_byvano_save_storefront_settings', [$this, 'ajax_save_storefront_settings']);

        // Social scheduler (API proxy + media upload).
        Byvano_Scheduler::init();

        // Frontend embed (registered early; enqueued only when needed)
        add_action('wp_enqueue_scripts', [$this, 'register_frontend_embed'], 1);
        // Homepage / shop slots are printed INSIDE the page content. wp_footer
        // only catches themes that fire none of these hooks (see below).
        add_action('woocommerce_before_shop_loop', [$this, 'render_archive_slots'], 5);
        add_action('woocommerce_no_products_found', [$this, 'render_archive_slots'], 5);
        add_filter('the_content', [$this, 'append_homepage_slot'], 20);
        add_action('loop_start', [$this, 'render_blog_home_slot']);
        add_action('wp_footer', [$this, 'inject_widget_script']);

        // Shortcode
        add_shortcode('byvano_video', [$this, 'shortcode_handler']);

        // WooCommerce product page hook
        add_action('woocommerce_after_single_product_summary', [$this, 'product_page_widget'], 15);

        // Plugin action links
        add_filter('plugin_action_links_' . plugin_basename(__FILE__), [$this, 'action_links']);
    }

    /**
     * Warn when WooCommerce is missing, since product search and the product
     * page widget depend on it.
     */
    public function dependency_notice() {
        if (Byvano_Diagnostics::woocommerce_active()) {
            return;
        }

        if (!current_user_can('activate_plugins')) {
            return;
        }

        // Only where it is relevant: the Plugins screen and Byvano's own screen.
        $screen = function_exists('get_current_screen') ? get_current_screen() : null;
        if (!$screen || !in_array($screen->id, ['plugins', 'toplevel_page_byvano'], true)) {
            return;
        }

        echo '<div class="notice notice-warning"><p>';
        esc_html_e('Byvano for WooCommerce needs WooCommerce to be installed and active before you can tag products or show videos on product pages. Install or activate WooCommerce on the Plugins screen; this message then disappears.', 'byvano-for-woocommerce');
        echo '</p></div>';
    }

    /**
     * Suggested privacy-policy text for the site owner (Settings → Privacy).
     */
    public function privacy_policy_content() {
        if (!function_exists('wp_add_privacy_policy_content')) {
            return;
        }

        $content = '<p>' . esc_html__('This site shows shoppable videos served by Byvano (byvano.com). When a page contains a video widget, your browser requests the widget and its media from byvano.com, which receives your IP address, browser user agent and the address of the page you are viewing. If the store owner has enabled video analytics, the widget also reports video views, plays and product clicks to byvano.com. Videos hosted on YouTube, Instagram or TikTok are played through an embedded player from that service when you open them. Videos the store hosts elsewhere (for example on a video CDN) are loaded by your browser directly from that host.', 'byvano-for-woocommerce') . '</p>';

        wp_add_privacy_policy_content('Byvano', wp_kses_post($content));
    }

    /**
     * Register the storefront widget script (bundled). Enqueue only where a widget or shortcode is used.
     */
    public function register_frontend_embed() {
        if (wp_script_is('byvano-embed', 'registered')) {
            return;
        }

        wp_register_script(
            'byvano-embed',
            plugins_url('assets/byvano-widget.js', __FILE__),
            [],
            byvano_asset_version('assets/byvano-widget.js'),
            true
        );

        // Everything the storefront script needs is passed here, so the
        // script holds no hard-coded host and every string is translatable.
        wp_localize_script('byvano-embed', 'byvanoWidgetConfig', [
            'apiBase'   => Byvano_Settings::site_url(),
            'analytics' => Byvano_Settings::analytics_enabled() ? 'yes' : 'no',
            // Bundled hls.js: fetched by the widget only when an HLS (.m3u8)
            // video has to play in a browser without native HLS.
            'hlsUrl'    => plugins_url('assets/vendor/hls.light.min.js', __FILE__),
            'i18n'      => [
                'shop'            => __('Shop', 'byvano-for-woocommerce'),
                'viewProduct'     => __('View product', 'byvano-for-woocommerce'),
                'shopThisVideo'   => __('Shop this video', 'byvano-for-woocommerce'),
                'playVideo'       => __('Play video', 'byvano-for-woocommerce'),
                'completeTheLook' => __('Complete the look', 'byvano-for-woocommerce'),
                'close'           => __('Close', 'byvano-for-woocommerce'),
                'previous'        => __('Previous video', 'byvano-for-woocommerce'),
                'next'            => __('Next video', 'byvano-for-woocommerce'),
                'soundOn'         => __('Turn sound on', 'byvano-for-woocommerce'),
                'soundOff'        => __('Turn sound off', 'byvano-for-woocommerce'),
                'expand'          => __('Open player', 'byvano-for-woocommerce'),
            ],
        ]);

        // A handle with no file, so the few layout rules the widget wrappers
        // need are printed inline instead of costing an extra request.
        wp_register_style('byvano-embed', false, [], BYVANO_VERSION);
        wp_add_inline_style(
            'byvano-embed',
            '.byvano-widget-wrap{max-width:1200px;margin:40px auto;padding:0 20px;}'
            . '.byvano-product-videos{margin:40px 0;}'
            . '.byvano-product-videos-heading{margin:0 0 16px;}'
        );
    }

    /**
     * Enqueue the storefront widget assets.
     *
     * Registers on demand as well, so a shortcode rendered before
     * wp_enqueue_scripts still gets a working handle.
     */
    private function enqueue_embed_assets() {
        $this->register_frontend_embed();

        wp_enqueue_style('byvano-embed');
        wp_enqueue_script('byvano-embed');
    }

    // ───────────────────────────────────────────
    // Admin Menu
    // ───────────────────────────────────────────

    public function add_admin_menu() {
        add_menu_page(
            'Byvano',
            'Byvano',
            'manage_options',
            'byvano',
            [$this, 'render_dashboard_page'],
            'dashicons-video-alt3',
            56
        );
    }

    public function action_links($links) {
        $dashboard = '<a href="' . esc_url( admin_url( 'admin.php?page=byvano' ) ) . '">' . esc_html__('Dashboard', 'byvano-for-woocommerce') . '</a>';
        $settings  = '<a href="' . esc_url( admin_url( 'admin.php?page=byvano#settings' ) ) . '">' . esc_html__('Settings', 'byvano-for-woocommerce') . '</a>';
        array_unshift($links, $dashboard, $settings);
        return $links;
    }

    // ───────────────────────────────────────────
    // Admin Assets
    // ───────────────────────────────────────────

    public function admin_assets($hook) {
        if ('toplevel_page_byvano' !== $hook) return;

        wp_enqueue_style('byvano-admin', BYVANO_PLUGIN_URL . 'assets/admin.css', [], byvano_asset_version('assets/admin.css'));
        wp_enqueue_script('byvano-admin', BYVANO_PLUGIN_URL . 'assets/admin.js', ['jquery'], byvano_asset_version('assets/admin.js'), true);

        // The API key is deliberately NOT exposed here — OAuth URLs are built
        // server side so the secret never reaches the browser.
        wp_localize_script('byvano-admin', 'byvanoAdmin', [
            'ajaxUrl'     => admin_url('admin-ajax.php'),
            'nonce'       => wp_create_nonce('byvano_admin'),
            'connected'   => Byvano_Settings::is_connected(),
            'siteUrl'     => Byvano_Settings::site_url(),
            'docsUrl'     => Byvano_Settings::site_url() . '/resources',
            'accountUrl'  => Byvano_Settings::site_url() . '/dashboard/settings?section=profile',
            'billingUrl'  => Byvano_Settings::site_url() . '/dashboard/settings?section=billing',
            'dataUrl'     => Byvano_Settings::site_url() . '/dashboard/settings?section=data',
            'supportMail' => 'contact@byvano.com',
            'analytics'   => Byvano_Settings::analytics_enabled() ? 'yes' : 'no',
            'hasWoo'      => Byvano_Diagnostics::woocommerce_active() ? 'yes' : 'no',
            'icons'       => byvano_icon_paths(),
            'glyphs'      => byvano_platform_glyphs(),
            'hlsUrl'      => plugins_url('assets/vendor/hls.light.min.js', __FILE__),
            'i18n'        => $this->script_strings(),
        ]);

        if (Byvano_Settings::is_connected()) {
            Byvano_Scheduler::enqueue();
        }
    }

    /**
     * Translatable strings used by admin.js.
     *
     * @return array
     */
    private function script_strings() {
        return [
            'sessionExpired'    => __('Your WordPress session has expired. Reload this page and try again.', 'byvano-for-woocommerce'),
            'reload'            => __('Reload', 'byvano-for-woocommerce'),
            'confirm'           => __('Confirm', 'byvano-for-woocommerce'),
            'disconnectKeep'    => __('Your imported videos stay in Byvano. You can reconnect this account anytime.', 'byvano-for-woocommerce'),
            /* translators: %s: network name. */
            'disconnectShared'  => __('%s is also connected for publishing. Disconnecting it here removes its publishing accounts and their scheduled posts too. To stop only publishing or only one account, use the Disconnect button next to that account instead.', 'byvano-for-woocommerce'),
            'disconnectAll'     => __('Disconnect everything', 'byvano-for-woocommerce'),
            'connectOnWeb'      => __('Connect on byvano.com', 'byvano-for-woocommerce'),
            'qsSchedule'        => __('Schedule a post', 'byvano-for-woocommerce'),
            'qsScheduleHint'    => __('Write once, publish everywhere', 'byvano-for-woocommerce'),
            'whoSc'             => __('Scheduler', 'byvano-for-woocommerce'),
            'setupComplete'     => __('Setup complete', 'byvano-for-woocommerce'),
            'menu'              => __('Menu', 'byvano-for-woocommerce'),
            'networkError'      => __('Network error. Please try again.', 'byvano-for-woocommerce'),
            'loading'           => __('Loading…', 'byvano-for-woocommerce'),
            'saving'            => __('Saving…', 'byvano-for-woocommerce'),
            'saved'             => __('Saved.', 'byvano-for-woocommerce'),
            'genericError'      => __('Something went wrong. Please try again.', 'byvano-for-woocommerce'),
            'retry'             => __('Retry', 'byvano-for-woocommerce'),
            'connected'         => __('Connected', 'byvano-for-woocommerce'),
            'connect'           => __('Connect', 'byvano-for-woocommerce'),
            'disconnect'        => __('Disconnect', 'byvano-for-woocommerce'),
            /* translators: %s: social network name, e.g. "Instagram". */
            'confirmDisconnect' => __('Disconnect %s? Imported videos are kept.', 'byvano-for-woocommerce'),
            'confirmLogout'     => __('Disconnect this site from your Byvano account? Widgets stop showing until you reconnect. Your videos and widgets stay safe in your Byvano account.', 'byvano-for-woocommerce'),
            'confirmReset'      => __('Reset every Byvano setting on this site, including the API key and widget placements? This cannot be undone.', 'byvano-for-woocommerce'),
            'confirmDeleteWidget' => __('Delete this widget?', 'byvano-for-woocommerce'),
            'noVideosYet'       => __('No videos yet', 'byvano-for-woocommerce'),
            'importFirst'       => __('Connect a social account and import your videos.', 'byvano-for-woocommerce'),
            'connectAccount'    => __('Connect account', 'byvano-for-woocommerce'),
            'views'             => __('views', 'byvano-for-woocommerce'),
            'tags'              => __('tags', 'byvano-for-woocommerce'),
            'videos'            => __('videos', 'byvano-for-woocommerce'),
            'selected'          => __('Selected', 'byvano-for-woocommerce'),
            'imported'          => __('Imported', 'byvano-for-woocommerce'),
            'importing'         => __('Importing…', 'byvano-for-woocommerce'),
            'import'            => __('Import', 'byvano-for-woocommerce'),
            'limitReached'      => __('Limit reached', 'byvano-for-woocommerce'),
            'upgrade'           => __('Upgrade', 'byvano-for-woocommerce'),
            /* translators: %s: plan name, e.g. "FREE". */
            'planLimitReached'  => __('You have reached your %s plan limit.', 'byvano-for-woocommerce'),
            'searching'         => __('Searching…', 'byvano-for-woocommerce'),
            'noProducts'        => __('No products found.', 'byvano-for-woocommerce'),
            'searchPrompt'      => __('Search for products to tag them.', 'byvano-for-woocommerce'),
            'selectVideoFirst'  => __('Please select a video first.', 'byvano-for-woocommerce'),
            'copied'            => __('Copied!', 'byvano-for-woocommerce'),
            'enterApiKey'       => __('Please enter an API key.', 'byvano-for-woocommerce'),
            'validating'        => __('Validating API key…', 'byvano-for-woocommerce'),
            'connecting'        => __('Connecting…', 'byvano-for-woocommerce'),
            'reconnect'         => __('Reconnect', 'byvano-for-woocommerce'),
            'testing'           => __('Testing…', 'byvano-for-woocommerce'),
            'unlimited'         => __('Unlimited', 'byvano-for-woocommerce'),
            'never'             => __('Never', 'byvano-for-woocommerce'),
            'noLogs'            => __('No log entries yet.', 'byvano-for-woocommerce'),
            'widgetNameNeeded'  => __('Please enter a widget name.', 'byvano-for-woocommerce'),
            'fileTooLarge'      => __('File too large. Maximum 100MB.', 'byvano-for-woocommerce'),
            'uploading'         => __('Uploading…', 'byvano-for-woocommerce'),
            'uploadComplete'    => __('Upload complete.', 'byvano-for-woocommerce'),
            'uploadFailed'      => __('Upload failed. Please try again.', 'byvano-for-woocommerce'),

            // Shared labels
            'all'               => __('All', 'byvano-for-woocommerce'),
            'uploaded'          => __('Uploaded', 'byvano-for-woocommerce'),
            'show'              => __('Show', 'byvano-for-woocommerce'),
            'hide'              => __('Hide', 'byvano-for-woocommerce'),
            'create'            => __('Create', 'byvano-for-woocommerce'),
            'delete'            => __('Delete', 'byvano-for-woocommerce'),
            'reset'             => __('Reset', 'byvano-for-woocommerce'),
            'none'              => __('— None —', 'byvano-for-woocommerce'),
            'untitled'          => __('Untitled', 'byvano-for-woocommerce'),
            'popupBlocked'      => __('Allow pop-ups for this site, then try connecting again.', 'byvano-for-woocommerce'),

            // Import picker
            /* translators: %s: social network name, e.g. "YouTube". */
            'importFrom'        => __('Import from %s', 'byvano-for-woocommerce'),
            'pickerNote'        => __('Choose which videos to import.', 'byvano-for-woocommerce'),
            /* translators: %s: number of video slots left on the current plan. */
            'pickerCapNote'     => __('Choose which videos to import — up to %s left on your plan.', 'byvano-for-woocommerce'),
            /* translators: %s: social network name, e.g. "TikTok". */
            'noVideosOnAccount' => __('No videos were found on your %s account.', 'byvano-for-woocommerce'),
            'noMatches'         => __('No videos match your search.', 'byvano-for-woocommerce'),

            // Tagging + widgets
            'taggedProducts'    => __('Tagged products', 'byvano-for-woocommerce'),
            'noWidgetsBody'     => __('Create a widget to display videos on your store.', 'byvano-for-woocommerce'),

            // Analytics
            'impressions'       => __('Impressions', 'byvano-for-woocommerce'),
            'plays'             => __('Plays', 'byvano-for-woocommerce'),
            'completions'       => __('Completions', 'byvano-for-woocommerce'),
            'tagClicks'         => __('Tag clicks', 'byvano-for-woocommerce'),
            'noAnalytics'       => __('No activity recorded yet for this period.', 'byvano-for-woocommerce'),
            'analyticsOffNote'  => __('Storefront analytics is switched off, so no new activity is being recorded.', 'byvano-for-woocommerce'),
            'analyticsEnabled'  => __('Storefront analytics enabled.', 'byvano-for-woocommerce'),
            /* translators: %s: percentage change, e.g. "+12%". */
            'vsPrevious'        => __('%s vs previous period', 'byvano-for-woocommerce'),
            'viewsLabel'        => __('views', 'byvano-for-woocommerce'),
            'playsLabel'        => __('plays', 'byvano-for-woocommerce'),
            'clicksLabel'       => __('clicks', 'byvano-for-woocommerce'),

            // Billing
            'statusActive'      => __('Active', 'byvano-for-woocommerce'),
            'statusTrial'       => __('Free trial', 'byvano-for-woocommerce'),
            'statusPastDue'     => __('Past due', 'byvano-for-woocommerce'),
            'statusCanceled'    => __('Canceled', 'byvano-for-woocommerce'),
            'statusIncomplete'  => __('Incomplete', 'byvano-for-woocommerce'),
            'statusInactive'    => __('Inactive', 'byvano-for-woocommerce'),
            'perMonth'          => __('mo', 'byvano-for-woocommerce'),
            'free'              => __('Free', 'byvano-for-woocommerce'),
            'currentPlan'       => __('Current plan', 'byvano-for-woocommerce'),
            'upgradePlan'       => __('Upgrade plan', 'byvano-for-woocommerce'),
            'manageSubscription' => __('Manage subscription', 'byvano-for-woocommerce'),
            'subscription'      => __('Subscription', 'byvano-for-woocommerce'),
            'billingStatus'     => __('Billing status', 'byvano-for-woocommerce'),
            'paymentStatus'     => __('Payment status', 'byvano-for-woocommerce'),
            'paymentOk'         => __('Up to date', 'byvano-for-woocommerce'),
            'paymentIssue'      => __('Needs attention', 'byvano-for-woocommerce'),
            'trialEnds'         => __('Trial ends', 'byvano-for-woocommerce'),
            'expiresOn'         => __('Expires on', 'byvano-for-woocommerce'),
            'renewsOn'          => __('Renews on', 'byvano-for-woocommerce'),
            'noSubscription'    => __('No active subscription', 'byvano-for-woocommerce'),
            'freePlanNote'      => __('You are on the Free plan. Optional add-ons give you more accounts, posts and team seats.', 'byvano-for-woocommerce'),
            'invoiceNote'       => __('Invoices and payment methods are managed in your Byvano account.', 'byvano-for-woocommerce'),
            'currentLimits'     => __('Current limits', 'byvano-for-woocommerce'),
            'videosLabel'       => __('Videos', 'byvano-for-woocommerce'),
            'socialAccounts'    => __('Social accounts', 'byvano-for-woocommerce'),
            'planFeatures'      => __('Plan features', 'byvano-for-woocommerce'),
            'connectedSites'    => __('Connected sites', 'byvano-for-woocommerce'),
            'siteViaKey'        => __('This store is connected via your API key.', 'byvano-for-woocommerce'),

            // Account + diagnostics
            'name'              => __('Name', 'byvano-for-woocommerce'),
            'email'             => __('Email', 'byvano-for-woocommerce'),
            'plan'              => __('Plan', 'byvano-for-woocommerce'),
            'apiKeyLabel'       => __('API key', 'byvano-for-woocommerce'),
            'keyName'           => __('Key name', 'byvano-for-woocommerce'),
            'keyCreated'        => __('Key created', 'byvano-for-woocommerce'),
            'thisSite'          => __('This site', 'byvano-for-woocommerce'),
            'lastSync'          => __('Last sync', 'byvano-for-woocommerce'),
            'openDashboard'     => __('Open Byvano dashboard', 'byvano-for-woocommerce'),
            'result'            => __('Result', 'byvano-for-woocommerce'),
            'latency'           => __('Round trip', 'byvano-for-woocommerce'),
            'endpoint'          => __('Endpoint', 'byvano-for-woocommerce'),
            'account'           => __('Account', 'byvano-for-woocommerce'),

            // Video titles
            'uploadedVideo'     => __('Uploaded video', 'byvano-for-woocommerce'),
            'youtubeVideo'      => __('YouTube video', 'byvano-for-woocommerce'),
            'instagramReel'     => __('Instagram Reel', 'byvano-for-woocommerce'),
            'video'             => __('Video', 'byvano-for-woocommerce'),

            // Overview
            'planLimitExceeded' => __('Plan limit exceeded', 'byvano-for-woocommerce'),
            /* translators: %s: plan name, e.g. "FREE". */
            'planLimitDetail'   => __('Your %s plan allows', 'byvano-for-woocommerce'),
            'and'               => __('and', 'byvano-for-woocommerce'),
            'youCurrentlyHave'  => __('You currently have', 'byvano-for-woocommerce'),
            'qsConnect'         => __('Connect account', 'byvano-for-woocommerce'),
            'qsImport'          => __('Import videos', 'byvano-for-woocommerce'),
            'qsTag'             => __('Tag products', 'byvano-for-woocommerce'),
            'qsWidget'          => __('Create widget', 'byvano-for-woocommerce'),
            'qsTutorial'        => __('View tutorial', 'byvano-for-woocommerce'),
            /* translators: %s: progress such as "3 / 5". */
            'completeCount'     => __('%s complete', 'byvano-for-woocommerce'),

            // Connect
            /* translators: %s: social account username. */
            'connectedAsToast'  => __('Connected as %s', 'byvano-for-woocommerce'),
            'connectCancelled'  => __('Connection was not completed.', 'byvano-for-woocommerce'),
            /* translators: %s: social network name. */
            'disconnectTitle'   => __('Disconnect %s?', 'byvano-for-woocommerce'),
            'notConnected'      => __('not connected', 'byvano-for-woocommerce'),

            // Videos + upload
            /* translators: %s: maximum number of videos on the current plan. */
            'videoLimitMsg'     => __('Your current plan allows up to %s videos. Please upgrade to add more videos.', 'byvano-for-woocommerce'),
            'upgradeToAdd'      => __('Please upgrade to add more videos.', 'byvano-for-woocommerce'),
            /* translators: %s: plan name, e.g. "FREE". */
            'reachedLimit'      => __('You have reached your %s plan limit.', 'byvano-for-woocommerce'),
            'upgradeToImport'   => __('Upgrade to import or upload more.', 'byvano-for-woocommerce'),
            'uploadVideo'       => __('Upload video', 'byvano-for-woocommerce'),
            'cancel'            => __('Cancel', 'byvano-for-woocommerce'),
            'cancelUpload'      => __('Cancel upload', 'byvano-for-woocommerce'),
            'savingUpload'      => __('Saving…', 'byvano-for-woocommerce'),

            // Add by URL
            'addVideo'          => __('Add video', 'byvano-for-woocommerce'),
            'videoAdded'        => __('Video added.', 'byvano-for-woocommerce'),
            'untitledVideo'     => __('Untitled video', 'byvano-for-woocommerce'),
            'addUrlNeeded'      => __('Paste the video URL.', 'byvano-for-woocommerce'),
            'addUrlInvalid'     => __('Paste a full https:// link to an .mp4 or .m3u8 file.', 'byvano-for-woocommerce'),
            'addUrlHttps'       => __('The video URL must start with https://.', 'byvano-for-woocommerce'),
            'addUrlType'        => __('Paste a direct link to a video file (.mp4, .webm, .mov) or an HLS playlist (.m3u8).', 'byvano-for-woocommerce'),
            'addUrlThumb'       => __('The thumbnail URL must start with https://.', 'byvano-for-woocommerce'),
            'hlsUnplayable'     => __('This browser cannot preview this stream here. It still plays on your storefront where the browser supports HLS.', 'byvano-for-woocommerce'),

            // Tagging
            'noProductsAtAll'   => __('No published WooCommerce products found.', 'byvano-for-woocommerce'),
            'clickToTag'        => __('Click to tag', 'byvano-for-woocommerce'),
            'clickToUntag'      => __('Click to untag', 'byvano-for-woocommerce'),
            'loadMore'          => __('Load more products', 'byvano-for-woocommerce'),

            // Widgets
            'copy'              => __('Copy', 'byvano-for-woocommerce'),
            'type'              => __('Type', 'byvano-for-woocommerce'),
            'planBilling'       => __('Plan & billing', 'byvano-for-woocommerce'),
            /* translators: %s: widget name. */
            'toggleWidget'      => __('Show "%s" on the storefront', 'byvano-for-woocommerce'),
            'placement'         => __('Placement', 'byvano-for-woocommerce'),
            'shortcodeLabel'    => __('Shortcode', 'byvano-for-woocommerce'),
            /* translators: %s: widget name. */
            'deleteWidgetBody'  => __('"%s" will stop showing on your store. This cannot be undone.', 'byvano-for-woocommerce'),
            'selectOneVideo'    => __('Select at least one video for this widget.', 'byvano-for-woocommerce'),
            'createWidget'      => __('Create widget', 'byvano-for-woocommerce'),

            // Analytics
            'noAnalyticsTitle'  => __('No analytics data yet', 'byvano-for-woocommerce'),
            'noAnalyticsBody'   => __('Publish widgets on your store and drive traffic to your shoppable videos. Stats appear here once viewers interact.', 'byvano-for-woocommerce'),
            'noViewData'        => __('No view data for this period', 'byvano-for-woocommerce'),
            'noTopVideos'       => __('No video performance data yet.', 'byvano-for-woocommerce'),
            'events'            => __('events', 'byvano-for-woocommerce'),

            // Billing
            'stripeNote'        => __('Plans for WooCommerce stores are billed with Stripe on byvano.com.', 'byvano-for-woocommerce'),
            'currentPlanPill'   => __('Current plan', 'byvano-for-woocommerce'),
            'contactSales'      => __('Contact sales', 'byvano-for-woocommerce'),
            'upgradeStripe'     => __('Upgrade with Stripe', 'byvano-for-woocommerce'),
            'changePlan'        => __('Change plan', 'byvano-for-woocommerce'),
            'manageBilling'     => __('Manage billing on byvano.com', 'byvano-for-woocommerce'),
            'planFreeName'      => __('Free', 'byvano-for-woocommerce'),
            'planAddonsName'    => __('Add-ons', 'byvano-for-woocommerce'),
            'planEnterpriseName' => __('Enterprise', 'byvano-for-woocommerce'),
            'planFreeDesc'      => __('Unlimited videos, 3 social accounts and 50 scheduled posts a month', 'byvano-for-woocommerce'),
            'planAddonsDesc'    => __('Unlimited posts and accounts, store connection, branding removal or team seats. Pick only what you need.', 'byvano-for-woocommerce'),
            /* translators: %s: date. */
            'launchOfferNote'   => __('Launch offer: every feature is free for your account until %s.', 'byvano-for-woocommerce'),
            'planEnterpriseDesc' => __('Custom integrations, dedicated manager', 'byvano-for-woocommerce'),
            'planCustomPrice'   => __('Custom', 'byvano-for-woocommerce'),
            'seePricing'        => __('See pricing', 'byvano-for-woocommerce'),

            // Connect: one row per network (import + publishing accounts)
            'useImport'         => __('Import videos', 'byvano-for-woocommerce'),
            'usePublish'        => __('Publish posts', 'byvano-for-woocommerce'),
            'importLabel'       => __('Import', 'byvano-for-woocommerce'),
            'publishLabel'      => __('Publish', 'byvano-for-woocommerce'),
            'statusNotConnected' => __('Not connected', 'byvano-for-woocommerce'),
            'addAnother'        => __('Add another', 'byvano-for-woocommerce'),
            'needsReconnect'    => __('Needs reconnect', 'byvano-for-woocommerce'),
            'defaultLabel'      => __('Default', 'byvano-for-woocommerce'),
            'makeDefault'       => __('Make default', 'byvano-for-woocommerce'),
            'removeDefault'     => __('Remove default', 'byvano-for-woocommerce'),
            /* translators: %s: account name. */
            'confirmDisconnectPublish' => __('Disconnect %s? Posts already published stay on the network; scheduled posts for this account will fail.', 'byvano-for-woocommerce'),
            'accountDisconnected' => __('Account disconnected.', 'byvano-for-woocommerce'),
            'defaultUpdated'    => __('Default account updated.', 'byvano-for-woocommerce'),
            'notAvailableYet'   => __('Not available yet', 'byvano-for-woocommerce'),
            'connectUnavailable' => __('Connecting accounts from WordPress is not available yet. Connect this account in your Byvano dashboard, then come back and refresh.', 'byvano-for-woocommerce'),
            'chooseDestinations' => __('Choose which of these to connect', 'byvano-for-woocommerce'),
            'confirmSelection'  => __('Connect selected', 'byvano-for-woocommerce'),
            'scopeNote'         => __('Reconnect your Byvano account in Settings to manage publishing accounts.', 'byvano-for-woocommerce'),
            'openSettings'      => __('Open Settings', 'byvano-for-woocommerce'),

            // Account
            'manageProfile'     => __('Edit profile on byvano.com', 'byvano-for-woocommerce'),
            'keySavedHint'      => __('A key is saved. Paste a new key to replace it, or leave this empty to re-check the saved key.', 'byvano-for-woocommerce'),

            // Videos: rename + delete
            'rename'            => __('Rename', 'byvano-for-woocommerce'),
            'renamed'           => __('Video renamed.', 'byvano-for-woocommerce'),
            'titleNeeded'       => __('Please enter a title.', 'byvano-for-woocommerce'),
            'deleteVideo'       => __('Delete video', 'byvano-for-woocommerce'),
            'confirmDeleteVideo' => __('Click again to delete permanently', 'byvano-for-woocommerce'),
            'deleting'          => __('Deleting…', 'byvano-for-woocommerce'),
            'statusDraft'       => __('Draft', 'byvano-for-woocommerce'),
            'statusPublished'   => __('Published', 'byvano-for-woocommerce'),

            // Widgets: edit
            'edit'              => __('Edit', 'byvano-for-woocommerce'),
            'editWidget'        => __('Edit widget', 'byvano-for-woocommerce'),
            'saveChanges'       => __('Save changes', 'byvano-for-woocommerce'),
            'moveUp'            => __('Move up', 'byvano-for-woocommerce'),
            'moveDown'          => __('Move down', 'byvano-for-woocommerce'),
            'remove'            => __('Remove', 'byvano-for-woocommerce'),
            'noVideosSelected'  => __('No videos selected yet. Pick videos from the list; they play in this order.', 'byvano-for-woocommerce'),
            'typeCarousel'      => __('Carousel', 'byvano-for-woocommerce'),
            'typeStories'       => __('Stories', 'byvano-for-woocommerce'),
            'typeGrid'          => __('Grid', 'byvano-for-woocommerce'),
            'typeFloating'      => __('Floating', 'byvano-for-woocommerce'),
            'typeInline'        => __('Inline', 'byvano-for-woocommerce'),
            'placeHomepage'     => __('Homepage', 'byvano-for-woocommerce'),
            'placeProduct'      => __('Product page', 'byvano-for-woocommerce'),
            'placeCollection'   => __('Shop / category', 'byvano-for-woocommerce'),
            'placeCustom'       => __('Custom embed', 'byvano-for-woocommerce'),

            // Products tab
            'sku'               => __('SKU', 'byvano-for-woocommerce'),
            'notTagged'         => __('Not in any video', 'byvano-for-woocommerce'),
            /* translators: %s: number of videos. */
            'inVideos'          => __('In %s video(s)', 'byvano-for-woocommerce'),
            'tagInVideo'        => __('Tag in a video', 'byvano-for-woocommerce'),
            'viewProduct'       => __('View product', 'byvano-for-woocommerce'),
            'previousPage'      => __('Previous', 'byvano-for-woocommerce'),
            'nextPage'          => __('Next', 'byvano-for-woocommerce'),
            /* translators: 1: current page number, 2: total number of pages. */
            'pageOf'            => __('Page %1$s of %2$s', 'byvano-for-woocommerce'),
            'countsUnavailable' => __('Tagged-video counts could not be loaded right now.', 'byvano-for-woocommerce'),
            /* translators: %s: number of products. */
            'productsTotal'     => __('%s products', 'byvano-for-woocommerce'),

            // Dashboard shell and redesigned cards.
            'navHome'           => __('Home', 'byvano-for-woocommerce'),
            'navScheduler'      => __('Scheduler', 'byvano-for-woocommerce'),
            'whoBoth'           => __('Both', 'byvano-for-woocommerce'),
            'whoVc'             => __('Video commerce', 'byvano-for-woocommerce'),
            'whoHelp'           => __('Guide', 'byvano-for-woocommerce'),
            /* translators: 1: number of finished setup steps, 2: total number of steps. */
            'stepsDone'         => __('%1$s of %2$s done', 'byvano-for-woocommerce'),
            'qsConnectHint'     => __('Instagram, Facebook, YouTube', 'byvano-for-woocommerce'),
            'qsImportHint'      => __('Reels, Shorts or an upload', 'byvano-for-woocommerce'),
            'qsTagHint'         => __('Make a video shoppable', 'byvano-for-woocommerce'),
            'qsWidgetHint'      => __('Homepage carousel', 'byvano-for-woocommerce'),
            'qsTutorialHint'    => __('Guides and shortcode help', 'byvano-for-woocommerce'),
            /* translators: %s: number of connected social accounts. */
            'accountsConnected' => __('%s connected accounts', 'byvano-for-woocommerce'),
            /* translators: %s: number of live widgets. */
            'widgetsLive'       => __('Widgets live: %s', 'byvano-for-woocommerce'),
            'noWidgetLive'      => __('No widget live', 'byvano-for-woocommerce'),
            'topVideosHint'     => __('Open Analytics to load video performance for the selected period.', 'byvano-for-woocommerce'),
            'openAnalytics'     => __('Open analytics', 'byvano-for-woocommerce'),
            'live'              => __('Live', 'byvano-for-woocommerce'),
            'hidden'            => __('Hidden', 'byvano-for-woocommerce'),
            'noTags'            => __('No tags', 'byvano-for-woocommerce'),
            /* translators: %s: number of tagged products. */
            'taggedCount'       => __('%s tagged', 'byvano-for-woocommerce'),
            'capImport'         => __('Video import', 'byvano-for-woocommerce'),
            'capPublish'        => __('Publishing', 'byvano-for-woocommerce'),
            'needsAttention'    => __('Needs attention', 'byvano-for-woocommerce'),
            'addAccount'        => __('Add an account', 'byvano-for-woocommerce'),
            'addAccountHint'    => __('Another Page, profile or channel on any network', 'byvano-for-woocommerce'),
            'connectAnother'    => __('Connect another network', 'byvano-for-woocommerce'),
            'networks'          => __('Networks', 'byvano-for-woocommerce'),
            'connectForImport'  => __('Connect for import', 'byvano-for-woocommerce'),
            'connectForPublish' => __('Connect for publishing', 'byvano-for-woocommerce'),
            /* translators: 1: number of connected networks, 2: total number of networks. */
            'networksConnected' => __('%1$s of %2$s networks connected', 'byvano-for-woocommerce'),
            'copyShortcode'     => __('Copy shortcode', 'byvano-for-woocommerce'),
            /* translators: %s: number of videos in a widget. */
            'widgetVideoCount'  => __('%s videos', 'byvano-for-woocommerce'),
            'noWidgetVideos'    => __('No videos in this widget.', 'byvano-for-woocommerce'),
            'close'             => __('Close', 'byvano-for-woocommerce'),
            'allHealthy'        => __('All healthy', 'byvano-for-woocommerce'),
            /* translators: %s: number of days. */
            'lastDays'          => __('last %s days', 'byvano-for-woocommerce'),
        ];
    }

    // ───────────────────────────────────────────
    // Dashboard Page (Single Page App)
    // ───────────────────────────────────────────

    public function render_dashboard_page() {
        // Same test the scripts use, so a site with the flag but no key gets the
        // connect screen instead of a dashboard without scripts.
        $connected = Byvano_Settings::is_connected();
        $account_name = get_option('byvano_account_name', '');
        $account_plan = get_option('byvano_account_plan', '');
        // The API key itself is never printed; only a masked form is shown.
        $masked_key   = Byvano_Settings::masked_api_key();
        $analytics_on = Byvano_Settings::analytics_enabled();

        // Widget placement settings
        $homepage_widget = get_option('byvano_homepage_widget', '');
        $homepage_layout = get_option('byvano_homepage_layout', 'carousel');
        $product_widget = get_option('byvano_product_widget', '');
        $product_layout = get_option('byvano_product_layout', 'carousel');
        $shop_widget = get_option('byvano_shop_widget', '');
        $shop_layout = get_option('byvano_shop_layout', 'carousel');
        $max_upload  = $this->max_upload_bytes();

        $placement_rows = [
            'homepage' => [
                'label'  => __('Homepage', 'byvano-for-woocommerce'),
                'widget' => $homepage_widget,
                'layout' => $homepage_layout,
            ],
            'product'  => [
                'label'  => __('Product pages', 'byvano-for-woocommerce'),
                'widget' => $product_widget,
                'layout' => $product_layout,
            ],
            'shop'     => [
                'label'  => __('Shop and category pages', 'byvano-for-woocommerce'),
                'widget' => $shop_widget,
                'layout' => $shop_layout,
            ],
        ];
        $layout_choices = [
            'carousel' => __('Carousel', 'byvano-for-woocommerce'),
            'grid'     => __('Grid', 'byvano-for-woocommerce'),
            'stories'  => __('Stories', 'byvano-for-woocommerce'),
            'floating' => __('Floating', 'byvano-for-woocommerce'),
            'inline'   => __('Inline', 'byvano-for-woocommerce'),
        ];

        foreach ($placement_rows as $slot => $row) {
            /* translators: %s: storefront location, e.g. "Homepage". */
            $placement_rows[$slot]['widget_label'] = sprintf(__('Widget for: %s', 'byvano-for-woocommerce'), $row['label']);
            /* translators: %s: storefront location, e.g. "Homepage". */
            $placement_rows[$slot]['layout_label'] = sprintf(__('Layout for: %s', 'byvano-for-woocommerce'), $row['label']);
        }
        $account_email = (string) get_option('byvano_account_email', '');
        $plan_label    = ucfirst(strtolower((string) $account_plan));
        $display_name  = '' !== trim((string) $account_name) ? (string) $account_name : __('Your account', 'byvano-for-woocommerce');
        $initial_src   = '' !== trim((string) $account_name) ? (string) $account_name : $account_email;
        $initial       = '' !== $initial_src
            ? (function_exists('mb_substr') ? mb_strtoupper(mb_substr($initial_src, 0, 1)) : strtoupper(substr($initial_src, 0, 1)))
            : 'B';

        // Sidebar: same groups, order and icons as the Byvano web dashboard.
        // 'tab' opens a panel; 'view' opens the Scheduler panel on that view.
        $nav_groups = [
            [
                'label' => '',
                'dot'   => '',
                'items' => [
                    ['nav' => 'overview', 'tab' => 'overview', 'icon' => 'home', 'label' => __('Home', 'byvano-for-woocommerce')],
                ],
            ],
            [
                'label' => __('Scheduler', 'byvano-for-woocommerce'),
                'dot'   => 'sc',
                'items' => [
                    ['nav' => 'sch-posts', 'view' => 'posts', 'icon' => 'list', 'label' => __('Posts', 'byvano-for-woocommerce')],
                    ['nav' => 'sch-calendar', 'view' => 'calendar', 'icon' => 'calendar', 'label' => __('Calendar', 'byvano-for-woocommerce')],
                    ['nav' => 'sch-media', 'view' => 'media', 'icon' => 'image', 'label' => __('Media library', 'byvano-for-woocommerce')],
                    ['nav' => 'sch-import', 'view' => 'import', 'icon' => 'upload', 'label' => __('Bulk import', 'byvano-for-woocommerce')],
                ],
            ],
            [
                'label' => __('Video commerce', 'byvano-for-woocommerce'),
                'dot'   => 'vc',
                'items' => [
                    ['nav' => 'videos', 'tab' => 'videos', 'icon' => 'video', 'label' => __('Videos', 'byvano-for-woocommerce')],
                    ['nav' => 'tagging', 'tab' => 'tagging', 'icon' => 'tag', 'label' => __('Product tagging', 'byvano-for-woocommerce')],
                    ['nav' => 'widgets', 'tab' => 'widgets', 'icon' => 'widget', 'label' => __('Widgets', 'byvano-for-woocommerce')],
                    ['nav' => 'products', 'tab' => 'products', 'icon' => 'box', 'label' => __('Products', 'byvano-for-woocommerce')],
                ],
            ],
            [
                'label' => __('Insights', 'byvano-for-woocommerce'),
                'dot'   => 'ink',
                'items' => [
                    ['nav' => 'analytics', 'tab' => 'analytics', 'icon' => 'chart', 'label' => __('Analytics', 'byvano-for-woocommerce')],
                ],
            ],
            [
                'label' => __('Workspace', 'byvano-for-woocommerce'),
                'dot'   => 'muted',
                'items' => [
                    ['nav' => 'connect', 'tab' => 'connect', 'icon' => 'plug', 'label' => __('Connections', 'byvano-for-woocommerce')],
                    ['nav' => 'settings', 'tab' => 'settings', 'icon' => 'gear', 'label' => __('Settings', 'byvano-for-woocommerce')],
                ],
            ],
        ];

        $settings_sections = [
            'general'     => ['icon' => 'gear', 'label' => __('General', 'byvano-for-woocommerce')],
            'billing'     => ['icon' => 'card', 'label' => __('Plan &amp; billing', 'byvano-for-woocommerce')],
            'diagnostics' => ['icon' => 'shield', 'label' => __('Diagnostics', 'byvano-for-woocommerce')],
            'help'        => ['icon' => 'help', 'label' => __('Help', 'byvano-for-woocommerce')],
            'demo'        => ['icon' => 'store', 'label' => __('Demo store', 'byvano-for-woocommerce')],
        ];
        ?>
        <div class="byvano-app" id="byvano-app">
            <?php if (!$connected): ?>
            <!-- Not Connected State -->
            <div class="byvano-not-connected" id="byvano-connect-screen">
                <div class="byvano-connect-card">
                    <a href="<?php echo esc_url( Byvano_Settings::site_url() ); ?>" target="_blank" rel="noopener noreferrer" class="byvano-brand byvano-brand-center">
                        <?php byvano_the_logo(44); ?>
                        <span class="byvano-brand-name">Byvano</span>
                    </a>
                    <h2><?php esc_html_e('Welcome to Byvano', 'byvano-for-woocommerce'); ?></h2>
                    <p><?php esc_html_e('Connect your Byvano account to schedule social media posts from WordPress and show shoppable videos on your store.', 'byvano-for-woocommerce'); ?></p>
                    <div class="byvano-field-group byvano-connect-field">
                        <label for="byvano-api-key"><?php esc_html_e('API key', 'byvano-for-woocommerce'); ?></label>
                        <div class="byvano-key-row">
                            <input type="password" id="byvano-api-key" value="" placeholder="<?php echo esc_attr( '' !== $masked_key ? $masked_key : 'byv_xxxxxxxxxxxxxxxx' ); ?>" class="byvano-input" autocomplete="off" spellcheck="false" />
                            <button type="button" id="byvano-toggle-key" class="byvano-btn byvano-btn-outline"><?php esc_html_e('Show', 'byvano-for-woocommerce'); ?></button>
                            <button type="button" id="byvano-validate-btn" class="byvano-btn byvano-btn-primary"><?php esc_html_e('Connect', 'byvano-for-woocommerce'); ?></button>
                        </div>
                        <div id="byvano-key-status" class="byvano-status"></div>
                    </div>
                    <p class="byvano-desc byvano-connect-hint">
                        <?php
                        printf(
                            /* translators: %s: link to the Byvano dashboard. */
                            esc_html__('Create an API key in your %s.', 'byvano-for-woocommerce'),
                            '<a href="' . esc_url( Byvano_Settings::site_url() . '/dashboard/settings?section=api' ) . '" target="_blank" rel="noopener noreferrer">' . esc_html__('Byvano dashboard', 'byvano-for-woocommerce') . '</a>'
                        );
                        ?>
                    </p>
                    <p class="byvano-desc">
                        <?php
                        printf(
                            /* translators: %s: link to the Byvano sign-up page. */
                            esc_html__('No account yet? %s', 'byvano-for-woocommerce'),
                            '<a href="' . esc_url( Byvano_Settings::site_url() . '/register' ) . '" target="_blank" rel="noopener noreferrer">' . esc_html__('Create a free Byvano account', 'byvano-for-woocommerce') . '</a>'
                        );
                        ?>
                    </p>
                </div>
            </div>
            <?php else: ?>
            <div class="byvano-shell">

            <!-- Sidebar -->
            <aside class="byvano-sidebar">
                <a href="<?php echo esc_url( Byvano_Settings::site_url() ); ?>" target="_blank" rel="noopener noreferrer" class="byvano-brand">
                    <?php byvano_the_logo(32); ?>
                    <span class="byvano-brand-name">Byvano</span>
                </a>

                <div class="byvano-ws-chip" title="<?php echo esc_attr($display_name); ?>">
                    <span class="byvano-ws-initial" aria-hidden="true"><?php echo esc_html($initial); ?></span>
                    <span class="byvano-ws-name"><?php echo esc_html($display_name); ?></span>
                    <?php if ('' !== $plan_label): ?>
                    <span class="byvano-ws-plan"><?php echo esc_html($plan_label); ?></span>
                    <?php endif; ?>
                </div>

                <nav class="byvano-nav" id="byvano-tabs-nav" aria-label="<?php esc_attr_e('Byvano', 'byvano-for-woocommerce'); ?>">
                    <?php foreach ($nav_groups as $group): ?>
                    <div class="byvano-nav-group">
                        <?php if ('' !== $group['label']): ?>
                        <div class="byvano-nav-label"><i class="<?php echo esc_attr('byvano-nav-dot byvano-nav-dot-' . $group['dot']); ?>"></i><?php echo esc_html($group['label']); ?></div>
                        <?php endif; ?>
                        <?php foreach ($group['items'] as $item): ?>
                        <?php if (isset($item['tab'])): ?>
                        <button type="button" class="<?php echo esc_attr('overview' === $item['tab'] ? 'byvano-tab active' : 'byvano-tab'); ?>" data-nav="<?php echo esc_attr($item['nav']); ?>" data-tab="<?php echo esc_attr($item['tab']); ?>" data-crumb="<?php echo esc_attr($group['label']); ?>">
                        <?php else: ?>
                        <button type="button" class="byvano-tab" data-nav="<?php echo esc_attr($item['nav']); ?>" data-sch-view="<?php echo esc_attr($item['view']); ?>" data-crumb="<?php echo esc_attr($group['label']); ?>">
                        <?php endif; ?>
                            <?php byvano_the_icon($item['icon'], 17); ?>
                            <span class="byvano-tab-label"><?php echo esc_html($item['label']); ?></span>
                        </button>
                        <?php endforeach; ?>
                    </div>
                    <?php endforeach; ?>
                </nav>

                <div class="byvano-side-foot">
                    <a class="byvano-tab byvano-side-link" href="<?php echo esc_url( Byvano_Settings::site_url() . '/resources' ); ?>" target="_blank" rel="noopener noreferrer">
                        <?php byvano_the_icon('help', 17); ?>
                        <span class="byvano-tab-label"><?php esc_html_e('Help &amp; guides', 'byvano-for-woocommerce'); ?></span>
                        <span class="byvano-side-ext"><?php byvano_the_icon('external', 12); ?></span>
                    </a>
                    <div class="byvano-side-user">
                        <span class="byvano-side-avatar" aria-hidden="true"><?php echo esc_html($initial); ?></span>
                        <span class="byvano-side-user-text">
                            <span class="byvano-side-user-name"><?php echo esc_html($display_name); ?></span>
                            <?php if ('' !== $account_email): ?>
                            <span class="byvano-side-user-mail"><?php echo esc_html($account_email); ?></span>
                            <?php endif; ?>
                        </span>
                    </div>
                </div>
            </aside>

            <div class="byvano-content">

            <!-- Top bar -->
            <header class="byvano-topbar">
                <button type="button" class="byvano-icon-btn byvano-menu-btn" id="byvano-menu-btn" aria-controls="byvano-tabs-nav" aria-expanded="false">
                    <?php byvano_the_icon('list', 17); ?>
                    <span class="screen-reader-text"><?php esc_html_e('Menu', 'byvano-for-woocommerce'); ?></span>
                </button>
                <nav class="byvano-crumbs" id="byvano-crumbs" aria-label="<?php esc_attr_e('Breadcrumb', 'byvano-for-woocommerce'); ?>"><b><?php esc_html_e('Home', 'byvano-for-woocommerce'); ?></b></nav>
                <div class="byvano-topbar-actions">
                    <button type="button" class="byvano-icon-btn" id="byvano-open-settings" title="<?php esc_attr_e('Settings', 'byvano-for-woocommerce'); ?>">
                        <?php byvano_the_icon('gear', 17); ?>
                        <span class="screen-reader-text"><?php esc_html_e('Settings', 'byvano-for-woocommerce'); ?></span>
                    </button>
                    <button type="button" class="byvano-btn byvano-btn-primary byvano-topbar-cta" id="byvano-create-post" data-sch-view="compose">
                        <?php byvano_the_icon('plus', 16); ?>
                        <span><?php esc_html_e('Create post', 'byvano-for-woocommerce'); ?></span>
                    </button>
                </div>
            </header>

            <!-- Main Content Area -->
            <div class="byvano-main">

                <!-- HOME -->
                <div class="byvano-panel active" id="panel-overview">
                    <div class="byvano-panel-header">
                        <div>
                            <h1 class="byvano-page-heading"><?php esc_html_e('Home', 'byvano-for-woocommerce'); ?></h1>
                            <p class="byvano-page-desc"><?php esc_html_e('Your scheduled posts and your shoppable videos at a glance.', 'byvano-for-woocommerce'); ?></p>
                        </div>
                        <div class="byvano-panel-actions">
                            <a href="<?php echo esc_url( Byvano_Settings::site_url() . '/resources' ); ?>" target="_blank" rel="noopener noreferrer" class="byvano-btn byvano-btn-ghost"><?php byvano_the_icon('help', 16); ?><?php esc_html_e('Setup guide', 'byvano-for-woocommerce'); ?></a>
                        </div>
                    </div>

                    <div id="overview-limit-warning"></div>

                    <div class="byvano-card">
                        <div class="byvano-card-header-row">
                            <h2 class="byvano-card-title"><?php esc_html_e('Finish setting up', 'byvano-for-woocommerce'); ?></h2>
                            <span class="byvano-pill byvano-pill-neutral" id="quickstart-progress"></span>
                            <div class="byvano-bar byvano-setup-bar"><i id="quickstart-bar"></i></div>
                        </div>
                        <div class="byvano-quick-grid" id="overview-checklist"></div>
                    </div>

                    <div class="byvano-sum-grid">
                        <!-- Numbers filled by scheduler.js when the scheduler API is reachable. -->
                        <section class="byvano-sum byvano-sum-sc" id="overview-scheduler">
                            <div class="byvano-sum-head">
                                <span class="byvano-sum-icon"><?php byvano_the_icon('calendar', 20); ?></span>
                                <div class="byvano-sum-titles">
                                    <h2><?php esc_html_e('Scheduler', 'byvano-for-woocommerce'); ?></h2>
                                    <small id="home-sc-sub"><?php esc_html_e('Plan it once, post everywhere', 'byvano-for-woocommerce'); ?></small>
                                </div>
                                <span class="byvano-pill byvano-pill-sc" id="home-sc-pill">&mdash;</span>
                            </div>
                            <div class="byvano-mini-grid">
                                <button type="button" class="byvano-mini" data-sch-view="posts">
                                    <b id="home-sc-scheduled">&mdash;</b>
                                    <small><?php esc_html_e('Scheduled posts', 'byvano-for-woocommerce'); ?></small>
                                </button>
                                <button type="button" class="byvano-mini" data-sch-view="analytics">
                                    <b id="home-sc-published">&mdash;</b>
                                    <small><?php esc_html_e('Published this week', 'byvano-for-woocommerce'); ?></small>
                                </button>
                                <button type="button" class="byvano-mini" data-goto="connect">
                                    <b id="home-sc-reconnect">&mdash;</b>
                                    <small><?php esc_html_e('Accounts needing reconnect', 'byvano-for-woocommerce'); ?></small>
                                </button>
                            </div>
                            <div class="byvano-sum-foot">
                                <button type="button" class="byvano-sum-link" data-sch-view="calendar"><?php esc_html_e('Open calendar', 'byvano-for-woocommerce'); ?></button>
                                <button type="button" class="byvano-btn byvano-btn-primary byvano-btn-sm" data-sch-view="compose"><?php byvano_the_icon('plus', 14); ?><?php esc_html_e('New post', 'byvano-for-woocommerce'); ?></button>
                            </div>
                        </section>

                        <section class="byvano-sum byvano-sum-vc">
                            <div class="byvano-sum-head">
                                <span class="byvano-sum-icon"><?php byvano_the_icon('video', 20); ?></span>
                                <div class="byvano-sum-titles">
                                    <h2><?php esc_html_e('Video commerce', 'byvano-for-woocommerce'); ?></h2>
                                    <small><?php esc_html_e('Shoppable videos on your store', 'byvano-for-woocommerce'); ?></small>
                                </div>
                                <span class="byvano-pill byvano-pill-neutral" id="home-vc-pill">&mdash;</span>
                            </div>
                            <div class="byvano-mini-grid" id="overview-stats">
                                <button type="button" class="byvano-mini" data-goto="videos">
                                    <b id="stat-videos">&mdash;</b>
                                    <small><?php esc_html_e('Total videos', 'byvano-for-woocommerce'); ?></small>
                                </button>
                                <button type="button" class="byvano-mini" data-goto="tagging">
                                    <b id="stat-tagged">&mdash;</b>
                                    <small><?php esc_html_e('Products tagged', 'byvano-for-woocommerce'); ?></small>
                                </button>
                                <button type="button" class="byvano-mini" data-goto="widgets">
                                    <b id="stat-widgets">&mdash;</b>
                                    <small><?php esc_html_e('Active widgets', 'byvano-for-woocommerce'); ?></small>
                                </button>
                            </div>
                            <div class="byvano-sum-foot">
                                <button type="button" class="byvano-sum-link" data-goto="connect"><?php esc_html_e('Connected accounts', 'byvano-for-woocommerce'); ?> <b id="stat-connections">&mdash;</b></button>
                                <button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-goto="analytics"><?php esc_html_e('Video analytics', 'byvano-for-woocommerce'); ?><?php byvano_the_icon('arrowRight', 13); ?></button>
                            </div>
                        </section>
                    </div>

                    <div class="byvano-home-grid">
                        <div class="byvano-card">
                            <div class="byvano-card-header-row">
                                <h2 class="byvano-card-title"><?php esc_html_e('Needs attention', 'byvano-for-woocommerce'); ?></h2>
                                <span id="home-attention-count"></span>
                            </div>
                            <!-- Filled by scheduler.js from the publishing account list. -->
                            <div id="home-attention" class="byvano-rows">
                                <div class="byvano-loading-spinner"><?php esc_html_e('Loading…', 'byvano-for-woocommerce'); ?></div>
                            </div>
                        </div>
                        <div class="byvano-card">
                            <div class="byvano-card-header-row">
                                <h2 class="byvano-card-title"><?php esc_html_e('Top shoppable videos', 'byvano-for-woocommerce'); ?></h2>
                                <small class="byvano-card-aside" id="home-top-period"></small>
                            </div>
                            <div id="home-top-videos" class="byvano-rows"></div>
                        </div>
                    </div>
                </div>
                <!-- CONNECT TAB -->
                <div class="byvano-panel" id="panel-connect">
                    <div class="byvano-panel-header">
                        <div>
                            <h1 class="byvano-page-heading"><?php esc_html_e('Connections', 'byvano-for-woocommerce'); ?></h1>
                            <p class="byvano-page-desc"><?php esc_html_e('Connect each network once to import videos and publish posts.', 'byvano-for-woocommerce'); ?></p>
                        </div>
                        <div class="byvano-panel-actions">
                            <button type="button" class="byvano-btn byvano-btn-outline" data-connect-refresh="1"><?php byvano_the_icon('refresh', 15); ?><?php esc_html_e('Refresh', 'byvano-for-woocommerce'); ?></button>
                        </div>
                    </div>

                    <!-- One note at most: shown by JS when the API key cannot manage publishing accounts. -->
                    <div id="connect-note"></div>

                    <div id="connect-platforms">
                        <!-- Rendered by JS: one card per connected network, tiles for the rest -->
                        <div class="byvano-loading-spinner"><?php esc_html_e('Loading…', 'byvano-for-woocommerce'); ?></div>
                    </div>

                    <div class="byvano-note byvano-note-info byvano-spaced-note">
                        <?php byvano_the_icon('shield', 17); ?>
                        <div><?php esc_html_e('Connect opens a secure sign-in window on the social network. Byvano stores the connection; this site never sees your social password.', 'byvano-for-woocommerce'); ?></div>
                    </div>

                    <!-- Disconnect confirmation -->
                    <div class="byvano-modal-overlay" id="disconnect-modal" style="display:none;">
                        <div class="byvano-modal byvano-modal-sm">
                            <h2 class="byvano-card-title" id="disconnect-title"></h2>
                            <p class="byvano-desc byvano-modal-text" id="disconnect-text"><?php esc_html_e('Your imported videos stay in Byvano. You can reconnect this account anytime.', 'byvano-for-woocommerce'); ?></p>
                            <div class="byvano-form-actions">
                                <button class="byvano-btn byvano-btn-outline" id="disconnect-cancel"><?php esc_html_e('Cancel', 'byvano-for-woocommerce'); ?></button>
                                <button class="byvano-btn byvano-btn-danger" id="disconnect-confirm"><?php esc_html_e('Disconnect', 'byvano-for-woocommerce'); ?></button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- VIDEOS TAB -->
                <div class="byvano-panel" id="panel-videos">
                    <div class="byvano-panel-header">
                        <div>
                            <h1 class="byvano-page-heading"><?php esc_html_e('Videos', 'byvano-for-woocommerce'); ?></h1>
                            <p class="byvano-page-desc"><?php esc_html_e('Import from social accounts or upload directly.', 'byvano-for-woocommerce'); ?></p>
                        </div>
                        <div class="byvano-panel-actions">
                            <button type="button" class="byvano-btn byvano-btn-outline" id="btn-upload-video"><?php byvano_the_icon('upload', 16); ?><?php esc_html_e('Upload', 'byvano-for-woocommerce'); ?></button>
                            <button type="button" class="byvano-btn byvano-btn-outline" id="btn-add-url"><?php byvano_the_icon('link', 16); ?><?php esc_html_e('Add by URL', 'byvano-for-woocommerce'); ?></button>
                            <div class="byvano-dropdown">
                                <button type="button" class="byvano-btn byvano-btn-primary" id="btn-import-menu" aria-haspopup="true" aria-expanded="false"><?php byvano_the_icon('download', 16); ?><?php esc_html_e('Import from…', 'byvano-for-woocommerce'); ?><?php byvano_the_icon('chevronDown', 14); ?></button>
                                <div class="byvano-dropdown-menu" id="import-dropdown">
                                    <button class="byvano-dropdown-item" data-platform="youtube">YouTube</button>
                                    <button class="byvano-dropdown-item" data-platform="instagram">Instagram</button>
                                    <button class="byvano-dropdown-item" data-platform="tiktok">TikTok</button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Plan limit banner -->
                    <div id="video-limit-banner"></div>

                    <!-- Upload modal -->
                    <div class="byvano-modal-overlay" id="upload-modal" style="display:none;">
                        <div class="byvano-modal byvano-modal-sm">
                            <div class="byvano-card-header-row">
                                <h2 class="byvano-card-title"><?php esc_html_e('Upload video', 'byvano-for-woocommerce'); ?></h2>
                                <button type="button" class="byvano-close-btn" id="upload-close" aria-label="<?php esc_attr_e('Close', 'byvano-for-woocommerce'); ?>"><?php byvano_the_icon('x', 16); ?></button>
                            </div>
                            <div class="byvano-upload-zone">
                                <span class="byvano-empty-icon byvano-tone-vc"><?php byvano_the_icon('upload', 22); ?></span>
                                <p class="byvano-desc">
                                    <?php
                                    printf(
                                        /* translators: %s: maximum upload size, e.g. "64 MB". */
                                        esc_html__('MP4 or WebM &mdash; up to %s', 'byvano-for-woocommerce'),
                                        esc_html( size_format( $max_upload ) )
                                    );
                                    ?>
                                </p>
                                <label class="byvano-btn byvano-btn-outline byvano-file-label" id="upload-choose-label">
                                    <?php esc_html_e('Choose file', 'byvano-for-woocommerce'); ?>
                                    <input type="file" accept="video/mp4,video/webm,.mp4,.webm" id="upload-file-input" />
                                </label>
                                <p class="byvano-upload-filename" id="upload-filename"></p>
                                <div id="upload-progress" style="display:none;">
                                    <div class="byvano-progress-bar"><div class="byvano-progress-fill" id="upload-progress-fill"></div></div>
                                    <p class="byvano-desc" id="upload-status-text"><?php esc_html_e('Uploading…', 'byvano-for-woocommerce'); ?></p>
                                </div>
                            </div>
                            <div id="upload-error" class="byvano-inline-warning" style="display:none;"></div>
                            <div class="byvano-form-actions">
                                <button type="button" class="byvano-btn byvano-btn-primary" id="upload-submit" disabled><?php esc_html_e('Upload video', 'byvano-for-woocommerce'); ?></button>
                                <button type="button" class="byvano-btn byvano-btn-outline" id="upload-cancel"><?php esc_html_e('Cancel', 'byvano-for-woocommerce'); ?></button>
                            </div>
                        </div>
                    </div>

                    <!-- Add by URL modal -->
                    <div class="byvano-modal-overlay" id="addurl-modal" style="display:none;">
                        <div class="byvano-modal byvano-modal-sm" role="dialog" aria-modal="true" aria-labelledby="addurl-heading">
                            <div class="byvano-card-header-row">
                                <h2 class="byvano-card-title" id="addurl-heading"><?php esc_html_e('Add video by URL', 'byvano-for-woocommerce'); ?></h2>
                                <button type="button" class="byvano-close-btn" id="addurl-close" aria-label="<?php esc_attr_e('Close', 'byvano-for-woocommerce'); ?>"><?php byvano_the_icon('x', 16); ?></button>
                            </div>
                            <form id="addurl-form" novalidate>
                                <p class="byvano-desc"><?php esc_html_e('Use a video you already host (Bunny Stream, your CDN or storage). It plays straight from your host; nothing is uploaded.', 'byvano-for-woocommerce'); ?></p>
                                <div class="byvano-field-group">
                                    <label for="addurl-video"><?php esc_html_e('Video URL', 'byvano-for-woocommerce'); ?></label>
                                    <input type="url" id="addurl-video" class="byvano-input" maxlength="2048" placeholder="https://vz-…b-cdn.net/…/playlist.m3u8" autocomplete="off" />
                                    <p class="byvano-desc"><?php esc_html_e('A direct .mp4, .webm or .mov file, or an HLS playlist (.m3u8). For Bunny Stream, copy the “HLS Playlist URL”; its thumbnail is added automatically.', 'byvano-for-woocommerce'); ?></p>
                                </div>
                                <div class="byvano-field-group">
                                    <label for="addurl-title"><?php esc_html_e('Title', 'byvano-for-woocommerce'); ?></label>
                                    <input type="text" id="addurl-title" class="byvano-input" maxlength="200" autocomplete="off" />
                                </div>
                                <div class="byvano-field-group">
                                    <label for="addurl-thumb"><?php esc_html_e('Thumbnail URL (optional)', 'byvano-for-woocommerce'); ?></label>
                                    <input type="url" id="addurl-thumb" class="byvano-input" maxlength="2048" placeholder="https://…/thumbnail.jpg" autocomplete="off" />
                                </div>
                                <div id="addurl-error" class="byvano-inline-warning" style="display:none;"></div>
                                <div class="byvano-form-actions">
                                    <button type="submit" class="byvano-btn byvano-btn-primary" id="addurl-submit"><?php esc_html_e('Add video', 'byvano-for-woocommerce'); ?></button>
                                    <button type="button" class="byvano-btn byvano-btn-outline" id="addurl-cancel"><?php esc_html_e('Cancel', 'byvano-for-woocommerce'); ?></button>
                                </div>
                            </form>
                        </div>
                    </div>

                    <!-- Video detail modal -->
                    <div class="byvano-modal-overlay" id="video-modal" style="display:none;">
                        <div class="byvano-modal byvano-video-modal">
                            <div class="byvano-video-player" id="video-modal-player"></div>
                            <div class="byvano-video-modal-body">
                                <div class="byvano-video-modal-badges" id="video-modal-badges"></div>
                                <h3 class="byvano-video-modal-title" id="video-modal-title"></h3>
                                <p class="byvano-desc" id="video-modal-meta"></p>
                                <div class="byvano-field-group">
                                    <label for="video-modal-rename"><?php esc_html_e('Title', 'byvano-for-woocommerce'); ?></label>
                                    <div class="byvano-key-row">
                                        <input type="text" id="video-modal-rename" class="byvano-input" maxlength="250" />
                                        <button type="button" class="byvano-btn byvano-btn-outline" id="video-modal-save-title"><?php esc_html_e('Rename', 'byvano-for-woocommerce'); ?></button>
                                    </div>
                                </div>
                                <div id="video-modal-error" class="byvano-inline-warning byvano-hidden"></div>
                                <div class="byvano-form-actions">
                                    <button type="button" class="byvano-btn byvano-btn-danger" id="video-modal-delete"><?php esc_html_e('Delete video', 'byvano-for-woocommerce'); ?></button>
                                    <button type="button" class="byvano-btn byvano-btn-outline" id="video-modal-close"><?php esc_html_e('Close', 'byvano-for-woocommerce'); ?></button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="byvano-filter-bar byvano-seg" id="video-filters">
                        <button class="byvano-filter-btn active" data-filter="all"><?php esc_html_e('All', 'byvano-for-woocommerce'); ?></button>
                        <button class="byvano-filter-btn" data-filter="YOUTUBE">YouTube</button>
                        <button class="byvano-filter-btn" data-filter="INSTAGRAM">Instagram</button>
                        <button class="byvano-filter-btn" data-filter="TIKTOK">TikTok</button>
                        <button class="byvano-filter-btn" data-filter="UPLOAD"><?php esc_html_e('Uploaded', 'byvano-for-woocommerce'); ?></button>
                    </div>

                    <!-- Import picker modal -->
                    <div class="byvano-modal-overlay" id="import-picker-modal" style="display:none;">
                        <div class="byvano-modal byvano-picker-modal">
                            <div class="byvano-card-header-row">
                                <div>
                                    <h2 class="byvano-card-title" id="picker-title"><?php esc_html_e('Import videos', 'byvano-for-woocommerce'); ?></h2>
                                    <p class="byvano-desc" id="picker-subtitle"></p>
                                </div>
                                <button type="button" class="byvano-close-btn" id="picker-close" aria-label="<?php esc_attr_e('Close', 'byvano-for-woocommerce'); ?>"><?php byvano_the_icon('x', 16); ?></button>
                            </div>
                            <div class="byvano-picker-controls">
                                <input type="text" id="picker-search" class="byvano-input" placeholder="<?php esc_attr_e('Search by title…', 'byvano-for-woocommerce'); ?>" />
                                <select id="picker-sort" class="byvano-select">
                                    <option value="newest"><?php esc_html_e('Newest', 'byvano-for-woocommerce'); ?></option>
                                    <option value="oldest"><?php esc_html_e('Oldest', 'byvano-for-woocommerce'); ?></option>
                                    <option value="views"><?php esc_html_e('Most viewed', 'byvano-for-woocommerce'); ?></option>
                                </select>
                                <button class="byvano-btn byvano-btn-outline byvano-btn-sm" id="picker-select-all"><?php esc_html_e('Select all', 'byvano-for-woocommerce'); ?></button>
                                <button class="byvano-btn byvano-btn-outline byvano-btn-sm" id="picker-deselect-all"><?php esc_html_e('Deselect all', 'byvano-for-woocommerce'); ?></button>
                            </div>
                            <div class="byvano-picker-body" id="picker-body">
                                <div class="byvano-loading-spinner"><?php esc_html_e('Loading videos…', 'byvano-for-woocommerce'); ?></div>
                            </div>
                            <div class="byvano-picker-footer">
                                <div class="byvano-picker-count" id="picker-count"></div>
                                <div class="byvano-form-actions byvano-form-actions-flush">
                                    <button class="byvano-btn byvano-btn-outline" id="picker-cancel"><?php esc_html_e('Cancel', 'byvano-for-woocommerce'); ?></button>
                                    <button class="byvano-btn byvano-btn-primary" id="picker-import" disabled><?php esc_html_e('Import', 'byvano-for-woocommerce'); ?></button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div id="video-grid" class="byvano-video-grid">
                        <div class="byvano-loading-spinner"><?php esc_html_e('Loading videos…', 'byvano-for-woocommerce'); ?></div>
                    </div>
                </div>

                <!-- TAG PRODUCTS TAB -->
                <div class="byvano-panel" id="panel-tagging">
                    <div class="byvano-panel-header">
                        <div>
                            <h1 class="byvano-page-heading"><?php esc_html_e('Product tagging', 'byvano-for-woocommerce'); ?></h1>
                            <p class="byvano-page-desc"><?php esc_html_e('Tag WooCommerce products onto your videos to make them shoppable.', 'byvano-for-woocommerce'); ?></p>
                        </div>
                    </div>

                    <div class="byvano-tagging-layout" id="tagging-container">
                        <!-- Left: Video list -->
                        <div class="byvano-tag-video-list" id="tag-video-list">
                            <div class="byvano-tag-filter-row byvano-seg byvano-seg-sm">
                                <button class="byvano-filter-btn active" data-filter="all"><?php esc_html_e('All', 'byvano-for-woocommerce'); ?></button>
                                <button class="byvano-filter-btn" data-filter="YOUTUBE">YT</button>
                                <button class="byvano-filter-btn" data-filter="INSTAGRAM">IG</button>
                                <button class="byvano-filter-btn" data-filter="TIKTOK">TT</button>
                                <button class="byvano-filter-btn" data-filter="UPLOAD"><?php esc_html_e('Up', 'byvano-for-woocommerce'); ?></button>
                            </div>
                            <div class="byvano-tag-video-scroll" id="tag-video-scroll">
                                <div class="byvano-loading-spinner"><?php esc_html_e('Loading…', 'byvano-for-woocommerce'); ?></div>
                            </div>
                        </div>

                        <!-- Center: Video preview -->
                        <div class="byvano-tag-preview" id="tag-preview">
                            <div class="byvano-tag-empty-preview">
                                <span class="byvano-empty-icon byvano-tone-vc"><?php byvano_the_icon('tag', 22); ?></span>
                                <p><?php esc_html_e('Select a video to start tagging products', 'byvano-for-woocommerce'); ?></p>
                            </div>
                        </div>

                        <!-- Right: Product search -->
                        <div class="byvano-tag-products" id="tag-products-panel">
                            <div class="byvano-search-mode byvano-seg byvano-seg-sm" id="product-search-mode">
                                <button type="button" class="byvano-filter-btn active" data-mode="title"><?php esc_html_e('By title', 'byvano-for-woocommerce'); ?></button>
                                <button type="button" class="byvano-filter-btn" data-mode="sku"><?php esc_html_e('By SKU', 'byvano-for-woocommerce'); ?></button>
                            </div>
                            <div class="byvano-tag-search-box">
                                <label class="screen-reader-text" for="product-search-input"><?php esc_html_e('Search WooCommerce products', 'byvano-for-woocommerce'); ?></label>
                                <input type="text" id="product-search-input" placeholder="<?php esc_attr_e('Search products…', 'byvano-for-woocommerce'); ?>" class="byvano-input" />
                                <button type="button" class="byvano-btn byvano-btn-primary" id="product-search-btn" aria-label="<?php esc_attr_e('Search', 'byvano-for-woocommerce'); ?>"><?php byvano_the_icon('search', 15); ?></button>
                            </div>
                            <div id="product-search-results" class="byvano-product-results">
                                <div class="byvano-loading-spinner"><?php esc_html_e('Loading…', 'byvano-for-woocommerce'); ?></div>
                            </div>
                            <div id="product-load-more-wrap"></div>
                            <div id="tagged-products" class="byvano-tagged-list"></div>
                        </div>
                    </div>
                </div>

                <!-- PRODUCTS TAB -->
                <div class="byvano-panel" id="panel-products">
                    <div class="byvano-panel-header">
                        <div>
                            <h1 class="byvano-page-heading"><?php esc_html_e('Products', 'byvano-for-woocommerce'); ?></h1>
                            <p class="byvano-page-desc"><?php esc_html_e('Your WooCommerce catalogue and how many videos each product is tagged in.', 'byvano-for-woocommerce'); ?></p>
                        </div>
                        <div class="byvano-panel-actions">
                            <span class="byvano-desc" id="catalog-total"></span>
                        </div>
                    </div>
                    <div class="byvano-tag-search-box byvano-catalog-search">
                        <label class="screen-reader-text" for="catalog-search-input"><?php esc_html_e('Search WooCommerce products', 'byvano-for-woocommerce'); ?></label>
                        <input type="text" id="catalog-search-input" placeholder="<?php esc_attr_e('Search products…', 'byvano-for-woocommerce'); ?>" class="byvano-input" />
                        <select id="catalog-search-mode" class="byvano-select">
                            <option value="title"><?php esc_html_e('By title', 'byvano-for-woocommerce'); ?></option>
                            <option value="sku"><?php esc_html_e('By SKU', 'byvano-for-woocommerce'); ?></option>
                        </select>
                        <button type="button" class="byvano-btn byvano-btn-primary" id="catalog-search-btn"><?php byvano_the_icon('search', 15); ?><?php esc_html_e('Search', 'byvano-for-woocommerce'); ?></button>
                    </div>
                    <div id="catalog-note"></div>
                    <div class="byvano-card byvano-card-list">
                        <div id="catalog-list">
                            <div class="byvano-loading-spinner"><?php esc_html_e('Loading…', 'byvano-for-woocommerce'); ?></div>
                        </div>
                        <div class="byvano-form-actions" id="catalog-pager"></div>
                    </div>
                </div>

                <!-- WIDGETS TAB -->
                <div class="byvano-panel" id="panel-widgets">
                    <div class="byvano-panel-header">
                        <div>
                            <h1 class="byvano-page-heading"><?php esc_html_e('Widgets', 'byvano-for-woocommerce'); ?></h1>
                            <p class="byvano-page-desc"><?php esc_html_e('Create video widgets and add them to your store.', 'byvano-for-woocommerce'); ?></p>
                        </div>
                        <div class="byvano-panel-actions">
                            <button type="button" class="byvano-btn byvano-btn-primary" id="btn-create-widget"><?php byvano_the_icon('plus', 16); ?><?php esc_html_e('Create widget', 'byvano-for-woocommerce'); ?></button>
                        </div>
                    </div>

                    <!-- Inline errors from deleting or switching a widget on / off. -->
                    <div id="widget-msg"></div>

                    <div id="widget-list" class="byvano-widget-list">
                        <div class="byvano-loading-spinner"><?php esc_html_e('Loading widgets…', 'byvano-for-woocommerce'); ?></div>
                    </div>

                    <!-- Create / edit widget -->
                    <div class="byvano-modal-overlay" id="create-widget-form" style="display:none;">
                        <div class="byvano-modal byvano-modal-lg">
                            <div class="byvano-card-header-row">
                                <h2 class="byvano-card-title" id="widget-form-title"><?php esc_html_e('Create widget', 'byvano-for-woocommerce'); ?></h2>
                                <button type="button" class="byvano-close-btn" id="close-create-widget" aria-label="<?php esc_attr_e('Close', 'byvano-for-woocommerce'); ?>"><?php byvano_the_icon('x', 16); ?></button>
                            </div>
                            <div class="byvano-form-row">
                                <div class="byvano-field-group">
                                    <label for="widget-name-input"><?php esc_html_e('Name', 'byvano-for-woocommerce'); ?></label>
                                    <input type="text" id="widget-name-input" class="byvano-input" maxlength="80" placeholder="<?php esc_attr_e('Homepage carousel', 'byvano-for-woocommerce'); ?>" />
                                    <p class="byvano-error-text" id="widget-name-error"></p>
                                </div>
                                <div class="byvano-field-group">
                                    <label for="widget-type-select"><?php esc_html_e('Layout', 'byvano-for-woocommerce'); ?></label>
                                    <select id="widget-type-select" class="byvano-select">
                                        <option value="CAROUSEL"><?php esc_html_e('Carousel', 'byvano-for-woocommerce'); ?></option>
                                        <option value="STORIES"><?php esc_html_e('Stories', 'byvano-for-woocommerce'); ?></option>
                                        <option value="GRID"><?php esc_html_e('Grid', 'byvano-for-woocommerce'); ?></option>
                                        <option value="FLOATING"><?php esc_html_e('Floating', 'byvano-for-woocommerce'); ?></option>
                                        <option value="INLINE"><?php esc_html_e('Inline', 'byvano-for-woocommerce'); ?></option>
                                    </select>
                                </div>
                                <div class="byvano-field-group">
                                    <label for="widget-placement-select"><?php esc_html_e('Placement', 'byvano-for-woocommerce'); ?></label>
                                    <select id="widget-placement-select" class="byvano-select">
                                        <option value="HOMEPAGE"><?php esc_html_e('Homepage', 'byvano-for-woocommerce'); ?></option>
                                        <option value="PRODUCT_PAGE"><?php esc_html_e('Product page', 'byvano-for-woocommerce'); ?></option>
                                        <option value="COLLECTION_PAGE"><?php esc_html_e('Shop / category', 'byvano-for-woocommerce'); ?></option>
                                        <option value="CUSTOM"><?php esc_html_e('Custom embed', 'byvano-for-woocommerce'); ?></option>
                                    </select>
                                </div>
                            </div>
                            <div class="byvano-field-group">
                                <label for="widget-playback-select"><?php esc_html_e('Playback', 'byvano-for-woocommerce'); ?></label>
                                <select id="widget-playback-select" class="byvano-select">
                                    <option value="popup"><?php esc_html_e('Pop-up player — preview on hover, click to open', 'byvano-for-woocommerce'); ?></option>
                                    <option value="inline"><?php esc_html_e('Play in the carousel — autoplay muted, tap for sound', 'byvano-for-woocommerce'); ?></option>
                                </select>
                                <p class="byvano-desc"><?php esc_html_e('“Play in the carousel” works for Carousel, Grid and Inline layouts: videos play muted while they are on screen, pause when they scroll away, and shoppers turn the sound on without leaving the page. YouTube and TikTok videos always open in the pop-up player.', 'byvano-for-woocommerce'); ?></p>
                            </div>
                            <p class="byvano-desc byvano-form-help"><?php esc_html_e('Homepage, product page and shop / category widgets are shown in the matching slot under “Widget placements” (a new widget fills its slot automatically when the slot is empty). Custom embed widgets are shown only where you add the shortcode.', 'byvano-for-woocommerce'); ?></p>
                            <div class="byvano-field-group byvano-hidden" id="widget-active-row">
                                <label class="byvano-checkbox-label">
                                    <input type="checkbox" class="byvano-toggle" id="widget-active-input" checked />
                                    <span><?php esc_html_e('Active — show this widget on the storefront', 'byvano-for-woocommerce'); ?></span>
                                </label>
                            </div>
                            <div class="byvano-create-grid">
                                <div class="byvano-field-group">
                                    <label><?php esc_html_e('Videos', 'byvano-for-woocommerce'); ?> <span id="selected-video-count"></span></label>
                                    <div id="widget-video-grid" class="byvano-widget-video-select"></div>
                                </div>
                                <div class="byvano-field-group">
                                    <label><?php esc_html_e('Playback order', 'byvano-for-woocommerce'); ?></label>
                                    <div id="widget-selected-order" class="byvano-order-list"></div>
                                </div>
                            </div>
                            <div id="widget-form-error" class="byvano-inline-warning byvano-hidden"></div>
                            <div class="byvano-form-actions">
                                <button type="button" class="byvano-btn byvano-btn-primary" id="submit-create-widget"><?php esc_html_e('Create widget', 'byvano-for-woocommerce'); ?></button>
                                <button type="button" class="byvano-btn byvano-btn-outline" id="cancel-create-widget"><?php esc_html_e('Cancel', 'byvano-for-woocommerce'); ?></button>
                            </div>
                        </div>
                    </div>

                    <!-- Delete widget confirmation -->
                    <div class="byvano-modal-overlay" id="delete-widget-modal" style="display:none;">
                        <div class="byvano-modal byvano-modal-sm">
                            <h2 class="byvano-card-title"><?php esc_html_e('Delete widget?', 'byvano-for-woocommerce'); ?></h2>
                            <p class="byvano-desc" id="delete-widget-text"></p>
                            <div class="byvano-form-actions">
                                <button type="button" class="byvano-btn byvano-btn-outline" id="delete-widget-cancel"><?php esc_html_e('Cancel', 'byvano-for-woocommerce'); ?></button>
                                <button type="button" class="byvano-btn byvano-btn-danger" id="delete-widget-confirm"><?php esc_html_e('Delete', 'byvano-for-woocommerce'); ?></button>
                            </div>
                        </div>
                    </div>

                    <!-- Widget placements: one row per storefront location -->
                    <div class="byvano-card byvano-card-spaced">
                        <h2 class="byvano-card-title"><?php esc_html_e('Widget placements', 'byvano-for-woocommerce'); ?></h2>
                        <p class="byvano-desc">
                            <?php
                            printf(
                                /* translators: %s: the shortcode example, wrapped in code tags. */
                                esc_html__('Choose which widgets appear on different pages. You can also place one anywhere with the %s shortcode.', 'byvano-for-woocommerce'),
                                '<code>[byvano_video widget="ID"]</code>'
                            );
                            ?>
                        </p>
                        <form id="byvano-placements-form">
                            <div class="byvano-placement-list">
                                <div class="byvano-placement-row byvano-placement-head" aria-hidden="true">
                                    <span><?php esc_html_e('Location', 'byvano-for-woocommerce'); ?></span>
                                    <span><?php esc_html_e('Widget', 'byvano-for-woocommerce'); ?></span>
                                    <span><?php esc_html_e('Layout', 'byvano-for-woocommerce'); ?></span>
                                </div>
                                <?php foreach ($placement_rows as $slot => $row): ?>
                                <div class="byvano-placement-row">
                                    <b class="byvano-placement-name"><?php echo esc_html($row['label']); ?></b>
                                    <select name="<?php echo esc_attr($slot . '_widget'); ?>" id="<?php echo esc_attr('placement-' . $slot . '-widget'); ?>" class="byvano-select" data-selected="<?php echo esc_attr($row['widget']); ?>" aria-label="<?php echo esc_attr($row['widget_label']); ?>">
                                        <option value=""><?php esc_html_e('— None —', 'byvano-for-woocommerce'); ?></option>
                                    </select>
                                    <select name="<?php echo esc_attr($slot . '_layout'); ?>" class="byvano-select" aria-label="<?php echo esc_attr($row['layout_label']); ?>">
                                        <?php foreach ($layout_choices as $layout_value => $layout_label): ?>
                                        <option value="<?php echo esc_attr($layout_value); ?>" <?php selected($row['layout'], $layout_value); ?>><?php echo esc_html($layout_label); ?></option>
                                        <?php endforeach; ?>
                                    </select>
                                </div>
                                <?php endforeach; ?>
                            </div>
                            <div class="byvano-form-actions">
                                <button type="submit" class="byvano-btn byvano-btn-primary" id="byvano-save-placements"><?php esc_html_e('Save placements', 'byvano-for-woocommerce'); ?></button>
                                <span id="byvano-save-status"></span>
                            </div>
                        </form>
                    </div>
                </div>

                <!-- SCHEDULER TAB -->
                <?php Byvano_Scheduler::render_panel(); ?>

                <!-- ANALYTICS TAB -->
                <div class="byvano-panel" id="panel-analytics">
                    <div class="byvano-panel-header">
                        <div>
                            <h1 class="byvano-page-heading"><?php esc_html_e('Analytics', 'byvano-for-woocommerce'); ?></h1>
                            <p class="byvano-page-desc"><?php esc_html_e('Track shoppable video performance.', 'byvano-for-woocommerce'); ?></p>
                        </div>
                        <div class="byvano-panel-actions">
                            <div class="byvano-period-btns byvano-seg" id="analytics-period-btns">
                                <button class="byvano-filter-btn" data-days="7"><?php esc_html_e('7 days', 'byvano-for-woocommerce'); ?></button>
                                <button class="byvano-filter-btn active" data-days="30"><?php esc_html_e('30 days', 'byvano-for-woocommerce'); ?></button>
                                <button class="byvano-filter-btn" data-days="90"><?php esc_html_e('90 days', 'byvano-for-woocommerce'); ?></button>
                            </div>
                        </div>
                    </div>

                    <!-- Visitor analytics is opt-in: nothing is sent until the merchant enables it. -->
                    <div class="<?php echo esc_attr( $analytics_on ? 'byvano-info-card byvano-hidden' : 'byvano-info-card' ); ?>" id="analytics-consent">
                        <div class="byvano-info-title"><?php esc_html_e('Storefront analytics is off', 'byvano-for-woocommerce'); ?></div>
                        <p class="byvano-info-body"><?php esc_html_e('When you enable it, the video widget sends view, play and product-click events from your visitors’ browsers to byvano.com, which records each visitor’s IP address, browser user agent and the page they came from.', 'byvano-for-woocommerce'); ?></p>
                        <p class="byvano-info-body">
                            <?php
                            printf(
                                /* translators: 1: link to the Byvano privacy policy, 2: link to the Byvano terms. */
                                esc_html__('See the Byvano %1$s and %2$s. You can switch this off again at any time in Settings.', 'byvano-for-woocommerce'),
                                '<a href="' . esc_url( 'https://byvano.com/privacy' ) . '" target="_blank" rel="noopener noreferrer">' . esc_html__('Privacy Policy', 'byvano-for-woocommerce') . '</a>',
                                '<a href="' . esc_url( 'https://byvano.com/terms' ) . '" target="_blank" rel="noopener noreferrer">' . esc_html__('Terms of Service', 'byvano-for-woocommerce') . '</a>'
                            );
                            ?>
                        </p>
                        <div class="byvano-form-actions">
                            <button type="button" class="byvano-btn byvano-btn-primary" id="btn-enable-analytics"><?php esc_html_e('Enable storefront analytics', 'byvano-for-woocommerce'); ?></button>
                        </div>
                    </div>

                    <div class="byvano-stats-grid byvano-stats-4" id="analytics-stats">
                        <div class="byvano-stat-card">
                            <div class="byvano-stat-header">
                                <span class="byvano-stat-icon"><?php byvano_the_icon('eye', 15); ?></span>
                                <span class="byvano-stat-label"><?php esc_html_e('Total views', 'byvano-for-woocommerce'); ?></span>
                            </div>
                            <div class="byvano-stat-value" id="analytics-views">0</div>
                            <div class="byvano-desc" id="analytics-views-delta"></div>
                        </div>
                        <div class="byvano-stat-card">
                            <div class="byvano-stat-header">
                                <span class="byvano-stat-icon"><?php byvano_the_icon('video', 15); ?></span>
                                <span class="byvano-stat-label"><?php esc_html_e('Plays', 'byvano-for-woocommerce'); ?></span>
                            </div>
                            <div class="byvano-stat-value" id="analytics-plays">0</div>
                            <div class="byvano-desc" id="analytics-plays-delta"></div>
                        </div>
                        <div class="byvano-stat-card">
                            <div class="byvano-stat-header">
                                <span class="byvano-stat-icon"><?php byvano_the_icon('tag', 15); ?></span>
                                <span class="byvano-stat-label"><?php esc_html_e('Tag clicks', 'byvano-for-woocommerce'); ?></span>
                            </div>
                            <div class="byvano-stat-value" id="analytics-clicks">0</div>
                            <div class="byvano-desc" id="analytics-clicks-delta"></div>
                        </div>
                        <div class="byvano-stat-card">
                            <div class="byvano-stat-header">
                                <span class="byvano-stat-icon"><?php byvano_the_icon('chart', 15); ?></span>
                                <span class="byvano-stat-label"><?php esc_html_e('Click rate', 'byvano-for-woocommerce'); ?></span>
                            </div>
                            <div class="byvano-stat-value" id="analytics-ctr">0%</div>
                        </div>
                    </div>

                    <div id="analytics-empty-note"></div>

                    <div class="byvano-analytics-grid">
                        <div class="byvano-card">
                            <h2 class="byvano-card-title"><?php esc_html_e('Views over time', 'byvano-for-woocommerce'); ?></h2>
                            <div id="analytics-breakdown"></div>
                        </div>
                        <div class="byvano-card">
                            <h2 class="byvano-card-title"><?php esc_html_e('Engagement funnel', 'byvano-for-woocommerce'); ?></h2>
                            <div id="analytics-funnel" class="byvano-funnel"></div>
                        </div>
                    </div>

                    <div class="byvano-card byvano-card-spaced">
                        <h2 class="byvano-card-title"><?php esc_html_e('Top videos', 'byvano-for-woocommerce'); ?></h2>
                        <div id="analytics-top-videos"></div>
                    </div>

                    <p class="byvano-desc" id="analytics-note"></p>
                </div>

                <!-- SETTINGS TAB: General, Plan & billing, Diagnostics, Help, Demo store -->
                <div class="byvano-panel" id="panel-settings">
                    <div class="byvano-settings-layout">
                    <nav class="byvano-subnav" id="byvano-settings-subnav" aria-label="<?php esc_attr_e('Settings', 'byvano-for-woocommerce'); ?>">
                        <?php foreach ($settings_sections as $section_key => $section): ?>
                        <button type="button" class="<?php echo esc_attr('general' === $section_key ? 'byvano-subnav-item active' : 'byvano-subnav-item'); ?>" data-settings-section="<?php echo esc_attr($section_key); ?>">
                            <?php byvano_the_icon($section['icon'], 16); ?>
                            <span><?php echo esc_html($section['label']); ?></span>
                        </button>
                        <?php endforeach; ?>
                    </nav>
                    <div class="byvano-settings-body">

                    <!-- Settings: general -->
                    <div class="byvano-subpanel active" id="settings-section-general">
                        <h1 class="byvano-page-heading"><?php esc_html_e('Settings', 'byvano-for-woocommerce'); ?></h1>
                        <p class="byvano-page-desc"><?php esc_html_e('Connection, environment and maintenance options for this site.', 'byvano-for-woocommerce'); ?></p>

                        <div class="byvano-card">
                            <h2 class="byvano-card-title"><?php esc_html_e('Byvano account', 'byvano-for-woocommerce'); ?></h2>
                            <div id="settings-account">
                                <div class="byvano-loading-spinner"><?php esc_html_e('Loading account…', 'byvano-for-woocommerce'); ?></div>
                            </div>
                        </div>

                        <div class="byvano-card">
                            <h2 class="byvano-card-title"><?php esc_html_e('API connection', 'byvano-for-woocommerce'); ?></h2>
                            <div class="byvano-field-group">
                                <label for="settings-tab-api-key"><?php esc_html_e('API key', 'byvano-for-woocommerce'); ?></label>
                                <div class="byvano-key-row">
                                    <input type="password" id="settings-tab-api-key" class="byvano-input" value="" placeholder="<?php echo esc_attr( $masked_key ); ?>" autocomplete="off" spellcheck="false" />
                                    <button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" id="settings-tab-toggle-key"><?php esc_html_e('Show', 'byvano-for-woocommerce'); ?></button>
                                    <button type="button" class="byvano-btn byvano-btn-primary" id="settings-tab-reconnect"><?php esc_html_e('Save &amp; reconnect', 'byvano-for-woocommerce'); ?></button>
                                </div>
                                <p class="byvano-desc">
                                    <?php
                                    printf(
                                        /* translators: %s: link to the Byvano dashboard. */
                                        esc_html__('Create or revoke keys in your %s.', 'byvano-for-woocommerce'),
                                        '<a href="' . esc_url( Byvano_Settings::site_url() . '/dashboard/settings?section=api' ) . '" target="_blank" rel="noopener noreferrer">' . esc_html__('Byvano dashboard', 'byvano-for-woocommerce') . '</a>'
                                    );
                                    ?>
                                </p>
                                <p class="byvano-desc"><?php esc_html_e('The saved key is never shown in full. Paste a new key to replace it, or leave the field empty to re-check the saved key.', 'byvano-for-woocommerce'); ?></p>
                                <div id="settings-tab-key-status" class="byvano-status"></div>
                            </div>
                        </div>

                        <!-- Filled by scheduler.js (workspace timezone via the Byvano API). -->
                        <div id="settings-workspace"></div>

                        <div class="byvano-card">
                            <h2 class="byvano-card-title"><?php esc_html_e('Storefront and privacy', 'byvano-for-woocommerce'); ?></h2>
                            <form id="byvano-storefront-form">
                                <div class="byvano-field-group">
                                    <label class="byvano-checkbox-label">
                                        <input type="checkbox" class="byvano-toggle" id="settings-widget-analytics" <?php checked($analytics_on); ?> />
                                        <span><?php esc_html_e('Collect storefront video analytics', 'byvano-for-woocommerce'); ?></span>
                                    </label>
                                    <p class="byvano-desc"><?php esc_html_e('When on, the video widget sends view, play and product-click events from your visitors’ browsers to byvano.com, which records the visitor’s IP address, browser user agent and referring page. Off by default.', 'byvano-for-woocommerce'); ?></p>
                                </div>
                                <div class="byvano-form-actions">
                                    <button type="submit" class="byvano-btn byvano-btn-primary" id="byvano-save-storefront-btn"><?php esc_html_e('Save', 'byvano-for-woocommerce'); ?></button>
                                    <span id="byvano-storefront-status"></span>
                                </div>
                            </form>
                        </div>

                        <div class="byvano-card">
                            <h2 class="byvano-card-title"><?php esc_html_e('Your data', 'byvano-for-woocommerce'); ?></h2>
                            <p class="byvano-desc"><?php esc_html_e('Your videos, tags, widgets, scheduled posts and media live in your Byvano account, not in WordPress. You can download a copy or delete the account from byvano.com.', 'byvano-for-woocommerce'); ?></p>
                            <div class="byvano-form-actions">
                                <a class="byvano-btn byvano-btn-outline" href="<?php echo esc_url( Byvano_Settings::site_url() . '/dashboard/settings?section=data' ); ?>" target="_blank" rel="noopener noreferrer"><?php esc_html_e('Export my data on byvano.com', 'byvano-for-woocommerce'); ?></a>
                            </div>
                        </div>

                        <div class="byvano-card">
                            <h2 class="byvano-card-title"><?php esc_html_e('Advanced', 'byvano-for-woocommerce'); ?></h2>
                            <form id="byvano-settings-form">
                                <div class="byvano-field-group">
                                    <label for="settings-environment"><?php esc_html_e('Environment', 'byvano-for-woocommerce'); ?></label>
                                    <select id="settings-environment" class="byvano-select">
                                        <option value="production" <?php selected(Byvano_Settings::environment(), 'production'); ?>><?php esc_html_e('Production (byvano.com)', 'byvano-for-woocommerce'); ?></option>
                                        <option value="custom" <?php selected(Byvano_Settings::environment(), 'custom'); ?>><?php esc_html_e('Custom endpoint', 'byvano-for-woocommerce'); ?></option>
                                    </select>
                                    <p class="byvano-desc"><?php esc_html_e('Only change this if Byvano support asked you to point the plugin at a different endpoint. Your API key is sent to this address, so it must be an https:// address on byvano.com.', 'byvano-for-woocommerce'); ?></p>
                                </div>
                                <div class="<?php echo esc_attr( 'custom' === Byvano_Settings::environment() ? 'byvano-field-group' : 'byvano-field-group byvano-hidden' ); ?>" id="settings-api-base-row">
                                    <label for="settings-api-base"><?php esc_html_e('API URL', 'byvano-for-woocommerce'); ?></label>
                                    <input type="url" id="settings-api-base" class="byvano-input" value="<?php echo esc_attr(get_option('byvano_api_base', '')); ?>" placeholder="<?php echo esc_attr(Byvano_Settings::DEFAULT_API_BASE); ?>" />
                                    <p class="byvano-desc"><?php esc_html_e('Leave empty to fall back to the production endpoint.', 'byvano-for-woocommerce'); ?></p>
                                </div>
                                <div class="byvano-field-group">
                                    <label for="settings-cache-ttl"><?php esc_html_e('Cache lifetime (seconds)', 'byvano-for-woocommerce'); ?></label>
                                    <input type="number" id="settings-cache-ttl" class="byvano-input" min="0" max="3600" step="30" value="<?php echo esc_attr(Byvano_Settings::cache_ttl()); ?>" />
                                    <p class="byvano-desc"><?php esc_html_e('How long list responses are cached locally. Set to 0 to disable caching.', 'byvano-for-woocommerce'); ?></p>
                                </div>
                                <div class="byvano-field-group">
                                    <label class="byvano-checkbox-label">
                                        <input type="checkbox" class="byvano-toggle" id="settings-debug-mode" <?php checked(Byvano_Settings::debug_enabled()); ?> />
                                        <span><?php esc_html_e('Debug mode — record every API call in the log', 'byvano-for-woocommerce'); ?></span>
                                    </label>
                                </div>
                                <div class="byvano-form-actions">
                                    <button type="submit" class="byvano-btn byvano-btn-primary" id="byvano-save-settings-btn"><?php esc_html_e('Save settings', 'byvano-for-woocommerce'); ?></button>
                                    <span id="byvano-settings-status"></span>
                                </div>
                            </form>
                        </div>

                        <div class="byvano-card">
                            <h2 class="byvano-card-title"><?php esc_html_e('Maintenance', 'byvano-for-woocommerce'); ?></h2>
                            <div class="byvano-maintenance-grid">
                                <div class="byvano-maintenance-item">
                                    <span class="byvano-row-icon"><?php byvano_the_icon('refresh', 16); ?></span>
                                    <div>
                                        <div class="byvano-maintenance-name"><?php esc_html_e('Clear cache', 'byvano-for-woocommerce'); ?></div>
                                        <p class="byvano-desc"><?php esc_html_e('Discard locally cached API responses and reload fresh data.', 'byvano-for-woocommerce'); ?></p>
                                    </div>
                                    <button type="button" class="byvano-btn byvano-btn-outline" id="btn-clear-cache"><?php esc_html_e('Clear cache', 'byvano-for-woocommerce'); ?></button>
                                </div>
                                <div class="byvano-maintenance-item">
                                    <span class="byvano-row-icon"><?php byvano_the_icon('plug', 16); ?></span>
                                    <div>
                                        <div class="byvano-maintenance-name"><?php esc_html_e('Disconnect account', 'byvano-for-woocommerce'); ?></div>
                                        <p class="byvano-desc"><?php esc_html_e('Unlink this site from Byvano. Your videos and widgets stay in your Byvano account.', 'byvano-for-woocommerce'); ?></p>
                                    </div>
                                    <button type="button" class="byvano-btn byvano-btn-outline" id="btn-disconnect-account"><?php esc_html_e('Disconnect', 'byvano-for-woocommerce'); ?></button>
                                </div>
                                <div class="byvano-maintenance-item byvano-maintenance-danger">
                                    <span class="byvano-row-icon"><?php byvano_the_icon('trash', 16); ?></span>
                                    <div>
                                        <div class="byvano-maintenance-name"><?php esc_html_e('Reset plugin', 'byvano-for-woocommerce'); ?></div>
                                        <p class="byvano-desc"><?php esc_html_e('Erase all Byvano settings on this site, including widget placements.', 'byvano-for-woocommerce'); ?></p>
                                    </div>
                                    <button type="button" class="byvano-btn byvano-btn-danger" id="btn-reset-plugin"><?php esc_html_e('Reset', 'byvano-for-woocommerce'); ?></button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Settings: billing -->
                    <div class="byvano-subpanel" id="settings-section-billing">
                        <div class="byvano-panel-header">
                            <div>
                                <h1 class="byvano-page-heading"><?php esc_html_e('Billing and plan', 'byvano-for-woocommerce'); ?></h1>
                                <p class="byvano-page-desc"><?php esc_html_e('Your current plan, limits and subscription status.', 'byvano-for-woocommerce'); ?></p>
                            </div>
                            <div class="byvano-panel-actions">
                                <button type="button" class="byvano-btn byvano-btn-outline" id="btn-refresh-billing"><?php byvano_the_icon('refresh', 15); ?><?php esc_html_e('Refresh', 'byvano-for-woocommerce'); ?></button>
                            </div>
                        </div>
                        <div id="billing-content">
                            <div class="byvano-loading-spinner"><?php esc_html_e('Loading billing details…', 'byvano-for-woocommerce'); ?></div>
                        </div>
                    </div>

                    <!-- Settings: diagnostics -->
                    <div class="byvano-subpanel" id="settings-section-diagnostics">
                        <div class="byvano-panel-header">
                            <div>
                                <h1 class="byvano-page-heading"><?php esc_html_e('Diagnostics', 'byvano-for-woocommerce'); ?></h1>
                                <p class="byvano-page-desc"><?php esc_html_e('Environment checks, connectivity test and activity log.', 'byvano-for-woocommerce'); ?></p>
                            </div>
                            <div class="byvano-panel-actions">
                                <button class="byvano-btn byvano-btn-primary" id="btn-api-test"><?php esc_html_e('Run API test', 'byvano-for-woocommerce'); ?></button>
                            </div>
                        </div>

                        <div class="byvano-card">
                            <h2 class="byvano-card-title"><?php esc_html_e('Connectivity', 'byvano-for-woocommerce'); ?></h2>
                            <div id="api-test-result">
                                <p class="byvano-desc"><?php esc_html_e('Run the API test to check that this site can reach Byvano and that the API key is valid.', 'byvano-for-woocommerce'); ?></p>
                            </div>
                        </div>

                        <div class="byvano-card">
                            <h2 class="byvano-card-title"><?php esc_html_e('System report', 'byvano-for-woocommerce'); ?></h2>
                            <div id="diagnostics-table">
                                <div class="byvano-loading-spinner"><?php esc_html_e('Loading…', 'byvano-for-woocommerce'); ?></div>
                            </div>
                        </div>

                        <div class="byvano-card">
                            <div class="byvano-card-header-row">
                                <h2 class="byvano-card-title"><?php esc_html_e('Activity log', 'byvano-for-woocommerce'); ?></h2>
                                <div class="byvano-panel-actions">
                                    <button class="byvano-btn byvano-btn-outline byvano-btn-sm" id="btn-refresh-logs"><?php esc_html_e('Refresh', 'byvano-for-woocommerce'); ?></button>
                                    <button class="byvano-btn byvano-btn-outline byvano-btn-sm" id="btn-clear-logs"><?php esc_html_e('Clear log', 'byvano-for-woocommerce'); ?></button>
                                </div>
                            </div>
                            <p class="byvano-desc"><?php esc_html_e('Errors are always recorded. Turn on debug mode in Settings to log every API call. API keys are never written to this log.', 'byvano-for-woocommerce'); ?></p>
                            <div id="logs-table">
                                <div class="byvano-loading-spinner"><?php esc_html_e('Loading…', 'byvano-for-woocommerce'); ?></div>
                            </div>
                        </div>
                    </div>

                    <!-- Settings: help -->
                    <div class="byvano-subpanel" id="settings-section-help">
                        <h1 class="byvano-page-heading"><?php esc_html_e('Help &amp; support', 'byvano-for-woocommerce'); ?></h1>
                        <p class="byvano-page-desc"><?php esc_html_e('Guides, shortcode reference and how to reach a human.', 'byvano-for-woocommerce'); ?></p>

                        <div class="byvano-features-grid">
                            <a class="byvano-feature-card byvano-feature-link" href="<?php echo esc_url( Byvano_Settings::site_url() . '/resources' ); ?>" target="_blank" rel="noopener noreferrer">
                                <span class="byvano-row-icon"><?php byvano_the_icon('text', 16); ?></span>
                                <h3><?php esc_html_e('Documentation', 'byvano-for-woocommerce'); ?></h3>
                                <p><?php esc_html_e('Setup guides, widget types and product tagging walkthroughs.', 'byvano-for-woocommerce'); ?></p>
                            </a>
                            <a class="byvano-feature-card byvano-feature-link" href="<?php echo esc_url( Byvano_Settings::site_url() . '/faq' ); ?>" target="_blank" rel="noopener noreferrer">
                                <span class="byvano-row-icon"><?php byvano_the_icon('help', 16); ?></span>
                                <h3><?php esc_html_e('FAQ', 'byvano-for-woocommerce'); ?></h3>
                                <p><?php esc_html_e('Answers to the questions merchants ask most often.', 'byvano-for-woocommerce'); ?></p>
                            </a>
                            <a class="byvano-feature-card byvano-feature-link" href="mailto:contact@byvano.com">
                                <span class="byvano-row-icon"><?php byvano_the_icon('send', 16); ?></span>
                                <h3><?php esc_html_e('Contact support', 'byvano-for-woocommerce'); ?></h3>
                                <p>contact@byvano.com</p>
                            </a>
                            <a class="byvano-feature-card byvano-feature-link" href="<?php echo esc_url( Byvano_Settings::site_url() . '/pricing' ); ?>" target="_blank" rel="noopener noreferrer">
                                <span class="byvano-row-icon"><?php byvano_the_icon('card', 16); ?></span>
                                <h3><?php esc_html_e('Plans &amp; pricing', 'byvano-for-woocommerce'); ?></h3>
                                <p><?php esc_html_e('Compare limits and features across Byvano plans.', 'byvano-for-woocommerce'); ?></p>
                            </a>
                            <a class="byvano-feature-card byvano-feature-link" href="<?php echo esc_url( Byvano_Settings::site_url() . '/privacy' ); ?>" target="_blank" rel="noopener noreferrer">
                                <span class="byvano-row-icon"><?php byvano_the_icon('shield', 16); ?></span>
                                <h3><?php esc_html_e('Privacy policy', 'byvano-for-woocommerce'); ?></h3>
                                <p><?php esc_html_e('What data Byvano stores and how it is handled.', 'byvano-for-woocommerce'); ?></p>
                            </a>
                            <a class="byvano-feature-card byvano-feature-link" href="<?php echo esc_url( Byvano_Settings::site_url() . '/terms' ); ?>" target="_blank" rel="noopener noreferrer">
                                <span class="byvano-row-icon"><?php byvano_the_icon('lock', 16); ?></span>
                                <h3><?php esc_html_e('Terms of service', 'byvano-for-woocommerce'); ?></h3>
                                <p><?php esc_html_e('The agreement that covers your Byvano account.', 'byvano-for-woocommerce'); ?></p>
                            </a>
                        </div>

                        <div class="byvano-card">
                            <h2 class="byvano-card-title"><?php esc_html_e('Shortcode reference', 'byvano-for-woocommerce'); ?></h2>
                            <p class="byvano-desc"><?php esc_html_e('Drop a widget anywhere in a post, page or block editor:', 'byvano-for-woocommerce'); ?></p>
                            <p><code>[byvano_video widget="WIDGET_ID"]</code></p>
                            <p class="byvano-desc"><?php esc_html_e('Optional attributes:', 'byvano-for-woocommerce'); ?></p>
                            <ul class="byvano-help-list">
                                <li><code>layout</code> — <?php esc_html_e('carousel, grid, stories, floating or inline. Defaults to carousel.', 'byvano-for-woocommerce'); ?></li>
                            </ul>
                            <p class="byvano-desc"><?php esc_html_e('Copy a ready-made shortcode from the Widgets tab.', 'byvano-for-woocommerce'); ?></p>
                        </div>

                        <div class="byvano-card">
                            <h2 class="byvano-card-title"><?php esc_html_e('Troubleshooting', 'byvano-for-woocommerce'); ?></h2>
                            <ul class="byvano-help-list">
                                <li><strong><?php esc_html_e('Videos are not showing on the storefront.', 'byvano-for-woocommerce'); ?></strong> <?php esc_html_e('Check that a widget is selected for that placement in the Widgets tab and that the widget has videos attached.', 'byvano-for-woocommerce'); ?></li>
                                <li><strong><?php esc_html_e('“Invalid API key”.', 'byvano-for-woocommerce'); ?></strong> <?php esc_html_e('Generate a fresh key in your Byvano dashboard, then paste it into Settings and press Save &amp; reconnect.', 'byvano-for-woocommerce'); ?></li>
                                <li><strong><?php esc_html_e('Import shows no videos.', 'byvano-for-woocommerce'); ?></strong> <?php esc_html_e('The social account may need reconnecting. Open the Connect tab and link it again.', 'byvano-for-woocommerce'); ?></li>
                                <li><strong><?php esc_html_e('Stale numbers.', 'byvano-for-woocommerce'); ?></strong> <?php esc_html_e('Press Clear cache in Settings, then reload the page.', 'byvano-for-woocommerce'); ?></li>
                            </ul>
                        </div>
                    </div>

                    <!-- Settings: demo -->
                    <div class="byvano-subpanel" id="settings-section-demo">
                        <h1 class="byvano-page-heading"><?php esc_html_e('Live demo store', 'byvano-for-woocommerce'); ?></h1>
                        <p class="byvano-page-desc"><?php esc_html_e('See how Byvano shoppable videos look and work on a WooCommerce storefront.', 'byvano-for-woocommerce'); ?></p>

                        <div class="byvano-card byvano-demo-hero">
                            <a href="<?php echo esc_url( Byvano_Settings::site_url() . '/demo-store/woocommerce/index.html' ); ?>" target="_blank" rel="noopener noreferrer" class="byvano-demo-link">
                                <div class="byvano-demo-preview">
                                    <div class="byvano-demo-play-overlay">
                                        <div class="byvano-demo-play-btn"><?php byvano_the_icon('video', 22); ?></div>
                                    </div>
                                    <img src="<?php echo esc_url(plugins_url('assets/byvano-demo-storefront.jpg', __FILE__)); ?>" alt="<?php esc_attr_e('Byvano video carousel on the Terrain Supply Co. demo store', 'byvano-for-woocommerce'); ?>" />
                                </div>
                            </a>
                            <div class="byvano-demo-info">
                                <h2><?php esc_html_e('Terrain Supply Co. — WooCommerce demo store', 'byvano-for-woocommerce'); ?></h2>
                                <p class="byvano-desc"><?php esc_html_e('A demo WooCommerce store with a Byvano video carousel on the shop page. Open a video, see the tagged product and follow the Shop button.', 'byvano-for-woocommerce'); ?></p>
                                <div class="byvano-demo-btns">
                                    <a href="<?php echo esc_url( Byvano_Settings::site_url() . '/demo-store/woocommerce/index.html' ); ?>" target="_blank" rel="noopener noreferrer" class="byvano-btn byvano-btn-primary"><?php esc_html_e('Launch demo store', 'byvano-for-woocommerce'); ?></a>
                                    <a href="<?php echo esc_url( Byvano_Settings::site_url() . '/demo/woocommerce' ); ?>" target="_blank" rel="noopener noreferrer" class="byvano-btn byvano-btn-outline"><?php esc_html_e('View demo landing page', 'byvano-for-woocommerce'); ?></a>
                                </div>
                            </div>
                        </div>

                        <div class="byvano-features-grid">
                            <div class="byvano-feature-card">
                                <span class="byvano-row-icon byvano-tone-vc"><?php byvano_the_icon('video', 16); ?></span>
                                <h3><?php esc_html_e('Video carousel', 'byvano-for-woocommerce'); ?></h3>
                                <p><?php esc_html_e('Scrollable carousel with Reels and Shorts embedded on the homepage.', 'byvano-for-woocommerce'); ?></p>
                            </div>
                            <div class="byvano-feature-card">
                                <span class="byvano-row-icon byvano-tone-vc"><?php byvano_the_icon('tag', 16); ?></span>
                                <h3><?php esc_html_e('Product tags', 'byvano-for-woocommerce'); ?></h3>
                                <p><?php esc_html_e('Tagged products with name, price and a link straight to the product.', 'byvano-for-woocommerce'); ?></p>
                            </div>
                            <div class="byvano-feature-card">
                                <span class="byvano-row-icon byvano-tone-vc"><?php byvano_the_icon('eye', 16); ?></span>
                                <h3><?php esc_html_e('Full-screen player', 'byvano-for-woocommerce'); ?></h3>
                                <p><?php esc_html_e('Full-screen player with previous / next navigation and the tagged products listed under the video.', 'byvano-for-woocommerce'); ?></p>
                            </div>
                            <div class="byvano-feature-card">
                                <span class="byvano-row-icon byvano-tone-vc"><?php byvano_the_icon('store', 16); ?></span>
                                <h3><?php esc_html_e('Shop from the video', 'byvano-for-woocommerce'); ?></h3>
                                <p><?php esc_html_e('Shoppers open a tagged product straight from the video overlay.', 'byvano-for-woocommerce'); ?></p>
                            </div>
                            <div class="byvano-feature-card">
                                <span class="byvano-row-icon byvano-tone-vc"><?php byvano_the_icon('plug', 16); ?></span>
                                <h3><?php esc_html_e('Multi-platform', 'byvano-for-woocommerce'); ?></h3>
                                <p><?php esc_html_e('Videos from Instagram, YouTube and TikTok in one unified widget.', 'byvano-for-woocommerce'); ?></p>
                            </div>
                            <div class="byvano-feature-card">
                                <span class="byvano-row-icon byvano-tone-vc"><?php byvano_the_icon('widget', 16); ?></span>
                                <h3><?php esc_html_e('Multiple layouts', 'byvano-for-woocommerce'); ?></h3>
                                <p><?php esc_html_e('Carousel, grid, stories circles, inline or a floating bubble.', 'byvano-for-woocommerce'); ?></p>
                            </div>
                        </div>
                    </div>

                    </div><!-- /.byvano-settings-body -->
                    </div><!-- /.byvano-settings-layout -->
                </div>

            </div><!-- /.byvano-main -->

            </div><!-- /.byvano-content -->
            </div><!-- /.byvano-shell -->

            <?php endif; ?>
        </div>
        <?php
    }

    // ───────────────────────────────────────────
    // AJAX: Validate API Key
    // ───────────────────────────────────────────

    public function ajax_validate_key() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $api_key    = isset($_POST['api_key']) ? sanitize_text_field(wp_unslash($_POST['api_key'])) : '';
        $use_stored = isset($_POST['use_stored']) && '1' === sanitize_text_field(wp_unslash($_POST['use_stored']));
        $stored     = Byvano_Settings::api_key();

        // The saved key is never sent to the browser, so an empty field on the
        // Settings tab means "check the key that is already saved".
        if ('' === $api_key && $use_stored && '' !== $stored) {
            $api_key = $stored;
        }

        if ('' === $api_key) {
            wp_send_json_error(['message' => __('Please enter an API key.', 'byvano-for-woocommerce')]);
        }

        // A key change invalidates anything cached for the previous account.
        $this->flush_cache();

        $response = $this->api_request('validate', 'GET', [], $api_key, false);

        if (is_wp_error($response)) {
            // Only drop the connection when Byvano rejected the key that is
            // actually saved; a typo in a new key or a network blip must not
            // disconnect a working site.
            if ('auth_error' === $response->get_error_code() && $api_key === $stored) {
                delete_option('byvano_connected');
            }
            Byvano_Logger::error('API key validation failed', ['reason' => $response->get_error_message()]);
            wp_send_json_error(['message' => $response->get_error_message()]);
        }

        $account = isset($response['account']) && is_array($response['account']) ? $response['account'] : [];

        Byvano_Settings::set_private_option('byvano_api_key', $api_key);
        update_option('byvano_connected', true);
        Byvano_Settings::set_private_option('byvano_account_name', sanitize_text_field((string) ($account['name'] ?? '')));
        Byvano_Settings::set_private_option('byvano_account_email', sanitize_email((string) ($account['email'] ?? '')));
        Byvano_Settings::set_private_option('byvano_account_plan', sanitize_text_field((string) ($account['plan'] ?? 'FREE')));
        Byvano_Settings::mark_synced();
        Byvano_Logger::info('API key validated');

        wp_send_json_success([
            'message' => __('Connected successfully.', 'byvano-for-woocommerce'),
            'account' => $account,
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: Account profile
    // ───────────────────────────────────────────

    public function ajax_fetch_account() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $response = $this->api_request('validate', 'GET');

        if (is_wp_error($response)) {
            wp_send_json_error(['message' => $response->get_error_message()]);
        }

        $account = isset($response['account']) && is_array($response['account']) ? $response['account'] : [];
        $key     = isset($response['key']) && is_array($response['key']) ? $response['key'] : [];

        if (!empty($account['plan'])) {
            Byvano_Settings::set_private_option('byvano_account_plan', sanitize_text_field((string) $account['plan']));
        }
        if (!empty($account['name'])) {
            Byvano_Settings::set_private_option('byvano_account_name', sanitize_text_field((string) $account['name']));
        }
        if (!empty($account['email'])) {
            Byvano_Settings::set_private_option('byvano_account_email', sanitize_email((string) $account['email']));
        }

        wp_send_json_success([
            'account'    => $account,
            'key'        => [
                'name'      => $key['name'] ?? '',
                'prefix'    => $key['prefix'] ?? '',
                'platform'  => $key['platform'] ?? '',
                'createdAt' => $key['createdAt'] ?? '',
                'masked'    => Byvano_Settings::masked_api_key(),
            ],
            'site'       => home_url(),
            'lastSync'   => Byvano_Diagnostics::last_sync_label(),
            'dashboard'  => Byvano_Settings::site_url() . '/dashboard',
            'profileUrl' => Byvano_Settings::site_url() . '/dashboard/settings?section=profile',
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: OAuth URL for a social platform
    //
    // Built server side so the API key never reaches the browser.
    // ───────────────────────────────────────────

    public function ajax_get_oauth_url() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $platform = isset($_POST['platform']) ? sanitize_key(wp_unslash($_POST['platform'])) : '';

        if (!in_array($platform, ['youtube', 'instagram', 'tiktok'], true)) {
            wp_send_json_error(['message' => __('Unsupported platform.', 'byvano-for-woocommerce')]);
        }

        $response = $this->api_request('connections', 'POST', [
            'platform'  => $platform,
            'returnUrl' => 'close',
        ]);

        if (is_wp_error($response)) {
            wp_send_json_error(['message' => $response->get_error_message()]);
        }

        $auth_url = isset($response['authUrl']) && is_string($response['authUrl']) ? esc_url_raw($response['authUrl'], ['https']) : '';

        if (empty($auth_url)) {
            wp_send_json_error(['message' => __('Byvano did not return a sign-in URL. Please try again.', 'byvano-for-woocommerce')]);
        }

        wp_send_json_success(['authUrl' => $auth_url]);
    }

    // ───────────────────────────────────────────
    // AJAX: Plugin settings
    // ───────────────────────────────────────────

    public function ajax_save_plugin_settings() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $environment = isset($_POST['environment']) ? sanitize_key(wp_unslash($_POST['environment'])) : 'production';
        $environment = 'custom' === $environment ? 'custom' : 'production';

        $submitted_base = isset($_POST['api_base']) ? trim(sanitize_text_field(wp_unslash($_POST['api_base']))) : '';
        $api_base       = '' !== $submitted_base ? untrailingslashit(esc_url_raw($submitted_base, ['https'])) : '';

        // The API key is sent to this address. Unless a developer opted in
        // with BYVANO_DEV_API_BASE in wp-config.php it must be an https://
        // address on byvano.com, so a mistyped or malicious value can never
        // receive the key.
        if ('custom' === $environment && '' !== $submitted_base
            && ('' === $api_base || !Byvano_Settings::is_allowed_api_base($api_base))) {
            wp_send_json_error([
                'message' => Byvano_Settings::dev_hosts_allowed()
                    ? __('That API URL does not look valid. Use a full https:// address.', 'byvano-for-woocommerce')
                    : __('That API URL is not allowed. Use an https:// address on byvano.com.', 'byvano-for-woocommerce'),
            ]);
        }

        $cache_ttl = isset($_POST['cache_ttl']) ? absint(wp_unslash($_POST['cache_ttl'])) : Byvano_Settings::DEFAULT_CACHE_TTL;
        $cache_ttl = min($cache_ttl, Byvano_Settings::MAX_CACHE_TTL);

        $debug_raw = isset($_POST['debug_mode']) ? sanitize_text_field(wp_unslash($_POST['debug_mode'])) : '';
        $debug     = in_array($debug_raw, ['1', 'true', 'yes', 'on'], true) ? 1 : 0;

        update_option('byvano_environment', $environment);
        update_option('byvano_api_base', 'custom' === $environment ? $api_base : '');
        update_option('byvano_cache_ttl', $cache_ttl);
        update_option('byvano_debug_mode', $debug);

        // Endpoint or cache policy changed — stale responses must go.
        $this->flush_cache();
        Byvano_Logger::info('Settings updated', ['environment' => $environment, 'cache_ttl' => $cache_ttl, 'debug' => $debug]);

        wp_send_json_success([
            'message' => __('Settings saved.', 'byvano-for-woocommerce'),
            'apiBase' => Byvano_Settings::api_base(),
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: Storefront privacy settings
    //
    // Visitor analytics is opt-in. Only the fields present in the request
    // are changed, so the "Enable" button on the Analytics tab can switch
    // analytics on by itself.
    // ───────────────────────────────────────────

    public function ajax_save_storefront_settings() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        if (isset($_POST['widget_analytics'])) {
            $analytics = sanitize_key(wp_unslash($_POST['widget_analytics']));
            update_option('byvano_widget_analytics', 'yes' === $analytics ? 'yes' : 'no');
        }

        Byvano_Logger::info('Storefront settings updated', [
            'analytics' => Byvano_Settings::analytics_enabled() ? 'yes' : 'no',
        ]);

        wp_send_json_success([
            'message'   => __('Settings saved.', 'byvano-for-woocommerce'),
            'analytics' => Byvano_Settings::analytics_enabled() ? 'yes' : 'no',
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: Disconnect this site from Byvano
    // ───────────────────────────────────────────

    public function ajax_disconnect_account() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $this->flush_cache();

        delete_option('byvano_api_key');
        delete_option('byvano_connected');
        delete_option('byvano_account_name');
        delete_option('byvano_account_email');
        delete_option('byvano_account_plan');
        delete_option('byvano_last_sync');

        Byvano_Logger::info('Site disconnected from Byvano account');

        wp_send_json_success(['message' => __('This site is no longer connected to Byvano.', 'byvano-for-woocommerce')]);
    }

    // ───────────────────────────────────────────
    // AJAX: Reset every plugin setting
    // ───────────────────────────────────────────

    public function ajax_reset_plugin() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $this->flush_cache();
        Byvano_Settings::delete_all_options();
        Byvano_Settings::install_defaults();
        update_option('byvano_plugin_version', BYVANO_VERSION);
        update_option('byvano_version', BYVANO_VERSION);

        wp_send_json_success(['message' => __('Byvano settings have been reset.', 'byvano-for-woocommerce')]);
    }

    // ───────────────────────────────────────────
    // AJAX: Clear cached API responses
    // ───────────────────────────────────────────

    public function ajax_clear_cache() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $removed = $this->flush_cache();

        wp_send_json_success([
            'message' => __('Cache cleared.', 'byvano-for-woocommerce'),
            'removed' => $removed,
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: Connectivity test
    // ───────────────────────────────────────────

    public function ajax_api_test() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        if (!Byvano_Settings::is_connected()) {
            wp_send_json_error(['message' => __('Add your API key first, then run the test.', 'byvano-for-woocommerce')]);
        }

        $start    = microtime(true);
        $response = $this->api_request('validate', 'GET', [], null, false);
        $elapsed  = (int) round((microtime(true) - $start) * 1000);

        if (is_wp_error($response)) {
            Byvano_Logger::error('API test failed', ['reason' => $response->get_error_message()]);
            wp_send_json_error([
                'message'    => $response->get_error_message(),
                'latencyMs'  => $elapsed,
                'endpoint'   => Byvano_Settings::api_base(),
            ]);
        }

        Byvano_Settings::mark_synced();
        $account = isset($response['account']) && is_array($response['account']) ? $response['account'] : [];

        wp_send_json_success([
            'message'   => __('Connection healthy.', 'byvano-for-woocommerce'),
            'latencyMs' => $elapsed,
            'endpoint'  => Byvano_Settings::api_base(),
            'account'   => $account,
            'lastSync'  => Byvano_Diagnostics::last_sync_label(),
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: System report
    // ───────────────────────────────────────────

    public function ajax_fetch_diagnostics() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        wp_send_json_success([
            'rows'     => Byvano_Diagnostics::environment(),
            'lastSync' => Byvano_Diagnostics::last_sync_label(),
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: Activity log
    // ───────────────────────────────────────────

    public function ajax_fetch_logs() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $entries = Byvano_Logger::get_entries(100);
        $rows    = [];

        foreach ($entries as $entry) {
            $rows[] = [
                'time'    => isset($entry['time']) ? wp_date('Y-m-d H:i:s', (int) $entry['time']) : '',
                'level'   => $entry['level'] ?? 'info',
                'message' => $entry['message'] ?? '',
                'context' => $entry['context'] ?? [],
            ];
        }

        wp_send_json_success(['entries' => $rows]);
    }

    public function ajax_clear_logs() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        Byvano_Logger::clear();

        wp_send_json_success(['message' => __('Log cleared.', 'byvano-for-woocommerce')]);
    }

    // ───────────────────────────────────────────
    // AJAX: Save Placement Settings
    // ───────────────────────────────────────────

    public function ajax_save_settings() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        foreach (['homepage', 'product', 'shop'] as $slot) {
            $widget_key = $slot . '_widget';
            $layout_key = $slot . '_layout';

            update_option(
                'byvano_' . $slot . '_widget',
                isset($_POST[$widget_key]) ? $this->clean_id(sanitize_text_field(wp_unslash($_POST[$widget_key]))) : ''
            );
            update_option(
                'byvano_' . $slot . '_layout',
                $this->sanitize_layout(isset($_POST[$layout_key]) ? sanitize_text_field(wp_unslash($_POST[$layout_key])) : 'carousel')
            );
        }

        wp_send_json_success(['message' => __('Placements saved.', 'byvano-for-woocommerce')]);
    }

    /**
     * Reduce a Byvano record ID to the characters IDs are made of, so it is
     * safe to place in a request path or a data attribute.
     *
     * @param string $id Raw ID.
     * @return string
     */
    private function clean_id($id) {
        return substr((string) preg_replace('/[^A-Za-z0-9_\-]/', '', (string) $id), 0, 64);
    }

    /**
     * Read a Byvano record ID from the current (nonce-verified) request.
     *
     * @param string $key POST field name.
     * @return string
     */
    private function posted_id($key) {
        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Only called from AJAX handlers after check_ajax_referer().
        return isset($_POST[$key]) ? $this->clean_id(sanitize_text_field(wp_unslash($_POST[$key]))) : '';
    }

    /**
     * Read a list of Byvano record IDs from the current (nonce-verified) request.
     *
     * @param string $key POST field name.
     * @return array
     */
    private function posted_ids($key) {
        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Only called from AJAX handlers after check_ajax_referer().
        if (!isset($_POST[$key]) || !is_array($_POST[$key])) {
            return [];
        }

        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- As above.
        $raw = array_map('sanitize_text_field', wp_unslash($_POST[$key]));
        $ids = [];

        foreach ($raw as $value) {
            $id = $this->clean_id($value);
            if ('' !== $id && !in_array($id, $ids, true)) {
                $ids[] = $id;
            }
        }

        return $ids;
    }

    /**
     * Send a WP_Error back to the browser, keeping the useful upstream flags.
     *
     * @param \WP_Error $error Error from api_request().
     */
    private function send_api_error($error) {
        $data    = $error->get_error_data();
        $payload = ['message' => $error->get_error_message()];

        if (is_array($data)) {
            if (!empty($data['status'])) {
                $payload['status'] = (int) $data['status'];
            }
            if (!empty($data['body']['upgradeRequired'])) {
                $payload['upgradeRequired'] = true;
            }
            if (isset($data['body']['pendingPosts'])) {
                $payload['pendingPosts'] = (int) $data['body']['pendingPosts'];
            }
        }

        wp_send_json_error($payload);
    }

    /**
     * Restrict a layout value to the ones the storefront script understands.
     *
     * @param string $layout Raw layout value.
     * @return string
     */
    private function sanitize_layout($layout) {
        $layout = strtolower(sanitize_text_field($layout));

        return in_array($layout, ['carousel', 'grid', 'stories', 'floating', 'inline'], true)
            ? $layout
            : 'carousel';
    }

    // ───────────────────────────────────────────
    // AJAX: Fetch Connections
    // ───────────────────────────────────────────

    public function ajax_fetch_connections() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }
        $response = $this->api_request('connections', 'GET');
        if (is_wp_error($response)) {
            wp_send_json_error(['message' => $response->get_error_message()]);
        }
        wp_send_json_success(['connections' => $response['connections'] ?? []]);
    }

    // ───────────────────────────────────────────
    // AJAX: Disconnect Platform
    // ───────────────────────────────────────────

    public function ajax_disconnect() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }
        $id = $this->posted_id('connection_id');
        if ('' === $id) {
            wp_send_json_error(['message' => __('Missing connection ID.', 'byvano-for-woocommerce')]);
        }

        $response = $this->api_request('connections?id=' . rawurlencode($id), 'DELETE');
        if (is_wp_error($response)) {
            wp_send_json_error(['message' => $response->get_error_message()]);
        }
        $this->flush_cache();
        wp_send_json_success(['message' => __('Account disconnected.', 'byvano-for-woocommerce')]);
    }

    // ───────────────────────────────────────────
    // AJAX: Fetch Videos
    // ───────────────────────────────────────────

    public function ajax_fetch_videos() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $videos = $this->collect_videos($error);

        if (null !== $error) {
            wp_send_json_error(['message' => $error]);
        }

        wp_send_json_success([
            'videos' => $videos,
            'total'  => count($videos),
        ]);
    }

    /**
     * Every video on the account.
     *
     * The API paginates at 20 by default, so walk the pages rather than
     * silently showing only the newest page.
     *
     * @param string|null $error Set to the failure message when page 1 fails.
     * @return array
     */
    private function collect_videos(&$error = null) {
        $error     = null;
        $per_page  = 100;
        $max_pages = 20;
        $videos    = [];

        for ($page = 1; $page <= $max_pages; $page++) {
            $response = $this->api_request('videos?page=' . $page . '&limit=' . $per_page, 'GET');

            if (is_wp_error($response)) {
                // Anything already collected is still worth showing.
                if (1 === $page) {
                    $error = $response->get_error_message();
                }
                break;
            }

            $batch  = isset($response['videos']) && is_array($response['videos']) ? $response['videos'] : [];
            $videos = array_merge($videos, $batch);

            $pagination = isset($response['pagination']) && is_array($response['pagination']) ? $response['pagination'] : [];
            $pages      = isset($pagination['pages']) ? (int) $pagination['pages'] : 1;

            if (count($batch) < $per_page || $page >= $pages) {
                break;
            }
        }

        return $videos;
    }

    // ───────────────────────────────────────────
    // AJAX: Import Videos
    // ───────────────────────────────────────────

    public function ajax_import_videos() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }
        $platform = isset($_POST['platform']) ? sanitize_key(wp_unslash($_POST['platform'])) : '';
        if (!in_array($platform, ['youtube', 'instagram', 'tiktok'], true)) {
            wp_send_json_error(['message' => __('Unsupported platform.', 'byvano-for-woocommerce')]);
        }

        $body = ['platform' => $platform];
        // Optional selection from the picker — import only these platform video IDs.
        if (isset($_POST['videoIds']) && is_array($_POST['videoIds'])) {
            $body['videoIds'] = array_values(array_filter(array_map('sanitize_text_field', wp_unslash($_POST['videoIds'])), 'strlen'));
        }

        $response = $this->api_request('videos/import', 'POST', $body);
        if (is_wp_error($response)) {
            $this->send_api_error($response);
        }
        $created = (int) ($response['created'] ?? 0);
        $updated = (int) ($response['updated'] ?? 0);
        $missing = $response['unavailable'] ?? 0;
        $skipped = is_array($missing) ? count($missing) : (int) $missing;

        $msg = sprintf(
            /* translators: %d: number of videos imported. */
            _n('Imported %d video.', 'Imported %d videos.', $created, 'byvano-for-woocommerce'),
            $created
        );

        if ($updated) {
            $msg .= ' ' . sprintf(
                /* translators: %d: number of videos that were already imported. */
                _n('%d was already imported and has been refreshed.', '%d were already imported and have been refreshed.', $updated, 'byvano-for-woocommerce'),
                $updated
            );
        }

        if ($skipped) {
            $msg .= ' ' . sprintf(
                /* translators: %d: number of videos the network did not make available. */
                _n('%d could not be imported because the network did not provide its video file.', '%d could not be imported because the network did not provide their video files.', $skipped, 'byvano-for-woocommerce'),
                $skipped
            );
        }

        $this->flush_cache();

        wp_send_json_success([
            'message' => $msg,
            'created' => $created,
            'skipped' => $skipped,
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: Fetch Available Videos (import picker)
    // ───────────────────────────────────────────

    public function ajax_fetch_available_videos() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }
        $platform = isset($_POST['platform']) ? sanitize_key(wp_unslash($_POST['platform'])) : '';
        if (!in_array($platform, ['youtube', 'instagram', 'tiktok'], true)) {
            wp_send_json_error(['message' => __('Unsupported platform.', 'byvano-for-woocommerce')]);
        }

        $response = $this->api_request('videos/available?platform=' . rawurlencode($platform), 'GET');
        if (is_wp_error($response)) {
            wp_send_json_error(['message' => $response->get_error_message()]);
        }
        wp_send_json_success([
            'videos' => $response['videos'] ?? [],
            'limit'  => $response['limit'] ?? null,
            'plan'   => $response['plan'] ?? '',
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: Upload Video
    // ───────────────────────────────────────────

    public function ajax_upload_video() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        if (!isset($_FILES['video']) || !is_array($_FILES['video'])) {
            wp_send_json_error(['message' => __('No file provided.', 'byvano-for-woocommerce')]);
        }

        // Only the elements that are needed, each validated on its own.
        if (!isset($_FILES['video']['error'], $_FILES['video']['name'], $_FILES['video']['tmp_name'], $_FILES['video']['size'])
            || is_array($_FILES['video']['error']) || is_array($_FILES['video']['name']) || is_array($_FILES['video']['tmp_name'])) {
            wp_send_json_error(['message' => __('No file provided.', 'byvano-for-woocommerce')]);
        }

        $upload_error = (int) $_FILES['video']['error'];
        $upload_size  = (int) $_FILES['video']['size'];
        // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized, WordPress.Security.ValidatedSanitizedInput.MissingUnslash -- A server-generated temporary path; wp_handle_upload() verifies it with is_uploaded_file().
        $upload_tmp   = (string) $_FILES['video']['tmp_name'];

        if (UPLOAD_ERR_OK !== $upload_error) {
            wp_send_json_error(['message' => $this->upload_error_message($upload_error)]);
        }

        $max_bytes = $this->max_upload_bytes();

        // Reject oversized files before WordPress moves anything to disk.
        if ($upload_size > $max_bytes) {
            wp_send_json_error(['message' => $this->too_large_message($max_bytes)]);
        }

        $safe_name = sanitize_file_name(wp_unslash((string) $_FILES['video']['name']));

        if ('' === $safe_name) {
            $safe_name = 'video.mp4';
        }

        require_once ABSPATH . 'wp-admin/includes/file.php';

        $allowed_mimes = ['mp4' => 'video/mp4', 'webm' => 'video/webm'];

        // wp_handle_upload validates the real MIME type against $allowed_mimes,
        // confirms the file arrived via POST, and moves it into wp-content.
        $upload_file = [
                'name'     => $safe_name,
                'type'     => isset($_FILES['video']['type']) && is_string($_FILES['video']['type']) ? sanitize_mime_type(wp_unslash($_FILES['video']['type'])) : '',
                'tmp_name' => $upload_tmp,
                'error'    => $upload_error,
                'size'     => $upload_size,
        ];
        $uploaded = wp_handle_upload($upload_file, ['test_form' => false, 'mimes' => $allowed_mimes]);

        if (!is_array($uploaded) || isset($uploaded['error']) || empty($uploaded['file'])) {
            $reason = is_array($uploaded) && isset($uploaded['error'])
                ? $uploaded['error']
                : __('Upload failed.', 'byvano-for-woocommerce');
            wp_send_json_error(['message' => $reason]);
        }

        $stored_path = $uploaded['file'];
        $mime        = isset($uploaded['type']) ? (string) $uploaded['type'] : '';

        if (!in_array($mime, ['video/mp4', 'video/webm'], true)) {
            wp_delete_file($stored_path);
            wp_send_json_error(['message' => __('Invalid file type. Only MP4 and WebM are allowed.', 'byvano-for-woocommerce')]);
        }

        $stored_size = file_exists($stored_path) ? (int) filesize($stored_path) : 0;

        if ($stored_size <= 0) {
            wp_delete_file($stored_path);
            wp_send_json_error(['message' => __('The uploaded file was empty.', 'byvano-for-woocommerce')]);
        }

        if ($stored_size > $max_bytes) {
            wp_delete_file($stored_path);
            wp_send_json_error(['message' => $this->too_large_message($max_bytes)]);
        }

        $safe_name = sanitize_file_name(wp_basename($stored_path));
        $title     = (string) preg_replace('/\.[^.]+$/', '', $safe_name);

        // Streamed from disk by Byvano_API::post_file(); the file is never
        // loaded into PHP memory when cURL is available.
        $result = Byvano_API::post_file(
            Byvano_Settings::api_base() . '/upload',
            $stored_path,
            'video',
            $safe_name,
            $mime,
            ['title' => $title],
            ['X-Api-Key' => Byvano_Settings::api_key()]
        );

        // The temporary copy in wp-content is no longer needed either way.
        wp_delete_file($stored_path);

        if (is_wp_error($result)) {
            Byvano_Logger::error('Video upload failed', ['reason' => $result->get_error_message()]);
            wp_send_json_error([
                'message' => sprintf(
                    /* translators: %s: error message returned by the HTTP request. */
                    __('Upload failed: %s', 'byvano-for-woocommerce'),
                    $result->get_error_message()
                ),
            ]);
        }

        $code = (int) $result['code'];
        $data = is_array($result['data']) ? $result['data'] : [];

        if ($code >= 400 || $code < 200) {
            $reason = !empty($data['error']) && is_string($data['error'])
                ? sanitize_text_field($data['error'])
                : __('Upload failed.', 'byvano-for-woocommerce');
            Byvano_Logger::error('Byvano rejected the upload', ['status' => $code, 'reason' => $reason]);
            wp_send_json_error(['message' => $reason, 'upgradeRequired' => !empty($data['upgradeRequired'])]);
        }

        // The upload endpoint stores the file AND creates the video record,
        // returning { video, upload: { videoUrl } }. Nothing else to create.
        $video = isset($data['video']) && is_array($data['video']) ? $data['video'] : null;

        if (null === $video || empty($video['id'])) {
            Byvano_Logger::error('Upload response had no video record', ['status' => $code]);
            wp_send_json_error(['message' => __('The video uploaded but Byvano did not confirm the new record. Reload the Videos tab to check before trying again.', 'byvano-for-woocommerce')]);
        }

        $this->flush_cache();
        Byvano_Logger::info('Video uploaded', ['title' => $title]);

        wp_send_json_success([
            'message' => __('Video uploaded successfully.', 'byvano-for-woocommerce'),
            'video'   => $video,
        ]);
    }

    /**
     * Human-readable message for a PHP upload error code.
     *
     * @param int $code One of the UPLOAD_ERR_* constants.
     * @return string
     */
    private function upload_error_message($code) {
        switch ((int) $code) {
            case UPLOAD_ERR_INI_SIZE:
            case UPLOAD_ERR_FORM_SIZE:
                return $this->too_large_message($this->max_upload_bytes());
            case UPLOAD_ERR_PARTIAL:
                return __('The file was only partially uploaded. Please try again.', 'byvano-for-woocommerce');
            case UPLOAD_ERR_NO_FILE:
                return __('No file provided.', 'byvano-for-woocommerce');
            default:
                return __('The server could not store the uploaded file. Please try again.', 'byvano-for-woocommerce');
        }
    }

    /**
     * "File too large" message with the real limit.
     *
     * @param int $max_bytes Limit in bytes.
     * @return string
     */
    private function too_large_message($max_bytes) {
        return sprintf(
            /* translators: %s: maximum upload size, e.g. "64 MB". */
            __('File too large. This site accepts videos up to %s.', 'byvano-for-woocommerce'),
            size_format($max_bytes)
        );
    }

    /**
     * Largest video this site can forward to Byvano.
     *
     * Bounded by Byvano's 100 MB limit and the PHP upload limits. Memory only
     * matters when cURL streaming is unavailable; see Byvano_API.
     *
     * @return int Bytes.
     */
    private function max_upload_bytes() {
        return Byvano_API::max_upload_bytes(100 * MB_IN_BYTES);
    }

    // ───────────────────────────────────────────
    // AJAX: Add a video by URL (MP4 / WebM / MOV file or HLS .m3u8 playlist)
    // ───────────────────────────────────────────

    /**
     * The widget playback mode posted by the editor: 'popup', 'inline', or ''
     * when the request does not carry one.
     *
     * @return string
     */
    private function posted_playback() {
        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Only called from AJAX handlers after check_ajax_referer().
        $value = isset($_POST['playback']) ? sanitize_key(wp_unslash($_POST['playback'])) : '';
        return in_array($value, ['popup', 'inline'], true) ? $value : '';
    }

    /**
     * A posted https URL, or '' when the field is empty or not a plain https link.
     *
     * @param string $key POST field name.
     * @return string
     */
    private function posted_https_url($key) {
        // phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Only called from AJAX handlers after check_ajax_referer(); sanitized by esc_url_raw() below.
        $raw = isset($_POST[$key]) ? trim(wp_unslash($_POST[$key])) : '';
        if ('' === $raw || strlen($raw) > 2048) {
            return '';
        }
        $url = esc_url_raw($raw, ['https']);
        return ('' !== $url && 0 === stripos($url, 'https://')) ? $url : '';
    }

    public function ajax_add_video_url() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $video_url = $this->posted_https_url('video_url');
        $thumb_url = $this->posted_https_url('thumbnail_url');
        $title     = isset($_POST['title']) ? trim(sanitize_text_field(wp_unslash($_POST['title']))) : '';

        if ('' === $video_url) {
            wp_send_json_error(['message' => __('Paste a full https:// link to an .mp4 or .m3u8 file.', 'byvano-for-woocommerce')]);
        }

        // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Verified above.
        if (!empty($_POST['thumbnail_url']) && '' === $thumb_url) {
            wp_send_json_error(['message' => __('The thumbnail URL must start with https://.', 'byvano-for-woocommerce')]);
        }

        if ('' === $title) {
            $title = __('Untitled video', 'byvano-for-woocommerce');
        }

        $body = [
            'title'    => function_exists('mb_substr') ? mb_substr($title, 0, 200) : substr($title, 0, 200),
            'videoUrl' => $video_url,
            'platform' => 'UPLOAD',
        ];
        if ('' !== $thumb_url) {
            $body['thumbnailUrl'] = $thumb_url;
        }

        // The Byvano API checks the link (file type, https) and the plan limit.
        $response = $this->api_request('videos', 'POST', $body);

        if (is_wp_error($response)) {
            $this->send_api_error($response);
        }

        $this->flush_cache();

        wp_send_json_success([
            'message' => __('Video added.', 'byvano-for-woocommerce'),
            'video'   => isset($response['video']) && is_array($response['video']) ? $response['video'] : [],
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: Rename / delete a video
    // ───────────────────────────────────────────

    public function ajax_rename_video() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $video_id = $this->posted_id('video_id');
        $title    = isset($_POST['title']) ? trim(sanitize_text_field(wp_unslash($_POST['title']))) : '';

        if ('' === $video_id) {
            wp_send_json_error(['message' => __('Missing video ID.', 'byvano-for-woocommerce')]);
        }

        if ('' === $title) {
            wp_send_json_error(['message' => __('Please enter a title.', 'byvano-for-woocommerce')]);
        }

        $response = $this->api_request('videos/' . rawurlencode($video_id), 'PUT', ['title' => $title]);

        if (is_wp_error($response)) {
            $this->send_api_error($response);
        }

        $this->flush_cache();

        wp_send_json_success([
            'message' => __('Video renamed.', 'byvano-for-woocommerce'),
            'video'   => isset($response['video']) && is_array($response['video']) ? $response['video'] : ['id' => $video_id, 'title' => $title],
        ]);
    }

    public function ajax_delete_video() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $video_id = $this->posted_id('video_id');

        if ('' === $video_id) {
            wp_send_json_error(['message' => __('Missing video ID.', 'byvano-for-woocommerce')]);
        }

        // Byvano answers 409 when a scheduled post that has not been published
        // yet still uses this video; that message is passed through as is.
        $response = $this->api_request('videos/' . rawurlencode($video_id), 'DELETE');

        if (is_wp_error($response)) {
            $this->send_api_error($response);
        }

        $this->flush_cache();
        Byvano_Logger::info('Video deleted');

        wp_send_json_success(['message' => __('Video deleted.', 'byvano-for-woocommerce')]);
    }

    // ───────────────────────────────────────────
    // AJAX: Fetch Tags
    // ───────────────────────────────────────────

    public function ajax_fetch_tags() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }
        $video_id = $this->posted_id('video_id');
        if ('' === $video_id) {
            wp_send_json_error(['message' => __('Missing video ID.', 'byvano-for-woocommerce')]);
        }

        $response = $this->api_request('videos/tags?videoId=' . rawurlencode($video_id), 'GET');
        if (is_wp_error($response)) {
            wp_send_json_error(['message' => $response->get_error_message()]);
        }
        wp_send_json_success(['tags' => $response['tags'] ?? []]);
    }

    // ───────────────────────────────────────────
    // AJAX: Add Tag
    // ───────────────────────────────────────────

    public function ajax_add_tag() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $video_id      = $this->posted_id('video_id');
        $product_id    = isset($_POST['product_id']) ? absint(wp_unslash($_POST['product_id'])) : 0;
        $product_title = isset($_POST['product_title']) ? sanitize_text_field(wp_unslash($_POST['product_title'])) : '';
        $product_price = isset($_POST['product_price']) ? sanitize_text_field(wp_unslash($_POST['product_price'])) : '';
        $product_image = isset($_POST['product_image']) ? esc_url_raw(wp_unslash($_POST['product_image']), ['http', 'https']) : '';
        $product_url   = isset($_POST['product_url']) ? esc_url_raw(wp_unslash($_POST['product_url']), ['http', 'https']) : '';

        if ('' === $video_id || 0 === $product_id) {
            wp_send_json_error(['message' => __('Missing video or product ID.', 'byvano-for-woocommerce')]);
        }

        $product_id = (string) $product_id;

        $response = $this->api_request('videos/tags', 'POST', [
            'videoId' => $video_id,
            'productId' => $product_id,
            'productTitle' => $product_title,
            'productPrice' => $product_price,
            'productImage' => $product_image,
            'productUrl' => $product_url,
        ]);

        if (is_wp_error($response)) {
            wp_send_json_error(['message' => $response->get_error_message()]);
        }
        $this->flush_cache();
        wp_send_json_success(['tag' => $response['tag'] ?? $response]);
    }

    // ───────────────────────────────────────────
    // AJAX: Remove Tag
    // ───────────────────────────────────────────

    public function ajax_remove_tag() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }
        $tag_id = $this->posted_id('tag_id');
        if ('' === $tag_id) {
            wp_send_json_error(['message' => __('Missing tag ID.', 'byvano-for-woocommerce')]);
        }

        $response = $this->api_request('videos/tags?tagId=' . rawurlencode($tag_id), 'DELETE');
        if (is_wp_error($response)) {
            wp_send_json_error(['message' => $response->get_error_message()]);
        }
        $this->flush_cache();
        wp_send_json_success(['message' => __('Tag removed.', 'byvano-for-woocommerce')]);
    }

    // ───────────────────────────────────────────
    // AJAX: Fetch Widgets
    // ───────────────────────────────────────────

    public function ajax_fetch_widgets() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $response = $this->api_request('widgets', 'GET');
        if (is_wp_error($response)) {
            wp_send_json_error(['message' => $response->get_error_message()]);
        }

        wp_send_json_success([
            'widgets'    => isset($response['widgets']) && is_array($response['widgets']) ? $response['widgets'] : [],
            'placements' => [
                'homepage' => (string) get_option('byvano_homepage_widget', ''),
                'product'  => (string) get_option('byvano_product_widget', ''),
                'shop'     => (string) get_option('byvano_shop_widget', ''),
            ],
        ]);
    }

    /**
     * Widget types and placements the Byvano API accepts.
     *
     * @return array { types: string[], placements: string[] }
     */
    private function widget_enums() {
        return [
            'types'      => ['CAROUSEL', 'GRID', 'STORIES', 'FLOATING', 'INLINE'],
            'placements' => ['HOMEPAGE', 'PRODUCT_PAGE', 'COLLECTION_PAGE', 'CUSTOM'],
        ];
    }

    /**
     * Local storefront slot that renders a given widget placement.
     *
     * HOMEPAGE        → front page / blog home
     * PRODUCT_PAGE    → single product pages
     * COLLECTION_PAGE → shop, product category and product tag archives
     * CUSTOM          → no slot: shown only where the shortcode is used
     *
     * @param string $placement API placement value.
     * @return string Option name, or '' when the placement has no slot.
     */
    private function placement_option($placement) {
        $map = [
            'HOMEPAGE'        => 'byvano_homepage_widget',
            'PRODUCT_PAGE'    => 'byvano_product_widget',
            'COLLECTION_PAGE' => 'byvano_shop_widget',
        ];

        return isset($map[$placement]) ? $map[$placement] : '';
    }

    // ───────────────────────────────────────────
    // AJAX: Create Widget
    // ───────────────────────────────────────────

    public function ajax_create_widget() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $enums     = $this->widget_enums();
        $name      = isset($_POST['name']) ? trim(sanitize_text_field(wp_unslash($_POST['name']))) : '';
        $type      = isset($_POST['type']) ? strtoupper(sanitize_text_field(wp_unslash($_POST['type']))) : 'CAROUSEL';
        $placement = isset($_POST['placement']) ? strtoupper(sanitize_text_field(wp_unslash($_POST['placement']))) : 'HOMEPAGE';
        $video_ids = $this->posted_ids('videoIds');
        $playback  = $this->posted_playback();

        if ('' === $name) {
            wp_send_json_error(['message' => __('Widget name is required.', 'byvano-for-woocommerce')]);
        }

        if (!in_array($type, $enums['types'], true)) {
            $type = 'CAROUSEL';
        }

        // All four placements are valid; an unknown value is an error rather
        // than being silently turned into "Homepage".
        if (!in_array($placement, $enums['placements'], true)) {
            wp_send_json_error(['message' => __('Unknown widget placement.', 'byvano-for-woocommerce')]);
        }

        $response = $this->api_request('widgets', 'POST', [
            'name'      => $name,
            'type'      => $type,
            'placement' => $placement,
            'videoIds'  => $video_ids,
            'playback'  => '' === $playback ? 'popup' : $playback,
        ]);

        if (is_wp_error($response)) {
            $this->send_api_error($response);
        }

        $widget = isset($response['widget']) && is_array($response['widget']) ? $response['widget'] : $response;

        // Put the new widget in the matching storefront slot when that slot
        // is still empty, so "Shop / category" really shows on shop archives.
        // A slot the merchant already filled is never overwritten, and CUSTOM
        // widgets have no slot (shortcode only).
        $placed = '';
        $option = $this->placement_option($placement);
        $new_id = isset($widget['id']) ? $this->clean_id($widget['id']) : '';

        if ('' !== $option && '' !== $new_id && '' === (string) get_option($option, '')) {
            update_option($option, $new_id);
            // The slot's layout setting wins over the widget type on the
            // storefront, so a slot filled for the first time takes the type.
            update_option(str_replace('_widget', '_layout', $option), $this->sanitize_layout($type));
            $placed = str_replace(['byvano_', '_widget'], '', $option);
        }

        $this->flush_cache();
        wp_send_json_success([
            'widget'  => $widget,
            'placed'  => $placed,
            'message' => __('Widget created.', 'byvano-for-woocommerce'),
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: Fetch one widget with its full, ordered video list
    // ───────────────────────────────────────────

    public function ajax_fetch_widget() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $id = $this->posted_id('widget_id');
        if ('' === $id) {
            wp_send_json_error(['message' => __('Missing widget ID.', 'byvano-for-woocommerce')]);
        }

        // Never cached: the editor must start from the current state.
        $response = $this->api_request('widgets/' . rawurlencode($id), 'GET', [], null, false);
        if (is_wp_error($response)) {
            $this->send_api_error($response);
        }

        wp_send_json_success(['widget' => isset($response['widget']) && is_array($response['widget']) ? $response['widget'] : []]);
    }

    // ───────────────────────────────────────────
    // AJAX: Update Widget (name, type, placement, ordered videos, active)
    // ───────────────────────────────────────────

    public function ajax_update_widget() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $enums = $this->widget_enums();
        $id    = $this->posted_id('widget_id');

        if ('' === $id) {
            wp_send_json_error(['message' => __('Missing widget ID.', 'byvano-for-woocommerce')]);
        }

        $name      = isset($_POST['name']) ? trim(sanitize_text_field(wp_unslash($_POST['name']))) : '';
        $type      = isset($_POST['type']) ? strtoupper(sanitize_text_field(wp_unslash($_POST['type']))) : '';
        $placement = isset($_POST['placement']) ? strtoupper(sanitize_text_field(wp_unslash($_POST['placement']))) : '';
        $active    = isset($_POST['is_active']) ? sanitize_key(wp_unslash($_POST['is_active'])) : '';

        if ('' === $name) {
            wp_send_json_error(['message' => __('Widget name is required.', 'byvano-for-woocommerce')]);
        }

        if (!in_array($type, $enums['types'], true)) {
            wp_send_json_error(['message' => __('Unknown widget type.', 'byvano-for-woocommerce')]);
        }

        if (!in_array($placement, $enums['placements'], true)) {
            wp_send_json_error(['message' => __('Unknown widget placement.', 'byvano-for-woocommerce')]);
        }

        $body = [
            'name'      => $name,
            'type'      => $type,
            'placement' => $placement,
            'isActive'  => in_array($active, ['1', 'true', 'yes'], true),
            // The order of this list is the playback order.
            'videoIds'  => $this->posted_ids('videoIds'),
        ];

        // Sent only when the editor posts it, so the on/off switch in the
        // widget list never resets the playback setting.
        $playback = $this->posted_playback();
        if ('' !== $playback) {
            $body['playback'] = $playback;
        }

        $response = $this->api_request('widgets/' . rawurlencode($id), 'PUT', $body);

        if (is_wp_error($response)) {
            $this->send_api_error($response);
        }

        $this->flush_cache();

        wp_send_json_success([
            'widget'  => isset($response['widget']) && is_array($response['widget']) ? $response['widget'] : [],
            'message' => __('Widget updated.', 'byvano-for-woocommerce'),
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: Delete Widget
    // ───────────────────────────────────────────

    public function ajax_delete_widget() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $id = $this->posted_id('widget_id');
        if ('' === $id) {
            wp_send_json_error(['message' => __('Missing widget ID.', 'byvano-for-woocommerce')]);
        }

        $response = $this->api_request('widgets?id=' . rawurlencode($id), 'DELETE');
        if (is_wp_error($response)) {
            wp_send_json_error(['message' => $response->get_error_message()]);
        }

        // Drop the widget from any placement that pointed at it, so the
        // storefront does not keep requesting a widget that no longer exists.
        foreach (['byvano_homepage_widget', 'byvano_product_widget', 'byvano_shop_widget'] as $option) {
            if (get_option($option, '') === $id) {
                update_option($option, '');
            }
        }

        $this->flush_cache();
        wp_send_json_success(['message' => __('Widget deleted.', 'byvano-for-woocommerce')]);
    }

    // ───────────────────────────────────────────
    // AJAX: Fetch Analytics
    // ───────────────────────────────────────────

    public function ajax_fetch_analytics() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $days = isset($_POST['days']) ? absint(wp_unslash($_POST['days'])) : 30;
        if (!in_array($days, [7, 30, 90], true)) {
            $days = 30;
        }

        $response = $this->api_request('analytics?days=' . $days, 'GET');
        if (is_wp_error($response)) {
            wp_send_json_error(['message' => $response->get_error_message()]);
        }

        $summary = isset($response['summary']) && is_array($response['summary']) ? $response['summary'] : [];

        $views  = (int) ($summary['totalViews'] ?? 0);
        $plays  = (int) ($summary['totalPlays'] ?? 0);
        $done   = (int) ($summary['totalCompletes'] ?? 0);
        $clicks = (int) ($summary['tagClicks'] ?? 0);

        // Daily series: [{ date: 'YYYY-MM-DD', views, plays, clicks }].
        $series = [];
        if (isset($response['timeseries']) && is_array($response['timeseries'])) {
            foreach ($response['timeseries'] as $row) {
                if (!is_array($row)) {
                    continue;
                }
                $series[] = [
                    'date'   => sanitize_text_field((string) ($row['date'] ?? '')),
                    'views'  => (int) ($row['views'] ?? 0),
                    'plays'  => (int) ($row['plays'] ?? 0),
                    'clicks' => (int) ($row['clicks'] ?? 0),
                ];
            }
        }

        $top = [];
        if (isset($response['topVideos']) && is_array($response['topVideos'])) {
            foreach ($response['topVideos'] as $row) {
                if (!is_array($row)) {
                    continue;
                }
                $top[] = [
                    'id'              => sanitize_text_field((string) ($row['id'] ?? '')),
                    'title'           => sanitize_text_field((string) ($row['title'] ?? '')),
                    'platform'        => sanitize_text_field((string) ($row['platform'] ?? '')),
                    'thumbnailUrl'    => isset($row['thumbnailUrl']) ? (string) $row['thumbnailUrl'] : '',
                    'platformVideoId' => sanitize_text_field((string) ($row['platformVideoId'] ?? '')),
                    'views'           => (int) ($row['views'] ?? 0),
                    'plays'           => (int) ($row['plays'] ?? 0),
                    'clicks'          => (int) ($row['clicks'] ?? 0),
                ];
            }
        }

        $previous = isset($response['previous']) && is_array($response['previous']) ? $response['previous'] : null;

        // Normalise the API field names into the shape the admin UI renders,
        // and derive the click-through rate here rather than in the browser.
        // Add-to-cart and purchase counts are not included: the storefront
        // widget links to the product page and never reports those events.
        wp_send_json_success([
            'period'  => $response['period'] ?? ['days' => $days],
            'summary' => [
                'totalViews'     => $views,
                'totalPlays'     => $plays,
                'totalCompletes' => $done,
                'totalClicks'    => $clicks,
                'ctr'            => $views > 0 ? round(($clicks / $views) * 100, 1) : 0,
                'playRate'       => $views > 0 ? round(($plays / $views) * 100, 1) : 0,
            ],
            'timeseries' => $series,
            'topVideos'  => $top,
            'previous'   => null === $previous ? null : [
                'views'  => (int) ($previous['views'] ?? 0),
                'plays'  => (int) ($previous['plays'] ?? 0),
                'clicks' => (int) ($previous['clicks'] ?? 0),
            ],
            'collecting' => Byvano_Settings::analytics_enabled(),
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: Fetch Billing / Plan Status
    // ───────────────────────────────────────────

    public function ajax_fetch_billing() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }
        $response = $this->api_request('billing', 'GET');
        if (is_wp_error($response)) {
            wp_send_json_error(['message' => $response->get_error_message()]);
        }
        // Keep the stored plan/header badge in sync with the live plan.
        if (!empty($response['plan'])) {
            Byvano_Settings::set_private_option('byvano_account_plan', sanitize_text_field((string) $response['plan']));
        }
        wp_send_json_success($response);
    }

    // ───────────────────────────────────────────
    // AJAX: Search WooCommerce Products
    // ───────────────────────────────────────────

    public function ajax_search_products() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        if (!Byvano_Diagnostics::woocommerce_active()) {
            wp_send_json_error(['message' => __('WooCommerce is not active, so there are no products to search.', 'byvano-for-woocommerce')]);
        }

        $query       = isset($_POST['query']) ? sanitize_text_field(wp_unslash($_POST['query'])) : '';
        $search_type = isset($_POST['search_type']) ? sanitize_key(wp_unslash($_POST['search_type'])) : 'title';
        $page        = max(1, isset($_POST['page']) ? absint(wp_unslash($_POST['page'])) : 1);

        $found = $this->query_products($query, $search_type, $page, 24);

        wp_send_json_success([
            'products' => $found['products'],
            'page'     => $page,
            'total'    => $found['total'],
            'hasMore'  => $page < $found['pages'],
        ]);
    }

    /**
     * One page of published WooCommerce products.
     *
     * @param string $query       Search text; empty lists the catalogue.
     * @param string $search_type 'title' or 'sku'.
     * @param int    $page        1-based page number.
     * @param int    $per_page    Page size.
     * @return array { products: array[], total: int, pages: int }
     */
    private function query_products($query, $search_type, $page, $per_page) {
        // An empty query lists the catalogue, so the panel is useful the moment
        // it opens instead of demanding a search first.
        $args = [
            'status'   => 'publish',
            'limit'    => $per_page,
            'page'     => $page,
            'paginate' => true,
            'orderby'  => 'title',
            'order'    => 'ASC',
        ];

        if ('' !== $query) {
            if ('sku' === $search_type) {
                $args['sku'] = $query;
            } elseif (0 === strpos($query, 'sku:')) {
                // Legacy prefix form, kept so old habits keep working.
                $args['sku'] = trim(substr($query, 4));
            } else {
                $args['s'] = $query;
            }
        }

        $result   = wc_get_products($args);
        $products = is_object($result) && isset($result->products) ? $result->products : (array) $result;
        $total    = is_object($result) && isset($result->total) ? (int) $result->total : count($products);
        $max_page = is_object($result) && isset($result->max_num_pages) ? (int) $result->max_num_pages : 1;
        $results  = [];

        foreach ($products as $product) {
            if (!is_object($product) || !is_callable([$product, 'get_id'])) {
                continue;
            }

            $image_id  = $product->get_image_id();
            $image_url = $image_id ? wp_get_attachment_image_url($image_id, 'thumbnail') : '';
            $price     = $product->get_price();

            // Format in the store's own currency rather than assuming dollars,
            // and strip the markup wc_price() wraps around the amount because
            // this string is stored on the tag and rendered on the storefront.
            $price_text = '';
            if ('' !== $price && null !== $price) {
                $price_text = trim(html_entity_decode(wp_strip_all_tags(wc_price($price)), ENT_QUOTES, 'UTF-8'));
            }

            $results[] = [
                'id'       => $product->get_id(),
                'title'    => $product->get_name(),
                'price'    => $price_text,
                'priceRaw' => $price_text,
                'image'    => $image_url ? $image_url : '',
                'url'      => get_permalink($product->get_id()),
                'sku'      => $product->get_sku(),
            ];
        }

        return [
            'products' => $results,
            'total'    => $total,
            'pages'    => max(1, $max_page),
        ];
    }

    // ───────────────────────────────────────────
    // AJAX: Products tab — catalogue page with tagged-video counts
    // ───────────────────────────────────────────

    public function ajax_fetch_catalog() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        if (!Byvano_Diagnostics::woocommerce_active()) {
            wp_send_json_error(['message' => __('WooCommerce is not active, so there are no products to list.', 'byvano-for-woocommerce')]);
        }

        $query       = isset($_POST['query']) ? sanitize_text_field(wp_unslash($_POST['query'])) : '';
        $search_type = isset($_POST['search_type']) ? sanitize_key(wp_unslash($_POST['search_type'])) : 'title';
        $page        = max(1, isset($_POST['page']) ? absint(wp_unslash($_POST['page'])) : 1);

        $found = $this->query_products($query, $search_type, $page, 20);
        $ids   = [];

        foreach ($found['products'] as $product) {
            $ids[] = (string) $product['id'];
        }

        // Tags are stored on Byvano keyed by the WooCommerce product ID. Only
        // the IDs on this page are sent; no other product data leaves the site.
        $counts_ok = true;
        $counts    = [];

        if ($ids) {
            $response = $this->api_request('products/tag-counts', 'POST', ['productIds' => $ids]);

            if (is_wp_error($response)) {
                $counts_ok = false;
            } elseif (isset($response['counts']) && is_array($response['counts'])) {
                $counts = $response['counts'];
            }
        }

        foreach ($found['products'] as $index => $product) {
            $entry  = isset($counts[(string) $product['id']]) && is_array($counts[(string) $product['id']]) ? $counts[(string) $product['id']] : [];
            $titles = [];

            if (isset($entry['videoList']) && is_array($entry['videoList'])) {
                foreach (array_slice($entry['videoList'], 0, 5) as $video) {
                    if (is_array($video) && isset($video['title'])) {
                        $titles[] = sanitize_text_field((string) $video['title']);
                    }
                }
            }

            $found['products'][$index]['videoCount']   = $counts_ok ? (int) ($entry['videos'] ?? 0) : null;
            $found['products'][$index]['videoTitles']  = $titles;
            $found['products'][$index]['firstVideoId'] = isset($entry['firstVideoId']) ? $this->clean_id((string) $entry['firstVideoId']) : '';
        }

        wp_send_json_success([
            'products' => $found['products'],
            'page'     => $page,
            'pages'    => $found['pages'],
            'total'    => $found['total'],
            'countsOk' => $counts_ok,
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: Overview counters
    //
    // One call for the whole Overview tab, so the screen does not fire three
    // separate requests every time it opens.
    // ───────────────────────────────────────────

    public function ajax_fetch_overview() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $connections = $this->api_request('connections', 'GET');
        $widgets     = $this->api_request('widgets', 'GET');
        $billing     = $this->api_request('billing', 'GET');

        if (is_wp_error($connections)) {
            wp_send_json_error(['message' => $connections->get_error_message()]);
        }

        $connection_list = isset($connections['connections']) && is_array($connections['connections'])
            ? $connections['connections']
            : [];

        $widget_list = (!is_wp_error($widgets) && isset($widgets['widgets']) && is_array($widgets['widgets']))
            ? $widgets['widgets']
            : [];

        $active_widgets = 0;
        foreach ($widget_list as $widget) {
            if (!empty($widget['isActive'])) {
                $active_widgets++;
            }
        }

        // Videos and tag counts come from the paginated video list.
        $videos         = $this->collect_videos();
        $tagged_videos  = 0;
        $products_tagged = 0;
        foreach ($videos as $video) {
            $count = isset($video['tagsCount']) ? (int) $video['tagsCount'] : 0;
            if ($count > 0) {
                $tagged_videos++;
                $products_tagged += $count;
            }
        }

        $plan   = 'FREE';
        $limits = ['videos' => null, 'accounts' => null];
        if (!is_wp_error($billing)) {
            $plan = isset($billing['plan']) ? (string) $billing['plan'] : 'FREE';
            $limits = [
                'videos'   => isset($billing['limits']['maxVideos']) ? $billing['limits']['maxVideos'] : null,
                'accounts' => isset($billing['limits']['maxConnections']) ? $billing['limits']['maxConnections'] : null,
            ];
        }

        wp_send_json_success([
            'stats' => [
                'connectedAccounts' => count($connection_list),
                'totalVideos'       => count($videos),
                'productsTagged'    => $products_tagged,
                'activeWidgets'     => $active_widgets,
            ],
            'quickStart' => [
                'connectAccount' => count($connection_list) > 0,
                'importVideos'   => count($videos) > 0,
                'tagProducts'    => $tagged_videos > 0,
                'createWidget'   => count($widget_list) > 0,
            ],
            'plan'   => $plan,
            'limits' => $limits,
        ]);
    }

    // ───────────────────────────────────────────
    // AJAX: Is a platform connected yet?
    //
    // Polled while the OAuth pop-up is open so the pop-up can be closed the
    // moment the account lands, instead of waiting for the user to close it.
    // ───────────────────────────────────────────

    public function ajax_check_connection() {
        check_ajax_referer('byvano_admin', 'nonce');
        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => __('Insufficient permissions.', 'byvano-for-woocommerce')], 403);
        }

        $platform = isset($_POST['platform']) ? strtoupper(sanitize_key(wp_unslash($_POST['platform']))) : '';

        if (!in_array($platform, ['YOUTUBE', 'INSTAGRAM', 'TIKTOK'], true)) {
            wp_send_json_error(['message' => __('Unsupported platform.', 'byvano-for-woocommerce')]);
        }

        // Never read a cached list here — the whole point is to see a change.
        $response = $this->api_request('connections', 'GET', [], null, false);

        if (is_wp_error($response)) {
            wp_send_json_error(['message' => $response->get_error_message()]);
        }

        $connections = isset($response['connections']) && is_array($response['connections'])
            ? $response['connections']
            : [];

        $match = null;
        foreach ($connections as $connection) {
            if (strtoupper($connection['platform'] ?? '') === $platform) {
                $match = $connection;
                break;
            }
        }

        if ($match) {
            // A new account invalidates every cached list.
            $this->flush_cache();
        }

        wp_send_json_success([
            'connected'  => (bool) $match,
            'username'   => $match['username'] ?? '',
            'connection' => $match,
        ]);
    }

    // ───────────────────────────────────────────
    // Frontend: Inject Widget Script
    // ───────────────────────────────────────────

    /** Slots already printed on this request ('home', 'shop'), so none prints twice. */
    private $rendered_slots = [];

    private function on_home_slot() {
        return (is_front_page() || is_home()) && !is_paged();
    }

    /**
     * Shop / category slot (API placement COLLECTION_PAGE): the shop page and
     * every product archive (category, tag, attribute).
     */
    private function on_shop_slot() {
        return function_exists('is_shop')
            && (is_shop() || is_product_category() || is_product_tag() || (function_exists('is_product_taxonomy') && is_product_taxonomy()));
    }

    /**
     * Markup for one slot, or '' when the slot is empty, does not apply to this
     * page, or was already printed. Marks the slot as printed.
     *
     * @param string $slot     'home' or 'shop'.
     * @param bool   $fallback True when printed from wp_footer (outside the content).
     * @return string
     */
    private function slot_markup($slot, $fallback = false) {
        if (isset($this->rendered_slots[$slot])) {
            return '';
        }
        // Cheap page test first: most pages have no slot at all.
        if (!('home' === $slot ? $this->on_home_slot() : $this->on_shop_slot())) {
            return '';
        }
        if ('home' === $slot) {
            $widget_id = get_option('byvano_homepage_widget', '');
            $layout    = get_option('byvano_homepage_layout', 'carousel');
        } else {
            $widget_id = get_option('byvano_shop_widget', '');
            $layout    = get_option('byvano_shop_layout', 'carousel');
        }
        if (!$widget_id || !Byvano_Settings::is_connected()) {
            return '';
        }

        $this->rendered_slots[$slot] = true;
        $this->enqueue_embed_assets();

        return sprintf(
            '<div class="byvano-widget-wrap"%3$s><div data-byvano-widget="%1$s" data-byvano-layout="%2$s"></div></div>',
            esc_attr($widget_id),
            esc_attr($this->sanitize_layout($layout)),
            // The storefront script moves a footer-printed slot into the page's
            // main content area, so it is never left below the theme footer.
            $fallback ? ' data-byvano-relocate="1"' : ''
        );
    }

    /**
     * The only markup a slot may contain.
     *
     * @return array
     */
    private function slot_kses() {
        return [
            'div' => [
                'class'                => true,
                'data-byvano-widget'   => true,
                'data-byvano-layout'   => true,
                'data-byvano-relocate' => true,
            ],
        ];
    }

    /** WooCommerce shop and product archives (also the homepage when the shop is the front page). */
    public function render_archive_slots() {
        echo wp_kses($this->slot_markup('home') . $this->slot_markup('shop'), $this->slot_kses());
    }

    /** A static front page: the slot goes right after the page content. */
    public function append_homepage_slot($content) {
        if (is_admin() || !is_front_page() || !is_singular() || !in_the_loop() || !is_main_query()) {
            return $content;
        }
        return $content . $this->slot_markup('home');
    }

    /** "Latest posts" homepage: the slot goes above the post list. */
    public function render_blog_home_slot($query) {
        if (is_admin() || !($query instanceof WP_Query) || !$query->is_main_query() || !is_home()) {
            return;
        }
        echo wp_kses($this->slot_markup('home'), $this->slot_kses());
    }

    /**
     * wp_footer: last resort for themes that fired none of the content hooks,
     * and the place the embed assets are enqueued for shortcode-only pages.
     */
    public function inject_widget_script() {
        echo wp_kses($this->slot_markup('home', true) . $this->slot_markup('shop', true), $this->slot_kses());

        if ($this->has_shortcode_on_page() && Byvano_Settings::is_connected()) {
            $this->enqueue_embed_assets();
        }
    }

    private function has_shortcode_on_page() {
        global $post;
        if ($post && has_shortcode($post->post_content, 'byvano_video')) {
            return true;
        }
        return false;
    }

    // ───────────────────────────────────────────
    // Frontend: Product Page Widget
    // ───────────────────────────────────────────

    public function product_page_widget() {
        $widget_id = get_option('byvano_product_widget', '');
        if (!$widget_id || !Byvano_Settings::is_connected()) return;
        $layout = $this->sanitize_layout(get_option('byvano_product_layout', 'carousel'));

        global $product;
        $product_id = ($product && is_a($product, 'WC_Product')) ? $product->get_id() : '';

        /**
         * Filters the heading shown above the product page video widget.
         *
         * @param string $heading Heading text.
         */
        $heading = apply_filters('byvano_product_widget_heading', __('Shop our videos', 'byvano-for-woocommerce'));

        echo '<div class="byvano-product-videos">';
        if ('' !== $heading) {
            echo '<h2 class="byvano-product-videos-heading">' . esc_html($heading) . '</h2>';
        }
        echo '<div data-byvano-widget="' . esc_attr($widget_id) . '" data-byvano-layout="' . esc_attr($layout) . '"' .
             ($product_id ? ' data-byvano-product="' . esc_attr($product_id) . '"' : '') . '></div>';
        echo '</div>';

        $this->enqueue_embed_assets();
    }

    // ───────────────────────────────────────────
    // Shortcode: [byvano_video widget="ID" layout="carousel" playback="inline"]
    // ───────────────────────────────────────────

    public function shortcode_handler($atts) {
        $atts = shortcode_atts([
            'widget'   => '',
            'layout'   => '',
            'playback' => '',
        ], $atts, 'byvano_video');

        $widget_id = sanitize_text_field($atts['widget']);

        if ('' === $widget_id) {
            // Only tell an editor about the misconfiguration; visitors see nothing.
            if (current_user_can('edit_posts')) {
                return '<p class="byvano-shortcode-notice">' . esc_html__('Byvano: add a widget ID to this shortcode, for example [byvano_video widget="123"].', 'byvano-for-woocommerce') . '</p>';
            }

            return '';
        }

        if (!Byvano_Settings::is_connected()) {
            if (current_user_can('manage_options')) {
                return '<p class="byvano-shortcode-notice">' . esc_html__('Byvano: connect your account in the Byvano settings before using this shortcode.', 'byvano-for-woocommerce') . '</p>';
            }

            return '';
        }

        $this->enqueue_embed_assets();

        // Without an explicit layout the script uses the widget's own type.
        $layout = '' === trim((string) $atts['layout']) ? '' : $this->sanitize_layout($atts['layout']);

        // Without an explicit playback the widget's own setting is used.
        $playback = strtolower(trim((string) $atts['playback']));
        $playback = in_array($playback, ['popup', 'inline'], true) ? $playback : '';

        return sprintf(
            '<div data-byvano-widget="%1$s"%2$s%3$s></div>',
            esc_attr($widget_id),
            '' === $layout ? '' : ' data-byvano-layout="' . esc_attr($layout) . '"',
            '' === $playback ? '' : ' data-byvano-playback="' . esc_attr($playback) . '"'
        );
    }

    // ───────────────────────────────────────────
    // API Client
    // ───────────────────────────────────────────

    /**
     * Talk to the Byvano API.
     *
     * GET responses are cached in a transient for the configured lifetime.
     * Writes always go straight through and the caller is expected to call
     * flush_cache() when it changes remote state.
     *
     * @param string      $endpoint Path below the API base, e.g. 'videos'.
     * @param string      $method   HTTP method.
     * @param array       $body     Request payload for writes.
     * @param string|null $api_key  Override key, used while validating a new one.
     * @param bool        $use_cache Whether a cached GET response may be returned.
     * @return array|\WP_Error Decoded response body.
     */
    private function api_request($endpoint, $method = 'GET', $body = [], $api_key = null, $use_cache = true) {
        if (!$api_key) {
            $api_key = Byvano_Settings::api_key();
        }

        if ('' === $api_key) {
            return new \WP_Error('auth_error', __('No API key is saved for this site yet.', 'byvano-for-woocommerce'));
        }

        $method    = strtoupper($method);
        $api_base  = Byvano_Settings::api_base();
        $url       = $api_base . '/' . ltrim($endpoint, '/');
        $cache_key = '';

        if ('GET' === $method && $use_cache && Byvano_Settings::cache_ttl() > 0) {
            $cache_key = $this->cache_key($api_base, $endpoint, $api_key);
            $cached    = get_transient($cache_key);

            if (false !== $cached) {
                Byvano_Logger::info('Cache hit', ['endpoint' => $endpoint]);
                return $cached;
            }
        }

        $args = [
            'method'      => $method,
            'timeout'     => 30,
            // The request carries the API key: never follow it to another address.
            'redirection' => 0,
            'headers'     => [
                'X-Api-Key'    => $api_key,
                'Content-Type' => 'application/json',
                'Accept'       => 'application/json',
                'User-Agent'   => Byvano_API::user_agent(),
            ],
        ];

        if (in_array($method, ['POST', 'PUT', 'PATCH'], true) && !empty($body)) {
            $args['body'] = wp_json_encode($body);
        }

        $started  = microtime(true);
        $response = wp_remote_request($url, $args);
        $elapsed  = (int) round((microtime(true) - $started) * 1000);

        if (is_wp_error($response)) {
            Byvano_Logger::error('Request failed', [
                'endpoint' => $endpoint,
                'method'   => $method,
                'reason'   => $response->get_error_message(),
            ]);

            return new \WP_Error(
                'api_error',
                sprintf(
                    /* translators: %s: underlying connection error. */
                    __('Could not reach Byvano: %s', 'byvano-for-woocommerce'),
                    $response->get_error_message()
                )
            );
        }

        $code = (int) wp_remote_retrieve_response_code($response);
        $data = json_decode(wp_remote_retrieve_body($response), true);

        // The import endpoints also answer 401 when the *social account* has
        // to be reconnected. That message is the useful one; the key is fine.
        $social_401 = 401 === $code && 0 === strpos(ltrim($endpoint, '/'), 'videos/')
            && is_array($data) && !empty($data['error']) && is_string($data['error'])
            && false === stripos($data['error'], 'api key');

        // Otherwise 401 is the status Byvano uses for a bad, revoked or expired
        // key. 403 means the key is fine but the plan or account does not
        // allow the action, so its message is passed through further down.
        if (401 === $code && !$social_401) {
            Byvano_Logger::error('Authentication rejected', ['endpoint' => $endpoint, 'status' => $code]);
            return new \WP_Error('auth_error', __('Your API key was rejected. Generate a new key in your Byvano dashboard and reconnect.', 'byvano-for-woocommerce'), ['status' => $code]);
        }

        if (429 === $code) {
            Byvano_Logger::warning('Rate limited', ['endpoint' => $endpoint]);
            return new \WP_Error('rate_limited', __('Byvano is rate limiting this site. Please wait a moment and try again.', 'byvano-for-woocommerce'), ['status' => $code]);
        }

        if ($code >= 300) {
            $message = is_array($data) && !empty($data['error']) && is_string($data['error'])
                ? sanitize_text_field($data['error'])
                : sprintf(
                    /* translators: %d: HTTP status code. */
                    __('Byvano returned an error (HTTP %d).', 'byvano-for-woocommerce'),
                    $code
                );

            Byvano_Logger::error('API error', ['endpoint' => $endpoint, 'status' => $code, 'reason' => $message]);

            return new \WP_Error(
                403 === $code ? 'forbidden' : 'api_error',
                $message,
                [
                    'status' => $code,
                    'body'   => is_array($data) ? $data : [],
                ]
            );
        }

        if (!is_array($data)) {
            Byvano_Logger::error('Unreadable response', ['endpoint' => $endpoint, 'status' => $code]);
            return new \WP_Error('api_error', __('Byvano sent a response this plugin could not read.', 'byvano-for-woocommerce'));
        }

        Byvano_Logger::info('Request completed', [
            'endpoint' => $endpoint,
            'method'   => $method,
            'status'   => $code,
            'ms'       => $elapsed,
        ]);

        Byvano_Settings::mark_synced();

        if ('' !== $cache_key) {
            set_transient($cache_key, $data, Byvano_Settings::cache_ttl());
            $this->remember_cache_key($cache_key);
        }

        return $data;
    }

    /**
     * Build the transient name for a cached GET.
     *
     * The key is bound to the endpoint and to the API key, so switching
     * accounts can never surface another account's cached data.
     *
     * @param string $api_base Resolved API base.
     * @param string $endpoint Endpoint path.
     * @param string $api_key  API key in use.
     * @return string
     */
    private function cache_key($api_base, $endpoint, $api_key) {
        return 'byvano_c_' . md5($api_base . '|' . $endpoint . '|' . $api_key);
    }

    /**
     * Track a cache key so it can be deleted later without a LIKE query.
     *
     * @param string $key Transient name.
     */
    private function remember_cache_key($key) {
        $keys = get_option('byvano_cache_keys', []);

        if (!is_array($keys)) {
            $keys = [];
        }

        if (!in_array($key, $keys, true)) {
            $keys[] = $key;

            // Bound the index; the transients expire on their own anyway.
            if (count($keys) > 100) {
                $keys = array_slice($keys, -100);
            }

            update_option('byvano_cache_keys', $keys, false);
        }
    }

    /**
     * Delete every cached API response.
     *
     * @return int Number of cached entries removed.
     */
    private function flush_cache() {
        $keys = get_option('byvano_cache_keys', []);
        $removed = 0;

        if (is_array($keys)) {
            foreach ($keys as $key) {
                if (delete_transient($key)) {
                    $removed++;
                }
            }
        }

        update_option('byvano_cache_keys', [], false);

        return $removed;
    }

    // ───────────────────────────────────────────
    // Cleanup
    // ───────────────────────────────────────────

    /**
     * Seed defaults and record the installed version.
     *
     * Settings are intentionally preserved across deactivation so that
     * reactivating does not require pasting the API key again. Deleting the
     * plugin runs uninstall.php, which removes everything.
     */
    public static function activate() {
        // Seeds defaults (storefront analytics off) and records the version.
        Byvano_Settings::maybe_upgrade();
    }

    public static function deactivate() {
        // Keep settings so re-activation works without re-entering the key.
        // Cached responses are dropped so a reactivated site starts fresh.
        $keys = get_option('byvano_cache_keys', []);

        if (is_array($keys)) {
            foreach ($keys as $key) {
                delete_transient($key);
            }
        }

        update_option('byvano_cache_keys', [], false);
    }
}

// Initialize
ByvanoVideoCommerce::instance();
register_activation_hook(__FILE__, ['ByvanoVideoCommerce', 'activate']);
register_deactivation_hook(__FILE__, ['ByvanoVideoCommerce', 'deactivate']);
