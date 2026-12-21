/* ==========================================================================
   LI SHIYAN · 敦煌神女 — Ambient score (Web Audio synth, no audio files)
   D yu-mode pentatonic (D F G A C): warm drone pad (Dm9 · Fmaj7 · Cadd9 ·
   Am7sus) + plucked celesta melody with shimmer delay + soft sub bass.
   Starts only on a user gesture.
   ========================================================================== */
(function () {
  'use strict';

  var AudioCtx = window.AudioContext || window.webkitAudioContext;
  var supported = !!AudioCtx;

  var ctx = null, master = null, padGain = null, bellBus = null, delayNode = null, delayFb = null, delayWet = null;
  var padVoices = [];
  var timer = 0;
  var playing = false;
  var suspendTimer = 0;
  var started = false;

  var STEP = 0.72;            // seconds per melody step (breathing, unhurried)
  var CHORD_STEPS = 8;       // 5.76 s per chord
  var nextStep = 0;
  var nextTime = 0;

  /* Frequencies — D yu-mode pentatonic */
  var _ = 0;
  var A4 = 440.0, C5 = 523.25, D5 = 587.33, F5 = 698.46, G5 = 783.99, A5 = 880.0, C6 = 1046.5, D6 = 1174.66;

  // 8 bars × 8 steps
  var MELODY = [
    A4, _, D5, F5, _, D5, C5, _,
    D5, _, A4, C5, D5, _, F5, _,
    C6, _, A5, G5, F5, _, G5, _,
    A5, _, G5, F5, D5, _, _, _,
    G5, C6, D6, _, C6, A5, G5, _,
    A5, _, G5, C5, D5, F5, _, _,
    A4, _, C5, D5, F5, _, D5, C5,
    A4, _, C5, A4, D5, _, D5, _
  ];

  var CHORDS = [
    { root: 73.42, notes: [73.42, 220.0, 293.66, 349.23, 523.25] },   // Dm9 drone (D2 | A3 D4 F4 C5)
    { root: 87.31, notes: [87.31, 261.63, 349.23, 440.0, 523.25] },   // Fmaj7 (F2 | C4 F4 A4 C5)
    { root: 65.41, notes: [65.41, 196.0, 261.63, 392.0, 440.0] },     // Cadd9 (C2 | G3 C4 G4 A4)
    { root: 55.0, notes: [55.0, 220.0, 261.63, 293.66, 392.0] }       // Am7sus (A1 | A3 C4 D4 G4)
  ];
  // Pad voices only use notes[1..4]; the root is handled by the sub bass.
  var PAD_COUNT = 4;

  function emit(type, detail) {
    try { document.dispatchEvent(new CustomEvent(type, { detail: detail || {} })); } catch (e) {}
  }

  function build() {
    ctx = new AudioCtx();

    master = ctx.createGain();
    master.gain.value = 0;

    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 22;
    comp.ratio.value = 3;
    comp.attack.value = 0.02;
    comp.release.value = 0.35;

    master.connect(comp);
    comp.connect(ctx.destination);

    // Pad bus: warm low-pass with a slow breathing LFO
    padGain = ctx.createGain();
    padGain.gain.value = 0.55;
    var padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 1050;
    padFilter.Q.value = 0.4;
    padGain.connect(padFilter);
    padFilter.connect(master);
    var lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    var lfoGain = ctx.createGain();
    lfoGain.gain.value = 300;
    lfo.connect(lfoGain);
    lfoGain.connect(padFilter.frequency);
    lfo.start();

    // Pad voices
    for (var i = 0; i < PAD_COUNT; i++) {
      var g = ctx.createGain();
      g.gain.value = 0.0;
      g.connect(padGain);
      var a = ctx.createOscillator();
      a.type = 'triangle';
      var b = ctx.createOscillator();
      b.type = 'sine';
      b.detune.value = 7;
      var ga = ctx.createGain(); ga.gain.value = 0.62;
      var gb = ctx.createGain(); gb.gain.value = 0.38;
      a.connect(ga); b.connect(gb);
      ga.connect(g); gb.connect(g);
      a.start(); b.start();
      padVoices.push({ g: g, a: a, b: b });
    }

    // Pluck bus with feedback delay for desert-hall shimmer
    bellBus = ctx.createGain();
    bellBus.gain.value = 0.6;
    bellBus.connect(master);

    delayNode = ctx.createDelay(1.0);
    delayNode.delayTime.value = 0.48;
    delayFb = ctx.createGain();
    delayFb.gain.value = 0.36;
    delayWet = ctx.createGain();
    delayWet.gain.value = 0.32;
    var delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2300;
    bellBus.connect(delayNode);
    delayNode.connect(delayFilter);
    delayFilter.connect(delayFb);
    delayFb.connect(delayNode);
    delayFilter.connect(delayWet);
    delayWet.connect(master);
  }

  function setChord(chordIndex, when, tau, first) {
    var chord = CHORDS[chordIndex % CHORDS.length];
    for (var i = 0; i < PAD_COUNT; i++) {
      var v = padVoices[i];
      var f = chord.notes[i + 1];
      if (first) {
        v.a.frequency.setValueAtTime(f, when);
        v.b.frequency.setValueAtTime(f * 2, when);
        v.g.gain.setValueAtTime(0.0001, when);
        v.g.gain.exponentialRampToValueAtTime(0.085, when + 1.8);
      } else {
        v.a.frequency.setTargetAtTime(f, when, 0.4);
        v.b.frequency.setTargetAtTime(f * 2, when, 0.4);
        v.g.gain.cancelScheduledValues(when);
        v.g.gain.setTargetAtTime(0.085, when, tau || 1.0);
      }
    }
  }

  function bell(freq, when, vel) {
    var t = when;
    var car = ctx.createOscillator();
    car.type = 'sine';
    car.frequency.value = freq;
    var mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.value = freq * 3.01;
    var modGain = ctx.createGain();
    modGain.gain.setValueAtTime(freq * 1.05 * vel, t);
    modGain.gain.exponentialRampToValueAtTime(0.01, t + 0.26);
    mod.connect(modGain);
    modGain.connect(car.frequency);

    var env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.2 * vel, t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);

    var pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    car.connect(env);
    if (pan) {
      pan.pan.value = Math.max(-0.6, Math.min(0.6, (Math.log2(freq / 523.25)) * 0.35));
      env.connect(pan);
      pan.connect(bellBus);
    } else {
      env.connect(bellBus);
    }
    car.start(t);
    mod.start(t);
    car.stop(t + 1.5);
    mod.stop(t + 1.5);
    car.onended = function () {
      try { env.disconnect(); if (pan) pan.disconnect(); } catch (e) {}
    };
  }

  function bass(freq, when) {
    var o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq * 2;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.085, when + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, when + CHORD_STEPS * STEP * 0.98);
    o.connect(g);
    g.connect(master);
    o.start(when);
    o.stop(when + CHORD_STEPS * STEP + 0.1);
    o.onended = function () { try { g.disconnect(); } catch (e) {} };
  }

  function schedule() {
    if (!ctx || !playing) return;
    var horizon = ctx.currentTime + 0.3;
    var guard = 0;
    while (nextTime < horizon && guard < 16) {
      guard++;
      var stepIndex = nextStep % MELODY.length;
      var posInBar = stepIndex % CHORD_STEPS;
      var barIndex = Math.floor(stepIndex / CHORD_STEPS);
      if (posInBar === 0) {
        var chordIndex = barIndex % CHORDS.length;
        setChord(chordIndex, nextTime, 1.0, stepIndex === 0);
        bass(CHORDS[chordIndex].root, nextTime);
      }
      var note = MELODY[stepIndex];
      if (note) {
        var vel = posInBar === 0 ? 0.95 : (posInBar === 4 ? 0.8 : 0.58 + Math.random() * 0.16);
        bell(note, nextTime + (Math.random() - 0.5) * 0.014, vel);
      }
      nextStep++;
      nextTime += STEP;
    }
  }

  function startPlaying() {
    if (!supported) return false;
    if (!ctx) { build(); started = true; }
    if (ctx.state === 'suspended') ctx.resume();
    window.clearTimeout(suspendTimer);
    playing = true;
    var now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
    master.gain.linearRampToValueAtTime(0.9, now + 1.2);
    if (!timer) {
      nextStep = 0;
      nextTime = now + 0.2;
      schedule();
      timer = window.setInterval(schedule, 120);
    }
    return true;
  }

  function stopPlaying() {
    if (!ctx) return;
    playing = false;
    window.clearInterval(timer);
    timer = 0;
    var now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0.0001, now + 0.5);
    for (var i = 0; i < padVoices.length; i++) {
      padVoices[i].g.gain.setTargetAtTime(0.0001, now, 0.25);
    }
    suspendTimer = window.setTimeout(function () {
      if (!playing && ctx && ctx.state === 'running') {
        try { ctx.suspend(); } catch (e) {}
      }
    }, 750);
  }

  function setEnabled(on) {
    if (on === playing) return playing;
    if (on) {
      var ok = startPlaying();
      playing = ok;
      emit('noel:music', { playing: playing, reason: ok ? '' : 'unsupported' });
      return playing;
    }
    stopPlaying();
    playing = false;
    emit('noel:music', { playing: false, reason: '' });
    return false;
  }

  function toggle() { return setEnabled(!playing); }

  window.addEventListener('pagehide', function () {
    if (ctx && playing) { try { ctx.suspend(); } catch (e) {} }
  });
  window.addEventListener('pageshow', function (e) {
    if (e.persisted && ctx && playing) { try { ctx.resume(); } catch (e2) {} }
  });

  window.NoelMusic = {
    supported: supported,
    toggle: toggle,
    setEnabled: setEnabled,
    isPlaying: function () { return playing; }
  };
})();
