=== Byvano for WooCommerce ===
Contributors: seztech
Tags: social media, scheduler, shoppable video, video, woocommerce
Requires at least: 5.8
Tested up to: 7.1
Stable tag: 2.7.0
Requires PHP: 7.4
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Schedule social media posts from WordPress and add shoppable videos to your WooCommerce store. Needs a free Byvano account.

== Description ==

**Byvano** — by [Seztech](https://seztech.com) — is a social media scheduler with a built-in video editor. This plugin brings the scheduler into wp-admin: write posts, plan them on a calendar, import a month of posts from a spreadsheet and see the results.

It also puts your social videos on your WooCommerce store as shoppable video widgets: import videos, tag your products on them, and show them in a carousel, grid, stories row, inline player or floating bubble. Each tagged product appears on the video with a **Shop** link to its WooCommerce product page.

This plugin is the WordPress client for the Byvano service (software as a service). **A Byvano account is required**; the free plan is enough to try everything below. Your videos, tags, widgets and scheduled posts are stored in your Byvano account, not in WordPress.

= Shoppable video =

* **Import** — Connect Instagram, YouTube or TikTok and pick exactly which videos to import, or upload MP4 / WebM files directly.
* **Add by URL** — Use videos you already host (Bunny Stream, your CDN or storage): paste a direct MP4 / WebM / MOV link or an HLS (.m3u8) playlist. They play straight from your host.
* **Manage videos** — Preview, rename and delete videos without leaving WordPress.
* **Tag products** — Search your WooCommerce catalogue by title or SKU and tag products on a video. The Products tab shows how many videos each product appears in.
* **Widgets** — Create and edit widgets: name, type, placement, which videos and in what order, active on/off.
* **Play in the carousel** — Optional per widget: videos autoplay muted while they are on screen, pause when they scroll away, and shoppers turn the sound on and keep watching without a pop-up. Videos load only when they are needed.
* **Placement** — Homepage, product pages, shop and category archives, or anywhere with a shortcode.
* **Analytics (opt-in)** — Views, plays and product-link clicks per day, top videos and a comparison with the previous period. Off until you enable it.

= Social scheduler =

* **Compose** — Write a post, attach an image or video, pick the connected accounts and publish now, schedule it, or save a draft. A character counter shows each network's limit, each network can have its own caption, and an optional AI helper drafts one for you.
* **Bulk import** — Upload a CSV (or a ZIP with the media and one CSV), check every row in a preview, then create up to 500 posts at once. Bulk import schedules Facebook, Instagram and LinkedIn posts.
* **Posts and calendar** — List, filter, edit, reschedule, publish, cancel or delete posts, and see them on a month calendar in your workspace timezone.
* **Media library** — Upload, search and delete the images and videos used in posts.
* **Publishing accounts** — Connect and disconnect accounts and choose default destinations. Which networks are available depends on your Byvano account; some are connected on byvano.com and then appear here.
* **Results** — Publishing totals, a per-post results table and hashtag performance.

= Also included =

* **Billing and plan** — See your plan, usage and limits. Plans are changed and paid for on byvano.com.
* **Diagnostics** — API test, system report and an activity log that never records your API key.

= How it works =

1. Create a free account at [byvano.com](https://byvano.com) and generate an API key.
2. Install this plugin, open **Byvano** in the admin menu and paste the key.
3. Import or upload videos and tag your products.
4. Create a widget and choose where it appears.

= Shortcode =

Place a widget anywhere with: `[byvano_video widget="YOUR_WIDGET_ID" layout="carousel"]`

`layout` is optional: `carousel`, `grid`, `stories`, `floating` or `inline`.

`playback` is optional: `popup` or `inline` (play in the carousel). Without it the widget's own setting is used.

== External services ==

This plugin relies on the Byvano service and, for playback of videos hosted elsewhere, on the video platforms themselves. Nothing is sent anywhere until you save a Byvano API key. This section lists every outbound connection.

= 1. Byvano API, from your WordPress server (byvano.com) =

Service: Byvano, operated by Seztech Inc. — the service that stores and serves your videos, product tags, widgets, scheduled posts and media.

When: only when an administrator uses the Byvano screens in wp-admin (connecting, loading a tab, saving, uploading, scheduling). There are no background or scheduled requests.

What is sent:

* Your Byvano API key (as a request header) and your site URL (in the User-Agent header) with every request.
* When you tag a product on a video: that product's ID, title, price, image URL and product page URL.
* When the Products tab is opened: the IDs of the products on the page being viewed, to look up how many videos they are tagged in.
* When you upload a video or a media-library file: the file itself and its file name.
* When you create or edit widgets: the widget name, type, placement and the selected videos.
* When you use the scheduler: the post text, the chosen accounts, the schedule time, attached media, the options you set for a network, a random reference that prevents duplicate posts, and, if you use the AI caption helper, the brief you type and the attached media reference. Byvano's servers use AI providers (such as Google Gemini, OpenAI or Anthropic) to draft the caption; this site never contacts them.
* When you use bulk import: the CSV or ZIP file you choose.
* When you change them: workspace settings such as the timezone.

The API address is fixed to `https://byvano.com`. The "Custom endpoint" setting only accepts an `https://` address on byvano.com unless a developer defines `BYVANO_DEV_API_BASE` in `wp-config.php`.

= 2. Byvano, from your visitors' browsers (byvano.com) =

When: only on pages where a Byvano widget is displayed (a placement you configured, or a page containing the shortcode). Pages without a widget make no request.

What is sent:

* A request for the widget's configuration and video list (`/api/widgets/{widget id}`, plus the current product ID on product pages).
* Requests for video files and thumbnails served by Byvano (`/uploads/...` and `/api/media`).
* **Only if you enable "Storefront analytics"** (off by default on new installs): view, play and product-link click events (`/api/analytics`) containing the widget ID, video ID, event type and product ID.

As with any web request, Byvano's servers receive the visitor's IP address, browser user agent and the address of the referring page. When analytics is enabled, these are stored with each event. No cookies are set by the widget.

Byvano Terms of Service: https://byvano.com/terms
Byvano Privacy Policy: https://byvano.com/privacy

= 3. Your own video host (videos added by URL) =

When: only for videos you added with "Add by URL", on pages where they are displayed. The visitor's browser loads the video and its thumbnail directly from the address you entered (for example your Bunny Stream or CDN domain), which receives the visitor's IP address, browser user agent and the referring page, under that host's own terms and privacy policy.

= 4. YouTube (Google) =

Videos imported from YouTube are played with the standard YouTube embedded player (`www.youtube.com/embed/...`) when a visitor opens one, and in the video preview in wp-admin. Their thumbnails are loaded from `img.youtube.com` in wp-admin. The browser connects to Google, which receives their IP address, user agent and referrer and may set cookies.

Google Terms of Service: https://policies.google.com/terms
YouTube Terms of Service: https://www.youtube.com/t/terms
Google Privacy Policy: https://policies.google.com/privacy

= 5. Instagram (Meta) =

Videos imported from Instagram are served through Byvano where possible; where an embedded player is needed (and in the wp-admin video preview) the Instagram embed (`www.instagram.com/.../embed`) is loaded in the browser, which then connects to Meta. Meta receives the IP address, user agent and referrer and may set cookies.

Meta Terms of Service: https://www.facebook.com/terms.php
Instagram Terms of Use: https://help.instagram.com/581066165581870
Meta Privacy Policy: https://www.facebook.com/privacy/policy/

= 6. TikTok =

If a video imported from TikTok has no playable file on Byvano, the TikTok embedded player (`www.tiktok.com`) is loaded in the visitor's browser when they open that video. TikTok receives the IP address, user agent and referrer and may set cookies.

TikTok Terms of Service: https://www.tiktok.com/legal/terms-of-service
TikTok Privacy Policy: https://www.tiktok.com/legal/privacy-policy

= 7. Sign-in pop-ups for connecting social accounts =

When — and only when — an administrator clicks **Connect** for a network in wp-admin, a pop-up window opens the sign-in address returned by Byvano. That window loads byvano.com and then the network's own authorisation page: Google (YouTube), Meta (Facebook, Instagram), TikTok or LinkedIn. You sign in on their site; this plugin never sees your password or the access token, which is held by Byvano.

Google: https://policies.google.com/terms — https://policies.google.com/privacy
Meta: https://www.facebook.com/terms.php — https://www.facebook.com/privacy/policy/
TikTok: https://www.tiktok.com/legal/terms-of-service — https://www.tiktok.com/legal/privacy-policy
LinkedIn: https://www.linkedin.com/legal/user-agreement — https://www.linkedin.com/legal/privacy-policy

= 8. Thumbnails and profile pictures in wp-admin =

On the Byvano screens in wp-admin, thumbnails of imported videos and of published posts, and the profile pictures of your connected social accounts, may be loaded by your browser directly from the content servers of the network they belong to (Google / YouTube, Meta, TikTok, LinkedIn). Only administrators viewing those screens are affected; the policies linked above apply.

On the storefront, a widget shows each video's thumbnail. Thumbnails of Instagram videos and of uploaded videos are served by Byvano. The thumbnail of a video imported from YouTube or TikTok, and for some of those videos the video file itself, may be loaded by the visitor's browser directly from that network's content servers when the widget is displayed; that network then receives the visitor's IP address, user agent and referrer.

== Installation ==

1. Upload the plugin files to `/wp-content/plugins/byvano-for-woocommerce/`, or install the plugin through the WordPress Plugins screen.
2. Activate the plugin through the 'Plugins' menu in WordPress.
3. Go to **Byvano** in your admin menu.
4. Paste an API key from your [Byvano dashboard](https://byvano.com/dashboard/settings?section=api).

== Frequently Asked Questions ==

= Do I need a Byvano account? =

Yes. The plugin is a client for the Byvano service and does nothing without an account. Sign up for free at [byvano.com](https://byvano.com). The free plan includes unlimited videos, 3 connected social accounts and 50 scheduled posts a month; current plans are listed at [byvano.com/pricing](https://byvano.com/pricing).

= Where do I get my API key? =

Log in to your [Byvano dashboard](https://byvano.com/dashboard/settings?section=api), open Settings → API keys, and create a key.

= Does this work without WooCommerce? =

No. This plugin requires WooCommerce for product tagging, placements and storefront integration.

= Does the plugin track my visitors? =

Not unless you turn it on. Storefront analytics is off on new installs. If you enable it (Analytics tab or Settings → Storefront and privacy), the widget reports video views, plays and product-link clicks to byvano.com. See "External services" for exactly what is sent.

= Does Byvano add anything to my social posts? =

On some plans Byvano adds a short sign-off line to published posts. The composer shows the exact line before you publish.

= Does the plugin add any links or credits to my store? =

No. The plugin never adds a credit, "Powered by" text or a link to byvano.com on your storefront. The only links inside a video widget are the Shop links to your own WooCommerce product pages.

= How do shoppers buy from a video? =

Each tagged product appears on the video with a Shop link that opens its WooCommerce product page, where the shopper adds it to the cart as usual.

= Can I use different widgets on different pages? =

Yes. Assign widgets to the homepage, product pages and shop / category pages under Widgets → Widget placements, and use the `[byvano_video widget="ID"]` shortcode anywhere else.

= The scheduler says "Reconnect your Byvano account" =

Your API key is missing a permission, and the message names it. Create a new key with that permission in your Byvano dashboard and paste it into Settings → API connection. Managing accounts (defaults, disconnecting) needs the "accounts:write" permission, which is not part of the default selection.

= I installed Byvano from a ZIP file before. What should I do? =

Earlier ZIP downloads from byvano.com used the folder `byvano-video-commerce`. Deactivate that copy, activate this plugin, then delete the old copy. Deleting the old copy clears the saved settings, so paste your API key again afterwards. Your videos, tags, widgets and posts live in your Byvano account and are not affected.

= Is the code readable? =

Yes. The PHP, JavaScript and CSS in this plugin are the source files, with no build step. The one exception is the bundled third-party library hls.js 1.7.4 (`assets/vendor/hls.light.min.js`, Apache License 2.0), used only to play HLS (.m3u8) videos in browsers without native HLS support. Its source code is at https://github.com/video-dev/hls.js (tag v1.7.4) and its licence is in `assets/vendor/hls.js-LICENSE.txt`.

= Who owns the names and logos? =

Byvano is a product of Seztech Inc. WooCommerce, Instagram, Facebook, YouTube, TikTok, LinkedIn, Telegram, X, Pinterest and Snapchat are trademarks of their owners and are named only to say what the plugin works with. Byvano is not affiliated with or endorsed by them. All images in this plugin were made for it and are licensed GPLv2 or later.

= Where is my data stored? =

In your Byvano account. WordPress stores only the plugin's settings, the API key, your Byvano account name, email and plan, and a short activity log. You can export or delete your Byvano data from Settings → Your data, which links to byvano.com.

== Screenshots ==

1. Home: setup progress, shoppable video and scheduler figures at a glance
2. Widgets and widget placements
3. A shoppable video carousel on the storefront
4. Settings with the Byvano account and API key connection
5. Scheduler: compose a post, with the AI caption helper

== Changelog ==

= 2.7.0 =
* New: Play in the carousel. A widget can now play its videos inside the carousel, grid or inline layout: muted autoplay while a video is on screen, a sound button to keep watching with sound without a pop-up, and an expand button for the full player. Off by default; choose it per widget under Playback.
* New: Add by URL. Add videos you already host — a direct MP4 / WebM / MOV link or an HLS (.m3u8) playlist, for example from Bunny Stream. Bunny Stream thumbnails are added automatically.
* New: HLS playback. HLS videos play natively in Safari and through the bundled hls.js in other browsers; the library is loaded only when such a video is shown, and cards fetch a rendition sized to the card.
* Improved: Videos load only when needed and pause when they scroll out of view or the browser tab is hidden. Autoplay waits until the page has finished loading and is skipped for visitors who prefer reduced motion or use data saver.
* New: Shortcode attribute `playback="inline"` or `playback="popup"`.

= 2.6.1 =
* Privacy: Storefront analytics is off on every site until you switch it on, including sites that upgrade from 2.4.0 or earlier. A choice you already made is kept.
* Fixed: Uploading a video on the Videos tab failed with a server error on PHP 8.
* Security: Scheduler requests are sanitised field by field, uploads read only the fields they need, and widget markup is escaped when it is printed.
* Readme: Shorter, with a note on trademarks and source code.

= 2.6.0 =
* New: Bulk import. Schedule up to 500 posts from a CSV or a ZIP with media, with a row-by-row preview before anything is created.
* New: Composer options for hashtags, call to action, alt text, a separate caption per network and TikTok settings where TikTok publishing is available.
* New: Cancel a scheduled post, search the media library, monthly usage, hashtag performance and a link to the video editor.
* New: Media library uploads up to 500 MB for video where your server allows it.
* Improved: The scheduler comes first in the menu and on Home, narrow screens have a menu button, and every confirmation uses one accessible dialog.
* Improved: Storefront widgets load preview videos only on hover and can be used from the keyboard.
* Fixed: A slow "publish now" that was sent again could create a second post.
* Fixed: A post could be sent without its media while an upload was still running.
* Fixed: A new grid or stories widget was shown as a carousel, and a shortcode without a layout ignored the widget type.
* Fixed: An expired social account was reported as a rejected API key.
* Fixed: Two widgets on one page could mix up their analytics and product tags.
* Fixed: Shoppers no longer see a message when a widget is empty or unavailable.
* Fixed: Busy calendar months, post types a network does not support, an expired WordPress session, M4V uploads and several lists that could show an outdated answer.
* Security: Requests that carry the API key never follow a redirect, and the activity log also hides keys that start with rxc_.

= 2.5.2 =
* Maintenance: "Tested up to" is declared only in readme.txt, as the plugin directory requires.

= 2.5.1 =
* Removed: The optional "Powered by Byvano" link under storefront widgets and its setting. The storefront widget no longer prints any credit or link to byvano.com; the only links are your own product pages.

= 2.5.0 =
* Simplified admin interface; all social networks on one Connect page.
* Privacy: Storefront visitor analytics is now opt-in. New installs send no analytics until you enable it on the Analytics tab or in Settings. Sites already connected before this version keep it on and can switch it off.
* Privacy: The "Powered by Byvano" link under widgets is now opt-in and off by default on every site, including upgrades.
* Privacy: The readme now documents every external connection, and suggested text is added to the WordPress privacy policy guide.
* Security: The storefront script builds all markup with safe DOM methods and checks every link and media address before using it.
* Security: The saved API key is never printed into the admin page — only a masked form is shown, and a key is sent only when you type a new one. The key and account details are no longer autoloaded on every page view.
* Security: The custom API address must be an https address on byvano.com (developers can override with `BYVANO_DEV_API_BASE` in wp-config.php), so the key cannot be sent to another host.
* Fixed: Uploading a video always ended with an error even though the video was stored. The video is no longer created twice.
* Fixed: Large uploads are streamed from disk instead of being read into PHP memory.
* Fixed: "Shop / category" and "Custom embed" widgets were silently saved as "Homepage". A new widget now fills its storefront slot when that slot is empty; Custom embed widgets are shortcode-only.
* Fixed: Analytics charts were empty. Views over time, top videos and a previous-period comparison now show real data.
* Fixed: Widgets with more than three videos showed "3+" — the real count is shown.
* Fixed: The API key placeholder showed a prefix that real keys do not use.
* Removed: Add-to-cart figures from Analytics. The widget links to the product page and never reported them.
* Added: Rename and delete videos.
* Added: Edit widgets — name, type, placement, videos, playback order and active on/off.
* Added: Products tab — your WooCommerce catalogue with the number of videos each product is tagged in.
* Added: Scheduler tab — compose, schedule and publish social posts, a calendar, media library, publishing accounts, results and workspace timezone.
* Added: Settings → Your data, with a link to export or delete your data on byvano.com.
* Updated: Tested up to WordPress 7.1 and WooCommerce 11.2.

Older versions are listed in changelog.txt.

== Upgrade Notice ==

= 2.6.1 =
Privacy and security hardening for the plugin directory. Includes everything new in 2.6.0. Settings and connections are kept.
