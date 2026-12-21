/* ==========================================================================
   LI SHIYAN · 敦煌神女 — Moments: 3D rotating ring carousel
   Autoplay (pauses on hover / focus / drag / offscreen / hidden / user pause)
   Drag to spin, arrows & dots, keyboard ← →, click a card to focus it.
   Photos live in assets/dance/ (photo-01..03.jpg, copied from the image
   folder); every card still degrades to fallback-0N.svg if unreachable.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.getElementById('momentsCarousel');
  if (!root) return;

  var ring = document.getElementById('orbitRing');
  var stage = root.querySelector('.orbit-stage');
  var caption = root.querySelector('.orbit-caption');
  var dotsWrap = document.getElementById('orbitDots');
  var numEl = document.getElementById('orbitNum');
  var kickEl = document.getElementById('orbitKicker');
  var titleEl = document.getElementById('orbitTitle');
  var descEl = document.getElementById('orbitDesc');
  var idxEl = document.getElementById('orbitIndex');
  var prevBtn = document.getElementById('orbitPrev');
  var nextBtn = document.getElementById('orbitNext');
  var toggleBtn = document.getElementById('orbitToggle');
  if (!ring || !stage) return;

  var reduceQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  /* Six moments built from three stage photos (full frames + detail crops). */
  var FILE_BASE = 'assets/dance/';
  var MOMENTS = [
    { img: FILE_BASE + 'photo-01.jpg', fallback: 'assets/dance/fallback-01.svg', kicker: 'THE RIBBON', title: '流云飞袖', desc: '彩带划过头顶，像一道不服输的虹。', pos: '50% 46%', zoom: 1 },
    { img: FILE_BASE + 'photo-02.jpg', fallback: 'assets/dance/fallback-02.svg', kicker: 'LOTUS MUDRA', title: '莲花手印', desc: '双膝着地，指尖却伸向更远的地方。', pos: '50% 44%', zoom: 1 },
    { img: FILE_BASE + 'photo-03.jpg', fallback: 'assets/dance/fallback-03.svg', kicker: 'THOUSAND ECHOES', title: '千手幻影', desc: '一抬臂，身后的影也跟着起舞。', pos: '50% 38%', zoom: 1 },
    { img: FILE_BASE + 'photo-02.jpg', fallback: 'assets/dance/fallback-02.svg', kicker: 'GOLDEN CROWN', title: '凤冠璎珞', desc: '珠链与金饰在灯下轻响，像壁画里的璎珞。', pos: '52% 10%', zoom: 1.75 },
    { img: FILE_BASE + 'photo-01.jpg', fallback: 'assets/dance/fallback-01.svg', kicker: 'ARC OF LIGHT', title: '虹弧', desc: '红与金在空气里拉出一条优雅的弧线。', pos: '30% 16%', zoom: 2 },
    { img: FILE_BASE + 'photo-03.jpg', fallback: 'assets/dance/fallback-03.svg', kicker: 'SHADOW DANCERS', title: '影中群舞', desc: '虚化的身影，是神女身后的千手。', pos: '72% 26%', zoom: 1.9 }
  ];

  var N = MOMENTS.length;
  var STEP = 360 / N;
  var AUTOPLAY_MS = 3600;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }

  ring.style.setProperty('--step', STEP + 'deg');

  /* ---------- Build cards & dots ---------- */
  var cards = [];
  var dots = [];

  MOMENTS.forEach(function (m, i) {
    var card = document.createElement('button');
    card.type = 'button';
    card.className = 'orbit-card';
    card.style.setProperty('--i', i);
    card.setAttribute('aria-label', '第 ' + (i + 1) + ' 个瞬间：' + m.title + '。' + m.desc);
    card.setAttribute('aria-pressed', 'false');

    var img = document.createElement('img');
    img.alt = m.title + '，' + m.desc;
    img.width = 800;
    img.height = 1000;
    img.draggable = false;
    img.decoding = 'async';
    img.loading = i < 4 ? 'eager' : 'lazy';
    if (m.pos) img.style.objectPosition = m.pos;
    if (m.zoom && m.zoom !== 1) {
      img.style.transformOrigin = m.pos || '50% 50%';
      img.style.transform = 'scale(' + m.zoom + ')';
    }
    img.addEventListener('error', function () {
      // Local SVG stand-in when the original photo cannot be reached (e.g. served over http)
      if (img.getAttribute('data-fallback-done') || !m.fallback) return;
      img.setAttribute('data-fallback-done', '1');
      img.src = m.fallback;
      img.style.objectPosition = '50% 50%';
      img.style.transformOrigin = '50% 50%';
      img.style.transform = 'none';
    });
    img.src = m.img;

    var cap = document.createElement('span');
    cap.className = 'orbit-card__cap';
    cap.setAttribute('aria-hidden', 'true');
    var b = document.createElement('b');
    b.textContent = pad(i + 1);
    var sp = document.createElement('span');
    sp.textContent = m.kicker;
    cap.appendChild(b);
    cap.appendChild(sp);

    card.appendChild(img);
    card.appendChild(cap);
    card.addEventListener('click', function () { onCardClick(i); });
    ring.appendChild(card);
    cards.push(card);

    var dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'orbit-dot';
    dot.setAttribute('aria-label', '查看第 ' + (i + 1) + ' 个瞬间：' + m.title);
    dot.setAttribute('aria-current', 'false');
    dot.addEventListener('click', function () { goTo(i); restartTimer(); });
    dotsWrap.appendChild(dot);
    dots.push(dot);
  });

  /* ---------- State ---------- */
  var index = 0;
  var angle = 0;
  var paused = false;
  var hoverHold = false;
  var focusHold = false;
  var inView = false;
  var dragging = false;
  var dragged = false;
  var suppressClick = false;
  var capTimer = 0;
  var autoplayId = 0;

  function setActive(i, instant) {
    index = ((i % N) + N) % N;
    for (var k = 0; k < N; k++) {
      var on = k === index;
      cards[k].classList.toggle('is-active', on);
      cards[k].setAttribute('aria-pressed', on ? 'true' : 'false');
      cards[k].tabIndex = on ? 0 : -1;
      dots[k].setAttribute('aria-current', on ? 'true' : 'false');
    }
    var m = MOMENTS[index];
    idxEl.textContent = pad(index + 1);
    if (instant) {
      numEl.textContent = pad(index + 1);
      kickEl.textContent = m.kicker;
      titleEl.textContent = m.title;
      descEl.textContent = m.desc;
      return;
    }
    caption.classList.add('is-swapping');
    window.clearTimeout(capTimer);
    capTimer = window.setTimeout(function () {
      numEl.textContent = pad(index + 1);
      kickEl.textContent = m.kicker;
      titleEl.textContent = m.title;
      descEl.textContent = m.desc;
      caption.classList.remove('is-swapping');
    }, 170);
  }

  function nearestAngle(target) {
    return target + 360 * Math.round((angle - target) / 360);
  }

  function goTo(i) {
    var target = -(((i % N) + N) % N) * STEP;
    angle = nearestAngle(target);
    ring.style.setProperty('--orbit-angle', angle.toFixed(2) + 'deg');
    setActive(i);
  }

  function canAutoplay() {
    if (paused || hoverHold || focusHold || dragging || !inView || document.hidden || !document.hasFocus()) return false;
    if (reduceQ && reduceQ.matches) return false;
    return true;
  }

  function tick() {
    if (canAutoplay()) goTo(index + 1);
  }

  function restartTimer() {
    window.clearInterval(autoplayId);
    autoplayId = window.setInterval(tick, AUTOPLAY_MS);
  }

  function setPaused(p) {
    paused = !!p;
    toggleBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
    toggleBtn.setAttribute('aria-label', paused ? '继续自动旋转' : '暂停自动旋转');
    if (!paused) restartTimer();
  }

  toggleBtn.addEventListener('click', function () { setPaused(!paused); });
  prevBtn.addEventListener('click', function () { goTo(index - 1); restartTimer(); });
  nextBtn.addEventListener('click', function () { goTo(index + 1); restartTimer(); });

  /* ---------- Hover / focus holds ---------- */
  root.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hoverHold = true; });
  root.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hoverHold = false; });
  root.addEventListener('focusin', function () { focusHold = true; });
  root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) focusHold = false; });

  /* ---------- Keyboard ---------- */
  root.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(index - 1); restartTimer(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(index + 1); restartTimer(); }
  });

  /* ---------- Drag to spin ---------- */
  var pointerId = null;
  var startX = 0, startY = 0, startAngle = 0;

  stage.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    startAngle = angle;
    dragged = false;
  });

  stage.addEventListener('pointermove', function (e) {
    if (pointerId === null || e.pointerId !== pointerId) return;
    var dx = e.clientX - startX;
    var dy = e.clientY - startY;
    if (!dragged) {
      if (Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        dragged = true;
        dragging = true;
        root.classList.add('is-dragging');
        try { stage.setPointerCapture(e.pointerId); } catch (err) {}
      } else if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        pointerId = null; // let vertical page scroll win
        return;
      } else {
        return;
      }
    }
    angle = startAngle + dx * 0.32;
    ring.style.setProperty('--orbit-angle', angle.toFixed(2) + 'deg');
  });

  function endDrag(e) {
    if (pointerId === null || (e && e.pointerId !== undefined && e.pointerId !== pointerId)) return;
    pointerId = null;
    if (!dragged) return;
    dragged = false;
    dragging = false;
    root.classList.remove('is-dragging');
    var target = Math.round(-angle / STEP);
    angle = -target * STEP;
    ring.style.setProperty('--orbit-angle', angle.toFixed(2) + 'deg');
    setActive(target);
    suppressClick = true;
    window.setTimeout(function () { suppressClick = false; }, 80);
    restartTimer();
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  function onCardClick(i) {
    if (suppressClick) return;
    if (i !== index) {
      goTo(i);
      restartTimer();
      return;
    }
    // already active → replay caption swap as feedback
    caption.classList.add('is-swapping');
    window.clearTimeout(capTimer);
    capTimer = window.setTimeout(function () { caption.classList.remove('is-swapping'); }, 170);
  }

  /* ---------- Visibility ---------- */
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
    }, { threshold: 0.05 }).observe(root);
  } else {
    inView = true;
  }

  window.addEventListener('blur', function () { /* hasFocus() gate handles this */ });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) restartTimer();
  });

  /* ---------- Boot ---------- */
  setActive(0, true);
  restartTimer();
})();
