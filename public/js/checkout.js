/* ==========================================================================
   RIFAYI — Checkout: place order, demo payment modal, Razorpay test window
   ========================================================================== */
(function () {
  'use strict';

  var form = document.getElementById('checkoutForm');
  if (!form) return;

  var CFG = window.RIFAYI || {};
  var payBtn = document.getElementById('placeOrderBtn');
  var demoModalEl = document.getElementById('demoPayModal');
  var demoConfirmBtn = document.getElementById('demoPayConfirm');
  var demoModal = null;
  var placing = false;
  var pendingOrder = null;
  var redirecting = false;

  function $(sel) {
    return document.querySelector(sel);
  }
  function csrf() {
    var m = document.querySelector('meta[name="csrf-token"]');
    return (m && m.getAttribute('content')) || CFG.csrfToken || '';
  }
  function money(n) {
    if (window.Rifayi && typeof window.Rifayi.money === 'function') return window.Rifayi.money(n);
    return '\u20B9' + Math.round(Number(n) || 0).toLocaleString('en-IN');
  }
  function toast(message, type) {
    if (window.Rifayi && typeof window.Rifayi.toast === 'function') return window.Rifayi.toast(message, type);
    if (type === 'error') window.alert(message);
    return null;
  }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function postJSON(url, payload) {
    if (window.Rifayi && typeof window.Rifayi.postJSON === 'function') {
      return window.Rifayi.postJSON(url, payload);
    }
    var data = {};
    Object.keys(payload || {}).forEach(function (k) {
      data[k] = payload[k];
    });
    data._csrf = csrf();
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
        if (res.redirected) return { ok: false, redirect: res.url };
        return res.json().catch(function () {
          return { ok: false, message: 'Something went wrong. Please try again.' };
        });
      })
      .catch(function () {
        return { ok: false, message: 'Network error — please check your connection and try again.' };
      });
  }

  function setPlacing(on) {
    placing = !!on;
    if (!payBtn) return;
    payBtn.disabled = !!on;
    payBtn.classList.toggle('is-loading', !!on);
  }

  /* ---------- Saved address chips ---------- */
  document.querySelectorAll('[data-address]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      var addr;
      try {
        addr = JSON.parse(chip.getAttribute('data-address') || '{}');
      } catch (e) {
        return;
      }
      document.querySelectorAll('[data-address]').forEach(function (c) {
        c.classList.toggle('is-active', c === chip);
        c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
      });
      var map = {
        fullName: 'fullName',
        phone: 'phone',
        line1: 'line1',
        line2: 'line2',
        city: 'city',
        state: 'state',
        pincode: 'pincode'
      };
      Object.keys(map).forEach(function (key) {
        var input = form.querySelector('[name="' + map[key] + '"]');
        if (!input) return;
        input.value = addr[key] === undefined || addr[key] === null ? '' : addr[key];
        input.classList.remove('is-invalid');
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
      var first = form.querySelector('[name="line1"]');
      if (first) {
        try {
          first.focus({ preventScroll: true });
        } catch (e) {
          /* ignore */
        }
      }
      toast('Address filled in — review the details below.', 'info', 3000);
    });
  });

  /* ---------- Friendly field formatting ---------- */
  var phoneInput = form.querySelector('[name="phone"]');
  if (phoneInput) {
    phoneInput.addEventListener('input', function () {
      phoneInput.value = phoneInput.value.replace(/\D/g, '').slice(0, 10);
    });
  }
  var pinInput = form.querySelector('[name="pincode"]');
  if (pinInput) {
    pinInput.addEventListener('input', function () {
      pinInput.value = pinInput.value.replace(/\D/g, '').slice(0, 6);
    });
  }

  /* ---------- Place order ---------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (placing) return;

    if (typeof form.checkValidity === 'function' && !form.checkValidity()) {
      var firstInvalid = form.querySelector(':invalid');
      if (firstInvalid) {
        firstInvalid.classList.add('is-invalid');
        firstInvalid.focus();
        try {
          firstInvalid.scrollIntoView({ block: 'center', behavior: 'smooth' });
        } catch (err) {
          /* ignore */
        }
      }
      toast('Please complete the highlighted fields to continue.', 'error');
      return;
    }

    var fd = new FormData(form);
    var payload = {
      fullName: String(fd.get('fullName') || '').trim(),
      phone: String(fd.get('phone') || '').replace(/\s+/g, ''),
      email: String(fd.get('email') || '').trim(),
      line1: String(fd.get('line1') || '').trim(),
      line2: String(fd.get('line2') || '').trim(),
      city: String(fd.get('city') || '').trim(),
      state: String(fd.get('state') || '').trim(),
      pincode: String(fd.get('pincode') || '').trim(),
      paymentMethod: fd.get('paymentMethod') === 'cod' ? 'cod' : 'razorpay'
    };
    if (fd.get('saveAddress')) payload.saveAddress = 'on';

    setPlacing(true);

    postJSON('/checkout/place', payload).then(function (data) {
      if (data.redirect && !data.ok) {
        window.location.href = data.redirect;
        return;
      }
      if (!data.ok) {
        setPlacing(false);
        toast(data.message || 'We could not place your order. Please review your details and try again.', 'error', 6000);
        return;
      }

      if (data.mode === 'cod' && data.redirect) {
        redirecting = true;
        window.location.href = data.redirect;
        return;
      }

      if (data.mode === 'demo') {
        showDemoPayment(data);
        return;
      }

      if (data.mode === 'razorpay') {
        openRazorpay(data);
        return;
      }

      setPlacing(false);
      toast('Unexpected response from the server. Please try again.', 'error');
    });
  });

  /* ---------- Demo payment modal ---------- */
  function showDemoPayment(data) {
    pendingOrder = data;

    var amount = Number(data.amount) || 0;
    var prefill = data.prefill || {};
    var amountEl = document.getElementById('demoPayAmount');
    var orderEl = document.getElementById('demoPayOrder');
    var nameEl = document.getElementById('demoPayName');
    var emailEl = document.getElementById('demoPayEmail');
    var phoneEl = document.getElementById('demoPayPhone');

    if (amountEl) amountEl.textContent = money(amount / 100);
    if (orderEl) orderEl.textContent = data.orderNumber || '';
    if (nameEl) nameEl.textContent = prefill.name || '';
    if (emailEl) emailEl.textContent = prefill.email || '';
    if (phoneEl) phoneEl.textContent = prefill.contact || '';

    if (demoConfirmBtn) {
      demoConfirmBtn.disabled = false;
      demoConfirmBtn.classList.remove('is-loading');
    }

    if (window.bootstrap && typeof window.bootstrap.Modal === 'function' && demoModalEl) {
      demoModal = demoModal || window.bootstrap.Modal.getOrCreateInstance(demoModalEl, { backdrop: 'static', keyboard: false });
      demoModal.show();
      return;
    }

    // Bootstrap JS unavailable: fall back to a native confirm dialog
    var ok = window.confirm(
      'Demo payment\n\nPay ' + money(amount / 100) + ' for order ' + (data.orderNumber || '') + '?\n\nNo real money is charged in demo mode.'
    );
    if (ok) confirmDemoPayment();
    else cancelPendingPayment();
  }

  function cancelPendingPayment() {
    if (redirecting) return;
    pendingOrder = null;
    setPlacing(false);
  }

  if (demoModalEl) {
    demoModalEl.addEventListener('hidden.bs.modal', function () {
      if (redirecting) return;
      // Modal closed without paying (Cancel / Esc): allow the shopper to retry.
      if (pendingOrder) {
        pendingOrder = null;
        setPlacing(false);
        toast('Payment cancelled. Your order is on hold — you can try again whenever you are ready.', 'info');
      }
    });
  }

  function confirmDemoPayment() {
    if (!pendingOrder) return;
    if (demoConfirmBtn && demoConfirmBtn.disabled) return;

    var orderNumber = pendingOrder.orderNumber;
    if (demoConfirmBtn) {
      demoConfirmBtn.disabled = true;
      demoConfirmBtn.classList.add('is-loading');
    }

    postJSON('/checkout/verify', { orderNumber: orderNumber, demo: true }).then(function (data) {
      if (demoConfirmBtn) {
        demoConfirmBtn.disabled = false;
        demoConfirmBtn.classList.remove('is-loading');
      }
      if (data.ok && data.redirect) {
        redirecting = true;
        pendingOrder = null;
        window.location.href = data.redirect;
        return;
      }
      if (data.redirect && !data.ok) {
        window.location.href = data.redirect;
        return;
      }
      toast(data.message || 'We could not confirm the payment. Please try again.', 'error', 6000);
    });
  }

  if (demoConfirmBtn) {
    demoConfirmBtn.addEventListener('click', confirmDemoPayment);
  }

  /* ---------- Razorpay (test / live keys) ---------- */
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[data-rifayi-razorpay]');
      if (existing && existing.getAttribute('data-loaded') === '1') return resolve(true);
      if (existing) {
        existing.addEventListener('load', function () {
          resolve(true);
        });
        existing.addEventListener('error', function () {
          reject(new Error('load failed'));
        });
        return;
      }
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.setAttribute('data-rifayi-razorpay', '1');
      s.addEventListener('load', function () {
        s.setAttribute('data-loaded', '1');
        resolve(true);
      });
      s.addEventListener('error', function () {
        reject(new Error('load failed'));
      });
      document.head.appendChild(s);
    });
  }

  function verifyRazorpayPayment(data, response) {
    if (payBtn) payBtn.classList.add('is-loading');
    var payload = {
      orderNumber: data.orderNumber,
      razorpay_payment_id: response.razorpay_payment_id || '',
      razorpay_order_id: response.razorpay_order_id || data.razorpayOrderId || '',
      razorpay_signature: response.razorpay_signature || ''
    };
    postJSON(data.verifyUrl || '/checkout/verify', payload).then(function (res) {
      if (res.ok && res.redirect) {
        redirecting = true;
        window.location.href = res.redirect;
        return;
      }
      if (res.redirect && !res.ok) {
        window.location.href = res.redirect;
        return;
      }
      setPlacing(false);
      toast(res.message || 'Payment verification failed. If money was deducted, it will be refunded automatically.', 'error', 7000);
    });
  }

  function openRazorpay(data) {
    loadScript('https://checkout.razorpay.com/v1/checkout.js')
      .then(function () {
        if (typeof window.Razorpay !== 'function') throw new Error('Razorpay unavailable');
        var options = {
          key: data.key,
          amount: data.amount,
          currency: data.currency || 'INR',
          order_id: data.razorpayOrderId,
          name: data.name || 'RIFAYI',
          description: data.description || 'Order ' + (data.orderNumber || ''),
          prefill: data.prefill || {},
          theme: data.theme || { color: '#b8894a' },
          handler: function (response) {
            verifyRazorpayPayment(data, response || {});
          },
          modal: {
            escape: true,
            backdropclose: true,
            ondismiss: function () {
              if (redirecting) return;
              setPlacing(false);
              toast('Payment window closed. Your order is on hold — try again whenever you are ready.', 'info');
            }
          }
        };
        var rzp = new window.Razorpay(options);
        if (typeof rzp.on === 'function') {
          rzp.on('payment.failed', function (resp) {
            if (redirecting) return;
            setPlacing(false);
            var desc =
              (resp && resp.error && resp.error.description) ||
              'Payment failed. Please try again or choose Cash on Delivery.';
            toast(desc, 'error', 6500);
          });
        }
        rzp.open();
      })
      .catch(function () {
        setPlacing(false);
        toast('Unable to open the Razorpay payment window. Check your connection or choose Cash on Delivery.', 'error', 6000);
      });
  }

  /* ---------- Restore button state on back/forward cache ---------- */
  window.addEventListener('pageshow', function (ev) {
    if (ev.persisted) {
      redirecting = false;
      pendingOrder = null;
      setPlacing(false);
      if (demoConfirmBtn) {
        demoConfirmBtn.disabled = false;
        demoConfirmBtn.classList.remove('is-loading');
      }
    }
  });

  // Clear invalid highlight as the shopper fixes fields
  form.addEventListener(
    'input',
    function (e) {
      if (e.target && e.target.classList) e.target.classList.remove('is-invalid');
    },
    true
  );
})();
