/* ==========================================================================
   RIFAYI — Storefront interactions
   Theme, preloader, navigation, smooth scroll, reveals, sliders, search,
   cart drawer + cart page, product options, wishlist and newsletter.
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.RIFAYI || {};
  var body = document.body;
  var RUPEE = '\u20B9';
  var reduceMotion = false;
  try {
    reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {
    reduceMotion = false;
  }

  function $(sel, ctx) {
    return (ctx || document).querySelector(sel);
  }
  function $$(sel, ctx) {
    return Array.prototype.slice.call((ctx || document).querySelectorAll(sel));
  }
  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }
  function csrf() {
    var m = document.querySelector('meta[name="csrf-token"]');
    return (m && m.getAttribute('content')) || CFG.csrfToken || '';
  }
  function money(n) {
    return RUPEE + Math.round(Number(n) || 0).toLocaleString('en-IN');
  }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function icon(name) {
    return '<i class="bi ' + name + '"></i>';
  }

  /* ------------------------------------------------------------------------
     Fetch helper — always sends JSON + CSRF, never throws
     ------------------------------------------------------------------------ */
  function postJSON(url, payload) {
    var data = {};
    Object.keys(payload || {}).forEach(function (k) {
      data[k] = payload[k];
    });
    if (data._csrf === undefined) data._csrf = csrf();

    return fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify(data)
    })
      .then(function (res) {
        if (res.redirected) {
          return { ok: false, redirect: res.url, message: '' };
        }
        var ct = res.headers.get('content-type') || '';
        if (ct.indexOf('application/json') === -1) {
          return { ok: false, message: 'Something went wrong on our side. Please refresh and try again.' };
        }
        return res
          .json()
          .then(function (json) {
            if (!json || typeof json !== 'object') return { ok: false, message: 'Unexpected response. Please try again.' };
            return json;
          })
          .catch(function () {
            return { ok: false, message: 'Unexpected response. Please try again.' };
          });
      })
      .catch(function () {
        return { ok: false, message: 'Network error — please check your connection and try again.' };
      });
  }

  /* ------------------------------------------------------------------------
     Toasts
     ------------------------------------------------------------------------ */
  var toastIcons = { success: 'bi-check-circle', error: 'bi-exclamation-circle', info: 'bi-info-circle' };

  function ensureToastStack() {
    var stack = document.getElementById('toastStack');
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'toast-stack';
      stack.id = 'toastStack';
      stack.setAttribute('aria-live', 'polite');
      body.appendChild(stack);
    }
    return stack;
  }

  function dismissToast(el) {
    if (!el || el.classList.contains('is-hiding')) return;
    if (el._hideTimer) clearTimeout(el._hideTimer);
    if (el._autoTimer) clearTimeout(el._autoTimer);
    el.classList.add('is-hiding');
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 360);
  }

  function scheduleToastDismiss(el, delay) {
    if (el._autoTimer) clearTimeout(el._autoTimer);
    el._autoTimer = setTimeout(function () {
      dismissToast(el);
    }, delay || 4600);
  }

  function toast(message, type, delay) {
    if (!message) return null;
    type = type === 'success' || type === 'error' ? type : 'info';
    var stack = ensureToastStack();
    var el = document.createElement('div');
    el.className = 'toast-lux toast-lux--' + type;
    el.setAttribute('data-toast', '');
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML =
      icon(toastIcons[type]) +
      '<span>' + esc(message) + '</span>' +
      '<button class="toast-lux__close" type="button" data-toast-close aria-label="Dismiss">' + icon('bi-x-lg') + '</button>';
    stack.appendChild(el);
    while (stack.children.length > 4) stack.removeChild(stack.firstElementChild);
    scheduleToastDismiss(el, delay || 4600);
    return el;
  }

  // Server-rendered flash toasts
  $$('#toastStack [data-toast]').forEach(function (el) {
    scheduleToastDismiss(el, 5200);
  });

  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-toast-close]') : null;
    if (!btn) return;
    dismissToast(btn.closest('[data-toast]'));
  });

  /* ------------------------------------------------------------------------
     Theme (light / dark)
     ------------------------------------------------------------------------ */
  function currentTheme() {
    return document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light';
  }

  function syncThemeButtons() {
    var dark = currentTheme() === 'dark';
    $$('[data-theme-toggle]').forEach(function (btn) {
      btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
      btn.setAttribute('title', dark ? 'Switch to light mode' : 'Switch to dark mode');
    });
  }

  function setTheme(theme) {
    theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-bs-theme', theme);
    try {
      localStorage.setItem('rifayi_theme', theme);
    } catch (e) {
      /* storage may be blocked */
    }
    document.cookie = 'rifayi_theme=' + theme + '; path=/; max-age=31536000; SameSite=Lax';
    syncThemeButtons();
  }

  $$('[data-theme-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    });
  });
  syncThemeButtons();

  /* ------------------------------------------------------------------------
     Smooth scroll (Lenis) + scroll-linked UI
     ------------------------------------------------------------------------ */
  var lenis = null;
  var navEl = document.getElementById('siteNav');
  var progressEl = document.getElementById('scrollProgress');
  var backTop = document.getElementById('backToTop');

  function syncLenis() {
    if (!lenis) return;
    var locked =
      body.classList.contains('no-scroll') ||
      !!document.querySelector('.modal.show, .offcanvas.show');
    if (locked) lenis.stop();
    else lenis.start();
  }

  function scrollToY(y) {
    y = Math.max(0, Number(y) || 0);
    if (lenis && typeof lenis.scrollTo === 'function') {
      lenis.scrollTo(y, { duration: 1.05 });
    } else {
      window.scrollTo({ top: y, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }

  function initSmoothScroll() {
    if (reduceMotion || typeof window.Lenis !== 'function') return;
    try {
      lenis = new window.Lenis({
        duration: 1.05,
        smoothWheel: true,
        wheelMultiplier: 1,
        touchMultiplier: 1.4,
        anchors: { offset: -84 }
      });
    } catch (e) {
      lenis = null;
      return;
    }
    if (window.gsap && typeof window.gsap.ticker !== 'undefined') {
      lenis.on('scroll', function () {
        if (window.ScrollTrigger) window.ScrollTrigger.update();
      });
      window.gsap.ticker.add(function (time) {
        lenis.raf(time * 1000);
      });
      window.gsap.ticker.lagSmoothing(0);
    } else {
      var raf = function (time) {
        lenis.raf(time);
        window.requestAnimationFrame(raf);
      };
      window.requestAnimationFrame(raf);
    }
    // Pause smooth scrolling while any overlay/modal is open
    ['show.bs.modal', 'shown.bs.modal', 'hide.bs.modal', 'hidden.bs.modal', 'show.bs.offcanvas', 'shown.bs.offcanvas', 'hide.bs.offcanvas', 'hidden.bs.offcanvas'].forEach(
      function (ev) {
        document.addEventListener(ev, function () {
          setTimeout(syncLenis, 40);
        });
      }
    );
    syncLenis();
  }

  var scrollTicking = false;
  function onScrollUI() {
    scrollTicking = false;
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    if (navEl) navEl.classList.toggle('is-scrolled', y > 24);
    if (progressEl) {
      var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      var p = Math.min(1, Math.max(0, y / max));
      progressEl.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    }
    if (backTop) backTop.classList.toggle('is-visible', y > 560);
  }
  function requestScrollUI() {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(onScrollUI);
  }
  window.addEventListener('scroll', requestScrollUI, { passive: true });
  window.addEventListener('resize', requestScrollUI);

  if (backTop) {
    backTop.addEventListener('click', function () {
      scrollToY(0);
    });
  }

  /* ------------------------------------------------------------------------
     Preloader
     ------------------------------------------------------------------------ */
  var siteRevealed = false;
  function hidePreloader() {
    var pre = document.getElementById('preloader');
    if (pre) pre.classList.add('is-done');
  }
  function revealSite() {
    if (siteRevealed) return;
    siteRevealed = true;
    hidePreloader();
    setTimeout(initHero, reduceMotion ? 0 : 200);
  }

  /* ------------------------------------------------------------------------
     Hero entrance (GSAP) + parallax + ScrollTrigger refresh
     ------------------------------------------------------------------------ */
  function initHero() {
    var hero = document.querySelector('.hero');
    if (!hero) return;
    hero.classList.add('is-ready');
    if (!window.gsap || reduceMotion) return;

    var lines = $$('.hero__title .line > span', hero);
    var fades = $$('[data-hero-fade]', hero);
    var visuals = $$('.hero__img', hero);
    var badge = $('.hero__badge', hero);

    try {
      var tl = window.gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 0.05 });
      if (lines.length) {
        tl.fromTo(lines, { yPercent: 118 }, { yPercent: 0, duration: 1.1, stagger: 0.085 }, 0);
      }
      if (badge) {
        tl.fromTo(badge, { autoAlpha: 0, scale: 0.6, rotate: -40 }, { autoAlpha: 1, scale: 1, rotate: 0, duration: 0.9, ease: 'back.out(1.6)' }, 0.25);
      }
      if (visuals.length) {
        tl.fromTo(visuals, { y: 48, autoAlpha: 0, scale: 0.97 }, { y: 0, autoAlpha: 1, scale: 1, duration: 1.2, stagger: 0.1 }, 0.12);
      }
      if (fades.length) {
        tl.fromTo(fades, { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.85, stagger: 0.085 }, 0.22);
      }
    } catch (e) {
      /* if GSAP errors for any reason, make sure nothing stays hidden */
      $$('.hero [data-hero-fade], .hero__img, .hero__badge, .hero__title .line > span').forEach(function (el) {
        el.style.opacity = '';
        el.style.visibility = '';
        el.style.transform = '';
      });
    }
  }

  function initParallax() {
    if (!window.gsap || !window.ScrollTrigger || reduceMotion) return;
    try {
      window.gsap.registerPlugin(window.ScrollTrigger);
      if (window.innerWidth < 768) return;
      $$('[data-parallax]').forEach(function (el) {
        var speed = parseFloat(el.getAttribute('data-parallax'));
        if (!speed || isNaN(speed)) return;
        var trigger = el.closest('section') || el.parentElement || el;
        window.gsap.to(el, {
          yPercent: speed * 100,
          ease: 'none',
          scrollTrigger: {
            trigger: trigger,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true
          }
        });
      });
    } catch (e) {
      /* parallax is decorative */
    }
  }

  /* ------------------------------------------------------------------------
     AOS reveals
     ------------------------------------------------------------------------ */
  var aosReady = false;
  function injectAosFallback() {
    var style = document.createElement('style');
    style.id = 'aosFallbackStyle';
    style.textContent =
      '[data-aos]{opacity:1!important;transform:none!important;visibility:visible!important;pointer-events:auto!important}';
    document.head.appendChild(style);
  }
  function initAos() {
    if (!window.AOS || typeof window.AOS.init !== 'function') {
      injectAosFallback();
      return;
    }
    if (reduceMotion) {
      injectAosFallback();
      return;
    }
    try {
      window.AOS.init({
        duration: 780,
        easing: 'ease-out-cubic',
        once: true,
        offset: 64,
        delay: 0,
        mirror: false,
        anchorPlacement: 'top-bottom'
      });
      aosReady = true;
    } catch (e) {
      injectAosFallback();
    }
  }
  /**
   * AOS caches each element's offset when it initialises. Webfonts, images and
   * the sliders can change the page height afterwards, which used to leave the
   * last sections (testimonials, newsletter) waiting for a trigger point that
   * scrolling could never reach. Re-measure whenever the layout settles.
   */
  function scheduleAosRefresh() {
    refreshAos();
    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
      document.fonts.ready.then(function () {
        refreshAos();
      });
    }
    window.addEventListener('load', function () {
      refreshAos();
      setTimeout(refreshAos, 450);
      setTimeout(refreshAos, 1600);
    });
    setTimeout(refreshAos, 2200);
  }

  function refreshAos() {
    if (window.AOS && aosReady) {
      try {
        window.AOS.refreshHard();
      } catch (e) {
        /* ignore */
      }
    }
    if (window.ScrollTrigger) {
      try {
        window.ScrollTrigger.refresh();
      } catch (e) {
        /* ignore */
      }
    }
  }

  /* ------------------------------------------------------------------------
     Swiper sliders (home page)
     ------------------------------------------------------------------------ */
  function initSwipers() {
    if (typeof window.Swiper !== 'function') return;
    var maps = {
      newArrivals: {
        el: '#newArrivalsSwiper',
        options: {
          slidesPerView: 1.12,
          spaceBetween: 14,
          breakpoints: {
            576: { slidesPerView: 2.1, spaceBetween: 18 },
            992: { slidesPerView: 3, spaceBetween: 22 },
            1200: { slidesPerView: 4, spaceBetween: 24 }
          }
        }
      },
      testimonials: {
        el: '#testimonialsSwiper',
        options: {
          slidesPerView: 1.06,
          spaceBetween: 16,
          autoplay: { delay: 5600, disableOnInteraction: false, pauseOnMouseEnter: true },
          breakpoints: {
            768: { slidesPerView: 2, spaceBetween: 20 },
            1200: { slidesPerView: 3, spaceBetween: 24 }
          }
        }
      }
    };

    Object.keys(maps).forEach(function (key) {
      var root = document.querySelector(maps[key].el);
      if (!root) return;
      var base = maps[key].options;
      var opts = {
        speed: 680,
        loop: false,
        grabCursor: true,
        watchOverflow: true,
        watchSlidesProgress: true,
        keyboard: { enabled: true, onlyInViewport: true },
        a11y: { enabled: true },
        navigation: {
          prevEl: '[data-swiper-prev="' + key + '"]',
          nextEl: '[data-swiper-next="' + key + '"]'
        },
        pagination: {
          el: '[data-swiper-pagination="' + key + '"]',
          clickable: true,
          bulletClass: 'swiper-pagination-bullet',
          bulletActiveClass: 'swiper-pagination-bullet-active'
        },
        breakpoints: base.breakpoints
      };
      Object.keys(base).forEach(function (k) {
        if (k !== 'breakpoints') opts[k] = base[k];
      });
      try {
        new window.Swiper(root, opts); // eslint-disable-line no-new
      } catch (e) {
        /* slider is a progressive enhancement */
      }
    });
  }

  /* ------------------------------------------------------------------------
     Cart state + rendering
     ------------------------------------------------------------------------ */
  var EMPTY_CART = {
    items: [],
    count: 0,
    itemsPrice: 0,
    discount: 0,
    coupon: null,
    couponMessage: '',
    shipping: 0,
    total: 0,
    remainingForFree: CFG.freeShippingThreshold || 2999,
    freeShippingProgress: 0,
    freeShippingThreshold: CFG.freeShippingThreshold || 2999
  };
  var OFFERS = [
    { code: 'WELCOME10', text: '10% off up to ' + money(500) + ' · min ' + money(1499) },
    { code: 'RIFAYI500', text: 'Flat ' + money(500) + ' off · min ' + money(3999) },
    { code: 'FESTIVE20', text: '20% off up to ' + money(1500) + ' · min ' + money(4999) }
  ];

  function normalizeCart(c) {
    var out = {};
    Object.keys(EMPTY_CART).forEach(function (k) {
      out[k] = EMPTY_CART[k];
    });
    if (c && typeof c === 'object') {
      Object.keys(c).forEach(function (k) {
        if (c[k] !== undefined) out[k] = c[k];
      });
    }
    if (!Array.isArray(out.items)) out.items = [];
    out.count = Number(out.count) || 0;
    out.itemsPrice = Number(out.itemsPrice) || 0;
    out.discount = Number(out.discount) || 0;
    out.shipping = Number(out.shipping) || 0;
    out.total = Number(out.total) || 0;
    out.remainingForFree = Number(out.remainingForFree) || 0;
    out.freeShippingProgress = Number(out.freeShippingProgress) || 0;
    out.freeShippingThreshold = Number(out.freeShippingThreshold) || CFG.freeShippingThreshold || 2999;
    out.items = out.items.map(function (i) {
      var item = {};
      Object.keys(i).forEach(function (k) {
        item[k] = i[k];
      });
      item.price = Number(item.price) || 0;
      item.qty = Number(item.qty) || 1;
      item.lineTotal = item.lineTotal !== undefined ? Number(item.lineTotal) || item.price * item.qty : item.price * item.qty;
      return item;
    });
    return out;
  }

  var cartState = normalizeCart(CFG.cart);

  function itemKeyAttrs(item) {
    return (
      'data-product-id="' + esc(item.productId) + '" ' +
      'data-size="' + esc(item.size) + '" ' +
      'data-color="' + esc(item.color || '') + '"'
    );
  }

  function metaHtml(item) {
    var html = '<span>Size ' + esc(item.size) + '</span>';
    if (item.color) html += '<span>' + esc(item.color) + '</span>';
    return html;
  }

  function stepperHtml(item) {
    var attrs = itemKeyAttrs(item);
    return (
      '<div class="qty-stepper" data-qty-stepper>' +
      '<button type="button" data-cart-dec ' + attrs + ' aria-label="Decrease quantity of ' + esc(item.name) + '">' + icon('bi-dash') + '</button>' +
      '<span class="qty-val" aria-live="polite">' + item.qty + '</span>' +
      '<button type="button" data-cart-inc ' + attrs + ' aria-label="Increase quantity of ' + esc(item.name) + '">' + icon('bi-plus') + '</button>' +
      '</div>'
    );
  }

  function drawerItemHtml(item) {
    var attrs = itemKeyAttrs(item);
    var slug = encodeURIComponent(item.slug || '');
    return (
      '<div class="cart-item" ' + attrs + '>' +
        '<a class="cart-item__img" href="/shop/' + slug + '" aria-label="View ' + esc(item.name) + '">' +
          '<img src="' + esc(item.image || '/img/placeholder.svg') + '" alt="' + esc(item.name) + '" loading="lazy">' +
        '</a>' +
        '<div>' +
          '<a class="cart-item__name" href="/shop/' + slug + '">' + esc(item.name) + '</a>' +
          '<div class="cart-item__meta">' + metaHtml(item) + '</div>' +
          stepperHtml(item) +
        '</div>' +
        '<div class="cart-item__right">' +
          '<span class="cart-item__price">' + money(item.lineTotal) + '</span>' +
          '<button type="button" class="cart-item__remove" data-cart-remove ' + attrs + '>Remove</button>' +
        '</div>' +
      '</div>'
    );
  }

  function cartPageItemHtml(item) {
    var attrs = itemKeyAttrs(item);
    var slug = encodeURIComponent(item.slug || '');
    return (
      '<div class="cart-item cart-page-item" ' + attrs + '>' +
        '<a class="cart-item__img" href="/shop/' + slug + '" aria-label="View ' + esc(item.name) + '">' +
          '<img src="' + esc(item.image || '/img/placeholder.svg') + '" alt="' + esc(item.name) + '" loading="lazy">' +
        '</a>' +
        '<div class="cart-item__info">' +
          '<a class="cart-item__name" href="/shop/' + slug + '">' + esc(item.name) + '</a>' +
          '<div class="cart-item__meta">' + metaHtml(item) + '</div>' +
          '<div class="cart-item__meta" style="margin-bottom:.6rem">' + money(item.price) + ' each</div>' +
          stepperHtml(item) +
        '</div>' +
        '<div class="cart-item__right">' +
          '<span class="cart-item__price">' + money(item.lineTotal) + '</span>' +
          '<button type="button" class="cart-item__remove" data-cart-remove ' + attrs + '>Remove</button>' +
        '</div>' +
      '</div>'
    );
  }

  function emptyCartPageHtml() {
    return (
      '<div class="cart-empty">' +
        icon('bi-bag') +
        '<h4>Your bag is empty</h4>' +
        '<p>Looks like you haven\u2019t added anything yet \u2014 let\u2019s fix that.</p>' +
        '<a href="/shop" class="btn-lux">Start shopping ' + icon('bi-arrow-right') + '</a>' +
      '</div>'
    );
  }

  function couponOffersHtml() {
    var html = '<div class="coupon-hints"><p class="coupon-hints__title">Available offers</p>';
    OFFERS.forEach(function (o) {
      html +=
        '<button type="button" class="coupon-hint" data-coupon-fill="' + esc(o.code) + '">' +
        '<code>' + esc(o.code) + '</code><span>' + esc(o.text) + '</span></button>';
    });
    html += '</div>';
    return html;
  }

  function cartSummaryHtml(cart) {
    var html = '';
    if (!cart.items.length) {
      html +=
        '<div class="summary-total" style="border-top:0;margin-top:0;padding-top:0"><span>Total</span><strong>' + money(0) + '</strong></div>' +
        '<a href="/shop" class="btn-lux btn-lux--block">Explore the collection ' + icon('bi-arrow-right') + '</a>';
      return html + couponOffersHtml();
    }

    html += '<div class="summary-row"><span>Subtotal (' + cart.count + ' ' + (cart.count === 1 ? 'item' : 'items') + ')</span><strong>' + money(cart.itemsPrice) + '</strong></div>';

    if (cart.coupon && cart.coupon.code) {
      html +=
        '<div class="coupon-applied">' +
        '<span>' + icon('bi-ticket-perforated') + ' <code>' + esc(cart.coupon.code) + '</code> applied</span>' +
        '<button type="button" data-coupon-remove aria-label="Remove coupon">' + icon('bi-x-lg') + '</button>' +
        '</div>';
    } else {
      html +=
        '<form class="coupon-form" id="couponForm" action="/cart/coupon" method="POST" novalidate>' +
        '<input type="hidden" name="_csrf" value="' + esc(csrf()) + '">' +
        '<input type="text" class="form-control" name="code" id="couponInput" placeholder="Coupon code" aria-label="Coupon code" autocomplete="off" maxlength="24">' +
        '<button type="submit" class="btn-lux">Apply</button>' +
        '</form>';
    }

    if (cart.discount > 0) {
      html += '<div class="summary-row summary-row--discount"><span>Discount</span><strong>\u2212 ' + money(cart.discount) + '</strong></div>';
    }

    html += '<div class="summary-row"><span>Shipping</span><strong>' + (cart.shipping === 0 ? 'Free' : money(cart.shipping)) + '</strong></div>';

    if (cart.remainingForFree > 0) {
      html += '<p class="summary-note">Add <strong>' + money(cart.remainingForFree) + '</strong> more to unlock complimentary shipping.</p>';
    } else {
      html += '<p class="summary-note">You\u2019ve unlocked complimentary shipping.</p>';
    }

    html += '<div class="summary-total"><span>Total</span><strong>' + money(cart.total) + '</strong></div>';
    html += '<a href="/checkout" class="btn-lux btn-lux--block">Proceed to checkout ' + icon('bi-arrow-right') + '</a>';
    html += '<p class="secure-note">' + icon('bi-shield-lock') + ' Secure checkout \u00b7 UPI, cards, netbanking &amp; COD</p>';
    html += couponOffersHtml();
    return html;
  }

  function drawerFootHtml(cart) {
    if (!cart.items.length) {
      return '<a href="/shop" class="btn-lux btn-lux--block">Explore the collection ' + icon('bi-arrow-right') + '</a>';
    }
    var html = '';
    html += '<div class="summary-row"><span>Subtotal</span><strong>' + money(cart.itemsPrice) + '</strong></div>';
    if (cart.discount > 0) {
      html +=
        '<div class="summary-row summary-row--discount"><span>Discount' +
        (cart.coupon && cart.coupon.code ? ' (' + esc(cart.coupon.code) + ')' : '') +
        '</span><strong>\u2212 ' + money(cart.discount) + '</strong></div>';
    }
    html += '<div class="summary-row"><span>Shipping</span><strong>' + (cart.shipping === 0 ? 'Free' : money(cart.shipping)) + '</strong></div>';
    html += '<div class="summary-total"><span>Total</span><strong>' + money(cart.total) + '</strong></div>';
    html +=
      '<div class="d-grid gap-2 mt-3">' +
      '<a href="/checkout" class="btn-lux btn-lux--block">Checkout ' + icon('bi-arrow-right') + '</a>' +
      '<a href="/cart" class="btn-lux btn-lux--ghost btn-lux--block">View bag</a>' +
      '</div>';
    return html;
  }

  function renderDrawer() {
    var countEl = document.getElementById('cartDrawerCount');
    var shipEl = document.getElementById('cartDrawerShip');
    var bodyEl = document.getElementById('cartDrawerBody');
    var footEl = document.getElementById('cartDrawerFoot');
    var cart = cartState;

    if (countEl) countEl.textContent = cart.count + ' ' + (cart.count === 1 ? 'item' : 'items');

    if (shipEl) {
      var unlocked = cart.itemsPrice >= cart.freeShippingThreshold || (cart.items.length > 0 && cart.remainingForFree <= 0);
      if (!cart.items.length) {
        shipEl.innerHTML =
          '<div class="ship-progress__text"><span>Free shipping on orders above <strong>' + money(cart.freeShippingThreshold) + '</strong></span></div>' +
          '<div class="ship-progress__bar"><div class="ship-progress__fill" style="width:0%"></div></div>';
      } else if (unlocked) {
        shipEl.innerHTML =
          '<div class="ship-progress__text"><span><strong>You\u2019ve unlocked free shipping</strong></span></div>' +
          '<div class="ship-progress__bar"><div class="ship-progress__fill" style="width:100%"></div></div>';
      } else {
        shipEl.innerHTML =
          '<div class="ship-progress__text"><span>Add <strong>' + money(cart.remainingForFree) + '</strong> more for free shipping</span></div>' +
          '<div class="ship-progress__bar"><div class="ship-progress__fill" style="width:' + Math.max(0, Math.min(100, cart.freeShippingProgress)) + '%"></div></div>';
      }
    }

    if (bodyEl) {
      if (cart.items.length) {
        bodyEl.innerHTML = cart.items.map(drawerItemHtml).join('');
      } else {
        bodyEl.innerHTML =
          '<div class="cart-empty">' +
          icon('bi-bag') +
          '<h4>Your bag is empty</h4>' +
          '<p>Looks like you haven\u2019t added anything yet \u2014 let\u2019s fix that.</p>' +
          '<a href="/shop" class="btn-lux btn-lux--sm">Start shopping ' + icon('bi-arrow-right') + '</a>' +
          '</div>';
      }
    }

    if (footEl) footEl.innerHTML = drawerFootHtml(cart);
  }

  function renderCartPage() {
    var listEl = document.getElementById('cartPageItems');
    var countEl = document.getElementById('cartPageCount');
    var summaryEl = document.getElementById('cartSummaryBox');
    var cart = cartState;

    if (listEl) {
      listEl.innerHTML = cart.items.length ? cart.items.map(cartPageItemHtml).join('') : emptyCartPageHtml();
    }
    if (countEl) countEl.textContent = cart.count + ' ' + (cart.count === 1 ? 'item' : 'items');
    if (summaryEl) summaryEl.innerHTML = cartSummaryHtml(cart);
  }

  function renderCartBadge(bump) {
    var badge = document.getElementById('cartCountBadge');
    if (!badge) return;
    badge.textContent = cartState.count;
    badge.classList.toggle('is-empty', cartState.count === 0);
    if (bump && cartState.count > 0) {
      badge.classList.remove('is-bumping');
      void badge.offsetWidth; // restart animation
      badge.classList.add('is-bumping');
    }
  }

  function updateCart(cart, opts) {
    opts = opts || {};
    if (cart) cartState = normalizeCart(cart);
    else cartState = normalizeCart(null);
    CFG.cart = cartState;
    CFG.cartCount = cartState.count;
    renderCartBadge(!!opts.bump);
    renderDrawer();
    renderCartPage();
    document.dispatchEvent(new CustomEvent('rifayi:cart', { detail: cartState }));
  }

  /* ------------------------------------------------------------------------
     Cart drawer open / close + body lock
     ------------------------------------------------------------------------ */
  var drawer = document.getElementById('cartDrawer');
  var drawerOverlay = document.getElementById('drawerOverlay');
  var lastFocusBeforeDrawer = null;

  function anyDrawerOpen() {
    return !!(
      (drawer && drawer.classList.contains('is-open')) ||
      (searchOverlay && searchOverlay.classList.contains('is-open')) ||
      document.querySelector('.shop-sidebar.is-open')
    );
  }

  function updateBodyLock() {
    body.classList.toggle('no-scroll', anyDrawerOpen());
    syncLenis();
  }

  function openCart() {
    if (!drawer) return;
    renderDrawer();
    lastFocusBeforeDrawer = document.activeElement;
    drawer.classList.add('is-open');
    if (drawerOverlay) drawerOverlay.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    updateBodyLock();
    var closeBtn = drawer.querySelector('.icon-close');
    if (closeBtn) {
      setTimeout(function () {
        try {
          closeBtn.focus({ preventScroll: true });
        } catch (e) {
          closeBtn.focus();
        }
      }, 260);
    }
  }

  function closeCart() {
    if (!drawer || !drawer.classList.contains('is-open')) return;
    drawer.classList.remove('is-open');
    if (drawerOverlay) drawerOverlay.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    updateBodyLock();
    if (lastFocusBeforeDrawer && document.contains(lastFocusBeforeDrawer)) {
      try {
        lastFocusBeforeDrawer.focus({ preventScroll: true });
      } catch (e) {
        /* ignore */
      }
    }
  }

  $$('[data-cart-open]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      openCart();
    });
  });

  $$('[data-drawer-close]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      closeCart();
    });
  });

  /* ------------------------------------------------------------------------
     Cart mutations (drawer + cart page, event delegation)
     ------------------------------------------------------------------------ */
  function applyCoupon(code) {
    code = String(code || '').trim().toUpperCase();
    var input = document.getElementById('couponInput');
    if (!code) {
      if (input) {
        input.classList.add('is-invalid');
        input.focus();
      }
      toast('Please enter a coupon code.', 'error');
      return Promise.resolve(false);
    }
    if (!cartState.items.length) {
      toast('Add something to your bag before applying a coupon.', 'info');
      return Promise.resolve(false);
    }
    if (input) input.classList.remove('is-invalid');
    return postJSON('/cart/coupon', { code: code }).then(function (data) {
      if (data.redirect) {
        window.location.href = data.redirect;
        return false;
      }
      if (!data.ok) {
        toast(data.message || 'That coupon code isn\u2019t valid.', 'error');
        if (input) {
          input.classList.add('is-invalid');
          input.focus();
        }
        return false;
      }
      updateCart(data.cart, true);
      toast(data.message || 'Coupon applied.', 'success');
      return true;
    });
  }

  function removeCoupon() {
    return postJSON('/cart/coupon/remove', {}).then(function (data) {
      if (!data.ok) {
        toast(data.message || 'Could not remove the coupon.', 'error');
        return;
      }
      updateCart(data.cart);
      toast(data.message || 'Coupon removed.', 'info');
    });
  }

  function cartAction(btn, type) {
    if (!btn || btn.dataset.busy === '1') return;
    var itemEl = btn.closest('.cart-item');
    var payload = {
      productId: btn.getAttribute('data-product-id') || '',
      size: btn.getAttribute('data-size') || '',
      color: btn.getAttribute('data-color') || ''
    };
    var url = '/cart/remove';

    if (type === 'inc' || type === 'dec') {
      var qtyEl = itemEl ? itemEl.querySelector('.qty-val') : null;
      var current = parseInt(qtyEl ? qtyEl.textContent : '1', 10) || 1;
      payload.qty = type === 'inc' ? current + 1 : current - 1;
      url = '/cart/update';
      if (payload.qty < 0) payload.qty = 0;
    }

    btn.dataset.busy = '1';
    btn.disabled = true;

    postJSON(url, payload).then(function (data) {
      if (data.redirect) {
        window.location.href = data.redirect;
        return;
      }
      if (!data.ok) {
        delete btn.dataset.busy;
        btn.disabled = false;
        toast(data.message || 'Your bag could not be updated. Please try again.', 'error');
        return;
      }
      updateCart(data.cart, true);
      if (data.message) toast(data.message, type === 'remove' ? 'info' : 'success');
    });
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    var inc = t.closest('[data-cart-inc]');
    if (inc) {
      e.preventDefault();
      cartAction(inc, 'inc');
      return;
    }
    var dec = t.closest('[data-cart-dec]');
    if (dec) {
      e.preventDefault();
      cartAction(dec, 'dec');
      return;
    }
    var rem = t.closest('[data-cart-remove]');
    if (rem) {
      e.preventDefault();
      cartAction(rem, 'remove');
      return;
    }
    if (t.closest('[data-coupon-remove]')) {
      e.preventDefault();
      removeCoupon();
      return;
    }
    var fill = t.closest('[data-coupon-fill]');
    if (fill) {
      e.preventDefault();
      applyCoupon(fill.getAttribute('data-coupon-fill'));
    }
  });

  /* ------------------------------------------------------------------------
     Add to bag (product form + quick add)
     ------------------------------------------------------------------------ */
  function handleProductSubmit(form) {
    var btn = form.querySelector('#addToBagBtn') || form.querySelector('button[type="submit"]');
    if (btn && (btn.disabled || btn.classList.contains('is-loading'))) return;

    var sizeInput = form.querySelector('input[name="size"]:checked');
    if (form.querySelector('input[name="size"]') && !sizeInput) {
      toast('Please select a size.', 'error');
      return;
    }
    var colorInput = form.querySelector('input[name="color"]:checked');
    var qtyInput = form.querySelector('input[name="qty"]');
    var productInput = form.querySelector('input[name="productId"]');
    var qty = parseInt(qtyInput ? qtyInput.value : '1', 10) || 1;
    if (qtyInput) {
      var max = parseInt(qtyInput.getAttribute('max'), 10);
      if (!isNaN(max) && max > 0) qty = Math.min(qty, max);
    }
    if (qty < 1) qty = 1;

    var payload = {
      productId: productInput ? productInput.value : '',
      size: sizeInput ? sizeInput.value : '',
      color: colorInput ? colorInput.value : '',
      qty: qty
    };

    if (btn) {
      btn.classList.add('is-loading');
      btn.disabled = true;
    }

    postJSON('/cart/add', payload).then(function (data) {
      if (btn) {
        btn.classList.remove('is-loading');
        btn.disabled = false;
      }
      if (data.redirect) {
        window.location.href = data.redirect;
        return;
      }
      if (!data.ok) {
        toast(data.message || 'This piece could not be added to your bag.', 'error');
        return;
      }
      updateCart(data.cart, true);
      toast(data.message || 'Added to your bag.', 'success');
      openCart();
    });
  }

  function handleQuickAdd(btn) {
    if (!btn || btn.classList.contains('is-loading')) return;
    var payload = {
      productId: btn.getAttribute('data-quick-add') || '',
      size: btn.getAttribute('data-size') || '',
      color: btn.getAttribute('data-color') || '',
      qty: parseInt(btn.getAttribute('data-qty') || '1', 10) || 1
    };
    btn.classList.add('is-loading');
    btn.disabled = true;

    postJSON('/cart/add', payload).then(function (data) {
      btn.classList.remove('is-loading');
      btn.disabled = false;
      if (data.redirect) {
        window.location.href = data.redirect;
        return;
      }
      if (!data.ok) {
        toast(data.message || 'This piece could not be added to your bag.', 'error');
        return;
      }
      updateCart(data.cart, true);
      toast(data.message || 'Added to your bag.', 'success');
      openCart();
    });
  }

  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || !form.matches) return;

    if (form.matches('[data-product-form]') || form.id === 'productForm') {
      e.preventDefault();
      handleProductSubmit(form);
      return;
    }

    if (form.id === 'couponForm') {
      e.preventDefault();
      var input = form.querySelector('input[name="code"]');
      applyCoupon(input ? input.value : '');
    }
  });

  // Coupon input: tidy up while typing
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t && t.id === 'couponInput') {
      t.classList.remove('is-invalid');
      var pos = t.selectionStart;
      var upper = t.value.toUpperCase();
      if (upper !== t.value) {
        t.value = upper;
        try {
          t.setSelectionRange(pos, pos);
        } catch (err) {
          /* ignore */
        }
      }
    }
  });

  /* ------------------------------------------------------------------------
     Wishlist toggle
     ------------------------------------------------------------------------ */
  function applyWishlistButton(btn, added) {
    btn.classList.toggle('is-active', !!added);
    btn.setAttribute('aria-pressed', added ? 'true' : 'false');
    var i = btn.querySelector('i');
    if (i) i.className = 'bi ' + (added ? 'bi-heart-fill' : 'bi-heart');
    var label = btn.getAttribute('aria-label') || '';
    if (/wishlist/i.test(label)) {
      btn.setAttribute('aria-label', label.replace(added ? /^(Add|Remove)/ : /^(Add|Remove)/, added ? 'Remove' : 'Add'));
    }
  }

  function checkWishlistEmpty() {
    var grid = document.getElementById('wishlistGrid');
    var empty = document.getElementById('wishlistEmpty');
    if (!grid || !empty) return;
    if (!grid.querySelector('.product-card')) {
      grid.classList.add('d-none');
      empty.classList.remove('d-none');
    }
  }

  function handleWishlist(btn) {
    if (!btn) return;
    if (!CFG.isLoggedIn) {
      toast('Sign in to save pieces to your wishlist.', 'info');
      setTimeout(function () {
        window.location.href = '/login';
      }, 750);
      return;
    }
    if (btn.dataset.busy === '1') return;
    var productId = btn.getAttribute('data-wishlist');
    if (!productId) return;
    btn.dataset.busy = '1';

    postJSON('/wishlist/toggle/' + encodeURIComponent(productId), {}).then(function (data) {
      delete btn.dataset.busy;
      if (data.redirect) {
        window.location.href = data.redirect;
        return;
      }
      if (!data.ok) {
        toast(data.message || 'Could not update your wishlist.', 'error');
        return;
      }

      var added = !!data.added;
      $$('[data-wishlist]').forEach(function (b) {
        if (b.getAttribute('data-wishlist') === productId) applyWishlistButton(b, added);
      });

      btn.classList.remove('is-popping');
      void btn.offsetWidth;
      btn.classList.add('is-popping');

      toast(data.message || (added ? 'Saved to your wishlist.' : 'Removed from your wishlist.'), added ? 'success' : 'info');

      if (!added && body.classList.contains('page-wishlist')) {
        var card = btn.closest('.product-card');
        if (card) {
          var grid = document.getElementById('wishlistGrid');
          var wrapper = card.parentElement;
          var target = wrapper && wrapper.parentElement === grid ? wrapper : card;
          target.style.transition = 'opacity .3s ease, transform .3s ease';
          target.style.opacity = '0';
          target.style.transform = 'scale(.96)';
          setTimeout(function () {
            if (target.parentNode) target.parentNode.removeChild(target);
            checkWishlistEmpty();
          }, 300);
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     Product page: gallery, zoom, size/colour options, quantity stepper
     ------------------------------------------------------------------------ */
  function initProductPage() {
    var mainImg = document.getElementById('galleryMain');
    var figure = document.getElementById('productMainImg');
    var thumbs = $$('[data-gallery-thumb]');
    var swapTimer = null;

    thumbs.forEach(function (thumb) {
      thumb.addEventListener('click', function () {
        var src = thumb.getAttribute('data-src');
        if (!src || !mainImg) return;
        var wasActive = thumb.classList.contains('is-active');
        thumbs.forEach(function (t) {
          t.classList.remove('is-active');
          t.setAttribute('aria-selected', 'false');
        });
        thumb.classList.add('is-active');
        thumb.setAttribute('aria-selected', 'true');
        if (wasActive && mainImg.getAttribute('src') === src) return;

        if (figure) figure.classList.add('is-swapping');
        if (swapTimer) clearTimeout(swapTimer);
        // preload, then swap
        var loader = new Image();
        var finish = function () {
          if (src) mainImg.setAttribute('src', src);
          mainImg.removeAttribute('srcset');
          setTimeout(function () {
            if (figure) figure.classList.remove('is-swapping');
          }, 90);
        };
        loader.onload = finish;
        loader.onerror = finish;
        loader.src = src;
        swapTimer = setTimeout(function () {
          if (figure) figure.classList.remove('is-swapping');
        }, 900);
      });
    });

    // Hover zoom that follows the cursor
    if (figure && mainImg) {
      var canHover = true;
      try {
        canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      } catch (e) {
        canHover = true;
      }
      if (canHover) {
        figure.addEventListener('mouseenter', function () {
          figure.classList.add('is-zooming');
        });
        figure.addEventListener('mouseleave', function () {
          figure.classList.remove('is-zooming');
          mainImg.style.transformOrigin = '';
        });
        figure.addEventListener('mousemove', function (e) {
          if (!figure.classList.contains('is-zooming')) return;
          var r = figure.getBoundingClientRect();
          if (!r.width || !r.height) return;
          var x = ((e.clientX - r.left) / r.width) * 100;
          var y = ((e.clientY - r.top) / r.height) * 100;
          mainImg.style.transformOrigin =
            Math.max(0, Math.min(100, x)).toFixed(1) + '% ' + Math.max(0, Math.min(100, y)).toFixed(1) + '%';
        });
      }
    }

    // Size → stock label + qty max
    var sizeLabel = document.getElementById('sizeStockLabel');
    var qtyInput = document.getElementById('qtyInput');

    function sizeMessage(stock) {
      if (stock <= 0) return 'Sold out';
      if (stock <= 4) return 'Only ' + stock + ' left';
      return 'In stock';
    }

    function syncSize(radio) {
      if (!radio) return;
      var stock = parseInt(radio.getAttribute('data-stock'), 10);
      if (isNaN(stock)) stock = 0;
      if (sizeLabel) {
        sizeLabel.textContent = sizeMessage(stock);
        sizeLabel.classList.toggle('is-out', stock <= 0);
        sizeLabel.classList.toggle('is-low', stock > 0 && stock <= 4);
      }
      if (qtyInput) {
        var max = stock > 0 ? stock : 1;
        qtyInput.setAttribute('max', String(max));
        var val = parseInt(qtyInput.value, 10) || 1;
        if (val > max) qtyInput.value = String(max);
        if (val < 1) qtyInput.value = '1';
      }
    }

    $$('#sizeOptions input[name="size"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        if (radio.checked) syncSize(radio);
      });
    });

    // Colour label
    var colorLabel = document.getElementById('colorLabel');
    $$('input[name="color"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        if (radio.checked && colorLabel) colorLabel.textContent = radio.value;
      });
    });

    // Quantity steppers (product form + any others outside cart items)
    $$('[data-qty-step]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var wrap = btn.closest('[data-qty-stepper]');
        var input = wrap ? wrap.querySelector('input[type="number"]') : qtyInput;
        if (!input) return;
        var step = parseInt(btn.getAttribute('data-qty-step'), 10) || 1;
        var min = parseInt(input.getAttribute('min'), 10);
        var max = parseInt(input.getAttribute('max'), 10);
        if (isNaN(min)) min = 1;
        var val = parseInt(input.value, 10);
        if (isNaN(val)) val = min;
        val += step;
        if (!isNaN(max) && val > max) {
          val = max;
          toast('Only ' + max + ' available in this size.', 'info', 2600);
        }
        if (val < min) val = min;
        input.value = String(val);
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });

    if (qtyInput) {
      qtyInput.addEventListener('change', function () {
        var min = parseInt(qtyInput.getAttribute('min'), 10) || 1;
        var max = parseInt(qtyInput.getAttribute('max'), 10);
        var val = parseInt(qtyInput.value, 10);
        if (isNaN(val) || val < min) val = min;
        if (!isNaN(max) && max > 0 && val > max) val = max;
        qtyInput.value = String(val);
      });
    }
  }

  /* ------------------------------------------------------------------------
     Search overlay
     ------------------------------------------------------------------------ */
  var searchOverlay = document.getElementById('searchOverlay');
  var searchInput = document.getElementById('searchInput');
  var searchResults = document.getElementById('searchResults');
  var searchSuggest = document.getElementById('searchSuggest');
  var searchTimer = null;
  var searchSeq = 0;
  var lastFocusBeforeSearch = null;

  function openSearch() {
    if (!searchOverlay) return;
    lastFocusBeforeSearch = document.activeElement;
    searchOverlay.classList.add('is-open');
    searchOverlay.setAttribute('aria-hidden', 'false');
    updateBodyLock();
    setTimeout(function () {
      if (searchInput) searchInput.focus();
    }, 80);
  }

  function closeSearch() {
    if (!searchOverlay || !searchOverlay.classList.contains('is-open')) return;
    searchOverlay.classList.remove('is-open');
    searchOverlay.setAttribute('aria-hidden', 'true');
    updateBodyLock();
    if (lastFocusBeforeSearch && document.contains(lastFocusBeforeSearch)) {
      try {
        lastFocusBeforeSearch.focus({ preventScroll: true });
      } catch (e) {
        /* ignore */
      }
    }
  }

  $$('[data-search-open]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      openSearch();
    });
  });
  $$('[data-search-close]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      closeSearch();
    });
  });
  if (searchOverlay) {
    searchOverlay.addEventListener('click', function (e) {
      if (e.target === searchOverlay) closeSearch();
    });
  }

  function resetSearchView() {
    if (!searchResults) return;
    searchResults.innerHTML = '';
    searchResults.classList.remove('is-active');
    if (searchSuggest) searchSuggest.classList.remove('d-none');
  }

  function renderSearchResults(q, results) {
    if (!searchResults) return;
    if (searchSuggest) searchSuggest.classList.add('d-none');
    if (!results.length) {
      searchResults.innerHTML =
        '<div class="search-empty">No pieces match \u201C' + esc(q) + '\u201D. Try a different word, like \u201Cshirt\u201D, \u201Clinen\u201D or \u201Ccoat\u201D.</div>' +
        '<a class="search-results__all" href="/shop?q=' + encodeURIComponent(q) + '">Browse all products ' + icon('bi-arrow-right') + '</a>';
      return;
    }
    var html = results
      .map(function (r) {
        var price =
          money(r.price) +
          (r.oldPrice && Number(r.oldPrice) > Number(r.price) ? ' <s style="color:var(--muted);font-weight:400;margin-left:.3rem">' + money(r.oldPrice) + '</s>' : '');
        return (
          '<a class="search-result" href="/shop/' + encodeURIComponent(r.slug) + '">' +
          '<img src="' + esc(r.image || '/img/placeholder.svg') + '" alt="' + esc(r.name) + '" loading="lazy">' +
          '<div style="flex:1;min-width:0">' +
          '<span class="search-result__cat">' + esc(r.category || 'RIFAYI') + '</span>' +
          '<span class="search-result__name">' + esc(r.name) + '</span>' +
          '</div>' +
          '<span class="search-result__price">' + price + '</span>' +
          '</a>'
        );
      })
      .join('');
    html +=
      '<a class="search-results__all" href="/shop?q=' + encodeURIComponent(q) + '">View all results for \u201C' + esc(q) + '\u201D ' + icon('bi-arrow-right') + '</a>';
    searchResults.innerHTML = html;
  }

  function runSearch(q) {
    q = String(q || '').trim();
    var seq = ++searchSeq;
    if (q.length < 2) {
      resetSearchView();
      return;
    }
    fetch('/api/search?q=' + encodeURIComponent(q), {
      credentials: 'same-origin',
      headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
    })
      .then(function (res) {
        if (!res.ok) throw new Error('bad status');
        return res.json();
      })
      .then(function (data) {
        if (seq !== searchSeq) return; // a newer query superseded this one
        if (!data || !data.ok) throw new Error('bad payload');
        renderSearchResults(q, Array.isArray(data.results) ? data.results : []);
      })
      .catch(function () {
        if (seq !== searchSeq) return;
        if (searchResults) {
          searchResults.innerHTML = '<div class="search-empty">Search is taking a breather. Press Enter to search the full collection instead.</div>';
        }
      });
  }

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      var q = searchInput.value.trim();
      if (searchTimer) clearTimeout(searchTimer);
      if (q.length < 2) {
        searchSeq++;
        resetSearchView();
        return;
      }
      searchTimer = setTimeout(function () {
        runSearch(q);
      }, 220);
    });
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        // let the form submit to /shop?q=...
        if (searchTimer) clearTimeout(searchTimer);
      }
    });
  }

  $$('[data-search-chip]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      if (!searchInput) return;
      searchInput.value = chip.getAttribute('data-search-chip') || chip.textContent.trim();
      if (searchTimer) clearTimeout(searchTimer);
      searchInput.focus();
      runSearch(searchInput.value);
    });
  });

  /* ------------------------------------------------------------------------
     Newsletter (AJAX) + password toggles
     ------------------------------------------------------------------------ */
  function submitNewsletter(form) {
    var btn = form.querySelector('button[type="submit"]');
    var input = form.querySelector('input[name="email"]');
    var source = form.querySelector('input[name="source"]');
    if (btn && (btn.disabled || btn.classList.contains('is-loading'))) return;

    var email = (input ? input.value : '').trim();
    if (input && typeof input.checkValidity === 'function' && !input.checkValidity()) {
      if (typeof input.reportValidity === 'function') input.reportValidity();
      toast('Please enter a valid email address.', 'error');
      return;
    }
    if (!email) {
      toast('Please enter your email address.', 'error');
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.classList.add('is-loading');
    }

    postJSON('/newsletter', { email: email, source: source ? source.value : 'homepage' }).then(function (data) {
      if (btn) {
        btn.disabled = false;
        btn.classList.remove('is-loading');
      }
      if (data.redirect) {
        window.location.href = data.redirect;
        return;
      }
      if (!data.ok) {
        toast(data.message || 'Please enter a valid email address.', 'error');
        if (input) input.focus();
        return;
      }
      toast(data.message || 'Welcome to the RIFAYI list.', 'success');
      form.reset();
    });
  }

  document.addEventListener('submit', function (e) {
    var form = e.target && e.target.closest ? e.target.closest('[data-newsletter-form]') : null;
    if (!form) return;
    e.preventDefault();
    submitNewsletter(form);
  });

  /* ------------------------------------------------------------------------
     Confirm dialogs, wishlist clicks, quick add, Esc, delegated clicks
     ------------------------------------------------------------------------ */
  document.addEventListener(
    'submit',
    function (e) {
      var form = e.target;
      if (!form || !form.hasAttribute || !form.hasAttribute('data-confirm')) return;
      var msg = form.getAttribute('data-confirm') || 'Are you sure?';
      if (!window.confirm(msg)) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true
  );

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    var wish = t.closest('[data-wishlist]');
    if (wish) {
      e.preventDefault();
      handleWishlist(wish);
      return;
    }

    var quick = t.closest('[data-quick-add]');
    if (quick) {
      e.preventDefault();
      handleQuickAdd(quick);
    }
  });

  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-toggle-pass]') : null;
    if (!btn) return;
    var input = document.querySelector(btn.getAttribute('data-toggle-pass'));
    if (!input) return;
    var show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    var i = btn.querySelector('i');
    if (i) i.className = 'bi ' + (show ? 'bi-eye-slash' : 'bi-eye');
    btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' && e.key !== 'Esc') return;
    if (drawer && drawer.classList.contains('is-open')) {
      closeCart();
      return;
    }
    if (searchOverlay && searchOverlay.classList.contains('is-open')) {
      closeSearch();
    }
  });

  /* ------------------------------------------------------------------------
     Expose shared helpers
     ------------------------------------------------------------------------ */
  window.Rifayi = {
    toast: toast,
    openCart: openCart,
    closeCart: closeCart,
    updateCart: updateCart,
    getCart: function () {
      return cartState;
    },
    refreshAos: refreshAos,
    refreshReveals: refreshAos,
    syncLock: updateBodyLock,
    syncScroll: syncLenis,
    scrollTo: scrollToY,
    postJSON: postJSON,
    money: money,
    esc: esc,
    csrf: csrf
  };

  /* ------------------------------------------------------------------------
     Initialise
     ------------------------------------------------------------------------ */
  function init() {
    initAos();
    initSmoothScroll();
    initSwipers();
    scheduleAosRefresh();
    initParallax();
    initProductPage();

    // Make sure the drawer matches the latest server-side state
    renderDrawer();
    onScrollUI();

    // Seed initial cart if markup was rendered with server state
    if (progressEl) progressEl.style.transform = 'scaleX(0)';

    window.addEventListener('pageshow', function () {
      // Restore state when navigating back from bfcache
      hidePreloader();
      requestScrollUI();
    });

    window.addEventListener('load', function () {
      if (window.ScrollTrigger) {
        try {
          window.ScrollTrigger.refresh();
        } catch (e) {
          /* ignore */
        }
      }
    });

    // Popstate from bfcache cart state
    window.addEventListener('pageshow', function (ev) {
      if (ev.persisted) {
        renderDrawer();
        renderCartPage();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Reveal the page as soon as assets are ready (with a safety timeout)
  if (reduceMotion) {
    revealSite();
  } else {
    if (document.readyState === 'complete') revealSite();
    else window.addEventListener('load', revealSite);
    setTimeout(revealSite, 1500);
  }
})();
