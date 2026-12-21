/* ==========================================================================
   LI SHIYAN · 敦煌神女 — Hero 3D scene (raw WebGL, zero dependencies)
   A point-cloud "celestial instrument": silk ribbons spiralling around a
   gyroscope halo, a blooming lotus base, drifting gold dust and stars
   + a 4-point sparkle. Drag to rotate, click empty space to burst.
   ========================================================================== */
(function () {
  'use strict';

  var canvas = document.getElementById('treeCanvas');
  var fallback = document.getElementById('heroFallback');
  if (!canvas) return;

  function showFallback() {
    canvas.hidden = true;
    if (fallback) fallback.hidden = false;
  }

  var gl = null;
  try {
    gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' }) ||
         canvas.getContext('experimental-webgl');
  } catch (e) { gl = null; }

  if (!gl) {
    showFallback();
    window.TreeScene = { burst: function () {}, supported: false };
    return;
  }

  /* ---------- GLSL ---------- */
  var VERT = [
    'attribute vec3 aPos;',
    'attribute vec3 aColor;',
    'attribute float aSize;',
    'attribute float aSeed;',
    'attribute float aKind;',
    'uniform float uTime, uRotY, uTilt, uFocal, uScale, uAspect, uPointScale, uBurst, uIgnite;',
    'uniform vec2 uOffset;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main() {',
    '  vec3 p = aPos;',
    '  float alpha = 1.0;',
    '  if (aKind > 2.5) {',
    '    float fall = mod(p.y + 1.6 - uTime * (0.05 + aSeed * 0.09), 3.4) - 1.6;',
    '    p.y = fall + 0.1;',
    '    p.x += sin(uTime * (0.3 + aSeed * 0.5) + aSeed * 30.0) * 0.13;',
    '    p.z += cos(uTime * (0.25 + aSeed * 0.4) + aSeed * 17.0) * 0.13;',
    '    float life = smoothstep(-1.6, -1.05, fall) * (1.0 - smoothstep(1.05, 1.6, fall));',
    '    alpha *= 0.3 + 0.7 * life;',
    '  }',
    '  float tw = 0.68 + 0.32 * sin(uTime * (1.1 + aSeed * 2.6) + aSeed * 47.0);',
    '  if (aKind < 0.5) {',
    '    alpha *= tw;',
    '  } else if (aKind < 1.5) {',
    '    vec3 radial = normalize(vec3(p.x, 0.12, p.z) + 0.0001);',
    '    p += radial * 0.03 * sin(uTime * 1.4 + aSeed * 40.0);',
    '    alpha *= 0.72 + 0.28 * sin(uTime * 2.3 + aSeed * 60.0);',
    '  } else if (aKind < 2.5) {',
    '    alpha *= 0.4 + 0.6 * tw;',
    '  }',
    '  float cy = cos(uRotY), sy = sin(uRotY);',
    '  vec3 q = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);',
    '  float cx = cos(uTilt), sx = sin(uTilt);',
    '  q = vec3(q.x, q.y * cx - q.z * sx, q.y * sx + q.z * cx);',
    '  if (uBurst > 0.0001) {',
    '    vec3 dir = normalize(vec3(p.x, 0.6, p.z) + 0.0001);',
    '    float b = uBurst * (0.5 + 0.5 * aSeed);',
    '    q += dir * b * (0.85 + aSeed * 0.75);',
    '    q.y += b * 0.22 * sin(aSeed * 30.0 + uTime * 4.0);',
    '  }',
    '  float persp = uFocal / (uFocal - q.z);',
    '  vec2 ndc = vec2(q.x * persp * uScale / uAspect + uOffset.x, q.y * persp * uScale + uOffset.y);',
    '  gl_Position = vec4(ndc, 0.0, 1.0);',
    '  float size = aSize * uPointScale * persp * (0.82 + 0.18 * tw);',
    '  gl_PointSize = clamp(size * (0.45 + 0.55 * uIgnite), 1.0, 64.0);',
    '  vColor = aColor * (0.58 + 0.42 * tw) * (0.28 + 0.72 * uIgnite);',
    '  vAlpha = alpha * (0.32 + 0.68 * uIgnite);',
    '}'
  ].join('\n');

  var FRAG = [
    'precision mediump float;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main() {',
    '  vec2 c = gl_PointCoord - 0.5;',
    '  float d = length(c);',
    '  float a = smoothstep(0.5, 0.02, d);',
    '  a = pow(a, 2.1);',
    '  float core = smoothstep(0.16, 0.0, d);',
    '  vec3 col = vColor + vec3(1.0, 0.92, 0.8) * core * 0.65;',
    '  gl_FragColor = vec4(col * a * vAlpha, a * vAlpha);',
    '}'
  ].join('\n');

  /* 4-point sparkle star (astroid SDF + soft glow + cross rays) */
  var STAR_VERT = [
    'attribute vec2 aUnit;',
    'uniform vec2 uStarPos;',
    'uniform float uStarSize;',
    'void main() {',
    '  gl_Position = vec4(uStarPos + aUnit * 0.0, 0.0, 1.0);',
    '  gl_PointSize = uStarSize;',
    '}'
  ].join('\n');

  var STAR_FRAG = [
    'precision mediump float;',
    'uniform float uTime;',
    'uniform float uFlash;',
    'void main() {',
    '  vec2 p = (gl_PointCoord - 0.5) * vec2(1.0, -1.0) * 2.0;',
    '  float ax = abs(p.x);',
    '  float ay = abs(p.y);',
    '  float len = length(p);',
    '  float s = pow(ax, 0.55) + pow(ay, 0.55);',
    '  float body = smoothstep(1.02, 0.84, s);',
    '  float glow = exp(-len * 2.4) * 0.45;',
    '  float rays = (exp(-ax * 15.0) * exp(-ay * 1.5) + exp(-ay * 15.0) * exp(-ax * 1.5)) * 0.5;',
    '  float pulse = 0.88 + 0.12 * sin(uTime * 3.1);',
    '  float a = clamp(body * pulse + (glow + rays * 0.55) * (1.0 - body) + uFlash * 0.22, 0.0, 1.0);',
    '  vec3 gold = vec3(1.0, 0.78, 0.45);',
    '  vec3 warm = vec3(1.0, 0.97, 0.88);',
    '  vec3 col = mix(gold, warm, smoothstep(0.7, 0.0, s));',
    '  gl_FragColor = vec4(col * a, a);',
    '}'
  ].join('\n');

  function compile(type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      if (window.console) console.warn('[TreeScene] shader error:', gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }

  function createProgram(vsSrc, fsSrc) {
    var vs = compile(gl.VERTEX_SHADER, vsSrc);
    var fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      if (window.console) console.warn('[TreeScene] link error:', gl.getProgramInfoLog(prog));
      return null;
    }
    return prog;
  }

  var progP = createProgram(VERT, FRAG);
  var progS = createProgram(STAR_VERT, STAR_FRAG);
  if (!progP || !progS) { showFallback(); window.TreeScene = { burst: function () {}, supported: false }; return; }

  /* ---------- Particle data ---------- */
  var TAU = Math.PI * 2;
  var STAR_Y = 1.46;
  var SPAN = 3.25;

  var cssW = 1, cssH = 1, dpr = 1;
  var isSmall = false;
  var hasBuilt = false;

  /* Mineral pigment palette (linear-ish RGB) */
  var C = {
    gold: [1.0, 0.77, 0.43],
    goldLight: [1.0, 0.9, 0.68],
    pale: [1.0, 0.95, 0.84],
    white: [1.0, 0.97, 0.92],
    cinnabar: [1.0, 0.42, 0.30],
    deepRed: [0.70, 0.2, 0.15],
    lotus: [1.0, 0.68, 0.72],
    teal: [0.31, 0.8, 0.7],
    azure: [0.4, 0.66, 0.95],
    ice: [0.78, 0.9, 1.0]
  };

  var buffers = { pos: null, color: null, size: null, seed: null, kind: null, count: 0 };
  var starUnitBuf = null;

  function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  function buildParticles() {
    var small = cssW < 900;
    var k = small ? 0.62 : 1;
    var nDust = small ? 260 : 440;
    var nStars = small ? 150 : 230;

    var posA = [], colA = [], sizeA = [], seedA = [], kindA = [];
    function put(px, py, pz, c, s, kd) {
      posA.push(px, py, pz);
      colA.push(c[0], c[1], c[2]);
      sizeA.push(s);
      seedA.push(Math.random());
      kindA.push(kd);
    }

    var i, a, t;

    /* 1) Flying silk ribbons — three spiralling point bands */
    var RIBBONS = [
      { phase: 0.5, turns: 1.55, dir: 1, y0: -1.28, y1: 1.22, r0: 0.30, rMid: 0.82, w: 0.10, cm: C.cinnabar, ce: C.goldLight, n: Math.round(300 * k) },
      { phase: 0.5 + Math.PI, turns: 1.8, dir: 1, y0: -1.22, y1: 1.26, r0: 0.34, rMid: 0.72, w: 0.09, cm: C.teal, ce: C.gold, n: Math.round(300 * k) },
      { phase: 2.4, turns: 1.25, dir: -1, y0: -1.12, y1: 1.12, r0: 0.50, rMid: 0.96, w: 0.08, cm: C.gold, ce: C.cinnabar, n: Math.round(260 * k) }
    ];
    for (var ri = 0; ri < RIBBONS.length; ri++) {
      var rb = RIBBONS[ri];
      for (var j = 0; j < rb.n; j++) {
        t = Math.random();
        var ang = rb.phase + rb.dir * rb.turns * TAU * t;
        var bulge = Math.pow(Math.sin(Math.PI * t), 0.85);
        var R = rb.r0 + (rb.rMid - rb.r0) * bulge;
        var y = rb.y0 + (rb.y1 - rb.y0) * t + 0.05 * Math.sin(t * TAU * 1.5 + rb.phase);
        var ux = Math.cos(ang), uz = Math.sin(ang);
        var s = Math.random() + Math.random() - 1; // -1..1 band position
        var hw = rb.w * (0.42 + 0.58 * Math.pow(Math.sin(Math.PI * Math.min(1, t + 0.02)), 0.6));
        var wave = Math.sin(t * TAU * 1.8 + rb.phase) * hw * 0.45;
        var edge = Math.abs(s);
        var rc = mix(rb.cm, rb.ce, Math.pow(edge, 1.6));
        if (Math.random() < 0.06) rc = C.goldLight;
        put(ux * R + ux * s * hw, y + s * wave, uz * R + uz * s * hw + (Math.random() - 0.5) * 0.02,
          rc, (0.015 + Math.random() * 0.015) * (1 + edge * 0.5), 1);
      }
    }

    /* 2) Halo — a gyroscope of two rings + an outer ring of beads */
    var HALO_Y = 0.22, HALO_R = 0.94, HALO_Z = -0.55;
    var haloCols = [C.gold, C.goldLight, C.white, C.gold, C.azure];
    var nH = Math.round(150 * k);
    for (i = 0; i < nH; i++) {
      a = Math.random() * TAU;
      put(Math.cos(a) * HALO_R, HALO_Y + Math.sin(a) * HALO_R, HALO_Z + (Math.random() - 0.5) * 0.03,
        haloCols[i % haloCols.length], 0.02 + Math.random() * 0.014, 0);
    }
    var nH2 = Math.round(70 * k);
    for (i = 0; i < nH2; i++) {
      a = Math.random() * TAU;
      put(Math.cos(a) * (HALO_R + 0.075), HALO_Y + Math.sin(a) * (HALO_R + 0.075), HALO_Z + (Math.random() - 0.5) * 0.03,
        i % 3 === 0 ? C.goldLight : C.teal, 0.016 + Math.random() * 0.01, 0);
    }
    for (i = 0; i < nH; i++) {
      a = Math.random() * TAU;
      var rr = HALO_R + (Math.random() - 0.5) * 0.02;
      put(Math.cos(a) * rr, HALO_Y + (Math.random() - 0.5) * 0.025, Math.sin(a) * rr,
        haloCols[(i + 2) % haloCols.length], 0.018 + Math.random() * 0.014, 0);
    }
    var nBeads = small ? 22 : 34;
    for (i = 0; i < nBeads; i++) {
      var th = Math.random() * TAU;
      var ph = Math.acos(2 * Math.random() - 1);
      var br = 1.08 + Math.random() * 0.16;
      put(Math.sin(ph) * Math.cos(th) * br, HALO_Y + Math.cos(ph) * br, Math.sin(ph) * Math.sin(th) * br,
        i % 4 === 0 ? C.ice : C.white, 0.018 + Math.random() * 0.012, 0);
    }

    /* 3) Lotus base — three tiers of petals opening upward */
    function petalRing(count, rBase, len, rise, width, baseCol, tipCol, perPetal, yBase) {
      var m = Math.max(6, Math.round(perPetal * k));
      for (var pk = 0; pk < count; pk++) {
        var ang0 = (pk / count) * TAU + (Math.random() - 0.5) * 0.05;
        var dx = Math.cos(ang0), dz = Math.sin(ang0);
        var tx = -dz, tz = dx;
        for (var p = 0; p < m; p++) {
          var ps = Math.random();
          var lobe = Math.sin(Math.PI * Math.min(1, ps * 0.92 + 0.04));
          var pr = rBase + len * ps;
          var py = yBase + rise * Math.pow(ps, 1.55) + (Math.random() - 0.5) * 0.025;
          var off = (Math.random() + Math.random() - 1) * width * Math.pow(lobe, 0.7);
          var pEdge = Math.abs(off) / (width + 0.0001);
          var pc = mix(baseCol, tipCol, Math.pow(ps, 0.9));
          if (pEdge > 0.62 && Math.random() < 0.55) pc = C.goldLight;
          put(dx * pr + tx * off, py, dz * pr + tz * off, pc, 0.016 + Math.random() * 0.016, 1);
        }
      }
    }
    var LOTUS_Y = -1.42;
    petalRing(14, 0.16, 0.84, 0.46, 0.2, C.deepRed, C.lotus, 40, LOTUS_Y);
    petalRing(10, 0.10, 0.54, 0.34, 0.16, C.cinnabar, C.pale, 32, LOTUS_Y + 0.02);
    petalRing(6, 0.06, 0.30, 0.22, 0.12, C.goldLight, C.white, 24, LOTUS_Y + 0.04);
    var nCore = small ? 26 : 44;
    for (i = 0; i < nCore; i++) {
      var ga = Math.random() * TAU, gr = Math.random() * 0.09;
      put(Math.cos(ga) * gr, LOTUS_Y + 0.06 + Math.random() * 0.08, Math.sin(ga) * gr,
        C.goldLight, 0.02 + Math.random() * 0.02, 0);
    }

    /* 4) Drifting gold dust & petals (kind 3 loops vertically in the shader) */
    for (i = 0; i < nDust; i++) {
      var da = Math.random() * TAU;
      var dr = 0.45 + Math.pow(Math.random(), 0.8) * 1.4;
      var dy = -1.6 + Math.random() * 3.3;
      var dp = Math.random();
      var dc = dp < 0.55 ? C.goldLight : (dp < 0.78 ? C.pale : (dp < 0.92 ? C.teal : C.cinnabar));
      put(Math.cos(da) * dr, dy, Math.sin(da) * dr, dc, 0.012 + Math.random() * 0.022, 3);
    }

    /* 5) Far stars in a spherical shell */
    for (i = 0; i < nStars; i++) {
      var sa = Math.random() * TAU;
      var sp = Math.acos(2 * Math.random() - 1);
      var sr = 1.55 + Math.random() * 0.85;
      var sc = i % 5 === 0 ? C.ice : (i % 3 === 0 ? C.gold : C.white);
      put(Math.sin(sp) * Math.cos(sa) * sr, Math.cos(sp) * sr, Math.sin(sp) * Math.sin(sa) * sr,
        sc, 0.012 + Math.random() * 0.018, 0);
    }

    buffers.count = sizeA.length;
    function buf(arr) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); return b; }
    buffers.pos = buf(posA);
    buffers.color = buf(colA);
    buffers.size = buf(sizeA);
    buffers.seed = buf(seedA);
    buffers.kind = buf(kindA);
    hasBuilt = true;
  }

  /* ---------- Locations ---------- */
  var locP = {
    aPos: gl.getAttribLocation(progP, 'aPos'),
    aColor: gl.getAttribLocation(progP, 'aColor'),
    aSize: gl.getAttribLocation(progP, 'aSize'),
    aSeed: gl.getAttribLocation(progP, 'aSeed'),
    aKind: gl.getAttribLocation(progP, 'aKind'),
    uTime: gl.getUniformLocation(progP, 'uTime'),
    uRotY: gl.getUniformLocation(progP, 'uRotY'),
    uTilt: gl.getUniformLocation(progP, 'uTilt'),
    uFocal: gl.getUniformLocation(progP, 'uFocal'),
    uScale: gl.getUniformLocation(progP, 'uScale'),
    uAspect: gl.getUniformLocation(progP, 'uAspect'),
    uPointScale: gl.getUniformLocation(progP, 'uPointScale'),
    uBurst: gl.getUniformLocation(progP, 'uBurst'),
    uIgnite: gl.getUniformLocation(progP, 'uIgnite'),
    uOffset: gl.getUniformLocation(progP, 'uOffset')
  };
  var locS = {
    aUnit: gl.getAttribLocation(progS, 'aUnit'),
    uStarPos: gl.getUniformLocation(progS, 'uStarPos'),
    uStarSize: gl.getUniformLocation(progS, 'uStarSize'),
    uTime: gl.getUniformLocation(progS, 'uTime'),
    uFlash: gl.getUniformLocation(progS, 'uFlash')
  };

  starUnitBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, starUnitBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0]), gl.STATIC_DRAW);

  /* ---------- State ---------- */
  var reduceQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduced = !!(reduceQuery && reduceQuery.matches);

  var time = 0;
  var yaw = 0.6;
  var tilt = 0.02;
  var targetTilt = 0.02;
  var spinVel = 0;
  var burstV = 0;
  var burstVel = 0;
  var flash = 0;
  var ignite = 0.1;
  var igniteStart = false;

  var geo = { scale: 0.45, offX: 0.46, offY: 0.02, focal: 3.3, pointScale: 200, starCss: 150, maxPoint: 64 };

  var dragging = false;
  var moved = 0;
  var lastX = 0, lastY = 0, lastT = 0;
  var downX = 0, downY = 0, downT = 0;
  var activeId = null;

  var inView = true;
  var pageVisible = !document.hidden;
  var rafId = 0;
  var running = false;
  var lastNow = 0;

  /* ---------- Layout ---------- */
  function measure() {
    var rect = canvas.getBoundingClientRect();
    cssW = Math.max(1, rect.width);
    cssH = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var small = cssW < 900;
    if (small !== isSmall || !hasBuilt) {
      isSmall = small;
    }

    var bw = Math.max(1, Math.round(cssW * dpr));
    var bh = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }

    var mobile = cssW <= 900 || cssW < cssH * 0.95;
    if (mobile) {
      var hero = canvas.parentElement;
      var padB = 380;
      try { padB = parseFloat(window.getComputedStyle(hero).paddingBottom) || 380; } catch (e2) {}
      var targetH = Math.min(Math.max(cssW * 0.84, 300), 460);
      geo.scale = (targetH / (cssH / 2)) / SPAN;
      geo.offX = 0;
      var centerPx = cssH - Math.max(padB - 20, targetH * 0.5) * 0.56;
      geo.offY = 1 - 2 * (centerPx / cssH);
      geo.focal = 3.5;
      geo.starCss = targetH * 0.24;
    } else {
      var targetHd = Math.min(Math.max(cssH * 0.7, 420), 720);
      geo.scale = (targetHd / (cssH / 2)) / SPAN;
      geo.offX = cssW < 1180 ? 0.42 : 0.46;
      geo.offY = 0.02;
      geo.focal = 3.3;
      geo.starCss = targetHd * 0.23;
    }
    geo.pointScale = geo.scale * (cssH / 2) * dpr;
    try {
      var range = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
      if (range && range[1]) geo.maxPoint = range[1];
    } catch (e3) {}

    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  /* ---------- Rendering ---------- */
  function bindAttr(buf, loc, sizeN) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, sizeN, gl.FLOAT, false, 0, 0);
  }

  function drawFrame(dt) {
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    var cx = Math.cos(tilt), sx = Math.sin(tilt);

    // particles
    gl.useProgram(progP);
    bindAttr(buffers.pos, locP.aPos, 3);
    bindAttr(buffers.color, locP.aColor, 3);
    bindAttr(buffers.size, locP.aSize, 1);
    bindAttr(buffers.seed, locP.aSeed, 1);
    bindAttr(buffers.kind, locP.aKind, 1);
    gl.uniform1f(locP.uTime, time);
    gl.uniform1f(locP.uRotY, yaw);
    gl.uniform1f(locP.uTilt, tilt);
    gl.uniform1f(locP.uFocal, geo.focal);
    gl.uniform1f(locP.uScale, geo.scale);
    gl.uniform1f(locP.uAspect, cssW / cssH);
    gl.uniform1f(locP.uPointScale, geo.pointScale);
    gl.uniform1f(locP.uBurst, burstV);
    gl.uniform1f(locP.uIgnite, ignite);
    gl.uniform2f(locP.uOffset, geo.offX, geo.offY);
    gl.drawArrays(gl.POINTS, 0, buffers.count);

    // sparkle star sits on the axis above the ribbons (follows tilt + burst only)
    var wy = STAR_Y + burstV * 0.3;
    var y1 = wy * cx;
    var z1 = wy * sx;
    var persp = geo.focal / (geo.focal - z1);
    var starNdcX = geo.offX;
    var starNdcY = y1 * persp * geo.scale + geo.offY;
    var starSize = geo.starCss * persp * (1 + burstV * 0.22) * (0.94 + 0.06 * Math.sin(time * 2.4)) * dpr;
    starSize = Math.min(Math.max(starSize, 20 * dpr), geo.maxPoint);

    gl.useProgram(progS);
    if (locS.aUnit >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, starUnitBuf);
      gl.enableVertexAttribArray(locS.aUnit);
      gl.vertexAttribPointer(locS.aUnit, 2, gl.FLOAT, false, 0, 0);
    }
    gl.uniform2f(locS.uStarPos, starNdcX, starNdcY);
    gl.uniform1f(locS.uStarSize, starSize);
    gl.uniform1f(locS.uTime, time);
    gl.uniform1f(locS.uFlash, flash);
    gl.drawArrays(gl.POINTS, 0, 1);
  }

  function tick(now) {
    if (!running) return;
    rafId = window.requestAnimationFrame(tick);
    var dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    time += dt;

    // ignite intro
    if (igniteStart && ignite < 1) ignite = Math.min(1, ignite + dt * 0.72);

    // rotation + inertia
    if (!dragging) {
      yaw += (spinVel + 0.16) * dt;
      spinVel *= Math.exp(-dt * 2.4);
      if (Math.abs(spinVel) < 0.002) spinVel = 0;
    }
    // tilt easing
    tilt += (targetTilt - tilt) * Math.min(1, dt * 4.5);

    // burst spring
    if (burstV !== 0 || burstVel !== 0) {
      burstVel += (-burstV * 42 - burstVel * 8.2) * dt;
      burstV += burstVel * dt;
      if (Math.abs(burstV) < 0.0006 && Math.abs(burstVel) < 0.01) { burstV = 0; burstVel = 0; }
    }
    flash *= Math.exp(-dt * 3.2);
    if (flash < 0.002) flash = 0;

    drawFrame(dt);
  }

  function start() {
    if (running || reduced) return;
    if (!inView || !pageVisible) return;
    running = true;
    lastNow = window.performance && performance.now ? performance.now() : Date.now();
    rafId = window.requestAnimationFrame(tick);
  }
  function stop() {
    running = false;
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function renderStatic() {
    // reduced-motion: a single calm, fully lit frame
    ignite = 1;
    burstV = 0; burstVel = 0; spinVel = 0; flash = 0;
    yaw = 0.6; tilt = 0.03;
    drawFrame(0);
  }

  /* ---------- Public burst ---------- */
  function burst(strength) {
    if (reduced) return;
    var s = typeof strength === 'number' ? strength : 1;
    burstVel += 2.4 * s;
    flash = Math.min(1, flash + 0.75 * s);
    if (ignite < 1) igniteStart = true;
    if (!running) start();
  }

  /* ---------- Pointer interaction ---------- */
  canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true;
    activeId = e.pointerId;
    moved = 0;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    downT = lastT = (window.performance && performance.now ? performance.now() : Date.now());
    spinVel = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch (e1) {}
    canvas.classList.add('is-dragging');
  });

  canvas.addEventListener('pointermove', function (e) {
    if (dragging && e.pointerId === activeId) {
      var now = (window.performance && performance.now ? performance.now() : Date.now());
      var dx = e.clientX - lastX;
      var dy = e.clientY - lastY;
      moved += Math.abs(dx) + Math.abs(dy);
      var dts = Math.max(8, now - lastT) / 1000;
      if (Math.abs(dx) < 200) {
        yaw += dx * 0.0065;
        spinVel = Math.max(-5, Math.min(5, (dx * 0.0065) / dts));
      }
      targetTilt = Math.max(-0.08, Math.min(0.12, targetTilt + dy * 0.0012));
      lastX = e.clientX; lastY = e.clientY; lastT = now;
      if (reduced) renderStatic();
    }
  });

  function endDrag(e) {
    if (!dragging || (e.pointerId !== undefined && e.pointerId !== activeId)) return;
    dragging = false;
    activeId = null;
    canvas.classList.remove('is-dragging');
    var now = (window.performance && performance.now ? performance.now() : Date.now());
    var quick = now - downT < 420;
    if (moved < 8 && quick) {
      // treat as a click on empty space → golden burst
      spinVel = 0;
      burst(1);
      try { document.dispatchEvent(new CustomEvent('tree:burst', { detail: { source: 'canvas' } })); } catch (e2) {}
    }
    targetTilt = 0.02;
    lastT = now;
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // Gentle pointer tilt across the hero on fine pointers
  if (window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var heroEl = canvas.parentElement;
    heroEl.addEventListener('pointermove', function (e) {
      if (dragging) return;
      var r = heroEl.getBoundingClientRect();
      var py = (e.clientY - r.top) / Math.max(1, r.height);
      targetTilt = Math.max(-0.07, Math.min(0.1, (0.5 - py) * 0.16 + 0.02));
    });
    heroEl.addEventListener('pointerleave', function () { if (!dragging) targetTilt = 0.02; });
  }

  // "点亮星辉" button
  var igniteBtn = document.getElementById('igniteBtn');
  if (igniteBtn) {
    igniteBtn.addEventListener('click', function () {
      igniteStart = true;
      burst(1.15);
      try { document.dispatchEvent(new CustomEvent('tree:burst', { detail: { source: 'button' } })); } catch (e4) {}
      if (reduced) { ignite = 1; renderStatic(); }
    });
  }

  /* ---------- Lifecycle ---------- */
  function onLoaded() {
    igniteStart = true;
    if (reduced) { renderStatic(); return; }
    start();
  }
  document.addEventListener('noel:loaded', onLoaded);
  if (document.documentElement.classList.contains('is-loaded')) {
    onLoaded();
  } else {
    // safety: start lighting up after a short delay even if the event is missed
    window.setTimeout(function () {
      if (!igniteStart) onLoaded();
    }, 3600);
  }

  function onResize() {
    measure();
    if (reduced) renderStatic();
    else if (!running && inView && pageVisible) start();
  }

  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function () { onResize(); });
    ro.observe(canvas);
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', function () { window.setTimeout(onResize, 120); });

  document.addEventListener('visibilitychange', function () {
    pageVisible = !document.hidden;
    if (pageVisible) start(); else stop();
  });

  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      if (inView) start(); else stop();
    }, { threshold: 0.01 });
    io.observe(canvas);
  }

  function onReduceChange() {
    reduced = !!(reduceQuery && reduceQuery.matches);
    if (reduced) { stop(); renderStatic(); }
    else { start(); }
  }
  if (reduceQuery) {
    if (reduceQuery.addEventListener) reduceQuery.addEventListener('change', onReduceChange);
    else if (reduceQuery.addListener) reduceQuery.addListener(onReduceChange);
  }

  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    stop();
    showFallback();
  }, false);

  // Boot: build the point cloud once the hero has real dimensions
  measure();
  buildParticles();
  if (reduced) {
    renderStatic();
  } else {
    drawFrame(0);
    start();
  }

  window.TreeScene = { burst: burst, supported: true };
})();
