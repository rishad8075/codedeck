/* ==========================================================================
   RIFAYI — Studio Admin interactions
   Sidebar drawer, theme toggle, toasts, repeaters, upload previews, copy.
   ========================================================================== */
(function () {
  'use strict';

  var body = document.body;

  function $(sel, ctx) {
    return (ctx || document).querySelector(sel);
  }
  function $$(sel, ctx) {
    return Array.prototype.slice.call((ctx || document).querySelectorAll(sel));
  }

  /* ------------------------------------------------------------------------
     Mobile sidebar
     ------------------------------------------------------------------------ */
  var sidebar = document.getElementById('adminSidebar');
  var backdrop = document.getElementById('adminBackdrop');
  var menuToggle = document.getElementById('adminMenuToggle');

  function isMobile() {
    return window.innerWidth < 1024;
  }

  function openSidebar() {
    if (!sidebar) return;
    sidebar.classList.add('is-open');
    if (backdrop) backdrop.classList.add('is-open');
    body.classList.add('is-locked');
    if (menuToggle) {
      menuToggle.setAttribute('aria-expanded', 'true');
      menuToggle.setAttribute('aria-label', 'Close admin menu');
    }
  }

  function closeSidebar() {
    if (!sidebar) return;
    sidebar.classList.remove('is-open');
    if (backdrop) backdrop.classList.remove('is-open');
    body.classList.remove('is-locked');
    if (menuToggle) {
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.setAttribute('aria-label', 'Open admin menu');
    }
  }

  if (menuToggle) {
    menuToggle.addEventListener('click', function () {
      if (sidebar && sidebar.classList.contains('is-open')) closeSidebar();
      else openSidebar();
    });
  }
  if (backdrop) backdrop.addEventListener('click', closeSidebar);
  if (sidebar) {
    sidebar.addEventListener('click', function (e) {
      var link = e.target.closest ? e.target.closest('a') : null;
      if (link && isMobile()) closeSidebar();
    });
  }
  window.addEventListener('resize', function () {
    if (!isMobile() && sidebar && sidebar.classList.contains('is-open')) closeSidebar();
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Escape' || e.key === 'Esc') && sidebar && sidebar.classList.contains('is-open')) {
      closeSidebar();
      if (menuToggle) menuToggle.focus();
    }
  });

  /* ------------------------------------------------------------------------
     Admin theme toggle (shared preference with the storefront)
     ------------------------------------------------------------------------ */
  function currentTheme() {
    return document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light';
  }

  function syncThemeButtons() {
    var dark = currentTheme() === 'dark';
    $$('[data-admin-theme-toggle]').forEach(function (btn) {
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
      /* ignore */
    }
    document.cookie = 'rifayi_theme=' + theme + '; path=/; max-age=31536000; SameSite=Lax';
    syncThemeButtons();
  }

  $$('[data-admin-theme-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    });
  });
  syncThemeButtons();

  /* ------------------------------------------------------------------------
     Admin toasts
     ------------------------------------------------------------------------ */
  var toastStack = document.getElementById('adminToasts');
  var toastIcons = { success: 'bi-check-circle', error: 'bi-exclamation-circle', info: 'bi-info-circle' };

  function dismissToast(el) {
    if (!el || el.classList.contains('is-hiding')) return;
    if (el._hideTimer) clearTimeout(el._hideTimer);
    if (el._autoTimer) clearTimeout(el._autoTimer);
    el.classList.add('is-hiding');
    el._hideTimer = setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 340);
  }

  function scheduleToast(el, delay) {
    if (!el) return;
    if (el._autoTimer) clearTimeout(el._autoTimer);
    el._autoTimer = setTimeout(function () {
      dismissToast(el);
    }, delay || 5200);
  }

  function adminToast(message, type) {
    if (!message) return;
    type = type === 'success' || type === 'error' ? type : 'info';
    if (!toastStack) {
      toastStack = document.createElement('div');
      toastStack.className = 'admin-toasts';
      toastStack.id = 'adminToasts';
      toastStack.setAttribute('aria-live', 'polite');
      body.appendChild(toastStack);
    }
    var el = document.createElement('div');
    el.className = 'admin-toast admin-toast--' + type;
    el.setAttribute('data-admin-toast', '');
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML =
      '<i class="bi ' + toastIcons[type] + '"></i>' +
      '<span></span>' +
      '<button class="admin-toast__close" type="button" data-admin-toast-close aria-label="Dismiss"><i class="bi bi-x-lg"></i></button>';
    el.querySelector('span').textContent = message;
    toastStack.appendChild(el);
    while (toastStack.children.length > 4) toastStack.removeChild(toastStack.firstElementChild);
    scheduleToast(el, 5200);
  }

  $$('#adminToasts [data-admin-toast]').forEach(function (el) {
    scheduleToast(el, 5600);
  });

  document.addEventListener('click', function (e) {
    var closeBtn = e.target.closest ? e.target.closest('[data-admin-toast-close]') : null;
    if (!closeBtn) return;
    dismissToast(closeBtn.closest('[data-admin-toast]'));
  });

  /* ------------------------------------------------------------------------
     Confirmation dialogs for destructive forms
     ------------------------------------------------------------------------ */
  document.addEventListener(
    'submit',
    function (e) {
      var form = e.target;
      if (!form || !form.hasAttribute || !form.hasAttribute('data-confirm')) return;
      var msg = form.getAttribute('data-confirm') || 'Are you sure?';
      var fill = form.getAttribute('data-confirm-fill');
      if (fill !== null) msg = msg.replace(/\$\{email\}/g, fill);
      if (!window.confirm(msg)) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true
  );

  /* ------------------------------------------------------------------------
     Product form: size & colour repeaters
     ------------------------------------------------------------------------ */
  function makeSizeRow() {
    var row = document.createElement('div');
    row.className = 'repeat-row repeat-row--size';
    row.innerHTML =
      '<input type="text" class="form-control" name="sizeName" value="" placeholder="S, M, L, 32 or One Size" aria-label="Size label" maxlength="16">' +
      '<input type="number" class="form-control" name="sizeStock" value="0" min="0" step="1" placeholder="0" aria-label="Stock quantity" inputmode="numeric">' +
      '<button type="button" class="repeat-remove" data-remove-row aria-label="Remove this size" title="Remove size"><i class="bi bi-x-lg"></i></button>';
    return row;
  }

  function makeColorRow() {
    var row = document.createElement('div');
    row.className = 'repeat-row repeat-row--color';
    row.innerHTML =
      '<input type="text" class="form-control" name="colorName" value="" placeholder="e.g. Navy" aria-label="Colour name" maxlength="30">' +
      '<input type="color" name="colorHex" value="#1a1a1a" aria-label="Colour swatch">' +
      '<button type="button" class="repeat-remove" data-remove-row aria-label="Remove this colour" title="Remove colour"><i class="bi bi-x-lg"></i></button>';
    return row;
  }

  function clearRow(row) {
    $$('input', row).forEach(function (inp) {
      if (inp.type === 'number') inp.value = inp.name === 'sizeStock' ? '0' : '';
      else if (inp.type === 'color') inp.value = '#1a1a1a';
      else inp.value = '';
    });
  }

  function appendRow(container, row) {
    if (!container) return;
    row.style.opacity = '0';
    row.style.transform = 'translateY(-6px)';
    container.appendChild(row);
    window.requestAnimationFrame(function () {
      row.style.transition = 'opacity .25s ease, transform .25s ease';
      row.style.opacity = '1';
      row.style.transform = 'none';
    });
    var first = row.querySelector('input[type="text"]');
    if (first) first.focus();
  }

  var addSizeBtn = document.getElementById('addSizeBtn');
  if (addSizeBtn) {
    addSizeBtn.addEventListener('click', function () {
      var rows = document.getElementById('sizeRows');
      if (!rows) return;
      var tpl = rows.querySelector('.repeat-row--size');
      var row = tpl ? tpl.cloneNode(true) : makeSizeRow();
      clearRow(row);
      appendRow(rows, row);
    });
  }

  var addColorBtn = document.getElementById('addColorBtn');
  if (addColorBtn) {
    addColorBtn.addEventListener('click', function () {
      var rows = document.getElementById('colorRows');
      if (!rows) return;
      var tpl = rows.querySelector('.repeat-row--color');
      var row = tpl ? tpl.cloneNode(true) : makeColorRow();
      clearRow(row);
      appendRow(rows, row);
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-remove-row]') : null;
    if (!btn) return;
    var row = btn.closest('.repeat-row');
    if (!row) return;
    var list = row.parentElement;

    if (list && list.id === 'sizeRows' && list.querySelectorAll('.repeat-row--size').length <= 1) {
      // Always keep at least one size row — clear it instead
      clearRow(row);
      var first = row.querySelector('input[type="text"]');
      if (first) first.focus();
      adminToast('A product needs at least one size row — the row was cleared instead.', 'info');
      return;
    }

    row.style.transition = 'opacity .18s ease, transform .18s ease';
    row.style.opacity = '0';
    row.style.transform = 'translateX(10px)';
    setTimeout(function () {
      if (row.parentNode) row.parentNode.removeChild(row);
    }, 190);
  });

  /* ------------------------------------------------------------------------
     Product form: upload previews + drag & drop
     ------------------------------------------------------------------------ */
  var fileInput = document.getElementById('productImages');
  var uploadBox = document.getElementById('uploadBox');
  var previews = document.getElementById('imagePreviews');
  var objectUrls = [];

  function revokePreviews() {
    objectUrls.forEach(function (u) {
      try {
        URL.revokeObjectURL(u);
      } catch (e) {
        /* ignore */
      }
    });
    objectUrls = [];
  }

  function setInputFiles(files) {
    if (!fileInput) return false;
    try {
      var dt = new DataTransfer();
      Array.prototype.slice.call(files, 0, 6).forEach(function (f) {
        dt.items.add(f);
      });
      fileInput.files = dt.files;
      return true;
    } catch (e) {
      return false;
    }
  }

  function renderNewPreviews(files) {
    if (!previews) return;
    revokePreviews();
    $$('[data-new-preview]', previews).forEach(function (el) {
      el.parentNode.removeChild(el);
    });

    var list = Array.prototype.slice.call(files || [], 0, 6);
    if (!list.length) return;

    var existing = previews.querySelectorAll('.image-preview:not([data-new-preview])').length;
    list.forEach(function (file, i) {
      if (!file || !/^image\//.test(file.type || '')) return;
      var url;
      try {
        url = URL.createObjectURL(file);
      } catch (e) {
        return;
      }
      objectUrls.push(url);

      var el = document.createElement('div');
      el.className = 'image-preview';
      el.setAttribute('data-new-preview', '1');
      var img = document.createElement('img');
      img.src = url;
      img.alt = 'New image ' + (i + 1) + ': ' + (file.name || '');
      img.loading = 'lazy';
      el.appendChild(img);

      if (existing === 0 && i === 0) {
        var mainTag = document.createElement('span');
        mainTag.className = 'image-preview__main';
        mainTag.textContent = 'Main';
        el.appendChild(mainTag);
      }
      var tag = document.createElement('span');
      tag.className = 'image-preview__tag';
      tag.textContent = 'New ' + (existing + i + 1);
      el.appendChild(tag);
      previews.appendChild(el);
    });
  }

  function handleFiles(files) {
    if (!files || !files.length) {
      renderNewPreviews([]);
      if (fileInput) fileInput.value = '';
      return;
    }
    var all = Array.prototype.slice.call(files);
    if (all.length > 6) {
      adminToast('You can upload up to 6 images at a time — only the first 6 were kept.', 'info');
      all = all.slice(0, 6);
    }
    var oversize = all.filter(function (f) {
      return f.size > 5 * 1024 * 1024;
    });
    if (oversize.length) {
      adminToast(
        oversize.length + ' image' + (oversize.length === 1 ? ' is' : 's are') + ' larger than 5 MB and won’t be uploaded. Please compress and try again.',
        'error'
      );
    }
    var notImage = all.filter(function (f) {
      return f.type && !/^image\/(jpeg|png|webp|avif)$/.test(f.type);
    });
    if (notImage.length) {
      adminToast('Only JPG, PNG, WebP or AVIF images are supported.', 'error');
    }
    var accepted = all.filter(function (f) {
      return (!f.type || /^image\/(jpeg|png|webp|avif)$/.test(f.type)) && f.size <= 5 * 1024 * 1024;
    });
    var applied = setInputFiles(accepted);
    renderNewPreviews(applied ? fileInput.files : accepted);
  }

  if (fileInput) {
    fileInput.addEventListener('change', function () {
      handleFiles(fileInput.files);
    });
  }

  if (uploadBox) {
    ['dragenter', 'dragover'].forEach(function (ev) {
      uploadBox.addEventListener(ev, function (e) {
        e.preventDefault();
        e.stopPropagation();
        uploadBox.classList.add('is-dragover');
      });
    });
    ['dragleave', 'dragend'].forEach(function (ev) {
      uploadBox.addEventListener(ev, function (e) {
        e.preventDefault();
        e.stopPropagation();
        uploadBox.classList.remove('is-dragover');
      });
    });
    uploadBox.addEventListener('drop', function (e) {
      e.preventDefault();
      e.stopPropagation();
      uploadBox.classList.remove('is-dragover');
      var files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length) handleFiles(files);
    });
  }

  /* ------------------------------------------------------------------------
     Coupon form: percentage vs flat toggles
     ------------------------------------------------------------------------ */
  var couponType = document.getElementById('couponType');
  var couponValue = document.getElementById('couponValue');
  var valueLabel = document.getElementById('valueLabel');
  var valuePrefix = document.getElementById('valuePrefix');
  var couponMax = document.getElementById('couponMax');
  var couponCode = document.getElementById('couponCode');
  var couponMaxField = couponMax ? couponMax.closest('.field') : null;

  function syncCouponType() {
    if (!couponType) return;
    var flat = couponType.value === 'flat';
    if (valueLabel) valueLabel.textContent = flat ? 'Discount (\u20B9)' : 'Discount %';
    if (valuePrefix) valuePrefix.textContent = flat ? '\u20B9' : '%';
    if (couponValue) {
      if (flat) {
        couponValue.removeAttribute('max');
        couponValue.setAttribute('placeholder', '500');
      } else {
        couponValue.setAttribute('max', '90');
        couponValue.setAttribute('placeholder', '10');
        var v = parseInt(couponValue.value, 10);
        if (!isNaN(v) && v > 90) couponValue.value = '90';
      }
    }
    if (couponMaxField) {
      couponMaxField.style.opacity = flat ? '0.45' : '';
      couponMaxField.style.pointerEvents = flat ? 'none' : '';
    }
    if (couponMax) {
      couponMax.disabled = flat;
      if (flat) couponMax.value = '0';
    }
  }

  if (couponType) {
    couponType.addEventListener('change', syncCouponType);
    syncCouponType();
  }

  if (couponValue) {
    couponValue.addEventListener('input', function () {
      if (couponType && couponType.value !== 'flat') {
        var v = parseInt(couponValue.value, 10);
        if (!isNaN(v) && v > 90) {
          couponValue.value = '90';
          adminToast('Percentage discounts can’t exceed 90%.', 'info', 3000);
        }
      }
    });
  }

  if (couponCode) {
    couponCode.addEventListener('input', function () {
      var pos = couponCode.selectionStart;
      var clean = couponCode.value.toUpperCase().replace(/\s+/g, '');
      if (clean !== couponCode.value) {
        couponCode.value = clean;
        try {
          couponCode.setSelectionRange(pos, pos);
        } catch (e) {
          /* ignore */
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     Copy to clipboard (coupon codes, emails)
     ------------------------------------------------------------------------ */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        body.removeChild(ta);
        if (ok) resolve();
        else reject(new Error('copy failed'));
      } catch (e) {
        reject(e);
      }
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-copy]') : null;
    if (!btn) return;
    e.preventDefault();
    var text = btn.getAttribute('data-copy') || '';
    if (!text) return;

    copyText(text)
      .then(function () {
        var iconEl = btn.querySelector('i');
        if (iconEl) {
          if (!iconEl.dataset.originalClass) iconEl.dataset.originalClass = iconEl.className;
          iconEl.className = 'bi bi-check2';
          if (btn._copyTimer) clearTimeout(btn._copyTimer);
          btn._copyTimer = setTimeout(function () {
            iconEl.className = iconEl.dataset.originalClass;
          }, 1700);
        }
        var count = text.split(',').filter(function (s) {
          return s.trim();
        }).length;
        if (count > 1) adminToast('Copied ' + count + ' email addresses to the clipboard.', 'success');
        else adminToast('Copied “' + text + '” to your clipboard.', 'success');
      })
      .catch(function () {
        adminToast('Your browser blocked clipboard access — please copy the text manually.', 'error');
      });
  });

  /* ------------------------------------------------------------------------
     Product form: submit loading state
     ------------------------------------------------------------------------ */
  var productForm = document.getElementById('productForm');
  var saveProductBtn = document.getElementById('saveProductBtn');
  if (productForm && saveProductBtn) {
    productForm.addEventListener('submit', function () {
      // Fires only when native validation passes
      saveProductBtn.classList.add('is-loading');
      saveProductBtn.disabled = true;
    });
  }

  window.addEventListener('pageshow', function (ev) {
    if (ev.persisted && saveProductBtn) {
      saveProductBtn.classList.remove('is-loading');
      saveProductBtn.disabled = false;
    }
  });

  /* Keep server-rendered toasts from timing out while the pointer is over them */
  $$('#adminToasts [data-admin-toast]').forEach(function (el) {
    el.addEventListener('mouseenter', function () {
      if (el._autoTimer) clearTimeout(el._autoTimer);
    });
    el.addEventListener('mouseleave', function () {
      if (!el.classList.contains('is-hiding')) scheduleToast(el, 2400);
    });
  });

  window.RifayiAdmin = {
    toast: adminToast,
    openSidebar: openSidebar,
    closeSidebar: closeSidebar
  };
})();
