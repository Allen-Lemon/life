/* ==========================================================================
   LI SHIYAN · 敦煌神女 — Full-page drifting gold dust & petals overlay
   (Canvas 2D, sprite based, DPR capped, pauses when hidden / reduced motion)
   ========================================================================== */
(function () {
  'use strict';

  var canvas = document.getElementById('snowCanvas');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var reduceQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduced = !!(reduceQuery && reduceQuery.matches);

  var w = 0, h = 0, dpr = 1;
  var flakes = [];
  var sprites = [];
  var rafId = 0;
  var running = false;
  var lastNow = 0;
  var time = 0;
  var gust = 0;

  /* Soft round sprite pre-rendered once per colour: gold dust, pale gold, cinnabar petal, malachite */
  function makeSprite(rgb) {
    var size = 64;
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    var grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(' + rgb + ',1)');
    grad.addColorStop(0.32, 'rgba(' + rgb + ',0.85)');
    grad.addColorStop(0.7, 'rgba(' + rgb + ',0.22)');
    grad.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }
  sprites = [makeSprite('255,214,150'), makeSprite('255,240,214'), makeSprite('255,150,120'), makeSprite('160,232,220')];

  function rand(a, b) { return a + Math.random() * (b - a); }

  function makeFlake(anywhere) {
    var depth = Math.random();
    var kindRoll = Math.random();
    var kind = kindRoll < 0.58 ? 0 : (kindRoll < 0.82 ? 1 : (kindRoll < 0.94 ? 2 : 3));
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -12,
      r: rand(0.9, 2.0) + depth * 1.9,
      vy: rand(10, 22) + depth * 24,
      sway: rand(12, 34) + depth * 20,
      swayFreq: rand(0.3, 0.8),
      phase: Math.random() * Math.PI * 2,
      alpha: rand(0.35, 0.8) * (0.55 + depth * 0.45),
      depth: depth,
      kind: kind,
      spin: rand(-1.2, 1.2)
    };
  }

  function build() {
    var count = Math.max(28, Math.min(92, Math.round((w * h) / 19000)));
    flakes = [];
    for (var i = 0; i < count; i++) flakes.push(makeFlake(true));
  }

  function measure() {
    w = window.innerWidth;
    h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    var sy = window.pageYOffset || document.documentElement.scrollTop || 0;
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      var span = h + 24;
      var y = (f.y - sy * (0.08 + f.depth * 0.3)) % span;
      if (y < -12) y += span;
      y -= 12;
      var x = f.x;
      var size = f.r * 2.6;
      ctx.globalAlpha = f.alpha;
      ctx.drawImage(sprites[f.kind], x - size / 2, y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  function tick(now) {
    if (!running) return;
    rafId = window.requestAnimationFrame(tick);
    var dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    time += dt;
    gust *= Math.exp(-dt * 2.6);
    if (gust < 0.5) gust = 0;

    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      var fall = f.vy + gust * (0.5 + f.depth);
      f.y += fall * dt;
      f.x += (Math.sin(time * f.swayFreq + f.phase) * f.sway + gust * 0.35 * (f.depth - 0.35)) * dt;
      if (f.y > h + 12) { f.y = -12; f.x = Math.random() * w; }
      if (f.y < -30 && gust === 0) f.y = h + 10;
      if (f.x < -20) f.x = w + 16;
      else if (f.x > w + 20) f.x = -16;
    }
    draw();
  }

  function start() {
    if (running || reduced || document.hidden) return;
    running = true;
    lastNow = window.performance && performance.now ? performance.now() : Date.now();
    rafId = window.requestAnimationFrame(tick);
  }
  function stop() {
    running = false;
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function gustUp(strength) {
    gust = Math.min(320, gust + (strength || 1) * 150);
    if (reduced) return;
    if (!running) start();
  }

  function onReduceChange() {
    reduced = !!(reduceQuery && reduceQuery.matches);
    if (reduced) { stop(); draw(); } else start();
  }

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      measure();
      if (reduced) draw();
    }, 140);
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop(); else start();
  });
  if (reduceQuery) {
    if (reduceQuery.addEventListener) reduceQuery.addEventListener('change', onReduceChange);
    else if (reduceQuery.addListener) reduceQuery.addListener(onReduceChange);
  }

  measure();
  if (reduced) draw(); else start();

  window.SnowFall = { gust: gustUp };
})();
