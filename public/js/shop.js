/* ==========================================================================
   RIFAYI — Shop filters, sorting & pagination (AJAX, with history support)
   ========================================================================== */
(function () {
  'use strict';

  var resultsWrap = document.getElementById('shopResults');
  if (!resultsWrap) return;

  var loading = false;
  var lastUrl = location.pathname + location.search;

  function closeMobileFilters() {
    var sidebar = document.getElementById('shopSidebar');
    var overlay = document.getElementById('filterOverlay');
    if (sidebar) sidebar.classList.remove('is-open');
    if (overlay) overlay.classList.remove('is-open');
    if (window.Rifayi && typeof window.Rifayi.syncLock === 'function') {
      window.Rifayi.syncLock();
    } else {
      document.body.classList.remove('no-scroll');
    }
  }

  function openMobileFilters() {
    var sidebar = document.getElementById('shopSidebar');
    var overlay = document.getElementById('filterOverlay');
    if (!sidebar) return;
    sidebar.classList.add('is-open');
    if (overlay) overlay.classList.add('is-open');
    document.body.classList.add('no-scroll');
    if (window.Rifayi && typeof window.Rifayi.syncLock === 'function') {
      window.Rifayi.syncLock();
    }
  }

  function withAjax(url) {
    // strip any existing ajax flag, then add ours
    var parts = String(url).split('#');
    var base = parts[0];
    base = base.replace(/([?&])ajax=[^&]*&?/i, function (m, p1) {
      return p1 === '?' ? '?' : '&';
    }).replace(/[?&]$/, '');
    return base + (base.indexOf('?') > -1 ? '&' : '?') + 'ajax=1';
  }

  function formToUrl(form) {
    var params = new URLSearchParams();
    var fd = new FormData(form);
    fd.forEach(function (value, key) {
      value = String(value === null || value === undefined ? '' : value).trim();
      if (!value || value === 'all') return;
      if (key === 'sort' && value === 'new') return;
      if (key === 'page') return;
      params.set(key, value);
    });
    var qs = params.toString();
    return '/shop' + (qs ? '?' + qs : '');
  }

  function currentUrlWith(overrides) {
    var params = new URLSearchParams(location.search);
    params.delete('ajax');
    Object.keys(overrides || {}).forEach(function (k) {
      var v = overrides[k];
      if (v === undefined || v === null || v === '' || v === 'all' || (k === 'sort' && v === 'new')) params.delete(k);
      else params.set(k, v);
    });
    var qs = params.toString();
    return '/shop' + (qs ? '?' + qs : '');
  }

  function syncSortHidden() {
    var hidden = document.getElementById('filterSort');
    var select = document.querySelector('[data-sort-select]');
    if (hidden && select) hidden.value = select.value;
  }

  /**
   * Re-align the sidebar filter form with the URL after an AJAX load / history
   * navigation. The results partial re-renders the toolbar (sort select, chips),
   * but the sidebar lives outside it - without this it would keep stale
   * selections (e.g. after clicking a "Clear all" chip or pressing Back).
   */
  function syncFormFromUrl(url) {
    var form = document.getElementById('filterForm');
    if (!form) return;
    var params;
    try {
      params = new URL(url, location.origin).searchParams;
    } catch (e) {
      params = new URLSearchParams();
    }
    function valueOf(key) {
      return params.get(key) || '';
    }

    // Radio groups: category, size, colour
    ['category', 'size', 'color'].forEach(function (name) {
      var desired = valueOf(name);
      var radios = form.querySelectorAll('input[type="radio"][name="' + name + '"]');
      var found = false;
      Array.prototype.forEach.call(radios, function (r) {
        if (r.value === desired) found = true;
      });
      var target = found ? desired : '';
      Array.prototype.forEach.call(radios, function (r) {
        r.checked = r.value === target;
      });
    });

    // Price range
    ['min', 'max'].forEach(function (name) {
      var input = form.querySelector('input[name="' + name + '"]');
      if (input) input.value = valueOf(name);
    });

    // Sort
    var sortVal = valueOf('sort') || 'new';
    var hiddenSort = document.getElementById('filterSort');
    if (hiddenSort) hiddenSort.value = sortVal;
    var select = document.querySelector('[data-sort-select]');
    if (select) {
      var hasOption = Array.prototype.some.call(select.options, function (o) {
        return o.value === sortVal;
      });
      if (hasOption) select.value = sortVal;
    }

    // Search / tag are carried as hidden inputs when present in the URL
    ['q', 'tag'].forEach(function (name) {
      var existing = form.querySelector('input[type="hidden"][name="' + name + '"]');
      var val = valueOf(name);
      if (val) {
        if (!existing) {
          existing = document.createElement('input');
          existing.type = 'hidden';
          existing.name = name;
          form.appendChild(existing);
        }
        existing.value = val;
      } else if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing);
      }
    });
  }

  function scrollToResults() {
    var top = resultsWrap.getBoundingClientRect().top + (window.pageYOffset || 0) - 110;
    top = Math.max(0, top);
    if (window.Rifayi && typeof window.Rifayi.scrollTo === 'function') {
      window.Rifayi.scrollTo(top);
    } else {
      window.scrollTo({ top: top, behavior: 'smooth' });
    }
  }

  function applyHtml(html) {
    var tmp = document.createElement('div');
    tmp.innerHTML = html;
    var next = tmp.querySelector('#shopResultsInner') || tmp.firstElementChild;
    if (!next) return false;
    resultsWrap.innerHTML = next.outerHTML;
    return true;
  }

  function loadResults(url, opts) {
    opts = opts || {};
    if (loading) return;
    loading = true;

    var current = document.getElementById('shopResultsInner') || resultsWrap;
    current.classList.add('is-loading');
    resultsWrap.setAttribute('aria-busy', 'true');

    fetch(withAjax(url), {
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      }
    })
      .then(function (res) {
        if (!res.ok) throw new Error('Request failed');
        return res.text();
      })
      .then(function (html) {
        if (!applyHtml(html)) {
          window.location.href = url;
          return;
        }
        lastUrl = url;
        if (opts.push !== false) {
          try {
            history.pushState({ rifayiShop: true }, '', url);
          } catch (e) {
            /* history may be unavailable in sandboxed frames */
          }
        }
        closeMobileFilters();
        syncSortHidden();
        syncFormFromUrl(url);
        if (opts.scroll !== false) scrollToResults();
        if (window.Rifayi && typeof window.Rifayi.refreshAos === 'function') {
          window.Rifayi.refreshAos();
        } else if (window.AOS && typeof window.AOS.refreshHard === 'function') {
          window.AOS.refreshHard();
        }
        // Move focus to the results for keyboard/screen-reader users
        var heading = resultsWrap.querySelector('.shop-toolbar__count');
        if (heading && opts.focus !== false && document.activeElement && document.activeElement.closest && document.activeElement.closest('#shopSidebar')) {
          resultsWrap.setAttribute('tabindex', '-1');
          try {
            resultsWrap.focus({ preventScroll: true });
          } catch (e) {
            /* ignore */
          }
        }
      })
      .catch(function () {
        window.location.href = url;
      })
      .then(function () {
        loading = false;
        var inner = document.getElementById('shopResultsInner');
        if (inner) inner.classList.remove('is-loading');
        resultsWrap.removeAttribute('aria-busy');
      });
  }

  try {
    history.replaceState({ rifayiShop: true }, '', lastUrl);
  } catch (e) {
    /* ignore */
  }

  /* ---------- Filters form (sidebar) ---------- */
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || form.id !== 'filterForm') return;
    e.preventDefault();
    loadResults(formToUrl(form));
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.matches) return;

    // Any radio / checkbox inside the filter form applies immediately
    if (t.closest('#filterForm') && (t.type === 'radio' || t.type === 'checkbox')) {
      var form = document.getElementById('filterForm');
      if (form) loadResults(formToUrl(form));
      return;
    }

    // Sort dropdown (re-rendered with the results, so delegate)
    if (t.matches('[data-sort-select]')) {
      var hidden = document.getElementById('filterSort');
      if (hidden) hidden.value = t.value;
      loadResults(currentUrlWith({ sort: t.value, page: '' }));
    }
  });

  // Keep price inputs from submitting odd values on Enter
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (e.key === 'Enter' && t && t.closest && t.closest('#filterForm') && t.matches('input[type="number"]')) {
      e.preventDefault();
      var form = document.getElementById('filterForm');
      if (form) loadResults(formToUrl(form));
    }
    if (e.key === 'Escape' || e.key === 'Esc') {
      var sidebar = document.getElementById('shopSidebar');
      if (sidebar && sidebar.classList.contains('is-open')) closeMobileFilters();
    }
  });

  /* ---------- AJAX links: pagination, active chips, empty-state CTA ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    if (t.closest('[data-filter-open]')) {
      e.preventDefault();
      openMobileFilters();
      return;
    }
    if (t.closest('[data-filter-close]')) {
      e.preventDefault();
      closeMobileFilters();
      return;
    }

    var link = t.closest('a[data-shop-link]');
    if (link && link.closest('#shopResults')) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0) return; // let new-tab work
      e.preventDefault();
      var href = link.getAttribute('href');
      if (!href) return;
      // "Clear all" / "View all products" should also reset the sidebar form
      var empty = link.closest('.empty-state');
      if (empty && href === '/shop') {
        var form = document.getElementById('filterForm');
        if (form) {
          form.reset();
          var sort = form.querySelector('#filterSort');
          if (sort) sort.value = 'new';
        }
      }
      loadResults(href);
    }
  });

  /* ---------- Browser back / forward ---------- */
  window.addEventListener('popstate', function () {
    loadResults(location.pathname + location.search, { push: false, scroll: false, focus: false });
  });

  /* ---------- Sync any pre-filled state on load ---------- */
  syncSortHidden();
})();
