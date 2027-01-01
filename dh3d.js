/* =====================================================================
   দারুল হিকমাহ মডেল মাদ্রাসা — সম্পূর্ণ 3D স্পেশিয়াল ইঞ্জিন (dh3d.js)
   - লাইভ পার্সপেক্টিভ 3D ক্যানভাস (গ্রিড ফ্লোর, ঘূর্ণায়মান জ্যামিতিক পলিহেড্রা,
     গভীরতার কণা ও ক্যামেরা প্যারালাক্স)
   - প্রতিটি কার্ড/টাইল/ছবি/সারিতে ডাইনামিক ম্যাগনেটিক 3D টিল্ট ও স্পেকুলার গ্লেয়ার
   - ফ্লোটিং 3D ক্যামেরা/ডেপথ কন্ট্রোল HUD পিল (SVG আইকনসহ)
   - মূল সব ফিচার (রিভিল, কাউন্টার, ন্যাভ, ড্রপডাউন, ক্যারোসেল, TOC, ফর্ম) অক্ষুণ্ণ
   ===================================================================== */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };

  var state = {
    mode: 'deep', // 'normal' | 'deep' | 'still'
    autoOrbit: true,
    camX: 0,
    camY: 0,
    targetX: 0,
    targetY: 0,
    scrollY: 0
  };

  /* ---------------------------------------------------------------
     ০. টোস্ট নোটিফিকেশন (3D গ্লাস স্ল্যাব — window.alert এর বিকল্প)
     --------------------------------------------------------------- */
  function showToast(msg, type) {
    var old = doc.getElementById('dh3d-toast');
    if (old) old.remove();
    var t = doc.createElement('div');
    t.id = 'dh3d-toast';
    t.className = 'dh3d-toast ' + (type || 'info');
    t.setAttribute('role', 'status');
    t.textContent = msg;
    doc.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('show'); });
    setTimeout(function () {
      t.classList.remove('show');
      setTimeout(function () { if (t.parentNode) t.remove(); }, 350);
    }, 3600);
  }

  /* ---------------------------------------------------------------
     ১. লাইভ 3D স্পেশিয়াল আর্কিটেকচার ক্যানভাস (#dh3d-world)
     --------------------------------------------------------------- */
  function init3DWorld() {
    if (doc.getElementById('dh3d-world')) return;
    var canvas = doc.createElement('canvas');
    canvas.id = 'dh3d-world';
    canvas.setAttribute('aria-hidden', 'true');
    doc.body.insertBefore(canvas, doc.body.firstChild);

    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;

    var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    // গভীরতার কণা (স্টারফিল্ড ও এমেরাল্ড/গোল্ড ডাস্ট)
    var particles = [];
    for (var i = 0; i < 68; i++) {
      particles.push({
        x: (Math.random() - 0.5) * 1800,
        y: (Math.random() - 0.5) * 1200,
        z: Math.random() * 1100 + 120,
        size: Math.random() * 2.4 + 0.8,
        speed: Math.random() * 0.6 + 0.25,
        gold: i % 4 === 0
      });
    }

    // ঘূর্ণায়মান 3D অক্টাহেড্রন/ক্রিস্টাল নোড (কোনো প্রাণী নয় — শুধু জ্যামিতিক ইসলামিক ক্রিস্টাল)
    var crystals = [
      { ox: -420, oy: -180, oz: 560, r: 58, spd: 0.0045, col: 'rgba(245, 200, 91, 0.34)' },
      { ox: 440, oy: -140, oz: 640, r: 70, spd: -0.0038, col: 'rgba(52, 211, 153, 0.30)' },
      { ox: -360, oy: 210, oz: 760, r: 46, spd: 0.0052, col: 'rgba(52, 211, 153, 0.26)' },
      { ox: 380, oy: 230, oz: 520, r: 42, spd: -0.0049, col: 'rgba(245, 200, 91, 0.30)' },
      { ox: 0, oy: -250, oz: 900, r: 84, spd: 0.0028, col: 'rgba(16, 185, 129, 0.22)' }
    ];

    var octaVerts = [
      [0, -1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, 1, 0]
    ];
    var octaEdges = [
      [0, 1], [0, 2], [0, 3], [0, 4],
      [5, 1], [5, 2], [5, 3], [5, 4],
      [1, 2], [2, 3], [3, 4], [4, 1]
    ];

    function project(x, y, z) {
      var fov = 620;
      var scale = fov / Math.max(80, z);
      return { x: W / 2 + x * scale, y: H / 2 + y * scale, s: scale };
    }

    function rotY(p, a) {
      var c = Math.cos(a), s = Math.sin(a);
      return [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c];
    }
    function rotX(p, a) {
      var c = Math.cos(a), s = Math.sin(a);
      return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
    }

    var t = 0;
    var rafId = null;

    function draw() {
      rafId = requestAnimationFrame(draw);
      if (doc.hidden) return;

      var mult = state.mode === 'still' ? 0 : (state.mode === 'deep' ? 1.35 : 0.75);
      state.camX += (state.targetX - state.camX) * 0.06;
      state.camY += (state.targetY - state.camY) * 0.06;

      if (state.autoOrbit && state.mode !== 'still' && !reduceMotion) {
        t += 0.012 * mult;
      }

      var orbitX = state.autoOrbit ? Math.sin(t * 0.55) * 45 : 0;
      var orbitY = state.autoOrbit ? Math.cos(t * 0.4) * 24 : 0;
      var cx = state.camX * 140 * mult + orbitX;
      var cy = state.camY * 90 * mult + orbitY;
      var scrollOffset = (state.scrollY * 0.32) % 90;

      // CSS ক্যামেরা ভেরিয়েবল আপডেট
      root.style.setProperty('--cam-rx', (-state.camY * 5 * mult).toFixed(2) + 'deg');
      root.style.setProperty('--cam-ry', (state.camX * 6 * mult).toFixed(2) + 'deg');

      // গভীর কসমিক ব্যাকগ্রাউন্ড
      var bg = ctx.createRadialGradient(W * 0.5 + cx * 0.3, H * 0.22 + cy * 0.2, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.9);
      bg.addColorStop(0, '#0b303e');
      bg.addColorStop(0.45, '#04141d');
      bg.addColorStop(1, '#02070b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // নিচের 3D পার্সপেক্টিভ গ্রিড ফ্লোর
      var horizonY = H * 0.62 - cy * 0.35;
      ctx.save();
      ctx.lineWidth = 1;
      var numZ = 14;
      for (var zi = 0; zi < numZ; zi++) {
        var zDepth = 160 + zi * 90 - scrollOffset;
        if (zDepth < 60) continue;
        var pL = project(-1300 - cx * 1.4, 340 - cy * 0.3, zDepth);
        var pR = project(1300 - cx * 1.4, 340 - cy * 0.3, zDepth);
        var alpha = Math.max(0.03, Math.min(0.28, (1 - zi / numZ) * 0.32));
        ctx.strokeStyle = 'rgba(52, 211, 153, ' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.moveTo(0, Math.max(horizonY, pL.y));
        ctx.lineTo(W, Math.max(horizonY, pR.y));
        ctx.stroke();
      }
      for (var xi = -9; xi <= 9; xi++) {
        var worldX = xi * 165 - cx * 1.4;
        var near = project(worldX, 340 - cy * 0.3, 140);
        var far = project(worldX, 340 - cy * 0.3, 1380);
        ctx.strokeStyle = xi === 0 ? 'rgba(245, 200, 91, 0.25)' : 'rgba(16, 185, 129, 0.14)';
        ctx.beginPath();
        ctx.moveTo(far.x, Math.max(horizonY, far.y));
        ctx.lineTo(near.x, near.y);
        ctx.stroke();
      }
      ctx.restore();

      // ঘূর্ণায়মান 3D ওয়্যারফ্রেম অক্টাহেড্রা
      for (var ci = 0; ci < crystals.length; ci++) {
        var cr = crystals[ci];
        var angleY = t * (cr.spd * 220) + ci * 1.1;
        var angleX = t * (cr.spd * 150) + ci * 0.7;
        var pts = [];
        for (var vi = 0; vi < octaVerts.length; vi++) {
          var v = [octaVerts[vi][0] * cr.r, octaVerts[vi][1] * cr.r, octaVerts[vi][2] * cr.r];
          v = rotY(v, angleY);
          v = rotX(v, angleX);
          pts.push(project(v[0] + cr.ox - cx * 0.65, v[1] + cr.oy - cy * 0.65, v[2] + cr.oz));
        }
        ctx.strokeStyle = cr.col;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        for (var ei = 0; ei < octaEdges.length; ei++) {
          var a = pts[octaEdges[ei][0]], b = pts[octaEdges[ei][1]];
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
        ctx.stroke();
      }

      // গভীরতার কণা
      for (var pi = 0; pi < particles.length; pi++) {
        var p = particles[pi];
        if (state.mode !== 'still' && !reduceMotion) {
          p.z -= p.speed * mult;
          if (p.z < 90) p.z = 1220;
        }
        var sp = project(p.x - cx * 0.8, p.y - cy * 0.8, p.z);
        if (sp.x < -20 || sp.x > W + 20 || sp.y < -20 || sp.y > H + 20) continue;
        var rad = Math.max(0.7, p.size * sp.s * 0.9);
        var pa = Math.max(0.12, Math.min(0.85, (1 - p.z / 1250)));
        ctx.fillStyle = p.gold
          ? 'rgba(245, 200, 91, ' + pa.toFixed(2) + ')'
          : 'rgba(110, 231, 183, ' + pa.toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (finePointer) {
      window.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        state.targetX = (e.clientX / Math.max(1, W)) - 0.5;
        state.targetY = (e.clientY / Math.max(1, H)) - 0.5;
      }, { passive: true });
    }
    window.addEventListener('scroll', function () {
      state.scrollY = window.pageYOffset || root.scrollTop || 0;
    }, { passive: true });

    draw();
  }

  /* ---------------------------------------------------------------
     ২. ফ্লোটিং 3D ক্যামেরা ও ডেপথ কন্ট্রোল HUD পিল (SVG আইকনসহ)
     --------------------------------------------------------------- */
  function init3DHud() {
    if (doc.getElementById('dh3d-hud')) return;
    var hud = doc.createElement('div');
    hud.id = 'dh3d-hud';
    hud.className = 'dh3d-hud no-print';
    hud.setAttribute('aria-label', '3D ইন্টারফেস নিয়ন্ত্রণ');

    hud.innerHTML =
      '<button type="button" class="dh3d-hud-btn active" id="dh3dDepthBtn" title="3D গভীরতার মাত্রা বদলান">' +
        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M12 2L3 7v10l9 5 9-5V7l-9-5z"/><path d="M12 22V12"/><path d="M21 7l-9 5-9-5"/>' +
        '</svg>' +
        '<span id="dh3dDepthLabel">গভীর 3D</span>' +
      '</button>' +
      '<button type="button" class="dh3d-hud-btn active" id="dh3dOrbitBtn" title="স্বয়ংক্রিয় ক্যামেরা ঘূর্ণন">' +
        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<circle cx="12" cy="12" r="3"/><path d="M2 12a10 5 0 1 0 20 0 10 5 0 1 0-20 0"/>' +
        '</svg>' +
        '<span>ক্যামেরা</span>' +
      '</button>' +
      '<button type="button" class="dh3d-hud-btn" id="dh3dResetBtn" title="ভিউ রিসেট করুন">' +
        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>' +
        '</svg>' +
      '</button>';

    doc.body.appendChild(hud);

    var depthBtn = doc.getElementById('dh3dDepthBtn');
    var depthLabel = doc.getElementById('dh3dDepthLabel');
    var orbitBtn = doc.getElementById('dh3dOrbitBtn');
    var resetBtn = doc.getElementById('dh3dResetBtn');

    var modes = [
      { id: 'deep', label: 'গভীর 3D', scale: '1.15' },
      { id: 'normal', label: 'মাঝারি 3D', scale: '0.85' },
      { id: 'still', label: 'স্থির 3D', scale: '0.55' }
    ];
    var mi = 0;

    if (depthBtn) {
      depthBtn.addEventListener('click', function () {
        mi = (mi + 1) % modes.length;
        state.mode = modes[mi].id;
        depthLabel.textContent = modes[mi].label;
        root.style.setProperty('--depth-scale', modes[mi].scale);
        depthBtn.classList.toggle('active', state.mode !== 'still');
        root.classList.toggle('dh3d-still', state.mode === 'still');
        showToast('ভিউ মোড: ' + modes[mi].label, 'info');
      });
    }
    if (orbitBtn) {
      orbitBtn.addEventListener('click', function () {
        state.autoOrbit = !state.autoOrbit;
        orbitBtn.classList.toggle('active', state.autoOrbit);
        showToast(state.autoOrbit ? 'স্বয়ংক্রিয় 3D ক্যামেরা চালু' : 'স্বয়ংক্রিয় 3D ক্যামেরা বন্ধ', 'info');
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.targetX = 0;
        state.targetY = 0;
        state.mode = 'deep';
        mi = 0;
        state.autoOrbit = true;
        if (depthLabel) depthLabel.textContent = 'গভীর 3D';
        if (depthBtn) depthBtn.classList.add('active');
        if (orbitBtn) orbitBtn.classList.add('active');
        root.classList.remove('dh3d-still');
        root.style.setProperty('--depth-scale', '1.15');
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        showToast('3D ভিউ রিসেট করা হয়েছে', 'success');
      });
    }
  }

  /* ---------------------------------------------------------------
     ৩. স্ক্রল-রিভিল (IntersectionObserver)
     --------------------------------------------------------------- */
  function initReveal() {
    var items = $$('.reveal');
    if (!items.length) return;

    $$('[data-stagger]').forEach(function (group) {
      $$('.reveal', group).forEach(function (el, i) {
        el.style.setProperty('--d', Math.min(i * 75, 600) + 'ms');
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
    }, { threshold: 0.06, rootMargin: '0px 0px -4% 0px' });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------------
     ৪. ডাইনামিক ম্যাগনেটিক 3D টিল্ট ও স্পেকুলার লাইট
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
    '.modern-card', '.toc-card', '.about-photo', '.hero-cta-banner', '.transport-card', '.map-container',
    '.welcome-card', '.principal-card', '.why-card', '.cta-banner', '.download-box', '.hs-card',
    '.process-step-modern', '.result-banner', '.contact-form-card'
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
        if (!active || !lastEvent || state.mode === 'still') return;
        var r = el.getBoundingClientRect();
        if (r.height > 780 || r.width === 0) return;
        var px = (lastEvent.clientX - r.left) / r.width - 0.5;
        var py = (lastEvent.clientY - r.top) / r.height - 0.5;
        var boost = state.mode === 'deep' ? 1.3 : 0.85;
        var max = (r.width < 280 ? 13 : 8.5) * boost;
        var rx = (-py * max).toFixed(2);
        var ry = (px * max).toFixed(2);
        el.style.transform =
          'perspective(1100px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg) translateY(-7px) translateZ(20px) scale(1.018)';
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
     ৫. স্ক্রল-প্যারালাক্স (অলংকরণ ও হিরো 3D স্তর)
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
        el.style.transform = 'translate3d(0,' + offset.toFixed(1) + 'px,' + (-offset * 0.25).toFixed(1) + 'px)';
      });
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* ---------------------------------------------------------------
     ৬. কাউন্টার অ্যানিমেশন (বাংলা সংখ্যা)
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
        else el.textContent = original;
      }
      requestAnimationFrame(step);
    }
    if (!('IntersectionObserver' in window)) { els.forEach(run); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { run(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0.35 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------------
     ৭. নেভিগেশন: স্টিকি 3D গ্লাস ডক, মোবাইল মেনু, ড্রপডাউন, সার্চ
     --------------------------------------------------------------- */
  function initNav() {
    var nav = $('.modern-nav');
    var menu = doc.getElementById('navMenu');
    var toggle = doc.getElementById('navToggle');

    function onScroll() {
      var y = window.pageYOffset || root.scrollTop;
      if (nav) nav.classList.toggle('is-scrolled', y > 10);
      var top = doc.getElementById('backToTop');
      if (top) top.classList.toggle('show', y > 380);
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

    window.toggleDropdown = function (e, id) {
      if (e) e.preventDefault();
      var parent = doc.getElementById(id);
      if (!parent) return;
      var wasOpen = parent.classList.contains('open');
      $$('.nav-dropdown').forEach(function (dd) { dd.classList.remove('open'); });
      if (!wasOpen) parent.classList.add('open');
    };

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

    if (menu) {
      $$('a', menu).forEach(function (a) {
        if (a.hasAttribute('onclick')) return;
        a.addEventListener('click', function () {
          setMenu(false);
          $$('.nav-dropdown.open').forEach(function (dd) { dd.classList.remove('open'); });
        });
      });
    }

    window.checkSearch = function (e) {
      var input = e.target.querySelector('input');
      if (input && input.value.trim() === '') {
        e.preventDefault();
        input.focus();
        showToast('অনুসন্ধানের জন্য কিছু লিখুন', 'warning');
        return false;
      }
      return true;
    };

    var topBtn = doc.getElementById('backToTop');
    if (topBtn) {
      topBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    }
  }

  /* ---------------------------------------------------------------
     ৮. 3D হোম ক্যারোসেল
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
     ৯. সূচিপত্র (about পেজ)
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
     ১০. যোগাযোগ পেজ: FAQ অ্যাকর্ডিয়ন ও 3D টোস্টসহ ফর্ম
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
        var name = ((doc.getElementById('name') || {}).value || '').trim();
        var phone = ((doc.getElementById('phone') || {}).value || '').trim();
        var subject = (doc.getElementById('subject') || {}).value || '';
        var message = ((doc.getElementById('message') || {}).value || '').trim();

        if (!name || !phone || !subject || !message) {
          showToast('দয়া করে সকল প্রয়োজনীয় তথ্য প্রদান করুন।', 'warning');
          return;
        }
        var cleanPhone = phone.replace(/\D/g, '');
        if (!/^01[3-9]\d{8}$/.test(cleanPhone)) {
          showToast('দয়া করে সঠিক মোবাইল নম্বর দিন (০১xxxxxxxxx)।', 'warning');
          return;
        }
        showToast('আপনার বার্তা সফলভাবে পাঠানো হয়েছে! আমরা শীঘ্রই যোগাযোগ করব।', 'success');
        form.reset();
      });
    }
  }

  window.printForm = function () { window.print(); };

  function boot() {
    init3DWorld();
    init3DHud();
    initReveal();
    initTilt();
    initParallax();
    initCounters();
    initNav();
    initCarousel();
    initToc();
    initContact();
  }

  window.DH3D = { bindTilt: initTilt, refreshReveal: initReveal, toast: showToast };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
