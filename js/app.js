/* ==========================================================================
   LI SHIYAN · 敦煌神女 × 圣诞奇遇夜 — Core UI: preloader, header, scroll spy,
   sound, reveal, cursor glow, card tilt, ribbon, toast. (Orbit, gift and
   the photo Christmas tree live in carousel.js / gift.js / xmas-tree.js.)
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var fineQ = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;

  function $(id) { return document.getElementById(id); }
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function toArray(list) { return Array.prototype.slice.call(list || []); }
  function isFine() { return !!(fineQ && fineQ.matches); }
  function isReduced() { return !!(reduceQ && reduceQ.matches); }

  /* ======================================================================
     Toast + shared UI helpers (other scripts call window.NoelUI)
     ====================================================================== */
  var toastEl = $('toast');
  var toastTimer = 0;

  function toast(msg, ms) {
    if (!toastEl || !msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toastEl.classList.remove('is-visible'); }, ms || 3200);
  }

  function gust(strength) {
    if (window.SnowFall && window.SnowFall.gust) window.SnowFall.gust(strength == null ? 1 : strength);
  }

  window.NoelUI = { toast: toast, gust: gust };

  /* ======================================================================
     Preloader
     ====================================================================== */
  var pre = $('preloader');
  var preBar = $('preloaderBar');
  var prePct = $('preloaderPercent');
  var preDone = false;
  var fakeProgress = 0;
  var crawlId = 0;
  var t0 = now();
  var MIN_SHOW = 900;

  if ('scrollRestoration' in window.history) {
    try { window.history.scrollRestoration = 'manual'; } catch (e) {}
  }

  function setProgress(v) {
    fakeProgress = v;
    if (preBar) preBar.style.transform = 'scaleX(' + (Math.max(0, Math.min(100, v)) / 100).toFixed(3) + ')';
    if (prePct) prePct.textContent = String(Math.round(Math.max(0, Math.min(100, v))));
  }

  function finishPreloader() {
    if (preDone) return;
    preDone = true;
    window.clearInterval(crawlId);
    setProgress(100);
    window.setTimeout(function () {
      root.classList.remove('is-loading');
      root.classList.add('is-loaded');
      if (pre) {
        pre.classList.add('is-done');
        pre.setAttribute('aria-hidden', 'true');
        window.setTimeout(function () {
          if (pre && pre.parentNode) pre.parentNode.removeChild(pre);
        }, 900);
      }
      try { document.dispatchEvent(new CustomEvent('noel:loaded')); } catch (e) {}
    }, 240);
  }

  if (pre && !pre.classList.contains('is-done')) {
    setProgress(6);
    crawlId = window.setInterval(function () {
      if (preDone) return;
      fakeProgress += (94 - fakeProgress) * 0.07 + 0.5;
      if (fakeProgress > 94) fakeProgress = 94;
      setProgress(fakeProgress);
    }, 110);

    var winLoaded = document.readyState === 'complete';
    var fontsSettled = !(document.fonts && document.fonts.ready && document.fonts.ready.then);
    if (!winLoaded) {
      window.addEventListener('load', function () { winLoaded = true; });
    }
    if (!fontsSettled) {
      var settle = function () { fontsSettled = true; };
      document.fonts.ready.then(settle, settle);
      window.setTimeout(settle, 2600);
    }

    var pollId = window.setInterval(function () {
      if (preDone) { window.clearInterval(pollId); return; }
      if (winLoaded && fontsSettled && (now() - t0) >= MIN_SHOW) {
        window.clearInterval(pollId);
        finishPreloader();
      }
    }, 100);

    // Hard cap: well under the inline 6 s failsafe
    window.setTimeout(function () {
      window.clearInterval(pollId);
      finishPreloader();
    }, 4600);
  } else {
    // Inline failsafe already unveiled the page
    preDone = true;
    root.classList.remove('is-loading');
    root.classList.add('is-loaded');
  }

  /* ======================================================================
     Header: scrolled state, scroll progress, scroll spy, hero hint
     ====================================================================== */
  var header = $('siteHeader');
  var hint = document.querySelector('.hero-hint');
  var hintTimer = 0;

  function hideHint() {
    if (hint && !hint.classList.contains('is-hidden')) hint.classList.add('is-hidden');
    window.clearTimeout(hintTimer);
    hintTimer = 0;
  }
  if (hint) hintTimer = window.setTimeout(hideHint, 11000);

  var spyIds = ['wonders', 'moments', 'xmas', 'wish', 'gift'];
  var navLinks = toArray(document.querySelectorAll('[data-nav]'));
  var dockLinks = toArray(document.querySelectorAll('[data-dock]'));
  var spyTops = [];
  var currentSection = '';

  function measureSections() {
    spyTops = [];
    for (var i = 0; i < spyIds.length; i++) {
      var el = $(spyIds[i]);
      spyTops.push(el ? el.getBoundingClientRect().top + (window.pageYOffset || root.scrollTop || 0) : 1e9);
    }
  }

  function updateSpy(y) {
    var probe = y + window.innerHeight * 0.4;
    var found = '';
    for (var i = 0; i < spyIds.length; i++) {
      if (probe >= spyTops[i]) found = spyIds[i];
    }
    var maxY = Math.max(1, root.scrollHeight - window.innerHeight);
    if (y >= maxY - 4) found = 'gift';
    if (y < 80) found = '';
    if (found === currentSection) return;
    currentSection = found;

    for (var n = 0; n < navLinks.length; n++) {
      var onN = navLinks[n].getAttribute('data-nav') === found;
      navLinks[n].classList.toggle('is-active', onN);
      if (onN) navLinks[n].setAttribute('aria-current', 'true'); else navLinks[n].removeAttribute('aria-current');
    }
    for (var d = 0; d < dockLinks.length; d++) {
      var onD = dockLinks[d].getAttribute('data-dock') === found;
      dockLinks[d].classList.toggle('is-active', onD);
      if (onD) dockLinks[d].setAttribute('aria-current', 'location'); else dockLinks[d].removeAttribute('aria-current');
    }
  }

  var scrollQueued = false;
  function onScrollFrame() {
    scrollQueued = false;
    var y = window.pageYOffset || root.scrollTop || 0;
    if (header) {
      header.classList.toggle('is-scrolled', y > 24);
      var maxY = Math.max(1, root.scrollHeight - window.innerHeight);
      var p = Math.max(0, Math.min(1, y / maxY));
      header.style.setProperty('--scroll-progress', p.toFixed(4));
    }
    if (y > 140) hideHint();
    updateSpy(y);
  }
  function requestScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(onScrollFrame);
  }
  window.addEventListener('scroll', requestScroll, { passive: true });
  window.addEventListener('resize', function () {
    measureSections();
    requestScroll();
  });
  window.addEventListener('load', function () {
    measureSections();
    requestScroll();
  });
  measureSections();
  onScrollFrame();

  // Gold-dust gust + hero hint dismissal when the scene bursts
  document.addEventListener('tree:burst', function () {
    gust(1);
    window.setTimeout(hideHint, 1400);
  });

  /* ======================================================================
     Sound toggle
     ====================================================================== */
  var soundBtn = $('soundToggle');
  var music = window.NoelMusic;

  function syncSoundUi(playing) {
    if (!soundBtn) return;
    soundBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    soundBtn.setAttribute('aria-label', playing ? '关闭敦煌氛围音乐' : '开启敦煌氛围音乐');
  }

  document.addEventListener('noel:music', function (e) {
    var detail = (e && e.detail) || {};
    if (detail.reason === 'unsupported') {
      syncSoundUi(false);
      toast('当前浏览器不支持网页音乐，不过星辉、飘带和雪花都还在。');
      return;
    }
    syncSoundUi(!!detail.playing);
    if (detail.playing) toast('圣诞氛围音乐已开启 · 雪夜、大漠风与箜篌');
  });

  if (soundBtn) {
    soundBtn.addEventListener('click', function () {
      if (!music || !music.supported) {
        toast('当前浏览器不支持网页音乐，不过星辉、飘带和雪花都还在。');
        return;
      }
      music.toggle();
    });
  }

  /* ======================================================================
     Reveal on scroll
     ====================================================================== */
  var revealEls = toArray(document.querySelectorAll('.reveal'));
  if (window.IntersectionObserver && revealEls.length) {
    var revealIO = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) {
          entries[i].target.classList.add('is-visible');
          revealIO.unobserve(entries[i].target);
        }
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
    for (var r = 0; r < revealEls.length; r++) revealIO.observe(revealEls[r]);
  } else {
    for (var r2 = 0; r2 < revealEls.length; r2++) revealEls[r2].classList.add('is-visible');
  }

  /* ======================================================================
     Cursor glow (fine pointers only)
     ====================================================================== */
  var glow = $('cursorGlow');
  if (glow && isFine() && !isReduced()) {
    var gx = 0, gy = 0, glowRaf = 0, glowOn = false;
    var applyGlow = function () {
      glowRaf = 0;
      glow.style.setProperty('--cx', gx + 'px');
      glow.style.setProperty('--cy', gy + 'px');
    };
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      gx = e.clientX;
      gy = e.clientY;
      if (!glowOn) { glowOn = true; glow.classList.add('is-active'); }
      if (!glowRaf) glowRaf = window.requestAnimationFrame(applyGlow);
    }, { passive: true });
    document.addEventListener('pointerleave', function () {
      glowOn = false;
      glow.classList.remove('is-active');
    });
    document.addEventListener('mouseout', function (e) {
      if (!e.relatedTarget) { glowOn = false; glow.classList.remove('is-active'); }
    });
  }

  /* ======================================================================
     3D tilt on wonder cards (fine pointers only)
     ====================================================================== */
  var tiltEls = toArray(document.querySelectorAll('[data-tilt]'));
  if (isFine() && !isReduced() && tiltEls.length) {
    tiltEls.forEach(function (card) {
      var raf = 0, rect = null, rx = 0, ry = 0, mx = 50, my = 50;
      function apply() {
        raf = 0;
        card.style.setProperty('--rx', rx.toFixed(2) + 'deg');
        card.style.setProperty('--ry', ry.toFixed(2) + 'deg');
        card.style.setProperty('--mx', mx.toFixed(1) + '%');
        card.style.setProperty('--my', my.toFixed(1) + '%');
      }
      card.addEventListener('pointerenter', function (e) {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        rect = card.getBoundingClientRect();
        card.classList.add('is-tilting');
      });
      card.addEventListener('pointermove', function (e) {
        if (!rect || (e.pointerType && e.pointerType !== 'mouse')) return;
        var px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        var py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        ry = (px - 0.5) * 14;
        rx = (0.5 - py) * 12;
        mx = px * 100;
        my = py * 100;
        if (!raf) raf = window.requestAnimationFrame(apply);
      });
      card.addEventListener('pointerleave', function (e) {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        rect = null;
        card.classList.remove('is-tilting');
        rx = 0; ry = 0;
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });
  }

  /* ======================================================================
     Ribbon marquee: pause button + hold on hover / focus / offscreen / hidden
     ====================================================================== */
  var ribbon = $('ribbon');
  var ribbonToggle = $('ribbonToggle');
  if (ribbon && ribbonToggle) {
    var rb = { user: false, hover: false, focus: false, inView: true };
    var syncRibbon = function () {
      var hold = rb.hover || rb.focus || !rb.inView || document.hidden;
      ribbon.classList.toggle('is-paused', rb.user);
      ribbon.classList.toggle('is-hold', hold);
      ribbonToggle.setAttribute('aria-pressed', rb.user ? 'true' : 'false');
      ribbonToggle.setAttribute('aria-label', rb.user ? '继续滚动字幕' : '暂停滚动字幕');
    };
    ribbonToggle.addEventListener('click', function () { rb.user = !rb.user; syncRibbon(); });
    ribbon.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { rb.hover = true; syncRibbon(); } });
    ribbon.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { rb.hover = false; syncRibbon(); } });
    ribbon.addEventListener('focusin', function () { rb.focus = true; syncRibbon(); });
    ribbon.addEventListener('focusout', function (e) {
      if (!ribbon.contains(e.relatedTarget)) { rb.focus = false; syncRibbon(); }
    });
    document.addEventListener('visibilitychange', syncRibbon);
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        rb.inView = entries[0].isIntersecting;
        syncRibbon();
      }, { threshold: 0.01 }).observe(ribbon);
    }
    syncRibbon();
  }
})();
