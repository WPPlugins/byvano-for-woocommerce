/**
 * Byvano storefront widget (WooCommerce plugin 2.7.0).
 *
 * Renders shoppable video widgets into [data-byvano-widget] containers.
 *
 * Configuration arrives from WordPress through the `byvanoWidgetConfig`
 * object (wp_localize_script):
 *   apiBase   - Byvano site the widget talks to (same host as the plugin API).
 *   analytics - 'yes' only when the merchant enabled visitor analytics.
 *   hlsUrl    - the bundled hls.js file. It is loaded only when an HLS
 *               (.m3u8) video has to play in a browser without native HLS.
 *   i18n      - translated interface strings.
 *
 * Playback (widget setting "playback", or data-byvano-playback on the slot):
 *   popup  - default: muted preview on hover, a click opens the pop-up player.
 *   inline - carousel / grid / inline cards autoplay muted while they are on
 *            screen, pause when they scroll away or the tab is hidden, and the
 *            shopper turns the sound on and keeps watching in the card.
 *
 * All markup is built with DOM methods (textContent / setAttribute); nothing
 * returned by the API is ever interpolated into HTML, and every URL is checked
 * to be http(s) before it is used in an href or src. The widget prints no
 * credit or link of its own: the only links are the store's product pages.
 */
(function () {
  'use strict';

  var CFG = (typeof window.byvanoWidgetConfig === 'object' && window.byvanoWidgetConfig) || {};
  var API_BASE = cleanBase(CFG.apiBase) || 'https://byvano.com';
  var ANALYTICS_ON = CFG.analytics === 'yes';
  var I18N = (typeof CFG.i18n === 'object' && CFG.i18n) || {};

  var EMBED_HOSTS = [
    'www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com',
    'www.instagram.com', 'instagram.com',
    'www.tiktok.com', 'tiktok.com'
  ];

  // Each container has its own context, so two widgets on one page never mix
  // their analytics or their product filtering.
  var NO_CONTEXT = { widgetId: '', productId: '' };
  var modalContext = NO_CONTEXT;
  var modalReturnFocus = null;
  var stylesInjected = false;
  var currentModalIdx = 0;
  var currentModalVideos = [];

  // Inline-playback cards on this page, and the one observer that watches them.
  var inlineCards = [];
  var inlineObserver = null;
  var hlsLibPromise = null;
  var SVG_NS = 'http://www.w3.org/2000/svg';

  function t(key, fallback) {
    var v = I18N[key];
    return (typeof v === 'string' && v) ? v : fallback;
  }

  function cleanBase(url) {
    var u = String(url || '').replace(/\/+$/, '');
    return /^https?:\/\/[^\s\/]+/i.test(u) ? u : '';
  }

  // ── Safe DOM helpers ────────────────────────

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  /** Absolute http(s) URL, or '' when the value is anything else. */
  function safeUrl(url) {
    var u = String(url || '').trim();
    if (!u) return '';
    try {
      var parsed = new URL(u, window.location.href);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.href;
    } catch (e) {}
    return '';
  }

  // Uploaded media comes back as a site-relative path like /uploads/x.mp4.
  // On a merchant storefront that would resolve against the shop's own domain,
  // so it has to be re-based onto Byvano.
  function absoluteMedia(url) {
    var u = String(url || '');
    if (!u) return '';
    if (/^(https?:)?\/\//i.test(u) || u.indexOf('data:') === 0) return u;
    if (u.charAt(0) !== '/') return u;
    return API_BASE + u;
  }

  /** absoluteMedia() + http(s) validation. */
  function mediaSrc(url) {
    return safeUrl(absoluteMedia(url));
  }

  function safeEmbedUrl(url) {
    var u = safeUrl(url);
    if (!u) return '';
    try {
      var parsed = new URL(u);
      if (parsed.protocol !== 'https:') return '';
      return EMBED_HOSTS.indexOf(parsed.hostname.toLowerCase()) !== -1 ? parsed.href : '';
    } catch (e) {}
    return '';
  }

  function youtubeId(id) {
    var s = String(id || '');
    return /^[A-Za-z0-9_-]{5,20}$/.test(s) ? s : '';
  }

  function image(src, className) {
    var img = document.createElement('img');
    if (className) img.className = className;
    img.setAttribute('alt', '');
    img.setAttribute('loading', 'lazy');
    if (src) img.setAttribute('src', src);
    return img;
  }

  // ── Analytics (opt-in) ──────────────────────

  function normProdId(id) {
    if (id === null || id === undefined) return '';
    var s = String(id);
    var m = s.match(/Product\/(\d+)/i);
    if (m) return m[1];
    return s.replace(/\D/g, '') || s;
  }

  // On a product page, drop the tag for the product the shopper is already
  // viewing (redundant). What remains are the cross-sell products.
  function visibleTags(tags, ctx) {
    if (!ctx.productId) return tags || [];
    var cur = normProdId(ctx.productId);
    return (tags || []).filter(function (tag) { return normProdId(tag.shopifyProductId) !== cur; });
  }

  // Sends nothing unless the merchant switched visitor analytics on.
  function track(ctx, eventType, videoId, extra) {
    if (!ANALYTICS_ON || !ctx.widgetId) return;
    try {
      var meta = { shop: '', productId: ctx.productId || null };
      if (extra) {
        for (var k in extra) {
          if (Object.prototype.hasOwnProperty.call(extra, k)) meta[k] = extra[k];
        }
      }
      fetch(API_BASE + '/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ widgetId: ctx.widgetId, videoId: videoId || null, eventType: eventType, metadata: meta }),
        keepalive: true
      }).catch(function () {});
    } catch (e) {}
  }

  // ── Loading ─────────────────────────────────

  function normalizeLayout(layout) {
    var l = String(layout || 'carousel').toLowerCase();
    if (l === 'grid' || l === 'stories' || l === 'floating' || l === 'inline') return l;
    return 'carousel';
  }

  function normalizePlayback(value) {
    return String(value || '').toLowerCase() === 'inline' ? 'inline' : 'popup';
  }

  /**
   * A slot the plugin could only print from wp_footer sits below the theme's
   * footer. Move it to the end of the page's main content area instead.
   */
  function relocateFallbackSlots() {
    var slots = document.querySelectorAll('[data-byvano-relocate]');
    if (!slots.length) return;
    var main = document.querySelector('main, [role="main"], #main, #primary, #content, .site-main, .site-content');
    for (var i = 0; i < slots.length; i++) {
      slots[i].removeAttribute('data-byvano-relocate');
      if (main && !main.contains(slots[i])) main.appendChild(slots[i]);
    }
  }

  function init() {
    relocateFallbackSlots();
    var containers = document.querySelectorAll('[data-byvano-widget], [data-byvano-widget-id]');
    Array.prototype.forEach.call(containers, loadWidget);
  }

  function loadWidget(container) {
    if (container.getAttribute('data-byvano-loaded') === '1') return;
    var widgetId = (container.getAttribute('data-byvano-widget') || container.getAttribute('data-byvano-widget-id') || '').trim();
    var productId = container.getAttribute('data-byvano-product');
    if (!widgetId) return;
    container.setAttribute('data-byvano-loaded', '1');

    var fetchUrl = API_BASE + '/api/widgets/' + encodeURIComponent(widgetId);
    if (productId) fetchUrl += '?product_id=' + encodeURIComponent(productId);

    fetch(fetchUrl)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!data || typeof data !== 'object') return;
        var ctx = { widgetId: (data.widget && data.widget.id) || widgetId, productId: productId || '' };
        var themeLayout = container.getAttribute('data-byvano-layout');
        var typeLayout = (data.widget && data.widget.type) ? String(data.widget.type).toLowerCase() : '';
        // Floating / inline are widget-level types chosen in the dashboard;
        // they win over the per-placement layout setting.
        var layout = (typeLayout === 'floating' || typeLayout === 'inline')
          ? typeLayout
          : normalizeLayout(themeLayout || typeLayout || 'carousel');
        // A playback attribute on the slot (shortcode / theme) wins over the
        // widget's own setting.
        var cfg = (data.widget && data.widget.config && typeof data.widget.config === 'object') ? data.widget.config : {};
        var playback = normalizePlayback(container.getAttribute('data-byvano-playback') || cfg.playback);
        renderWidget(container, Array.isArray(data.videos) ? data.videos : [], layout, ctx, playback);
      })
      .catch(function () {
        container.removeAttribute('data-byvano-loaded');
        hideEmpty(container);
      });
  }

  /** Nothing to show: leave no stray heading or message for shoppers. */
  function hideEmpty(container) {
    var wrap = container.closest ? container.closest('.byvano-product-videos, .byvano-widget-wrap') : null;
    (wrap || container).style.display = 'none';
  }

  // ── Styles ──────────────────────────────────

  function injectStyles() {
    if (stylesInjected) return;
    stylesInjected = true;
    var style = document.createElement('style');
    style.setAttribute('data-byvano', 'widget');
    style.textContent = [
      '.byv-widget{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}',
      '.byv-card:focus-visible,.byv-story:focus-visible,.byv-float:focus-visible{outline:3px solid #5B5BD6;outline-offset:2px;}',
      '@media (prefers-reduced-motion:reduce){.byv-card,.byv-card .byv-thumb,.byv-play{transition:none;}.byv-card:hover{transform:none;}}',
      '.byv-carousel{display:flex;flex-direction:row;flex-wrap:nowrap;gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;padding:8px 0;scrollbar-width:none;align-items:stretch;}',
      '.byv-carousel::-webkit-scrollbar{display:none}',
      '.byv-card{flex:0 0 250px;width:250px;max-width:250px;scroll-snap-align:start;border-radius:16px;overflow:hidden;position:relative;cursor:pointer;background:#000;aspect-ratio:9/16;transition:transform 0.3s,box-shadow 0.3s;}',
      '.byv-widget.byv-single .byv-carousel{overflow:visible;}',
      '.byv-widget.byv-single-product .byv-carousel{max-width:270px;}',
      '.byv-card:hover{transform:translateY(-4px);box-shadow:0 12px 40px rgba(0,0,0,0.2);}',
      '.byv-card video,.byv-card img{width:100%;height:100%;object-fit:cover;display:block;}',
      '.byv-card .byv-thumb{position:absolute;inset:0;transition:opacity 0.3s;z-index:1;}',
      '.byv-card video{position:absolute;inset:0;z-index:0;}',
      '.byv-play{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:52px;height:52px;background:rgba(255,255,255,0.15);backdrop-filter:blur(10px);border-radius:50%;display:flex;align-items:center;justify-content:center;z-index:3;opacity:1;transition:all 0.3s;}',
      '.byv-card:hover .byv-play{background:rgba(232,69,60,0.9);}',
      '.byv-play:after{content:"";width:0;height:0;border-top:9px solid transparent;border-bottom:9px solid transparent;border-left:15px solid #fff;margin-left:3px;}',
      '.byv-card.byv-playing .byv-play{opacity:0;}',
      '.byv-source{position:absolute;top:10px;left:10px;z-index:5;background:rgba(0,0,0,0.5);backdrop-filter:blur(8px);color:#fff;padding:3px 10px;border-radius:10px;font-size:10px;font-weight:600;}',
      '.byv-bottom{position:absolute;bottom:0;left:0;right:0;padding:14px;background:linear-gradient(transparent,rgba(0,0,0,0.85));z-index:3;}',
      '.byv-title{font-size:13px;color:#fff;font-weight:600;margin-bottom:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.byv-tag{display:flex;align-items:center;gap:8px;background:rgba(255,255,255,0.1);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:8px 10px;margin-top:6px;text-decoration:none;color:#fff;font-size:12px;transition:background 0.2s;}',
      '.byv-tag:hover{background:rgba(255,255,255,0.2);}',
      '.byv-tag img{width:36px;height:36px;border-radius:8px;object-fit:cover;flex-shrink:0;}',
      '.byv-tag-name{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;}',
      '.byv-tag-price{color:rgba(255,255,255,0.7);font-size:11px;}',
      '.byv-tag-cart{background:#E8453C;color:#fff;border:none;padding:5px 12px;border-radius:7px;font-size:10px;font-weight:700;cursor:pointer;white-space:nowrap;}',
      '.byv-grid{display:grid;grid-template-rows:repeat(2,auto);grid-auto-flow:column;grid-auto-columns:minmax(230px,250px);gap:14px;padding:8px 0;overflow-x:auto;overflow-y:hidden;max-height:560px;scrollbar-width:none;}',
      '.byv-grid::-webkit-scrollbar{display:none}',
      '.byv-grid .byv-card{width:100%;max-width:none;}',
      '.byv-inline{display:flex;flex-direction:column;gap:16px;align-items:center;padding:8px 0;}',
      '.byv-inline .byv-card{width:100%;max-width:380px;}',
      '.byv-float{position:fixed;bottom:20px;right:20px;width:170px;height:302px;z-index:2147483000;border-radius:14px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,0.35);cursor:pointer;background:#000;}',
      '.byv-float video,.byv-float img{width:100%;height:100%;object-fit:cover;display:block;}',
      '.byv-float-close{position:absolute;top:4px;right:4px;z-index:2;background:rgba(0,0,0,0.55);color:#fff;border:none;width:22px;height:22px;border-radius:50%;font-size:12px;cursor:pointer;line-height:1;display:flex;align-items:center;justify-content:center;}',
      '.byv-float-play{position:absolute;bottom:8px;left:8px;background:rgba(232,69,60,0.92);color:#fff;font-size:11px;font-weight:700;padding:4px 12px;border-radius:8px;}',
      '.byv-stories{display:flex;gap:16px;overflow-x:auto;padding:8px 0;scrollbar-width:none;}',
      '.byv-stories::-webkit-scrollbar{display:none}',
      '.byv-story{flex:0 0 96px;text-align:center;cursor:pointer;}',
      '.byv-story-ring{width:88px;height:88px;border-radius:50%;background:linear-gradient(135deg,#E8453C,#ff6b5e);padding:3px;margin:0 auto 6px;}',
      '.byv-story-ring img{width:100%;height:100%;border-radius:50%;object-fit:cover;border:2px solid #fff;}',
      '.byv-story-name{font-size:11px;color:#333;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.byv-modal{position:fixed;inset:0;background:rgba(0,0,0,0.92);z-index:2147483001;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(8px);}',
      '.byv-modal-inner{width:100%;max-width:440px;max-height:92vh;position:relative;overflow-y:auto;overflow-x:hidden;padding-bottom:6px;}',
      '.byv-modal-close{position:absolute;top:6px;right:6px;color:#fff;font-size:20px;cursor:pointer;background:rgba(0,0,0,0.55);border:none;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;z-index:12;}',
      '.byv-modal video,.byv-modal iframe{display:block;margin:0 auto;height:62vh;max-height:62vh;width:auto;max-width:100%;aspect-ratio:9/16;border-radius:20px;background:#000;border:none;}',
      '.byv-modal-poster{width:100%;aspect-ratio:9/16;border-radius:20px;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden;}',
      '.byv-modal-poster img{width:100%;height:100%;object-fit:cover;}',
      '.byv-modal-tags{margin-top:14px;}',
      '.byv-modal-heading{color:#fff;font-size:15px;font-weight:700;margin:6px 0 10px;opacity:0.95;}',
      '.byv-modal-tag{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,0.08);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,0.1);border-radius:12px;padding:10px 14px;margin-bottom:8px;text-decoration:none;color:#fff;font-size:13px;transition:background 0.2s;}',
      '.byv-modal-tag:hover{background:rgba(255,255,255,0.15);}',
      '.byv-modal-tag img{width:44px;height:44px;border-radius:8px;object-fit:cover;}',
      '.byv-modal-tag-info{flex:1;}',
      '.byv-modal-tag-title{font-weight:600;}',
      '.byv-modal-tag-price{color:rgba(255,255,255,0.6);font-size:12px;}',
      '.byv-modal-tag-btn{background:#E8453C;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;}',
      '.byv-nav-btn{position:absolute;top:31vh;transform:translateY(-50%);background:rgba(0,0,0,0.55);border:none;color:#fff;width:36px;height:36px;border-radius:50%;cursor:pointer;font-size:18px;z-index:10;}',
      '.byv-nav-prev{left:6px;}',
      '.byv-nav-next{right:6px;}',
      // Inline playback
      '.byv-card.byv-inline-card.byv-playing .byv-play{opacity:0;}',
      '.byv-card.byv-inline-card.byv-paused .byv-play{opacity:1;}',
      '.byv-card.byv-inline-card.byv-playing .byv-source{opacity:0;transition:opacity .3s;}',
      '.byv-ctrl{position:absolute;top:10px;z-index:6;width:34px;height:34px;padding:0;border-radius:50%;border:none;background:rgba(0,0,0,0.55);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;}',
      '.byv-ctrl:hover{background:rgba(0,0,0,0.75);}',
      '.byv-ctrl:focus-visible{outline:3px solid #5B5BD6;outline-offset:2px;}',
      '.byv-ctrl svg{width:18px;height:18px;display:block;pointer-events:none;}',
      '.byv-sound{right:10px;}',
      '.byv-expand{right:50px;}',
      '.byv-progress{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,0.25);z-index:4;pointer-events:none;}',
      '.byv-progress i{display:block;height:100%;width:0;background:#fff;}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  // ── Media helpers ───────────────────────────

  function mediaProxy(videoId, type) {
    return API_BASE + '/api/media?id=' + encodeURIComponent(String(videoId)) + '&type=' + type;
  }

  function getDirectVideoSrc(v) {
    if (v.platform === 'INSTAGRAM' && v.id) return mediaProxy(v.id, 'video');
    var url = String(v.videoUrl || '');
    if (url && url.indexOf('instagram.com/p/') === -1 && url.indexOf('youtube.com') === -1) return mediaSrc(url);
    return '';
  }

  function getThumbSrc(v) {
    if (v.platform === 'INSTAGRAM' && v.id) return mediaProxy(v.id, 'thumb');
    return mediaSrc(v.thumbnailUrl);
  }

  function isHls(src) {
    try {
      return /\.m3u8$/i.test(new URL(src).pathname);
    } catch (e) {
      return false;
    }
  }

  /** The bundled hls.js, loaded once and only when it is needed. */
  function loadHlsLib() {
    if (window.Hls && typeof window.Hls.isSupported === 'function') return Promise.resolve(window.Hls);
    if (hlsLibPromise) return hlsLibPromise;
    var url = safeUrl(CFG.hlsUrl);
    if (!url) return Promise.reject(new Error('hls.js unavailable'));
    hlsLibPromise = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.onload = function () {
        if (window.Hls && typeof window.Hls.isSupported === 'function') resolve(window.Hls);
        else reject(new Error('hls.js unavailable'));
      };
      script.onerror = function () {
        hlsLibPromise = null;
        reject(new Error('hls.js failed to load'));
      };
      (document.head || document.documentElement).appendChild(script);
    });
    return hlsLibPromise;
  }

  function reportFail(video) {
    if (typeof video._byvOnFail === 'function') video._byvOnFail();
  }

  /**
   * Point a <video> at a source and own its error handling.
   *
   * MP4 / WebM are set directly. An HLS playlist plays natively where the
   * browser offers it (Safari, iOS); some browsers claim native HLS but cannot
   * parse every stream, so a native failure switches to hls.js once. Browsers
   * without native HLS use hls.js straight away.
   *
   * Resolves true once a source is attached, false when this browser cannot
   * play it. Later problems call video._byvOnFail(); a successful switch to
   * hls.js calls video._byvOnRecover() so the caller can resume playback.
   */
  function attachSource(video, src) {
    if (!isHls(src)) {
      video.addEventListener('error', function () { reportFail(video); });
      video.setAttribute('src', src);
      return Promise.resolve(true);
    }
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      var onNativeError = function () {
        video.removeEventListener('error', onNativeError);
        video.removeAttribute('src');
        try { video.load(); } catch (e) {}
        attachHlsJs(video, src).then(function (ok) {
          if (!ok) reportFail(video);
          else if (typeof video._byvOnRecover === 'function') video._byvOnRecover();
        });
      };
      video.addEventListener('error', onNativeError);
      video.setAttribute('src', src);
      return Promise.resolve(true);
    }
    return attachHlsJs(video, src);
  }

  function attachHlsJs(video, src) {
    return loadHlsLib().then(function (Hls) {
      if (!Hls.isSupported() || !video.isConnected) return false;
      var hls = new Hls({
        // Small cards fetch a small rendition; keep only a short buffer.
        capLevelToPlayerSize: true,
        maxBufferLength: 12,
        maxMaxBufferLength: 30
      });
      video._byvHls = hls;
      hls.on(Hls.Events.ERROR, function (evt, data) {
        if (!data || !data.fatal) return;
        detachSource(video);
        reportFail(video);
      });
      hls.loadSource(src);
      hls.attachMedia(video);
      return true;
    }).catch(function () {
      return false;
    });
  }

  function detachSource(video) {
    if (!video) return;
    if (video._byvHls) {
      try { video._byvHls.destroy(); } catch (e) {}
      video._byvHls = null;
    }
  }

  /** play() without unhandled rejections. Resolves true when playback started. */
  function playQuietly(video) {
    video._byvBlocked = false;
    try {
      var p = video.play();
      if (p && typeof p.then === 'function') {
        return p.then(function () { return true; }, function (err) {
          // NotAllowedError = the browser refused autoplay. An AbortError only
          // means a pause() (e.g. scrolled away) won the race, which is fine.
          video._byvBlocked = !!(err && err.name === 'NotAllowedError');
          return false;
        });
      }
    } catch (e) {
      return Promise.resolve(false);
    }
    return Promise.resolve(true);
  }

  function svgIcon(paths) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    paths.forEach(function (d) {
      var path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      svg.appendChild(path);
    });
    return svg;
  }

  var ICON_MUTED = ['M11 5 6 9H2v6h4l5 4V5z', 'M23 9l-6 6', 'M17 9l6 6'];
  var ICON_SOUND = ['M11 5 6 9H2v6h4l5 4V5z', 'M15.54 8.46a5 5 0 0 1 0 7.07', 'M19.07 4.93a10 10 0 0 1 0 14.14'];
  var ICON_EXPAND = ['M15 3h6v6', 'M9 21H3v-6', 'M21 3l-7 7', 'M3 21l7-7'];

  function getPlatformLabel(v) {
    if (v.platform === 'YOUTUBE') return 'YouTube';
    if (v.platform === 'INSTAGRAM') return 'Instagram';
    if (v.platform === 'TIKTOK') return 'TikTok';
    return '';
  }

  // ── Rendering ───────────────────────────────

  /** A clickable block that also works from the keyboard. */
  function pressable(node, label, onPress) {
    node.setAttribute('role', 'button');
    node.setAttribute('tabindex', '0');
    node.setAttribute('aria-label', label);
    node.addEventListener('click', onPress);
    node.addEventListener('keydown', function (e) {
      if (e.target !== node || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      onPress();
    });
  }

  function playLabel(video) {
    var title = String((video && video.title) || '').trim();
    return t('playVideo', 'Play video') + (title ? ': ' + title : '');
  }

  function productLink(tag, className, videoId, ctx) {
    var link = el('a', className);
    var href = safeUrl(tag.productUrl);
    if (href) {
      link.setAttribute('href', href);
      link.setAttribute('target', '_top');
    }
    link.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!href) { e.preventDefault(); return; }
      track(ctx, 'TAG_CLICK', videoId || null, { productId: tag.shopifyProductId ? String(tag.shopifyProductId) : null });
    });
    return link;
  }

  function createCard(video, idx, ctx) {
    var card = el('div', 'byv-card');
    card.setAttribute('data-idx', String(idx));

    var thumb = el('div', 'byv-thumb');
    thumb.appendChild(image(getThumbSrc(video)));
    card.appendChild(thumb);
    card.appendChild(el('div', 'byv-play'));

    var platform = getPlatformLabel(video);
    if (platform) card.appendChild(el('div', 'byv-source', platform));

    var bottom = el('div', 'byv-bottom');
    bottom.appendChild(el('div', 'byv-title', video.title || ''));

    var tags = visibleTags(video.tags, ctx);
    if (tags.length) {
      var tag = tags[0];
      var link = productLink(tag, 'byv-tag', video.id, ctx);
      var tagImage = mediaSrc(tag.productImage);
      if (tagImage) link.appendChild(image(tagImage));
      link.appendChild(el('span', 'byv-tag-name', tag.productTitle || ''));
      if (tag.productPrice) link.appendChild(el('span', 'byv-tag-price', tag.productPrice));
      link.appendChild(el('span', 'byv-tag-cart', t('shop', 'Shop')));
      bottom.appendChild(link);
    }

    card.appendChild(bottom);
    return card;
  }

  function attachHoverPreview(card, video) {
    var videoSrc = getDirectVideoSrc(video);
    if (!videoSrc) return;

    var videoEl = null;
    var ready = null;
    var hovering = false;
    var thumb = card.querySelector('.byv-thumb');

    // The preview video is created on the first hover, so a page with twenty
    // cards downloads thumbnails only.
    card.addEventListener('mouseenter', function () {
      hovering = true;
      if (!videoEl) {
        videoEl = document.createElement('video');
        videoEl.muted = true;
        videoEl.loop = true;
        videoEl.playsInline = true;
        videoEl.preload = 'metadata';
        videoEl.setAttribute('muted', '');
        videoEl.setAttribute('playsinline', '');
        card.insertBefore(videoEl, card.firstChild);
        videoEl._byvOnRecover = function () { if (hovering) playQuietly(videoEl); };
        ready = attachSource(videoEl, videoSrc);
      }
      ready.then(function (ok) {
        if (!ok || !hovering) return;
        playQuietly(videoEl).then(function (played) {
          if (!played || !hovering) return;
          if (thumb) thumb.style.opacity = '0';
          card.classList.add('byv-playing');
        });
      });
    });
    card.addEventListener('mouseleave', function () {
      hovering = false;
      if (!videoEl) return;
      videoEl.pause();
      try { videoEl.currentTime = 0; } catch (e) {}
      if (thumb) thumb.style.opacity = '1';
      card.classList.remove('byv-playing');
    });
  }

  // ── Inline playback ─────────────────────────

  function autoplayAllowed() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    } catch (e) {}
    var conn = navigator.connection;
    return !(conn && conn.saveData);
  }

  function modalIsOpen() {
    return !!document.querySelector('.byv-modal');
  }

  function setSound(state, on) {
    var video = state.video;
    if (video) {
      video.muted = !on;
      if (on) video.removeAttribute('muted');
      else video.setAttribute('muted', '');
    }
    state.soundOn = !!on;
    var btn = state.soundBtn;
    while (btn.firstChild) btn.removeChild(btn.firstChild);
    btn.appendChild(svgIcon(on ? ICON_SOUND : ICON_MUTED));
    var label = on ? t('soundOff', 'Turn sound off') : t('soundOn', 'Turn sound on');
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) {
      // Only one card plays sound at a time.
      inlineCards.forEach(function (other) {
        if (other !== state && other.soundOn) setSound(other, false);
      });
    }
  }

  function ensureInlineVideo(state) {
    if (state.video) return state.ready;
    var video = document.createElement('video');
    video.className = 'byv-inline-video';
    // Muted unless the shopper already asked for sound (first tap creates the video).
    video.muted = !state.soundOn;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'metadata';
    if (!state.soundOn) video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('tabindex', '-1');
    video.setAttribute('aria-hidden', 'true');
    state.video = video;
    state.card.insertBefore(video, state.card.firstChild);

    video.addEventListener('playing', function () {
      if (state.thumb) state.thumb.style.opacity = '0';
      state.card.classList.add('byv-playing');
      state.card.classList.remove('byv-paused');
    });
    video.addEventListener('pause', function () {
      state.card.classList.remove('byv-playing');
      if (state.userPaused) state.card.classList.add('byv-paused');
    });
    video.addEventListener('timeupdate', function () {
      if (video.duration > 0 && isFinite(video.duration)) {
        state.bar.style.width = Math.min(100, (video.currentTime / video.duration) * 100) + '%';
      }
    });
    video._byvOnFail = function () { inlineFailed(state); };
    video._byvOnRecover = function () { playInline(state); };

    state.ready = attachSource(video, state.src).then(function (ok) {
      if (!ok) inlineFailed(state);
      return ok;
    });
    return state.ready;
  }

  /** This browser cannot play the file: show the poster, open the pop-up on tap. */
  function inlineFailed(state) {
    if (state.failed) return;
    state.failed = true;
    if (state.video) {
      detachSource(state.video);
      try { state.video.pause(); } catch (e) {}
      if (state.video.parentNode) state.video.parentNode.removeChild(state.video);
      state.video = null;
    }
    if (state.thumb) state.thumb.style.opacity = '1';
    state.card.classList.remove('byv-playing', 'byv-paused');
    if (state.soundBtn.parentNode) state.soundBtn.parentNode.removeChild(state.soundBtn);
    if (state.progress.parentNode) state.progress.parentNode.removeChild(state.progress);
  }

  function playInline(state) {
    if (state.failed) return;
    ensureInlineVideo(state).then(function (ok) {
      if (!ok || !state.video) return;
      // Something may have changed while the source was attaching.
      if (state.userPaused || modalIsOpen() || document.hidden) return;
      if (!state.inView && !state.soundOn) return;
      var video = state.video;
      playQuietly(video).then(function (played) {
        // Autoplay was refused (e.g. low-power mode): show the play button.
        if (!played && video._byvBlocked && video.paused) state.card.classList.add('byv-paused');
      });
    });
  }

  function pauseInline(state) {
    if (state.video && !state.video.paused) state.video.pause();
  }

  /** Resume every card that is on screen and was not paused by the shopper. */
  function resumeVisibleInline() {
    if (modalIsOpen() || document.hidden || !autoplayAllowed()) return;
    inlineCards.forEach(function (s) {
      if (s.inView && !s.userPaused && s.card.isConnected) playInline(s);
    });
  }

  function markUserPlay(state) {
    if (state.tracked) return;
    state.tracked = true;
    if (state.videoData && state.videoData.id) track(state.ctx, 'VIDEO_PLAY', state.videoData.id);
  }

  function onInlineTap(state) {
    if (state.failed) {
      state.openPopup();
      return;
    }
    var video = state.video;
    if (!video || video.paused) {
      // Start (or resume) with sound: the shopper asked for it.
      state.userPaused = false;
      setSound(state, true);
      markUserPlay(state);
      playInline(state);
    } else if (!state.soundOn) {
      setSound(state, true);
      markUserPlay(state);
    } else {
      state.userPaused = true;
      video.pause();
    }
  }

  var waitingForLoad = false;
  function waitForPageLoad() {
    if (waitingForLoad) return;
    waitingForLoad = true;
    window.addEventListener('load', function () {
      waitingForLoad = false;
      resumeVisibleInline();
    });
  }

  function getInlineObserver() {
    if (inlineObserver || typeof window.IntersectionObserver !== 'function') return inlineObserver;
    inlineObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var state = entry.target._byvInline;
        if (!state) return;
        state.inView = entry.isIntersecting && entry.intersectionRatio >= 0.5;
        if (state.inView) {
          if (state.userPaused || !autoplayAllowed() || modalIsOpen() || document.hidden) return;
          // Let the page finish loading before any video competes with it.
          if (document.readyState === 'complete') playInline(state);
          else waitForPageLoad();
        } else {
          // Off screen: stop, and never come back with the sound on.
          pauseInline(state);
          if (state.soundOn) setSound(state, false);
        }
      });
    }, { threshold: [0, 0.5, 0.75] });
    return inlineObserver;
  }

  /** Turn a card into an inline player. Returns false when it cannot play inline. */
  function setupInlineCard(card, video, openPopup, ctx) {
    var src = getDirectVideoSrc(video);
    if (!src) return false;

    card.classList.add('byv-inline-card');
    var state = {
      card: card,
      videoData: video,
      ctx: ctx,
      src: src,
      thumb: card.querySelector('.byv-thumb'),
      video: null,
      ready: null,
      inView: false,
      userPaused: false,
      soundOn: false,
      failed: false,
      tracked: false,
      openPopup: openPopup
    };

    var soundBtn = el('button', 'byv-ctrl byv-sound');
    soundBtn.setAttribute('type', 'button');
    state.soundBtn = soundBtn;
    setSound(state, false);
    soundBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (state.soundOn) {
        setSound(state, false);
        return;
      }
      state.userPaused = false;
      setSound(state, true);
      markUserPlay(state);
      playInline(state);
    });

    var expandBtn = el('button', 'byv-ctrl byv-expand');
    expandBtn.setAttribute('type', 'button');
    expandBtn.setAttribute('aria-label', t('expand', 'Open player'));
    expandBtn.setAttribute('title', t('expand', 'Open player'));
    expandBtn.appendChild(svgIcon(ICON_EXPAND));
    expandBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      openPopup();
    });

    var progress = el('div', 'byv-progress');
    var bar = document.createElement('i');
    progress.appendChild(bar);
    state.progress = progress;
    state.bar = bar;

    card.appendChild(soundBtn);
    card.appendChild(expandBtn);
    card.appendChild(progress);
    card._byvInline = state;
    inlineCards.push(state);

    pressable(card, playLabel(video), function () { onInlineTap(state); });

    var observer = getInlineObserver();
    if (observer) observer.observe(card);
    return true;
  }

  /** A container is being re-rendered: drop its old players. */
  function forgetInlineCards(container) {
    inlineCards = inlineCards.filter(function (state) {
      if (!container.contains(state.card)) return true;
      if (inlineObserver) inlineObserver.unobserve(state.card);
      if (state.video) {
        try { state.video.pause(); } catch (e) {}
        detachSource(state.video);
      }
      state.card._byvInline = null;
      return false;
    });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      inlineCards.forEach(pauseInline);
      var floats = document.querySelectorAll('.byv-float video');
      for (var i = 0; i < floats.length; i++) floats[i].pause();
    } else {
      resumeVisibleInline();
      var again = document.querySelectorAll('.byv-float video');
      for (var j = 0; j < again.length; j++) playQuietly(again[j]);
    }
  });

  function renderWidget(container, videos, layout, ctx, playback) {
    injectStyles();
    forgetInlineCards(container);
    while (container.firstChild) container.removeChild(container.firstChild);

    if (!videos.length) {
      hideEmpty(container);
      return;
    }

    layout = normalizeLayout(layout);
    var isProductContext = !!container.getAttribute('data-byvano-product');
    var isSingle = videos.length === 1;

    // Floating: a sticky video bubble in the corner of the page. Click opens the player.
    if (layout === 'floating') {
      var existingFloat = document.querySelector('.byv-float');
      if (existingFloat && existingFloat.parentNode) existingFloat.parentNode.removeChild(existingFloat);

      var first = videos[0];
      var floatSrc = getDirectVideoSrc(first);
      var bubble = el('div', 'byv-float');

      var closeBtn = el('button', 'byv-float-close', '✕');
      closeBtn.setAttribute('type', 'button');
      closeBtn.setAttribute('aria-label', t('close', 'Close'));
      bubble.appendChild(closeBtn);

      if (floatSrc) {
        var floatVideo = document.createElement('video');
        floatVideo.muted = true;
        floatVideo.loop = true;
        floatVideo.autoplay = true;
        floatVideo.playsInline = true;
        floatVideo.setAttribute('muted', '');
        floatVideo.setAttribute('playsinline', '');
        bubble.appendChild(floatVideo);
        floatVideo._byvOnRecover = function () { if (!document.hidden) playQuietly(floatVideo); };
        attachSource(floatVideo, floatSrc).then(function (ok) {
          if (ok && !document.hidden) playQuietly(floatVideo);
        });
      } else {
        bubble.appendChild(image(getThumbSrc(first)));
      }

      bubble.appendChild(el('span', 'byv-float-play', '▶ ' + t('shop', 'Shop')));

      closeBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (bubble.parentNode) bubble.parentNode.removeChild(bubble);
      });
      pressable(bubble, playLabel(first), function () { openModal(videos, 0, ctx); });

      document.body.appendChild(bubble);
      videos.forEach(function (v) { if (v && v.id) track(ctx, 'VIDEO_VIEW', v.id); });
      return;
    }

    var wrapper = el('div', 'byv-widget');
    if (isSingle) wrapper.classList.add('byv-single');
    if (isSingle && isProductContext) wrapper.classList.add('byv-single-product');

    var list;
    if (layout === 'stories') {
      list = el('div', 'byv-stories');
      videos.forEach(function (v, i) {
        var story = el('div', 'byv-story');
        story.setAttribute('data-idx', String(i));
        var ring = el('div', 'byv-story-ring');
        ring.appendChild(image(getThumbSrc(v)));
        story.appendChild(ring);
        story.appendChild(el('div', 'byv-story-name', String(v.title || '').slice(0, 14)));
        pressable(story, playLabel(v), function () { openModal(videos, i, ctx); });
        list.appendChild(story);
      });
    } else {
      list = el('div', layout === 'grid' ? 'byv-grid' : layout === 'inline' ? 'byv-inline' : 'byv-carousel');
      videos.forEach(function (v, i) {
        var card = createCard(v, i, ctx);
        var openPopup = function () { openModal(videos, i, ctx); };
        // Inline playback needs a playable file; embeds (YouTube, TikTok)
        // keep the pop-up player.
        if (playback !== 'inline' || !setupInlineCard(card, v, openPopup, ctx)) {
          attachHoverPreview(card, v);
          // Product links stop propagation themselves, so this only fires for the card.
          pressable(card, playLabel(v), openPopup);
        }
        list.appendChild(card);
      });
    }

    wrapper.appendChild(list);
    container.appendChild(wrapper);

    // One impression per video shown (only sent when analytics is enabled).
    videos.forEach(function (v) { if (v && v.id) track(ctx, 'VIDEO_VIEW', v.id); });
  }

  // ── Modal player ────────────────────────────

  function removeModal() {
    var existing = document.querySelector('.byv-modal');
    if (!existing) return;
    var players = existing.querySelectorAll('video');
    for (var i = 0; i < players.length; i++) {
      try { players[i].pause(); } catch (e) {}
      detachSource(players[i]);
    }
    if (existing.parentNode) existing.parentNode.removeChild(existing);
  }

  function closeModal() {
    removeModal();
    if (modalReturnFocus && document.body.contains(modalReturnFocus)) modalReturnFocus.focus();
    modalReturnFocus = null;
    resumeVisibleInline();
  }

  function openModal(videos, idx, ctx) {
    // The pop-up player takes over: inline cards stop and lose their sound.
    inlineCards.forEach(function (state) {
      pauseInline(state);
      if (state.soundOn) setSound(state, false);
    });
    currentModalVideos = videos;
    currentModalIdx = idx;
    modalContext = ctx || NO_CONTEXT;
    modalReturnFocus = document.activeElement;
    var v = videos[idx];
    if (v && v.id) track(modalContext, 'VIDEO_PLAY', v.id);
    renderModal();
  }

  function navModal(dir) {
    if (!currentModalVideos.length) return;
    currentModalIdx = (currentModalIdx + dir + currentModalVideos.length) % currentModalVideos.length;
    var v = currentModalVideos[currentModalIdx];
    if (v && v.id) track(modalContext, 'VIDEO_PLAY', v.id);
    renderModal();
  }

  function modalPlayer(video) {
    var directSrc = getDirectVideoSrc(video);
    var ytId = video.platform === 'YOUTUBE' ? youtubeId(video.platformVideoId) : '';
    var embed = safeEmbedUrl(video.embedUrl);
    var frame;

    if (directSrc) {
      var player = document.createElement('video');
      player.controls = true;
      player.autoplay = true;
      player.playsInline = true;
      player.setAttribute('playsinline', '');
      // A file that cannot play shows its poster instead of a black box.
      player._byvOnFail = function () { showModalPoster(player, video); };
      player._byvOnRecover = function () { playQuietly(player); };
      if (isHls(directSrc)) {
        // hls.js needs the element in the page; attach on the next tick.
        setTimeout(function () {
          attachSource(player, directSrc).then(function (ok) {
            if (!ok) showModalPoster(player, video);
            else playQuietly(player);
          });
        }, 0);
      } else {
        attachSource(player, directSrc);
      }
      return player;
    }

    if (ytId || embed) {
      frame = document.createElement('iframe');
      frame.setAttribute('src', ytId ? 'https://www.youtube.com/embed/' + ytId + '?autoplay=1' : embed);
      frame.setAttribute('allowfullscreen', '');
      frame.setAttribute('allow', 'autoplay; encrypted-media');
      frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      frame.setAttribute('title', String(video.title || ''));
      return frame;
    }

    var poster = el('div', 'byv-modal-poster');
    var thumb = getThumbSrc(video);
    if (thumb) poster.appendChild(image(thumb));
    return poster;
  }

  /** The stream cannot play here: swap the player for the poster image. */
  function showModalPoster(player, video) {
    if (!player.parentNode) return;
    var poster = el('div', 'byv-modal-poster');
    var thumb = getThumbSrc(video);
    if (thumb) poster.appendChild(image(thumb));
    player.parentNode.replaceChild(poster, player);
  }

  function renderModal() {
    removeModal();

    var video = currentModalVideos[currentModalIdx];
    if (!video) return;

    var tags = visibleTags(video.tags, modalContext);
    var modal = el('div', 'byv-modal');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', String(video.title || t('playVideo', 'Play video')));
    var inner = el('div', 'byv-modal-inner');

    var closeBtn = el('button', 'byv-modal-close', '✕');
    closeBtn.setAttribute('type', 'button');
    closeBtn.setAttribute('aria-label', t('close', 'Close'));
    closeBtn.addEventListener('click', closeModal);
    inner.appendChild(closeBtn);

    if (currentModalVideos.length > 1) {
      var prev = el('button', 'byv-nav-btn byv-nav-prev', '‹');
      prev.setAttribute('type', 'button');
      prev.setAttribute('aria-label', t('previous', 'Previous video'));
      prev.addEventListener('click', function () { navModal(-1); });
      inner.appendChild(prev);

      var next = el('button', 'byv-nav-btn byv-nav-next', '›');
      next.setAttribute('type', 'button');
      next.setAttribute('aria-label', t('next', 'Next video'));
      next.addEventListener('click', function () { navModal(1); });
      inner.appendChild(next);
    }

    inner.appendChild(modalPlayer(video));

    var tagBox = el('div', 'byv-modal-tags');
    if (tags.length) {
      tagBox.appendChild(el(
        'div',
        'byv-modal-heading',
        modalContext.productId ? t('completeTheLook', 'Complete the look') : t('shopThisVideo', 'Shop this video')
      ));
    }
    tags.forEach(function (tag) {
      var link = productLink(tag, 'byv-modal-tag', video.id, modalContext);
      var tagImage = mediaSrc(tag.productImage);
      if (tagImage) link.appendChild(image(tagImage));
      var info = el('div', 'byv-modal-tag-info');
      info.appendChild(el('div', 'byv-modal-tag-title', tag.productTitle || ''));
      if (tag.productPrice) info.appendChild(el('div', 'byv-modal-tag-price', tag.productPrice));
      link.appendChild(info);
      link.appendChild(el('span', 'byv-modal-tag-btn', t('viewProduct', 'View product')));
      tagBox.appendChild(link);
    });
    inner.appendChild(tagBox);

    modal.appendChild(inner);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
    document.body.appendChild(modal);
    closeBtn.focus();
  }

  document.addEventListener('keydown', function (e) {
    var open = document.querySelector('.byv-modal');
    if (!open) return;
    if (e.key === 'Tab') {
      var items = open.querySelectorAll('button, a[href], video, iframe');
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    if (e.key === 'Escape') closeModal();
    if (e.key === 'ArrowRight') navModal(1);
    if (e.key === 'ArrowLeft') navModal(-1);
  });

  // Public API, e.g. for page builders that insert a container after load.
  window.ByvanoWidget = {
    init: function (opts) {
      if (!opts || !opts.widgetId) { init(); return; }
      var container = opts.containerId ? document.getElementById(opts.containerId) : null;
      if (!container) return;
      container.removeAttribute('data-byvano-loaded');
      container.setAttribute('data-byvano-widget', String(opts.widgetId));
      if (opts.layout) container.setAttribute('data-byvano-layout', String(opts.layout));
      if (opts.playback) container.setAttribute('data-byvano-playback', normalizePlayback(opts.playback));
      loadWidget(container);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
