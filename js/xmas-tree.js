/* ==========================================================================
   LI SHIYAN · 敦煌神女 × 圣诞奇遇夜 — 3D Photo Christmas Tree (full 3D)
   A real-looking fir tree in Canvas 2D: five layered skirts of fir-branch
   foliage puffs (pre-rendered needle sprites, lit by a view-space light),
   spiral string lights, red-and-gold pot, snow podium with a light ring,
   wrapped gift boxes, shaded red/gold baubles, photo baubles (uploaded
   images, centre-cropped to 320px, stored in localStorage only) and a
   glowing star.
   Rotate: drag any direction (360° yaw + pitch, inertia) · bottom toolbar:
   zoom in/out, reset view, pause auto-spin · zoom: wheel / pinch / dblclick.
   ========================================================================== */
(function () {
  'use strict';

  var canvas = document.getElementById('xmasCanvas');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var input = document.getElementById('photoInput');
  var countEl = document.getElementById('xmasCount');
  var emptyEl = document.getElementById('xmasEmpty');
  var thumbsEl = document.getElementById('xmasThumbs');
  var statusEl = document.getElementById('xmasStatus');
  var clearBtn = document.getElementById('xmasClear');
  var resetBtn = document.getElementById('xmasReset');
  var spinBtn = document.getElementById('xmasSpin');
  var zoomInBtn = document.getElementById('xmasZoomIn');
  var zoomOutBtn = document.getElementById('xmasZoomOut');
  var dialog = document.getElementById('xmasDialog');
  var dlgImg = document.getElementById('xmasDialogImg');
  var dlgCap = document.getElementById('xmasDialogCap');
  var dlgClose = document.getElementById('xmasDialogClose');
  var dlgRemove = document.getElementById('xmasDialogRemove');

  var reduceQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduced = !!(reduceQ && reduceQ.matches);

  var KEY = 'shiyan2026:xmasphotos:v1';
  var MAX_PHOTOS = 18;
  var TARGET = 320;
  var TAU = Math.PI * 2;

  /* ---------- World geometry ---------- */
  var Y_TOP = 1.16, Y_BASE = -1.02, TREE_H = Y_TOP - Y_BASE, R_BASE = 0.84;
  var GROUND_Y = Y_BASE - 0.26;
  var GROUND_R = 0.88;
  var FOCAL = 3.6;
  var GOLDEN = 2.399963229728653;
  var DEFAULT_YAW = 0.6, DEFAULT_PITCH = 0.14;
  var PITCH_MIN = -1.12, PITCH_MAX = 1.25;
  var ZOOM_MIN = 0.55, ZOOM_MAX = 2.4;

  /* Directional light (view space) */
  var LX = -0.42, LY = 0.62, LZ = 0.66;

  /* Five classic fir-tree tiers (t from apex 0 → base 1) */
  var TIER_EDGES = [0, 0.20, 0.40, 0.60, 0.80, 1.0];
  var TIER_MAX = [0.30, 0.50, 0.68, 0.85, 1.0];
  var TIER_COUNT = 5;

  function coneY(t) { return Y_TOP - TREE_H * t; }
  function tierRadius(t) {
    t = Math.min(1, Math.max(0, t));
    for (var i = 0; i < TIER_COUNT; i++) {
      if (t <= TIER_EDGES[i + 1] || i === TIER_COUNT - 1) {
        var local = (t - TIER_EDGES[i]) / (TIER_EDGES[i + 1] - TIER_EDGES[i]);
        return R_BASE * TIER_MAX[i] * (0.30 + 0.70 * local);
      }
    }
    return R_BASE;
  }

  /* ---------- Palette & sprites ---------- */
  var LIGHTS = ['255,210,122', '255,243,217', '255,107,94', '143,242,207', '191,230,255'];
  var BAUBLE_COLS = ['255,107,94', '255,197,110', '60,200,168', '255,243,217'];
  var GIFT_DEFS = [
    { ang: 0.35, rad: 0.60, hx: 0.15, hy: 0.12, hz: 0.15, base: [228, 60, 50], rib: [255, 214, 122], spin: 0.35 },
    { ang: 1.50, rad: 0.64, hx: 0.12, hy: 0.15, hz: 0.12, base: [32, 140, 92], rib: [255, 238, 214], spin: -0.25 },
    { ang: 2.75, rad: 0.58, hx: 0.13, hy: 0.10, hz: 0.13, base: [214, 150, 52], rib: [200, 44, 40], spin: 0.1 },
    { ang: 3.95, rad: 0.62, hx: 0.11, hy: 0.13, hz: 0.11, base: [244, 240, 236], rib: [226, 58, 50], spin: 0.5 },
    { ang: 5.15, rad: 0.60, hx: 0.14, hy: 0.09, hz: 0.12, base: [228, 60, 50], rib: [125, 230, 184], spin: -0.5 }
  ];

  function makeGlow(rgb) {
    var s = 64, c = document.createElement('canvas');
    c.width = c.height = s;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(' + rgb + ',1)');
    gr.addColorStop(0.25, 'rgba(' + rgb + ',0.72)');
    gr.addColorStop(0.55, 'rgba(' + rgb + ',0.22)');
    gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    return c;
  }
  var LIGHT_GLOWS = [], BAUBLE_GLOWS = [];
  (function () {
    var i;
    for (i = 0; i < LIGHTS.length; i++) LIGHT_GLOWS.push(makeGlow(LIGHTS[i]));
    for (i = 0; i < BAUBLE_COLS.length; i++) BAUBLE_GLOWS.push(makeGlow(BAUBLE_COLS[i]));
  })();

  function rgbCss(c, shade) {
    var r = c[0] * shade, g = c[1] * shade, b = c[2] * shade;
    if (r > 255) r = 255;
    if (g > 255) g = 255;
    if (b > 255) b = 255;
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }
  function shadeRgba(c, lv, a) {
    var r = c[0] * lv, g = c[1] * lv, b = c[2] * lv;
    if (r > 255) r = 255;
    if (g > 255) g = 255;
    if (b > 255) b = 255;
    return 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + a.toFixed(3) + ')';
  }

  /* ---------- Fir foliage puffs (true fir-green needle clusters) ---------- */
  var FOLIAGE = [
    { light: [136, 218, 130], mid: [56, 166, 94], dark: [22, 100, 60] },   // bright new growth (tips)
    { light: [94, 192, 114], mid: [36, 138, 80], dark: [14, 82, 50] },     // classic fir green (body)
    { light: [64, 154, 99], mid: [24, 108, 66], dark: [10, 64, 42] }       // deep inner green (shade)
  ];
  var LEVELS = [0.6, 0.82, 1.0, 1.22];

  function makePuff(hueIdx, level) {
    var size = 88, c = document.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    var o = size / 2;
    var pal = FOLIAGE[hueIdx];
    // dense dark core so the branch reads as solid foliage
    var cg = g.createRadialGradient(o, o, 0, o, o, size * 0.32);
    cg.addColorStop(0, shadeRgba(pal.dark, level, 0.86));
    cg.addColorStop(0.65, shadeRgba(pal.mid, level, 0.42));
    cg.addColorStop(1, shadeRgba(pal.mid, level, 0));
    g.fillStyle = cg;
    g.fillRect(0, 0, size, size);
    // radiating fir needles
    var strokes = 58;
    for (var i = 0; i < strokes; i++) {
      var a = (i / strokes) * TAU + (Math.random() - 0.5) * 0.5;
      var len = size * (0.16 + Math.random() * 0.27);
      var r0 = size * (0.035 + Math.random() * 0.12);
      var pick = Math.random();
      var col = pick < 0.42 ? pal.light : (pick < 0.76 ? pal.mid : pal.dark);
      g.strokeStyle = shadeRgba(col, level * (0.86 + Math.random() * 0.3), 0.92);
      g.lineWidth = 1.3 + Math.random() * 1.8;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(o + Math.cos(a) * r0, o + Math.sin(a) * r0);
      g.lineTo(o + Math.cos(a) * (r0 + len), o + Math.sin(a) * (r0 + len));
      g.stroke();
    }
    // needle-tip highlights
    for (i = 0; i < 16; i++) {
      var da = Math.random() * TAU, dr = size * (0.2 + Math.random() * 0.24);
      g.fillStyle = shadeRgba(pal.light, level * 1.15, 0.85);
      g.beginPath();
      g.arc(o + Math.cos(da) * dr, o + Math.sin(da) * dr, 1.2 + Math.random() * 1.2, 0, TAU);
      g.fill();
    }
    return c;
  }

  var FOLIAGE_SPRITES = [];
  (function () {
    for (var h = 0; h < FOLIAGE.length; h++) {
      var arr = [];
      for (var l = 0; l < LEVELS.length; l++) arr.push(makePuff(h, LEVELS[l]));
      FOLIAGE_SPRITES.push(arr);
    }
  })();

  /* ---------- Static scene data ---------- */
  var foliage = [];
  var garland = [];
  var sparkles = [];
  var snowDots = [];
  var ringDots = [];
  var potSegs = [];
  var gifts = [];
  var slots = [];
  var SLOT_COUNT = 36;

  function norm3(x, y, z) {
    var l = Math.sqrt(x * x + y * y + z * z) || 1;
    return [x / l, y / l, z / l];
  }

  function buildFoliage() {
    foliage = [];
    var i, b, k;
    var BRANCHES = [8, 12, 17, 22, 28];
    var PUFFS = [4, 5, 5, 6, 7];
    for (var ti = 0; ti < TIER_COUNT; ti++) {
      var e0 = TIER_EDGES[ti], e1 = TIER_EDGES[ti + 1];
      var yTopT = coneY(e0 + (e1 - e0) * 0.18);
      var yBotT = coneY(e1);
      var tR = R_BASE * TIER_MAX[ti];
      var nB = BRANCHES[ti], nP = PUFFS[ti];
      var droop = 0.05 + 0.035 * ti;
      for (b = 0; b < nB; b++) {
        var ang = (b / nB) * TAU + ti * 1.1 + (Math.random() - 0.5) * 0.16;
        var dx = Math.cos(ang), dz = Math.sin(ang);
        var brR = tR * (0.9 + Math.random() * 0.12);
        var nn = norm3(dx, 0.42, dz);
        for (k = 0; k < nP; k++) {
          var s = (k + 0.55) / nP;
          var rr = brR * (0.12 + 0.92 * s);
          var yy = yTopT + (yBotT - yTopT) * Math.pow(s, 0.85) - droop * s * s + (Math.random() - 0.5) * 0.03;
          var hue = s > 0.7 ? (Math.random() < 0.62 ? 0 : 1) : (s > 0.32 ? 1 : 2);
          var sz = (0.07 + 0.052 * s) * (0.86 + Math.random() * 0.3);
          var ja = ang + (Math.random() - 0.5) * 0.08;
          foliage.push({
            x: Math.cos(ja) * rr, y: yy, z: Math.sin(ja) * rr,
            s: sz, hue: hue, nx: nn[0], ny: nn[1], nz: nn[2]
          });
        }
      }
    }
    // inner filler puffs so the core never looks hollow
    for (i = 0; i < 260; i++) {
      var ft = 0.12 + Math.sqrt(Math.random()) * 0.84;
      var fa = Math.random() * TAU;
      var fr = tierRadius(ft) * (0.15 + Math.random() * 0.55);
      var fn = norm3(Math.cos(fa), 0.5, Math.sin(fa));
      foliage.push({
        x: Math.cos(fa) * fr, y: coneY(ft) + (Math.random() - 0.5) * 0.05, z: Math.sin(fa) * fr,
        s: 0.085 + Math.random() * 0.045, hue: 2, nx: fn[0], ny: fn[1], nz: fn[2]
      });
    }
    // crisp skirt rim at the bottom of every tier
    for (var ti2 = 0; ti2 < TIER_COUNT; ti2++) {
      var e1b = TIER_EDGES[ti2 + 1];
      var rimR = R_BASE * TIER_MAX[ti2] * 1.01;
      var rimY = coneY(e1b) + 0.02;
      var nRim = 26 + ti2 * 6;
      for (i = 0; i < nRim; i++) {
        var ra = (i / nRim) * TAU + ti2 * 0.7;
        var rj = rimR * (0.94 + Math.random() * 0.1);
        var rn = norm3(Math.cos(ra), 0.3, Math.sin(ra));
        foliage.push({
          x: Math.cos(ra) * rj, y: rimY + (Math.random() - 0.5) * 0.03 - 0.04 * Math.random(), z: Math.sin(ra) * rj,
          s: 0.085 + Math.random() * 0.035, hue: Math.random() < 0.55 ? 0 : 1,
          nx: rn[0], ny: rn[1], nz: rn[2]
        });
      }
    }
  }

  function buildTree() {
    var i;
    buildFoliage();
    garland = [];
    var count = 240, turns = 6.5;
    for (i = 0; i < count; i++) {
      var tt = 0.02 + 0.96 * (i / (count - 1));
      var aa = tt * turns * TAU;
      var gr = tierRadius(tt) * 1.08;
      var bulb = i % 3 === 0;
      garland.push({
        x: Math.cos(aa) * gr,
        y: coneY(tt) + 0.014,
        z: Math.sin(aa) * gr,
        light: bulb ? ((i / 3) | 0) % LIGHTS.length : -1,
        s: bulb ? 0.032 + Math.random() * 0.012 : 0.011 + Math.random() * 0.006,
        ph: Math.random() * TAU,
        sp: 1.4 + Math.random() * 1.8
      });
    }
    sparkles = [];
    for (i = 0; i < 46; i++) {
      var st = Math.sqrt(Math.random());
      var sa = Math.random() * TAU;
      var sr = tierRadius(st) * (0.9 + 0.2 * Math.random());
      sparkles.push({
        x: Math.cos(sa) * sr,
        y: coneY(st) + 0.02,
        z: Math.sin(sa) * sr,
        s: 0.03 + Math.random() * 0.03,
        ci: i % 3 === 0 ? 4 : (i % 3 === 1 ? 0 : 1),
        ph: Math.random() * TAU,
        sp: 1.6 + Math.random() * 2.4
      });
    }
    snowDots = [];
    for (i = 0; i < 70; i++) {
      var gr2 = Math.sqrt(Math.random()) * 0.82;
      var ga = Math.random() * TAU;
      snowDots.push({
        x: Math.cos(ga) * gr2,
        z: Math.sin(ga) * gr2,
        s: 0.012 + Math.random() * 0.012,
        ci: i % 4 === 0 ? 4 : 1,
        ph: Math.random() * TAU,
        sp: 1.2 + Math.random() * 1.6
      });
    }
    ringDots = [];
    var ringCols = [0, 2, 1, 3, 4];
    for (i = 0; i < 54; i++) {
      var ra = (i / 54) * TAU;
      ringDots.push({
        x: Math.cos(ra) * 0.84,
        z: Math.sin(ra) * 0.84,
        s: 0.02 + (i % 3) * 0.005,
        ci: ringCols[i % ringCols.length],
        ph: i * 0.7
      });
    }
    slots = [];
    for (i = 0; i < SLOT_COUNT; i++) {
      var slt = 0.10 + 0.84 * ((i + 0.5) / SLOT_COUNT);
      slots.push({ y: coneY(slt), r: tierRadius(slt) * 1.1, angle: i * GOLDEN + 0.5 });
    }
    buildPot();
    buildGifts();
  }

  function buildPot() {
    potSegs = [];
    var n = 18;
    var topR = 0.2, botR = 0.27;
    var yT = Y_BASE - 0.02, yB = GROUND_Y + 0.002;
    var i;
    // red lacquer pot
    for (i = 0; i < n; i++) {
      var a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU;
      var b0 = [Math.cos(a0) * botR, yB, Math.sin(a0) * botR];
      var b1 = [Math.cos(a1) * botR, yB, Math.sin(a1) * botR];
      var t1 = [Math.cos(a1) * topR, yT, Math.sin(a1) * topR];
      var t0 = [Math.cos(a0) * topR, yT, Math.sin(a0) * topR];
      var am = (a0 + a1) / 2;
      potSegs.push({ p: [b0, b1, t1, t0], n: norm3(Math.cos(am), 0.22, Math.sin(am)), col: [198, 56, 44] });
    }
    // gold rim band
    var rr = topR + 0.035;
    for (i = 0; i < n; i++) {
      var g0 = (i / n) * TAU, g1 = ((i + 1) / n) * TAU;
      var rB0 = [Math.cos(g0) * rr, yT - 0.035, Math.sin(g0) * rr];
      var rB1 = [Math.cos(g1) * rr, yT - 0.035, Math.sin(g1) * rr];
      var rT1 = [Math.cos(g1) * rr, yT + 0.012, Math.sin(g1) * rr];
      var rT0 = [Math.cos(g0) * rr, yT + 0.012, Math.sin(g0) * rr];
      var gm = (g0 + g1) / 2;
      potSegs.push({ p: [rB0, rB1, rT1, rT0], n: norm3(Math.cos(gm), 0.2, Math.sin(gm)), col: [236, 178, 92] });
    }
  }

  function buildGifts() {
    gifts = [];
    for (var gi = 0; gi < GIFT_DEFS.length; gi++) {
      var gd = GIFT_DEFS[gi];
      var cs = Math.cos(gd.spin), sn = Math.sin(gd.spin);
      var gx = Math.cos(gd.ang) * gd.rad, gz = Math.sin(gd.ang) * gd.rad;
      var gy = GROUND_Y + gd.hy;
      var hx = gd.hx, hy = gd.hy, hz = gd.hz;
      function loc(lx, ly, lz) {
        return [gx + lx * cs + lz * sn, gy + ly, gz - lx * sn + lz * cs];
      }
      function nrm(lx, ly, lz) {
        return [lx * cs + lz * sn, ly, -lx * sn + lz * cs];
      }
      var c = [
        loc(-hx, -hy, -hz), loc(hx, -hy, -hz), loc(hx, hy, -hz), loc(-hx, hy, -hz),
        loc(-hx, -hy, hz), loc(hx, -hy, hz), loc(hx, hy, hz), loc(-hx, hy, hz)
      ];
      var faces = [
        { i: [4, 5, 6, 7], n: nrm(0, 0, 1), top: false },
        { i: [1, 0, 3, 2], n: nrm(0, 0, -1), top: false },
        { i: [5, 1, 2, 6], n: nrm(1, 0, 0), top: false },
        { i: [0, 4, 7, 3], n: nrm(-1, 0, 0), top: false },
        { i: [7, 6, 2, 3], n: nrm(0, 1, 0), top: true }
      ];
      gifts.push({ c: c, faces: faces, base: gd.base, rib: gd.rib, cx: gx, cy: gy, cz: gz });
    }
  }

  /* Photos take slots 0,19,2,21... (spread top-to-bottom); default baubles
     fill the remaining slots. */
  function slotOrder(k) { return (k * 19) % SLOT_COUNT; }

  /* ---------- Dynamic state ---------- */
  var photos = [];
  var photoOrns = [];
  var defaults = [];

  function buildOrnamentSet() {
    var i;
    photoOrns = [];
    var used = {};
    for (i = 0; i < photos.length && i < SLOT_COUNT; i++) {
      var si = slotOrder(i);
      used[si] = 1;
      var sl = slots[si];
      photoOrns.push({
        photo: photos[i],
        x: Math.cos(sl.angle) * sl.r,
        y: sl.y,
        z: Math.sin(sl.angle) * sl.r,
        r: 0.105,
        idx: i,
        _sx: 0, _sy: 0, _sr: 0, _sz: -99
      });
    }
    defaults = [];
    for (i = 0; i < SLOT_COUNT; i++) {
      if (used[i]) continue;
      var s2 = slots[i];
      defaults.push({
        x: Math.cos(s2.angle) * s2.r,
        y: s2.y,
        z: Math.sin(s2.angle) * s2.r,
        r: 0.05 + (i % 3) * 0.01,
        ci: i % BAUBLE_COLS.length,
        ph: i * 1.3
      });
    }
  }

  /* ---------- Canvas sizing, camera, zoom & projection ---------- */
  var w = 0, h = 0, dpr = 1, unit = 120, unitZ = 120, cx = 0, cy = 0;
  var yaw = DEFAULT_YAW, pitch = DEFAULT_PITCH;
  var yawVel = 0, pitchVel = 0;
  var zoom = 1, zoomTarget = 1;
  var time = 0;
  var autoSpin = true;
  var idleT = 0;
  var resetYaw = null, resetPitch = null;
  var cosY = 1, sinY = 0, cosP = 1, sinP = 0;

  function syncTrig() {
    cosY = Math.cos(yaw);
    sinY = Math.sin(yaw);
    cosP = Math.cos(pitch);
    sinP = Math.sin(pitch);
    unitZ = unit * zoom;
  }

  function viewVec(x, y, z) {
    var x1 = x * cosY + z * sinY;
    var z1 = -x * sinY + z * cosY;
    return [x1, y * cosP - z1 * sinP, y * sinP + z1 * cosP];
  }

  function project(x, y, z) {
    var v = viewVec(x, y, z);
    var persp = FOCAL / (FOCAL - v[2]);
    return { sx: cx + v[0] * persp * unitZ, sy: cy - v[1] * persp * unitZ, z: v[2], persp: persp };
  }

  function measure() {
    var r = canvas.getBoundingClientRect();
    w = Math.max(1, r.width);
    h = Math.max(1, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    unit = Math.min(w * 0.33, h * 0.245);
    cx = w * 0.5;
    cy = h * 0.48;
  }

  function depthAlpha(persp) {
    var a = (persp - 0.72) / 0.5;
    return a < 0.34 ? 0.34 : (a > 1 ? 1 : a);
  }

  function clampZoom(z) {
    return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
  }
  function setZoom(z, immediate) {
    zoomTarget = clampZoom(z);
    if (immediate || reduced) {
      zoom = zoomTarget;
      if (reduced) draw();
    }
  }

  /* ---------- Drawing: static backdrop pieces ---------- */
  function drawGround() {
    var i, N = 40, pts = [];
    for (i = 0; i < N; i++) {
      var a = (i / N) * TAU;
      pts.push(project(Math.cos(a) * GROUND_R, GROUND_Y, Math.sin(a) * GROUND_R));
    }
    var c = project(0, GROUND_Y, 0);
    var maxR = 1;
    for (i = 0; i < N; i++) {
      var dx = pts[i].sx - c.sx, dy = pts[i].sy - c.sy;
      var dd = Math.sqrt(dx * dx + dy * dy);
      if (dd > maxR) maxR = dd;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0].sx, pts[0].sy);
    for (i = 1; i < N; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
    ctx.closePath();
    var g = ctx.createRadialGradient(c.sx, c.sy, maxR * 0.05, c.sx, c.sy, maxR);
    g.addColorStop(0, 'rgba(206,238,255,0.42)');
    g.addColorStop(0.55, 'rgba(130,200,240,0.2)');
    g.addColorStop(0.86, 'rgba(84,152,222,0.13)');
    g.addColorStop(1, 'rgba(80,150,220,0)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(180,230,255,0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // soft shadow under the tree
    var sp = [];
    for (i = 0; i < 24; i++) {
      var sa = (i / 24) * TAU;
      sp.push(project(Math.cos(sa) * 0.5, GROUND_Y + 0.004, Math.sin(sa) * 0.5));
    }
    ctx.beginPath();
    ctx.moveTo(sp[0].sx, sp[0].sy);
    for (i = 1; i < 24; i++) ctx.lineTo(sp[i].sx, sp[i].sy);
    ctx.closePath();
    ctx.fillStyle = 'rgba(3, 8, 20, 0.52)';
    ctx.fill();
  }

  function polyPath(pv) {
    ctx.beginPath();
    ctx.moveTo(pv[0].sx, pv[0].sy);
    for (var i = 1; i < pv.length; i++) ctx.lineTo(pv[i].sx, pv[i].sy);
    ctx.closePath();
  }

  function lerpPt(a, b, t) {
    return { sx: a.sx + (b.sx - a.sx) * t, sy: a.sy + (b.sy - a.sy) * t };
  }

  function ribbonStrip(pv, a, b, d, c, col, shade) {
    var p0 = lerpPt(pv[a], pv[b], 0.42);
    var p1 = lerpPt(pv[a], pv[b], 0.58);
    var p2 = lerpPt(pv[d], pv[c], 0.58);
    var p3 = lerpPt(pv[d], pv[c], 0.42);
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.lineTo(p3.sx, p3.sy);
    ctx.closePath();
    ctx.fillStyle = rgbCss(col, shade);
    ctx.fill();
  }

  function drawGiftBox(g) {
    var faces = [];
    var i, k, f, pv, zsum, P;
    for (i = 0; i < g.faces.length; i++) {
      f = g.faces[i];
      pv = [];
      zsum = 0;
      for (k = 0; k < 4; k++) {
        var vert = g.c[f.i[k]];
        P = project(vert[0], vert[1], vert[2]);
        pv.push(P);
        zsum += P.z;
      }
      faces.push({ pv: pv, z: zsum / 4, n: viewVec(f.n[0], f.n[1], f.n[2]), top: f.top });
    }
    faces.sort(function (a, b) { return a.z - b.z; });
    for (i = 0; i < faces.length; i++) {
      f = faces[i];
      var lit = f.n[0] * LX + f.n[1] * LY + f.n[2] * LZ;
      var shade = 0.52 + 0.58 * (lit > 0 ? lit : 0);
      if (f.top && shade < 0.82) shade = 0.82;
      polyPath(f.pv);
      ctx.fillStyle = rgbCss(g.base, shade);
      ctx.fill();
      ribbonStrip(f.pv, 0, 1, 3, 2, g.rib, shade);
      if (f.top) ribbonStrip(f.pv, 0, 3, 1, 2, g.rib, shade);
      polyPath(f.pv);
      ctx.strokeStyle = 'rgba(8,10,32,0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  /* ---------- Drawing: billboards ---------- */
  function drawStar() {
    var q = project(0, Y_TOP + 0.17, 0);
    var R = 0.12 * unitZ * q.persp * (1 + 0.05 * Math.sin(time * 2.4));
    var r = R * 0.42;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.8;
    var gs = R * 2.7;
    ctx.drawImage(BAUBLE_GLOWS[1], q.sx - gs, q.sy - gs, gs * 2, gs * 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.translate(q.sx, q.sy);
    ctx.rotate(Math.sin(time * 0.6) * 0.18);
    ctx.shadowColor = 'rgba(255,197,110,0.95)';
    ctx.shadowBlur = 24;
    var grad = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    grad.addColorStop(0, '#fffbe9');
    grad.addColorStop(0.45, '#ffd27a');
    grad.addColorStop(1, '#ff9c45');
    ctx.fillStyle = grad;
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var rad = (i % 2 === 0) ? R : r;
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var px = Math.cos(a) * rad, py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawDefaultBauble(it) {
    var r = it.r;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5 * it.tw;
    var gs = r * 3.2;
    ctx.drawImage(BAUBLE_GLOWS[it.bi], it.x - gs, it.y - gs, gs * 2, gs * 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    var rgb = BAUBLE_COLS[it.bi];
    var grad = ctx.createRadialGradient(it.x - r * 0.36, it.y - r * 0.4, r * 0.08, it.x, it.y, r * 1.05);
    grad.addColorStop(0, 'rgba(255,255,255,0.96)');
    grad.addColorStop(0.32, 'rgba(' + rgb + ',1)');
    grad.addColorStop(0.8, 'rgba(' + rgb + ',0.82)');
    grad.addColorStop(1, 'rgba(20,10,40,0.85)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(it.x, it.y, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,210,0.35)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath();
    ctx.arc(it.x, it.y, r * 0.94, Math.PI * 1.05, Math.PI * 1.6);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,224,168,0.95)';
    ctx.fillRect(it.x - r * 0.26, it.y - r * 1.26, r * 0.52, r * 0.36);
  }

  function drawPhotoOrn(it) {
    var o = photoOrns[it.pi];
    if (!o) return;
    var r = it.r, x = it.x, y = it.y;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55;
    var gs = r * 1.85;
    ctx.drawImage(BAUBLE_GLOWS[1], x - gs, y - gs, gs * 2, gs * 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(255,224,168,0.75)';
    ctx.lineWidth = Math.max(1.5, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.04);
    ctx.lineTo(x, y - r * 1.5);
    ctx.stroke();
    ctx.fillStyle = '#ffe0a8';
    ctx.beginPath();
    ctx.arc(x, y - r * 1.03, r * 0.15, 0, TAU);
    ctx.fill();
    if (o.photo && o.photo._thumb) {
      ctx.drawImage(o.photo._thumb, x - r, y - r, r * 2, r * 2);
    } else {
      ctx.fillStyle = 'rgba(255,197,110,0.9)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.34, y - r * 0.4, r * 0.28, r * 0.14, -0.6, 0, TAU);
    ctx.fill();
    if (hoverOrn === o) {
      ctx.strokeStyle = 'rgba(255,243,217,0.95)';
      ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.beginPath();
      ctx.arc(x, y, r * 1.08, 0, TAU);
      ctx.stroke();
    }
  }

  /* ---------- Main render ---------- */
  function draw() {
    syncTrig();
    ctx.clearRect(0, 0, w, h);

    drawGround();

    var items = [];
    var i, p, q, v, lit, sh, lvl, a;

    // fir-branch foliage puffs (lit by the view-space light)
    for (i = 0; i < foliage.length; i++) {
      p = foliage[i];
      q = project(p.x, p.y, p.z);
      v = viewVec(p.nx, p.ny, p.nz);
      lit = v[0] * LX + v[1] * LY + v[2] * LZ;
      sh = 0.5 + 0.82 * (lit > 0 ? lit : 0);
      sh *= 0.78 + 0.22 * depthAlpha(q.persp);
      lvl = sh < 0.72 ? 0 : (sh < 0.95 ? 1 : (sh < 1.2 ? 2 : 3));
      items.push({
        z: q.z, k: 8, x: q.sx, y: q.sy,
        r: p.s * unitZ * q.persp * 1.2,
        sp: FOLIAGE_SPRITES[p.hue][lvl],
        o: 0.55 + 0.45 * depthAlpha(q.persp)
      });
    }
    // spiral string lights
    for (i = 0; i < garland.length; i++) {
      p = garland[i];
      q = project(p.x, p.y, p.z);
      var soft = 0.7 + 0.3 * Math.sin(time * p.sp + p.ph);
      if (p.light >= 0) {
        items.push({ z: q.z, k: 1, x: q.sx, y: q.sy, r: p.s * unitZ * q.persp * 3.0, li: p.light, o: soft * depthAlpha(q.persp) });
      } else {
        items.push({ z: q.z, k: 0, x: q.sx, y: q.sy, r: Math.max(0.6, p.s * unitZ * q.persp * 1.7), c: [255, 224, 160], o: soft * 0.85 * depthAlpha(q.persp) });
      }
    }
    // twinkling sparkles
    for (i = 0; i < sparkles.length; i++) {
      p = sparkles[i];
      var sp = Math.sin(time * p.sp + p.ph);
      if (sp < 0.2) continue;
      var tw = Math.pow((sp - 0.2) / 0.8, 2.2);
      q = project(p.x, p.y, p.z);
      items.push({ z: q.z, k: 6, x: q.sx, y: q.sy, r: p.s * unitZ * q.persp * 2.6, li: p.ci, o: tw });
    }
    // snow dots on the podium
    for (i = 0; i < snowDots.length; i++) {
      p = snowDots[i];
      if (time === 0) a = 0.8; else a = 0.45 + 0.45 * Math.sin(time * p.sp + p.ph);
      if (a < 0.08) continue;
      q = project(p.x, GROUND_Y + 0.004, p.z);
      items.push({ z: q.z, k: 6, x: q.sx, y: q.sy, r: p.s * unitZ * q.persp * 2.2, li: p.ci, o: a * 0.85 });
    }
    // light ring around the podium
    for (i = 0; i < ringDots.length; i++) {
      p = ringDots[i];
      a = time === 0 ? 0.85 : 0.55 + 0.4 * Math.sin(time * 1.8 + p.ph);
      q = project(p.x, GROUND_Y + 0.004, p.z);
      items.push({ z: q.z, k: 6, x: q.sx, y: q.sy, r: p.s * unitZ * q.persp * 2.8, li: p.ci, o: a });
    }
    // default baubles
    for (i = 0; i < defaults.length; i++) {
      p = defaults[i];
      q = project(p.x, p.y, p.z);
      items.push({ z: q.z, k: 2, x: q.sx, y: q.sy, r: p.r * unitZ * q.persp, bi: p.ci, tw: 0.72 + 0.28 * Math.sin(time * 1.6 + p.ph) });
    }
    // photo baubles
    for (i = 0; i < photoOrns.length; i++) {
      p = photoOrns[i];
      q = project(p.x, p.y, p.z);
      var rr = p.r * unitZ * q.persp * (1 + 0.035 * Math.sin(time * 2.1 + i * 1.3));
      p._sx = q.sx;
      p._sy = q.sy;
      p._sr = rr;
      p._sz = q.z;
      items.push({ z: q.z, k: 3, x: q.sx, y: q.sy, r: rr, pi: i });
    }
    // pot segments (red pot + gold rim)
    for (i = 0; i < potSegs.length; i++) {
      p = potSegs[i];
      var pv = [];
      var zsum = 0;
      for (var pk = 0; pk < 4; pk++) {
        var vp = p.p[pk];
        var pj = project(vp[0], vp[1], vp[2]);
        pv.push(pj);
        zsum += pj.z;
      }
      items.push({ z: zsum / 4 - 0.001, k: 5, pv: pv, n: p.n, col: p.col });
    }
    // gift boxes
    for (i = 0; i < gifts.length; i++) {
      p = gifts[i];
      q = project(p.cx, p.cy, p.cz);
      items.push({ z: q.z, k: 4, gi: i });
    }

    items.sort(function (a2, b2) { return a2.z - b2.z; });

    for (i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.k === 8) {
        ctx.globalAlpha = Math.min(1, it.o);
        ctx.drawImage(it.sp, it.x - it.r, it.y - it.r, it.r * 2, it.r * 2);
        ctx.globalAlpha = 1;
      } else if (it.k === 0) {
        var col = it.c;
        ctx.fillStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + it.o.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(it.x, it.y, it.r, 0, TAU);
        ctx.fill();
      } else if (it.k === 1) {
        var gs1 = it.r * (0.8 + 0.35 * it.o);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, 0.92 * it.o);
        ctx.drawImage(LIGHT_GLOWS[it.li], it.x - gs1, it.y - gs1, gs1 * 2, gs1 * 2);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      } else if (it.k === 2) {
        drawDefaultBauble(it);
      } else if (it.k === 3) {
        drawPhotoOrn(it);
      } else if (it.k === 4) {
        drawGiftBox(gifts[it.gi]);
      } else if (it.k === 5) {
        var nv = viewVec(it.n[0], it.n[1], it.n[2]);
        var l5 = nv[0] * LX + nv[1] * LY + nv[2] * LZ;
        var sh5 = 0.5 + 0.62 * (l5 > 0 ? l5 : 0);
        polyPath(it.pv);
        ctx.fillStyle = rgbCss(it.col, sh5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(20, 8, 10, 0.22)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      } else if (it.k === 6) {
        var gs6 = it.r;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, it.o);
        ctx.drawImage(LIGHT_GLOWS[it.li], it.x - gs6, it.y - gs6, gs6 * 2, gs6 * 2);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    drawStar();
  }

  /* ---------- Loop & lifecycle ---------- */
  var dragging = false, moved = 0, activeId = null, lastX = 0, lastY = 0, lastT = 0;
  var hoverOrn = null;
  var rafId = 0, running = false, lastNow = 0, inView = false, pageVisible = !document.hidden;

  function nowMs() {
    return window.performance && performance.now ? performance.now() : Date.now();
  }

  function frame(now) {
    if (!running) return;
    rafId = window.requestAnimationFrame(frame);
    var dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    time += dt;

    // zoom easing (wheel / pinch set zoomTarget; buttons nudge it)
    zoom += (zoomTarget - zoom) * Math.min(1, dt * 9);
    if (Math.abs(zoomTarget - zoom) < 0.0008) zoom = zoomTarget;

    if (resetYaw !== null) {
      var k = Math.min(1, dt * 6);
      yaw += (resetYaw - yaw) * k;
      pitch += (resetPitch - pitch) * k;
      yawVel = 0;
      pitchVel = 0;
      if (Math.abs(resetYaw - yaw) < 0.004 && Math.abs(resetPitch - pitch) < 0.004) {
        resetYaw = null;
      }
    } else if (!dragging) {
      yaw += ((autoSpin ? 0.22 : 0) + yawVel) * dt;
      pitch += pitchVel * dt;
      yawVel *= Math.exp(-dt * 2.6);
      pitchVel *= Math.exp(-dt * 3.2);
      if (Math.abs(yawVel) < 0.002) yawVel = 0;
      if (Math.abs(pitchVel) < 0.002) pitchVel = 0;
      idleT += dt;
      if (idleT > 2.2) {
        pitch += (DEFAULT_PITCH - pitch) * Math.min(1, dt * 0.7);
      }
      if (pitch < PITCH_MIN) pitch = PITCH_MIN;
      if (pitch > PITCH_MAX) pitch = PITCH_MAX;
    }
    draw();
  }

  function start() {
    if (running || reduced || !inView || !pageVisible) return;
    running = true;
    lastNow = nowMs();
    rafId = window.requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
  }
  function onResize() {
    measure();
    if (reduced || !running) draw();
  }

  /* ---------- Pointer: drag to rotate (360° yaw + pitch) & pinch to zoom ---------- */
  var pointers = {};
  var pinching = false, pinchDist = 0;

  function ptrCount() {
    var n = 0;
    for (var k in pointers) if (Object.prototype.hasOwnProperty.call(pointers, k)) n++;
    return n;
  }
  function pinchDistance() {
    var ids = [];
    for (var k in pointers) if (Object.prototype.hasOwnProperty.call(pointers, k)) ids.push(k);
    if (ids.length < 2) return 0;
    var a = pointers[ids[0]], b = pointers[ids[1]];
    var dx = a.x - b.x, dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function hitTest(e) {
    var rect = canvas.getBoundingClientRect();
    var x = e.clientX - rect.left;
    var y = e.clientY - rect.top;
    var best = null, bestZ = -99;
    for (var i = 0; i < photoOrns.length; i++) {
      var o = photoOrns[i];
      var dx = x - o._sx, dy = y - o._sy;
      var rr = Math.max(o._sr * 1.08, 18);
      if (dx * dx + dy * dy <= rr * rr && o._sz > bestZ) {
        best = o;
        bestZ = o._sz;
      }
    }
    return best;
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (ptrCount() === 2) {
      // second finger: switch to pinch-zoom mode
      pinching = true;
      pinchDist = pinchDistance();
      dragging = false;
      activeId = null;
      canvas.classList.remove('is-dragging');
      resetYaw = null;
      return;
    }
    dragging = true;
    moved = 0;
    activeId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    lastT = nowMs();
    yawVel = 0;
    pitchVel = 0;
    resetYaw = null;
    idleT = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    canvas.classList.add('is-dragging');
  });

  canvas.addEventListener('pointermove', function (e) {
    if (pointers[e.pointerId]) {
      pointers[e.pointerId].x = e.clientX;
      pointers[e.pointerId].y = e.clientY;
    }
    if (pinching) {
      var nd = pinchDistance();
      if (nd > 0 && pinchDist > 0) {
        var nz = clampZoom(zoomTarget * (nd / pinchDist));
        zoom = zoomTarget = nz;
        pinchDist = nd;
        if (reduced) draw();
      }
      return;
    }
    if (dragging && e.pointerId === activeId) {
      var dx = e.clientX - lastX;
      var dy = e.clientY - lastY;
      moved += Math.abs(dx) + Math.abs(dy);
      var dts = Math.max(8, nowMs() - lastT) / 1000;
      yaw += dx * 0.008;
      pitch += dy * 0.006;
      if (pitch < PITCH_MIN) pitch = PITCH_MIN;
      if (pitch > PITCH_MAX) pitch = PITCH_MAX;
      yawVel = Math.max(-4.5, Math.min(4.5, (dx * 0.008) / dts));
      pitchVel = Math.max(-2.2, Math.min(2.2, (dy * 0.006) / dts));
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = nowMs();
      idleT = 0;
      if (reduced) draw();
    } else if (!dragging && !pinching) {
      var hit = hitTest(e);
      if (hit !== hoverOrn) {
        hoverOrn = hit;
        canvas.style.cursor = hit ? 'pointer' : 'grab';
        if (reduced) draw();
      }
    }
  });

  function endPointer(e) {
    if (pointers[e.pointerId]) delete pointers[e.pointerId];
    if (pinching) {
      if (ptrCount() < 2) {
        pinching = false;
        dragging = false;
        activeId = null;
        canvas.classList.remove('is-dragging');
      }
      return;
    }
    if (!dragging || (e.pointerId !== undefined && e.pointerId !== activeId)) return;
    dragging = false;
    activeId = null;
    canvas.classList.remove('is-dragging');
    idleT = 0;
    if (moved < 8) {
      yawVel = 0;
      pitchVel = 0;
      var hit = hitTest(e);
      if (hit) openLightbox(hit.idx);
    }
    if (reduced) draw();
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // wheel zoom (desktop) — keeps the page still while hovering the tree
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    var d = e.deltaY;
    if (e.deltaMode === 1) d *= 32;
    if (d > 300) d = 300;
    if (d < -300) d = -300;
    setZoom(zoomTarget * Math.exp(-d * 0.0014));
  }, { passive: false });

  // double click / double tap toggles a closer look
  canvas.addEventListener('dblclick', function (e) {
    e.preventDefault();
    setZoom(zoomTarget < 1.3 ? 1.8 : 1);
  });

  var pcTimer = 0;
  window.addEventListener('resize', function () {
    window.clearTimeout(pcTimer);
    pcTimer = window.setTimeout(onResize, 120);
  });
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function () { onResize(); });
    ro.observe(canvas);
  }
  document.addEventListener('visibilitychange', function () {
    pageVisible = !document.hidden;
    if (pageVisible) start(); else stop();
  });
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      if (inView) start(); else stop();
    }, { threshold: 0.05 }).observe(canvas);
  } else {
    inView = true;
  }
  if (reduceQ) {
    var onReduce = function () {
      reduced = !!(reduceQ && reduceQ.matches);
      if (reduced) { stop(); draw(); } else start();
    };
    if (reduceQ.addEventListener) reduceQ.addEventListener('change', onReduce);
    else if (reduceQ.addListener) reduceQ.addListener(onReduce);
  }

  /* ---------- Tool buttons: zoom in/out, reset view, auto-spin ---------- */
  if (zoomInBtn) zoomInBtn.addEventListener('click', function () { setZoom(zoomTarget * 1.28); });
  if (zoomOutBtn) zoomOutBtn.addEventListener('click', function () { setZoom(zoomTarget * 0.78); });
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      resetYaw = DEFAULT_YAW + TAU * Math.round((yaw - DEFAULT_YAW) / TAU);
      resetPitch = DEFAULT_PITCH;
      yawVel = 0;
      pitchVel = 0;
      zoomTarget = 1;
      if (reduced) {
        yaw = resetYaw;
        pitch = resetPitch;
        zoom = 1;
        resetYaw = null;
        draw();
      }
    });
  }
  if (spinBtn) {
    spinBtn.addEventListener('click', function () {
      autoSpin = !autoSpin;
      spinBtn.setAttribute('aria-pressed', autoSpin ? 'false' : 'true');
      spinBtn.setAttribute('aria-label', autoSpin ? '暂停自动旋转' : '继续自动旋转');
    });
  }

  /* ---------- Photos: compress, thumbnails, persistence ---------- */
  function makeThumb(src, sw, sh) {
    var size = 160, r = size / 2, inner = r - 7;
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    var side = Math.min(sw, sh);
    g.save();
    g.beginPath();
    g.arc(r, r, inner, 0, TAU);
    g.clip();
    g.fillStyle = '#10143a';
    g.fillRect(0, 0, size, size);
    g.drawImage(src, (sw - side) / 2, (sh - side) / 2, side, side, r - inner, r - inner, inner * 2, inner * 2);
    var gl = g.createLinearGradient(0, 0, size, size);
    gl.addColorStop(0, 'rgba(255,255,255,0.34)');
    gl.addColorStop(0.4, 'rgba(255,255,255,0)');
    g.fillStyle = gl;
    g.fillRect(0, 0, size, size);
    g.restore();
    var rim = g.createLinearGradient(0, 0, size, size);
    rim.addColorStop(0, '#fff3d9');
    rim.addColorStop(0.45, '#ffc56e');
    rim.addColorStop(1, '#d98a3a');
    g.lineWidth = 6;
    g.strokeStyle = rim;
    g.beginPath();
    g.arc(r, r, inner + 3, 0, TAU);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath();
    g.ellipse(r * 0.68, r * 0.5, r * 0.17, r * 0.09, -0.6, 0, TAU);
    g.fill();
    return c;
  }

  function fileToPhoto(file) {
    return new Promise(function (resolve) {
      var url;
      try { url = URL.createObjectURL(file); } catch (e) { resolve(null); return; }
      var img = new Image();
      img.onload = function () {
        try {
          var sw = img.naturalWidth || img.width;
          var sh = img.naturalHeight || img.height;
          if (!sw || !sh) { URL.revokeObjectURL(url); resolve(null); return; }
          var side = Math.min(sw, sh);
          var out = Math.min(TARGET, side);
          var c = document.createElement('canvas');
          c.width = c.height = out;
          var g = c.getContext('2d');
          g.fillStyle = '#10143a';
          g.fillRect(0, 0, out, out);
          g.drawImage(img, (sw - side) / 2, (sh - side) / 2, side, side, 0, 0, out, out);
          URL.revokeObjectURL(url);
          var dataUrl;
          try { dataUrl = c.toDataURL('image/jpeg', 0.82); } catch (e2) { dataUrl = c.toDataURL('image/png'); }
          if (!dataUrl || dataUrl.indexOf('data:image/') !== 0) { resolve(null); return; }
          resolve({
            id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36),
            src: dataUrl,
            at: Date.now(),
            _thumb: makeThumb(c, out, out)
          });
        } catch (e3) {
          try { URL.revokeObjectURL(url); } catch (e4) {}
          resolve(null);
        }
      };
      img.onerror = function () {
        try { URL.revokeObjectURL(url); } catch (e5) {}
        resolve(null);
      };
      img.src = url;
    });
  }

  function loadPhotos() {
    var out = [];
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return out;
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return out;
      for (var i = 0; i < arr.length && out.length < MAX_PHOTOS; i++) {
        var it = arr[i];
        if (!it || typeof it.src !== 'string' || it.src.indexOf('data:image/') !== 0) continue;
        out.push({
          id: String(it.id || ('p' + i)),
          src: it.src,
          at: typeof it.at === 'number' && isFinite(it.at) ? it.at : Date.now(),
          _thumb: null
        });
      }
    } catch (e) {}
    return out;
  }

  function savePhotos() {
    try {
      var slim = [];
      for (var i = 0; i < photos.length; i++) slim.push({ id: photos[i].id, src: photos[i].src, at: photos[i].at });
      window.localStorage.setItem(KEY, JSON.stringify(slim));
      return true;
    } catch (e) {
      return false;
    }
  }

  function hydrateThumbs() {
    photos.forEach(function (p) {
      if (p._thumb) return;
      var im = new Image();
      im.onload = function () {
        try { p._thumb = makeThumb(im, im.naturalWidth || im.width, im.naturalHeight || im.height); } catch (e) {}
        if (reduced) draw();
      };
      im.src = p.src;
    });
  }

  function setStatus(msg, isError) {
    if (!statusEl) return;
    statusEl.textContent = msg || '';
    statusEl.classList.toggle('is-error', !!isError);
  }

  function timeLabel(ts) {
    var d = new Date(ts);
    var n = new Date();
    var hm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    if (d.toDateString() === n.toDateString()) return '今天 ' + hm;
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hm;
  }

  function refreshUi() {
    var n = photos.length;
    if (countEl) countEl.textContent = '已挂上 ' + n + ' 张照片';
    if (emptyEl) emptyEl.hidden = n > 0;
    if (clearBtn) clearBtn.hidden = n === 0;
    if (!thumbsEl) return;
    thumbsEl.textContent = '';
    for (var i = 0; i < n; i++) {
      (function (p, idx) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'xmas-thumb';
        b.setAttribute('aria-label', '查看第 ' + (idx + 1) + ' 颗照片圣诞球并放大');
        var im = document.createElement('img');
        im.src = p.src;
        im.alt = '';
        im.width = 56;
        im.height = 56;
        im.draggable = false;
        b.appendChild(im);
        b.addEventListener('click', function () { openLightbox(idx); });
        thumbsEl.appendChild(b);
      })(photos[i], i);
    }
  }

  function handleFiles(fileList) {
    var files = [];
    var i;
    for (i = 0; i < fileList.length; i++) {
      var f = fileList[i];
      if (!f) continue;
      if (f.type && f.type.indexOf('image/') !== 0) continue;
      files.push(f);
    }
    if (!files.length) {
      setStatus('请选择图片文件（jpg / png / webp 等）。', true);
      return;
    }
    var room = MAX_PHOTOS - photos.length;
    if (room <= 0) {
      setStatus('圣诞树已经挂满 ' + MAX_PHOTOS + ' 颗照片球啦，先取下几颗再上传吧。', true);
      return;
    }
    if (files.length > room) {
      files = files.slice(0, room);
      setStatus('最多挂 ' + MAX_PHOTOS + ' 张照片，已选取前 ' + room + ' 张。');
    } else {
      setStatus('正在把你的照片挂上圣诞树…');
    }

    var chain = Promise.resolve();
    var added = 0, failed = 0;
    files.forEach(function (file) {
      chain = chain.then(function () {
        return fileToPhoto(file).then(function (photo) {
          if (!photo) { failed++; return; }
          photos.push(photo);
          added++;
        });
      });
    });

    chain.then(function () {
      if (!added) {
        setStatus('这些图片没能读取成功，换几张试试吧。', true);
        return;
      }
      var saved = savePhotos();
      buildOrnamentSet();
      refreshUi();
      if (reduced) draw();
      if (window.NoelUI && window.NoelUI.gust) window.NoelUI.gust(0.9);
      if (window.NoelUI && window.NoelUI.toast) window.NoelUI.toast('已挂上 ' + added + ' 颗照片圣诞球 · Merry Christmas！');
      var msg = '已挂上 ' + added + ' 颗照片圣诞球';
      if (failed) msg += '（' + failed + ' 张无法读取，已跳过）';
      if (!saved) msg += '；浏览器存储空间不足，本次刷新后不会保留';
      setStatus(msg + '。', false);
    });
  }

  function removePhoto(idx) {
    if (idx < 0 || idx >= photos.length) return;
    photos.splice(idx, 1);
    savePhotos();
    buildOrnamentSet();
    refreshUi();
    if (reduced) draw();
    if (window.NoelUI && window.NoelUI.toast) window.NoelUI.toast('已取下这颗圣诞球');
  }

  if (input) {
    input.addEventListener('change', function () {
      var files = input.files;
      if (files && files.length) handleFiles(files);
      input.value = '';
    });
  }
  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      if (!photos.length) return;
      var ok = true;
      try { ok = window.confirm('确定要取下全部 ' + photos.length + ' 颗照片圣诞球吗？'); } catch (e) { ok = true; }
      if (!ok) return;
      photos = [];
      savePhotos();
      buildOrnamentSet();
      refreshUi();
      setStatus('');
      if (reduced) draw();
      if (window.NoelUI && window.NoelUI.toast) window.NoelUI.toast('已清空圣诞树上的照片');
    });
  }

  /* ---------- Lightbox ---------- */
  var dlgIndex = -1;

  function openLightbox(idx) {
    var o = photoOrns[idx];
    if (!o || !dialog) return;
    dlgIndex = idx;
    if (dlgImg) {
      dlgImg.src = o.photo.src;
      dlgImg.alt = '圣诞树上的第 ' + (idx + 1) + ' 颗照片圣诞球';
    }
    if (dlgCap) dlgCap.textContent = '第 ' + (idx + 1) + ' 颗圣诞球 · 挂上于 ' + timeLabel(o.photo.at) + ' · Merry Christmas';
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    document.documentElement.classList.add('dialog-open');
  }

  function closeLightbox() {
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
      document.documentElement.classList.remove('dialog-open');
    }
  }

  if (dialog) {
    dialog.addEventListener('close', function () {
      document.documentElement.classList.remove('dialog-open');
      dlgIndex = -1;
    });
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) closeLightbox();
    });
  }
  if (dlgClose) dlgClose.addEventListener('click', closeLightbox);
  if (dlgRemove) {
    dlgRemove.addEventListener('click', function () {
      var idx = dlgIndex;
      closeLightbox();
      if (idx >= 0) removePhoto(idx);
    });
  }

  /* ---------- Boot ---------- */
  buildTree();
  photos = loadPhotos();
  hydrateThumbs();
  buildOrnamentSet();
  refreshUi();
  setStatus('');
  measure();
  draw();
  start();
})();
