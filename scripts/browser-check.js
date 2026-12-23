/* Headless Chrome end-to-end check via the DevTools protocol (no external deps).
 *
 * Usage:  start the server (`npm start`) against a seeded database, then run
 *         `npm run test:e2e`  (override the browser with CHROME_PATH if needed).
 *
 * Note: the checkout flow places a demo order and registers/logs in a
 * "Browser Tester" customer. Run `npm run seed:fresh` afterwards for a clean DB.
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const PORT = 9333;
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe') : null,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
const CHROME = CHROME_CANDIDATES.find((p) => fs.existsSync(p)) || CHROME_CANDIDATES[1];
const SHOTS = path.join(os.tmpdir(), 'rifayi-e2e-shots');
fs.mkdirSync(SHOTS, { recursive: true });
const PROFILE = path.join(os.tmpdir(), 'rifayi-e2e-profile-' + Date.now());

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RUPEE = '\u20B9';

const results = { pass: 0, fail: 0, failures: [] };
function check(name, cond, detail) {
  if (cond) {
    results.pass++;
    console.log('  ok   ' + name);
  } else {
    results.fail++;
    const msg = name + (detail !== undefined ? '  -> ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400) : '');
    results.failures.push(msg);
    console.log('  FAIL ' + msg);
  }
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.waiters = [];
    this.listeners = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', (e) => reject(new Error('ws error')));
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
        return;
      }
      if (msg.method) {
        this.listeners.forEach((fn) => fn(msg));
        for (let i = this.waiters.length - 1; i >= 0; i--) {
          const w = this.waiters[i];
          if (w.method === msg.method && (!w.filter || w.filter(msg.params))) {
            this.waiters.splice(i, 1);
            w.resolve(msg.params);
          }
        }
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  waitEvent(method, filter, timeout = 20000) {
    return new Promise((resolve, reject) => {
      const w = { method, filter, resolve };
      this.waiters.push(w);
      setTimeout(() => {
        const i = this.waiters.indexOf(w);
        if (i > -1) {
          this.waiters.splice(i, 1);
          reject(new Error('timeout waiting for ' + method));
        }
      }, timeout);
    });
  }
  async eval(expression, awaitPromise = true) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error('eval error: ' + JSON.stringify(r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result.value;
  }
  async navigate(url, settle = 1900) {
    const loaded = this.waitEvent('Page.loadEventFired', null, 30000).catch(() => null);
    await this.send('Page.navigate', { url });
    await loaded;
    await sleep(settle);
  }
  async shot(name, fullPage = false) {
    let params = { format: 'png' };
    if (fullPage) {
      const m = await this.send('Page.getLayoutMetrics');
      const cs = m.cssContentSize || m.contentSize;
      params = { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: Math.min(cs.width, 1600), height: Math.min(cs.height, 12000), scale: 1 } };
    }
    const r = await this.send('Page.captureScreenshot', params);
    const file = path.join(SHOTS, name + '.png');
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    return file;
  }
  async metrics(width, height, mobile = false) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await this.send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  }
}

async function waitFor(cdp, expr, timeout = 9000, interval = 250) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const v = await cdp.eval(expr);
      if (v) return v;
    } catch (e) {
      /* keep polling */
    }
    await sleep(interval);
  }
  return false;
}

async function main() {
  fs.rmSync(PROFILE, { recursive: true, force: true });
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--remote-debugging-port=' + PORT,
      '--user-data-dir=' + PROFILE,
      '--window-size=1440,1000',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-features=Translate,MediaRouter',
      '--autoplay-policy=no-user-gesture-required',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let target = null;
  for (let i = 0; i < 40; i++) {
    await sleep(300);
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
      if (target) break;
    } catch (e) {
      /* not up yet */
    }
  }
  if (!target) throw new Error('Chrome DevTools endpoint did not start');

  const cdp = new CDP(target.webSocketDebuggerUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Network.enable');
  await cdp.metrics(1440, 900, false);

  const consoleErrors = [];
  const failedRequests = [];
  cdp.listeners.push((msg) => {
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      consoleErrors.push('EXCEPTION: ' + (d.exception && d.exception.description ? d.exception.description.split('\n')[0] : d.text) + ' @ ' + (d.url || '') + ':' + d.lineNumber);
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push('console.error: ' + msg.params.args.map((a) => a.value || a.description || '').join(' ').slice(0, 300));
    } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      // Navigating to a non-existent URL legitimately logs a 404 for the document itself
      if (/\/this-page-does-not-exist$/.test(msg.params.entry.url || '') && /404/.test(msg.params.entry.text || '')) return;
      consoleErrors.push('log: ' + msg.params.entry.text + ' ' + (msg.params.entry.url || ''));
    } else if (msg.method === 'Network.loadingFailed' && !msg.params.canceled) {
      failedRequests.push(msg.params.errorText + ' ' + (msg.params.type || ''));
    }
  });

  try {
    /* ============================ HOME ============================ */
    console.log('\n1. Home page (desktop 1440x900)');
    await cdp.navigate(BASE + '/', 2200);
    let s = await cdp.eval(`(() => {
      const q = (x) => document.querySelector(x);
      const cs = (el) => el ? getComputedStyle(el) : null;
      const pre = q('#preloader');
      return {
        theme: document.documentElement.getAttribute('data-bs-theme'),
        title: document.title,
        preDone: pre ? pre.classList.contains('is-done') : null,
        preVis: pre ? cs(pre).visibility : null,
        preTransform: pre ? cs(pre).transform : null,
        heroReady: q('.hero') ? q('.hero').classList.contains('is-ready') : null,
        heroLines: [...document.querySelectorAll('.hero__title .line > span')].map(el => cs(el).opacity + '|' + cs(el).transform),
        heroFade: [...document.querySelectorAll('.hero [data-hero-fade]')].map(el => cs(el).opacity + '/' + cs(el).visibility),
        heroImgs: [...document.querySelectorAll('.hero__img')].map(el => cs(el).opacity + '/' + cs(el).visibility + '/' + cs(el).transform),
        heroImgScale: [...document.querySelectorAll('.hero__img img')].map(el => cs(el).transform + '/' + (el.complete && el.naturalWidth)),
        swiperArrivals: q('#newArrivalsSwiper') ? q('#newArrivalsSwiper').className : null,
        swiperTesti: q('#testimonialsSwiper') ? q('#testimonialsSwiper').className : null,
        swiperSlides: document.querySelectorAll('#newArrivalsSwiper .swiper-slide').length,
        swiperInit: document.querySelectorAll('.swiper-initialized').length,
        aosInitCount: document.querySelectorAll('[data-aos].aos-init').length,
        aosTotal: document.querySelectorAll('[data-aos]').length,
        aosAnimate: document.querySelectorAll('.aos-animate').length,
        libs: { gsap: typeof window.gsap, st: typeof window.ScrollTrigger, swiper: typeof window.Swiper, aos: typeof window.AOS, lenis: typeof window.Lenis, bs: typeof window.bootstrap },
        rifayi: typeof window.Rifayi,
        badgeEmpty: q('#cartCountBadge') ? q('#cartCountBadge').classList.contains('is-empty') : null,
        fontHead: cs(q('.hero__title')).fontFamily,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        navLinks: document.querySelectorAll('#siteNav .nav-link').length,
        htmlClass: document.documentElement.className.slice(0, 120),
        bodyBg: cs(document.body).backgroundColor,
        bodyColor: cs(document.body).color,
        marqueeExists: !!q('.marquee'),
      };
    })()`);
    console.log('  state:', JSON.stringify(s));
    check('page title', /RIFAYI/.test(s.title || ''), s.title);
    check('preloader hidden after load', s.preDone === true && (s.preVis === 'hidden' || /matrix.*0/.test(s.preTransform || '')), { preDone: s.preDone, preVis: s.preVis });
    check('hero is-ready', s.heroReady === true);
    check('hero title lines visible', s.heroLines.every((v) => v.startsWith('1|') || v.startsWith('1/') || parseFloat(v) > 0.98), s.heroLines);
    check('hero fades visible', s.heroFade.length > 0 && s.heroFade.every((v) => v.startsWith('1/visible')), s.heroFade);
    check('hero images visible', s.heroImgs.length > 0 && s.heroImgs.every((v) => v.startsWith('1/visible')), s.heroImgs);
    check('hero images loaded & zoomed-out (scale 1)', s.heroImgScale.every((v) => /^matrix\(1, 0, 0, 1/.test(v) && parseFloat(v.split('/')[1]) > 0), s.heroImgScale);
    check('all libs loaded from CDN', s.libs.gsap === 'object' && s.libs.st === 'function' && s.libs.swiper === 'function' && s.libs.aos === 'object' && s.libs.lenis === 'function' && s.libs.bs === 'object', s.libs);
    check('window.Rifayi exposed', s.rifayi === 'object');
    check('AOS initialised on [data-aos] elements', s.aosInitCount > 0 && s.aosInitCount === s.aosTotal, { init: s.aosInitCount, total: s.aosTotal });
    check('Swiper sliders initialised', /swiper-initialized/.test(s.swiperArrivals || '') && /swiper-initialized/.test(s.swiperTesti || ''), { a: s.swiperArrivals, t: s.swiperTesti });
    check('new arrivals slider has slides', s.swiperSlides > 0, s.swiperSlides);
    check('cart badge empty by default', s.badgeEmpty === true);
    check('no horizontal overflow on home (desktop)', s.overflowX <= 1, s.overflowX);
    check('Playfair Display font applied', /Playfair Display/.test(s.fontHead), s.fontHead);
    check('theme defaults to light', s.theme === 'light', s.theme);
    await cdp.shot('01-home-desktop-top');

    // Scroll through the whole page to trigger reveals
    const scrollInfo = await cdp.eval(`(async () => {
      const h = document.documentElement.scrollHeight;
      const step = Math.round(window.innerHeight * 0.75);
      for (let y = 0; y <= h; y += step) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); }
      window.scrollTo(0, h);
      await new Promise(r => setTimeout(r, 700));
      const bottom = { backToTopVisible: document.getElementById('backToTop').classList.contains('is-visible'), navScrolled: document.getElementById('siteNav').classList.contains('is-scrolled') };
      window.scrollTo(0, 0);
      await new Promise(r => setTimeout(r, 600));
      return {
        height: h,
        bottom,
        aosAnimate: document.querySelectorAll('.aos-animate').length,
        aosTotal: document.querySelectorAll('[data-aos]').length,
        aosHiddenInView: [...document.querySelectorAll('[data-aos]')].filter(el => { const r = el.getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0 && getComputedStyle(el).opacity === '0'; }).length,
      };
    })()`);
    console.log('  scroll:', JSON.stringify(scrollInfo));
    check('AOS reveals fire when scrolled into view', scrollInfo.aosAnimate >= Math.max(1, Math.floor(scrollInfo.aosTotal * 0.85)), scrollInfo);
    check('no AOS elements stuck hidden after scroll-through', scrollInfo.aosHiddenInView === 0, scrollInfo.aosHiddenInView);
    check('back-to-top becomes visible when scrolled', scrollInfo.bottom.backToTopVisible === true, scrollInfo.bottom);
    check('navbar gets is-scrolled state', scrollInfo.bottom.navScrolled === true, scrollInfo.bottom);
    await cdp.shot('02-home-desktop-full', true);

    /* ============================ THEME ============================ */
    console.log('\n2. Theme toggle (dark mode)');
    let t = await cdp.eval(`(() => { const btn = document.querySelector('.site-nav [data-theme-toggle]') || document.querySelector('[data-theme-toggle]'); btn.click(); return true; })()`);
    await sleep(500);
    t = await cdp.eval(`({ theme: document.documentElement.getAttribute('data-bs-theme'), ls: localStorage.getItem('rifayi_theme'), cookie: document.cookie, bg: getComputedStyle(document.body).backgroundColor, color: getComputedStyle(document.body).color, pressed: (document.querySelector('.site-nav [data-theme-toggle]')||document.querySelector('[data-theme-toggle]')).getAttribute('aria-pressed') })`);
    console.log('  dark:', JSON.stringify(t));
    check('theme toggles to dark', t.theme === 'dark' && t.ls === 'dark' && /rifayi_theme=dark/.test(t.cookie) && t.pressed === 'true', t);
    check('dark palette applied to body', t.bg !== 'rgb(245, 241, 234)' && t.color !== 'rgb(26, 26, 26)', { bg: t.bg, color: t.color });
    await cdp.shot('03-home-desktop-dark');
    await cdp.navigate(BASE + '/', 1700);
    const persisted = await cdp.eval(`({ theme: document.documentElement.getAttribute('data-bs-theme'), bg: getComputedStyle(document.body).backgroundColor })`);
    check('dark theme persists after reload', persisted.theme === 'dark', persisted);
    await cdp.eval(`document.querySelector('.site-nav [data-theme-toggle]').click()`);
    await sleep(400);
    const backLight = await cdp.eval(`document.documentElement.getAttribute('data-bs-theme')`);
    check('theme toggles back to light', backLight === 'light', backLight);

    /* ============================ SEARCH ============================ */
    console.log('\n3. Search overlay');
    await cdp.eval(`document.querySelector('[data-search-open]').click()`);
    await sleep(500);
    let so = await cdp.eval(`({ open: document.getElementById('searchOverlay').classList.contains('is-open'), bodyLocked: document.body.classList.contains('no-scroll'), focused: document.activeElement && document.activeElement.id })`);
    check('search overlay opens + locks scroll + focuses input', so.open && so.bodyLocked && so.focused === 'searchInput', so);
    await cdp.eval(`(() => { const i = document.getElementById('searchInput'); i.value = 'shirt'; i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    const gotResults = await waitFor(cdp, `document.querySelectorAll('#searchResults .search-result').length > 0`, 6000);
    so = await cdp.eval(`({ count: document.querySelectorAll('#searchResults .search-result').length, firstHref: (document.querySelector('#searchResults .search-result') || {}).getAttribute ? document.querySelector('#searchResults .search-result').getAttribute('href') : null, suggestHidden: document.getElementById('searchSuggest').classList.contains('d-none'), all: !!document.querySelector('#searchResults .search-results__all') })`);
    check('live search shows results from /api/search', !!gotResults && so.count > 0 && /^\/shop\//.test(so.firstHref || '') && so.suggestHidden && so.all, so);
    await cdp.shot('04-search-overlay');
    await cdp.eval(`document.querySelector('[data-search-close]').click()`);
    await sleep(400);
    so = await cdp.eval(`({ open: document.getElementById('searchOverlay').classList.contains('is-open'), bodyLocked: document.body.classList.contains('no-scroll') })`);
    check('search overlay closes & unlocks scroll', !so.open && !so.bodyLocked, so);

    /* ============================ PRODUCT + CART ============================ */
    console.log('\n4. Product page → add to bag → drawer');
    await cdp.navigate(BASE + '/shop/oxford-button-down-shirt', 1900);
    let p = await cdp.eval(`(() => {
      const q = x => document.querySelector(x);
      return {
        title: document.title,
        thumbs: document.querySelectorAll('[data-gallery-thumb]').length,
        activeThumb: q('.product-thumb.is-active') ? q('.product-thumb.is-active').getAttribute('data-gallery-thumb') : null,
        sizes: [...document.querySelectorAll('#sizeOptions input[name="size"]')].map(i => i.value + ':' + i.dataset.stock + (i.disabled ? ':dis' : '')),
        checkedSize: (q('#sizeOptions input[name="size"]:checked') || {}).value || null,
        colors: [...document.querySelectorAll('input[name="color"]')].map(i => i.value),
        qty: q('#qtyInput') ? q('#qtyInput').value + ' max=' + q('#qtyInput').max : null,
        stockLabel: q('#sizeStockLabel') ? q('#sizeStockLabel').textContent.trim() : null,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        thumbsVisible: [...document.querySelectorAll('.product-thumb')].every(t => t.getBoundingClientRect().width > 0),
      };
    })()`);
    console.log('  product:', JSON.stringify(p));
    check('product page renders options', p.thumbs >= 1 && p.sizes.length > 0 && p.checkedSize && p.colors.length > 0, p);
    check('product page gallery has main + thumbs', p.thumbs >= 1 && p.activeThumb === '0', p);
    check('stock label shown', /In stock|Only \d+ left/.test(p.stockLabel || ''), p.stockLabel);
    check('no horizontal overflow on product (desktop)', p.overflowX <= 1, p.overflowX);
    await cdp.shot('05-product-desktop');

    // Interactions: gallery thumb, color, size, qty stepper
    if (p.thumbs > 1) {
      await cdp.eval(`document.querySelectorAll('[data-gallery-thumb]')[1].click()`);
      await sleep(500);
      const g = await cdp.eval(`({ active: document.querySelector('.product-thumb.is-active').getAttribute('data-gallery-thumb'), src: document.getElementById('galleryMain').getAttribute('src') })`);
      check('gallery thumb click swaps main image', g.active === '1' && g.src === (await cdp.eval(`document.querySelectorAll('[data-gallery-thumb]')[1].getAttribute('data-src')`)), g);
    }
    await cdp.eval(`(() => {
      const colors = [...document.querySelectorAll('input[name="color"]')]; if (colors[1]) { colors[1].click(); }
      const sizes = [...document.querySelectorAll('#sizeOptions input[name="size"]')].filter(i => !i.disabled && i.dataset.stock >= 3); if (sizes[1]) sizes[1].click();
      return true;
    })()`);
    await sleep(250);
    let sel = await cdp.eval(`({ color: document.getElementById('colorLabel').textContent.trim(), checkedColor: (document.querySelector('input[name="color"]:checked')||{}).value, size: (document.querySelector('#sizeOptions input[name="size"]:checked')||{}).value, stockLabel: document.getElementById('sizeStockLabel').textContent.trim(), qtyMax: document.getElementById('qtyInput').max })`);
    check('colour selection updates label', sel.checkedColor === sel.color, sel);
    check('size selection updates stock label & qty max', !!sel.size && /In stock|Only \d+ left/.test(sel.stockLabel) && Number(sel.qtyMax) >= 3, sel);

    await cdp.eval(`document.querySelector('[data-qty-step="1"]').click()`);
    await sleep(150);
    let qv = await cdp.eval(`document.getElementById('qtyInput').value`);
    check('qty stepper increments', qv === '2', qv);

    // Hover zoom class check (synthetic mouseenter)
    const zoom = await cdp.eval(`(() => { const fig = document.getElementById('productMainImg'); fig.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); fig.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true })); return true; })()`);
    await sleep(200);

    // Click Add to bag (real click via JS triggers submit? button type=submit inside form; el.click() submits form → submit listener → preventDefault → AJAX)
    await cdp.eval(`document.getElementById('addToBagBtn').click()`);
    const drawerOpened = await waitFor(cdp, `document.getElementById('cartDrawer').classList.contains('is-open') && document.querySelectorAll('#cartDrawerBody .cart-item').length === 1`, 7000);
    let dr = await cdp.eval(`(() => {
      const q = x => document.querySelector(x);
      return {
        open: q('#cartDrawer').classList.contains('is-open'),
        overlay: q('#drawerOverlay').classList.contains('is-open'),
        bodyLocked: document.body.classList.contains('no-scroll'),
        items: document.querySelectorAll('#cartDrawerBody .cart-item').length,
        qty: q('#cartDrawerBody .cart-item .qty-val') ? q('#cartDrawerBody .cart-item .qty-val').textContent : null,
        badge: q('#cartCountBadge').textContent.trim(),
        badgeEmpty: q('#cartCountBadge').classList.contains('is-empty'),
        drawerCount: q('#cartDrawerCount').textContent.trim(),
        footTotal: q('#cartDrawerFoot .summary-total strong') ? q('#cartDrawerFoot .summary-total strong').textContent : null,
        shipText: q('#cartDrawerShip') ? q('#cartDrawerShip').textContent.replace(/\\s+/g, ' ').trim() : null,
        shipFill: q('#cartDrawerShip .ship-progress__fill') ? q('#cartDrawerShip .ship-progress__fill').style.width : null,
        toast: q('#toastStack .toast-lux') ? q('#toastStack .toast-lux').textContent.trim().slice(0, 80) : null,
        itemName: q('#cartDrawerBody .cart-item__name') ? q('#cartDrawerBody .cart-item__name').textContent.trim() : null,
      };
    })()`);
    console.log('  drawer:', JSON.stringify(dr));
    check('Add to bag opens drawer with item (qty 2)', !!drawerOpened && dr.open && dr.overlay && dr.bodyLocked && dr.items === 1 && dr.qty === '2' && dr.itemName === 'Oxford Button-Down Shirt', dr);
    check('cart badge + drawer count updated', dr.badge === '2' && !dr.badgeEmpty && dr.drawerCount === '2 items', { badge: dr.badge, c: dr.drawerCount });
    check('drawer shows totals & shipping progress', new RegExp('^' + RUPEE + '\\d').test(dr.footTotal || '') && !!dr.shipFill, { total: dr.footTotal, ship: dr.shipText, fill: dr.shipFill });
    await cdp.shot('06-cart-drawer');

    // Increment inside drawer
    await cdp.eval(`document.querySelector('#cartDrawerBody [data-cart-inc]').click()`);
    const incOk = await waitFor(cdp, `document.querySelector('#cartDrawerBody .cart-item .qty-val') && document.querySelector('#cartDrawerBody .cart-item .qty-val').textContent.trim() === '3'`, 5000);
    dr = await cdp.eval(`({ qty: document.querySelector('#cartDrawerBody .cart-item .qty-val').textContent.trim(), badge: document.getElementById('cartCountBadge').textContent.trim(), total: document.querySelector('#cartDrawerFoot .summary-total strong').textContent })`);
    check('drawer + button updates quantity & totals', !!incOk && dr.qty === '3' && dr.badge === '3', dr);
    // Free shipping state on 3 × 2499 = 7497
    const shipTxt = await cdp.eval(`document.getElementById('cartDrawerShip').textContent.replace(/\\s+/g, ' ').trim()`);
    check('free shipping unlocked message at ≥ threshold', /unlocked free shipping/i.test(shipTxt), shipTxt);

    // Close with Escape
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await sleep(500);
    dr = await cdp.eval(`({ open: document.getElementById('cartDrawer').classList.contains('is-open'), locked: document.body.classList.contains('no-scroll'), hidden: document.getElementById('cartDrawer').getAttribute('aria-hidden') })`);
    check('Escape closes drawer + unlocks scroll', !dr.open && !dr.locked, dr);

    /* ============================ CART PAGE ============================ */
    console.log('\n5. Cart page: coupon apply, quantity, remove');
    await cdp.navigate(BASE + '/cart', 1900);
    let cp = await cdp.eval(`({ items: document.querySelectorAll('#cartPageItems .cart-page-item').length, qty: (document.querySelector('#cartPageItems .qty-val') || {}).textContent, count: document.getElementById('cartPageCount').textContent.trim(), total: (document.querySelector('#cartSummaryBox .summary-total strong') || {}).textContent, offers: document.querySelectorAll('#cartSummaryBox [data-coupon-fill]').length, overflowX: document.documentElement.scrollWidth - window.innerWidth })`);
    check('cart page lists item from session', cp.items === 1 && cp.qty === '3' && cp.count === '3 items' && cp.offers === 3, cp);
    check('no horizontal overflow on cart (desktop)', cp.overflowX <= 1, cp.overflowX);
    await cdp.eval(`document.querySelector('#cartSummaryBox [data-coupon-fill="WELCOME10"]').click()`);
    const couponOk = await waitFor(cdp, `!!document.querySelector('#cartSummaryBox .coupon-applied') && !!document.querySelector('#cartSummaryBox .summary-row--discount')`, 5000);
    cp = await cdp.eval(`({ applied: (document.querySelector('#cartSummaryBox .coupon-applied') || {}).textContent ? document.querySelector('#cartSummaryBox .coupon-applied').textContent.replace(/\\s+/g, ' ').trim() : null, disc: (document.querySelector('#cartSummaryBox .summary-row--discount strong') || {}).textContent, total: (document.querySelector('#cartSummaryBox .summary-total strong') || {}).textContent, toast: (document.querySelector('#toastStack .toast-lux') || {}).textContent ? document.querySelector('#toastStack .toast-lux').textContent.trim().slice(0, 90) : null })`);
    check('coupon applied via offer chip (discount capped at ₹500)', !!couponOk && /WELCOME10/.test(cp.applied || '') && /500/.test(cp.disc || '') && /6,997/.test(cp.total || ''), cp);
    await cdp.shot('07-cart-page');

    // Decrement to 2, apply FESTIVE20? keep simple: remove coupon then re-apply WELCOME10 via form input
    await cdp.eval(`document.querySelector('#cartSummaryBox [data-coupon-remove]').click()`);
    const removed = await waitFor(cdp, `!!document.querySelector('#couponForm') && !document.querySelector('#cartSummaryBox .coupon-applied')`, 5000);
    check('coupon removal restores form + total', !!removed && (await cdp.eval(`document.querySelector('#cartSummaryBox .summary-total strong').textContent`)) === RUPEE + '7,497', await cdp.eval(`document.querySelector('#cartSummaryBox .summary-total strong').textContent`));

    // Form apply with lowercase
    await cdp.eval(`(() => { const i = document.getElementById('couponInput'); i.value = 'welcome10'; i.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('couponForm').requestSubmit ? document.getElementById('couponForm').requestSubmit() : document.getElementById('couponForm').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); return i.value; })()`);
    const applied2 = await waitFor(cdp, `!!document.querySelector('#cartSummaryBox .coupon-applied')`, 5000);
    check('coupon form submit applies uppercase code', !!applied2, applied2);

    // Decrement via cart page button
    await cdp.eval(`document.querySelector('#cartPageItems [data-cart-dec]').click()`);
    const decOk = await waitFor(cdp, `(document.querySelector('#cartPageItems .qty-val') || {}).textContent === '2'`, 5000);
    cp = await cdp.eval(`({ qty: document.querySelector('#cartPageItems .qty-val').textContent, total: document.querySelector('#cartSummaryBox .summary-total strong').textContent, disc: document.querySelector('#cartSummaryBox .summary-row--discount strong').textContent, badge: document.getElementById('cartCountBadge').textContent.trim() })`);
    check('cart page − button updates qty/discount/total', !!decOk && cp.qty === '2' && cp.badge === '2' && /4,498/.test(cp.total || ''), cp);

    /* ============================ CHECKOUT ============================ */
    console.log('\n6. Checkout (demo payment)');
    await cdp.eval(`document.querySelector('#cartSummaryBox a[href="/checkout"]').click()`);
    await sleep(1800);
    let chk = await cdp.eval(`({ path: location.pathname, form: !!document.getElementById('checkoutForm'), chunks: document.getElementById('checkoutSummary') ? document.getElementById('checkoutSummary').textContent.replace(/\\s+/g, ' ').trim().slice(0, 200) : null, total: (document.querySelector('[data-checkout-total]') || {}).textContent, overflowX: document.documentElement.scrollWidth - window.innerWidth })`);
    console.log('  checkout:', JSON.stringify(chk));
    check('navigated to /checkout', chk.path === '/checkout' && chk.form === true, chk);
    check('no horizontal overflow on checkout (desktop)', chk.overflowX <= 1, chk.overflowX);

    // Invalid submit: empty form → HTML5 validation blocks + toast
    await cdp.eval(`document.getElementById('placeOrderBtn').click()`);
    await sleep(500);
    let invalid = await cdp.eval(`({ path: location.pathname, invalidCount: document.querySelectorAll('#checkoutForm :invalid').length, toast: (document.querySelector('#toastStack .toast-lux--error') || {}).textContent || null })`);
    check('empty checkout submit is blocked client-side with toast', invalid.path === '/checkout' && invalid.invalidCount > 0 && /complete the highlighted/i.test(invalid.toast || ''), invalid);

    // Fill the form
    await cdp.eval(`(() => {
      const set = (name, val) => { const el = document.querySelector('#checkoutForm [name="' + name + '"]'); el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
      set('fullName', 'Browser Tester'); set('phone', '98765 43210'); set('email', 'browser.tester@rifayi.test');
      set('line1', '14 Linking Road, Bandra West'); set('line2', 'Near the old post office'); set('city', 'Mumbai'); set('state', 'Maharashtra'); set('pincode', '400050');
      return { phone: document.querySelector('#checkoutForm [name="phone"]').value, pin: document.querySelector('#checkoutForm [name="pincode"]').value, invalid: document.querySelectorAll('#checkoutForm :invalid').length, pay: (document.querySelector('#checkoutForm [name="paymentMethod"]:checked') || {}).value };
    })()`);
    let filled = await cdp.eval(`({ phone: document.querySelector('#checkoutForm [name="phone"]').value, pin: document.querySelector('#checkoutForm [name="pincode"]').value, invalid: document.querySelectorAll('#checkoutForm :invalid').length, pay: (document.querySelector('#checkoutForm [name="paymentMethod"]:checked') || {}).value })`);
    check('form fill + input masks (10-digit phone, 6-digit pin)', filled.phone === '9876543210' && filled.pin === '400050' && filled.invalid === 0 && filled.pay === 'razorpay', filled);

    await cdp.eval(`document.getElementById('placeOrderBtn').click()`);
    const modalShown = await waitFor(cdp, `document.getElementById('demoPayModal').classList.contains('show')`, 7000);
    await sleep(400);
    let mp = await cdp.eval(`({ show: document.getElementById('demoPayModal').classList.contains('show'), amount: document.getElementById('demoPayAmount').textContent, order: document.getElementById('demoPayOrder').textContent, name: document.getElementById('demoPayName').textContent, email: document.getElementById('demoPayEmail').textContent, phone: document.getElementById('demoPayPhone').textContent, btnBusy: document.getElementById('placeOrderBtn').disabled, confirmDisabled: document.getElementById('demoPayConfirm').disabled })`);
    console.log('  modal:', JSON.stringify(mp));
    check('demo payment modal opens with order details', !!modalShown && mp.show && mp.amount === RUPEE + '4,498' && /^RIF-/.test(mp.order) && mp.name === 'Browser Tester' && mp.email === 'browser.tester@rifayi.test' && mp.phone === '9876543210', mp);
    check('place order button disabled while awaiting payment', mp.btnBusy === true && mp.confirmDisabled === false, mp);
    await cdp.shot('08-demo-payment-modal');
    const demoOrderNumber = mp.order;

    await cdp.eval(`document.getElementById('demoPayConfirm').click()`);
    const redirected = await waitFor(cdp, `location.pathname.startsWith('/order/') && location.pathname.endsWith('/success')`, 9000);
    await sleep(1800);
    let success = await cdp.eval(`({ path: location.pathname, title: document.title, text: document.body.innerText.replace(/\\s+/g, ' ').slice(0, 500), hasOrder: document.body.innerText.includes(${JSON.stringify(demoOrderNumber)}), overflowX: document.documentElement.scrollWidth - window.innerWidth, preDone: document.getElementById('preloader') ? document.getElementById('preloader').classList.contains('is-done') : null, loggedOrderLink: !!document.querySelector('a[href^="/orders/RIF-"]') })`);
    console.log('  success:', JSON.stringify({ path: success.path, title: success.title, hasOrder: success.hasOrder, overflowX: success.overflowX, preDone: success.preDone }).slice(0, 400));
    check('demo confirm → redirect to order success page', !!redirected && /^\/order\/RIF-/.test(success.path) && success.path.endsWith('/success'), success.path);
    check('success page shows order number + paid state', success.hasOrder && /(confirmed|paid|thank you|success)/i.test(success.text), success.text.slice(0, 220));
    check('success page preloader done & no overflow', success.preDone === true && success.overflowX <= 1, { preDone: success.preDone, overflowX: success.overflowX });
    await cdp.shot('09-order-success');
    await cdp.shot('10-order-success-full', true);

    // badge cleared after order
    const badgeAfter = await cdp.eval(`({ badge: document.getElementById('cartCountBadge').textContent.trim(), empty: document.getElementById('cartCountBadge').classList.contains('is-empty') })`);
    check('cart badge cleared after order', badgeAfter.empty === true, badgeAfter);

    /* ============================ SHOP AJAX ============================ */
    console.log('\n7. Shop: AJAX sort, filters, pagination');
    await cdp.navigate(BASE + '/shop', 1900);
    await cdp.eval(`window.__rifayiMarker = 'alive'; true`);
    let shopState = await cdp.eval(`({ cards: document.querySelectorAll('#shopResults .product-card').length, sort: (document.querySelector('[data-sort-select]') || {}).value, pager: document.querySelectorAll('#shopResultsInner .pagination a, #shopResultsInner .page-link').length, overflowX: document.documentElement.scrollWidth - window.innerWidth, filterBtnVisible: getComputedStyle(document.querySelector('[data-filter-open]')).display })`);
    console.log('  shop:', JSON.stringify(shopState));
    check('shop renders cards + sort control', shopState.cards > 0 && !!shopState.sort, shopState);
    check('no horizontal overflow on shop (desktop)', shopState.overflowX <= 1, shopState.overflowX);
    await cdp.shot('11-shop-desktop');

    const firstPriceText = `document.querySelector('#shopResults .product-card .price') ? document.querySelector('#shopResults .product-card .price').textContent : ''`;
    await cdp.eval(`(() => { const s = document.querySelector('[data-sort-select]'); s.value = 'price-asc'; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    const sorted = await waitFor(cdp, `location.search.includes('sort=price-asc') && window.__rifayiMarker === 'alive'`, 6000);
    await sleep(900);
    let afterSort = await cdp.eval(`(() => {
      const prices = [...document.querySelectorAll('#shopResults .product-card .price')].map(e => Number(e.textContent.replace(/[^0-9]/g, '')));
      const asc = prices.every((v, i) => i === 0 || prices[i-1] <= v);
      return { marker: window.__rifayiMarker, url: location.pathname + location.search, sort: document.querySelector('[data-sort-select]').value, count: prices.length, asc, first: prices[0], last: prices[prices.length - 1], loading: !!document.querySelector('#shopResultsInner.is-loading') };
    })()`);
    console.log('  sort:', JSON.stringify(afterSort));
    check('sort change loads via AJAX + updates history (no reload)', !!sorted && afterSort.marker === 'alive' && afterSort.url.includes('sort=price-asc') && afterSort.asc && afterSort.first > 0, afterSort);

    // Category filter via sidebar radio/form
    const catFilter = await cdp.eval(`(() => {
      const form = document.getElementById('filterForm');
      const catInputs = [...form.querySelectorAll('input[name="category"]')];
      const target = catInputs.find(i => i.value && i.value !== 'all');
      if (!target) return { ok: false, n: catInputs.length };
      target.checked = true;
      target.dispatchEvent(new Event('change', { bubbles: true }));
      return { ok: true, value: target.value };
    })()`);
    if (catFilter.ok) {
      const filtered = await waitFor(cdp, `location.search.includes(${JSON.stringify('category=' + catFilter.value)}) && window.__rifayiMarker === 'alive'`, 6000);
      await sleep(900);
      const filterState = await cdp.eval(`({ marker: window.__rifayiMarker, url: location.pathname + location.search, chips: document.querySelectorAll('.active-chip').length, cards: document.querySelectorAll('#shopResults .product-card').length })`);
      check('category filter applies via AJAX', !!filtered && filterState.marker === 'alive' && filterState.url.includes('category=' + catFilter.value) && filterState.chips > 0 && filterState.cards > 0, { filterState, catFilter });
    } else {
      check('category filter radios available in sidebar', false, catFilter);
    }

    // Pagination click (if any)
    const pagerHref = await cdp.eval(`(() => { const a = document.querySelector('#shopResultsInner .pagination a[data-shop-link], #shopResultsInner .page-link[data-shop-link], #shopResultsInner .pagination a'); return a ? a.getAttribute('href') : null; })()`);
    if (pagerHref) {
      await cdp.eval(`(() => { const a = document.querySelector('#shopResultsInner .pagination a[data-shop-link], #shopResultsInner .page-link[data-shop-link], #shopResultsInner .pagination a'); a.click(); return true; })()`);
      await sleep(1400);
      const pg = await cdp.eval(`({ marker: window.__rifayiMarker, url: location.pathname + location.search, cards: document.querySelectorAll('#shopResults .product-card').length })`);
      check('pagination link loads next page via AJAX', pg.marker === 'alive' && pg.url !== '/shop' && pg.url.includes('page=2') && pg.cards > 0, { pagerHref, pg });
    } else {
      console.log('  (no pagination link found in current filtered view)');
    }

    // Clear all chips → back to full grid
    const chipHref = await cdp.eval(`(() => { const a = [...document.querySelectorAll('.active-chip')].find(x => /Clear all/.test(x.textContent)); return a ? a.getAttribute('href') : null; })()`);
    if (chipHref) {
      await cdp.eval(`[...document.querySelectorAll('.active-chip')].find(x => /Clear all/.test(x.textContent)).click()`);
      await waitFor(cdp, `location.pathname === '/shop' && location.search === ''`, 6000);
      await sleep(800);
      const cleared = await cdp.eval(`({ marker: window.__rifayiMarker, url: location.pathname + location.search, sort: (document.querySelector('[data-sort-select]') || {}).value, sortHidden: (document.getElementById('filterSort') || {}).value, checkedCat: (document.querySelector('#filterForm input[name="category"]:checked') || {}).value, checkedSize: (document.querySelector('#filterForm input[name="size"]:checked') || {}).value, q: document.querySelector('#filterForm input[name="q"]'), tag: document.querySelector('#filterForm input[name="tag"]'), min: (document.querySelector('#filterForm input[name="min"]') || {}).value, cards: document.querySelectorAll('#shopResults .product-card').length })`);
      check('Clear all chip resets URL, sidebar form and results', cleared.marker === 'alive' && cleared.url === '/shop' && cleared.checkedCat === '' && cleared.sort === 'new' && cleared.q === null && cleared.tag === null && cleared.cards > 0, cleared);
    }

    // Back button (popstate)
    await cdp.eval(`history.back()`);
    await sleep(1400);
    const backed = await cdp.eval(`({ marker: window.__rifayiMarker, url: location.pathname + location.search, cards: document.querySelectorAll('#shopResults .product-card').length, checkedCat: (document.querySelector('#filterForm input[name="category"]:checked') || {}).value, sort: (document.querySelector('[data-sort-select]') || {}).value, sortHidden: (document.getElementById('filterSort') || {}).value })`);
    check('browser back restores previous shop results via AJAX', backed.marker === 'alive' && backed.url.includes('category=') && backed.cards > 0, backed);
    check('browser back also re-syncs sidebar form + sort', backed.checkedCat === catFilter.value && backed.sort === 'price-asc' && backed.sortHidden === 'price-asc', backed);

    /* ============================ MOBILE ============================ */
    console.log('\n8. Responsive checks (mobile 390x844)');
    await cdp.metrics(390, 844, true);
    const mobilePages = [
      ['/', 'home'],
      ['/shop', 'shop'],
      ['/shop/oxford-button-down-shirt', 'product'],
      ['/cart', 'cart'],
      ['/pages/about', 'content'],
      ['/login', 'login'],
      ['/pages/shipping', 'shipping'],
    ];
    for (const [url, label] of mobilePages) {
      await cdp.navigate(BASE + url, 1900);
      const m = await cdp.eval(`(() => {
        const wide = [...document.querySelectorAll('body *')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > window.innerWidth + 2 && getComputedStyle(el).position !== 'fixed' && !el.closest('.swiper-wrapper, .marquee__track, .product-rail, .cart-drawer, .shop-sidebar, .offcanvas, .search-overlay, .site-mobile-menu'); }).slice(0, 4).map(el => el.tagName + '.' + String(el.className).slice(0, 40) + ' r=' + Math.round(el.getBoundingClientRect().right));
        return { scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, wide, preDone: document.getElementById('preloader') ? document.getElementById('preloader').classList.contains('is-done') : null, navToggle: document.querySelector('.nav-toggle') ? getComputedStyle(document.querySelector('.nav-toggle')).display : null };
      })()`);
      check(`mobile ${label}: no horizontal overflow`, m.scrollW <= m.innerW + 1, m);
      if (label === 'home') {
        check('mobile home: hamburger toggle visible + preloader done', m.navToggle !== 'none' && m.preDone === true, { nav: m.navToggle, pre: m.preDone });
        await cdp.shot('12-mobile-home');
      }
      if (label === 'product') await cdp.shot('13-mobile-product');
      if (label === 'shop') await cdp.shot('14-mobile-shop');
    }

    // Mobile filter drawer on /shop
    await cdp.navigate(BASE + '/shop', 1800);
    await cdp.eval(`document.querySelector('[data-filter-open]').click()`);
    await sleep(700);
    const mf = await cdp.eval(`({ sidebarOpen: document.getElementById('shopSidebar').classList.contains('is-open'), overlayOpen: document.getElementById('filterOverlay') ? document.getElementById('filterOverlay').classList.contains('is-open') : null, locked: document.body.classList.contains('no-scroll'), sidebarRect: (() => { const r = document.getElementById('shopSidebar').getBoundingClientRect(); return { l: Math.round(r.left), w: Math.round(r.width) }; })() })`);
    check('mobile filter drawer opens', mf.sidebarOpen && mf.overlayOpen && mf.locked && mf.sidebarRect.l >= -1, mf);
    await cdp.shot('15-mobile-filter-drawer');
    await cdp.eval(`document.querySelector('[data-filter-close]').click()`);
    await sleep(500);
    const mfc = await cdp.eval(`({ sidebarOpen: document.getElementById('shopSidebar').classList.contains('is-open'), locked: document.body.classList.contains('no-scroll') })`);
    check('mobile filter drawer closes', !mfc.sidebarOpen && !mfc.locked, mfc);

    // Mobile menu offcanvas (Bootstrap)
    await cdp.navigate(BASE + '/', 1800);
    await cdp.eval(`document.querySelector('.nav-toggle').click()`);
    await sleep(700);
    let menu = await cdp.eval(`({ offcanvas: !!document.querySelector('.offcanvas.show'), navLinks: document.querySelectorAll('.offcanvas.show .nav-link, .offcanvas.show a').length })`);
    check('mobile menu offcanvas opens', menu.offcanvas === true && menu.navLinks > 0, menu);
    await cdp.shot('16-mobile-menu');
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await sleep(500);

    // Mobile cart: add to bag from product page through drawer
    await cdp.navigate(BASE + '/shop/oxford-button-down-shirt', 1800);
    await cdp.eval(`(() => { const s = [...document.querySelectorAll('#sizeOptions input[name="size"]')].find(i => !i.disabled); if (s) s.click(); return true; })()`);
    await sleep(150);
    await cdp.eval(`document.getElementById('addToBagBtn').click()`);
    const mDrawer = await waitFor(cdp, `document.getElementById('cartDrawer').classList.contains('is-open') && document.querySelectorAll('#cartDrawerBody .cart-item').length === 1`, 7000);
    let md = await cdp.eval(`({ open: document.getElementById('cartDrawer').classList.contains('is-open'), w: Math.round(document.getElementById('cartDrawer').getBoundingClientRect().width), innerW: window.innerWidth, overflow: document.documentElement.scrollWidth - window.innerWidth })`);
    check('mobile: add to bag opens drawer fitting viewport', !!mDrawer && md.open && md.w <= md.innerW, md);
    await cdp.shot('17-mobile-cart-drawer');
    await cdp.eval(`document.querySelector('[data-drawer-close]').click()`);
    await sleep(400);

    /* ============================ AUTH (browser) ============================ */
    console.log('\n9. Login + admin panel');
    await cdp.metrics(1440, 900, false);
    await cdp.navigate(BASE + '/login', 1800);
    await cdp.eval(`(() => { const set = (n, v) => { const el = document.querySelector('[name="' + n + '"]'); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }; set('email', 'admin@rifayi.com'); set('password', 'Admin@123'); const b = document.querySelector('[data-toggle-pass]'); return { toggleBtn: !!b, passType: document.querySelector('#password').type }; })()`);
    const togglePass = await cdp.eval(`(() => { const b = document.querySelector('[data-toggle-pass]'); if (!b) return null; b.click(); const t1 = document.querySelector('#password').type; b.click(); const t2 = document.querySelector('#password').type; return { t1, t2, icon: b.querySelector('i') ? b.querySelector('i').className : null }; })()`);
    check('password visibility toggle works', togglePass && togglePass.t1 === 'text' && togglePass.t2 === 'password', togglePass);
    await cdp.eval(`document.querySelector('form[action="/login"] button[type="submit"]').click()`);
    const loggedIn = await waitFor(cdp, `location.pathname === '/admin'`, 8000);
    await sleep(1700);
    let adm = await cdp.eval(`({ path: location.pathname, title: document.title, sidebar: !!document.getElementById('adminSidebar'), theme: document.documentElement.getAttribute('data-bs-theme'), links: document.querySelectorAll('#adminSidebar a').length, overflowX: document.documentElement.scrollWidth - window.innerWidth, active: (document.querySelector('#adminSidebar a.active') || {}).textContent ? document.querySelector('#adminSidebar a.active').textContent.replace(/\\s+/g, ' ').trim().slice(0, 40) : null, charts: document.querySelectorAll('#adminSidebar ~ *, .admin-main svg, .admin-main canvas').length })`);
    console.log('  admin:', JSON.stringify(adm));
    check('admin login redirects to /admin dashboard', !!loggedIn && adm.path === '/admin' && adm.sidebar && adm.links >= 8, adm);
    check('admin dashboard has no horizontal overflow (desktop)', adm.overflowX <= 1, adm.overflowX);
    await cdp.shot('18-admin-dashboard');

    const adminPages = [
      ['/admin/products', 'products'],
      ['/admin/products/new', 'product-new'],
      ['/admin/categories', 'categories'],
      ['/admin/orders', 'orders'],
      ['/admin/users', 'users'],
      ['/admin/coupons', 'coupons'],
      ['/admin/subscribers', 'subscribers'],
    ];
    for (const [pth, label] of adminPages) {
      await cdp.navigate(BASE + pth, 1200);
      const ap = await cdp.eval(`({ path: location.pathname, h1: (document.querySelector('.admin-topbar h1, .admin-page-head h1, h1') || {}).textContent ? document.querySelector('h1').textContent.trim().slice(0, 60) : '', overflowX: document.documentElement.scrollWidth - window.innerWidth, content: !!document.querySelector('.admin-main, main'), toast: (document.querySelector('#adminToasts [data-admin-toast]') || {}).textContent || null })`);
      check(`admin page ${label} renders without overflow`, ap.path === pth && ap.content && ap.overflowX <= 1, ap);
      if (label === 'products') await cdp.shot('19-admin-products');
      if (label === 'product-new') {
        // Repeater + coupon JS checks
        const rep = await cdp.eval(`(async () => {
          const wait = (ms) => new Promise(r => setTimeout(r, ms));
          const rows = () => [...document.querySelectorAll('#sizeRows .repeat-row')];
          const cRows = () => [...document.querySelectorAll('#colorRows .repeat-row')];
          const before = rows().length;
          document.getElementById('addSizeBtn').click();
          const after = rows().length;
          const addedValues = [...rows()[after - 1].querySelectorAll('input')].map(i => i.value);
          rows()[after - 1].querySelector('[data-remove-row]').click();
          await wait(340);
          const removed = rows().length;
          let guard = 0;
          while (rows().length > 1 && guard++ < 12) { rows()[rows().length - 1].querySelector('[data-remove-row]').click(); await wait(260); }
          const single = rows().length;
          rows()[0].querySelector('input[name="sizeName"]').value = 'TEMP';
          rows()[0].querySelector('[data-remove-row]').click();
          await wait(240);
          const keptRow = rows().length;
          const clearedVal = rows()[0].querySelector('input[name="sizeName"]').value;
          const infoToast = [...document.querySelectorAll('#adminToasts .admin-toast--info')].map(e => e.textContent).join(' ');
          const cBefore = cRows().length;
          document.getElementById('addColorBtn').click();
          const cAfter = cRows().length;
          cRows()[cAfter - 1].querySelector('[data-remove-row]').click();
          await wait(340);
          const cRemoved = cRows().length;
          return { before, after, addedValues, removed, single, keptRow, clearedVal, infoToast, cBefore, cAfter, cRemoved, action: document.getElementById('productForm').getAttribute('action'), stock0: document.querySelector('#sizeRows input[name="sizeStock"]').value };
        })()`);
        check('size repeater: add (blank clone) / remove works', rep.before >= 1 && rep.after === rep.before + 1 && rep.addedValues.length === 2 && rep.addedValues.every((v) => v === '' || v === '0') && rep.removed === rep.before, rep);
        check('size repeater: last row kept (cleared) + info toast', rep.single === 1 && rep.keptRow === 1 && rep.clearedVal === '' && /at least one size row/i.test(rep.infoToast || ''), rep);
        check('colour repeater: add / remove', rep.cBefore === 1 && rep.cAfter === 2 && rep.cRemoved === 1, rep);
        check('product form posts to ?_csrf= endpoint', /\?_csrf=[a-f0-9]+$/.test(rep.action || ''), rep.action);
        await cdp.shot('20-admin-product-new');
      }
      if (label === 'coupons') {
        const cj = await cdp.eval(`(() => {
          const code = document.getElementById('couponCode'); code.value = 'save15 now'; code.dispatchEvent(new Event('input', { bubbles: true }));
          const t = document.getElementById('couponType'); const v = document.getElementById('couponValue');
          const res = { code: code.value };
          t.value = 'flat'; t.dispatchEvent(new Event('change', { bubbles: true }));
          res.flat = { label: document.getElementById('valueLabel').textContent, prefix: document.getElementById('valuePrefix').textContent, max: v.getAttribute('max'), maxDisabled: document.getElementById('couponMax').disabled };
          t.value = 'percentage'; t.dispatchEvent(new Event('change', { bubbles: true }));
          res.pct = { label: document.getElementById('valueLabel').textContent, prefix: document.getElementById('valuePrefix').textContent, max: v.getAttribute('max'), maxDisabled: document.getElementById('couponMax').disabled };
          v.value = '150'; v.dispatchEvent(new Event('input', { bubbles: true })); res.clamped = v.value;
          return res;
        })()`);
        check('coupon form JS: code uppercase, type toggle, 90% clamp', cj.code === 'SAVE15NOW' && cj.flat.prefix === RUPEE && cj.flat.maxDisabled === true && cj.pct.max === '90' && cj.pct.maxDisabled === false && cj.clamped === '90', cj);
      }
    }

    // Admin theme toggle
    await cdp.eval(`document.querySelector('[data-admin-theme-toggle]').click()`);
    await sleep(400);
    const admTheme = await cdp.eval(`({ theme: document.documentElement.getAttribute('data-bs-theme'), ls: localStorage.getItem('rifayi_theme') })`);
    check('admin theme toggle switches to dark', admTheme.theme === 'dark' && admTheme.ls === 'dark', admTheme);
    await cdp.shot('21-admin-dark');
    await cdp.navigate(BASE + '/admin', 1000);
    // Reset theme to light for user's convenience
    await cdp.eval(`(() => { if (document.documentElement.getAttribute('data-bs-theme') === 'dark') document.querySelector('[data-admin-theme-toggle]').click(); return true; })()`);

    // Mobile admin sidebar drawer
    await cdp.metrics(390, 844, true);
    await cdp.navigate(BASE + '/admin/products', 1300);
    const mAdm0 = await cdp.eval(`({ sidebarLeft: Math.round(document.getElementById('adminSidebar').getBoundingClientRect().left), toggleVisible: getComputedStyle(document.getElementById('adminMenuToggle')).display, overflowX: document.documentElement.scrollWidth - window.innerWidth })`);
    await cdp.eval(`document.getElementById('adminMenuToggle').click()`);
    await sleep(500);
    const mAdm = await cdp.eval(`({ open: document.getElementById('adminSidebar').classList.contains('is-open'), backdrop: document.getElementById('adminBackdrop').classList.contains('is-open'), locked: document.body.classList.contains('is-locked'), sidebarLeft: Math.round(document.getElementById('adminSidebar').getBoundingClientRect().left), expanded: document.getElementById('adminMenuToggle').getAttribute('aria-expanded') })`);
    check('mobile admin: sidebar hidden then opens as drawer', mAdm0.sidebarLeft < -50 && mAdm0.toggleVisible !== 'none' && mAdm.open && mAdm.backdrop && mAdm.locked && mAdm.sidebarLeft >= -1 && mAdm.expanded === 'true', { mAdm0, mAdm });
    check('mobile admin: no horizontal overflow', mAdm0.overflowX <= 1, mAdm0.overflowX);
    await cdp.shot('22-mobile-admin-drawer');
    await cdp.eval(`document.getElementById('adminBackdrop').click()`);
    await sleep(500);
    const mAdmClosed = await cdp.eval(`({ open: document.getElementById('adminSidebar').classList.contains('is-open'), locked: document.body.classList.contains('is-locked') })`);
    check('mobile admin drawer closes on backdrop click', !mAdmClosed.open && !mAdmClosed.locked, mAdmClosed);

    // 404 page (storefront)
    await cdp.metrics(1440, 900, false);
    await cdp.navigate(BASE + '/this-page-does-not-exist', 1700);
    const nf = await cdp.eval(`({ code: (document.querySelector('.error-code') || {}).textContent, h: (document.querySelector('.error-page h1') || {}).textContent, home: !!document.querySelector('.error-page a[href="/"]'), preDone: document.getElementById('preloader') ? document.getElementById('preloader').classList.contains('is-done') : null, overflowX: document.documentElement.scrollWidth - window.innerWidth })`);
    check('404 page renders cleanly with visible content', nf.code === '404' && /gone out of style/i.test(nf.h || '') && nf.home && nf.preDone === true && nf.overflowX <= 1, nf);
    await cdp.shot('23-404');
  } finally {
    console.log('\n--- Console / runtime errors collected ---');
    if (!consoleErrors.length) console.log('  (none)');
    else [...new Set(consoleErrors)].slice(0, 25).forEach((e) => console.log('  ! ' + e));
    console.log('--- Failed network requests ---');
    if (!failedRequests.length) console.log('  (none)');
    else [...new Set(failedRequests)].slice(0, 15).forEach((e) => console.log('  ! ' + e));

    check('no uncaught JS exceptions or console errors', consoleErrors.length === 0, [...new Set(consoleErrors)].slice(0, 8).join(' || '));
    check('no failed network requests', failedRequests.length === 0, [...new Set(failedRequests)].slice(0, 6).join(' || '));

    console.log('\n================ Browser check summary ================');
    console.log(`Passed: ${results.pass}   Failed: ${results.fail}`);
    if (results.failures.length) {
      console.log('Failures:');
      results.failures.forEach((f) => console.log('  - ' + f));
      process.exitCode = 1;
    } else {
      console.log('All browser checks passed.');
    }
    try {
      await cdp.send('Browser.close');
    } catch (e) {
      /* ignore */
    }
    chrome.kill();
    await sleep(300);
    try {
      fs.rmSync(PROFILE, { recursive: true, force: true });
    } catch (e) {
      /* ignore */
    }
    process.exit(process.exitCode || 0);
  }
}

main().catch((err) => {
  console.error('Browser check crashed:', err);
  process.exit(1);
});
