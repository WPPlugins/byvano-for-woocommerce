/* Byvano social scheduler (wp-admin). Talks to the Byvano API only through the
 * plugin's allow-listed admin-ajax proxy; the API key never reaches this file. */
(function ($) {
    'use strict';

    var S = window.byvanoScheduler || {};
    var T = S.i18n || {};
    var A = window.byvanoAdmin || {};

    function t(key, fallback) {
        return T[key] || fallback || key;
    }

    function ui() {
        return window.byvanoAdminUI || {};
    }

    function esc(str) {
        if (str === null || typeof str === 'undefined') return '';
        var u = ui();
        if (u.escHtml) return u.escHtml(str);
        return $('<div></div>').text(String(str)).html();
    }

    function notify(message, type) {
        var u = ui();
        if (u.notify) {
            u.notify(message, type);
        } else if (type === 'error' && window.console) {
            window.console.error(message);
        }
    }

    function fmt(template) {
        var args = Array.prototype.slice.call(arguments, 1);
        var out = String(template);
        if (/%\d\$s/.test(out)) {
            return out.replace(/%(\d)\$s/g, function (m, n) {
                var v = args[Number(n) - 1];
                return v === null || typeof v === 'undefined' ? '' : String(v);
            });
        }
        return out.replace('%s', args.length ? String(args[0]) : '');
    }

    // Only http(s) URLs are ever put into href/src. Site-relative media paths
    // are re-based onto the Byvano site first.
    function safeUrl(url) {
        var u = String(url || '');
        if (!u) return '';
        var base = ui();
        if (base.mediaUrl) {
            u = base.mediaUrl(u);
        } else if (u.charAt(0) === '/' && u.charAt(1) !== '/') {
            u = String(S.siteUrl || '').replace(/\/$/, '') + u;
        }
        if (u.indexOf('//') === 0) u = 'https:' + u;
        return /^https?:\/\//i.test(u) ? u : '';
    }

    // Inline line icon / brand tile, drawn by admin.js so both files match.
    function lineIcon(name, size) {
        var u = ui();
        return $(u.icon ? u.icon(name, size) : '<span></span>');
    }

    function brandTile(platform, size) {
        var u = ui();
        return $(u.platformTile ? u.platformTile(platform, size) : '<span></span>');
    }

    function emptyIcon(name) {
        return $('<span class="byvano-empty-icon byvano-tone-sc"></span>').append(lineIcon(name, 24));
    }

    function num(n) {
        if (n === null || typeof n === 'undefined' || n === '') return t('dash', '—');
        var v = Number(n);
        if (!isFinite(v)) return t('dash', '—');
        return v.toLocaleString();
    }

    function pct(n) {
        if (n === null || typeof n === 'undefined' || !isFinite(Number(n))) return t('dash', '—');
        return (Math.round(Number(n) * 10) / 10) + '%';
    }

    // ── API ────────────────────────────────────
    function api(method, path, opts, done) {
        opts = opts || {};
        var data = { action: 'byvano_api', nonce: A.nonce, method: method, path: path };
        if (opts.query) data.query = opts.query;
        if (opts.body) data.body = JSON.stringify(opts.body);

        $.post(A.ajaxUrl, data, function (res) {
            if (res && res.success) {
                done(true, (res.data && res.data.body) || {}, res.data || {});
            } else {
                done(false, (res && res.data && res.data.body) || null, (res && res.data) || { message: t('genericError') });
            }
        }, 'json').fail(function (xhr) {
            var gone = sessionGone(xhr);
            done(false, null, {
                message: gone ? t('sessionExpired') : t('networkError'),
                code: gone ? 'session' : 'network',
                status: 0
            });
        });
    }

    // admin-ajax answers -1 (403) for a stale nonce and 0 (400) when signed out.
    function sessionGone(xhr) {
        if (!xhr) return false;
        var body = $.trim(String(xhr.responseText || ''));
        return (xhr.status === 403 && body === '-1') || (xhr.status === 400 && body === '0');
    }

    function ask(message, onYes, opts) {
        var u = ui();
        if (u.confirm) { u.confirm(message, onYes, opts); return; }
        if (window.confirm(message)) onYes();
    }

    // Reference that makes a repeated "create post" return the first post
    // instead of a second copy.
    function newRef() {
        var rnd = '';
        if (window.crypto && window.crypto.getRandomValues) {
            var a = new Uint32Array(4);
            window.crypto.getRandomValues(a);
            rnd = Array.prototype.map.call(a, function (n) { return n.toString(36); }).join('');
        } else {
            rnd = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
        }
        return 'wp-' + Date.now().toString(36) + '-' + rnd;
    }

    function errText(info) {
        return (info && info.message) || t('genericError');
    }

    function isScopeError(info) {
        return !!(info && info.code === 'insufficient_scope');
    }

    function reconnectHtml() {
        var html = '<div class="byvano-warning-card byvano-sch-reconnect">';
        html += '<div class="byvano-warning-main">';
        html += '<div class="byvano-warning-title">' + esc(t('reconnectTitle')) + '</div>';
        html += '<p class="byvano-warning-body">' + esc(t('reconnectBody')) + '</p>';
        html += '</div>';
        html += '<div class="byvano-sch-row">';
        html += '<button type="button" class="byvano-btn byvano-btn-primary byvano-btn-sm" data-sch-reconnect="1">' + esc(t('reconnectButton')) + '</button>';
        var dash = safeUrl(S.dashboardUrl);
        if (dash) {
            html += '<a class="byvano-btn byvano-btn-outline byvano-btn-sm" target="_blank" rel="noopener noreferrer" href="' + esc(dash) + '">' + esc(t('openDashboard')) + '</a>';
        }
        html += '</div></div>';
        return html;
    }

    // Render a failure into a host element: the reconnect notice for a missing
    // scope, a plain warning with a retry button otherwise.
    function showFailure($host, info, retry) {
        if (isScopeError(info)) {
            $host.html(reconnectHtml());
            return;
        }
        var $box = $('<div class="byvano-inline-warning"></div>').text(errText(info));
        if (retry) {
            $box.append(' ');
            $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm"></button>')
                .text(t('retry')).on('click', retry).appendTo($box);
        }
        $host.empty().append($box);
    }

    function failToast(info) {
        notify(errText(info), 'error');
    }

    $(document).on('click', '[data-sch-reconnect]', function () {
        var u = ui();
        if (u.switchTab) {
            u.switchTab('settings');
        } else {
            window.location.hash = 'settings';
        }
        setTimeout(function () {
            var field = document.getElementById('settings-tab-api-key');
            if (field) field.focus();
        }, 150);
    });

    // ── Time zones ─────────────────────────────
    var state = {
        view: 'posts',
        loaded: false,
        tz: null,
        tzLoaded: false,
        platforms: [],
        accountsLoaded: false,
        postsStatus: '',
        postsPage: 1,
        calYear: 0,
        calMonth: 0,
        calPosts: [],
        seq: 0,
        branding: null,
        brandingLoaded: false,
        usage: null,
        importing: null,
        mediaSearch: '',
        compose: null,
        mediaFolder: '',
        mediaKind: '',
        mediaPage: 1,
        mediaAssets: [],
        folders: [],
        analyticsDays: 30,
        analyticsAccount: ''
    };

    function browserTz() {
        try {
            return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        } catch (e) {
            return 'UTC';
        }
    }

    function tz() {
        return state.tz || browserTz();
    }

    function validTz(zone) {
        try {
            new Intl.DateTimeFormat('en-US', { timeZone: zone }).format(new Date());
            return true;
        } catch (e) {
            return false;
        }
    }

    // Wall-clock parts of an instant in a zone.
    function zoneParts(date, zone) {
        var out = {};
        var f;
        try {
            f = new Intl.DateTimeFormat('en-US', {
                timeZone: zone, hour12: false, year: 'numeric', month: '2-digit',
                day: '2-digit', hour: '2-digit', minute: '2-digit'
            });
        } catch (e) {
            f = new Intl.DateTimeFormat('en-US', {
                hour12: false, year: 'numeric', month: '2-digit',
                day: '2-digit', hour: '2-digit', minute: '2-digit'
            });
        }
        f.formatToParts(date).forEach(function (p) { out[p.type] = p.value; });
        return {
            y: Number(out.year), m: Number(out.month), d: Number(out.day),
            h: Number(out.hour) % 24, mi: Number(out.minute)
        };
    }

    // Convert a wall-clock time in a zone to the absolute instant. The offset
    // is found by iteration so daylight-saving changes are handled.
    function zonedToDate(y, m, d, h, mi, zone) {
        var want = Date.UTC(y, m - 1, d, h, mi);
        var ts = want;
        for (var i = 0; i < 3; i++) {
            var p = zoneParts(new Date(ts), zone);
            var got = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi);
            if (got === want) break;
            ts += want - got;
        }
        return new Date(ts);
    }

    function pad(n) {
        return n < 10 ? '0' + n : String(n);
    }

    function dateKey(p) {
        return p.y + '-' + pad(p.m) + '-' + pad(p.d);
    }

    function inputsFromIso(iso) {
        var d = iso ? new Date(iso) : null;
        if (!d || isNaN(d.getTime())) return { date: '', time: '' };
        var p = zoneParts(d, tz());
        return { date: dateKey(p), time: pad(p.h) + ':' + pad(p.mi) };
    }

    function isoFromInputs(dateStr, timeStr) {
        var dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
        var tm = /^(\d{2}):(\d{2})/.exec(String(timeStr || ''));
        if (!dm || !tm) return null;
        var d = zonedToDate(Number(dm[1]), Number(dm[2]), Number(dm[3]), Number(tm[1]), Number(tm[2]), tz());
        return isNaN(d.getTime()) ? null : d;
    }

    function fmtDateTime(iso) {
        if (!iso) return '';
        var d = new Date(iso);
        if (isNaN(d.getTime())) return '';
        var opts = { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
        try {
            opts.timeZone = tz();
            return new Intl.DateTimeFormat(S.locale || undefined, opts).format(d);
        } catch (e) {
            try {
                return new Intl.DateTimeFormat(undefined, opts).format(d);
            } catch (e2) {
                return d.toISOString();
            }
        }
    }

    function fmtTime(iso) {
        var d = new Date(iso);
        if (isNaN(d.getTime())) return '';
        var p = zoneParts(d, tz());
        return pad(p.h) + ':' + pad(p.mi);
    }

    function tzNote() {
        return '<p class="byvano-desc byvano-sch-tznote">' + esc(fmt(t('timesIn'), tz())) + '</p>';
    }

    function loadTimezone(done) {
        if (state.tzLoaded) { done(true); return; }
        api('GET', 'settings', {}, function (ok, body, info) {
            if (ok && body.scheduling && body.scheduling.timezone && validTz(body.scheduling.timezone)) {
                state.tz = body.scheduling.timezone;
                state.tzLoaded = true;
            }
            done(ok, info);
        });
    }

    // The line Byvano adds to posts on some plans, so it is never a surprise.
    function loadBranding(done) {
        if (state.brandingLoaded) { done(); return; }
        api('GET', 'settings', {}, function (ok, body) {
            if (ok) {
                state.brandingLoaded = true;
                state.branding = body.branding && body.branding.enabled ? String(body.branding.line || '') : null;
            }
            done();
        });
    }

    // ── Accounts (shared) ──────────────────────
    function loadAccounts(done, force) {
        if (state.accountsLoaded && !force) { done(true); return; }
        api('GET', 'accounts', {}, function (ok, body, info) {
            if (ok) {
                state.platforms = $.isArray(body.accounts) ? body.accounts : [];
                state.accountsLoaded = true;
                if (body.scheduling && body.scheduling.timezone && validTz(body.scheduling.timezone)) {
                    state.tz = body.scheduling.timezone;
                    state.tzLoaded = true;
                }
            }
            done(ok, info);
        });
    }

    function platformByKey(key) {
        var hit = null;
        state.platforms.forEach(function (p) { if (p.key === key) hit = p; });
        return hit;
    }

    function platformLabel(key) {
        var p = platformByKey(key);
        if (p && p.label) return p.label;
        return {
            FACEBOOK: 'Facebook', INSTAGRAM: 'Instagram', LINKEDIN: 'LinkedIn', YOUTUBE: 'YouTube',
            TIKTOK: 'TikTok', TELEGRAM: 'Telegram', TWITTER: 'X', PINTEREST: 'Pinterest', SNAPCHAT: 'Snapchat'
        }[key] || String(key || '');
    }

    function publishableTargets() {
        var out = [];
        state.platforms.forEach(function (p) {
            (p.targets || []).forEach(function (target) {
                if (target && target.canPublish && !target.pendingSelection) out.push(target);
            });
        });
        return out;
    }

    function targetById(id) {
        var hit = null;
        state.platforms.forEach(function (p) {
            (p.targets || []).forEach(function (target) { if (target && target.id === id) hit = target; });
        });
        return hit;
    }

    function platformBadge(key) {
        return $('<span class="byvano-chip byvano-sch-platform"></span>')
            .append(brandTile(key, 'xs'))
            .append($('<span></span>').text(platformLabel(key)));
    }

    // ── Navigation ─────────────────────────────
    var VIEWS = ['posts', 'calendar', 'compose', 'media', 'import', 'analytics', 'settings'];

    function $view() {
        return $('#byvano-sch-view');
    }

    function loading($host) {
        $host.html('<div class="byvano-loading-spinner">' + esc(t('loading')) + '</div>');
    }

    function viewKey(view) {
        return view.charAt(0).toUpperCase() + view.slice(1);
    }

    function showView(view, arg) {
        if (VIEWS.indexOf(view) === -1) view = 'posts';
        state.view = view;
        $('#byvano-sch-nav .byvano-filter-btn').removeClass('active').attr('aria-pressed', 'false')
            .filter('[data-sch-view="' + view + '"]').addClass('active').attr('aria-pressed', 'true');
        $('#byvano-sch-title').text(t('title' + viewKey(view)));
        $('#byvano-sch-desc').text(t('desc' + viewKey(view)));

        // Posts, Calendar and Media library are sidebar items; the other
        // views sit under Posts and add their own breadcrumb segment.
        var u = ui();
        if (u.setNav && $('#panel-scheduler').hasClass('active')) {
            var own = view === 'posts' || view === 'calendar' || view === 'media' || view === 'import';
            u.setNav('scheduler', view, own ? '' : t('title' + viewKey(view)));
        }
        closeModal();

        if (view === 'posts') renderPosts();
        if (view === 'calendar') renderCalendar();
        if (view === 'compose') renderCompose(arg);
        if (view === 'media') renderMedia();
        if (view === 'import') renderImport();
        if (view === 'analytics') renderAnalytics();
        if (view === 'settings') renderSettings();
    }

    $(document).on('click', '[data-sch-view]', function () {
        var view = String($(this).data('sch-view') || 'posts');
        if (!$('#panel-scheduler').hasClass('active')) {
            var u = ui();
            if (u.switchTab) {
                // Opening the panel draws state.view (see onTab), so the
                // requested view is set first and drawn exactly once.
                state.view = VIEWS.indexOf(view) === -1 ? 'posts' : view;
                u.switchTab('scheduler');
                return;
            }
            window.location.hash = 'scheduler';
            state.loaded = true;
        }
        showView(view);
    });

    // ── Modal ──────────────────────────────────
    var modalReturn = null;

    function closeModal() {
        var $host = $('#byvano-sch-modal-host');
        if (!$host.children().length) return;
        $host.empty();
        if (modalReturn && document.body.contains(modalReturn) && modalReturn.focus) modalReturn.focus();
        modalReturn = null;
    }

    function openModal(title, $body, wide) {
        var $overlay = $('<div class="byvano-modal-overlay byvano-sch-overlay"></div>');
        var $modal = $('<div class="byvano-modal" role="dialog" aria-modal="true" tabindex="-1"></div>')
            .attr('aria-label', title).addClass(wide ? 'byvano-modal-lg' : 'byvano-modal-sm');
        modalReturn = document.activeElement;
        var $head = $('<div class="byvano-card-header-row"></div>');
        $('<h2 class="byvano-card-title"></h2>').text(title).appendTo($head);
        $('<button type="button" class="byvano-close-btn" data-sch-close="1"></button>')
            .attr('aria-label', t('close')).append(lineIcon('x', 16)).appendTo($head);
        $modal.append($head).append($body);
        $overlay.append($modal);
        $('#byvano-sch-modal-host').empty().append($overlay);
        $modal.trigger('focus');
        return $modal;
    }

    $(document).on('keydown', function (e) {
        var $modal = $('#byvano-sch-modal-host .byvano-modal');
        if (!$modal.length || $('#byvano-confirm').length) return;
        if (e.key === 'Escape') { closeModal(); return; }
        if (e.key !== 'Tab') return;
        var $f = $modal.find('button, a[href], input, select, textarea').filter(':visible:not(:disabled)');
        if (!$f.length) return;
        var first = $f[0];
        var last = $f[$f.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === $modal[0])) { last.focus(); e.preventDefault(); }
        else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
    });

    $(document).on('click', '[data-sch-close]', closeModal);
    $(document).on('click', '.byvano-sch-overlay', function (e) {
        if (e.target === this) closeModal();
    });

    // ── POSTS ──────────────────────────────────
    var STATUS_FILTERS = [
        { id: '', key: 'all' },
        { id: 'SCHEDULED,QUEUED', key: 'statusScheduled' },
        { id: 'PUBLISHED', key: 'statusPublished' },
        { id: 'DRAFT', key: 'statusDraft' },
        { id: 'FAILED', key: 'statusFailed' },
        { id: 'PUBLISHING', key: 'statusPublishing' }
    ];
    var EDITABLE = ['DRAFT', 'QUEUED', 'SCHEDULED', 'FAILED'];

    function statusLabel(status) {
        var map = {
            DRAFT: 'statusDraft', QUEUED: 'statusQueued', SCHEDULED: 'statusScheduled',
            PUBLISHING: 'statusPublishing', PUBLISHED: 'statusPublished', FAILED: 'statusFailed',
            CANCELED: 'statusCanceled'
        };
        return map[status] ? t(map[status]) : String(status || '');
    }

    function statusBadge(status) {
        var cls = /^[A-Z]+$/.test(String(status)) ? String(status).toLowerCase() : 'draft';
        return $('<span class="byvano-pill byvano-sch-status"></span>')
            .addClass('byvano-sch-status-' + cls).text(statusLabel(status));
    }

    function postThumb(post) {
        var src = safeUrl(post.thumbnailUrl) || '';
        var media = $.isArray(post.mediaUrls) ? post.mediaUrls : [];
        if (!src && media.length && !/\.(mp4|mov|m4v|webm)(\?|#|$)/i.test(String(media[0]))) src = safeUrl(media[0]);
        if (!src && post.video) src = safeUrl(post.video.thumbnailUrl);
        var $box = $('<div class="byvano-sch-thumb"></div>');
        if (src) {
            $('<img alt="" loading="lazy" referrerpolicy="no-referrer" />').attr('src', src).appendTo($box);
        } else {
            $box.addClass('byvano-sch-thumb-empty');
            if (media.length || post.video) $box.append(lineIcon('video', 16));
            else $box.append(lineIcon('text', 16));
        }
        return $box;
    }

    function renderPosts() {
        var $host = $view();
        var $wrap = $('<div></div>');
        var $bar = $('<div class="byvano-filter-bar byvano-seg byvano-sch-subbar"></div>');
        STATUS_FILTERS.forEach(function (f) {
            $('<button type="button" class="byvano-filter-btn"></button>')
                .toggleClass('active', state.postsStatus === f.id)
                .attr('data-sch-status', f.id).text(t(f.key)).appendTo($bar);
        });
        var $list = $('<div class="byvano-sch-list" id="byvano-sch-post-list"></div>');
        $wrap.append($bar).append($list);
        $host.empty().append($wrap);
        loading($list);
        var seq = ++state.seq;

        loadTimezone(function () {
            var query = { page: state.postsPage, limit: 20 };
            if (state.postsStatus) query.status = state.postsStatus;
            else query.sort = 'recent';

            api('GET', 'posts', { query: query }, function (ok, body, info) {
                if (state.view !== 'posts' || seq !== state.seq) return;
                if (!ok) { showFailure($list, info, renderPosts); return; }

                var posts = $.isArray(body.posts) ? body.posts : [];
                $list.empty();

                if (!posts.length) {
                    var $empty = $('<div class="byvano-empty-state"></div>').append(emptyIcon('send'));
                    $('<p></p>').text(t('noPostsBody')).appendTo($empty);
                    $('<button type="button" class="byvano-btn byvano-btn-primary" data-sch-view="compose"></button>')
                        .text(t('newPost')).appendTo($empty);
                    $list.append($empty);
                    return;
                }

                $list.append(tzNote());
                posts.forEach(function (post) { $list.append(postRow(post)); });

                var pg = body.pagination || {};
                if ((pg.pages || 1) > 1) {
                    var $pager = $('<div class="byvano-sch-pager"></div>');
                    $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-sch-page="-1"></button>')
                        .text(t('previous')).prop('disabled', (pg.page || 1) <= 1).appendTo($pager);
                    $('<span class="byvano-desc"></span>').text(fmt(t('pageOf'), pg.page || 1, pg.pages || 1)).appendTo($pager);
                    $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-sch-page="1"></button>')
                        .text(t('next')).prop('disabled', (pg.page || 1) >= (pg.pages || 1)).appendTo($pager);
                    $list.append($pager);
                }
            });
        });
    }

    function postRow(post) {
        var $row = $('<div class="byvano-sch-post"></div>').data('post', post);
        $row.append(postThumb(post));

        var $main = $('<div class="byvano-sch-post-main"></div>');
        var text = String(post.text || post.title || '').replace(/\s+/g, ' ').trim();
        $('<div class="byvano-sch-post-text"></div>').text(text ? text.slice(0, 180) : t('noCaption')).appendTo($main);

        var $meta = $('<div class="byvano-sch-post-meta"></div>');
        $meta.append(statusBadge(post.status));
        (post.targets || []).forEach(function (target) {
            var $b = platformBadge(target.platform);
            if (target.accountName) $b.attr('title', target.accountName);
            $meta.append($b);
        });
        var when = post.status === 'PUBLISHED' ? (post.publishedAt || post.scheduledAt) : post.scheduledAt;
        $('<span class="byvano-desc"></span>').text(when ? fmtDateTime(when) : t('notScheduled')).appendTo($meta);
        $main.append($meta);

        (post.targets || []).forEach(function (target) {
            if (target.errorMessage && target.status !== 'PUBLISHED') {
                $('<div class="byvano-error-text byvano-sch-post-error"></div>')
                    .text(platformLabel(target.platform) + ': ' + target.errorMessage).appendTo($main);
            }
        });
        $row.append($main);

        var $actions = $('<div class="byvano-sch-post-actions"></div>');
        var editable = EDITABLE.indexOf(post.status) !== -1;
        if (editable) {
            $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-sch-edit="1"></button>')
                .text(post.scheduledAt ? t('reschedule') : t('edit')).appendTo($actions);
        }
        if (post.status !== 'PUBLISHED' && post.status !== 'PUBLISHING' && (post.targets || []).length) {
            $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-sch-publish="1"></button>')
                .text(t('publishNow')).appendTo($actions);
        }
        (post.targets || []).forEach(function (target) {
            var link = safeUrl(target.permalink);
            if (link && !target.networkDeletedAt) {
                $('<a class="byvano-btn byvano-btn-outline byvano-btn-sm" target="_blank" rel="noopener noreferrer"></a>')
                    .attr('href', link).text(t('view') + ' · ' + platformLabel(target.platform)).appendTo($actions);
            }
        });
        if (post.status === 'SCHEDULED' || post.status === 'QUEUED') {
            $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-sch-cancel="1"></button>')
                .text(t('cancelPost')).appendTo($actions);
        }
        if (post.status !== 'PUBLISHING') {
            $('<button type="button" class="byvano-btn byvano-btn-danger byvano-btn-sm" data-sch-delete="1"></button>')
                .text(t('delete')).appendTo($actions);
        }
        $row.append($actions);
        return $row;
    }

    function refreshCurrent() {
        if (state.view === 'calendar') renderCalendar();
        else if (state.view === 'posts') renderPosts();
    }

    $(document).on('click', '[data-sch-status]', function () {
        state.postsStatus = String($(this).attr('data-sch-status') || '');
        state.postsPage = 1;
        renderPosts();
    });

    $(document).on('click', '[data-sch-page]', function () {
        state.postsPage = Math.max(1, state.postsPage + Number($(this).attr('data-sch-page')));
        renderPosts();
    });

    $(document).on('click', '[data-sch-edit]', function () {
        var post = $(this).closest('.byvano-sch-post').data('post');
        if (post) openPostEditor(post);
    });

    $(document).on('click', '[data-sch-publish]', function () {
        var $btn = $(this);
        var post = $btn.closest('.byvano-sch-post').data('post');
        if (!post) return;
        ask(t('confirmPublishNow'), function () {
            $btn.prop('disabled', true);
            api('POST', 'posts/' + post.id + '/publish', { body: {} }, function (ok, body, info) {
                $btn.prop('disabled', false);
                if (!ok) { failToast(info.code === 'network' ? { message: t('maybeSaved') } : info); if (info.code === 'network') refreshCurrent(); return; }
                notify(t('postPublishing'), 'success');
                closeModal();
                refreshCurrent();
            });
        }, { yes: t('publishNow') });
    });

    $(document).on('click', '[data-sch-cancel]', function () {
        var $btn = $(this);
        var post = $btn.closest('.byvano-sch-post').data('post');
        if (!post) return;
        ask(t('confirmCancelPost'), function () {
            $btn.prop('disabled', true);
            api('DELETE', 'posts/' + post.id, { query: { cancel: '1' } }, function (ok, body, info) {
                $btn.prop('disabled', false);
                if (!ok) { failToast(info); return; }
                notify(t('postCanceled'), 'success');
                state.overviewAt = 0;
                closeModal();
                refreshCurrent();
            });
        }, { yes: t('cancelPost') });
    });

    $(document).on('click', '[data-sch-delete]', function () {
        var $btn = $(this);
        var post = $btn.closest('.byvano-sch-post').data('post');
        if (!post) return;
        ask(t('confirmDeletePost'), function () {
            $btn.prop('disabled', true);
            api('DELETE', 'posts/' + post.id, {}, function (ok, body, info) {
                $btn.prop('disabled', false);
                if (!ok) { failToast(info); return; }
                notify(t('postDeleted'), 'success');
                state.overviewAt = 0;
                closeModal();
                refreshCurrent();
            });
        }, { danger: true, yes: t('delete') });
    });

    function dateTimeFields(values) {
        var $row = $('<div class="byvano-sch-row"></div>');
        var $d = $('<div class="byvano-field-group"></div>');
        $('<label for="byvano-sch-date"></label>').text(t('date')).appendTo($d);
        $('<input type="date" class="byvano-input" id="byvano-sch-date" />').val(values.date || '').appendTo($d);
        var $t = $('<div class="byvano-field-group"></div>');
        $('<label for="byvano-sch-time"></label>').text(t('time')).appendTo($t);
        $('<input type="time" class="byvano-input" id="byvano-sch-time" />').val(values.time || '').appendTo($t);
        return $row.append($d).append($t);
    }

    function openPostEditor(post) {
        var $body = $('<div></div>');
        var original = String(post.text || '');
        var originalWhen = inputsFromIso(post.scheduledAt);

        var $cap = $('<div class="byvano-field-group"></div>');
        $('<label for="byvano-sch-edit-text"></label>').text(t('caption')).appendTo($cap);
        $('<textarea class="byvano-input byvano-sch-textarea" id="byvano-sch-edit-text" rows="6"></textarea>').val(original).appendTo($cap);
        $body.append($cap);
        $body.append(dateTimeFields(originalWhen));
        $body.append(tzNote());
        var $err = $('<p class="byvano-error-text"></p>').appendTo($body);

        var $actions = $('<div class="byvano-form-actions"></div>');
        var $save = $('<button type="button" class="byvano-btn byvano-btn-primary"></button>').text(t('save')).appendTo($actions);
        $('<button type="button" class="byvano-btn byvano-btn-outline" data-sch-close="1"></button>').text(t('cancel')).appendTo($actions);
        $body.append($actions);

        var $modal = openModal(t('editPost'), $body, false);

        $save.on('click', function () {
            var text = String($modal.find('#byvano-sch-edit-text').val() || '');
            var dateStr = String($modal.find('#byvano-sch-date').val() || '');
            var timeStr = String($modal.find('#byvano-sch-time').val() || '');
            var textChanged = text !== original;
            var whenChanged = dateStr !== originalWhen.date || timeStr !== originalWhen.time;
            var when = null;
            $err.text('');

            if (whenChanged) {
                when = isoFromInputs(dateStr, timeStr);
                if (!when) { $err.text(t('pickDateTime')); return; }
                if (when.getTime() < Date.now() - 30000) { $err.text(t('timeInPast')); return; }
            }
            if (!textChanged && !whenChanged) { closeModal(); return; }

            $save.prop('disabled', true).text(t('saving'));

            var finish = function (ok, info, message) {
                $save.prop('disabled', false).text(t('save'));
                if (!ok) { $err.text(errText(info)); return; }
                notify(message, 'success');
                closeModal();
                refreshCurrent();
            };

            var reschedule = function () {
                api('POST', 'posts/' + post.id + '/schedule', { body: { scheduledAt: when.toISOString() } }, function (ok, body, info) {
                    finish(ok, info, t('postRescheduled'));
                });
            };

            if (textChanged) {
                // One request for both, so a failure never saves half the edit.
                var change = { text: text };
                if (whenChanged) { change.mode = 'schedule'; change.scheduledAt = when.toISOString(); }
                api('PATCH', 'posts/' + post.id, { body: change }, function (ok, body, info) {
                    finish(ok, info, whenChanged ? t('postRescheduled') : t('postUpdated'));
                });
            } else {
                reschedule();
            }
        });
    }

    // ── CALENDAR ───────────────────────────────
    function renderCalendar() {
        var $host = $view();
        loading($host);
        var seq = ++state.seq;

        loadTimezone(function () {
            if (state.view !== 'calendar' || seq !== state.seq) return;
            var now = zoneParts(new Date(), tz());
            if (!state.calYear) { state.calYear = now.y; state.calMonth = now.m; }

            var y = state.calYear;
            var m = state.calMonth;
            var first = zonedToDate(y, m, 1, 0, 0, tz());
            var ny = m === 12 ? y + 1 : y;
            var nm = m === 12 ? 1 : m + 1;
            var last = zonedToDate(ny, nm, 1, 0, 0, tz());

            // Busy months span several pages; load them all (up to 2,000 posts).
            var posts = [];
            var loadPage = function (page) {
                api('GET', 'posts', {
                    query: { from: first.toISOString(), to: new Date(last.getTime() - 1).toISOString(), limit: 200, page: page }
                }, function (ok, body, info) {
                    if (state.view !== 'calendar' || seq !== state.seq) return;
                    if (!ok) { showFailure($host, info, renderCalendar); return; }
                    posts = posts.concat($.isArray(body.posts) ? body.posts : []);
                    var pages = (body.pagination && body.pagination.pages) || 1;
                    if (page < pages && page < 10) { loadPage(page + 1); return; }
                    state.calPosts = posts;
                    drawCalendar(now);
                });
            };
            loadPage(1);
        });
    }

    function drawCalendar(now) {
        var y = state.calYear;
        var m = state.calMonth;
        var byDay = {};
        state.calPosts.forEach(function (post) {
            if (post.status === 'CANCELED') return;
            var when = post.status === 'PUBLISHED' ? (post.publishedAt || post.scheduledAt) : post.scheduledAt;
            if (!when) return;
            var d = new Date(when);
            if (isNaN(d.getTime())) return;
            var key = dateKey(zoneParts(d, tz()));
            (byDay[key] = byDay[key] || []).push({ post: post, when: when });
        });

        var monthName;
        try {
            monthName = new Intl.DateTimeFormat(S.locale || undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })
                .format(new Date(Date.UTC(y, m - 1, 1)));
        } catch (e) {
            monthName = y + '-' + pad(m);
        }

        var $wrap = $('<div class="byvano-card byvano-sch-cal"></div>');
        var $head = $('<div class="byvano-card-header-row"></div>');
        $('<h2 class="byvano-card-title"></h2>').text(monthName).appendTo($head);
        var $nav = $('<div class="byvano-panel-actions"></div>');
        $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-sch-cal="-1"></button>').append(lineIcon('chevronLeft', 13)).append(document.createTextNode(t('previous'))).appendTo($nav);
        $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-sch-cal="0"></button>').text(t('today')).appendTo($nav);
        $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-sch-cal="1"></button>').append(document.createTextNode(t('next'))).append(lineIcon('chevronRight', 13)).appendTo($nav);
        $head.append($nav);
        $wrap.append($head).append(tzNote());

        var start = Number(S.startOfWeek) || 0;
        var $grid = $('<div class="byvano-sch-cal-grid"></div>');
        var i;
        for (i = 0; i < 7; i++) {
            var label;
            try {
                // 2023-01-01 was a Sunday.
                label = new Intl.DateTimeFormat(S.locale || undefined, { weekday: 'short', timeZone: 'UTC' })
                    .format(new Date(Date.UTC(2023, 0, 1 + ((start + i) % 7))));
            } catch (e) {
                label = String((start + i) % 7);
            }
            $('<div class="byvano-sch-cal-dow"></div>').text(label).appendTo($grid);
        }

        var firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
        var lead = (firstDow - start + 7) % 7;
        var days = new Date(Date.UTC(y, m, 0)).getUTCDate();
        var todayKey = dateKey(now);

        for (i = 0; i < lead; i++) $grid.append('<div class="byvano-sch-cal-cell byvano-sch-cal-blank"></div>');

        for (var d = 1; d <= days; d++) {
            var key = y + '-' + pad(m) + '-' + pad(d);
            var $cell = $('<div class="byvano-sch-cal-cell"></div>').toggleClass('byvano-sch-cal-today', key === todayKey);
            var $top = $('<div class="byvano-sch-cal-top"></div>');
            $('<span class="byvano-sch-cal-num"></span>').text(d).appendTo($top);
            if (key >= todayKey) {
                $('<button type="button" class="byvano-sch-cal-add" data-sch-cal-add="1"></button>')
                    .attr('data-date', key).attr('aria-label', t('addPost')).attr('title', t('addPost'))
                    .append(lineIcon('plus', 12)).appendTo($top);
            }
            $cell.append($top);

            var items = (byDay[key] || []).sort(function (a, b) { return new Date(a.when) - new Date(b.when); });
            items.slice(0, 3).forEach(function (item) {
                var text = String(item.post.text || item.post.title || '').replace(/\s+/g, ' ').trim() || t('noCaption');
                var cls = /^[A-Z]+$/.test(String(item.post.status)) ? String(item.post.status).toLowerCase() : 'draft';
                $('<button type="button" class="byvano-sch-cal-chip" data-sch-cal-post="1"></button>')
                    .addClass('byvano-sch-status-' + cls)
                    .attr('title', statusLabel(item.post.status) + ' · ' + text.slice(0, 120))
                    .text(fmtTime(item.when) + ' ' + text.slice(0, 26))
                    .data('post', item.post).appendTo($cell);
            });
            if (items.length > 3) {
                $('<button type="button" class="byvano-link byvano-sch-cal-more" data-sch-cal-day="1"></button>')
                    .text(fmt(t('morePosts'), items.length - 3))
                    .data('posts', items.map(function (x) { return x.post; })).appendTo($cell);
            }
            $grid.append($cell);
        }

        $wrap.append($grid);
        $view().empty().append($wrap);
    }

    $(document).on('click', '[data-sch-cal]', function () {
        var step = Number($(this).attr('data-sch-cal'));
        if (step === 0) {
            state.calYear = 0;
        } else {
            var m = state.calMonth + step;
            if (m < 1) { m = 12; state.calYear--; }
            if (m > 12) { m = 1; state.calYear++; }
            state.calMonth = m;
        }
        renderCalendar();
    });

    $(document).on('click', '[data-sch-cal-add]', function () {
        showView('compose', { date: String($(this).attr('data-date') || '') });
    });

    $(document).on('click', '[data-sch-cal-day]', function () {
        var posts = $(this).data('posts') || [];
        var $body = $('<div class="byvano-sch-list"></div>');
        posts.forEach(function (post) { $body.append(postRow(post).addClass('byvano-sch-post-inmodal')); });
        openModal(t('dayPosts'), $body, true);
    });

    $(document).on('click', '[data-sch-cal-post]', function () {
        var post = $(this).data('post');
        if (!post) return;
        var $body = $('<div></div>');
        var $row = postRow(post).addClass('byvano-sch-post-inmodal');
        $body.append($row);
        var $modal = openModal(statusLabel(post.status), $body, true);
        // The row's own buttons work inside the modal through delegation.
        $modal.find('.byvano-sch-post').data('post', post);
    });

    // ── COMPOSE ────────────────────────────────
    function newCompose(arg) {
        var seed = arg || {};
        return {
            text: '',
            targetIds: null,
            media: null,
            videoId: null,
            contentType: 'TEXT',
            when: 'schedule',
            date: seed.date || '',
            time: seed.date ? '09:00' : '',
            yt: { title: '', privacyStatus: 'public', madeForKids: '' },
            tt: { privacyLevel: '', allowComment: false, allowDuet: false, allowStitch: false, commercial: false, brandOrganic: false, brandedContent: false, consent: false },
            ttCreators: {},
            overrides: {},
            hashtags: '',
            ctaLabel: '',
            ctaUrl: '',
            altText: '',
            firstComment: '',
            more: false,
            ai: { brief: '', tone: '', result: null },
            uploading: false,
            ref: newRef(),
            submitting: false
        };
    }

    function mediaKind(c) {
        if (!c.media) return 'none';
        return c.media.kind === 'VIDEO' ? 'video' : 'image';
    }

    function typeOptions(kind) {
        if (kind === 'video') return [['VIDEO', 'typeVideo'], ['REEL', 'typeReel'], ['STORY', 'typeStory']];
        if (kind === 'image') return [['PHOTO', 'typePhoto'], ['STORY', 'typeStory']];
        return [['TEXT', 'typeText']];
    }

    function syncContentType(c) {
        var allowed = typeOptions(mediaKind(c)).map(function (o) { return o[0]; });
        if (allowed.indexOf(c.contentType) === -1) c.contentType = allowed[0];
    }

    function renderCompose(arg) {
        var $host = $view();
        if (arg || !state.compose) state.compose = newCompose(arg);
        loading($host);

        loadAccounts(function (ok, info) {
            if (state.view !== 'compose') return;
            if (!ok) { showFailure($host, info, function () { renderCompose(); }); return; }
            drawCompose();
            loadBranding(fillSignOff);
            fillUsage();
        });
    }

    // Post types every selected network accepts; unknown networks do not limit.
    function typeProblem(c) {
        var bad = null;
        c.targetIds.forEach(function (id) {
            var target = targetById(id);
            var p = target && platformByKey(target.platform);
            var types = p && p.summary && $.isArray(p.summary.contentTypes) ? p.summary.contentTypes : null;
            if (!bad && types && types.length && types.indexOf(c.contentType) === -1) bad = target.platform;
        });
        return bad;
    }

    function typeLabel(type) {
        return { TEXT: t('typeText'), PHOTO: t('typePhoto'), VIDEO: t('typeVideo'), REEL: t('typeReel'), STORY: t('typeStory') }[type] || String(type);
    }

    function fillSignOff() {
        var $host = $('#byvano-sch-signoff').empty();
        if (!$host.length || !state.branding) return;
        $('<span></span>').text(t('signOffNote') + ' ').appendTo($host);
        $('<em></em>').text(String(state.branding).trim()).appendTo($host);
        var link = safeUrl(S.pricingUrl);
        if (link) {
            $host.append(' ');
            $('<a target="_blank" rel="noopener noreferrer"></a>').attr('href', link).text(t('signOffRemove')).appendTo($host);
        }
    }

    function fillUsage() {
        api('GET', 'usage', {}, function (ok, body) {
            var $host = $('#byvano-sch-usage').empty();
            if (!ok || !$host.length) return;
            var posts = body.posts || {};
            var acc = body.accounts || {};
            var any = false;
            if (posts.limit !== null && typeof posts.limit !== 'undefined') {
                any = true;
                $('<div></div>').text(fmt(t('usagePosts'), num(posts.used), num(posts.limit))).appendTo($host);
            }
            if (acc.limit !== null && typeof acc.limit !== 'undefined') {
                any = true;
                $('<div></div>').text(fmt(t('usageAccounts'), num(acc.used), num(acc.limit))).appendTo($host);
            }
            if (!any) $('<div></div>').text(t('usageUnlimited')).appendTo($host);
        });
    }

    function drawCompose() {
        var c = state.compose;
        var targets = publishableTargets();
        var $host = $view();

        if (c.targetIds === null) {
            c.targetIds = targets.filter(function (x) { return x.isDefaultTarget; }).map(function (x) { return x.id; });
        }
        c.targetIds = c.targetIds.filter(function (id) { return !!targetById(id); });
        syncContentType(c);

        var $grid = $('<div class="byvano-sch-compose"></div>');
        var $left = $('<div class="byvano-card"></div>');
        var $right = $('<div class="byvano-sch-side"></div>');
        $('<h2 class="byvano-card-title"></h2>').text(t('composeTitle')).appendTo($left);

        // Accounts
        var $acc = $('<div class="byvano-field-group"></div>');
        $('<label></label>').text(t('accounts')).appendTo($acc);
        if (!targets.length) {
            var $none = $('<div class="byvano-inline-warning"></div>').text(t('noAccounts') + ' ');
            $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-goto="connect"></button>')
                .text(t('connectAccounts')).appendTo($none);
            $acc.append($none);
        } else {
            var $pick = $('<div class="byvano-sch-targets"></div>');
            targets.forEach(function (target) {
                var $l = $('<label class="byvano-checkbox-label byvano-sch-target"></label>');
                $('<input type="checkbox" data-sch-target="1" />').val(target.id)
                    .prop('checked', c.targetIds.indexOf(target.id) !== -1).appendTo($l);
                $l.append(platformBadge(target.platform));
                $('<span></span>').text(target.name || target.username || '').appendTo($l);
                $pick.append($l);
            });
            $acc.append($pick);
            $('<button type="button" class="byvano-link" data-goto="connect"></button>').text(t('manageAccounts')).appendTo($acc);
        }
        $left.append($acc);

        // Caption
        var $cap = $('<div class="byvano-field-group"></div>');
        $('<label for="byvano-sch-text"></label>').text(t('caption')).appendTo($cap);
        $('<textarea class="byvano-input byvano-sch-textarea" id="byvano-sch-text" rows="7"></textarea>')
            .attr('placeholder', t('captionPlaceholder')).val(c.text).appendTo($cap);
        $('<div class="byvano-sch-counters" id="byvano-sch-counters"></div>').appendTo($cap);
        $('<p class="byvano-desc" id="byvano-sch-signoff"></p>').appendTo($cap);
        $left.append($cap);

        // Media
        var $media = $('<div class="byvano-field-group"></div>');
        $('<label></label>').text(t('media')).appendTo($media);
        var $attached = $('<div class="byvano-sch-attached" id="byvano-sch-attached"></div>');
        if (c.media) {
            var $thumb = $('<div class="byvano-sch-thumb"></div>');
            var src = safeUrl(c.media.thumb || (c.media.kind === 'IMAGE' ? c.media.url : ''));
            if (src) $('<img alt="" referrerpolicy="no-referrer" />').attr('src', src).appendTo($thumb);
            else $thumb.addClass('byvano-sch-thumb-empty').append(lineIcon('video', 16));
            $attached.append($thumb);
            $('<span class="byvano-sch-attached-name"></span>').text(c.media.name || '').appendTo($attached);
            $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-sch-media-clear="1"></button>')
                .text(t('remove')).appendTo($attached);
        } else {
            $('<span class="byvano-desc"></span>').text(t('noMediaAttached')).appendTo($attached);
        }
        $media.append($attached);
        var $mbtns = $('<div class="byvano-sch-row"></div>');
        $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-sch-pick="library"></button>').text(t('fromLibrary')).appendTo($mbtns);
        var $up = $('<label class="byvano-btn byvano-btn-outline byvano-btn-sm byvano-file-label"></label>').text(t('uploadFile'));
        $('<input type="file" data-sch-upload="compose" />').attr('accept', S.accept || '').appendTo($up);
        $mbtns.append($up);
        $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-sch-pick="video"></button>').text(t('useByvanoVideo')).appendTo($mbtns);
        $media.append($mbtns);
        $('<p class="byvano-desc" id="byvano-sch-upload-status"></p>').appendTo($media);
        $left.append($media);

        // Post type
        var opts = typeOptions(mediaKind(c));
        if (opts.length > 1) {
            var $type = $('<div class="byvano-field-group"></div>');
            $('<label for="byvano-sch-type"></label>').text(t('postType')).appendTo($type);
            var $sel = $('<select class="byvano-select" id="byvano-sch-type"></select>');
            opts.forEach(function (o) {
                $('<option></option>').val(o[0]).text(t(o[1])).prop('selected', c.contentType === o[0]).appendTo($sel);
            });
            $type.append($sel);
            $left.append($type);
        }

        // YouTube options
        var hasYouTube = c.targetIds.some(function (id) {
            var target = targetById(id);
            return target && target.platform === 'YOUTUBE';
        });
        if (hasYouTube) {
            var $yt = $('<div class="byvano-sch-yt"></div>');
            $('<div class="byvano-maintenance-name"></div>').text(t('ytOptions')).appendTo($yt);
            var $yt1 = $('<div class="byvano-field-group"></div>');
            $('<label for="byvano-sch-yt-title"></label>').text(t('ytTitle')).appendTo($yt1);
            $('<input type="text" class="byvano-input" id="byvano-sch-yt-title" maxlength="100" />').val(c.yt.title).appendTo($yt1);
            var $ytRow = $('<div class="byvano-sch-row"></div>');
            var $yt2 = $('<div class="byvano-field-group"></div>');
            $('<label for="byvano-sch-yt-privacy"></label>').text(t('ytPrivacy')).appendTo($yt2);
            var $ps = $('<select class="byvano-select" id="byvano-sch-yt-privacy"></select>');
            [['public', 'ytPublic'], ['unlisted', 'ytUnlisted'], ['private', 'ytPrivate']].forEach(function (o) {
                $('<option></option>').val(o[0]).text(t(o[1])).prop('selected', c.yt.privacyStatus === o[0]).appendTo($ps);
            });
            $yt2.append($ps);
            var $yt3 = $('<div class="byvano-field-group"></div>');
            $('<label for="byvano-sch-yt-kids"></label>').text(t('ytKids')).appendTo($yt3);
            var $ks = $('<select class="byvano-select" id="byvano-sch-yt-kids"></select>');
            [['', 'ytKidsChoose'], ['no', 'ytKidsNo'], ['yes', 'ytKidsYes']].forEach(function (o) {
                $('<option></option>').val(o[0]).text(t(o[1])).prop('selected', c.yt.madeForKids === o[0]).appendTo($ks);
            });
            $yt3.append($ks);
            $ytRow.append($yt2).append($yt3);
            $yt.append($yt1).append($ytRow);
            $left.append($yt);
        }

        // TikTok options
        var ttIds = c.targetIds.filter(function (id) {
            var target = targetById(id);
            return target && target.platform === 'TIKTOK';
        });
        if (ttIds.length) $left.append(tiktokFields(c, ttIds));

        // More options
        var $more = $('<details class="byvano-sch-more"></details>').prop('open', c.more);
        $('<summary></summary>').text(t('moreOptions')).appendTo($more);
        var field = function (id, label, value, max, help) {
            var $g = $('<div class="byvano-field-group"></div>');
            $('<label></label>').attr('for', id).text(label).appendTo($g);
            $('<input type="text" class="byvano-input" />').attr({ id: id, maxlength: max }).val(value).appendTo($g);
            if (help) $('<p class="byvano-desc"></p>').text(help).appendTo($g);
            return $g;
        };
        $more.append(field('byvano-sch-hashtags', t('hashtags'), c.hashtags, 600, t('hashtagsHelp')));
        $more.append($('<div class="byvano-sch-row"></div>')
            .append(field('byvano-sch-cta', t('ctaLabel'), c.ctaLabel, 60))
            .append(field('byvano-sch-cta-url', t('ctaUrl'), c.ctaUrl, 500)));
        $('<p class="byvano-desc"></p>').text(t('ctaHelp')).appendTo($more);
        if (mediaKind(c) === 'image') $more.append(field('byvano-sch-alt', t('altText'), c.altText, 500));
        var firstComment = c.targetIds.some(function (id) {
            var target = targetById(id);
            var p = target && platformByKey(target.platform);
            return !!(p && p.summary && p.summary.firstComment);
        });
        if (firstComment) $more.append(field('byvano-sch-first', t('firstComment'), c.firstComment, 1000));
        var keys = [];
        c.targetIds.forEach(function (id) {
            var target = targetById(id);
            if (target && keys.indexOf(target.platform) === -1) keys.push(target.platform);
        });
        if (keys.length > 1) {
            $('<div class="byvano-maintenance-name"></div>').text(t('perNetwork')).appendTo($more);
            keys.forEach(function (key) {
                var uid = 'byvano-sch-over-' + String(key).toLowerCase().replace(/[^a-z]/g, '');
                var $g = $('<div class="byvano-field-group"></div>');
                $('<label></label>').attr('for', uid).text(platformLabel(key)).appendTo($g);
                $('<textarea class="byvano-input byvano-sch-textarea" rows="2" data-sch-override="1"></textarea>')
                    .attr({ id: uid, placeholder: t('useMainCaption') }).data('key', key).val(c.overrides[key] || '').appendTo($g);
                $more.append($g);
            });
        }
        $left.append($more);

        // When
        var $when = $('<div class="byvano-field-group"></div>');
        $('<label></label>').text(t('when')).appendTo($when);
        var $modes = $('<div class="byvano-sch-row byvano-sch-when"></div>');
        [['schedule', 'whenSchedule'], ['now', 'whenNow'], ['draft', 'whenDraft']].forEach(function (o) {
            var $l = $('<label class="byvano-checkbox-label"></label>');
            $('<input type="radio" name="byvano-sch-when" />').val(o[0]).prop('checked', c.when === o[0]).appendTo($l);
            $('<span></span>').text(t(o[1])).appendTo($l);
            $modes.append($l);
        });
        $when.append($modes);
        var $dt = $('<div id="byvano-sch-when-fields"></div>').toggle(c.when === 'schedule');
        $dt.append(dateTimeFields({ date: c.date, time: c.time })).append(tzNote());
        $when.append($dt);
        $left.append($when);

        $('<p class="byvano-error-text" id="byvano-sch-compose-error" role="alert"></p>').appendTo($left);
        var $actions = $('<div class="byvano-form-actions"></div>');
        $('<button type="button" class="byvano-btn byvano-btn-primary" id="byvano-sch-submit"></button>')
            .text(submitLabel(c.when)).prop('disabled', c.uploading || c.submitting).appendTo($actions);
        $('<button type="button" class="byvano-btn byvano-btn-ghost" id="byvano-sch-clear"></button>').text(t('clearPost')).appendTo($actions);
        $left.append($actions);

        // AI helper
        var $ai = $('<div class="byvano-card"></div>');
        $('<h2 class="byvano-card-title"></h2>').text(t('aiTitle')).appendTo($ai);
        var $a1 = $('<div class="byvano-field-group"></div>');
        $('<label for="byvano-sch-ai-brief"></label>').text(t('aiBrief')).appendTo($a1);
        $('<textarea class="byvano-input byvano-sch-textarea" id="byvano-sch-ai-brief" rows="3" maxlength="1000"></textarea>').val(c.ai.brief).appendTo($a1);
        var $a2 = $('<div class="byvano-field-group"></div>');
        $('<label for="byvano-sch-ai-tone"></label>').text(t('aiTone')).appendTo($a2);
        $('<input type="text" class="byvano-input" id="byvano-sch-ai-tone" maxlength="60" />').val(c.ai.tone).appendTo($a2);
        $ai.append($a1).append($a2);
        $('<p class="byvano-desc"></p>').text(t('aiDisclosure')).appendTo($ai);
        $('<button type="button" class="byvano-btn byvano-btn-primary byvano-btn-sm" id="byvano-sch-ai-go"></button>').text(t('aiGenerate')).appendTo($ai);
        $('<div id="byvano-sch-ai-result" class="byvano-sch-ai-result"></div>').appendTo($ai);
        $right.append($ai);

        var $tools = $('<div class="byvano-card byvano-sch-tools"></div>');
        $('<div class="byvano-desc" id="byvano-sch-usage"></div>').appendTo($tools);
        var editor = safeUrl(S.editorUrl);
        if (editor) {
            $('<a class="byvano-btn byvano-btn-outline byvano-btn-sm" target="_blank" rel="noopener noreferrer"></a>')
                .attr('href', editor).append(lineIcon('video', 14)).append(document.createTextNode(t('openEditor'))).appendTo($tools);
        }
        $right.append($tools);

        $grid.append($left).append($right);
        $host.empty().append($grid);
        if (c.ai.result) drawAiResult(c);
        if (c.uploading) $('#byvano-sch-upload-status').text(t('uploading'));
        fillSignOff();
        updateCounters();
    }

    // TikTok asks every posting app to show the account's own allowed choices
    // and to start with nothing selected.
    function tiktokFields(c, ids) {
        var $box = $('<div class="byvano-sch-yt" id="byvano-sch-tt"></div>');
        $('<div class="byvano-maintenance-name"></div>').text(t('ttOptions')).appendTo($box);

        var ready = true;
        var levels = null;
        var off = { comment: false, duet: false, stitch: false };
        ids.forEach(function (id) {
            var info = c.ttCreators[id];
            if (!info) {
                ready = false;
                c.ttCreators[id] = { loading: true };
                api('GET', 'accounts/' + id + '/tiktok-creator', {}, function (ok, body, err) {
                    c.ttCreators[id] = ok ? (body || {}) : { canPost: false, message: errText(err) };
                    if (state.compose === c && state.view === 'compose') { captureCompose(); drawCompose(); }
                });
                return;
            }
            if (info.loading) { ready = false; return; }
            if (!info.canPost) {
                $('<div class="byvano-inline-warning"></div>').text(String(info.message || t('genericError'))).appendTo($box);
                ready = false;
                return;
            }
            var cr = info.creator || {};
            if (cr.nickname) $('<p class="byvano-desc"></p>').text(String(cr.nickname)).appendTo($box);
            var mine = $.isArray(cr.privacyLevelOptions) ? cr.privacyLevelOptions : [];
            levels = levels === null ? mine.slice() : levels.filter(function (x) { return mine.indexOf(x) !== -1; });
            off.comment = off.comment || !!cr.commentDisabled;
            off.duet = off.duet || !!cr.duetDisabled;
            off.stitch = off.stitch || !!cr.stitchDisabled;
        });
        if (!ready) {
            if (!$box.find('.byvano-inline-warning').length) $('<p class="byvano-desc"></p>').text(t('loading')).appendTo($box);
            return $box;
        }

        var names = { PUBLIC_TO_EVERYONE: 'ttPublic', MUTUAL_FOLLOW_FRIENDS: 'ttFriends', FOLLOWER_OF_CREATOR: 'ttFollowers', SELF_ONLY: 'ttSelf' };
        var $g = $('<div class="byvano-field-group"></div>');
        $('<label for="byvano-sch-tt-privacy"></label>').text(t('ttPrivacy')).appendTo($g);
        var $sel = $('<select class="byvano-select" id="byvano-sch-tt-privacy"></select>');
        $('<option value=""></option>').text(t('ttChoose')).appendTo($sel);
        (levels || []).forEach(function (l) {
            if (names[l]) $('<option></option>').val(l).text(t(names[l])).prop('selected', c.tt.privacyLevel === l).appendTo($sel);
        });
        $box.append($g.append($sel));

        var check = function (key, label, disabled) {
            var $l = $('<label class="byvano-checkbox-label"></label>');
            $('<input type="checkbox" data-sch-tt="1" />').val(key).prop('checked', !!c.tt[key] && !disabled).prop('disabled', !!disabled).appendTo($l);
            return $l.append($('<span></span>').text(label));
        };
        $box.append($('<div class="byvano-sch-row"></div>')
            .append(check('allowComment', t('ttComment'), off.comment))
            .append(check('allowDuet', t('ttDuet'), off.duet))
            .append(check('allowStitch', t('ttStitch'), off.stitch)));
        $box.append(check('commercial', t('ttCommercial')));
        if (c.tt.commercial) {
            $box.append($('<div class="byvano-sch-row"></div>')
                .append(check('brandOrganic', t('ttBrandOrganic')))
                .append(check('brandedContent', t('ttBranded'))));
        }
        var $consent = check('consent', t('ttConsent'));
        $consent.append(' ');
        $('<a target="_blank" rel="noopener noreferrer" href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en"></a>').text('tiktok.com').appendTo($consent);
        return $box.append($consent);
    }

    $(document).on('change', '[data-sch-tt]', function () {
        captureCompose();
        if (String(this.value) === 'commercial') drawCompose();
    });

    $(document).on('click', '#byvano-sch-clear', function () {
        ask(t('discardPost'), function () {
            state.compose = null;
            renderCompose();
        }, { danger: true, yes: t('clearPost') });
    });

    function submitLabel(when) {
        return when === 'now' ? t('submitNow') : when === 'draft' ? t('submitDraft') : t('submitSchedule');
    }

    // Reads the form back into state so a redraw never loses typed input.
    function captureCompose() {
        var c = state.compose;
        if (!c || !$('#byvano-sch-text').length) return;
        c.text = String($('#byvano-sch-text').val() || '');
        c.targetIds = $('[data-sch-target]:checked').map(function () { return String(this.value); }).get();
        if ($('#byvano-sch-type').length) c.contentType = String($('#byvano-sch-type').val());
        c.when = String($('input[name="byvano-sch-when"]:checked').val() || 'schedule');
        c.date = String($('#byvano-sch-when-fields #byvano-sch-date').val() || '');
        c.time = String($('#byvano-sch-when-fields #byvano-sch-time').val() || '');
        if ($('#byvano-sch-yt-title').length) {
            c.yt.title = String($('#byvano-sch-yt-title').val() || '');
            c.yt.privacyStatus = String($('#byvano-sch-yt-privacy').val() || 'public');
            c.yt.madeForKids = String($('#byvano-sch-yt-kids').val() || '');
        }
        if ($('#byvano-sch-tt-privacy').length) {
            c.tt.privacyLevel = String($('#byvano-sch-tt-privacy').val() || '');
            $('[data-sch-tt]').each(function () { c.tt[String(this.value)] = !!this.checked; });
        }
        var read = { hashtags: '#byvano-sch-hashtags', ctaLabel: '#byvano-sch-cta', ctaUrl: '#byvano-sch-cta-url', altText: '#byvano-sch-alt', firstComment: '#byvano-sch-first' };
        Object.keys(read).forEach(function (k) {
            if ($(read[k]).length) c[k] = String($(read[k]).val() || '');
        });
        $('[data-sch-override]').each(function () { c.overrides[String($(this).data('key'))] = String($(this).val() || ''); });
        var $more = $('.byvano-sch-more');
        if ($more.length) c.more = !!$more[0].open;
        c.ai.brief = String($('#byvano-sch-ai-brief').val() || '');
        c.ai.tone = String($('#byvano-sch-ai-tone').val() || '');
    }

    function selectedPlatforms() {
        var seen = {};
        var out = [];
        $('[data-sch-target]:checked').each(function () {
            var target = targetById(String(this.value));
            if (target && !seen[target.platform]) { seen[target.platform] = true; out.push(target.platform); }
        });
        return out;
    }

    // Characters as the networks count them (code points, not UTF-16 units).
    function charCount(str) {
        var s = String(str || '');
        var n = 0;
        for (var i = 0; i < s.length; i++) {
            var code = s.charCodeAt(i);
            if (code >= 0xD800 && code <= 0xDBFF && i + 1 < s.length) i++;
            n++;
        }
        return n;
    }

    function updateCounters() {
        var $c = $('#byvano-sch-counters');
        if (!$c.length) return;
        var len = charCount($('#byvano-sch-text').val());
        $c.empty();
        var platforms = selectedPlatforms();
        if (!platforms.length) {
            $('<span class="byvano-sch-counter"></span>').text(String(len)).appendTo($c);
            return;
        }
        platforms.forEach(function (key) {
            var p = platformByKey(key);
            var max = p && p.summary && p.summary.maxTextLength ? Number(p.summary.maxTextLength) : 0;
            var $s = $('<span class="byvano-sch-counter"></span>');
            $s.text(platformLabel(key) + ' ' + len.toLocaleString() + (max ? ' / ' + max.toLocaleString() : ''));
            if (max && len > max) {
                $s.addClass('byvano-sch-counter-over').attr('title', fmt(t('overLimit'), platformLabel(key), (len - max).toLocaleString()));
            }
            $c.append($s);
        });
    }

    $(document).on('input', '#byvano-sch-text', updateCounters);

    $(document).on('change', '[data-sch-target]', function () {
        captureCompose();
        drawCompose();
    });

    $(document).on('change', 'input[name="byvano-sch-when"]', function () {
        var when = String($(this).val());
        $('#byvano-sch-when-fields').toggle(when === 'schedule');
        $('#byvano-sch-submit').text(submitLabel(when));
    });

    $(document).on('click', '[data-sch-media-clear]', function () {
        captureCompose();
        state.compose.media = null;
        state.compose.videoId = null;
        drawCompose();
    });

    function attachAsset(asset, forCompose) {
        // An upload can finish after the post was sent or another view opened.
        var here = state.view === 'compose' && state.compose && $('#byvano-sch-text').length;
        if (forCompose && forCompose !== state.compose) return;
        if (here) captureCompose();
        var c = state.compose;
        if (!c) return;
        var kind = String(asset.kind || '').toUpperCase() === 'VIDEO' ? 'VIDEO' : 'IMAGE';
        c.media = { url: asset.url, kind: kind, name: asset.title || asset.filename || '', mimeType: asset.mimeType || null, thumb: kind === 'IMAGE' ? asset.url : '' };
        c.videoId = null;
        if (!here) return;
        closeModal();
        drawCompose();
    }

    $(document).on('click', '[data-sch-pick]', function () {
        var which = String($(this).attr('data-sch-pick'));
        captureCompose();
        if (which === 'library') openLibraryPicker();
        if (which === 'video') openVideoPicker();
    });

    function assetTile(asset, selectable) {
        var $tile = $('<div class="byvano-sch-asset"></div>').data('asset', asset);
        var url = safeUrl(asset.url);
        var $thumb = $('<div class="byvano-sch-asset-thumb"></div>');
        if (url && String(asset.kind).toUpperCase() === 'VIDEO') {
            $('<video muted playsinline preload="metadata" tabindex="-1" aria-hidden="true"></video>')
                .attr('src', url + (url.indexOf('#') === -1 ? '#t=0.1' : '')).appendTo($thumb);
            $('<span class="byvano-sch-asset-kind"></span>').append(lineIcon('video', 16)).appendTo($thumb);
        } else if (url) {
            $('<img alt="" loading="lazy" />').attr('src', url).attr('alt', asset.altText || '').appendTo($thumb);
        }
        $tile.append($thumb);
        $('<div class="byvano-sch-asset-name"></div>').text(asset.title || asset.filename || '').attr('title', asset.filename || '').appendTo($tile);
        var $act = $('<div class="byvano-sch-asset-actions"></div>');
        if (selectable) {
            $('<button type="button" class="byvano-btn byvano-btn-primary byvano-btn-sm" data-sch-asset-select="1"></button>').text(t('select')).appendTo($act);
        } else {
            $('<button type="button" class="byvano-btn byvano-btn-danger byvano-btn-sm" data-sch-asset-delete="1"></button>').text(t('delete')).appendTo($act);
        }
        $tile.append($act);
        return $tile;
    }

    function openLibraryPicker() {
        var $body = $('<div></div>');
        var $bar = $('<div class="byvano-sch-row byvano-sch-mediabar"></div>');
        var $search = $('<input type="search" class="byvano-input" />').attr({ placeholder: t('searchMedia'), 'aria-label': t('searchMedia') }).appendTo($bar);
        var $kind = $('<select class="byvano-select"></select>').attr('aria-label', t('media'));
        [['', 'all'], ['IMAGE', 'images'], ['VIDEO', 'videos']].forEach(function (o) { $('<option></option>').val(o[0]).text(t(o[1])).appendTo($kind); });
        $bar.append($kind);
        var $grid = $('<div class="byvano-sch-assets"></div>');
        var $more = $('<div class="byvano-sch-pager"></div>');
        $body.append($bar).append($grid).append($more);
        openModal(t('mediaLibrary'), $body, true);

        var token = 0;
        var load = function (page) {
            var mine = ++token;
            if (page === 1) loading($grid);
            $more.empty();
            var query = { limit: 60, page: page };
            var text = $.trim(String($search.val() || ''));
            if (text) query.search = text;
            if ($kind.val()) query.kind = String($kind.val());
            api('GET', 'media', { query: query }, function (ok, body, info) {
                if (mine !== token) return;
                if (!ok) { showFailure($grid, info, function () { load(page); }); return; }
                var assets = $.isArray(body.assets) ? body.assets : [];
                if (page === 1) $grid.empty();
                if (!assets.length && page === 1) {
                    $('<p class="byvano-desc"></p>').text(t('noMediaBody')).appendTo($grid);
                    return;
                }
                assets.forEach(function (asset) { $grid.append(assetTile(asset, true)); });
                var pg = body.pagination || {};
                if ((pg.page || 1) < (pg.pages || 1)) {
                    $('<button type="button" class="byvano-btn byvano-btn-outline"></button>').text(t('loadMore'))
                        .on('click', function () { load(page + 1); }).appendTo($more);
                }
            });
        };
        var timer = null;
        $search.on('input', function () { clearTimeout(timer); timer = setTimeout(function () { load(1); }, 350); });
        $kind.on('change', function () { load(1); });
        load(1);
    }

    $(document).on('click', '[data-sch-asset-select]', function () {
        var asset = $(this).closest('.byvano-sch-asset').data('asset');
        if (asset && safeUrl(asset.url)) attachAsset(asset);
    });

    function openVideoPicker() {
        var $body = $('<div></div>');
        $('<p class="byvano-desc"></p>').text(t('byvanoVideoNote')).appendTo($body);
        var $grid = $('<div class="byvano-sch-assets"></div>').appendTo($body);
        loading($grid);
        openModal(t('useByvanoVideo'), $body, true);

        $.post(A.ajaxUrl, { action: 'byvano_fetch_videos', nonce: A.nonce }, function (res) {
            if (!res || !res.success) {
                showFailure($grid, (res && res.data) || null);
                return;
            }
            // Only files hosted by Byvano can be re-published; imported social
            // videos are links to another network's player.
            var videos = ((res.data && res.data.videos) || []).filter(function (v) {
                return v && String(v.platform).toUpperCase() === 'UPLOAD' && safeUrl(v.videoUrl);
            });
            $grid.empty();
            if (!videos.length) {
                $('<p class="byvano-desc"></p>').text(t('noByvanoVideos')).appendTo($grid);
                return;
            }
            videos.forEach(function (v) {
                var $tile = $('<div class="byvano-sch-asset"></div>').data('video', v);
                var $thumb = $('<div class="byvano-sch-asset-thumb"></div>');
                var thumb = safeUrl(v.thumbnailUrl);
                var src = safeUrl(v.videoUrl);
                if (thumb) $('<img alt="" loading="lazy" />').attr('src', thumb).appendTo($thumb);
                else $('<video muted playsinline preload="metadata" tabindex="-1" aria-hidden="true"></video>').attr('src', src + '#t=0.1').appendTo($thumb);
                $('<span class="byvano-sch-asset-kind"></span>').append(lineIcon('video', 16)).appendTo($thumb);
                $tile.append($thumb);
                $('<div class="byvano-sch-asset-name"></div>').text(v.title || '').appendTo($tile);
                var $act = $('<div class="byvano-sch-asset-actions"></div>');
                $('<button type="button" class="byvano-btn byvano-btn-primary byvano-btn-sm" data-sch-video-select="1"></button>').text(t('select')).appendTo($act);
                $tile.append($act);
                $grid.append($tile);
            });
        }, 'json').fail(function () {
            showFailure($grid, { message: t('networkError') });
        });
    }

    $(document).on('click', '[data-sch-video-select]', function () {
        var v = $(this).closest('.byvano-sch-asset').data('video');
        if (!v) return;
        var c = state.compose;
        c.media = { url: safeUrl(v.videoUrl), kind: 'VIDEO', name: v.title || '', mimeType: null, thumb: v.thumbnailUrl || '' };
        c.videoId = String(v.id);
        closeModal();
        drawCompose();
    });

    // ── Upload (shared by Compose and Media) ───
    function uploadFile(file, folderId, onProgress, done) {
        if (S.maxUploadBytes && file.size > Number(S.maxUploadBytes)) {
            done(false, null, { message: fmt(t('fileTooLarge'), S.maxUploadLabel || '') });
            return;
        }
        if (/^image\//.test(String(file.type)) && S.imageMaxBytes && file.size > Number(S.imageMaxBytes)) {
            done(false, null, { message: fmt(t('imageTooLarge'), S.imageMaxLabel || '') });
            return;
        }
        var form = new FormData();
        form.append('action', 'byvano_api_upload');
        form.append('nonce', A.nonce);
        if (folderId) form.append('folderId', folderId);
        form.append('file', file);

        $.ajax({
            url: A.ajaxUrl,
            type: 'POST',
            data: form,
            processData: false,
            contentType: false,
            dataType: 'json',
            xhr: function () {
                var xhr = $.ajaxSettings.xhr();
                if (xhr.upload && onProgress) {
                    xhr.upload.addEventListener('progress', function (e) {
                        if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
                    });
                }
                return xhr;
            }
        }).done(function (res) {
            if (res && res.success) {
                var assets = (res.data && res.data.body && res.data.body.assets) || [];
                if (assets.length) { done(true, assets[0], res.data); return; }
                done(false, null, { message: t('uploadFailed') });
                return;
            }
            done(false, null, (res && res.data) || { message: t('uploadFailed') });
        }).fail(function (xhr) {
            done(false, null, { message: sessionGone(xhr) ? t('sessionExpired') : t('uploadFailed') });
        });
    }

    $(document).on('change', '[data-sch-upload]', function () {
        var input = this;
        var mode = String($(input).attr('data-sch-upload'));
        var files = Array.prototype.slice.call(input.files || []);
        if (!files.length) return;

        if (mode === 'compose') {
            captureCompose();
            var owner = state.compose;
            if (!owner || owner.uploading) return;
            owner.uploading = true;
            $('#byvano-sch-submit').prop('disabled', true);
            $('#byvano-sch-upload-status').text(t('uploading'));
            uploadFile(files[0], '', function (p) {
                if (state.compose === owner) $('#byvano-sch-upload-status').text(t('uploading') + ' ' + p + '%');
            }, function (ok, asset, info) {
                input.value = '';
                owner.uploading = false;
                if (state.compose === owner) $('#byvano-sch-submit').prop('disabled', false);
                if (!ok) {
                    $('#byvano-sch-upload-status').text('');
                    if (isScopeError(info)) { $('#byvano-sch-notice').html(reconnectHtml()); return; }
                    failToast(info);
                    return;
                }
                notify(t('uploadComplete'), 'success');
                attachAsset(asset, owner);
            });
            return;
        }

        // Media library: upload the chosen files one after another.
        var $s = $('#byvano-sch-media-status');
        var index = 0;
        var failed = false;
        var folder = state.mediaFolder && state.mediaFolder !== 'root' ? state.mediaFolder : '';
        var next = function () {
            if (index >= files.length) {
                input.value = '';
                $s.text('');
                if (!failed) notify(t('uploadComplete'), 'success');
                state.mediaPage = 1;
                renderMedia();
                return;
            }
            var file = files[index];
            var label = t('uploading') + ' ' + (index + 1) + '/' + files.length;
            $s.text(label);
            uploadFile(file, folder, function (p) { $s.text(label + ' · ' + p + '%'); }, function (ok, asset, info) {
                if (!ok) {
                    failed = true;
                    if (isScopeError(info)) {
                        input.value = '';
                        $s.text('');
                        showFailure($view(), info);
                        return;
                    }
                    notify(file.name + ': ' + errText(info), 'error');
                }
                index++;
                next();
            });
        };
        next();
    });

    // ── Submit ─────────────────────────────────
    $(document).on('click', '#byvano-sch-submit', function () {
        captureCompose();
        var c = state.compose;
        var $err = $('#byvano-sch-compose-error').text('');
        var $btn = $(this);
        if (!c || c.submitting) return;
        if (c.uploading) { $err.text(t('uploadRunning')); return; }

        if (!c.targetIds.length) { $err.text(t('selectAccount')); return; }
        if (!c.text.trim() && !c.media) { $err.text(t('needContent')); return; }

        var clash = typeProblem(c);
        if (clash) {
            $err.text(c.media ? fmt(t('typeUnsupported'), platformLabel(clash), typeLabel(c.contentType)) : fmt(t('mediaNeeded'), platformLabel(clash)));
            return;
        }

        var body = {
            text: c.text,
            contentType: c.contentType,
            mode: c.when,
            externalRef: c.ref,
            targets: []
        };
        var tags = c.hashtags.split(/[\s,]+/).map(function (h) { return h.replace(/^#+/, ''); }).filter(Boolean).slice(0, 30);
        if (tags.length) body.hashtags = tags;
        if ($.trim(c.ctaLabel) || $.trim(c.ctaUrl)) {
            if ($.trim(c.ctaUrl) && !/^https:\/\/\S+$/i.test($.trim(c.ctaUrl))) { $err.text(t('ctaInvalid')); return; }
            if ($.trim(c.ctaLabel)) body.ctaLabel = $.trim(c.ctaLabel);
            if ($.trim(c.ctaUrl)) body.ctaUrl = $.trim(c.ctaUrl);
        }
        if ($.trim(c.altText) && mediaKind(c) === 'image') body.altText = $.trim(c.altText);
        if ($.trim(c.firstComment) && $('#byvano-sch-first').length) body.firstComment = $.trim(c.firstComment);
        var ttError = '';

        var needsYt = false;
        c.targetIds.forEach(function (id) {
            var target = targetById(id);
            var entry = { targetId: id };
            if (target && target.platform === 'YOUTUBE') {
                needsYt = true;
                entry.extras = { privacyStatus: c.yt.privacyStatus, madeForKids: c.yt.madeForKids === 'yes' };
                if (c.yt.title.trim()) entry.extras.title = c.yt.title.trim();
            }
            if (target && target.platform === 'TIKTOK') {
                if (!c.ttCreators[id] || !c.ttCreators[id].canPost) ttError = (c.ttCreators[id] && c.ttCreators[id].message) || t('loading');
                else if (!c.tt.privacyLevel) ttError = t('ttPrivacyNeeded');
                else if (c.tt.commercial && !c.tt.brandOrganic && !c.tt.brandedContent) ttError = t('ttBrandNeeded');
                else if (c.tt.commercial && c.tt.brandedContent && c.tt.privacyLevel === 'SELF_ONLY') ttError = t('ttBrandedPrivate');
                else if (!c.tt.consent) ttError = t('ttConsentNeeded');
                entry.extras = {
                    privacyLevel: c.tt.privacyLevel,
                    allowComment: !!c.tt.allowComment,
                    allowDuet: !!c.tt.allowDuet,
                    allowStitch: !!c.tt.allowStitch,
                    commercial: !!c.tt.commercial,
                    brandOrganic: !!(c.tt.commercial && c.tt.brandOrganic),
                    brandedContent: !!(c.tt.commercial && c.tt.brandedContent),
                    consentedAt: new Date().toISOString()
                };
            }
            var over = target && $('[data-sch-override]').length ? $.trim(c.overrides[target.platform] || '') : '';
            if (over) entry.textOverride = over;
            body.targets.push(entry);
        });
        if (ttError) { $err.text(ttError); return; }
        if (needsYt && c.yt.madeForKids !== 'yes' && c.yt.madeForKids !== 'no') { $err.text(t('ytKidsNeeded')); return; }

        if (c.videoId) body.videoId = c.videoId;
        else if (c.media && c.media.url) body.mediaUrls = [c.media.url];

        if (c.when === 'schedule') {
            var when = isoFromInputs(c.date, c.time);
            if (!when) { $err.text(t('pickDateTime')); return; }
            if (when.getTime() < Date.now() - 30000) { $err.text(t('timeInPast')); return; }
            body.scheduledAt = when.toISOString();
        }

        c.submitting = true;
        $btn.prop('disabled', true).text(t('saving'));

        api('POST', 'posts', { body: body }, function (ok, res, info) {
            c.submitting = false;
            $btn.prop('disabled', false).text(submitLabel(c.when));
            if (state.compose !== c) return;
            if (!ok) {
                // A definite refusal created nothing, so the next try is a new post.
                // A timeout keeps the reference: repeating it cannot duplicate.
                if (info.status >= 400 && info.status < 500) c.ref = newRef();
                if (isScopeError(info)) { showFailure($view(), info); return; }
                $('#byvano-sch-compose-error').text(info.code === 'network' || info.code === 'unreadable' ? t('maybeSaved') : errText(info));
                return;
            }
            var moved = res.dailyLimit && res.dailyLimit.message;
            var failedNow = ((res.post && res.post.targets) || []).some(function (x) { return x && x.status === 'FAILED'; });
            if (moved) notify(String(res.dailyLimit.message), 'info');
            else if (failedNow) notify(t('someFailed'), 'error');
            else notify(c.when === 'now' ? t('postPublishing') : t('postCreated'), 'success');
            state.overviewAt = 0;
            state.compose = null;
            state.postsStatus = '';
            state.postsPage = 1;
            showView('posts');
        });
    });

    // ── AI helper ──────────────────────────────
    $(document).on('click', '#byvano-sch-ai-go', function () {
        captureCompose();
        var c = state.compose;
        var $btn = $(this);
        var $out = $('#byvano-sch-ai-result').empty();
        c.ai.result = null;
        var brief = String($('#byvano-sch-ai-brief').val() || '').trim();
        var media = [];
        if (c.media && safeUrl(c.media.url)) {
            media.push({ url: safeUrl(c.media.url), mimeType: c.media.mimeType || null, kind: c.media.kind === 'VIDEO' ? 'video' : 'image' });
        }
        if (!brief && !media.length) { $out.append($('<p class="byvano-error-text"></p>').text(t('aiNeedBrief'))); return; }

        var body = { brief: brief, contentType: c.contentType, media: media, targetPlatforms: selectedPlatforms() };
        var tone = String($('#byvano-sch-ai-tone').val() || '').trim();
        if (tone) body.tone = tone;

        $btn.prop('disabled', true).text(t('aiGenerating'));
        api('POST', 'ai/generate', { body: body }, function (ok, res, info) {
            $('#byvano-sch-ai-go').prop('disabled', false).text(t('aiGenerate'));
            if (state.compose !== c) return;
            if (!ok) { showFailure($('#byvano-sch-ai-result'), info); return; }
            var content = res.content || {};
            var caption = String(content.caption || '');
            var tags = $.isArray(content.hashtags) ? content.hashtags : [];
            var full = caption;
            if (tags.length) full += '\n\n' + tags.map(function (h) { return '#' + String(h).replace(/^#+/, ''); }).join(' ');
            c.ai.result = { text: full, notice: res.notice ? String(res.notice) : '' };
            drawAiResult(c);
        });
    });

    function drawAiResult(c) {
        var $out = $('#byvano-sch-ai-result').empty();
        if (!$out.length || !c.ai.result) return;
        if (c.ai.result.notice) $('<p class="byvano-desc"></p>').text(c.ai.result.notice).appendTo($out);
        $('<div class="byvano-sch-ai-text"></div>').text(c.ai.result.text).appendTo($out);
        $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm"></button>').text(t('aiUse')).on('click', function () {
            var put = function () {
                $('#byvano-sch-text').val(c.ai.result.text);
                c.text = c.ai.result.text;
                updateCounters();
            };
            var now = $.trim(String($('#byvano-sch-text').val() || ''));
            if (now && now !== $.trim(c.ai.result.text)) ask(t('replaceCaption'), put, { yes: t('aiUse') });
            else put();
        }).appendTo($out);
    }

    // ── MEDIA ──────────────────────────────────
    function renderMedia() {
        var $host = $view();
        var $wrap = $('<div></div>');
        var $bar = $('<div class="byvano-sch-row byvano-sch-mediabar"></div>');

        var $folder = $('<select class="byvano-select" id="byvano-sch-folder"></select>');
        $('<option value=""></option>').text(t('allFolders')).appendTo($folder);
        $('<option value="root"></option>').text(t('unfiled')).appendTo($folder);
        $bar.append($folder);

        var $kind = $('<select class="byvano-select" id="byvano-sch-kind"></select>');
        [['', 'all'], ['IMAGE', 'images'], ['VIDEO', 'videos']].forEach(function (o) {
            $('<option></option>').val(o[0]).text(t(o[1])).prop('selected', state.mediaKind === o[0]).appendTo($kind);
        });
        $bar.append($kind);
        $('<input type="search" class="byvano-input byvano-sch-media-search" id="byvano-sch-media-search" />')
            .attr({ placeholder: t('searchMedia'), 'aria-label': t('searchMedia') }).val(state.mediaSearch).appendTo($bar);

        var $up = $('<label class="byvano-btn byvano-btn-primary byvano-file-label"></label>').text(t('upload'));
        $('<input type="file" multiple data-sch-upload="library" />').attr('accept', S.accept || '').appendTo($up);
        $bar.append($up);
        $('<button type="button" class="byvano-btn byvano-btn-outline" id="byvano-sch-new-folder"></button>').text(t('newFolder')).appendTo($bar);
        $('<span class="byvano-desc" id="byvano-sch-media-status"></span>').appendTo($bar);

        var $grid = $('<div class="byvano-sch-assets" id="byvano-sch-media-grid"></div>');
        var $more = $('<div class="byvano-sch-pager" id="byvano-sch-media-more"></div>');
        $wrap.append($bar).append($grid).append($more);
        $host.empty().append($wrap);
        loading($grid);

        api('GET', 'media/folders', {}, function (ok, body) {
            if (!ok || state.view !== 'media') return;
            state.folders = $.isArray(body.folders) ? body.folders : [];
            state.folders.forEach(function (f) {
                $('<option></option>').val(f.id).text(f.name + ' (' + (f.assetCount || 0) + ')').appendTo($folder);
            });
            $folder.val(state.mediaFolder);
            if ($folder.val() !== state.mediaFolder) { state.mediaFolder = ''; $folder.val(''); }
        });

        state.mediaPage = 1;
        state.mediaAssets = [];
        loadMediaPage();
    }

    function loadMediaPage() {
        var $grid = $('#byvano-sch-media-grid');
        var $more = $('#byvano-sch-media-more').empty();
        var query = { page: state.mediaPage, limit: 40 };
        if (state.mediaFolder) query.folderId = state.mediaFolder;
        if (state.mediaKind) query.kind = state.mediaKind;
        if (state.mediaSearch) query.search = state.mediaSearch;
        var seq = ++state.seq;

        api('GET', 'media', { query: query }, function (ok, body, info) {
            if (state.view !== 'media' || seq !== state.seq) return;
            if (!ok) { showFailure(isScopeError(info) ? $view() : $grid, info, renderMedia); return; }
            var assets = $.isArray(body.assets) ? body.assets : [];
            if (state.mediaPage === 1) $grid.empty();

            if (!assets.length && state.mediaPage === 1) {
                var $empty = $('<div class="byvano-empty-state"></div>').append(emptyIcon('image'));
                $('<p></p>').text(t('noMediaBody')).appendTo($empty);
                $grid.append($empty);
                return;
            }
            assets.forEach(function (asset) { $grid.append(assetTile(asset, false)); });

            var pg = body.pagination || {};
            if ((pg.page || 1) < (pg.pages || 1)) {
                $('<button type="button" class="byvano-btn byvano-btn-outline" id="byvano-sch-media-load"></button>').text(t('loadMore')).appendTo($more);
            }
        });
    }

    $(document).on('change', '#byvano-sch-folder', function () {
        state.mediaFolder = String($(this).val() || '');
        state.mediaPage = 1;
        loading($('#byvano-sch-media-grid'));
        loadMediaPage();
    });

    $(document).on('change', '#byvano-sch-kind', function () {
        state.mediaKind = String($(this).val() || '');
        state.mediaPage = 1;
        loading($('#byvano-sch-media-grid'));
        loadMediaPage();
    });

    var mediaTimer = null;
    $(document).on('input', '#byvano-sch-media-search', function () {
        state.mediaSearch = $.trim(String($(this).val() || ''));
        clearTimeout(mediaTimer);
        mediaTimer = setTimeout(function () {
            state.mediaPage = 1;
            loading($('#byvano-sch-media-grid'));
            loadMediaPage();
        }, 350);
    });

    $(document).on('click', '#byvano-sch-media-load', function () {
        state.mediaPage++;
        $(this).prop('disabled', true);
        loadMediaPage();
    });

    $(document).on('click', '[data-sch-asset-delete]', function () {
        var $tile = $(this).closest('.byvano-sch-asset');
        var asset = $tile.data('asset');
        if (!asset) return;
        var $btn = $(this);
        ask(t('confirmDeleteMedia'), function () {
            $btn.prop('disabled', true);
            api('DELETE', 'media/' + asset.id, {}, function (ok, body, info) {
                if (!ok) { $btn.prop('disabled', false); failToast(info); return; }
                notify(t('mediaDeleted'), 'success');
                $tile.remove();
            });
        }, { danger: true, yes: t('delete') });
    });

    $(document).on('click', '#byvano-sch-new-folder', function () {
        var $body = $('<div></div>');
        var $g = $('<div class="byvano-field-group"></div>');
        $('<label for="byvano-sch-folder-name"></label>').text(t('folderName')).appendTo($g);
        var $input = $('<input type="text" class="byvano-input" id="byvano-sch-folder-name" maxlength="120" />').appendTo($g);
        var $err = $('<p class="byvano-error-text"></p>').appendTo($g);
        $body.append($g);
        var $actions = $('<div class="byvano-form-actions"></div>');
        var $ok = $('<button type="button" class="byvano-btn byvano-btn-primary"></button>').text(t('createFolder')).appendTo($actions);
        $('<button type="button" class="byvano-btn byvano-btn-outline" data-sch-close="1"></button>').text(t('cancel')).appendTo($actions);
        $body.append($actions);
        openModal(t('newFolder'), $body, false);
        $input.trigger('focus');

        $ok.on('click', function () {
            var name = String($input.val() || '').trim();
            if (!name) { $input.trigger('focus'); return; }
            $ok.prop('disabled', true);
            api('POST', 'media/folders', { body: { name: name } }, function (ok, body, info) {
                $ok.prop('disabled', false);
                if (!ok) { $err.text(errText(info)); return; }
                if (body.folder && body.folder.id) state.mediaFolder = String(body.folder.id);
                closeModal();
                renderMedia();
            });
        });
    });

    // ── BULK IMPORT ────────────────────────────
    function renderImport() {
        var $host = $view();
        var $card = $('<div class="byvano-card"></div>');
        $('<p></p>').text(t('impHow')).appendTo($card);
        $('<p class="byvano-desc"></p>').text(t('impPlatforms')).appendTo($card);
        var $row = $('<div class="byvano-sch-row"></div>');
        $('<a class="byvano-btn byvano-btn-outline"></a>').attr('href', String(S.templateUrl || '')).append(lineIcon('download', 15)).append(document.createTextNode(t('impTemplate'))).appendTo($row);
        var $pick = $('<label class="byvano-btn byvano-btn-primary byvano-file-label"></label>').text(t('impChoose'));
        $('<input type="file" id="byvano-sch-import-file" accept=".csv,.zip" />').appendTo($pick);
        $row.append($pick);
        $card.append($row);
        $('<p class="byvano-desc" id="byvano-sch-import-status" role="status"></p>').appendTo($card);
        var $out = $('<div id="byvano-sch-import-out"></div>');
        var $hist = $('<div class="byvano-card"></div>').hide();
        $host.empty().append($card).append($out).append($hist);
        if (state.importing) drawImport(state.importing);

        loadTimezone(function () {
            api('GET', 'media/import', { query: { history: '1', limit: 5 } }, function (ok, body, info) {
                if (state.view !== 'import') return;
                if (!ok) { if (isScopeError(info)) showFailure($out, info); return; }
                var batches = $.isArray(body.batches) ? body.batches : [];
                if (!batches.length) return;
                $('<h2 class="byvano-card-title"></h2>').text(t('impHistory')).appendTo($hist);
                var $list = $('<div class="byvano-rows"></div>').appendTo($hist);
                batches.forEach(function (b) {
                    var $r = $('<div class="byvano-row"></div>');
                    var $m = $('<span class="byvano-row-main"></span>');
                    $('<b></b>').text(String(b.filename || b.kind || '')).appendTo($m);
                    $('<small></small>').text(fmtDateTime(b.createdAt) + ' · ' + fmt(t('impSummary'), num(b.validRows), num(b.errorRows))).appendTo($m);
                    $list.append($r.append($m));
                });
                $hist.show();
            });
        });
    }

    $(document).on('change', '#byvano-sch-import-file', function () {
        var input = this;
        var file = input.files && input.files[0];
        if (!file) return;
        var $status = $('#byvano-sch-import-status').text(t('impChecking'));
        $('#byvano-sch-import-out').empty();
        state.importing = null;
        $(input).prop('disabled', true);

        var form = new FormData();
        form.append('action', 'byvano_api_import');
        form.append('nonce', A.nonce);
        form.append('file', file);
        $.ajax({ url: A.ajaxUrl, type: 'POST', data: form, processData: false, contentType: false, dataType: 'json' }).always(function (a, how, b) {
            $(input).prop('disabled', false);
            input.value = '';
            $status.text('');
            if (how !== 'success') {
                $status.text(sessionGone(a) ? t('sessionExpired') : t('uploadFailed'));
                return;
            }
            if (!a || !a.success) {
                var info = (a && a.data) || { message: t('uploadFailed') };
                showFailure($('#byvano-sch-import-out'), info);
                return;
            }
            state.importing = (a.data && a.data.body) || {};
            if (state.view === 'import') drawImport(state.importing);
        });
    });

    function drawImport(d) {
        var $out = $('#byvano-sch-import-out').empty();
        if (!$out.length) return;
        var $card = $('<div class="byvano-card"></div>').appendTo($out);

        if (d.kind === 'zip' && !d.batchId) {
            $('<p></p>').text(fmt(t('impZipOnly'), num((d.assets || []).length))).appendTo($card);
            return;
        }
        var rows = $.isArray(d.rows) ? d.rows : [];
        var ok = Number(d.validRows) || 0;
        $('<h2 class="byvano-card-title"></h2>').text(fmt(t('impSummary'), num(ok), num(d.errorRows || 0))).appendTo($card);
        (d.fileErrors || []).forEach(function (e) { $('<div class="byvano-inline-warning"></div>').text(String(e)).appendTo($card); });
        if (d.timeZone) $('<p class="byvano-desc"></p>').text(fmt(t('timesIn'), String(d.timeZone))).appendTo($card);

        var $wrap = $('<div class="byvano-sch-table-wrap"></div>');
        var $table = $('<table class="byvano-sch-table"></table>');
        var $hr = $('<tr></tr>');
        ['impRow', 'impStatus', 'account', 'when', 'caption'].forEach(function (k) { $('<th scope="col"></th>').text(t(k)).appendTo($hr); });
        $table.append($('<thead></thead>').append($hr));
        var $tb = $('<tbody></tbody>');
        rows.slice(0, 500).forEach(function (r) {
            var data = r.data || {};
            var $tr = $('<tr></tr>');
            $('<td></td>').text(String(r.line || '')).appendTo($tr);
            var $st = $('<td></td>');
            $('<span class="byvano-pill"></span>').addClass(r.valid ? 'byvano-pill-ok' : 'byvano-pill-bad').text(r.valid ? t('impReady') : t('impFix')).appendTo($st);
            (r.errors || []).forEach(function (e) { $('<div class="byvano-error-text"></div>').text(String(e)).appendTo($st); });
            (r.warnings || []).forEach(function (w) { $('<div class="byvano-desc"></div>').text(String(w)).appendTo($st); });
            $tr.append($st);
            $('<td></td>').text([platformLabel(data.platform), data.accountName].filter(Boolean).join(' · ')).appendTo($tr);
            $('<td></td>').text(data.scheduledAt ? fmtDateTime(data.scheduledAt) : t('statusDraft')).appendTo($tr);
            $('<td class="byvano-sch-td-title"></td>').text(String(data.text || t('noCaption')).slice(0, 90)).appendTo($tr);
            $tb.append($tr);
        });
        $card.append($wrap.append($table.append($tb)));

        if (!ok || !d.batchId || d.applied) return;
        var $act = $('<div class="byvano-form-actions"></div>');
        var $go = $('<button type="button" class="byvano-btn byvano-btn-primary"></button>').text(fmt(t('impApply'), num(ok))).appendTo($act);
        $card.append($act);
        $go.on('click', function () {
            $go.prop('disabled', true).text(t('impApplying'));
            d.applied = true; // One apply per preview; the server also refuses a second.
            api('PUT', 'media/import', { query: { batch: String(d.batchId) }, body: {} }, function (good, res, info) {
                state.overviewAt = 0;
                if (!good) {
                    if (info.status >= 400 && info.status < 500 && info.status !== 409) { d.applied = false; $go.prop('disabled', false).text(fmt(t('impApply'), num(ok))); }
                    showFailure($('<div></div>').prependTo($act.empty()), info.code === 'network' || info.code === 'unreadable' ? { message: t('impUncertain') } : info);
                    return;
                }
                state.importing = null;
                var $done = $('<div class="byvano-card"></div>');
                $('<h2 class="byvano-card-title"></h2>').text(fmt(t('impDone'), num(res.created || 0), num(res.failed || 0))).appendTo($done);
                if (res.dailyLimit && res.dailyLimit.moved) $('<p></p>').text(fmt(t('impMoved'), num(res.dailyLimit.moved))).appendTo($done);
                (res.results || []).filter(function (x) { return x && !x.ok; }).slice(0, 50).forEach(function (x) {
                    $('<div class="byvano-error-text"></div>').text(t('impRow') + ' ' + x.line + ': ' + (x.error || '')).appendTo($done);
                });
                $('<button type="button" class="byvano-btn byvano-btn-primary" data-sch-view="posts"></button>').text(t('viewPosts')).appendTo($done);
                if ($('#byvano-sch-import-out').length) $('#byvano-sch-import-out').empty().append($done);
                else notify(fmt(t('impDone'), num(res.created || 0), num(res.failed || 0)), 'success');
            });
        });
    }

    // ── ANALYTICS ──────────────────────────────
    function statCard(label, value, sub) {
        var $card = $('<div class="byvano-stat-card"></div>');
        var $h = $('<div class="byvano-stat-header"></div>');
        $('<span class="byvano-stat-label"></span>').text(label).appendTo($h);
        $card.append($h);
        $('<div class="byvano-stat-value"></div>').text(value).appendTo($card);
        if (sub) $('<div class="byvano-desc"></div>').text(sub).appendTo($card);
        return $card;
    }

    function deltaText(tile) {
        if (!tile) return '';
        if (typeof tile.change === 'number') return (tile.change > 0 ? '+' : '') + tile.change.toLocaleString() + ' ' + t('vsPrevious');
        if (typeof tile.deltaPct === 'number' && isFinite(tile.deltaPct)) {
            return (tile.deltaPct > 0 ? '+' : '') + (Math.round(tile.deltaPct * 10) / 10) + '% ' + t('vsPrevious');
        }
        return '';
    }

    function renderAnalytics() {
        var $host = $view();
        var $wrap = $('<div></div>');
        var $bar = $('<div class="byvano-filter-bar byvano-seg byvano-sch-subbar"></div>');
        [[7, 'last7'], [30, 'last30'], [90, 'last90']].forEach(function (o) {
            $('<button type="button" class="byvano-filter-btn"></button>').toggleClass('active', state.analyticsDays === o[0])
                .attr('data-sch-days', o[0]).text(t(o[1])).appendTo($bar);
        });
        var $delivery = $('<div class="byvano-card"></div>');
        var $account = $('<div class="byvano-card"></div>');
        var $posts = $('<div class="byvano-card"></div>');
        $wrap.append($bar).append($delivery).append($account).append($posts);
        $host.empty().append($wrap);

        var to = new Date();
        var from = new Date(to.getTime() - state.analyticsDays * 86400000);
        var range = { from: from.toISOString(), to: to.toISOString() };

        // Delivery counters: pure database work, so they arrive first.
        $('<h2 class="byvano-card-title"></h2>').text(t('delivery')).appendTo($delivery);
        var $dBody = $('<div></div>').appendTo($delivery);
        loading($dBody);
        api('GET', 'analytics', { query: range }, function (ok, body, info) {
            if (state.view !== 'analytics') return;
            if (!ok) {
                if (isScopeError(info)) { showFailure($host, info); return; }
                showFailure($dBody, info);
                return;
            }
            var tot = body.totals || {};
            var $grid = $('<div class="byvano-stats-grid byvano-stats-4"></div>');
            $grid.append(statCard(t('totalPosts'), num(tot.posts)));
            $grid.append(statCard(t('published'), num(tot.published)));
            $grid.append(statCard(t('failed'), num(tot.failed)));
            $grid.append(statCard(t('successRate'), tot.successRate === null || typeof tot.successRate === 'undefined' ? t('dash') : tot.successRate + '%'));
            $dBody.empty().append($grid);
        });

        // Account-level numbers from the social networks.
        $('<h2 class="byvano-card-title"></h2>').text(t('accountPerformance')).appendTo($account);
        var $aBody = $('<div></div>').appendTo($account);
        loading($aBody);
        var oq = { from: range.from, to: range.to };
        if (state.analyticsAccount) oq.accountId = state.analyticsAccount;
        api('GET', 'analytics/overview', { query: oq }, function (ok, body, info) {
            if (state.view !== 'analytics') return;
            if (!ok) { if (!isScopeError(info)) showFailure($aBody, info); else $aBody.empty(); return; }
            $aBody.empty();
            var accounts = ($.isArray(body.accounts) ? body.accounts : []).filter(function (a) { return a && !a.pendingSelection; });
            if (accounts.length) {
                var $sel = $('<select class="byvano-select byvano-sch-account-select" id="byvano-sch-analytics-account"></select>');
                accounts.forEach(function (a) {
                    $('<option></option>').val(a.id).text(platformLabel(a.platform) + ' · ' + (a.name || ''))
                        .prop('selected', body.selected && body.selected.id === a.id).appendTo($sel);
                });
                $aBody.append($sel);
            }
            if (!body.tiles) {
                if (body.note) $('<p class="byvano-desc"></p>').text(String(body.note)).appendTo($aBody);
                return;
            }
            if (typeof body.error === 'string' && body.error) $('<div class="byvano-inline-warning"></div>').text(body.error).appendTo($aBody);
            var tiles = body.tiles;
            var $grid = $('<div class="byvano-stats-grid byvano-stats-4"></div>');
            $grid.append(statCard(t('followers'), num(tiles.followers && tiles.followers.value), deltaText(tiles.followers)));
            $grid.append(statCard(t('reach'), num(tiles.reach && tiles.reach.value), deltaText(tiles.reach)));
            $grid.append(statCard(t('engagements'), num(tiles.engagements && tiles.engagements.value), deltaText(tiles.engagements)));
            $grid.append(statCard(t('videoViews'), num(tiles.videoViews && tiles.videoViews.value), deltaText(tiles.videoViews)));
            $aBody.append($grid);
            if (body.note) $('<p class="byvano-desc"></p>').text(String(body.note)).appendTo($aBody);
        });

        // Hashtags (hidden when the key or account has none).
        var $tags = $('<div class="byvano-card"></div>').hide().appendTo($wrap);
        api('GET', 'analytics/hashtags', { query: { from: range.from, to: range.to, limit: 20 } }, function (ok, body) {
            if (state.view !== 'analytics' || !ok) return;
            var list = $.isArray(body.hashtags) ? body.hashtags : [];
            if (!list.length) return;
            $('<h2 class="byvano-card-title"></h2>').text(t('topHashtags')).appendTo($tags);
            var $tw = $('<div class="byvano-sch-table-wrap"></div>');
            var $tt = $('<table class="byvano-sch-table"></table>');
            var $th = $('<tr></tr>');
            ['hashtag', 'totalPosts', 'reach', 'avgReach', 'engagementRate'].forEach(function (k) { $('<th scope="col"></th>').text(t(k)).appendTo($th); });
            $tt.append($('<thead></thead>').append($th));
            var $tbody = $('<tbody></tbody>');
            list.forEach(function (h) {
                var $tr = $('<tr></tr>');
                $('<td></td>').text('#' + String(h.tag || h.hashtag || '').replace(/^#+/, '')).appendTo($tr);
                $('<td></td>').text(num(h.posts)).appendTo($tr);
                $('<td></td>').text(num(h.reach)).appendTo($tr);
                $('<td></td>').text(num(h.avgReach)).appendTo($tr);
                $('<td></td>').text(pct(h.engagementRate)).appendTo($tr);
                $tbody.append($tr);
            });
            $tags.append($tw.append($tt.append($tbody))).show();
        });

        // Per-post table.
        $('<h2 class="byvano-card-title"></h2>').text(t('postPerformance')).appendTo($posts);
        var $pBody = $('<div></div>').appendTo($posts);
        loading($pBody);
        loadTimezone(function () {
            api('GET', 'analytics/posts', { query: { from: range.from, to: range.to, limit: 50 } }, function (ok, body, info) {
                if (state.view !== 'analytics') return;
                if (!ok) { if (!isScopeError(info)) showFailure($pBody, info); else $pBody.empty(); return; }
                var rows = $.isArray(body.posts) ? body.posts : [];
                $pBody.empty();
                if (!rows.length) {
                    $('<p class="byvano-desc"></p>').text(t('noPublishedPosts')).appendTo($pBody);
                    return;
                }
                var $scroll = $('<div class="byvano-sch-table-wrap"></div>');
                var $table = $('<table class="byvano-sch-table"></table>');
                var $hr = $('<tr></tr>');
                ['post', 'account', 'publishedOn', 'reach', 'views', 'likes', 'comments', 'shares', 'engagementRate'].forEach(function (k) {
                    $('<th scope="col"></th>').text(t(k)).appendTo($hr);
                });
                $table.append($('<thead></thead>').append($hr));
                var $tb = $('<tbody></tbody>');
                rows.forEach(function (r) {
                    var $tr = $('<tr></tr>');
                    var $title = $('<td class="byvano-sch-td-title"></td>');
                    var link = safeUrl(r.permalink);
                    var text = String(r.title || r.text || t('noCaption')).slice(0, 90);
                    if (link) $('<a target="_blank" rel="noopener noreferrer"></a>').attr('href', link).text(text).appendTo($title);
                    else $title.text(text);
                    if (r.error) $('<div class="byvano-error-text"></div>').text(String(r.error)).appendTo($title);
                    $tr.append($title);
                    $('<td></td>').append(platformBadge(r.platform)).append(document.createTextNode(' ' + (r.accountName || ''))).appendTo($tr);
                    $('<td></td>').text(fmtDateTime(r.publishedAt)).appendTo($tr);
                    $('<td></td>').text(num(r.reach)).appendTo($tr);
                    $('<td></td>').text(num(r.views !== null && typeof r.views !== 'undefined' ? r.views : r.videoViews)).appendTo($tr);
                    $('<td></td>').text(num(r.likes)).appendTo($tr);
                    $('<td></td>').text(num(r.comments)).appendTo($tr);
                    $('<td></td>').text(num(r.shares)).appendTo($tr);
                    $('<td></td>').text(pct(r.engagementRate)).appendTo($tr);
                    $tb.append($tr);
                });
                $table.append($tb);
                $scroll.append($table);
                $pBody.append($scroll);
                if (body.note) $('<p class="byvano-desc"></p>').text(String(body.note)).appendTo($pBody);
            });
        });
    }

    $(document).on('click', '[data-sch-days]', function () {
        state.analyticsDays = Number($(this).attr('data-sch-days')) || 30;
        renderAnalytics();
    });

    $(document).on('change', '#byvano-sch-analytics-account', function () {
        state.analyticsAccount = String($(this).val() || '');
        renderAnalytics();
    });

    // ── ACCOUNTS ───────────────────────────────
    // Publishing accounts are connected and managed on the Connect tab
    // (admin.js). Here they are only listed (Compose) and given a default
    // (Settings), so the cached list is dropped whenever that tab changes it.
    $(document).on('byvano:accounts-changed', function () {
        state.accountsLoaded = false;
        state.overviewAt = 0;
    });

    function setDefault(id, value, done) {
        api('PATCH', 'accounts/' + id, { body: { isDefaultTarget: !!value } }, function (ok, body, info) {
            if (!ok) { failToast(info); done(false); return; }
            notify(t('defaultUpdated'), 'success');
            done(true);
        });
    }

    // ── SETTINGS ───────────────────────────────
    function timezoneCard($host, afterSave) {
        var $card = $('<div class="byvano-card"></div>');
        $('<h2 class="byvano-card-title"></h2>').text(t('workspace')).appendTo($card);
        var $body = $('<div></div>').appendTo($card);
        loading($body);
        $host.empty().append($card);

        api('GET', 'settings', {}, function (ok, body, info) {
            if (!ok) { showFailure($body, info, function () { timezoneCard($host, afterSave); }); return; }
            var sch = body.scheduling || {};
            var current = String(sch.timezone || '');
            if (current && validTz(current)) { state.tz = current; state.tzLoaded = true; }

            var uid = 'byvano-sch-tz-' + Math.floor(Math.random() * 1e6);
            var $g = $('<div class="byvano-field-group"></div>');
            $('<label></label>').attr('for', uid).text(t('timezone')).appendTo($g);
            var $sel = $('<select class="byvano-select"></select>').attr('id', uid);
            var zones = $.isArray(S.timezones) ? S.timezones.slice() : [];
            if (current && zones.indexOf(current) === -1) zones.unshift(current);
            zones.forEach(function (z) {
                $('<option></option>').val(z).text(String(z).replace(/_/g, ' ')).prop('selected', z === current).appendTo($sel);
            });
            $g.append($sel);
            $('<p class="byvano-desc"></p>').text(t('timezoneHelp')).appendTo($g);
            var $local = $('<p class="byvano-desc"></p>').appendTo($g);
            if (sch.localTime) $local.text(fmt(t('localTimeNow'), String(sch.localTime).replace('T', ' ')));

            var $actions = $('<div class="byvano-form-actions"></div>');
            var $save = $('<button type="button" class="byvano-btn byvano-btn-primary"></button>').text(t('save')).appendTo($actions);
            var $status = $('<span class="byvano-desc"></span>').appendTo($actions);
            $body.empty().append($g).append($actions);

            $save.on('click', function () {
                var zone = String($sel.val() || '');
                if (!zone) return;
                $save.prop('disabled', true).text(t('saving'));
                $status.text('');
                api('PATCH', 'settings', { body: { schedulingTimezone: zone } }, function (ok2, res, info2) {
                    $save.prop('disabled', false).text(t('save'));
                    if (!ok2) {
                        if (isScopeError(info2)) { showFailure($body, info2); return; }
                        $status.text(errText(info2));
                        return;
                    }
                    var s2 = res.scheduling || {};
                    if (s2.timezone && validTz(s2.timezone)) { state.tz = s2.timezone; state.tzLoaded = true; }
                    if (s2.localTime) $local.text(fmt(t('localTimeNow'), String(s2.localTime).replace('T', ' ')));
                    $status.text(t('timezoneSaved'));
                    notify(t('timezoneSaved'), 'success');
                    if (afterSave) afterSave();
                });
            });
        });
    }

    function renderSettings() {
        var $host = $view();
        var $tz = $('<div></div>');
        var $defaults = $('<div class="byvano-card"></div>');
        $host.empty().append($tz).append($defaults);
        timezoneCard($tz);

        $('<h2 class="byvano-card-title"></h2>').text(t('defaultAccounts')).appendTo($defaults);
        $('<p class="byvano-desc"></p>').text(t('defaultAccountsHelp')).appendTo($defaults);
        var $body = $('<div></div>').appendTo($defaults);
        loading($body);

        loadAccounts(function (ok, info) {
            if (state.view !== 'settings') return;
            if (!ok) { if (isScopeError(info)) $defaults.remove(); else showFailure($body, info); return; }
            $body.empty();
            var any = false;
            state.platforms.forEach(function (p) {
                var targets = (p.targets || []).filter(function (x) { return x && x.canPublish && !x.pendingSelection; });
                if (!targets.length) return;
                any = true;
                var current = '';
                targets.forEach(function (x) { if (x.isDefaultTarget) current = x.id; });
                var uid = 'byvano-sch-def-' + String(p.key).toLowerCase().replace(/[^a-z]/g, '');
                var $g = $('<div class="byvano-field-group"></div>');
                $('<label></label>').attr('for', uid).text(platformLabel(p.key)).appendTo($g);
                var $sel = $('<select class="byvano-select" data-sch-default-select="1"></select>').attr('id', uid).data('current', current);
                $('<option value=""></option>').text(t('none')).appendTo($sel);
                targets.forEach(function (x) {
                    $('<option></option>').val(x.id).text(x.name || x.username || '').prop('selected', x.id === current).appendTo($sel);
                });
                $g.append($sel);
                $body.append($g);
            });
            if (!any) {
                var $none = $('<p class="byvano-desc"></p>').text(t('noAccounts') + ' ');
                $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-goto="connect"></button>').text(t('connectAccounts')).appendTo($none);
                $body.append($none);
            }
        }, true);
    }

    $(document).on('change', '[data-sch-default-select]', function () {
        var $sel = $(this);
        var previous = String($sel.data('current') || '');
        var chosen = String($sel.val() || '');
        if (chosen === previous) return;
        $sel.prop('disabled', true);
        // Choosing an account makes it the default (the API clears the old
        // one); choosing "None" clears the current default.
        setDefault(chosen || previous, !!chosen, function (ok) {
            $sel.prop('disabled', false);
            if (ok) { $sel.data('current', chosen); state.accountsLoaded = false; }
            else $sel.val(previous);
        });
    });

    // ── Main Settings tab + Overview strip ─────
    function fillSettingsWorkspace() {
        var $host = $('#settings-workspace');
        if ($host.length) timezoneCard($host);
    }

    function fillOverview() {
        var $host = $('#overview-scheduler');
        if (!$host.length) return;
        // Three requests per refresh, so do not repeat them on every tab click.
        if (state.overviewAt && Date.now() - state.overviewAt < 60000) return;
        state.overviewAt = Date.now();
        var retryLater = function () { state.overviewAt = 0; };

        api('GET', 'posts', { query: { status: 'SCHEDULED,QUEUED', limit: 1 } }, function (ok, body) {
            if (!ok) { retryLater(); return; }
            var scheduled = (body.pagination && body.pagination.total) || 0;
            $('#home-sc-scheduled').text(num(scheduled));
            $('#home-sc-pill').text(fmt(t('scheduledCount'), num(scheduled)));
            if (scheduled > 0) $(document).trigger('byvano:scheduler-facts', [{ posts: true }]);
        });

        var to = new Date();
        var from = new Date(to.getTime() - 7 * 86400000);
        api('GET', 'analytics', { query: { from: from.toISOString(), to: to.toISOString() } }, function (ok, body) {
            if (!ok) return;
            $('#home-sc-published').text(num((body.totals && body.totals.published) || 0));
            if (body.totals && body.totals.posts > 0) $(document).trigger('byvano:scheduler-facts', [{ posts: true }]);
        });

        loadAccounts(function (ok, info) {
            var $list = $('#home-attention');
            var $count = $('#home-attention-count').empty();
            if (!ok) {
                showFailure($list, info);
                return;
            }

            var broken = [];
            var labels = [];
            var any = false;
            state.platforms.forEach(function (p) {
                var live = (p.targets || []).filter(function (x) { return x && !x.pendingSelection; });
                if (live.length) {
                    any = true;
                    labels.push(platformLabel(p.key));
                }
                live.forEach(function (x) {
                    if (x.needsReconnect || !x.canPublish) broken.push({ platform: p.key, target: x });
                });
            });

            $('#home-sc-reconnect').text(num(broken.length));
            if (any) $(document).trigger('byvano:scheduler-facts', [{ accounts: true }]);
            if (labels.length) $('#home-sc-sub').text(labels.join(' · '));

            $list.empty();
            if (broken.length) {
                $('<span class="byvano-pill byvano-pill-bad"></span>').text(String(broken.length)).appendTo($count);
                broken.forEach(function (item) {
                    var $row = $('<div class="byvano-row"></div>');
                    $row.append(brandTile(item.platform, 'md'));
                    var $main = $('<span class="byvano-row-main"></span>');
                    $('<b></b>').text(fmt(t('attnReconnect'), platformLabel(item.platform), item.target.name || item.target.username || '')).appendTo($main);
                    $('<small></small>').text(String(item.target.statusMessage || t('attnBody'))).appendTo($main);
                    $row.append($main);
                    $('<button type="button" class="byvano-btn byvano-btn-primary byvano-btn-sm" data-goto="connect"></button>')
                        .text(t('reconnectButton')).appendTo($row);
                    $list.append($row);
                });
            } else if (any) {
                $('<div class="byvano-note byvano-note-ok"></div>')
                    .append(lineIcon('check', 16))
                    .append($('<div></div>').text(t('attnAllGood')))
                    .appendTo($list);
            } else {
                var $none = $('<div class="byvano-row"></div>');
                $('<span class="byvano-row-icon"></span>').append(lineIcon('plug', 16)).appendTo($none);
                $('<span class="byvano-row-main"></span>').append($('<b></b>').text(t('attnNoAccounts'))).appendTo($none);
                $('<button type="button" class="byvano-btn byvano-btn-outline byvano-btn-sm" data-goto="connect"></button>')
                    .text(t('connectAccounts')).appendTo($none);
                $list.append($none);
            }
        }, true);
    }

    function onTab(tab, section) {
        if (tab === 'scheduler') {
            state.loaded = true;
            showView(state.view || 'posts');
        } else if (tab === 'overview') {
            fillOverview();
        } else if (tab === 'settings' && (!section || section === 'general')) {
            fillSettingsWorkspace();
        }
    }

    // Bound at evaluation time: admin.js announces the first tab on DOM ready.
    var lastTab = null;
    $(document).on('byvano:tab', function (e, tab, section) {
        lastTab = String(tab || '');
        onTab(lastTab, section);
    });

    // Fallback in case the announcement was missed (older admin.js cached by
    // the browser): read the active tab from the hash once the page is ready.
    $(function () {
        setTimeout(function () {
            if (lastTab !== null) return;
            if (!$('#panel-scheduler').length) return;
            var tab = String(window.location.hash || '').replace('#', '') || 'overview';
            onTab(tab);
        }, 400);
    });
})(jQuery);
