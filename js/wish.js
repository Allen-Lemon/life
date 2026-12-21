/* ==========================================================================
   LI SHIYAN · 敦煌神女 — Lantern pond: blessing validation, localStorage
   persistence, lotus-lantern baubles floating on the moonlit pond.
   ========================================================================== */
(function () {
  'use strict';

  var form = document.getElementById('wishForm');
  if (!form) return;

  var nameInput = document.getElementById('wishName');
  var textInput = document.getElementById('wishText');
  var counter = document.getElementById('wishCounter');
  var errorEl = document.getElementById('wishError');
  var statusEl = document.getElementById('wishStatus');
  var layer = document.getElementById('baubleLayer');
  var listEl = document.getElementById('wishList');
  var countChip = document.getElementById('wishCountChip');
  var bubble = document.getElementById('wishBubble');
  var bubbleName = document.getElementById('wishBubbleName');
  var bubbleText = document.getElementById('wishBubbleText');

  var KEY = 'shiyan2026:blessings:v1';
  var MAX = 24;
  var MAX_LEN = 40;
  var COLORS = { gold: 1, berry: 1, mint: 1 };

  /* Lantern anchor slots (percent of the 460×500 moon-and-pond viewBox):
     halo ring around the moon → drifting mid-air → pond rows back → front */
  var SLOTS = [
    [20, 30], [80, 30], [29, 10], [71, 10], [50, 6],
    [15, 47], [85, 48],
    [19, 80], [37, 80], [57, 80], [76, 80],
    [13, 85], [30, 85], [50, 85], [69, 85], [87, 85],
    [22, 90], [40, 90], [60, 90], [78, 90]
  ];

  var wishes = [];
  var selectedId = null;
  var bubbleTimer = 0;

  // Strip control characters and clamp length (no regex ranges: keeps source ASCII-clean)
  function clean(str, max) {
    var s = String(str == null ? '' : str);
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      out += (c < 32 || c === 127) ? ' ' : s.charAt(i);
    }
    return out.replace(/\s+/g, ' ').trim().slice(0, max);
  }

  function sanitize(arr) {
    var out = [];
    for (var i = 0; i < arr.length && out.length < MAX; i++) {
      var it = arr[i];
      if (!it || typeof it !== 'object') continue;
      var text = clean(it.text, 60);
      if (!text) continue;
      out.push({
        id: clean(it.id, 40) || ('w' + i + Date.now()),
        name: clean(it.name, 16) || '守灯人',
        text: text,
        color: COLORS[it.color] ? it.color : 'gold',
        time: typeof it.time === 'number' && isFinite(it.time) ? it.time : Date.now()
      });
    }
    return out;
  }

  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (raw) {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) return sanitize(arr);
      }
    } catch (e) {}
    return null;
  }

  function save() {
    try { window.localStorage.setItem(KEY, JSON.stringify(wishes)); } catch (e) {}
  }

  function seedData() {
    var now = Date.now();
    return [
      { id: 'seed-1', name: '守灯人', text: '愿诗妍的每一次起舞，都像飞天一样自在发光。', color: 'gold', time: now - 140 * 60000 },
      { id: 'seed-2', name: '小飞天', text: '从练功房到舞台，每一滴汗水都算数，演出加油！', color: 'berry', time: now - 70 * 60000 },
      { id: 'seed-3', name: '路过的云', text: '愿你在莫高窟的月光里，跳出属于自己的神女。', color: 'mint', time: now - 18 * 60000 }
    ];
  }

  function timeLabel(ts) {
    var d = new Date(ts);
    var n = new Date();
    var hm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    if (d.toDateString() === n.toDateString()) return '今天 ' + hm;
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function slotFor(i) {
    var slot = SLOTS[i % SLOTS.length];
    var round = Math.floor(i / SLOTS.length);
    if (!round) return slot;
    var jx = (((i * 37) % 9) - 4) * 1.1 * Math.min(2, round);
    var jy = (((i * 53) % 7) - 3) * 1.0 * Math.min(2, round);
    return [
      Math.max(9, Math.min(91, slot[0] + jx)),
      Math.max(13, Math.min(90, slot[1] + jy))
    ];
  }

  function findWish(id) {
    for (var i = 0; i < wishes.length; i++) if (wishes[i].id === id) return wishes[i];
    return null;
  }

  function hideBubble() {
    window.clearTimeout(bubbleTimer);
    bubble.classList.remove('is-visible');
  }

  function selectWish(id) {
    var w = findWish(id);
    if (!w) return;
    selectedId = id;
    var nodes = layer.querySelectorAll('.bauble');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].setAttribute('aria-pressed', nodes[i].getAttribute('data-id') === id ? 'true' : 'false');
    }
    bubbleName.textContent = w.name;
    bubbleText.textContent = w.text;
    bubble.classList.add('is-visible');
    window.clearTimeout(bubbleTimer);
    bubbleTimer = window.setTimeout(hideBubble, 9000);
  }

  function render(newId) {
    layer.textContent = '';
    listEl.textContent = '';

    // ---- lanterns (oldest → newest so newer ones stack on top) ----
    var frag = document.createDocumentFragment();
    for (var i = 0; i < wishes.length; i++) {
      (function (w, idx) {
        var pos = slotFor(idx);
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'bauble bauble--' + w.color + (w.id === newId ? ' is-new' : '');
        b.style.setProperty('--x', pos[0] + '%');
        b.style.setProperty('--y', pos[1] + '%');
        b.style.setProperty('--delay', (-((idx * 0.73) % 4.4)).toFixed(2) + 's');
        b.setAttribute('data-id', w.id);
        b.setAttribute('aria-pressed', w.id === selectedId ? 'true' : 'false');
        b.setAttribute('aria-label', w.name + '点亮的莲灯：' + w.text);
        var ball = document.createElement('span');
        ball.className = 'bauble__ball';
        ball.setAttribute('aria-hidden', 'true');
        ball.textContent = (Array.from ? Array.from(w.name) : w.name.split(''))[0] || '灯';
        b.appendChild(ball);
        b.addEventListener('click', function () { selectWish(w.id); });
        frag.appendChild(b);
      })(wishes[i], i);
    }
    layer.appendChild(frag);

    // ---- list (newest first) ----
    var lf = document.createDocumentFragment();
    for (var j = wishes.length - 1; j >= 0; j--) {
      var it = wishes[j];
      var li = document.createElement('li');
      li.className = 'wish-item wish-item--' + it.color + (it.id === newId ? ' is-new' : '');
      var dot = document.createElement('span');
      dot.className = 'wish-item__dot';
      dot.setAttribute('aria-hidden', 'true');
      var body = document.createElement('div');
      body.className = 'wish-item__body';
      var p1 = document.createElement('p');
      p1.className = 'wish-item__text';
      p1.textContent = it.text;
      var p2 = document.createElement('p');
      p2.className = 'wish-item__meta';
      p2.textContent = '— ' + it.name + ' · ' + timeLabel(it.time);
      body.appendChild(p1);
      body.appendChild(p2);
      li.appendChild(dot);
      li.appendChild(body);
      lf.appendChild(li);
    }
    listEl.appendChild(lf);

    countChip.textContent = '池中已有 ' + wishes.length + ' 盏莲灯';
  }

  /* ---------- Counter & inline validation ---------- */
  function updateCounter() {
    var len = textInput.value.length;
    counter.textContent = len + ' / ' + MAX_LEN;
    counter.classList.toggle('is-near', len >= MAX_LEN - 6);
  }

  function setError(msg) {
    if (msg) {
      errorEl.textContent = msg;
      errorEl.hidden = false;
      textInput.setAttribute('aria-invalid', 'true');
    } else {
      errorEl.textContent = '';
      errorEl.hidden = true;
      textInput.removeAttribute('aria-invalid');
    }
  }

  textInput.addEventListener('input', function () {
    updateCounter();
    if (errorEl && !errorEl.hidden) setError('');
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = textInput.value.replace(/\s+/g, ' ').trim();
    var chars = Array.from(text).length;

    if (!chars) {
      setError('还差一点点——先写下你的祝福吧。');
      statusEl.textContent = '';
      statusEl.classList.remove('is-error');
      textInput.focus();
      return;
    }
    if (chars < 2) {
      setError('再多写几个字吧，让祝福被好好听见。');
      statusEl.textContent = '';
      statusEl.classList.remove('is-error');
      textInput.focus();
      return;
    }
    if (chars > MAX_LEN) {
      setError('祝福有点长，精简到 ' + MAX_LEN + ' 个字以内吧。');
      textInput.focus();
      return;
    }
    setError('');

    var checked = form.querySelector('input[name="wishColor"]:checked');
    var color = checked && COLORS[checked.value] ? checked.value : 'gold';
    var wish = {
      id: 'w' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36),
      name: clean(nameInput.value, 12) || '守灯人',
      text: text,
      color: color,
      time: Date.now()
    };

    wishes.push(wish);
    if (wishes.length > MAX) wishes = wishes.slice(wishes.length - MAX);
    selectedId = wish.id;
    save();
    render(wish.id);

    textInput.value = '';
    updateCounter();
    statusEl.classList.remove('is-error');
    statusEl.textContent = '莲灯已点亮，祝福会顺着月光抵达。';

    selectWish(wish.id);
    var fresh = layer.querySelector('.is-new');
    if (fresh) {
      try { fresh.focus({ preventScroll: false }); } catch (e2) { try { fresh.focus(); } catch (e3) {} }
    }
    if (window.NoelUI && window.NoelUI.gust) window.NoelUI.gust(0.6);
  });

  /* ---------- Boot ---------- */
  var stored = load();
  if (stored && stored.length) {
    wishes = stored;
  } else {
    wishes = seedData();
    save();
  }
  updateCounter();
  render(null);

  window.NoelWish = {
    latest: function () { return wishes.length ? wishes[wishes.length - 1] : null; },
    count: function () { return wishes.length; }
  };
})();
