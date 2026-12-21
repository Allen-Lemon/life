/* ==========================================================================
   LI SHIYAN · 敦煌神女 — Treasure casket: 3D lacquer box opens, dialog
   reveals a blessing-backed card (echoes the latest lantern-pond message)
   ========================================================================== */
(function () {
  'use strict';

  var trigger = document.getElementById('giftTrigger');
  var dialog = document.getElementById('giftDialog');
  if (!trigger || !dialog) return;

  var stage = trigger.closest ? trigger.closest('.gift-stage') : trigger.parentNode;
  var triggerText = document.getElementById('giftTriggerText');
  var card = document.getElementById('giftCard');
  var closeBtn = document.getElementById('giftDialogClose');
  var acceptBtn = document.getElementById('giftAccept');
  var confettiWrap = document.getElementById('giftConfetti');
  var echoEl = document.getElementById('giftEcho');
  var nameEl = document.getElementById('giftName');

  var reduceQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var COLORS = ['#ffc56e', '#ff8fa3', '#9df0d2', '#fff1d6', '#ffab4d', '#c4ecff'];

  var opening = false;
  var openTimer = 0;
  var closeTimer = 0;

  function gust(strength) {
    if (window.NoelUI && window.NoelUI.gust) window.NoelUI.gust(strength);
  }

  /* ---------- Confetti pieces (fresh randomness each open) ---------- */
  function buildConfetti() {
    if (!confettiWrap) return;
    confettiWrap.textContent = '';
    for (var i = 0; i < 22; i++) {
      var p = document.createElement('i');
      p.style.setProperty('--x', (4 + Math.random() * 92).toFixed(1) + '%');
      p.style.setProperty('--c', COLORS[i % COLORS.length]);
      p.style.setProperty('--d', (2.6 + Math.random() * 2.2).toFixed(2) + 's');
      p.style.setProperty('--delay', (Math.random() * 1.2).toFixed(2) + 's');
      p.style.setProperty('--drift', ((Math.random() - 0.5) * 140).toFixed(0) + 'px');
      p.style.setProperty('--rot', (Math.random() > 0.5 ? '' : '-') + Math.round(360 + Math.random() * 360) + 'deg');
      if (i % 3 === 0) {
        p.style.width = '6px';
        p.style.height = '6px';
        p.style.borderRadius = '50%';
      }
      confettiWrap.appendChild(p);
    }
  }

  /* ---------- Personalise the card from the latest wish ---------- */
  function fillCard() {
    var latest = window.NoelWish && window.NoelWish.latest ? window.NoelWish.latest() : null;
    if (nameEl) nameEl.textContent = latest && latest.name ? latest.name : '亲爱的你';
    if (!echoEl) return;
    echoEl.textContent = '';
    if (latest && latest.text) {
      var tag = document.createElement('small');
      tag.textContent = '你刚刚点亮的祝福 · 已留在莲池';
      echoEl.appendChild(tag);
      echoEl.appendChild(document.createTextNode('「' + latest.text + '」'));
      echoEl.hidden = false;
    } else {
      echoEl.hidden = true;
    }
  }

  function openDialog() {
    fillCard();
    buildConfetti();
    if (card) {
      // Replay the card entrance animation on every open
      card.style.animation = 'none';
      void card.offsetWidth;
      card.style.animation = '';
    }
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    document.documentElement.classList.add('dialog-open');
    gust(1.25);
  }

  function closeDialog() {
    if (typeof dialog.close === 'function' && dialog.open) {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
      onClosed();
    }
  }

  function onClosed() {
    document.documentElement.classList.remove('dialog-open');
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(function () {
      if (stage) stage.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      if (triggerText) triggerText.textContent = '打开宝匣';
      opening = false;
    }, 420);
  }

  /* ---------- Events ---------- */
  trigger.addEventListener('click', function () {
    if (opening) return;
    opening = true;
    trigger.setAttribute('aria-expanded', 'true');
    if (stage) stage.classList.add('is-open');
    if (triggerText) triggerText.textContent = '正在开启…';
    gust(0.9);
    window.clearTimeout(openTimer);
    openTimer = window.setTimeout(openDialog, reduceQ && reduceQ.matches ? 80 : 720);
  });

  if (closeBtn) closeBtn.addEventListener('click', closeDialog);
  if (acceptBtn) {
    acceptBtn.addEventListener('click', function () {
      closeDialog();
      if (window.NoelUI && window.NoelUI.toast) window.NoelUI.toast('祝福已收下 · 愿神女飞天，一路生花！');
      gust(0.6);
    });
  }
  dialog.addEventListener('click', function (e) {
    if (e.target === dialog) closeDialog();
  });
  dialog.addEventListener('close', onClosed);
})();
