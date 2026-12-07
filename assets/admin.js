(function ($) {
    'use strict';

    var T = (window.byvanoAdmin && byvanoAdmin.i18n) || {};

    function t(key, fallback) {
        return T[key] || fallback || key;
    }

    // ── State ──────────────────────────────────
    var state = {
        connections: [],
        videos: [],
        widgets: [],
        tags: [],
        overview: null,
        selectedVideoId: null,
        videoFilter: 'all',
        tagFilter: 'all',
        analyticsPeriod: 30,
        analyticsData: null,
        widgetType: 'CAROUSEL',
        widgetPlacement: 'HOMEPAGE',
        selectedVideoIds: [],
        uploadFile: null,
        uploadXhr: null,
        products: [],
        productPage: 1,
        productHasMore: false,
        productSearch: '',
        productMode: 'title',
        productLoading: false,
        pendingDisconnect: null,
        pendingDeleteWidget: null,
        videoLimit: null,
        plan: 'FREE',
        openVideoId: null,
        editingWidgetId: null,
        widgetVideoMeta: {},
        catalog: { page: 1, pages: 1, query: '', mode: 'title', loading: false },
        connectionsLoaded: false,
        connectionsError: '',
        currentHash: null
    };

    var VALID_TABS = ['overview', 'connect', 'videos', 'tagging', 'products', 'widgets', 'scheduler', 'analytics', 'settings'];

    // Plan & billing, Diagnostics, Help and Demo store are sections of the
    // Settings tab. Their old tab ids / hashes (#billing, #diagnostics, #help,
    // #demo) keep working: switchTab() opens Settings on that section.
    var SETTINGS_SECTIONS = ['general', 'billing', 'diagnostics', 'help', 'demo'];

    // What each network can be connected for.
    var NETWORKS = [
        { id: 'instagram', name: 'Instagram', imports: true, publishes: true },
        { id: 'facebook', name: 'Facebook', imports: false, publishes: true },
        { id: 'youtube', name: 'YouTube', imports: true, publishes: true },
        { id: 'tiktok', name: 'TikTok', imports: true, publishes: true, webConnect: true },
        { id: 'linkedin', name: 'LinkedIn', imports: false, publishes: true },
        // Connected on byvano.com; listed here once the account has them.
        { id: 'telegram', name: 'Telegram', imports: false, publishes: true, webConnect: true, ifConnected: true },
        { id: 'twitter', name: 'X', imports: false, publishes: true, webConnect: true, ifConnected: true },
        { id: 'pinterest', name: 'Pinterest', imports: false, publishes: true, webConnect: true, ifConnected: true },
        { id: 'snapchat', name: 'Snapchat', imports: false, publishes: true, webConnect: true, ifConnected: true }
    ];

    // Plan line-up shown for orientation. Prices are not hard-coded here:
    // the pricing page on byvano.com is the single source of truth.
    var PLAN_CATALOG = [
        { id: 'FREE', name: t('planFreeName', 'Free'), desc: t('planFreeDesc', 'Unlimited videos, 3 social accounts and 50 scheduled posts a month') },
        { id: 'ADDONS', name: t('planAddonsName', 'Add-ons'), desc: t('planAddonsDesc', 'Pick only what you need.') },
        { id: 'ENTERPRISE', name: t('planEnterpriseName', 'Enterprise'), desc: t('planEnterpriseDesc', 'Custom integrations, dedicated manager') }
    ];

    // ── Helpers ────────────────────────────────
    function ajax(action, data, callback) {
        data = data || {};
        data.action = action;
        data.nonce = byvanoAdmin.nonce;
        $.post(byvanoAdmin.ajaxUrl, data, function (res) {
            if (callback) callback(res);
        }).fail(function (xhr) {
            if (callback) callback({ success: false, data: { message: sessionGone(xhr) ? t('sessionExpired') : t('networkError') } });
        });
    }

    // admin-ajax answers -1 (403) for a stale nonce and 0 (400) when signed out.
    function sessionGone(xhr) {
        if (!xhr) return false;
        var body = $.trim(String(xhr.responseText || ''));
        return (xhr.status === 403 && body === '-1') || (xhr.status === 400 && body === '0');
    }

    // One confirmation dialog for every destructive action.
    function confirmBox(message, onYes, opts) {
        opts = opts || {};
        $('#byvano-confirm').remove();
        var back = document.activeElement;
        var box = $('<div class="byvano-modal-overlay" id="byvano-confirm" style="display:flex;"></div>');
        var modal = $('<div class="byvano-modal byvano-modal-sm" role="alertdialog" aria-modal="true" aria-describedby="byvano-confirm-text"></div>').appendTo(box);
        $('<p class="byvano-modal-text" id="byvano-confirm-text"></p>').text(message).appendTo(modal);
        var actions = $('<div class="byvano-form-actions"></div>').appendTo(modal);
        var no = $('<button type="button" class="byvano-btn byvano-btn-outline"></button>').text(t('cancel', 'Cancel')).appendTo(actions);
        var yes = $('<button type="button" class="byvano-btn"></button>').addClass(opts.danger ? 'byvano-btn-danger' : 'byvano-btn-primary')
            .text(opts.yes || t('confirm', 'Confirm')).appendTo(actions);
        function close() {
            $(document).off('keydown.byvconfirm');
            box.remove();
            if (back && document.body.contains(back) && back.focus) back.focus();
        }
        no.on('click', close);
        box.on('click', function (e) { if (e.target === box[0]) close(); });
        yes.on('click', function () { close(); onYes(); });
        $(document).on('keydown.byvconfirm', function (e) {
            if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); }
            if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === no[0] ? yes : no).trigger('focus'); }
        });
        $('#byvano-app').append(box);
        no.trigger('focus');
    }

    function errMsg(res) {
        return (res && res.data && res.data.message) || t('genericError');
    }

    function platformLabel(p) {
        return { YOUTUBE: 'YouTube', INSTAGRAM: 'Instagram', TIKTOK: 'TikTok', UPLOAD: t('uploaded', 'Uploaded') }[p] || p;
    }

    function escHtml(str) {
        if (str === null || typeof str === 'undefined') return '';
        var div = document.createElement('div');
        div.appendChild(document.createTextNode(String(str)));
        // Quotes are escaped as well, so the result is safe in element text
        // and inside a quoted attribute value alike.
        return div.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function escAttr(str) {
        return escHtml(str);
    }

    // Inline line icon. The path data comes from PHP (byvano_icon_paths()),
    // so the sidebar and the JS-rendered rows draw the same icons.
    var ICONS = (window.byvanoAdmin && byvanoAdmin.icons) || {};
    var GLYPHS = (window.byvanoAdmin && byvanoAdmin.glyphs) || {};

    function icon(name, size) {
        var d = ICONS[name];
        var px = size || 16;
        if (!d) return '';
        return '<svg class="byvano-icon" width="' + px + '" height="' + px + '" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
            + ' stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'
            + '<path d="' + escAttr(d) + '"></path></svg>';
    }

    // Square brand tile with the network glyph in white. size: xs | sm | md | lg.
    function platformTile(platform, size) {
        var key = String(platform || '').toLowerCase().replace(/[^a-z]/g, '');
        var d = GLYPHS[key];
        var px = { xs: 11, sm: 14, md: 18, lg: 24 }[size || 'md'] || 18;
        var inner = d
            ? '<svg width="' + px + '" height="' + px + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="' + escAttr(d) + '"></path></svg>'
            : icon(key === 'upload' ? 'upload' : 'video', px);
        return '<span class="byvano-ptile byvano-ptile-' + (size || 'md') + ' byvano-pf-' + (key || 'other') + '" aria-hidden="true">' + inner + '</span>';
    }

    // Status pill. tone: ok | warn | bad | neutral | sc | vc.
    function pill(tone, label, dot) {
        return '<span class="byvano-pill byvano-pill-' + tone + '">' + (dot ? '<i class="byvano-pill-dot"></i>' : '') + escHtml(label) + '</span>';
    }

    // Link to Settings → Plan & billing, shown next to plan-limit errors.
    function upgradeLink() {
        return ' <a href="#billing" class="byvano-upgrade-link">' + escHtml(t('planBilling', 'Plan & billing')) + '</a>';
    }

    function num(n) {
        return (Number(n) || 0).toLocaleString();
    }

    function sprintf1(template, value) {
        return String(template).replace('%s', value);
    }

    // Two-placeholder form for strings that use %1$s / %2$s.
    function sprintf2(template, a, b) {
        return String(template).replace('%1$s', a).replace('%2$s', b);
    }

    // Only http(s) URLs may be placed in an href or src that comes from
    // API data; anything else (javascript:, data:, …) becomes ''.
    function safeUrl(url) {
        var u = String(url || '').trim();
        if (!u) return '';
        if (u.indexOf('//') === 0) u = 'https:' + u;
        return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : '';
    }

    function cleanId(id) {
        return String(id === null || typeof id === 'undefined' ? '' : id).replace(/[^A-Za-z0-9_-]/g, '');
    }

    function statusLabel(status) {
        if (status === 'PUBLISHED') return t('statusPublished', 'Published');
        if (status === 'DRAFT') return t('statusDraft', 'Draft');
        return status;
    }

    // Hides developer placeholder names like "task1", matching the web dashboard.
    function videoTitle(v) {
        var raw = String((v && v.title) || '').trim();
        if (!raw || /^task\d+$/i.test(raw)) {
            if (v && v.platform === 'UPLOAD') return t('uploadedVideo', 'Uploaded video');
            if (v && v.platform === 'YOUTUBE') return t('youtubeVideo', 'YouTube video');
            if (v && v.platform === 'INSTAGRAM') return t('instagramReel', 'Instagram Reel');
            return t('video', 'Video');
        }
        return raw;
    }

    // The videos endpoint reports tagsCount; older payloads used a tags array.
    function tagCountOf(v) {
        if (typeof v.tagsCount === 'number') return v.tagsCount;
        return (v.tags && v.tags.length) || 0;
    }

    // The widgets endpoint returns the real number of videos as videoCount
    // (its preview array is capped at three thumbnails).
    function widgetVideoLabel(w) {
        if (typeof w.videoCount === 'number') return String(w.videoCount);
        return String((w.videos && w.videos.length) || (w.preview && w.preview.length) || 0);
    }

    function showMessage(container, msg, type) {
        var cls = type === 'error' ? 'byvano-status-error' : type === 'success' ? 'byvano-status-success' : 'byvano-status-loading';
        $(container).attr('class', 'byvano-status ' + cls).html(msg);
    }

    function notify(message, type) {
        var host = $('#byvano-toasts');
        if (!host.length) {
            host = $('<div id="byvano-toasts" class="byvano-toasts" aria-live="polite"></div>').appendTo('#byvano-app');
        }
        var toast = $('<div class="byvano-toast byvano-toast-' + (type || 'info') + '"></div>').text(message);
        host.append(toast);
        setTimeout(function () {
            toast.addClass('byvano-toast-out');
            setTimeout(function () { toast.remove(); }, 300);
        }, 4000);
    }

    function fmtDate(iso) {
        if (!iso) return '—';
        var d = new Date(iso);
        if (isNaN(d.getTime())) return '—';
        return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    }

    function fmtShortDate(iso) {
        if (!iso) return '';
        var d = new Date(iso);
        if (isNaN(d.getTime())) return '';
        return d.toLocaleDateString();
    }

    function fmtDuration(s) {
        var sec = Math.round(Number(s));
        if (!isFinite(sec) || sec <= 0) return '';
        var m = Math.floor(sec / 60);
        var r = sec % 60;
        return m + ':' + (r < 10 ? '0' + r : r);
    }

    // One short muted line and, when there is a next step, one primary button.
    function emptyState(text, buttonId, buttonLabel, iconName) {
        var html = '<div class="byvano-empty-state"><span class="byvano-empty-icon">' + icon(iconName || 'sparkles', 24) + '</span>'
            + '<p>' + escHtml(text) + '</p>';
        if (buttonId) html += '<button type="button" class="byvano-btn byvano-btn-primary" id="' + buttonId + '">' + escHtml(buttonLabel) + '</button>';
        html += '</div>';
        return html;
    }

    // ── Media URLs ─────────────────────────────
    // Uploaded media is returned as a site-relative path such as
    // /uploads/<id>.mp4. Inside wp-admin that would resolve against the
    // WordPress host, so it has to be re-based onto the Byvano site.
    function mediaUrl(url) {
        var u = String(url || '');
        if (!u) return '';
        if (/^(https?:)?\/\//i.test(u)) return safeUrl(u);
        // Site-relative path: re-base onto Byvano, never the WordPress host.
        if (u.charAt(0) === '/') return safeUrl((byvanoAdmin.siteUrl || '').replace(/\/$/, '') + u);
        return '';
    }

    // ── Thumbnails ─────────────────────────────
    // YouTube has a stable still; other platforms hand out CDN links that
    // expire. When there is no usable image we fall back to the video's own
    // first frame, which is what an uploaded file always has.
    function thumbSource(v) {
        var platform = String(v.platform || '').toUpperCase();
        if (platform === 'YOUTUBE' && cleanId(v.platformVideoId)) {
            return 'https://img.youtube.com/vi/' + cleanId(v.platformVideoId) + '/hqdefault.jpg';
        }
        return mediaUrl(v.thumbnailUrl);
    }

    // An HLS playlist (.m3u8) cannot be painted as a first frame by most
    // browsers, so it never becomes a <video> thumbnail fallback.
    function isHlsUrl(url) {
        return /\.m3u8(?:[?#]|$)/i.test(String(url || ''));
    }

    function thumbHtml(v) {
        var src = thumbSource(v);
        var videoUrl = mediaUrl(v.videoUrl);
        if (isHlsUrl(videoUrl)) videoUrl = '';

        if (src) {
            return '<img class="byvano-thumb-img" src="' + escHtml(src) + '" alt="" loading="lazy" referrerpolicy="no-referrer"'
                + ' data-fallback-video="' + escHtml(videoUrl) + '" />';
        }
        if (videoUrl) {
            return firstFrameHtml(videoUrl);
        }
        return '<div class="byvano-video-thumb-placeholder">' + icon('video', 22) + '</div>';
    }

    // preload="metadata" plus a #t=0.1 fragment makes the browser paint the
    // first frame without downloading or playing the whole file.
    function firstFrameHtml(videoUrl) {
        var sep = videoUrl.indexOf('#') === -1 ? '#t=0.1' : '';
        return '<video class="byvano-thumb-video" src="' + escHtml(videoUrl + sep) + '" preload="metadata" muted playsinline'
            + ' tabindex="-1" aria-hidden="true"></video>';
    }

    // <img> error events do not bubble, so bind them after each render.
    function bindThumbFallbacks(scope) {
        $(scope || document).find('img.byvano-thumb-img').each(function () {
            var img = this;
            if (img.dataset.byvBound === '1') return;
            img.dataset.byvBound = '1';
            img.addEventListener('error', function () {
                var wrap = img.parentNode;
                if (!wrap) return;
                var fallback = img.getAttribute('data-fallback-video');
                wrap.innerHTML = fallback
                    ? firstFrameHtml(fallback)
                    : '<div class="byvano-video-thumb-placeholder">' + icon('video', 22) + '</div>';
            });
        });
    }

    // ── Tab Navigation ─────────────────────────
    function hashKey() {
        return window.location.hash.replace('#', '') || 'overview';
    }

    function initTabs() {
        switchTab(hashKey());

        // Sidebar items that open a panel. The Scheduler items carry
        // data-sch-view instead and are handled by scheduler.js.
        $(document).on('click', '.byvano-tab[data-tab]', function () {
            switchTab($(this).data('tab'));
        });

        // Settings sub-navigation.
        $(document).on('click', '[data-settings-section]', function () {
            var section = String($(this).attr('data-settings-section'));
            switchTab(section === 'general' ? 'settings' : section);
        });

        // Back / forward and hand-typed hashes. A hash this script has just
        // set is already on screen, so it is not loaded a second time.
        $(window).on('hashchange', function () {
            if (hashKey() === state.currentHash) return;
            switchTab(hashKey());
        });
    }

    // Sidebar highlight, breadcrumb and the top-bar action. For the Scheduler
    // panel the highlighted item depends on the open view (Posts, Calendar or
    // Media library); every other scheduler view sits under Posts, as on the
    // web dashboard. `extra` is an optional last breadcrumb segment.
    var navState = { view: 'posts' };

    function setNav(tab, view, extra) {
        var key = String(tab || 'overview');
        if (key === 'scheduler') {
            navState.view = String(view || navState.view || 'posts');
            key = { calendar: 'sch-calendar', media: 'sch-media', 'import': 'sch-import' }[navState.view] || 'sch-posts';
        }

        var items = $('#byvano-tabs-nav .byvano-tab').removeClass('active').removeAttr('aria-current');
        var on = items.filter('[data-nav="' + key + '"]').addClass('active').attr('aria-current', 'page');

        var crumbs = [];
        var group = String(on.attr('data-crumb') || '');
        if (group) crumbs.push(group);
        crumbs.push($.trim(on.find('.byvano-tab-label').text()) || t('navHome', 'Home'));
        if (extra) crumbs.push(String(extra));

        var html = '';
        crumbs.forEach(function (c, i) {
            if (i > 0) html += '<span class="byvano-crumb-sep">/</span>';
            html += i === crumbs.length - 1 ? '<b>' + escHtml(c) + '</b>' : '<span class="byvano-crumb">' + escHtml(c) + '</span>';
        });
        $('#byvano-crumbs').html(html);

        // Like the site: no "Create post" while the composer is open.
        $('#byvano-create-post').toggleClass('byvano-hidden', tab === 'scheduler' && navState.view === 'compose');
    }

    // Accepts a tab id or one of the Settings sections ('billing',
    // 'diagnostics', 'help', 'demo'), which open Settings on that section.
    function switchTab(tab) {
        var section = 'general';
        tab = String(tab || '');

        if (tab !== 'general' && SETTINGS_SECTIONS.indexOf(tab) !== -1) {
            section = tab;
            tab = 'settings';
        }
        if (VALID_TABS.indexOf(tab) === -1) tab = 'overview';

        var hash = (tab === 'settings' && section !== 'general') ? section : tab;
        if (state.currentHash === null && window.history && window.history.replaceState) window.history.replaceState(null, '', '#' + hash);
        else window.location.hash = hash;
        state.currentHash = hash;
        closeMenu();

        $('.byvano-panel').removeClass('active');
        $('#panel-' + tab).addClass('active');

        var sectionLabel = '';
        if (tab === 'settings') {
            $('.byvano-subnav-item').removeClass('active');
            var sectionItem = $('.byvano-subnav-item[data-settings-section="' + section + '"]').addClass('active');
            $('.byvano-subpanel').removeClass('active');
            $('#settings-section-' + section).addClass('active');
            if (section !== 'general') sectionLabel = $.trim(sectionItem.text());
        }
        // scheduler.js refines this with the open view once it has drawn it.
        setNav(tab, null, sectionLabel);

        if (tab === 'overview') loadOverview();
        if (tab === 'connect') loadConnections();
        if (tab === 'videos') loadVideos();
        if (tab === 'tagging') loadTagging();
        if (tab === 'products') loadCatalog();
        if (tab === 'widgets') loadWidgets();
        if (tab === 'analytics') loadAnalytics();
        if (tab === 'settings') {
            if (section === 'general') loadAccount();
            if (section === 'billing') loadBilling();
            if (section === 'diagnostics') { loadDiagnostics(); loadLogs(); }
        }

        // Other scripts on this screen (the scheduler) listen for tab changes.
        $(document).trigger('byvano:tab', [tab, section]);
    }

    // Phone and narrow screens: the sidebar navigation opens from a button.
    function closeMenu() {
        $('.byvano-shell').removeClass('byvano-menu-open');
        $('#byvano-menu-btn').attr('aria-expanded', 'false');
    }

    $(document).on('click', '#byvano-menu-btn', function () {
        var open = !$('.byvano-shell').hasClass('byvano-menu-open');
        $('.byvano-shell').toggleClass('byvano-menu-open', open);
        $(this).attr('aria-expanded', open ? 'true' : 'false');
    });

    $(document).on('click', '#byvano-tabs-nav .byvano-tab', closeMenu);

    // Small surface shared with scheduler.js so both files behave the same.
    window.byvanoAdminUI = {
        notify: function (message, type) { notify(message, type); },
        confirm: function (message, onYes, opts) { confirmBox(message, onYes, opts); },
        escHtml: function (str) { return escHtml(str); },
        switchTab: function (tab) { switchTab(tab); },
        setNav: function (tab, view, extra) { setNav(tab, view, extra); },
        icon: function (name, size) { return icon(name, size); },
        platformTile: function (platform, size) { return platformTile(platform, size); },
        mediaUrl: function (url) { return mediaUrl(url); },
        t: function (key, fallback) { return t(key, fallback); }
    };

    $(document).on('click', '[data-goto]', function () {
        var goto = $(this).data('goto');
        if (goto) switchTab(goto);
    });

    $(document).on('click', '#byvano-open-settings', function () {
        switchTab('settings');
    });

    // ── OVERVIEW ───────────────────────────────
    function loadOverview() {
        ajax('byvano_fetch_overview', {}, function (res) {
            if (!res.success) {
                $('#overview-limit-warning').html(
                    '<div class="byvano-inline-warning">' + escHtml(errMsg(res)) + '</div>'
                );
                return;
            }
            state.overview = res.data;
            renderOverview();
        });
    }

    function renderOverview() {
        var d = state.overview || {};
        var s = d.stats || {};
        var qs = d.quickStart || {};

        $('#stat-connections').text(num(s.connectedAccounts));
        $('#stat-videos').text(num(s.totalVideos));
        $('#stat-tagged').text(num(s.productsTagged));
        $('#stat-widgets').text(num(s.activeWidgets));

        // Widget status pill on the Video commerce card.
        var live = Number(s.activeWidgets) || 0;
        $('#home-vc-pill')
            .attr('class', 'byvano-pill ' + (live > 0 ? 'byvano-pill-ok' : 'byvano-pill-neutral'))
            .html((live > 0 ? '<i class="byvano-pill-dot"></i>' : '') + escHtml(
                live > 0 ? sprintf1(t('widgetsLive', 'Widgets live: %s'), num(live)) : t('noWidgetLive', 'No widget live')
            ));

        // Plan limit warning
        var limits = d.limits || {};
        var overVideos = limits.videos != null && s.totalVideos > limits.videos;
        var overAccounts = limits.accounts != null && s.connectedAccounts > limits.accounts;

        if (overVideos || overAccounts) {
            var videoCap = limits.videos == null ? t('unlimited') : limits.videos;
            var acctCap = limits.accounts == null ? t('unlimited') : limits.accounts;
            var html = '<div class="byvano-warning-card">' + icon('alert', 17);
            html += '<div class="byvano-warning-main">';
            html += '<div class="byvano-warning-title">' + escHtml(t('planLimitExceeded', 'Plan limit exceeded')) + '</div>';
            html += '<p class="byvano-warning-body">' + escHtml(
                sprintf1(t('planLimitDetail', 'Your %s plan allows'), d.plan || 'FREE')
                + ' ' + videoCap + ' ' + t('videos') + ' ' + t('and', 'and') + ' ' + acctCap + ' '
                + t('socialAccounts', 'social accounts') + '. '
                + t('youCurrentlyHave', 'You currently have') + ' ' + s.totalVideos + ' ' + t('videos')
                + ' ' + t('and', 'and') + ' ' + s.connectedAccounts + ' ' + t('socialAccounts', 'social accounts') + '.'
            ) + '</p></div>';
            html += '<button type="button" class="byvano-btn byvano-btn-primary byvano-btn-sm" data-goto="billing">'
                + escHtml(t('upgradePlan', 'Upgrade plan')) + '</button>';
            html += '</div>';
            $('#overview-limit-warning').html(html);
        } else {
            $('#overview-limit-warning').empty();
        }

        // Setup checklist: one card per step, labelled with the product it
        // belongs to (coral = Video commerce), like the web dashboard.
        var steps = [
            { goto: 'connect', title: t('qsConnect', 'Connect account'), hint: t('qsConnectHint', 'Instagram, Facebook, YouTube'), who: 'both', done: !!qs.connectAccount || !!state.hasPublishing },
            { view: 'compose', title: t('qsSchedule', 'Schedule a post'), hint: t('qsScheduleHint', 'Write once, publish everywhere'), who: 'sc', done: !!state.hasPosts },
            { goto: 'videos', title: t('qsImport', 'Import videos'), hint: t('qsImportHint', 'Reels, Shorts or an upload'), who: 'vc', done: !!qs.importVideos },
            { goto: 'tagging', title: t('qsTag', 'Tag products'), hint: t('qsTagHint', 'Make a video shoppable'), who: 'vc', done: !!qs.tagProducts },
            { goto: 'widgets', title: t('qsWidget', 'Create widget'), hint: t('qsWidgetHint', 'Homepage carousel'), who: 'vc', done: !!qs.createWidget }
        ];
        // Without WooCommerce there are no products to tag.
        if (byvanoAdmin.hasWoo === 'no') steps = steps.filter(function (x) { return x.goto !== 'tagging'; });
        var whoLabels = { both: t('whoBoth', 'Both'), sc: t('whoSc', 'Scheduler'), vc: t('whoVc', 'Video commerce'), help: t('whoHelp', 'Guide') };

        var done = steps.filter(function (x) { return x.done; }).length;
        $('#overview-checklist').closest('.byvano-card').toggle(done < steps.length);
        $('#quickstart-progress').text(sprintf2(t('stepsDone', '%1$s of %2$s done'), done, steps.length));
        $('#quickstart-bar').css('width', Math.round((done / steps.length) * 100) + '%');

        var list = '';
        steps.forEach(function (step, i) {
            list += '<button type="button" class="byvano-step' + (step.done ? ' done' : '') + '" ' + (step.view ? 'data-sch-view="' + step.view + '"' : 'data-goto="' + step.goto + '"') + '>';
            list += '<span class="byvano-step-mark">' + (step.done ? icon('check', 12) : (i + 1)) + '</span>';
            list += '<b class="byvano-step-title">' + escHtml(step.title) + '</b>';
            list += '<small class="byvano-step-hint">' + escHtml(step.hint) + '</small>';
            list += '<span class="byvano-step-who byvano-who-' + step.who + '">' + escHtml(whoLabels[step.who]) + '</span>';
            list += '</button>';
        });
        $('#overview-checklist').html(list);

        renderHomeTop();
    }

    // scheduler.js reports what it has loaded, so the checklist can tick the
    // scheduler steps without extra requests.
    $(document).on('byvano:scheduler-facts', function (e, facts) {
        state.hasPosts = !!(facts && facts.posts) || state.hasPosts;
        state.hasPublishing = !!(facts && facts.accounts) || state.hasPublishing;
        if (state.overview) renderOverview();
    });

    // Home → "Top shoppable videos". Uses the numbers the Analytics page has
    // already loaded in this session; Home never requests them itself.
    function renderHomeTop() {
        var box = $('#home-top-videos');
        if (!box.length) return;
        var d = state.analyticsData;

        if (!d) {
            $('#home-top-period').text('');
            box.html(
                '<p class="byvano-desc">' + escHtml(t('topVideosHint', 'Open Analytics to load video performance for the selected period.')) + '</p>'
                + '<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-goto="analytics">'
                + escHtml(t('openAnalytics', 'Open analytics')) + icon('arrowRight', 13) + '</button>'
            );
            return;
        }

        $('#home-top-period').text(sprintf1(t('lastDays', 'last %s days'), state.analyticsPeriod));
        var top = (d.topVideos || []).slice(0, 3);
        if (!top.length) {
            box.html('<p class="byvano-desc">' + escHtml(t('noTopVideos', 'No video performance data yet.')) + '</p>');
            return;
        }

        var html = '';
        top.forEach(function (v) {
            html += '<button type="button" class="byvano-row" data-goto="analytics">';
            html += '<span class="byvano-row-thumb">' + thumbHtml(v) + '</span>';
            html += '<span class="byvano-row-main"><b>' + escHtml(videoTitle(v)) + '</b>';
            html += '<small>' + num(v.plays) + ' ' + escHtml(t('playsLabel', 'plays')) + ' &middot; '
                + num(v.clicks) + ' ' + escHtml(t('clicksLabel', 'clicks')) + '</small></span>';
            html += pill('vc', num(v.views) + ' ' + t('viewsLabel', 'views'));
            html += '</button>';
        });
        box.html(html);
        bindThumbFallbacks(box);
    }

    // ── CONNECTIONS (a card per connected network, a tile for the rest) ──
    // Two kinds of connection sit behind this page:
    //  - import connections (Instagram, YouTube, TikTok) via the plugin's own
    //    AJAX handlers, and
    //  - publishing accounts (Facebook, Instagram, LinkedIn, YouTube) via the
    //    allow-listed byvano_api proxy to /api/v1/accounts.
    var pub = {
        status: 'idle',   // idle | loading | ready | scope | error
        message: '',
        scope: false,     // the API key may not manage publishing accounts
        platforms: [],
        rowErrors: {},
        popup: null,
        timer: null
    };

    function apiProxy(method, path, body, done) {
        var data = { action: 'byvano_api', nonce: byvanoAdmin.nonce, method: method, path: path };
        if (body) data.body = JSON.stringify(body);

        $.post(byvanoAdmin.ajaxUrl, data, function (res) {
            if (res && res.success) {
                done(true, (res.data && res.data.body) || {}, res.data || {});
            } else {
                done(false, (res && res.data && res.data.body) || null, (res && res.data) || { message: t('genericError') });
            }
        }, 'json').fail(function (xhr) {
            done(false, null, { message: sessionGone(xhr) ? t('sessionExpired') : t('networkError'), code: 'network', status: 0 });
        });
    }

    function apiErrText(info) {
        return (info && info.message) || t('genericError');
    }

    function isScopeError(info) {
        return !!(info && info.code === 'insufficient_scope');
    }

    function loadConnections(callback) {
        ajax('byvano_fetch_connections', {}, function (res) {
            state.connections = res.success ? (res.data.connections || []) : [];
            state.connectionsError = res.success ? '' : errMsg(res);
            state.connectionsLoaded = true;
            renderConnections();
            if (res.success && callback) callback();
        });
        loadPublishAccounts();
    }

    // quiet = background poll while a sign-in window is open: nothing is
    // redrawn here and a failed poll leaves the last good list in place.
    function loadPublishAccounts(done, quiet) {
        if (!quiet && pub.status !== 'ready') {
            pub.status = 'loading';
            renderConnections();
        }

        apiProxy('GET', 'accounts', null, function (ok, body, info) {
            if (ok) {
                pub.platforms = $.isArray(body.accounts) ? body.accounts : [];
                pub.status = 'ready';
                pub.message = '';
                if (!quiet) pub.scope = false;
            } else if (!quiet) {
                pub.scope = isScopeError(info);
                pub.status = pub.scope ? 'scope' : 'error';
                pub.message = apiErrText(info);
            }
            if (!quiet) renderConnections();
            if (done) done(ok, info);
        });
    }

    // Tell the scheduler its cached account list is stale, then refresh ours.
    function accountsChanged() {
        state.overview = null;
        $(document).trigger('byvano:accounts-changed');
        loadPublishAccounts();
    }

    function connectionFor(platformId) {
        var match = null;
        state.connections.forEach(function (c) {
            if (String(c.platform).toUpperCase() === platformId.toUpperCase()) match = c;
        });
        return match;
    }

    function pubPlatform(networkId) {
        var hit = null;
        pub.platforms.forEach(function (p) {
            if (p && String(p.key).toUpperCase() === networkId.toUpperCase()) hit = p;
        });
        return hit;
    }

    function pubTarget(id) {
        var hit = null;
        pub.platforms.forEach(function (p) {
            ((p && p.targets) || []).forEach(function (x) {
                if (x && cleanId(x.id) === id) hit = x;
            });
        });
        return hit;
    }

    function setRowError(networkId, message) {
        pub.rowErrors[networkId] = message;
        renderConnections();
    }

    function chip(label) {
        return '<span class="byvano-chip">' + escHtml(label) + '</span>';
    }

    // kind: ok | warn | error | off (the names the callers already use).
    function stateDot(kind, label) {
        var tone = { ok: 'ok', warn: 'warn', error: 'bad', off: 'neutral' }[kind] || 'neutral';
        return pill(tone, label, tone !== 'neutral');
    }

    // One line of the "what this network is used for" checklist.
    function capRow(on, label, tone) {
        return '<li class="byvano-cap' + (on ? ' on byvano-cap-' + tone : '') + '">'
            + '<span class="byvano-cap-mark">' + icon(on ? 'check' : 'lock', 11) + '</span>'
            + '<span>' + escHtml(label) + '</span></li>';
    }

    function smallBtn(style, attrs, label) {
        return '<button type="button" class="byvano-btn byvano-btn-sm byvano-btn-' + style + '" ' + attrs + '>' + escHtml(label) + '</button>';
    }

    // label === null: the network has one purpose, so no purpose column.
    function netLine(label, accountHtml, actionsHtml) {
        return '<div class="byvano-net-line">'
            + (label === null ? '' : '<div class="byvano-net-purpose">' + escHtml(label) + '</div>')
            + '<div class="byvano-net-account">' + accountHtml + '</div>'
            + '<div class="byvano-net-actions">' + actionsHtml + '</div>'
            + '</div>';
    }

    function importLine(n, label) {
        if (!state.connectionsLoaded) {
            return netLine(label, '<span class="byvano-net-sub">' + escHtml(t('loading')) + '</span>', '');
        }
        if (state.connectionsError) {
            return netLine(label, '<span class="byvano-error-text">' + escHtml(state.connectionsError) + '</span>', '');
        }

        var conn = connectionFor(n.id);
        if (!conn) {
            return netLine(
                label,
                stateDot('off', t('statusNotConnected', 'Not connected')),
                smallBtn('primary', 'data-connect-platform="' + n.id + '"', t('connect'))
            );
        }

        var account = '<span class="byvano-net-acct">' + escHtml(conn.username || n.name) + '</span>'
            + stateDot('ok', t('connected'))
            + '<span class="byvano-net-sub">' + num(conn.videoCount) + ' ' + escHtml(t('videos')) + '</span>';

        return netLine(
            label,
            account,
            smallBtn('outline', 'data-connect-platform="' + n.id + '"', t('reconnect'))
                + smallBtn('ghost byvano-btn-ghost-danger', 'data-disconnect="' + escAttr(conn.id) + '" data-platform="' + escAttr(n.name) + '"', t('disconnect'))
        );
    }

    function publishLines(n, label) {
        if (pub.status === 'idle' || pub.status === 'loading') {
            return netLine(label, '<span class="byvano-net-sub">' + escHtml(t('loading')) + '</span>', '');
        }
        if (pub.status !== 'ready') {
            // The single note above the list says why; nothing to act on here.
            return netLine(label, '<span class="byvano-net-sub">&mdash;</span>', '');
        }

        // A network the API does not list is still offered: connecting then
        // reports the upstream reason on this row instead of hiding it.
        var p = pubPlatform(n.id);
        var live = !p || p.status === 'live';
        var targets = p ? (p.targets || []).filter(function (x) { return x && !x.pendingSelection; }) : [];
        var pending = (p && $.isArray(p.pendingSelection)) ? p.pendingSelection : [];
        var needs = targets.some(function (x) { return x.needsReconnect || !x.canPublish; })
            || (!targets.length && !!(p && p.connection && p.connection.needsReconnect));
        var connectLabel = needs ? t('reconnect') : (targets.length ? t('addAnother', 'Add another') : t('connect'));
        var connectBtn = n.webConnect
            ? webConnectLink()
            : live
            ? smallBtn(targets.length && !needs ? 'outline' : 'primary', 'data-pub-connect="1"', connectLabel)
            : '';
        var rest = label === null ? null : '';
        var html = '';

        if (pending.length) {
            html += '<div class="byvano-net-pending" data-pub-key="' + escAttr(p.key) + '">';
            html += '<div class="byvano-net-pending-title">' + escHtml(t('chooseDestinations', 'Choose which of these to connect')) + '</div>';
            pending.forEach(function (x) {
                html += '<label class="byvano-checkbox-label"><input type="checkbox" data-pub-pending="1" value="' + escAttr(x.id) + '" />'
                    + '<span>' + escHtml(x.name || x.username || '') + '</span></label>';
            });
            html += smallBtn('primary', 'data-pub-confirm="1"', t('confirmSelection', 'Connect selected'));
            html += '</div>';
        }

        if (!targets.length) {
            var account = live
                ? stateDot('off', t('statusNotConnected', 'Not connected'))
                : '<span class="byvano-net-sub">' + escHtml(t('notAvailableYet', 'Not available yet')) + '</span>';
            if (p && p.connection && p.connection.upgradeReason) {
                account += '<span class="byvano-net-sub">' + escHtml(String(p.connection.upgradeReason)) + '</span>';
            }
            return html + netLine(label, account, connectBtn);
        }

        targets.forEach(function (target, i) {
            var ok = !target.needsReconnect && !!target.canPublish;
            var id = escAttr(cleanId(target.id));
            var account = '<span class="byvano-net-acct">' + escHtml(target.name || target.username || '') + '</span>'
                + stateDot(ok ? 'ok' : 'warn', ok ? t('statusActive') : t('needsReconnect', 'Needs reconnect'));
            if (target.isDefaultTarget) account += chip(t('defaultLabel', 'Default'));
            if (target.statusMessage) account += '<span class="byvano-net-sub">' + escHtml(String(target.statusMessage)) + '</span>';

            var actions = '';
            if (target.canPublish) {
                actions += smallBtn('outline', 'data-pub-default="' + id + '"',
                    target.isDefaultTarget ? t('removeDefault', 'Remove default') : t('makeDefault', 'Make default'));
            }
            actions += smallBtn('ghost byvano-btn-ghost-danger', 'data-pub-disconnect="' + id + '"', t('disconnect'));
            html += netLine(i === 0 ? label : rest, account, actions);
        });

        if (connectBtn) html += netLine(rest, '', connectBtn);
        return html;
    }

    function webConnectLink() {
        return '<a class="byvano-btn byvano-btn-sm byvano-btn-outline" target="_blank" rel="noopener noreferrer" href="'
            + escAttr((byvanoAdmin.siteUrl || '') + '/dashboard/connections') + '">' + escHtml(t('connectOnWeb', 'Connect on byvano.com')) + icon('external', 12) + '</a>';
    }

    // Everything known about one network right now.
    function netInfo(n) {
        var importsReady = state.connectionsLoaded && !state.connectionsError;
        var conn = (n.imports && importsReady) ? connectionFor(n.id) : null;
        var p = (n.publishes && pub.status === 'ready') ? pubPlatform(n.id) : null;
        var targets = p ? (p.targets || []).filter(function (x) { return x && !x.pendingSelection; }) : [];
        var pending = (p && $.isArray(p.pendingSelection)) ? p.pendingSelection : [];
        var needs = targets.some(function (x) { return x.needsReconnect || !x.canPublish; })
            || (!targets.length && !!(p && p.connection && p.connection.needsReconnect));
        return {
            conn: conn,
            p: p,
            targets: targets,
            pending: pending,
            needs: needs,
            live: !p || p.status === 'live',
            has: !!conn || targets.length > 0 || pending.length > 0
        };
    }

    function rowErrorHtml(n) {
        return pub.rowErrors[n.id]
            ? '<div class="byvano-inline-warning byvano-net-error">' + escHtml(pub.rowErrors[n.id]) + '</div>'
            : '';
    }

    // A connected network: brand bar, tile, status, what it is used for and
    // one line per connected account with its actions.
    function accountCard(n, info) {
        var both = n.imports && n.publishes;
        var first = info.targets[0];
        var name = (info.conn && info.conn.username) || (first && (first.name || first.username)) || n.name;
        var sub = n.name;
        if (info.conn) sub += ' · ' + num(info.conn.videoCount) + ' ' + t('videos');
        var publishOn = info.targets.some(function (x) { return !!x.canPublish && !x.needsReconnect; });

        var html = '<div class="byvano-acct-card' + (info.needs ? ' attention' : '') + '" data-network="' + n.id + '">';
        html += '<span class="byvano-acct-bar byvano-pf-' + n.id + '"></span>';
        html += '<div class="byvano-acct-top">' + platformTile(n.id, 'lg')
            + (info.needs ? pill('bad', t('needsAttention', 'Needs attention'), true) : pill('ok', t('connected'), true)) + '</div>';
        html += '<div class="byvano-acct-id"><b title="' + escAttr(name) + '">' + escHtml(name) + '</b><small>' + escHtml(sub) + '</small></div>';
        html += '<ul class="byvano-caps">';
        if (n.imports) html += capRow(!!info.conn, t('capImport', 'Video import'), 'vc');
        if (n.publishes) html += capRow(publishOn, t('capPublish', 'Publishing'), 'sc');
        html += '</ul>';
        html += '<div class="byvano-net-lines">';
        if (n.imports) html += importLine(n, both ? t('importLabel', 'Import') : null);
        if (n.publishes) html += publishLines(n, both ? t('publishLabel', 'Publish') : null);
        html += '</div>';
        html += rowErrorHtml(n);
        html += '</div>';
        return html;
    }

    // A network with nothing connected yet: compact tile with its connect
    // button(s). Import and publishing are separate sign-ins, so a network
    // that does both offers both.
    function networkTile(n, info) {
        var both = n.imports && n.publishes;
        var uses = [];
        if (n.imports) uses.push(t('useImport', 'Import videos'));
        if (n.publishes) uses.push(t('usePublish', 'Publish posts'));

        var actions = '';
        var extra = '';
        if (n.imports) {
            if (!state.connectionsLoaded) {
                actions += '<span class="byvano-net-sub">' + escHtml(t('loading')) + '</span>';
            } else if (state.connectionsError) {
                extra += '<span class="byvano-error-text">' + escHtml(state.connectionsError) + '</span>';
            } else {
                actions += smallBtn(both ? 'outline' : 'primary', 'data-connect-platform="' + n.id + '"',
                    both ? t('connectForImport', 'Connect for import') : t('connect'));
            }
        }
        if (n.publishes) {
            if (pub.status === 'idle' || pub.status === 'loading') {
                actions += '<span class="byvano-net-sub">' + escHtml(t('loading')) + '</span>';
            } else if (pub.status === 'ready') {
                if (n.webConnect) {
                    if (info.live && info.p) actions += webConnectLink();
                } else if (info.live) {
                    actions += smallBtn('primary', 'data-pub-connect="1"',
                        info.needs ? t('reconnect') : (both ? t('connectForPublish', 'Connect for publishing') : t('connect')));
                } else {
                    actions += pill('warn', t('notAvailableYet', 'Not available yet'));
                }
                if (info.p && info.p.connection && info.p.connection.upgradeReason) {
                    extra += '<span class="byvano-net-sub">' + escHtml(String(info.p.connection.upgradeReason)) + '</span>';
                }
            }
            // scope / error: the single note above the list says why.
        }

        var html = '<div class="byvano-net-tile" data-network="' + n.id + '">';
        html += platformTile(n.id, 'lg');
        html += '<div class="byvano-net-tile-main"><b>' + escHtml(n.name) + '</b><small>' + escHtml(uses.join(' · ')) + '</small>' + extra + '</div>';
        html += '<div class="byvano-net-tile-actions">' + actions + '</div>';
        html += rowErrorHtml(n);
        html += '</div>';
        return html;
    }

    function renderConnections() {
        var note = '';
        if (pub.scope) {
            note = '<div class="byvano-note byvano-note-warn">' + icon('key', 17) + '<div>'
                + escHtml(t('scopeNote', 'Reconnect your Byvano account in Settings to manage publishing accounts.'))
                + ' <button type="button" class="byvano-link" data-goto="settings">' + escHtml(t('openSettings', 'Open Settings')) + '</button></div></div>';
        } else if (pub.status === 'error') {
            note = '<div class="byvano-note byvano-note-bad">' + icon('alert', 17) + '<div>' + escHtml(pub.message)
                + ' <button type="button" class="byvano-link" data-connect-refresh="1">' + escHtml(t('retry')) + '</button></div></div>';
        }
        $('#connect-note').html(note);

        // Nothing has answered yet.
        if (!state.connectionsLoaded && (pub.status === 'idle' || pub.status === 'loading')) {
            $('#connect-platforms').html('<div class="byvano-loading-spinner">' + escHtml(t('loading')) + '</div>');
            return;
        }

        var cards = '';
        var tiles = '';
        var connected = 0;
        var attention = 0;
        var offered = 0;
        NETWORKS.forEach(function (n) {
            var info = netInfo(n);
            if (n.ifConnected && !info.has) return;
            offered++;
            if (info.has) {
                connected++;
                if (info.needs) attention++;
                cards += accountCard(n, info);
            } else {
                tiles += networkTile(n, info);
            }
        });

        var html = '';
        if (connected) {
            html += '<div class="byvano-acct-summary"><span>'
                + escHtml(sprintf2(t('networksConnected', '%1$s of %2$s networks connected'), connected, offered)) + '</span>';
            html += attention
                ? '<span class="byvano-acct-health bad"><i class="byvano-pill-dot"></i>' + escHtml(t('needsAttention', 'Needs attention')) + ' (' + attention + ')</span>'
                : '<span class="byvano-acct-health ok"><i class="byvano-pill-dot"></i>' + escHtml(t('allHealthy', 'All healthy')) + '</span>';
            html += '</div>';
            html += '<div class="byvano-acct-grid">' + cards;
            if (tiles) {
                html += '<button type="button" class="byvano-add-tile" data-connect-add="1">'
                    + '<span class="byvano-add-mark">' + icon('plus', 20) + '</span>'
                    + '<b>' + escHtml(t('addAccount', 'Add an account')) + '</b>'
                    + '<small>' + escHtml(t('addAccountHint', 'Another Page, profile or channel on any network')) + '</small></button>';
            }
            html += '</div>';
        } else {
            html += '<div class="byvano-card">' + emptyState(t('importFirst'), '', '', 'plug') + '</div>';
        }

        if (tiles) {
            html += '<h3 class="byvano-section-label" id="connect-more">'
                + escHtml(connected ? t('connectAnother', 'Connect another network') : t('networks', 'Networks')) + '</h3>';
            html += '<div class="byvano-net-grid">' + tiles + '</div>';
        }

        $('#connect-platforms').html(html);
    }

    // "Add an account" jumps to the networks that are not connected yet.
    $(document).on('click', '[data-connect-add]', function () {
        var more = document.getElementById('connect-more');
        if (more && more.scrollIntoView) more.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    $(document).on('click', '[data-connect-refresh]', function () {
        pub.rowErrors = {};
        loadConnections();
    });

    // Opening the pop-up from this page makes us its opener, so once the
    // account actually lands we can close it ourselves instead of waiting for
    // the merchant to close a window that says "connected".
    $(document).on('click', '[data-connect-platform]', function () {
        var platform = $(this).data('connect-platform');
        var btn = $(this);
        var original = btn.text();
        var wasConnected = !!connectionFor(platform);

        // Opened inside the click, or Safari and Firefox block it.
        var w = 600, h = 750;
        var left = window.screenX + (window.innerWidth - w) / 2;
        var top = window.screenY + (window.innerHeight - h) / 2;
        var popup = window.open(
            'about:blank',
            'byvano_connect_' + platform,
            'width=' + w + ',height=' + h + ',left=' + left + ',top=' + top + ',toolbar=no,menubar=no'
        );
        if (!popup) {
            setRowError(String(platform), t('popupBlocked'));
            return;
        }

        btn.prop('disabled', true).text(t('connecting'));

        ajax('byvano_get_oauth_url', { platform: platform }, function (res) {
            btn.prop('disabled', false).text(original);

            if (!res.success) {
                try { popup.close(); } catch (e0) { /* already gone */ }
                setRowError(String(platform), errMsg(res));
                return;
            }
            delete pub.rowErrors[String(platform)];

            try {
                popup.location.href = res.data.authUrl;
            } catch (e2) {
                setRowError(String(platform), t('popupBlocked'));
                return;
            }

            watchConnectPopup(popup, platform, wasConnected);
        });
    });

    function watchConnectPopup(popup, platform, wasConnected) {
        var finished = false;
        var pollTimer = null;
        var closedTimer = null;
        var stopTimer = null;

        function stop() {
            if (pollTimer) clearInterval(pollTimer);
            if (closedTimer) clearInterval(closedTimer);
            if (stopTimer) clearTimeout(stopTimer);
        }

        function succeed(username) {
            if (finished) return;
            finished = true;
            stop();
            try { popup.close(); } catch (e) { /* already gone */ }
            notify(
                username
                    ? sprintf1(t('connectedAsToast', 'Connected as %s'), username)
                    : t('connected'),
                'success'
            );
            loadConnections();
            state.overview = null;
        }

        // A brand new connection is detectable, so we can close the pop-up the
        // moment it appears. A reconnect reuses the same record, so for that we
        // wait for the window to close and then refresh.
        if (!wasConnected) {
            var busy = false;
            pollTimer = setInterval(function () {
                if (busy) return;
                busy = true;
                ajax('byvano_check_connection', { platform: platform }, function (r) {
                    busy = false;
                    if (r.success && r.data && r.data.connected) {
                        succeed(r.data.username);
                    }
                });
            }, 2000);
        }

        closedTimer = setInterval(function () {
            if (!popup.closed) return;
            clearInterval(closedTimer);
            if (finished) return;

            // Final check so a connection completed just before the window
            // closed is still reported.
            ajax('byvano_check_connection', { platform: platform }, function (r) {
                stop();
                if (finished) return;
                finished = true;
                if (r.success && r.data && r.data.connected) {
                    // On a reconnect the old record is still there whether or not
                    // sign-in finished, so only a new connection is announced.
                    if (!wasConnected) {
                        notify(
                            r.data.username
                                ? sprintf1(t('connectedAsToast', 'Connected as %s'), r.data.username)
                                : t('connected'),
                            'success'
                        );
                    }
                } else {
                    notify(t('connectCancelled', 'Connection was not completed.'), 'error');
                }
                loadConnections();
                state.overview = null;
            });
        }, 800);

        // Never poll forever.
        stopTimer = setTimeout(stop, 5 * 60 * 1000);
    }

    // Disconnect, via an in-plugin confirmation rather than a browser dialog.
    $(document).on('click', '[data-disconnect]', function () {
        state.pendingDisconnect = {
            id: $(this).data('disconnect'),
            name: $(this).data('platform')
        };
        $('#disconnect-title').text(sprintf1(t('disconnectTitle', 'Disconnect %s?'), state.pendingDisconnect.name));
        var shared = pubPlatform(String(state.pendingDisconnect.name));
        var hasTargets = !!(shared && (shared.targets || []).length);
        $('#disconnect-text').text(hasTargets
            ? sprintf1(t('disconnectShared', '%s is also connected for publishing. Disconnecting it here removes its publishing accounts and their scheduled posts too.'), state.pendingDisconnect.name)
            : t('disconnectKeep', 'Your imported videos stay in Byvano. You can reconnect this account anytime.'));
        $('#disconnect-confirm').text(hasTargets ? t('disconnectAll', 'Disconnect everything') : t('disconnect'));
        $('#disconnect-modal').css('display', 'flex');
    });

    $(document).on('click', '#disconnect-cancel', function () {
        state.pendingDisconnect = null;
        $('#disconnect-modal').hide();
    });

    $(document).on('click', '#disconnect-confirm', function () {
        if (!state.pendingDisconnect) return;
        var btn = $(this);
        btn.prop('disabled', true).text('…');

        ajax('byvano_disconnect', { connection_id: state.pendingDisconnect.id }, function (res) {
            btn.prop('disabled', false).text(t('disconnect'));
            $('#disconnect-modal').hide();
            state.pendingDisconnect = null;
            if (!res.success) notify(errMsg(res), 'error');
            else notify(res.data.message, 'success');
            state.overview = null;
            $(document).trigger('byvano:accounts-changed');
            loadConnections();
        });
    });

    // ── CONNECT: publishing accounts ───────────
    function networkOf(el) {
        return String($(el).closest('[data-network]').attr('data-network') || '');
    }

    $(document).on('click', '[data-pub-default]', function () {
        var target = pubTarget(String($(this).attr('data-pub-default')));
        var net = networkOf(this);
        if (!target) return;

        $(this).prop('disabled', true);
        apiProxy('PATCH', 'accounts/' + cleanId(target.id), { isDefaultTarget: !target.isDefaultTarget }, function (ok, body, info) {
            if (ok) {
                delete pub.rowErrors[net];
                notify(t('defaultUpdated', 'Default account updated.'), 'success');
            } else {
                pub.rowErrors[net] = apiErrText(info);
            }
            accountsChanged();
        });
    });

    $(document).on('click', '[data-pub-disconnect]', function () {
        var target = pubTarget(String($(this).attr('data-pub-disconnect')));
        var net = networkOf(this);
        if (!target) return;
        var btn = $(this);
        confirmBox(sprintf1(
            t('confirmDisconnectPublish', 'Disconnect %s? Posts already published stay on the network; scheduled posts for this account will fail.'),
            target.name || target.username || ''
        ), function () {
            btn.prop('disabled', true);
            apiProxy('DELETE', 'accounts/' + cleanId(target.id), null, function (ok, body, info) {
                if (ok) {
                    delete pub.rowErrors[net];
                    notify(t('accountDisconnected', 'Account disconnected.'), 'success');
                } else {
                    pub.rowErrors[net] = apiErrText(info);
                }
                accountsChanged();
            });
        }, { danger: true, yes: t('disconnect') });
    });

    // Networks that return several destinations (e.g. Facebook Pages) ask
    // which ones to keep.
    $(document).on('click', '[data-pub-confirm]', function () {
        var box = $(this).closest('.byvano-net-pending');
        var net = networkOf(this);
        var platform = String(box.attr('data-pub-key') || '');
        var ids = box.find('[data-pub-pending]:checked').map(function () { return String(this.value); }).get();

        $(this).prop('disabled', true);
        apiProxy('POST', 'accounts/select', { platform: platform, targetIds: ids }, function (ok, body, info) {
            if (ok) {
                delete pub.rowErrors[net];
                // e.g. an account that is already connected somewhere else.
                if (body && typeof body.notice === 'string' && body.notice) pub.rowErrors[net] = body.notice;
            } else {
                pub.rowErrors[net] = apiErrText(info);
            }
            accountsChanged();
        });
    });

    function stopPubWatch() {
        if (pub.timer) {
            clearInterval(pub.timer);
            pub.timer = null;
        }
        pub.popup = null;
    }

    function pubSignature() {
        return pub.platforms.map(function (p) {
            return p.key + ':' + (p.targets || []).map(function (x) {
                return x.id + (x.canPublish ? '+' : '-') + (x.pendingSelection ? 'p' : '');
            }).join(',');
        }).join('|');
    }

    // What to show on the row when no sign-in address came back: the upstream
    // explanation when there is one (not_available, not_configured, …).
    function connectFailureText(ok, body, info) {
        if (body && typeof body.message === 'string' && body.message) return body.message;
        if (ok) return t('connectUnavailable');
        if (body && typeof body.error === 'string' && body.error) return apiErrText(info);
        if (info && (info.status === 404 || info.status === 405)) return t('connectUnavailable');
        return apiErrText(info);
    }

    $(document).on('click', '[data-pub-connect]', function () {
        var btn = $(this);
        var net = networkOf(this);
        var original = btn.text();
        if (!net) return;

        // Open the window inside the click handler so pop-up blockers allow it,
        // then point it at the sign-in URL once Byvano returns one.
        stopPubWatch();
        var popup = window.open('about:blank', 'byvano_social_connect', 'width=620,height=760');
        if (!popup) { setRowError(net, t('popupBlocked')); return; }

        delete pub.rowErrors[net];
        btn.prop('disabled', true).text(t('connecting'));
        var before = pubSignature();

        apiProxy('POST', 'woocommerce/social-connect', netInfo({ id: net, imports: false, publishes: true }).targets.length ? { platform: net, another: true } : { platform: net }, function (ok, body, info) {
            btn.prop('disabled', false).text(original);
            var url = ok ? String(body.authUrl || '') : '';

            if (!ok || !/^https:\/\//i.test(url)) {
                try { popup.close(); } catch (e) { /* already gone */ }
                if (!ok && isScopeError(info)) {
                    pub.scope = true;
                    renderConnections();
                } else {
                    setRowError(net, connectFailureText(ok, body, info));
                }
                return;
            }

            try { popup.opener = null; } catch (e1) { /* not allowed: harmless */ }
            try {
                popup.location.href = url;
            } catch (e2) {
                try { popup.close(); } catch (e3) { /* already gone */ }
                setRowError(net, t('popupBlocked'));
                return;
            }

            // While the window is open, poll the account list every 2 seconds;
            // when it closes, load it one last time.
            pub.popup = popup;
            var busy = false;
            pub.timer = setInterval(function () {
                var closed = false;
                try { closed = !pub.popup || pub.popup.closed; } catch (e4) { closed = true; }

                if (closed) {
                    stopPubWatch();
                    accountsChanged();
                    return;
                }
                if (busy) return;
                busy = true;
                loadPublishAccounts(function (ok2) {
                    busy = false;
                    if (!ok2 || pubSignature() === before) return;
                    before = pubSignature();
                    state.overview = null;
                    $(document).trigger('byvano:accounts-changed');
                    renderConnections();
                }, true);
            }, 2000);
        });
    });

    // ── VIDEOS ─────────────────────────────────
    function loadVideos() {
        ajax('byvano_fetch_videos', {}, function (res) {
            if (!res.success) {
                $('#video-grid').html('<div class="byvano-card byvano-grid-span">' + emptyState(errMsg(res), '', '', 'alert') + '</div>');
                return;
            }
            state.videos = res.data.videos || [];
            renderVideoGrid();
            renderVideoLimitBanner();
        });

        ajax('byvano_fetch_billing', {}, function (res) {
            if (!res.success) return;
            state.plan = res.data.plan || 'FREE';
            state.videoLimit = res.data.limits ? res.data.limits.maxVideos : null;
            renderVideoLimitBanner();
        });

        ajax('byvano_fetch_connections', {}, function (res) {
            state.connections = res.success ? (res.data.connections || []) : [];
            renderImportMenu();
        });
    }

    function atVideoLimit() {
        return state.videoLimit != null && state.videos.length >= state.videoLimit;
    }

    function limitMessage() {
        return state.videoLimit != null
            ? sprintf1(t('videoLimitMsg', 'Your current plan allows up to %s videos. Please upgrade to add more videos.'), state.videoLimit)
            : t('upgradeToAdd', 'Please upgrade to add more videos.');
    }

    function renderVideoLimitBanner() {
        if (!atVideoLimit()) {
            $('#video-limit-banner').empty();
            return;
        }
        var html = '<div class="byvano-limit-banner">' + icon('alert', 17);
        html += '<p>' + escHtml(
            sprintf1(t('reachedLimit', "You've reached your %s plan limit."), state.plan)
            + ' ' + t('upgradeToImport', 'Upgrade to import or upload more.')
        ) + '</p>';
        html += '<button type="button" class="byvano-btn byvano-btn-primary byvano-btn-sm" data-goto="billing">'
            + escHtml(t('upgradePlan', 'Upgrade plan')) + icon('arrowRight', 13) + '</button>';
        html += '</div>';
        $('#video-limit-banner').html(html);
    }

    function renderImportMenu() {
        var html = '';
        ['youtube', 'instagram', 'tiktok'].forEach(function (p) {
            var connected = !!connectionFor(p);
            html += '<button type="button" class="byvano-dropdown-item" data-platform="' + p + '"' + (connected ? '' : ' disabled') + '>';
            html += platformTile(p, 'sm') + '<span>' + escHtml(platformLabel(p.toUpperCase())) + '</span>';
            if (!connected) html += ' <span class="byvano-dim">(' + escHtml(t('notConnected')) + ')</span>';
            html += '</button>';
        });
        $('#import-dropdown').html(html);
    }

    function renderVideoGrid() {
        var container = $('#video-grid');
        var filtered = state.videoFilter === 'all'
            ? state.videos
            : state.videos.filter(function (v) { return v.platform === state.videoFilter; });

        // Filter chip counts, like the web dashboard.
        $('#video-filters .byvano-filter-btn').each(function () {
            var f = $(this).data('filter');
            var label = f === 'all' ? t('all', 'All') : platformLabel(f);
            var count = f === 'all'
                ? state.videos.length
                : state.videos.filter(function (v) { return v.platform === f; }).length;
            $(this).text(label + ' (' + count + ')');
        });

        if (filtered.length === 0 && state.videos.length) {
            container.html('<div class="byvano-card byvano-grid-span">' + emptyState(t('noMatches'), '', '', 'video') + '</div>');
            return;
        }
        if (filtered.length === 0) {
            container.html('<div class="byvano-card byvano-grid-span">' + emptyState(t('importFirst'), 'btn-goto-connect', t('connectAccount'), 'video') + '</div>');
            return;
        }

        var html = '';
        filtered.forEach(function (v) {
            var tagCount = tagCountOf(v);
            var status = String(v.status || '').toUpperCase();
            var pf = String(v.platform || '').toLowerCase().replace(/[^a-z]/g, '') || 'other';
            html += '<div class="byvano-video-card" data-open-video="' + escHtml(v.id) + '">';
            html += '<div class="byvano-video-thumb">';
            html += '<span class="byvano-thumb-wrap">' + thumbHtml(v) + '</span>';
            html += '<div class="byvano-video-badge byvano-pf-' + pf + '">' + escHtml(platformLabel(v.platform)) + '</div>';
            if (status === 'PUBLISHED') {
                html += '<div class="byvano-video-status published"><i class="byvano-pill-dot"></i>' + escHtml(t('live', 'Live')) + '</div>';
            } else if (status) {
                html += '<div class="byvano-video-status">' + escHtml(statusLabel(status)) + '</div>';
            }
            html += '<div class="byvano-video-tag-count' + (tagCount > 0 ? ' has' : '') + '">' + icon('tag', 10)
                + escHtml(tagCount > 0 ? sprintf1(t('taggedCount', '%s tagged'), tagCount) : t('noTags', 'No tags')) + '</div>';
            html += '</div>';
            html += '<div class="byvano-video-info">';
            html += '<div class="byvano-video-title" title="' + escAttr(videoTitle(v)) + '">' + escHtml(videoTitle(v)) + '</div>';
            // Imported view counts belong to the source platform, so only
            // uploads show a number here — same rule as the web dashboard.
            html += '<div class="byvano-video-meta">' + (v.platform === 'UPLOAD'
                ? num(v.viewCount) + ' ' + escHtml(t('views'))
                : escHtml(platformLabel(v.platform))) + '</div>';
            html += '</div></div>';
        });

        container.html(html);
        bindThumbFallbacks(container);
    }

    $(document).on('click', '#btn-goto-connect', function () {
        switchTab('connect');
    });

    $(document).on('click', '#video-filters .byvano-filter-btn', function () {
        $('#video-filters .byvano-filter-btn').removeClass('active');
        $(this).addClass('active');
        state.videoFilter = $(this).data('filter');
        renderVideoGrid();
    });

    // Video detail modal with real playback.
    $(document).on('click', '[data-open-video]', function () {
        var id = String($(this).data('open-video'));
        var video = null;
        state.videos.forEach(function (v) { if (String(v.id) === id) video = v; });
        if (!video) return;
        openVideoModal(video);
    });

    function youtubeEmbed(v) {
        var embed = safeUrl(v.embedUrl);
        if (embed && /^https:\/\/(www\.)?youtube(-nocookie)?\.com\/embed\//i.test(embed)) return embed;
        if (cleanId(v.platformVideoId)) return 'https://www.youtube.com/embed/' + cleanId(v.platformVideoId);
        return null;
    }

    function instagramEmbed(v) {
        var u = safeUrl(v.embedUrl);
        if (!u || !/^https:\/\/(www\.)?instagram\.com\//i.test(u)) return null;
        if (u.indexOf('/embed') !== -1) return u;
        if (/instagram\.com\/(p|reel|tv)\//.test(u)) return u.replace(/\/$/, '') + '/embed';
        return u;
    }

    // ── HLS preview (Add by URL videos) ──────
    // Safari plays .m3u8 natively; other browsers use the bundled hls.js,
    // which is loaded only the first time an HLS video is opened.
    var hlsLoader = null;
    var modalHls = null;

    function loadHls() {
        if (window.Hls && typeof window.Hls.isSupported === 'function') return $.Deferred().resolve(window.Hls).promise();
        if (hlsLoader) return hlsLoader;
        var d = $.Deferred();
        var url = safeUrl(byvanoAdmin.hlsUrl || '');
        if (!url) return d.reject().promise();
        var script = document.createElement('script');
        script.src = url;
        script.async = true;
        script.onload = function () {
            if (window.Hls && typeof window.Hls.isSupported === 'function') d.resolve(window.Hls);
            else d.reject();
        };
        script.onerror = function () { hlsLoader = null; d.reject(); };
        document.head.appendChild(script);
        hlsLoader = d.promise();
        return hlsLoader;
    }

    function destroyModalHls() {
        if (modalHls) {
            try { modalHls.destroy(); } catch (e) {}
            modalHls = null;
        }
    }

    function hlsUnplayable(video) {
        if (!video || !video.parentNode) return;
        $(video).replaceWith('<p class="byvano-desc">' + escHtml(t('hlsUnplayable', 'This browser cannot preview this stream here. It still plays on your storefront where the browser supports HLS.')) + '</p>');
    }

    function playHlsInto(video, url) {
        if (!video || !url) return;
        if (video.canPlayType('application/vnd.apple.mpegurl')) {
            video.src = url;
            return;
        }
        loadHls().done(function (Hls) {
            if (!document.body.contains(video)) return;
            if (!Hls.isSupported()) { hlsUnplayable(video); return; }
            destroyModalHls();
            modalHls = new Hls({ capLevelToPlayerSize: true });
            modalHls.on(Hls.Events.ERROR, function (evt, data) {
                if (data && data.fatal) { destroyModalHls(); hlsUnplayable(video); }
            });
            modalHls.loadSource(url);
            modalHls.attachMedia(video);
        }).fail(function () { hlsUnplayable(video); });
    }

    function openVideoModal(v) {
        var player = '';
        var platform = String(v.platform || '').toUpperCase();

        if (platform === 'YOUTUBE' && youtubeEmbed(v)) {
            player = '<iframe src="' + escHtml(youtubeEmbed(v)) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
        } else if (platform === 'INSTAGRAM' && instagramEmbed(v)) {
            player = '<iframe src="' + escHtml(instagramEmbed(v)) + '" frameborder="0" scrolling="no" allow="autoplay; encrypted-media" allowfullscreen></iframe>';
        } else if (v.videoUrl && isHlsUrl(mediaUrl(v.videoUrl))) {
            player = '<video controls autoplay muted playsinline></video>';
        } else if (v.videoUrl) {
            player = '<video src="' + escHtml(mediaUrl(v.videoUrl)) + '" controls autoplay muted playsinline></video>';
        } else if (thumbSource(v)) {
            player = '<img src="' + escHtml(thumbSource(v)) + '" alt="" />';
        } else {
            player = '<div class="byvano-video-thumb-placeholder">' + icon('video', 22) + '</div>';
        }

        destroyModalHls();
        $('#video-modal-player').html(player);
        if (v.videoUrl && isHlsUrl(mediaUrl(v.videoUrl))) {
            playHlsInto($('#video-modal-player video').get(0), mediaUrl(v.videoUrl));
        }

        var badges = chip(platformLabel(v.platform));
        var status = String(v.status || '').toUpperCase();
        if (status) {
            badges += chip(statusLabel(status));
        }
        $('#video-modal-badges').html(badges);
        $('#video-modal-title').text(videoTitle(v));

        state.openVideoId = String(v.id);
        $('#video-modal-rename').val(String(v.title || ''));
        $('#video-modal-error').addClass('byvano-hidden').text('');
        $('#video-modal-save-title').prop('disabled', false).text(t('rename', 'Rename'));
        $('#video-modal-delete').prop('disabled', false).removeData('armed').text(t('deleteVideo', 'Delete video'));

        var meta = [];
        if (v.platform === 'UPLOAD') meta.push(num(v.viewCount) + ' ' + t('views'));
        if (v.duration) meta.push(fmtDuration(v.duration));
        if (v.importedAt || v.createdAt) meta.push(fmtDate(v.importedAt || v.createdAt));
        var tagCount = tagCountOf(v);
        if (tagCount) meta.push(tagCount + ' ' + t('tags'));
        $('#video-modal-meta').text(meta.join(' · '));

        $('#video-modal').css('display', 'flex');
    }

    function closeVideoModal() {
        destroyModalHls();
        $('#video-modal').hide();
        // Stop playback when the dialog closes.
        $('#video-modal-player').empty();
        state.openVideoId = null;
    }

    function videoModalError(message) {
        $('#video-modal-error').text(message).removeClass('byvano-hidden');
    }

    $(document).on('click', '#video-modal-save-title', function () {
        if (!state.openVideoId) return;
        var id = state.openVideoId;
        var btn = $(this);
        var title = String($('#video-modal-rename').val() || '').trim();

        if (!title) {
            videoModalError(t('titleNeeded', 'Please enter a title.'));
            return;
        }

        btn.prop('disabled', true).text(t('saving'));
        $('#video-modal-error').addClass('byvano-hidden').text('');

        ajax('byvano_rename_video', { video_id: id, title: title }, function (res) {
            btn.prop('disabled', false).text(t('rename', 'Rename'));
            if (!res.success) {
                videoModalError(errMsg(res));
                return;
            }
            var saved = (res.data.video && res.data.video.title) || title;
            state.videos.forEach(function (v) { if (String(v.id) === id) v.title = saved; });
            $('#video-modal-title').text(saved);
            $('#video-modal-rename').val(saved);
            renderVideoGrid();
            notify(res.data.message || t('renamed', 'Video renamed.'), 'success');
        });
    });

    $(document).on('keydown', '#video-modal-rename', function (e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            $('#video-modal-save-title').trigger('click');
        }
    });

    // Two clicks to delete: the first arms the button, the second confirms.
    $(document).on('click', '#video-modal-delete', function () {
        if (!state.openVideoId) return;
        var id = state.openVideoId;
        var btn = $(this);

        if (!btn.data('armed')) {
            btn.data('armed', true).text(t('confirmDeleteVideo', 'Click again to delete permanently'));
            return;
        }

        btn.prop('disabled', true).text(t('deleting', 'Deleting…'));
        $('#video-modal-error').addClass('byvano-hidden').text('');

        ajax('byvano_delete_video', { video_id: id }, function (res) {
            if (!res.success) {
                // Includes the "used by a scheduled post" case (HTTP 409).
                btn.prop('disabled', false).removeData('armed').text(t('deleteVideo', 'Delete video'));
                videoModalError(errMsg(res));
                return;
            }
            state.videos = state.videos.filter(function (v) { return String(v.id) !== id; });
            if (String(state.selectedVideoId) === id) state.selectedVideoId = null;
            state.overview = null;
            closeVideoModal();
            renderVideoGrid();
            renderVideoLimitBanner();
            notify(res.data.message, 'success');
        });
    });

    $(document).on('click', '#video-modal-close', closeVideoModal);
    $(document).on('click', '#video-modal', function (e) {
        if ($(e.target).is('#video-modal')) closeVideoModal();
    });

    // Import dropdown
    $(document).on('click', '#btn-import-menu', function (e) {
        e.stopPropagation();
        var menu = $('#import-dropdown').toggleClass('show');
        $(this).attr('aria-expanded', menu.hasClass('show') ? 'true' : 'false');
    });

    $(document).on('click', function () {
        $('#import-dropdown').removeClass('show');
        $('#btn-import-menu').attr('aria-expanded', 'false');
    });

    $(document).on('click', '.byvano-dropdown-item', function () {
        if ($(this).is(':disabled')) return;
        var platform = $(this).data('platform');
        $('#import-dropdown').removeClass('show');
        if (atVideoLimit()) {
            notify(limitMessage(), 'error');
            return;
        }
        openImportPicker(platform);
    });

    // ── IMPORT PICKER ──────────────────────────
    var picker = {
        platform: null,
        videos: [],
        selected: {},
        cap: null,
        plan: 'FREE',
        search: '',
        sort: 'newest'
    };

    function pickerCount() {
        return Object.keys(picker.selected).length;
    }

    function openImportPicker(platform) {
        picker.platform = platform;
        picker.videos = [];
        picker.selected = {};
        picker.cap = null;
        picker.search = '';
        picker.sort = 'newest';
        $('#picker-search').val('');
        $('#picker-sort').val('newest');
        $('#picker-title').text(sprintf1(t('importFrom'), platformLabel(platform.toUpperCase())));
        $('#picker-subtitle').text('');
        $('#picker-count').text('');
        $('#picker-import').prop('disabled', true).text(t('import'));
        $('#picker-body').html('<div class="byvano-loading-spinner">' + escHtml(t('loading')) + '</div>');
        $('#import-picker-modal').css('display', 'flex');

        ajax('byvano_fetch_available_videos', { platform: platform }, function (res) {
            if (picker.platform !== platform) return;
            if (!res.success) {
                $('#picker-body').html(
                    emptyState(errMsg(res), 'picker-reconnect', t('reconnect'), 'plug')
                );
                return;
            }
            picker.videos = res.data.videos || [];
            var limit = res.data.limit || {};
            picker.cap = (limit.remaining === null || typeof limit.remaining === 'undefined') ? null : limit.remaining;
            picker.plan = res.data.plan || 'FREE';
            $('#picker-subtitle').text(
                picker.cap !== null
                    ? sprintf1(t('pickerCapNote'), picker.cap)
                    : t('pickerNote')
            );
            renderPicker();
        });
    }

    function pickerFiltered() {
        var q = (picker.search || '').trim().toLowerCase();
        var list = picker.videos.filter(function (v) {
            return !q || (v.title || '').toLowerCase().indexOf(q) !== -1;
        });
        if (picker.sort === 'newest') {
            list.sort(function (a, b) { return new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0); });
        } else if (picker.sort === 'oldest') {
            list.sort(function (a, b) { return new Date(a.publishedAt || 0) - new Date(b.publishedAt || 0); });
        } else if (picker.sort === 'views') {
            list.sort(function (a, b) { return (b.viewCount || 0) - (a.viewCount || 0); });
        }
        return list;
    }

    function renderPicker() {
        var list = pickerFiltered();
        var body = $('#picker-body');

        if (picker.videos.length === 0) {
            body.html(emptyState(sprintf1(t('noVideosOnAccount'), platformLabel(picker.platform.toUpperCase())), '', '', 'video'));
            updatePickerFooter();
            return;
        }
        if (list.length === 0) {
            body.html('<p class="byvano-desc byvano-centered-note">' + escHtml(t('noMatches')) + '</p>');
            updatePickerFooter();
            return;
        }

        var atCap = picker.cap !== null && pickerCount() >= picker.cap;
        var html = '<div class="byvano-picker-grid">';
        list.forEach(function (v) {
            var sel = !!picker.selected[v.platformVideoId];
            var disabled = v.alreadyImported || (!sel && atCap);
            var dur = fmtDuration(v.duration);
            html += '<div class="byvano-picker-card' + (sel ? ' selected' : '') + (disabled ? ' disabled' : '') + '" role="checkbox" aria-checked="' + (sel ? 'true' : 'false') + '"' + (disabled ? ' aria-disabled="true"' : ' tabindex="0"') + ' data-pick="' + escHtml(String(v.platformVideoId)) + '">';
            html += '<div class="byvano-picker-thumb">';
            if (v.thumbnailUrl) html += '<img class="byvano-thumb-img" src="' + escHtml(mediaUrl(v.thumbnailUrl)) + '" alt="" loading="lazy" referrerpolicy="no-referrer" data-fallback-video="" />';
            else html += '<span class="byvano-picker-thumb-ph">' + icon('video', 20) + '</span>';
            html += '<span class="byvano-picker-check">' + icon('check', 12) + '</span>';
            if (v.alreadyImported) html += '<span class="byvano-picker-badge">' + escHtml(t('imported')) + '</span>';
            if (dur) html += '<span class="byvano-picker-dur">' + dur + '</span>';
            html += '</div>';
            html += '<div class="byvano-picker-meta"><div class="byvano-picker-vtitle">' + escHtml(v.title || t('untitled')) + '</div>';
            html += '<div class="byvano-picker-vdate">' + escHtml(fmtShortDate(v.publishedAt)) + '</div></div>';
            html += '</div>';
        });
        html += '</div>';
        body.html(html);
        bindThumbFallbacks(body);
        updatePickerFooter();
    }

    function updatePickerFooter() {
        var n = pickerCount();
        var capTxt = picker.cap === null ? '∞' : picker.cap;

        if (picker.cap !== null && picker.cap <= 0) {
            $('#picker-count').html(
                '<span class="byvano-limit-warning">' + escHtml(sprintf1(t('planLimitReached'), picker.plan)) + '</span>'
            );
        } else {
            var reached = (picker.cap !== null && n >= picker.cap) ? ' <span class="byvano-limit-warning">' + escHtml(t('limitReached')) + '</span>' : '';
            $('#picker-count').html(escHtml(t('selected')) + ' <strong>' + n + '</strong> / ' + escHtml(String(capTxt)) + reached);
        }

        $('#picker-import').prop('disabled', n === 0).text(n > 0 ? (t('import') + ' ' + n) : t('import'));
    }

    $(document).on('click', '.byvano-picker-card', function () {
        if ($(this).hasClass('disabled')) return;
        var id = $(this).data('pick');
        if (picker.selected[id]) {
            delete picker.selected[id];
        } else {
            if (picker.cap !== null && pickerCount() >= picker.cap) return;
            picker.selected[id] = true;
        }
        renderPicker();
    });

    $(document).on('keydown', '.byvano-picker-card', function (e) {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault();
        var id = $(this).attr('data-pick');
        $(this).trigger('click');
        $('.byvano-picker-card').filter(function () { return $(this).attr('data-pick') === id; }).trigger('focus');
    });

    $(document).on('input', '#picker-search', function () {
        picker.search = $(this).val();
        renderPicker();
    });
    $(document).on('change', '#picker-sort', function () {
        picker.sort = $(this).val();
        renderPicker();
    });
    $(document).on('click', '#picker-select-all', function () {
        var list = pickerFiltered();
        picker.selected = {};
        for (var i = 0; i < list.length; i++) {
            if (list[i].alreadyImported) continue;
            if (picker.cap !== null && pickerCount() >= picker.cap) break;
            picker.selected[list[i].platformVideoId] = true;
        }
        renderPicker();
    });
    $(document).on('click', '#picker-deselect-all', function () {
        picker.selected = {};
        renderPicker();
    });

    function closePicker() {
        $('#import-picker-modal').hide();
    }
    $(document).on('click', '#picker-close, #picker-cancel', closePicker);
    $(document).on('click', '#import-picker-modal', function (e) {
        if ($(e.target).is('#import-picker-modal')) closePicker();
    });
    $(document).on('click', '#picker-reconnect', function () {
        closePicker();
        switchTab('connect');
    });

    $(document).on('click', '#picker-import', function () {
        var ids = Object.keys(picker.selected);
        if (ids.length === 0) return;
        var btn = $(this);
        btn.prop('disabled', true).text(t('importing'));

        var data = { platform: picker.platform };
        ids.forEach(function (id, i) { data['videoIds[' + i + ']'] = id; });

        ajax('byvano_import_videos', data, function (res) {
            if (res.success) {
                closePicker();
                notify((res.data && res.data.message) || t('saved'), 'success');
                state.overview = null;
                loadVideos();
            } else {
                btn.prop('disabled', false).text(t('import') + ' ' + ids.length);
                notify(errMsg(res), 'error');
            }
        });
    });

    // ── UPLOAD ─────────────────────────────────
    function resetUpload() {
        state.uploadFile = null;
        state.uploadXhr = null;
        $('#upload-file-input').val('');
        $('#upload-filename').text('');
        $('#upload-progress').hide();
        $('#upload-progress-fill').css('width', '0%');
        $('#upload-submit').prop('disabled', true).text(t('uploadVideo', 'Upload video'));
        $('#upload-cancel').text(t('cancel', 'Cancel'));
    }

    function closeUpload() {
        if (state.uploadXhr) return;
        $('#upload-modal').hide();
    }

    $(document).on('click', '#btn-upload-video', function () {
        resetUpload();
        if (atVideoLimit()) {
            $('#upload-error').html(
                escHtml(limitMessage()) + ' <a href="#billing" class="byvano-upgrade-link">'
                + escHtml(t('upgradePlan', 'Upgrade plan')) + '</a>'
            ).show();
        } else {
            $('#upload-error').hide().empty();
        }
        $('#upload-modal').css('display', 'flex');
    });

    $(document).on('click', '.byvano-upgrade-link', function (e) {
        e.preventDefault();
        closeUpload();
        $('#addurl-modal').hide();
        closeCreateWidget();
        switchTab('billing');
    });

    $(document).on('click', '#upload-close', closeUpload);
    $(document).on('click', '#upload-modal', function (e) {
        if ($(e.target).is('#upload-modal')) closeUpload();
    });

    $(document).on('change', '#upload-file-input', function () {
        var file = this.files && this.files[0];
        if (!file) return;
        state.uploadFile = file;
        $('#upload-filename').text(file.name + ' (' + (file.size / (1024 * 1024)).toFixed(1) + ' MB)');
        if (!atVideoLimit()) {
            $('#upload-error').hide().empty();
            $('#upload-submit').prop('disabled', false);
        }
    });

    $(document).on('click', '#upload-submit', function () {
        if (!state.uploadFile) return;
        if (atVideoLimit()) {
            notify(limitMessage(), 'error');
            return;
        }

        var formData = new FormData();
        formData.append('action', 'byvano_upload_video');
        formData.append('nonce', byvanoAdmin.nonce);
        formData.append('video', state.uploadFile);

        $('#upload-error').hide().empty();
        $('#upload-progress').show();
        $('#upload-status-text').text(t('uploading'));
        $('#upload-progress-fill').css('width', '2%');
        $('#upload-submit').prop('disabled', true).text(t('uploading'));
        $('#upload-cancel').text(t('cancelUpload', 'Cancel upload'));

        state.uploadXhr = $.ajax({
            url: byvanoAdmin.ajaxUrl,
            type: 'POST',
            data: formData,
            processData: false,
            contentType: false,
            xhr: function () {
                var xhr = new XMLHttpRequest();
                xhr.upload.addEventListener('progress', function (e) {
                    if (e.lengthComputable) {
                        var pct = Math.round((e.loaded / e.total) * 100);
                        $('#upload-progress-fill').css('width', pct + '%');
                        $('#upload-status-text').text(
                            pct < 100 ? t('uploading') + ' ' + pct + '%' : t('savingUpload', 'Saving…')
                        );
                    }
                });
                return xhr;
            },
            success: function (res) {
                state.uploadXhr = null;
                if (res.success) {
                    notify((res.data && res.data.message) || t('uploadComplete'), 'success');
                    $('#upload-modal').hide();
                    resetUpload();
                    state.overview = null;
                    loadVideos();
                } else {
                    $('#upload-progress').hide();
                    var msg = errMsg(res);
                    var html = escHtml(msg);
                    if (res.data && res.data.upgradeRequired) {
                        html += ' <a href="#billing" class="byvano-upgrade-link">' + escHtml(t('upgradePlan', 'Upgrade plan')) + '</a>';
                    }
                    $('#upload-error').html(html).show();
                    $('#upload-submit').prop('disabled', false).text(t('uploadVideo', 'Upload video'));
                    $('#upload-cancel').text(t('cancel', 'Cancel'));
                }
            },
            error: function (xhr, status) {
                state.uploadXhr = null;
                $('#upload-progress').hide();
                $('#upload-submit').prop('disabled', false).text(t('uploadVideo', 'Upload video'));
                $('#upload-cancel').text(t('cancel', 'Cancel'));
                if (status !== 'abort') {
                    $('#upload-error').text(t('uploadFailed')).show();
                }
            }
        });
    });

    // ── ADD BY URL (MP4 / HLS link the merchant hosts elsewhere) ──
    function resetAddUrl() {
        $('#addurl-title, #addurl-video, #addurl-thumb').val('');
        $('#addurl-error').hide().empty();
        $('#addurl-submit').prop('disabled', false).text(t('addVideo', 'Add video'));
    }

    function closeAddUrl() {
        if (state.addUrlBusy) return;
        $('#addurl-modal').hide();
    }

    function addUrlError(html) {
        $('#addurl-error').html(html).show();
    }

    // Mirrors the server's checks so the common mistakes are caught at once.
    function checkVideoLink(url) {
        var u;
        try { u = new URL(url); } catch (e) { return t('addUrlInvalid', 'Paste a full https:// link to an .mp4 or .m3u8 file.'); }
        if (u.protocol !== 'https:') return t('addUrlHttps', 'The video URL must start with https://.');
        if (!/\.(mp4|m4v|webm|mov|m3u8)$/i.test(u.pathname)) {
            return t('addUrlType', 'Paste a direct link to a video file (.mp4, .webm, .mov) or an HLS playlist (.m3u8).');
        }
        return '';
    }

    $(document).on('click', '#btn-add-url', function () {
        resetAddUrl();
        if (atVideoLimit()) {
            addUrlError(
                escHtml(limitMessage()) + ' <a href="#billing" class="byvano-upgrade-link">'
                + escHtml(t('upgradePlan', 'Upgrade plan')) + '</a>'
            );
        }
        $('#addurl-modal').css('display', 'flex');
        $('#addurl-video').trigger('focus');
    });

    $(document).on('click', '#addurl-close, #addurl-cancel', closeAddUrl);
    $(document).on('click', '#addurl-modal', function (e) {
        if ($(e.target).is('#addurl-modal')) closeAddUrl();
    });

    $(document).on('submit', '#addurl-form', function (e) {
        e.preventDefault();
        var videoUrl = String($('#addurl-video').val() || '').trim();
        var thumbUrl = String($('#addurl-thumb').val() || '').trim();
        var title = String($('#addurl-title').val() || '').trim();

        if (!videoUrl) { addUrlError(escHtml(t('addUrlNeeded', 'Paste the video URL.'))); return; }
        var problem = checkVideoLink(videoUrl);
        if (problem) { addUrlError(escHtml(problem)); return; }
        if (thumbUrl && !/^https:\/\//i.test(thumbUrl)) {
            addUrlError(escHtml(t('addUrlThumb', 'The thumbnail URL must start with https://.')));
            return;
        }
        if (!title) {
            // Default title: the file name, e.g. "playlist" is useless, so use the folder for HLS.
            try {
                var parts = new URL(videoUrl).pathname.split('/').filter(Boolean);
                var last = parts.length ? parts[parts.length - 1] : '';
                title = /^(playlist|index|master)\.m3u8$/i.test(last) && parts.length > 1 ? parts[parts.length - 2] : last.replace(/\.[a-z0-9]+$/i, '');
            } catch (err) { title = ''; }
            title = title || t('untitledVideo', 'Untitled video');
        }

        $('#addurl-error').hide().empty();
        state.addUrlBusy = true;
        $('#addurl-submit').prop('disabled', true).text(t('saving'));

        ajax('byvano_add_video_url', { title: title, video_url: videoUrl, thumbnail_url: thumbUrl }, function (res) {
            state.addUrlBusy = false;
            if (res.success) {
                notify((res.data && res.data.message) || t('videoAdded', 'Video added.'), 'success');
                $('#addurl-modal').hide();
                resetAddUrl();
                state.overview = null;
                loadVideos();
            } else {
                $('#addurl-submit').prop('disabled', false).text(t('addVideo', 'Add video'));
                var html = escHtml(errMsg(res));
                if (res.data && res.data.upgradeRequired) {
                    html += ' <a href="#billing" class="byvano-upgrade-link">' + escHtml(t('upgradePlan', 'Upgrade plan')) + '</a>';
                }
                addUrlError(html);
            }
        });
    });

    $(document).on('click', '#upload-cancel', function () {
        if (state.uploadXhr) {
            state.uploadXhr.abort();
            state.uploadXhr = null;
            $('#upload-progress').hide();
            $('#upload-submit').prop('disabled', false).text(t('uploadVideo', 'Upload video'));
            $('#upload-cancel').text(t('cancel', 'Cancel'));
            return;
        }
        closeUpload();
    });

    // ── TAG PRODUCTS ───────────────────────────
    function loadTagging() {
        ajax('byvano_fetch_videos', {}, function (res) {
            state.videos = res.success ? (res.data.videos || []) : [];
            renderTagVideoList();

            // Select the first video automatically, like the web dashboard,
            // so the panel is immediately usable.
            if (!state.selectedVideoId && state.videos.length) {
                selectTagVideo(state.videos[0].id);
            }
        });

        // Products load straight away rather than waiting for a search.
        if (state.products.length === 0) {
            loadProducts({ reset: true });
        }
    }

    function renderTagVideoList() {
        var container = $('#tag-video-scroll');
        var filtered = state.tagFilter === 'all'
            ? state.videos
            : state.videos.filter(function (v) { return v.platform === state.tagFilter; });

        if (filtered.length === 0) {
            container.html('<div class="byvano-empty-state byvano-empty-compact"><p>' + escHtml(t('noVideosYet')) + '</p></div>');
            return;
        }

        var html = '';
        filtered.forEach(function (v) {
            var active = String(state.selectedVideoId) === String(v.id) ? ' active' : '';
            html += '<button class="byvano-tag-video-item' + active + '" data-select-video="' + escHtml(v.id) + '">';
            html += '<div class="byvano-tag-video-thumb">' + thumbHtml(v) + '</div>';
            html += '<div class="byvano-tag-video-meta">';
            html += '<div class="byvano-tag-video-name">' + escHtml(videoTitle(v)) + '</div>';
            html += '<div class="byvano-tag-video-sub">' + escHtml(platformLabel(v.platform)) + ' &middot; ' + tagCountOf(v) + ' ' + escHtml(t('tags')) + '</div>';
            html += '</div></button>';
        });
        container.html(html);
        bindThumbFallbacks(container);
    }

    $(document).on('click', '#tag-video-list .byvano-filter-btn', function () {
        $('#tag-video-list .byvano-filter-btn').removeClass('active');
        $(this).addClass('active');
        state.tagFilter = $(this).data('filter');
        renderTagVideoList();
    });

    $(document).on('click', '[data-select-video]', function () {
        selectTagVideo($(this).data('select-video'));
    });

    function selectTagVideo(id) {
        state.selectedVideoId = id;
        $('.byvano-tag-video-item').removeClass('active');
        $('[data-select-video="' + id + '"]').addClass('active');

        ajax('byvano_fetch_tags', { video_id: id }, function (res) {
            if (state.selectedVideoId !== id) return;
            state.tags = res.success ? (res.data.tags || []) : [];
            renderTagPreview();
            renderTaggedProducts();
            renderProducts();
        });
    }

    function renderTagPreview() {
        var container = $('#tag-preview');
        var video = null;
        state.videos.forEach(function (v) { if (String(v.id) === String(state.selectedVideoId)) video = v; });

        if (!video) {
            container.html('<div class="byvano-tag-empty-preview"><span class="byvano-empty-icon byvano-tone-vc">' + icon('tag', 22) + '</span><p>' + escHtml(t('selectVideoFirst')) + '</p></div>');
            return;
        }

        var html = '<div class="byvano-tag-preview-video">';
        html += '<span class="byvano-thumb-wrap">' + thumbHtml(video) + '</span>';

        state.tags.forEach(function (tag, i) {
            html += '<div class="byvano-tag-overlay" style="top:' + (15 + i * 14) + '%;">';
            if (safeUrl(tag.productImage)) html += '<img src="' + escHtml(safeUrl(tag.productImage)) + '" class="byvano-tag-overlay-img" alt="" />';
            html += '<span>' + escHtml((tag.productTitle || '').substring(0, 18)) + '</span>';
            html += '<button type="button" class="byvano-tag-overlay-remove" data-remove-tag="' + escHtml(tag.id) + '" aria-label="' + escAttr(t('remove', 'Remove')) + '">' + icon('x', 11) + '</button>';
            html += '</div>';
        });

        html += '</div>';
        container.html(html);
        bindThumbFallbacks(container);
    }

    function renderTaggedProducts() {
        var container = $('#tagged-products');
        if (state.tags.length === 0) {
            container.html('');
            return;
        }

        var html = '<div class="byvano-tagged-header">' + escHtml(t('taggedProducts')) + '</div>';
        state.tags.forEach(function (tag) {
            html += '<div class="byvano-tagged-chip">';
            if (safeUrl(tag.productImage)) html += '<img src="' + escHtml(safeUrl(tag.productImage)) + '" alt="" />';
            html += '<span>' + escHtml(tag.productTitle) + '</span>';
            html += '<button type="button" class="byvano-tagged-remove" data-remove-tag="' + escHtml(tag.id) + '" aria-label="' + escAttr(t('remove', 'Remove')) + '">' + icon('x', 12) + '</button>';
            html += '</div>';
        });
        container.html(html);
    }

    $(document).on('click', '[data-remove-tag]', function (e) {
        e.stopPropagation();
        var tagId = $(this).data('remove-tag');
        removeTag(tagId);
    });

    function removeTag(tagId) {
        ajax('byvano_remove_tag', { tag_id: tagId }, function (res) {
            if (res.success) {
                state.tags = state.tags.filter(function (x) { return String(x.id) !== String(tagId); });
                renderTagPreview();
                renderTaggedProducts();
                renderProducts();
                state.overview = null;
            } else {
                notify(errMsg(res), 'error');
            }
        });
    }

    // Products list — loads on open, supports title/SKU search and paging.
    function loadProducts(opts) {
        opts = opts || {};
        if (opts.reset) {
            state.productPage = 1;
            state.products = [];
        }
        state.productLoading = true;
        var token = state.productToken = (state.productToken || 0) + 1;

        if (opts.reset) {
            $('#product-search-results').html('<div class="byvano-loading-spinner">' + escHtml(t('loading')) + '</div>');
        }
        $('#product-load-more-wrap').html('<div class="byvano-loading-spinner">' + escHtml(t('loading')) + '</div>');

        ajax('byvano_search_products', {
            query: state.productSearch,
            search_type: state.productMode,
            page: state.productPage
        }, function (res) {
            if (token !== state.productToken) return;
            state.productLoading = false;
            if (!res.success) {
                $('#product-search-results').html('<p class="byvano-desc byvano-centered-note">' + escHtml(errMsg(res)) + '</p>');
                $('#product-load-more-wrap').empty();
                return;
            }
            state.products = state.products.concat(res.data.products || []);
            state.productHasMore = !!res.data.hasMore;
            renderProducts();
        });
    }

    function renderProducts() {
        var container = $('#product-search-results');

        if (state.products.length === 0) {
            container.html('<p class="byvano-desc byvano-centered-note">' + escHtml(
                state.productSearch ? t('noProducts') : t('noProductsAtAll', 'No published WooCommerce products found.')
            ) + '</p>');
            $('#product-load-more-wrap').empty();
            return;
        }

        var html = '';
        state.products.forEach(function (p) {
            var tag = null;
            state.tags.forEach(function (x) {
                if (String(x.productId) === String(p.id) || String(x.shopifyProductId) === String(p.id)) tag = x;
            });
            var tagged = !!tag;

            html += '<div class="byvano-product-item' + (tagged ? ' tagged' : '') + '" data-product-id="' + escHtml(p.id) + '"'
                + (tagged ? ' data-tag-id="' + escHtml(tag.id) + '"' : '') + '>';
            html += '<div class="byvano-product-img">';
            if (safeUrl(p.image)) html += '<img src="' + escHtml(safeUrl(p.image)) + '" alt="" loading="lazy" />';
            else html += '<span class="byvano-product-img-placeholder">' + icon('box', 16) + '</span>';
            html += '</div>';
            html += '<div class="byvano-product-detail">';
            html += '<div class="byvano-product-name">' + escHtml(p.title) + '</div>';
            html += '<div class="byvano-product-price">';
            if (p.sku) html += '<span class="byvano-product-sku">' + escHtml(t('sku', 'SKU')) + ': ' + escHtml(p.sku) + '</span> ';
            html += escHtml(p.priceRaw || '');
            html += '</div>';
            html += '</div>';
            html += '<div class="byvano-product-action" title="' + escHtml(tagged ? t('clickToUntag', 'Click to untag') : t('clickToTag', 'Click to tag')) + '">'
                + (tagged ? icon('check', 14) : icon('plus', 14)) + '</div>';
            html += '</div>';
        });

        container.html(html);

        if (state.productHasMore) {
            $('#product-load-more-wrap').html(
                '<button type="button" class="byvano-btn byvano-btn-outline byvano-load-more" id="product-load-more">'
                + escHtml(t('loadMore', 'Load more products')) + '</button>'
            );
        } else {
            $('#product-load-more-wrap').empty();
        }
    }

    $(document).on('click', '#product-load-more', function () {
        if (state.productLoading) return;
        state.productPage += 1;
        loadProducts();
    });

    $(document).on('click', '#product-search-mode .byvano-filter-btn', function () {
        $('#product-search-mode .byvano-filter-btn').removeClass('active');
        $(this).addClass('active');
        state.productMode = $(this).data('mode');
        state.productSearch = $('#product-search-input').val().trim();
        loadProducts({ reset: true });
    });

    $(document).on('click', '#product-search-btn', function () {
        state.productSearch = $('#product-search-input').val().trim();
        loadProducts({ reset: true });
    });

    $(document).on('keydown', '#product-search-input', function (e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            state.productSearch = $(this).val().trim();
            loadProducts({ reset: true });
        }
    });

    // Clicking a product tags it; clicking a tagged product removes the tag.
    $(document).on('click', '.byvano-product-item', function () {
        var el = $(this);
        var productId = String(el.data('product-id'));

        if (el.hasClass('tagged')) {
            var tagId = el.data('tag-id');
            if (tagId) removeTag(tagId);
            return;
        }

        if (!state.selectedVideoId) {
            notify(t('selectVideoFirst'), 'error');
            return;
        }

        var product = null;
        state.products.forEach(function (p) { if (String(p.id) === productId) product = p; });
        if (!product) return;

        el.addClass('tagged');
        el.find('.byvano-product-action').html('…');
        var forVideo = state.selectedVideoId;

        ajax('byvano_add_tag', {
            video_id: forVideo,
            product_id: product.id,
            product_title: product.title,
            product_price: product.priceRaw || '',
            product_image: product.image || '',
            product_url: product.url || ''
        }, function (res) {
            if (res.success) {
                state.overview = null;
                if (state.selectedVideoId !== forVideo) return;
                state.tags.push(res.data.tag || {});
                renderTagPreview();
                renderTaggedProducts();
                renderProducts();
                state.overview = null;
            } else {
                el.removeClass('tagged');
                el.find('.byvano-product-action').html(icon('plus', 14));
                notify(errMsg(res), 'error');
            }
        });
    });

    // ── WIDGETS ────────────────────────────────
    function loadWidgets() {
        ajax('byvano_fetch_widgets', {}, function (res) {
            if (!res.success) {
                $('#widget-list').html('<div class="byvano-card">' + emptyState(errMsg(res), '', '', 'alert') + '</div>');
                return;
            }
            state.widgets = res.data.widgets || [];

            // Saved storefront slots, so a widget that was auto-placed when it
            // was created shows as selected without a page reload.
            var placements = res.data.placements || {};
            ['homepage', 'product', 'shop'].forEach(function (slot) {
                if (typeof placements[slot] === 'string') {
                    $('#placement-' + slot + '-widget').attr('data-selected', placements[slot]).val(placements[slot]);
                }
            });

            renderWidgetList();
            populatePlacementDropdowns();
        });
        ajax('byvano_fetch_videos', {}, function (res) {
            state.videos = res.success ? (res.data.videos || []) : [];
            // The editor may already be open; give it the video list.
            if ($('#create-widget-form').is(':visible')) {
                renderWidgetVideoGrid();
            }
        });
    }

    var WIDGET_TYPE_NAMES = {
        CAROUSEL: t('typeCarousel', 'Carousel'),
        STORIES: t('typeStories', 'Stories'),
        GRID: t('typeGrid', 'Grid'),
        FLOATING: t('typeFloating', 'Floating'),
        INLINE: t('typeInline', 'Inline')
    };
    var WIDGET_PLACEMENT_NAMES = {
        HOMEPAGE: t('placeHomepage', 'Homepage'),
        PRODUCT_PAGE: t('placeProduct', 'Product page'),
        COLLECTION_PAGE: t('placeCollection', 'Shop / category'),
        CUSTOM: t('placeCustom', 'Custom embed')
    };

    // Error text for an inline message. A plan limit (HTTP 403 with
    // upgradeRequired) also links to Settings → Plan & billing.
    function inlineError(res) {
        var html = escHtml(errMsg(res));
        if (res && res.data && res.data.upgradeRequired) html += upgradeLink();
        return html;
    }

    // Message above the list: errors from delete, edit-load and on / off.
    function widgetMessage(res) {
        if (!res) {
            $('#widget-msg').empty();
            return;
        }
        $('#widget-msg').html('<div class="byvano-inline-warning">' + inlineError(res) + '</div>');
    }

    function renderWidgetList() {
        var container = $('#widget-list');

        if (state.widgets.length === 0) {
            container.html('<div class="byvano-card">' + emptyState(t('noWidgetsBody'), 'btn-create-widget-empty', t('createWidget', 'Create widget'), 'widget') + '</div>');
            return;
        }

        // One card per widget, as on the web dashboard.
        var html = '';
        state.widgets.forEach(function (w) {
            var id = escAttr(w.id);
            var shortcode = '[byvano_video widget="' + w.id + '"]';
            var preview = $.isArray(w.preview) ? w.preview : [];
            var total = Number(widgetVideoLabel(w)) || 0;

            html += '<div class="byvano-card byvano-widget-card">';
            html += '<div class="byvano-widget-top">';
            html += '<span class="byvano-row-icon byvano-row-icon-lg byvano-tone-vc">' + icon('widget', 18) + '</span>';
            html += '<div class="byvano-widget-main"><b title="' + escAttr(w.name) + '">' + escHtml(w.name) + '</b>';
            html += '<small>' + escHtml(WIDGET_TYPE_NAMES[w.type] || w.type) + ' · '
                + escHtml(WIDGET_PLACEMENT_NAMES[w.placement] || w.placement || '') + '</small></div>';
            html += '<span data-widget-pill="' + id + '">' + widgetPill(!!w.isActive) + '</span>';
            html += '<input type="checkbox" class="byvano-toggle" data-toggle-widget="' + id + '"' + (w.isActive ? ' checked' : '')
                + ' aria-label="' + escAttr(sprintf1(t('toggleWidget', 'Show "%s" on the storefront'), w.name)) + '" />';
            html += '</div>';

            html += '<div class="byvano-widget-bottom">';
            html += '<div class="byvano-widget-strip">';
            if (!total) {
                html += '<small class="byvano-dim">' + escHtml(t('noWidgetVideos', 'No videos in this widget.')) + '</small>';
            } else {
                preview.forEach(function (p) {
                    var src = mediaUrl(p && p.thumbnail);
                    html += '<span class="byvano-widget-thumb" title="' + escAttr((p && p.title) || '') + '">';
                    html += src
                        ? '<img class="byvano-thumb-img" src="' + escHtml(src) + '" alt="" loading="lazy" referrerpolicy="no-referrer" data-fallback-video="" />'
                        : '<div class="byvano-video-thumb-placeholder">' + icon('video', 12) + '</div>';
                    html += '</span>';
                });
                if (total > preview.length) {
                    html += '<span class="byvano-widget-thumb byvano-widget-thumb-more">+' + (total - preview.length) + '</span>';
                }
            }
            html += '</div>';
            html += '<small class="byvano-widget-count">' + escHtml(Number(total) === 1 ? t('widgetVideoCountOne', '1 video') : sprintf1(t('widgetVideoCount', '%s videos'), num(total))) + '</small>';
            html += '<div class="byvano-widget-actions">';
            html += '<button type="button" class="byvano-btn byvano-btn-sm byvano-btn-outline" data-copy-shortcode="' + id + '">' + escHtml(t('copyShortcode', 'Copy shortcode')) + '</button>';
            html += '<button type="button" class="byvano-btn byvano-btn-sm byvano-btn-outline" data-edit-widget="' + id + '">' + icon('edit', 14) + escHtml(t('edit', 'Edit')) + '</button>';
            html += '<button type="button" class="byvano-btn byvano-btn-sm byvano-btn-ghost byvano-btn-ghost-danger" data-delete-widget="' + id + '" data-widget-name="' + escAttr(w.name) + '">' + icon('trash', 14) + escHtml(t('delete')) + '</button>';
            html += '</div></div>';
            html += '<code class="byvano-widget-code" title="' + escAttr(shortcode) + '">' + escHtml(shortcode) + '</code>';
            html += '</div>';
        });

        container.html(html);
        bindThumbFallbacks(container);
    }

    function widgetPill(active) {
        return active ? pill('ok', t('live', 'Live'), true) : pill('neutral', t('hidden', 'Hidden'));
    }

    function populatePlacementDropdowns() {
        var selects = ['#placement-homepage-widget', '#placement-product-widget', '#placement-shop-widget'];

        selects.forEach(function (sel) {
            // The widget options are added here, so on first render the saved
            // placement is not yet an option and .val() is empty. PHP stamps
            // the stored ID on the element so the selection survives.
            var current = $(sel).val() || $(sel).attr('data-selected') || '';
            var html = '<option value="">' + escHtml(t('none')) + '</option>';
            state.widgets.forEach(function (w) {
                var selected = current === w.id ? ' selected' : '';
                html += '<option value="' + escAttr(w.id) + '"' + selected + '>' + escHtml(w.name) + ' (' + escHtml(widgetVideoLabel(w)) + ')</option>';
            });
            $(sel).html(html);
        });
    }

    function copyText(text, btn, label) {
        function done() {
            btn.text(t('copied'));
            setTimeout(function () { btn.text(label); }, 1800);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done, function () { window.prompt(label, text); });
        } else {
            window.prompt(label, text);
        }
    }

    $(document).on('click', '[data-copy-shortcode]', function () {
        var id = cleanId($(this).attr('data-copy-shortcode'));
        copyText('[byvano_video widget="' + id + '"]', $(this), t('copyShortcode', 'Copy shortcode'));
    });

    // Switching a widget on / off re-saves it with its current settings. The
    // update call takes the whole widget, so it is fetched first.
    $(document).on('change', '[data-toggle-widget]', function () {
        var box = $(this);
        var id = cleanId(box.attr('data-toggle-widget'));
        var want = box.is(':checked');
        if (!id) return;

        box.prop('disabled', true);
        widgetMessage(null);

        function fail(res) {
            box.prop('disabled', false).prop('checked', !want);
            widgetMessage(res);
        }

        ajax('byvano_fetch_widget', { widget_id: id }, function (res) {
            var w = res.success && res.data ? res.data.widget : null;
            // Without the video list the save would empty the widget.
            if (!w || !w.id || !($.isArray(w.videoIds) || $.isArray(w.videos))) {
                fail(res.success ? { data: { message: t('genericError') } } : res);
                return;
            }

            ajax('byvano_update_widget', {
                widget_id: id,
                name: String(w.name || ''),
                type: String(w.type || 'CAROUSEL').toUpperCase(),
                placement: String(w.placement || 'HOMEPAGE').toUpperCase(),
                'videoIds[]': (w.videoIds || (w.videos || []).map(function (v) { return v.id; })).map(String),
                is_active: want ? '1' : '0'
            }, function (saved) {
                if (!saved.success) {
                    fail(saved);
                    return;
                }
                box.prop('disabled', false);
                state.widgets.forEach(function (x) { if (String(x.id) === id) x.isActive = want; });
                $('[data-widget-pill="' + id + '"]').html(widgetPill(want));
                state.overview = null;
                notify(saved.data.message, 'success');
            });
        });
    });

    $(document).on('click', '[data-delete-widget]', function () {
        state.pendingDeleteWidget = {
            id: $(this).attr('data-delete-widget'),
            name: $(this).attr('data-widget-name')
        };
        $('#delete-widget-text').text(
            sprintf1(t('deleteWidgetBody', '"%s" will stop showing on your store. This cannot be undone.'), state.pendingDeleteWidget.name)
        );
        $('#delete-widget-modal').css('display', 'flex');
    });

    $(document).on('click', '#delete-widget-cancel', function () {
        state.pendingDeleteWidget = null;
        $('#delete-widget-modal').hide();
    });

    $(document).on('click', '#delete-widget-confirm', function () {
        if (!state.pendingDeleteWidget) return;
        var btn = $(this);
        btn.prop('disabled', true).text('…');

        ajax('byvano_delete_widget', { widget_id: state.pendingDeleteWidget.id }, function (res) {
            btn.prop('disabled', false).text(t('delete'));
            $('#delete-widget-modal').hide();
            state.pendingDeleteWidget = null;
            if (res.success) {
                widgetMessage(null);
                notify(res.data.message, 'success');
                state.overview = null;
                loadWidgets();
            } else {
                widgetMessage(res);
            }
        });
    });

    function widgetFormError(html) {
        var box = $('#widget-form-error');
        if (!html) {
            box.addClass('byvano-hidden').empty();
            return;
        }
        box.html(html).removeClass('byvano-hidden');
    }

    function resetWidgetForm() {
        state.selectedVideoIds = [];
        state.widgetVideoMeta = {};
        state.widgetType = 'CAROUSEL';
        state.widgetPlacement = 'HOMEPAGE';
        state.widgetPlayback = 'popup';
        $('#widget-name-input').val('');
        $('#widget-name-error').text('');
        $('#widget-active-input').prop('checked', true);
        widgetFormError('');
        selectWidgetOptions();
    }

    function selectWidgetOptions() {
        $('#widget-type-select').val(state.widgetType);
        $('#widget-placement-select').val(state.widgetPlacement);
        $('#widget-playback-select').val(state.widgetPlayback === 'inline' ? 'inline' : 'popup');
    }

    function setWidgetFormMode(editing) {
        $('#widget-form-title').text(editing ? t('editWidget', 'Edit widget') : t('createWidget', 'Create widget'));
        $('#submit-create-widget').prop('disabled', false).text(editing ? t('saveChanges', 'Save changes') : t('createWidget', 'Create widget'));
        $('#widget-active-row').toggleClass('byvano-hidden', !editing);
    }

    $(document).on('click', '#btn-create-widget, #btn-create-widget-empty', function () {
        state.editingWidgetId = null;
        widgetMessage(null);
        resetWidgetForm();
        setWidgetFormMode(false);
        renderWidgetVideoGrid();
        $('#create-widget-form').css('display', 'flex');
    });

    // Edit: load the widget with its full, ordered video list first.
    $(document).on('click', '[data-edit-widget]', function () {
        var id = cleanId($(this).attr('data-edit-widget'));
        var btn = $(this);
        if (!id) return;

        btn.prop('disabled', true);
        widgetMessage(null);

        ajax('byvano_fetch_widget', { widget_id: id }, function (res) {
            btn.prop('disabled', false);
            if (!res.success || !res.data.widget || !res.data.widget.id) {
                widgetMessage(res.success ? { data: { message: t('genericError') } } : res);
                return;
            }

            var w = res.data.widget;
            state.editingWidgetId = String(w.id);
            resetWidgetForm();
            state.widgetType = String(w.type || 'CAROUSEL').toUpperCase();
            state.widgetPlacement = String(w.placement || 'HOMEPAGE').toUpperCase();
            state.widgetPlayback = String(w.playback || 'popup') === 'inline' ? 'inline' : 'popup';
            selectWidgetOptions();
            $('#widget-name-input').val(String(w.name || ''));
            $('#widget-active-input').prop('checked', !!w.isActive);

            (w.videos || []).forEach(function (v) {
                if (v && v.id) state.widgetVideoMeta[String(v.id)] = v;
            });
            state.selectedVideoIds = (w.videoIds || (w.videos || []).map(function (v) { return v.id; })).map(String);

            setWidgetFormMode(true);
            renderWidgetVideoGrid();
            $('#create-widget-form').css('display', 'flex');
        });
    });

    function closeCreateWidget() {
        $('#create-widget-form').hide();
        state.editingWidgetId = null;
    }

    $(document).on('click', '#close-create-widget, #cancel-create-widget', closeCreateWidget);
    $(document).on('click', '#create-widget-form', function (e) {
        if ($(e.target).is('#create-widget-form')) closeCreateWidget();
    });

    $(document).on('change', '#widget-type-select', function () {
        state.widgetType = String($(this).val() || 'CAROUSEL');
    });

    $(document).on('change', '#widget-placement-select', function () {
        state.widgetPlacement = String($(this).val() || 'HOMEPAGE');
    });

    $(document).on('change', '#widget-playback-select', function () {
        state.widgetPlayback = String($(this).val()) === 'inline' ? 'inline' : 'popup';
    });

    function widgetVideoById(id) {
        var found = null;
        state.videos.forEach(function (v) { if (String(v.id) === String(id)) found = v; });
        return found || state.widgetVideoMeta[String(id)] || null;
    }

    // The selected videos, in playback order, with move / remove controls.
    function renderWidgetOrder() {
        var box = $('#widget-selected-order');
        if (state.selectedVideoIds.length === 0) {
            box.html('<p class="byvano-desc">' + escHtml(t('noVideosSelected', 'No videos selected yet. Pick videos from the list; they play in this order.')) + '</p>');
            return;
        }

        var html = '';
        var last = state.selectedVideoIds.length - 1;
        state.selectedVideoIds.forEach(function (id, i) {
            var v = widgetVideoById(id);
            html += '<div class="byvano-order-item" data-order-id="' + escAttr(id) + '">';
            html += '<span class="byvano-order-pos">' + (i + 1) + '</span>';
            html += '<span class="byvano-order-name">' + escHtml(v ? videoTitle(v) : id) + '</span>';
            html += '<button type="button" class="byvano-icon-btn byvano-icon-btn-sm" data-order-move="up"' + (i === 0 ? ' disabled' : '')
                + ' aria-label="' + escAttr(t('moveUp', 'Move up')) + '" title="' + escAttr(t('moveUp', 'Move up')) + '">' + icon('chevronUp', 13) + '</button>';
            html += '<button type="button" class="byvano-icon-btn byvano-icon-btn-sm" data-order-move="down"' + (i === last ? ' disabled' : '')
                + ' aria-label="' + escAttr(t('moveDown', 'Move down')) + '" title="' + escAttr(t('moveDown', 'Move down')) + '">' + icon('chevronDown', 13) + '</button>';
            html += '<button type="button" class="byvano-icon-btn byvano-icon-btn-sm" data-order-move="remove"'
                + ' aria-label="' + escAttr(t('remove', 'Remove')) + '" title="' + escAttr(t('remove', 'Remove')) + '">' + icon('x', 13) + '</button>';
            html += '</div>';
        });
        box.html(html);
    }

    $(document).on('click', '[data-order-move]', function () {
        var id = String($(this).closest('[data-order-id]').attr('data-order-id'));
        var move = $(this).attr('data-order-move');
        var idx = state.selectedVideoIds.indexOf(id);
        if (idx === -1) return;

        if (move === 'remove') {
            state.selectedVideoIds.splice(idx, 1);
        } else {
            var swap = move === 'up' ? idx - 1 : idx + 1;
            if (swap < 0 || swap >= state.selectedVideoIds.length) return;
            var tmp = state.selectedVideoIds[swap];
            state.selectedVideoIds[swap] = state.selectedVideoIds[idx];
            state.selectedVideoIds[idx] = tmp;
        }
        renderWidgetVideoGrid();
    });

    function renderWidgetVideoGrid() {
        var container = $('#widget-video-grid');
        renderWidgetOrder();

        if (state.videos.length === 0) {
            container.html('<p class="byvano-desc">' + escHtml(t('importFirst')) + '</p>');
            $('#selected-video-count').text('');
            return;
        }

        var html = '';
        state.videos.forEach(function (v) {
            var sel = state.selectedVideoIds.indexOf(String(v.id)) !== -1;
            html += '<div class="byvano-widget-video-item' + (sel ? ' selected' : '') + '" data-toggle-video="' + escAttr(v.id) + '">';
            html += '<div class="byvano-widget-video-thumb"><span class="byvano-thumb-wrap">' + thumbHtml(v) + '</span>';
            if (tagCountOf(v) > 0) html += '<span class="byvano-widget-video-tags">' + icon('tag', 9) + tagCountOf(v) + '</span>';
            html += '</div>';
            html += '<div class="byvano-widget-video-name">' + escHtml(videoTitle(v)) + '</div>';
            if (sel) html += '<div class="byvano-widget-video-check">' + (state.selectedVideoIds.indexOf(String(v.id)) + 1) + '</div>';
            html += '</div>';
        });
        container.html(html);
        bindThumbFallbacks(container);
        $('#selected-video-count').text('(' + state.selectedVideoIds.length + ')');
    }

    $(document).on('click', '[data-toggle-video]', function () {
        var id = String($(this).attr('data-toggle-video'));
        var idx = state.selectedVideoIds.indexOf(id);
        if (idx === -1) state.selectedVideoIds.push(id);
        else state.selectedVideoIds.splice(idx, 1);
        renderWidgetVideoGrid();
    });

    $(document).on('click', '#submit-create-widget', function () {
        var name = $('#widget-name-input').val().trim();
        var editing = state.editingWidgetId;

        if (!name) {
            $('#widget-name-error').text(t('widgetNameNeeded'));
            return;
        }
        $('#widget-name-error').text('');

        // A new widget needs at least one video; an existing one may be emptied.
        if (!editing && state.selectedVideoIds.length === 0) {
            widgetFormError(escHtml(t('selectOneVideo', 'Select at least one video for this widget.')));
            return;
        }
        widgetFormError('');

        var btn = $(this);
        btn.prop('disabled', true).text(t('saving'));

        var payload = {
            name: name,
            type: state.widgetType,
            placement: state.widgetPlacement,
            playback: state.widgetPlayback === 'inline' ? 'inline' : 'popup',
            'videoIds[]': state.selectedVideoIds
        };
        if (editing) {
            payload.widget_id = editing;
            payload.is_active = $('#widget-active-input').is(':checked') ? '1' : '0';
        }

        ajax(editing ? 'byvano_update_widget' : 'byvano_create_widget', payload, function (res) {
            if (res.success) {
                closeCreateWidget();
                notify(res.data.message, 'success');
                state.overview = null;
                loadWidgets();
            } else {
                // Stay on the form. A plan limit (e.g. widget types on the
                // Free plan) also links to Settings → Plan & billing.
                setWidgetFormMode(!!editing);
                widgetFormError(inlineError(res));
            }
        });
    });

    $(document).on('submit', '#byvano-placements-form', function (e) {
        e.preventDefault();

        var btn = $('#byvano-save-placements');
        var status = $('#byvano-save-status');
        var label = btn.text();
        btn.prop('disabled', true).text(t('saving'));

        ajax('byvano_save_settings', {
            homepage_widget: $('[name="homepage_widget"]').val(),
            homepage_layout: $('[name="homepage_layout"]').val(),
            product_widget: $('[name="product_widget"]').val(),
            product_layout: $('[name="product_layout"]').val(),
            shop_widget: $('[name="shop_widget"]').val(),
            shop_layout: $('[name="shop_layout"]').val()
        }, function (res) {
            btn.prop('disabled', false).text(label);
            if (res.success) {
                status.html('<span class="byvano-ok-text">' + escHtml(res.data.message) + '</span>');
                setTimeout(function () { status.html(''); }, 3000);
            } else {
                status.html('<span class="byvano-error-text">' + inlineError(res) + '</span>');
            }
        });
    });

    // ── ANALYTICS ──────────────────────────────
    function loadAnalytics() {
        $('#analytics-breakdown').html('<div class="byvano-loading-spinner">' + escHtml(t('loading')) + '</div>');

        ajax('byvano_fetch_analytics', { days: state.analyticsPeriod }, function (res) {
            state.analyticsData = res.success ? res.data : null;
            if (!res.success) notify(errMsg(res), 'error');
            renderAnalytics();
        });
    }

    $(document).on('click', '#analytics-period-btns .byvano-filter-btn', function () {
        $('#analytics-period-btns .byvano-filter-btn').removeClass('active');
        $(this).addClass('active');
        state.analyticsPeriod = parseInt($(this).data('days'), 10);
        loadAnalytics();
    });

    function deltaText(current, previous) {
        if (!previous || previous <= 0) return '';
        var pct = Math.round(((current - previous) / previous) * 100);
        return sprintf1(t('vsPrevious', '%s vs previous period'), (pct > 0 ? '+' : '') + pct + '%');
    }

    function renderAnalytics() {
        var d = state.analyticsData || {};
        var s = d.summary || {};
        var prev = d.previous || null;

        var views = s.totalViews || 0;
        var plays = s.totalPlays || 0;
        var completes = s.totalCompletes || 0;
        var clicks = s.totalClicks || 0;
        var collecting = byvanoAdmin.analytics === 'yes';

        $('#analytics-views').text(num(views));
        $('#analytics-plays').text(num(plays));
        $('#analytics-clicks').text(num(clicks));
        $('#analytics-ctr').text((s.ctr || 0) + '%');
        $('#analytics-views-delta').text(prev ? deltaText(views, prev.views) : '');
        $('#analytics-plays-delta').text(prev ? deltaText(plays, prev.plays) : '');
        $('#analytics-clicks-delta').text(prev ? deltaText(clicks, prev.clicks) : '');

        var allZero = views === 0 && clicks === 0 && plays === 0;

        // When analytics is off the consent card above already explains why
        // there is nothing here, so the generic empty note is not repeated.
        $('#analytics-empty-note').html(
            allZero && collecting
                ? '<div class="byvano-info-card"><div class="byvano-info-title">' + escHtml(t('noAnalyticsTitle', 'No analytics data yet')) + '</div>'
                    + '<p class="byvano-info-body">' + escHtml(t('noAnalyticsBody', 'Publish widgets on your store and drive traffic to your shoppable videos. Stats appear here once viewers interact.')) + '</p></div>'
                : ''
        );

        // Daily series from the API: one bar per day, zero days included.
        var series = d.timeseries || [];
        var seriesMax = series.reduce(function (m, x) { return Math.max(m, x.views || 0); }, 0);

        if (series.length && seriesMax > 0) {
            var chart = '<div class="byvano-chart">';
            series.forEach(function (x) {
                var pct = Math.max(2, Math.round(((x.views || 0) / seriesMax) * 100));
                var tip = (x.date || '') + ' — ' + num(x.views) + ' ' + t('viewsLabel', 'views') + ', '
                    + num(x.plays) + ' ' + t('playsLabel', 'plays') + ', ' + num(x.clicks) + ' ' + t('clicksLabel', 'clicks');
                chart += '<div class="byvano-chart-bar" style="height:' + pct + '%;" title="' + escHtml(tip) + '"></div>';
            });
            chart += '</div>';
            chart += '<div class="byvano-chart-labels"><span>' + escHtml(series[0].date || '') + '</span><span>'
                + escHtml(series[series.length - 1].date || '') + '</span></div>';
            $('#analytics-breakdown').html(chart);
        } else {
            $('#analytics-breakdown').html('<p class="byvano-desc byvano-centered-note">' + escHtml(t('noViewData', 'No view data for this period')) + '</p>');
        }

        // Funnel: only the events the storefront widget really reports.
        var funnelData = [
            { label: t('impressions'), value: views, pct: views > 0 ? 100 : 0 },
            { label: t('plays'), value: plays, pct: views > 0 ? Math.min(100, (plays / views) * 100).toFixed(1) : 0 },
            { label: t('tagClicks'), value: clicks, pct: views > 0 ? Math.min(100, (clicks / views) * 100).toFixed(1) : 0 }
        ];

        var funnelHtml = '';
        funnelData.forEach(function (f) {
            funnelHtml += '<div class="byvano-funnel-item">';
            funnelHtml += '<div class="byvano-funnel-header"><span>' + escHtml(f.label) + '</span><span class="byvano-funnel-val">' + num(f.value) + '</span></div>';
            funnelHtml += '<div class="byvano-funnel-bar-bg"><div class="byvano-funnel-bar-fill" style="width:' + Number(f.pct) + '%;"></div></div>';
            funnelHtml += '<div class="byvano-funnel-pct">' + Number(f.pct) + '%</div>';
            funnelHtml += '</div>';
        });
        $('#analytics-funnel').html(funnelHtml);

        // Top videos by views in the period.
        var top = d.topVideos || [];
        if (top.length) {
            var tv = '';
            top.forEach(function (v, i) {
                tv += '<div class="byvano-top-video">';
                tv += '<span class="byvano-top-rank">' + (i + 1) + '</span>';
                tv += '<div class="byvano-top-thumb">' + thumbHtml(v) + '</div>';
                tv += '<div class="byvano-top-meta"><div class="byvano-top-title">' + escHtml(videoTitle(v)) + '</div>';
                tv += '<div class="byvano-top-platform">' + escHtml(platformLabel(v.platform)) + ' &middot; '
                    + num(v.plays) + ' ' + escHtml(t('playsLabel', 'plays')) + ' &middot; '
                    + num(v.clicks) + ' ' + escHtml(t('clicksLabel', 'clicks')) + '</div></div>';
                tv += '<div class="byvano-top-count"><strong>' + num(v.views) + '</strong><span>' + escHtml(t('viewsLabel', 'views')) + '</span></div>';
                tv += '</div>';
            });
            $('#analytics-top-videos').html(tv);
            bindThumbFallbacks($('#analytics-top-videos'));
        } else {
            $('#analytics-top-videos').html('<p class="byvano-desc byvano-centered-note">' + escHtml(t('noTopVideos', 'No video performance data yet.')) + '</p>');
        }

        $('#analytics-note').text(collecting ? '' : t('analyticsOffNote', 'Storefront analytics is switched off, so no new activity is being recorded.'));

        // Home shows the top videos from the same data.
        renderHomeTop();
    }

    // Opt in to visitor analytics from the card on the Analytics tab.
    $(document).on('click', '#btn-enable-analytics', function () {
        var btn = $(this);
        var label = btn.text();
        btn.prop('disabled', true).text(t('saving'));

        ajax('byvano_save_storefront_settings', { widget_analytics: 'yes' }, function (res) {
            btn.prop('disabled', false).text(label);
            if (!res.success) {
                notify(errMsg(res), 'error');
                return;
            }
            byvanoAdmin.analytics = res.data.analytics;
            $('#analytics-consent').toggleClass('byvano-hidden', res.data.analytics === 'yes');
            $('#settings-widget-analytics').prop('checked', res.data.analytics === 'yes');
            notify(t('analyticsEnabled', 'Storefront analytics enabled.'), 'success');
            renderAnalytics();
        });
    });

    // ── BILLING ────────────────────────────────
    function loadBilling() {
        var container = $('#billing-content');
        container.html('<div class="byvano-loading-spinner">' + escHtml(t('loading')) + '</div>');

        ajax('byvano_fetch_billing', {}, function (res) {
            if (!res.success) {
                container.html('<div class="byvano-card">' + emptyState(errMsg(res), 'btn-refresh-billing-empty', t('retry'), 'alert') + '</div>');
                return;
            }
            renderBilling(res.data);
        });
    }

    function statusBadge(status, active) {
        var map = {
            active: [t('statusActive'), 'ok'],
            trialing: [t('statusTrial'), 'ok'],
            past_due: [t('statusPastDue'), 'warn'],
            canceled: [t('statusCanceled'), 'error'],
            cancelled: [t('statusCanceled'), 'error'],
            incomplete: [t('statusIncomplete'), 'warn']
        };
        var key = String(status || '').toLowerCase();
        var s = map[key] || [status ? status : (active ? t('statusActive') : t('statusInactive')), active ? 'ok' : 'off'];
        return stateDot(s[1], s[0]);
    }

    function limitRow(label, used, max) {
        var unlimited = (max === null || typeof max === 'undefined');
        var maxLabel = unlimited ? t('unlimited') : max;
        var pct = unlimited ? 8 : (max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0);
        var over = !unlimited && used > max;
        var fillColor = over ? '#d93036' : (pct >= 80 ? '#b7791f' : '#1a9d5b');

        var html = '<div class="byvano-limit-row">';
        html += '<div class="byvano-limit-head"><span>' + escHtml(label) + '</span>';
        html += '<span class="byvano-limit-count">' + num(used) + ' / ' + escHtml(String(maxLabel)) + '</span></div>';
        html += '<div class="byvano-limit-bar"><div class="byvano-limit-fill" style="width:' + pct + '%;background:' + fillColor + ';"></div></div>';
        html += '</div>';
        return html;
    }

    function renderBilling(d) {
        var container = $('#billing-content');
        var sub = d.subscription;
        var current = d.plan || 'FREE';

        var html = '';

        // Plan cards, mirroring the Byvano dashboard.
        html += '<div class="byvano-card">';
        html += '<h2 class="byvano-card-title">' + escHtml(t('plan', 'Plan')) + '</h2>';
        html += '<p class="byvano-desc">' + escHtml(t('stripeNote', 'Plans for WooCommerce stores are billed with Stripe on byvano.com.')) + '</p>';
        if (d.launchOffer && d.launchOffer.endsAt && current !== String(d.billedPlan || current)) {
            html += '<div class="byvano-note byvano-note-ok">' + icon('check', 16) + '<div>' + escHtml(sprintf1(t('launchOfferNote'), new Date(d.launchOffer.endsAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }))) + '</div></div>';
        }
        html += '<div class="byvano-plan-grid">';

        PLAN_CATALOG.forEach(function (p) {
            var billed = String(d.billedPlan || current);
            var isCurrent = p.id === billed || (p.id === 'ADDONS' && billed !== 'FREE' && billed !== 'ENTERPRISE');

            html += '<div class="byvano-plan-card' + (isCurrent ? ' current' : '') + '">';
            html += '<div class="byvano-plan-card-head"><span class="byvano-plan-card-name">' + escHtml(p.name) + '</span>';
            html += '</div>';
            html += '<p class="byvano-plan-card-desc">' + escHtml(p.desc) + '</p>';

            if (isCurrent) {
                html += pill('ok', t('currentPlanPill', 'Current plan'), true);
            } else if (p.id === 'ENTERPRISE') {
                html += '<a class="byvano-plan-action" href="' + escHtml(byvanoAdmin.siteUrl + '/contact') + '" target="_blank" rel="noopener noreferrer">'
                    + escHtml(t('contactSales', 'Contact sales')) + icon('arrowRight', 12) + '</a>';
            } else if (p.id === 'ADDONS') {
                html += '<a class="byvano-plan-action" href="' + escHtml(safeUrl(d.upgradeUrl) || (byvanoAdmin.siteUrl + '/pricing')) + '" target="_blank" rel="noopener noreferrer">'
                    + escHtml(t('seePricing', 'See pricing')) + icon('arrowRight', 12) + '</a>';
            } else {
                html += '<a class="byvano-plan-action byvano-plan-action-muted" href="' + escHtml(byvanoAdmin.billingUrl) + '" target="_blank" rel="noopener noreferrer">'
                    + escHtml(t('changePlan', 'Change plan')) + icon('arrowRight', 12) + '</a>';
            }
            html += '</div>';
        });

        html += '</div></div>';

        // Subscription + limits
        var billingStatus, subStatus, renewalRow = '', expiryRow = '', paymentRow = '';
        if (sub) {
            subStatus = statusBadge(sub.status, sub.active);
            billingStatus = sub.active ? t('statusActive') : t('statusInactive');
            paymentRow = '<div class="byvano-detail-row"><span>' + escHtml(t('paymentStatus')) + '</span><strong>'
                + escHtml(sub.active ? t('paymentOk') : t('paymentIssue')) + '</strong></div>';
            if (sub.trialEndsAt && String(sub.status).toLowerCase() === 'trialing') {
                expiryRow = '<div class="byvano-detail-row"><span>' + escHtml(t('trialEnds')) + '</span><strong>' + fmtDate(sub.trialEndsAt) + '</strong></div>';
            }
            if (sub.cancelAtPeriodEnd) {
                expiryRow += '<div class="byvano-detail-row"><span>' + escHtml(t('expiresOn')) + '</span><strong>' + fmtDate(sub.currentPeriodEnd) + '</strong></div>';
            } else {
                renewalRow = '<div class="byvano-detail-row"><span>' + escHtml(t('renewsOn')) + '</span><strong>' + fmtDate(sub.currentPeriodEnd) + '</strong></div>';
            }
        } else {
            subStatus = statusBadge(d.isPaid ? 'active' : null, d.isPaid);
            billingStatus = d.isPaid ? t('statusActive') : t('noSubscription');
        }

        html += '<div class="byvano-billing-grid">';
        html += '<div class="byvano-card">';
        html += '<h2 class="byvano-card-title">' + escHtml(t('subscription')) + '</h2>';
        html += '<div class="byvano-detail-row"><span>' + escHtml(t('billingStatus')) + '</span><strong>' + escHtml(billingStatus) + '</strong></div>';
        html += '<div class="byvano-detail-row"><span>' + escHtml(t('subscription')) + '</span><strong>' + subStatus + '</strong></div>';
        html += paymentRow + renewalRow + expiryRow;
        html += '<div class="byvano-form-actions">';
        html += '<a class="byvano-btn byvano-btn-outline" href="' + escHtml(byvanoAdmin.billingUrl) + '" target="_blank" rel="noopener noreferrer">' + escHtml(t('manageBilling', 'Manage billing on byvano.com')) + icon('external', 13) + '</a>';
        html += '</div>';
        html += '<p class="byvano-desc byvano-spaced-note">' + escHtml(t('invoiceNote')) + '</p>';
        html += '</div>';

        html += '<div class="byvano-card">';
        html += '<h2 class="byvano-card-title">' + escHtml(t('currentLimits')) + '</h2>';
        var usage = d.usage || {};
        var limits = d.limits || {};
        html += limitRow(t('videosLabel'), usage.videos || 0, limits.maxVideos);
        html += limitRow(t('socialAccounts'), usage.connections || 0, limits.maxConnections);
        html += '</div>';
        html += '</div>';

        if (d.features && d.features.length) {
            html += '<div class="byvano-card">';
            html += '<h2 class="byvano-card-title">' + escHtml(t('planFeatures')) + '</h2>';
            html += '<div class="byvano-feature-pills">';
            d.features.forEach(function (f) {
                html += '<span class="byvano-feature-pill">' + escHtml(f) + '</span>';
            });
            html += '</div></div>';
        }

        html += '<div class="byvano-card">';
        html += '<h2 class="byvano-card-title">' + escHtml(t('connectedSites')) + '</h2>';
        if (d.connectedSites && d.connectedSites.length) {
            html += '<div class="byvano-sites-list">';
            d.connectedSites.forEach(function (s) {
                html += '<div class="byvano-site-item">';
                html += '<div class="byvano-site-info"><div class="byvano-site-name">' + escHtml(s.name || s.url || 'WooCommerce') + '</div>';
                if (s.url) html += '<div class="byvano-site-url">' + escHtml(s.url) + '</div>';
                html += '</div>';
                html += statusBadge(s.status, s.status === 'active');
                html += '</div>';
            });
            html += '</div>';
        } else {
            html += '<p class="byvano-desc">' + escHtml(t('siteViaKey')) + '</p>';
        }
        html += '</div>';

        container.html(html);
    }

    $(document).on('click', '#btn-refresh-billing, #btn-refresh-billing-empty', function () {
        loadBilling();
    });

    // ── ACCOUNT (settings tab) ─────────────────
    function loadAccount() {
        var box = $('#settings-account');
        box.html('<div class="byvano-loading-spinner">' + escHtml(t('loading')) + '</div>');

        ajax('byvano_fetch_account', {}, function (res) {
            if (!res.success) {
                box.html('<p class="byvano-desc byvano-error-text">' + escHtml(errMsg(res)) + '</p>');
                return;
            }

            var d = res.data;
            var a = d.account || {};
            var k = d.key || {};

            var html = '';
            html += '<div class="byvano-detail-row"><span>' + escHtml(t('name')) + '</span><strong>' + escHtml(a.name || '—') + '</strong></div>';
            html += '<div class="byvano-detail-row"><span>' + escHtml(t('email')) + '</span><strong>' + escHtml(a.email || '—') + '</strong></div>';
            html += '<div class="byvano-detail-row"><span>' + escHtml(t('plan')) + '</span><strong>' + escHtml(a.plan || '—') + '</strong></div>';
            html += '<div class="byvano-detail-row"><span>' + escHtml(t('apiKeyLabel')) + '</span><strong>' + escHtml(k.masked || '—') + '</strong></div>';
            if (k.name) html += '<div class="byvano-detail-row"><span>' + escHtml(t('keyName')) + '</span><strong>' + escHtml(k.name) + '</strong></div>';
            if (k.createdAt) html += '<div class="byvano-detail-row"><span>' + escHtml(t('keyCreated')) + '</span><strong>' + fmtDate(k.createdAt) + '</strong></div>';
            html += '<div class="byvano-detail-row"><span>' + escHtml(t('thisSite')) + '</span><strong>' + escHtml(d.site || '') + '</strong></div>';
            html += '<div class="byvano-detail-row"><span>' + escHtml(t('lastSync')) + '</span><strong>' + escHtml(d.lastSync || '') + '</strong></div>';
            // Profile details are read-only here; they are edited on byvano.com.
            html += '<div class="byvano-form-actions">'
                + '<a class="byvano-btn byvano-btn-outline" href="' + escHtml(safeUrl(d.profileUrl) || byvanoAdmin.accountUrl) + '" target="_blank" rel="noopener noreferrer">' + escHtml(t('manageProfile', 'Edit profile on byvano.com')) + '</a>'
                + '<a class="byvano-btn byvano-btn-outline" href="' + escHtml(safeUrl(d.dashboard) || byvanoAdmin.siteUrl) + '" target="_blank" rel="noopener noreferrer">' + escHtml(t('openDashboard')) + '</a>'
                + '</div>';

            box.html(html);
        });
    }

    // ── SETTINGS ───────────────────────────────
    $(document).on('change', '#settings-environment', function () {
        $('#settings-api-base-row').toggleClass('byvano-hidden', $(this).val() !== 'custom');
    });

    $(document).on('click', '#settings-tab-toggle-key', function () {
        var input = $('#settings-tab-api-key');
        var showing = input.attr('type') === 'text';
        input.attr('type', showing ? 'password' : 'text');
        $(this).text(showing ? t('show') : t('hide'));
    });

    $(document).on('click', '#settings-tab-reconnect', function () {
        var btn = $(this);
        var apiKey = $('#settings-tab-api-key').val().trim();
        var status = $('#settings-tab-key-status');
        var label = btn.text();

        // The saved key is never sent to the browser. A new key is only
        // transmitted when the field was actually filled in; an empty field
        // asks the server to re-check the key it already has.
        var payload = apiKey ? { api_key: apiKey } : { use_stored: '1' };

        btn.prop('disabled', true).text(t('connecting'));
        showMessage(status, escHtml(t('validating')), 'loading');

        ajax('byvano_validate_key', payload, function (res) {
            btn.prop('disabled', false).text(label);
            if (res.success) {
                var acct = res.data.account || {};
                showMessage(status, escHtml(t('connected')) + ' — ' + escHtml(acct.name || '') + ' (' + escHtml(acct.plan || '') + ')', 'success');
                setTimeout(function () { window.location.reload(); }, 1200);
            } else {
                showMessage(status, escHtml(errMsg(res)), 'error');
            }
        });
    });

    $(document).on('submit', '#byvano-settings-form', function (e) {
        e.preventDefault();

        var btn = $('#byvano-save-settings-btn');
        var status = $('#byvano-settings-status');
        var label = btn.text();
        btn.prop('disabled', true).text(t('saving'));

        ajax('byvano_save_plugin_settings', {
            environment: $('#settings-environment').val(),
            api_base: $('#settings-api-base').val(),
            cache_ttl: $('#settings-cache-ttl').val(),
            debug_mode: $('#settings-debug-mode').is(':checked') ? 1 : 0
        }, function (res) {
            btn.prop('disabled', false).text(label);
            if (res.success) {
                status.html('<span class="byvano-ok-text">' + escHtml(res.data.message) + '</span>');
                setTimeout(function () { status.html(''); }, 3000);
            } else {
                status.html('<span class="byvano-error-text">' + escHtml(errMsg(res)) + '</span>');
            }
        });
    });

    // Storefront privacy: visitor analytics.
    $(document).on('submit', '#byvano-storefront-form', function (e) {
        e.preventDefault();

        var btn = $('#byvano-save-storefront-btn');
        var status = $('#byvano-storefront-status');
        var label = btn.text();
        btn.prop('disabled', true).text(t('saving'));

        ajax('byvano_save_storefront_settings', {
            widget_analytics: $('#settings-widget-analytics').is(':checked') ? 'yes' : 'no'
        }, function (res) {
            btn.prop('disabled', false).text(label);
            if (res.success) {
                byvanoAdmin.analytics = res.data.analytics;
                $('#analytics-consent').toggleClass('byvano-hidden', res.data.analytics === 'yes');
                status.html('<span class="byvano-ok-text">' + escHtml(res.data.message) + '</span>');
                setTimeout(function () { status.html(''); }, 3000);
            } else {
                status.html('<span class="byvano-error-text">' + escHtml(errMsg(res)) + '</span>');
            }
        });
    });

    // ── PRODUCTS (catalogue + tagged-video counts) ──
    function loadCatalog() {
        var c = state.catalog;
        if (c.loading) return;
        c.loading = true;
        $('#catalog-list').html('<div class="byvano-loading-spinner">' + escHtml(t('loading')) + '</div>');
        $('#catalog-pager').empty();

        ajax('byvano_fetch_catalog', { query: c.query, search_type: c.mode, page: c.page }, function (res) {
            c.loading = false;
            if (!res.success) {
                $('#catalog-list').html(emptyState(errMsg(res), '', '', 'alert'));
                $('#catalog-total').text('');
                $('#catalog-note').empty();
                return;
            }
            c.pages = res.data.pages || 1;
            c.page = res.data.page || 1;
            renderCatalog(res.data);
        });
    }

    function renderCatalog(d) {
        var products = d.products || [];
        var c = state.catalog;

        $('#catalog-total').text(sprintf1(t('productsTotal', '%s products'), num(d.total)));
        $('#catalog-note').html(
            d.countsOk === false
                ? '<div class="byvano-inline-warning">' + escHtml(t('countsUnavailable', 'Tagged-video counts could not be loaded right now.')) + '</div>'
                : ''
        );

        if (products.length === 0) {
            $('#catalog-list').html('<p class="byvano-desc byvano-centered-note">' + escHtml(
                c.query ? t('noProducts') : t('noProductsAtAll', 'No published WooCommerce products found.')
            ) + '</p>');
            $('#catalog-pager').empty();
            return;
        }

        var html = '';
        products.forEach(function (p) {
            var count = p.videoCount;
            var known = typeof count === 'number';
            var link = safeUrl(p.url);

            html += '<div class="byvano-catalog-row">';
            html += '<div class="byvano-product-img">';
            if (safeUrl(p.image)) html += '<img src="' + escHtml(safeUrl(p.image)) + '" alt="" loading="lazy" />';
            else html += '<span class="byvano-product-img-placeholder">' + icon('box', 16) + '</span>';
            html += '</div>';
            html += '<div class="byvano-catalog-main">';
            html += '<div class="byvano-product-name">' + escHtml(p.title) + '</div>';
            html += '<div class="byvano-product-price">';
            if (p.sku) html += '<span class="byvano-product-sku">' + escHtml(t('sku', 'SKU')) + ': ' + escHtml(p.sku) + '</span> ';
            html += escHtml(p.priceRaw || '') + '</div>';
            if (p.videoTitles && p.videoTitles.length) {
                html += '<div class="byvano-catalog-videos">' + escHtml(p.videoTitles.join(' · ')) + '</div>';
            }
            html += '</div>';
            html += '<div class="byvano-catalog-count">';
            if (known) {
                html += pill(count > 0 ? 'vc' : 'neutral', count > 0 ? sprintf1(t('inVideos', 'In %s video(s)'), num(count)) : t('notTagged', 'Not in any video'));
            } else {
                html += pill('neutral', '—');
            }
            html += '</div>';
            html += '<div class="byvano-catalog-actions">';
            html += '<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-goto="tagging">' + icon('tag', 13) + escHtml(t('tagInVideo', 'Tag in a video')) + '</button>';
            if (link) {
                html += '<a class="byvano-btn byvano-btn-outline byvano-btn-sm" href="' + escHtml(link) + '" target="_blank" rel="noopener noreferrer">' + escHtml(t('viewProduct', 'View product')) + icon('external', 12) + '</a>';
            }
            html += '</div>';
            html += '</div>';
        });
        $('#catalog-list').html(html);

        var pager = '';
        if (c.pages > 1) {
            pager += '<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-catalog-page="' + (c.page - 1) + '"' + (c.page <= 1 ? ' disabled' : '') + '>' + icon('chevronLeft', 13) + escHtml(t('previousPage', 'Previous')) + '</button>';
            pager += '<span class="byvano-desc">' + escHtml(sprintf2(t('pageOf', 'Page %1$s of %2$s'), c.page, c.pages)) + '</span>';
            pager += '<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-catalog-page="' + (c.page + 1) + '"' + (c.page >= c.pages ? ' disabled' : '') + '>' + escHtml(t('nextPage', 'Next')) + icon('chevronRight', 13) + '</button>';
        }
        $('#catalog-pager').html(pager);
    }

    function searchCatalog() {
        state.catalog.query = String($('#catalog-search-input').val() || '').trim();
        state.catalog.mode = $('#catalog-search-mode').val() === 'sku' ? 'sku' : 'title';
        state.catalog.page = 1;
        loadCatalog();
    }

    $(document).on('click', '#catalog-search-btn', searchCatalog);
    $(document).on('change', '#catalog-search-mode', searchCatalog);
    $(document).on('keydown', '#catalog-search-input', function (e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            searchCatalog();
        }
    });
    $(document).on('click', '[data-catalog-page]', function () {
        var page = parseInt($(this).attr('data-catalog-page'), 10);
        if (!page || page < 1 || page > state.catalog.pages) return;
        state.catalog.page = page;
        loadCatalog();
    });

    $(document).on('click', '#btn-clear-cache', function () {
        var btn = $(this);
        var label = btn.text();
        btn.prop('disabled', true).text(t('saving'));

        ajax('byvano_clear_cache', {}, function (res) {
            btn.prop('disabled', false).text(label);
            notify(res.success ? res.data.message : errMsg(res), res.success ? 'success' : 'error');
        });
    });

    $(document).on('click', '#btn-disconnect-account', function () {
        var btn = $(this);
        confirmBox(t('confirmLogout'), function () {
            btn.prop('disabled', true).text('…');

            ajax('byvano_disconnect_account', {}, function (res) {
                if (res.success) {
                    window.location.reload();
                } else {
                    btn.prop('disabled', false).text(t('disconnect'));
                    notify(errMsg(res), 'error');
                }
            });
        }, { danger: true, yes: t('disconnect') });
    });

    $(document).on('click', '#btn-reset-plugin', function () {
        var btn = $(this);
        confirmBox(t('confirmReset'), function () {
            btn.prop('disabled', true).text('…');

            ajax('byvano_reset_plugin', {}, function (res) {
                if (res.success) {
                    window.location.reload();
                } else {
                    btn.prop('disabled', false).text(t('reset'));
                    notify(errMsg(res), 'error');
                }
            });
        }, { danger: true, yes: t('reset') });
    });

    // ── DIAGNOSTICS ────────────────────────────
    function loadDiagnostics() {
        var box = $('#diagnostics-table');

        ajax('byvano_fetch_diagnostics', {}, function (res) {
            if (!res.success) {
                box.html('<p class="byvano-desc byvano-error-text">' + escHtml(errMsg(res)) + '</p>');
                return;
            }

            var html = '<div class="byvano-diag-list">';
            (res.data.rows || []).forEach(function (row) {
                html += '<div class="byvano-diag-row">';
                html += '<span class="byvano-diag-label">' + escHtml(row.label) + '</span>';
                html += '<span class="byvano-diag-value"><span class="byvano-status-dot byvano-dot-' + escHtml(row.status === 'ok' ? 'ok' : row.status === 'warning' ? 'warn' : 'error') + '"></span>' + escHtml(row.value) + '</span>';
                html += '</div>';
            });
            html += '<div class="byvano-diag-row"><span class="byvano-diag-label">' + escHtml(t('lastSync')) + '</span><span class="byvano-diag-value">' + escHtml(res.data.lastSync) + '</span></div>';
            html += '</div>';
            box.html(html);
        });
    }

    $(document).on('click', '#btn-api-test', function () {
        var btn = $(this);
        var label = btn.text();
        var box = $('#api-test-result');

        btn.prop('disabled', true).text(t('testing'));
        box.html('<div class="byvano-loading-spinner">' + escHtml(t('testing')) + '</div>');

        ajax('byvano_api_test', {}, function (res) {
            btn.prop('disabled', false).text(label);

            var d = (res && res.data) || {};
            var ok = !!res.success;
            var html = '<div class="byvano-diag-list">';
            html += '<div class="byvano-diag-row"><span class="byvano-diag-label">' + escHtml(t('result')) + '</span>';
            html += '<span class="byvano-diag-value"><span class="byvano-status-dot byvano-dot-' + (ok ? 'ok' : 'error') + '"></span>' + escHtml(d.message || (ok ? t('connected') : t('genericError'))) + '</span></div>';
            if (typeof d.latencyMs !== 'undefined') {
                html += '<div class="byvano-diag-row"><span class="byvano-diag-label">' + escHtml(t('latency')) + '</span><span class="byvano-diag-value">' + escHtml(d.latencyMs + ' ms') + '</span></div>';
            }
            if (d.endpoint) {
                html += '<div class="byvano-diag-row"><span class="byvano-diag-label">' + escHtml(t('endpoint')) + '</span><span class="byvano-diag-value">' + escHtml(d.endpoint) + '</span></div>';
            }
            if (d.account && d.account.email) {
                html += '<div class="byvano-diag-row"><span class="byvano-diag-label">' + escHtml(t('account')) + '</span><span class="byvano-diag-value">' + escHtml(d.account.email) + '</span></div>';
            }
            html += '</div>';

            box.html(html);
            loadDiagnostics();
            loadLogs();
        });
    });

    function loadLogs() {
        var box = $('#logs-table');

        ajax('byvano_fetch_logs', {}, function (res) {
            if (!res.success) {
                box.html('<p class="byvano-desc byvano-error-text">' + escHtml(errMsg(res)) + '</p>');
                return;
            }

            var entries = res.data.entries || [];
            if (entries.length === 0) {
                box.html('<p class="byvano-desc">' + escHtml(t('noLogs')) + '</p>');
                return;
            }

            var html = '<div class="byvano-log-list">';
            entries.forEach(function (e) {
                var ctx = '';
                if (e.context) {
                    var parts = [];
                    Object.keys(e.context).forEach(function (k) { parts.push(k + '=' + e.context[k]); });
                    ctx = parts.join('  ');
                }
                html += '<div class="byvano-log-row byvano-log-' + escHtml(e.level) + '">';
                html += '<span class="byvano-log-time">' + escHtml(e.time) + '</span>';
                html += '<span class="byvano-log-level">' + escHtml(e.level) + '</span>';
                html += '<span class="byvano-log-msg">' + escHtml(e.message) + (ctx ? ' <span class="byvano-log-ctx">' + escHtml(ctx) + '</span>' : '') + '</span>';
                html += '</div>';
            });
            html += '</div>';
            box.html(html);
        });
    }

    $(document).on('click', '#btn-refresh-logs', function () {
        loadLogs();
    });

    $(document).on('click', '#btn-clear-logs', function () {
        ajax('byvano_clear_logs', {}, function (res) {
            notify(res.success ? res.data.message : errMsg(res), res.success ? 'success' : 'error');
            loadLogs();
        });
    });

    // ── INITIAL CONNECT (not-connected state) ──
    $(document).on('click', '#byvano-toggle-key', function () {
        var input = $('#byvano-api-key');
        var showing = input.attr('type') === 'text';
        input.attr('type', showing ? 'password' : 'text');
        $(this).text(showing ? t('show') : t('hide'));
    });

    $(document).on('click', '#byvano-validate-btn', function () {
        var btn = $(this);
        var apiKey = $('#byvano-api-key').val().trim();
        var status = $('#byvano-key-status');

        if (!apiKey) {
            showMessage(status, escHtml(t('enterApiKey')), 'error');
            return;
        }

        btn.prop('disabled', true).text(t('connecting'));
        showMessage(status, escHtml(t('validating')), 'loading');

        ajax('byvano_validate_key', { api_key: apiKey }, function (res) {
            btn.prop('disabled', false);
            if (res.success) {
                var acct = res.data.account || {};
                showMessage(status, escHtml(t('connected')) + ' — ' + escHtml(acct.name || '') + ' (' + escHtml(acct.plan || '') + ')', 'success');
                btn.text(t('reconnect'));
                setTimeout(function () { window.location.reload(); }, 1200);
            } else {
                showMessage(status, escHtml(errMsg(res)), 'error');
                btn.text(t('connect'));
            }
        });
    });

    // Close open overlays with Escape.
    $(document).on('keydown', function (e) {
        if (e.key !== 'Escape') return;
        closePicker();
        closeUpload();
        closeVideoModal();
        closeCreateWidget();
        $('#delete-widget-modal').hide();
        $('#disconnect-modal').hide();
    });

    // ── INIT ───────────────────────────────────
    $(document).ready(function () {
        if (byvanoAdmin.connected) {
            initTabs();
        }
    });

})(jQuery);
