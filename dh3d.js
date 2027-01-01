/* =====================================================================
   দারুল হিকমাহ মডেল মাদ্রাসা — 3D ইন্টারঅ্যাকশন (dh3d.js)
   হালকা, নির্ভরশীলতা-মুক্ত। সব ফিচার ধাপে ধাপে (progressive) কাজ করে।
   ===================================================================== */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };

  /* ---------------------------------------------------------------
     ১. স্ক্রল-রিভিল (IntersectionObserver)
     --------------------------------------------------------------- */
  function initReveal() {
    var items = $$('.reveal');
    if (!items.length) return;

    // স্ট্যাগার: data-stagger প্যারেন্টের ভেতরের রিভিলগুলো ক্রমানুসারে আসবে
    $$('[data-stagger]').forEach(function (group) {
      $$('.reveal', group).forEach(function (el, i) {
        el.style.setProperty('--d', Math.min(i * 80, 640) + 'ms');
      });
    });
    items.forEach(function (el) {
      if (el.dataset.delay) el.style.setProperty('--d', el.dataset.delay + 'ms');
    });

    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------------
     ২. 3D টিল্ট কার্ড (পয়েন্টার-চালিত)
     --------------------------------------------------------------- */
  var TILT_SELECTORS = [
    '[data-tilt]',
    '.card-modern', '.side-card', '.stat-card', '.stat-item', '.facility-stats', '.dept-card', '.fac-card',
    '.quick-tile', '.news-card', '.info-tile', '.contact-card', '.contact-box-modern', '.staff-card',
    '.teacher-card', '.gov-card', '.mv-card', '.fee-card', '.waiver-card', '.payment-method', '.future-card',
    '.facility-detail-card', '.feature-card-sm', '.notice-item', '.year-card', '.semester-card',
    '.summary-item', '.position-tile', '.info-box-modern', '.admission-card-modern', '.events-card',
    '.video-item', '.gallery-item', '.faq-item', '.sub-card', '.event-item', '.why-item', '.comparison-item',
    '.doc-checklist li', '.side-list li', '.gov-list li', '.toc-list a',
    '.modern-card', '.toc-card', '.about-photo', '.hero-cta-banner', '.transport-card', '.map-container'
  ].join(',');

  function initTilt() {
    if (reduceMotion || !finePointer) return;
    var els = $$(TILT_SELECTORS);
    if (!els.length) return;

    els.forEach(function (el) {
      if (el.dataset.tiltBound) return;
      el.dataset.tiltBound = '1';
      var raf = null, lastEvent = null, active = false;

      function apply() {
        raf = null;
        if (!active || !lastEvent) return;
        var r = el.getBoundingClientRect();
        if (r.height > 620) return; // বড় কন্টেইনারে টিল্ট নয়
        var px = (lastEvent.clientX - r.left) / r.width - 0.5;
        var py = (lastEvent.clientY - r.top) / r.height - 0.5;
        var max = r.width < 260 ? 9 : 6.5;
        var rx = (-py * max).toFixed(2);
        var ry = (px * max).toFixed(2);
        el.style.transform = 'perspective(1100px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg) translateY(-4px) scale(1.012)';
        el.style.setProperty('--mx', ((px + 0.5) * 100).toFixed(1) + '%');
        el.style.setProperty('--my', ((py + 0.5) * 100).toFixed(1) + '%');
      }

      el.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'touch') return;
        active = true;
        lastEvent = e;
        el.classList.add('is-tilting');
        apply();
      });
      el.addEventListener('pointermove', function (e) {
        if (!active) return;
        lastEvent = e;
        if (!raf) raf = requestAnimationFrame(apply);
      });
      el.addEventListener('pointerleave', function () {
        active = false;
        el.classList.remove('is-tilting');
        el.style.transform = '';
        el.style.removeProperty('--mx');
        el.style.removeProperty('--my');
      });
    });
  }

  /* ---------------------------------------------------------------
     ৩. স্ক্রল-প্যারালাক্স (শুধু অলংকরণ স্তর)
     --------------------------------------------------------------- */
  function initParallax() {
    if (reduceMotion) return;
    var els = $$('[data-parallax]');
    if (!els.length) return;
    var ticking = false;
    function update() {
      ticking = false;
      var y = window.pageYOffset || root.scrollTop;
      els.forEach(function (el) {
        var speed = parseFloat(el.dataset.parallax) || 0.2;
        var limit = el.dataset.limit ? parseFloat(el.dataset.limit) : 900;
        var offset = Math.min(Math.max(y, 0), limit) * speed;
        el.style.transform = 'translate3d(0,' + offset.toFixed(1) + 'px,0)';
      });
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* ---------------------------------------------------------------
     ৪. কাউন্টার অ্যানিমেশন (বাংলা সংখ্যা)
     --------------------------------------------------------------- */
  function initCounters() {
    var els = $$('.counter-number[data-count], .stat-number[data-count]');
    if (!els.length) return;
    var fmt = function (n) {
      try { return n.toLocaleString('bn-BD'); } catch (e) { return String(n); }
    };
    function run(el) {
      var target = parseFloat(el.dataset.count);
      if (isNaN(target)) return;
      var prefix = el.dataset.prefix || '';
      var suffix = el.dataset.suffix || '';
      var original = el.textContent;
      if (reduceMotion) { el.textContent = prefix + fmt(target) + suffix; return; }
      var duration = 1500, start = null;
      function step(ts) {
        if (!start) start = ts;
        var p = Math.min((ts - start) / duration, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = prefix + fmt(Math.round(target * eased)) + suffix;
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = original; // মূল লেখা হুবহু ফিরিয়ে দেওয়া
      }
      requestAnimationFrame(step);
    }
    if (!('IntersectionObserver' in window)) { els.forEach(run); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { run(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0.4 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------------
     ৫. নেভিগেশন: স্টিকি শ্যাডো, মোবাইল মেনু, ড্রপডাউন, সার্চ
     --------------------------------------------------------------- */
  function initNav() {
    var nav = $('.modern-nav');
    var menu = doc.getElementById('navMenu');
    var toggle = doc.getElementById('navToggle');

    function onScroll() {
      var y = window.pageYOffset || root.scrollTop;
      if (nav) nav.classList.toggle('is-scrolled', y > 10);
      var top = doc.getElementById('backToTop');
      if (top) top.classList.toggle('show', y > 420);
    }
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; onScroll(); }); }
    }, { passive: true });
    onScroll();

    function setMenu(open) {
      if (!menu || !toggle) return;
      menu.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      var icon = toggle.querySelector('i');
      if (icon) {
        icon.classList.toggle('fa-bars', !open);
        icon.classList.toggle('fa-times', open);
      }
    }
    if (toggle && menu) {
      toggle.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
    }

    // ড্রপডাউন (গ্লোবাল, মার্কআপের onclick থেকে ডাকা হয়)
    window.toggleDropdown = function (e, id) {
      if (e) e.preventDefault();
      var parent = doc.getElementById(id);
      if (!parent) return;
      var wasOpen = parent.classList.contains('open');
      $$('.nav-dropdown').forEach(function (dd) { dd.classList.remove('open'); });
      if (!wasOpen) parent.classList.add('open');
    };

    // বাইরে ক্লিক / Esc করলে ড্রপডাউন বন্ধ
    doc.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('.nav-dropdown')) {
        $$('.nav-dropdown.open').forEach(function (dd) { dd.classList.remove('open'); });
      }
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        $$('.nav-dropdown.open').forEach(function (dd) { dd.classList.remove('open'); });
        setMenu(false);
      }
    });

    // মেনুর লিংকে ক্লিক করলে মোবাইল মেনু বন্ধ
    if (menu) {
      $$('a', menu).forEach(function (a) {
        if (a.hasAttribute('onclick')) return;
        a.addEventListener('click', function () {
          setMenu(false);
          $$('.nav-dropdown.open').forEach(function (dd) { dd.classList.remove('open'); });
        });
      });
    }

    // সার্চ: খালি ইনপুটে ফর্ম জমা আটকানো
    window.checkSearch = function (e) {
      var input = e.target.querySelector('input');
      if (input && input.value.trim() === '') {
        e.preventDefault();
        input.focus();
        return false;
      }
      return true;
    };

    // ব্যাক-টু-টপ
    var topBtn = doc.getElementById('backToTop');
    if (topBtn) {
      topBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    }
  }

  /* ---------------------------------------------------------------
     ৬. হোম ক্যারোসেল (বুটস্ট্র্যাপ ছাড়া, হালকা)
     --------------------------------------------------------------- */
  function initCarousel() {
    var rootEl = doc.getElementById('mainSlider');
    if (!rootEl) return;
    var items = $$('.carousel-item', rootEl);
    if (items.length < 2) return;
    var dots = $$('.carousel-indicators button', rootEl);
    var prev = $('.carousel-control-prev', rootEl);
    var next = $('.carousel-control-next', rootEl);
    var index = Math.max(0, items.findIndex(function (i) { return i.classList.contains('active'); }));
    var timer = null, paused = false;

    function show(i) {
      index = (i + items.length) % items.length;
      items.forEach(function (it, n) { it.classList.toggle('active', n === index); });
      dots.forEach(function (d, n) { d.classList.toggle('active', n === index); });
    }
    function start() {
      if (reduceMotion) return;
      stop();
      timer = setInterval(function () { if (!paused && !doc.hidden) show(index + 1); }, 5500);
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }

    if (next) next.addEventListener('click', function () { show(index + 1); start(); });
    if (prev) prev.addEventListener('click', function () { show(index - 1); start(); });
    dots.forEach(function (d, n) { d.addEventListener('click', function () { show(n); start(); }); });

    rootEl.addEventListener('pointerenter', function () { paused = true; });
    rootEl.addEventListener('pointerleave', function () { paused = false; });
    rootEl.addEventListener('focusin', function () { paused = true; });
    rootEl.addEventListener('focusout', function () { paused = false; });

    // টাচ/ড্র্যাগ সোয়াইপ
    var startX = null;
    var inner = $('.carousel-inner', rootEl);
    if (inner) {
      inner.addEventListener('pointerdown', function (e) { startX = e.clientX; });
      inner.addEventListener('pointerup', function (e) {
        if (startX === null) return;
        var dx = e.clientX - startX;
        startX = null;
        if (Math.abs(dx) > 45) { show(index + (dx < 0 ? 1 : -1)); start(); }
      });
      inner.addEventListener('pointercancel', function () { startX = null; });
    }

    rootEl.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { show(index - 1); start(); }
      if (e.key === 'ArrowRight') { show(index + 1); start(); }
    });

    show(index);
    start();
  }

  /* ---------------------------------------------------------------
     ৭. সূচিপত্র (about পেজ) — সক্রিয় সেকশন হাইলাইট
     --------------------------------------------------------------- */
  function initToc() {
    var links = $$('.toc-list a[href^="#"]');
    if (!links.length || !('IntersectionObserver' in window)) return;
    var map = {};
    links.forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      var sec = doc.getElementById(id);
      if (sec) map[id] = a;
    });
    var ids = Object.keys(map);
    if (!ids.length) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          links.forEach(function (a) { a.classList.remove('active'); });
          var a = map[entry.target.id];
          if (a) a.classList.add('active');
        }
      });
    }, { rootMargin: '-25% 0px -60% 0px', threshold: 0 });
    ids.forEach(function (id) { io.observe(doc.getElementById(id)); });
  }

  /* ---------------------------------------------------------------
     ৮. যোগাযোগ পেজ: FAQ অ্যাকর্ডিয়ন ও ফর্ম
     --------------------------------------------------------------- */
  function initContact() {
    var questions = $$('.faq-question');
    questions.forEach(function (q) {
      q.addEventListener('click', function () {
        var item = q.closest('.faq-item');
        if (!item) return;
        var wasActive = item.classList.contains('active');
        $$('.faq-item').forEach(function (f) { f.classList.remove('active'); });
        if (!wasActive) item.classList.add('active');
      });
    });

    var form = doc.getElementById('contactForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = (doc.getElementById('name') || {}).value || '';
        var phone = (doc.getElementById('phone') || {}).value || '';
        var subject = (doc.getElementById('subject') || {}).value || '';
        var message = (doc.getElementById('message') || {}).value || '';
        name = name.trim(); phone = phone.trim(); message = message.trim();

        if (!name || !phone || !subject || !message) {
          window.alert('দয়া করে সকল প্রয়োজনীয় তথ্য প্রদান করুন।');
          return;
        }
        var cleanPhone = phone.replace(/\D/g, '');
        if (!/^01[3-9]\d{8}$/.test(cleanPhone)) {
          window.alert('দয়া করে সঠিক মোবাইল নম্বর দিন (০১xxxxxxxxx)।');
          return;
        }
        window.alert('আপনার বার্তা সফলভাবে পাঠানো হয়েছে! আমরা শীঘ্রই আপনার সাথে যোগাযোগ করব।');
        form.reset();
      });
    }
  }

  /* ---------------------------------------------------------------
     ৯. ভর্তি ফরম প্রিন্ট
     --------------------------------------------------------------- */
  window.printForm = function () { window.print(); };

  /* ---------------------------------------------------------------
     শুরু
     --------------------------------------------------------------- */
  function boot() {
    initReveal();
    initTilt();
    initParallax();
    initCounters();
    initNav();
    initCarousel();
    initToc();
    initContact();
  }
  // গ্যালারির মতো পরে যোগ হওয়া কার্ডগুলোতেও টিল্ট বসানোর হুক
  window.DH3D = { bindTilt: initTilt, refreshReveal: initReveal };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();