/* Guided Ritual player: walks through today's routine steps with a timer, chime, wake lock and skip/pause.
   Everything runs on the device. No network, no storage of its own; app.js passes the steps in and hears about completions. */
(function (g) {
  var RULES = [
    [/mask|sheet/i, 600], [/cleans|face ?wash|wash/i, 60], [/tone|essence|mist/i, 30], [/serum|vitamin|niacin|treatment|active|retinol|acid/i, 60],
    [/eye/i, 30], [/moistur|cream|gel|lotion|barrier/i, 45], [/sun|spf/i, 45], [/oil|balm/i, 30]
  ];
  function secsFor(name) { for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(name || '')) return RULES[i][1]; return 45; }
  var R = null, wake = null, tick = null, ctx = null;

  function fmt(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function chime() {
    if (!R || !R.o.sound) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      [0, .3].forEach(function (d, i) {
        var o = ctx.createOscillator(), gn = ctx.createGain(), t0 = ctx.currentTime + d;
        o.type = 'sine'; o.frequency.value = 660 + i * 220; o.connect(gn); gn.connect(ctx.destination);
        gn.gain.setValueAtTime(.0001, t0); gn.gain.exponentialRampToValueAtTime(.16, t0 + .04); gn.gain.exponentialRampToValueAtTime(.0001, t0 + .7);
        o.start(t0); o.stop(t0 + .75);
      });
    } catch (e) {}
  }
  function lock() { try { if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then(function (l) { wake = l; if (!R) unlock(); }, function () {}); } catch (e) {} }
  function unlock() { try { if (wake) wake.release(); } catch (e) {} wake = null; }
  function onVis() { if (R && R.i < R.steps.length && document.visibilityState === 'visible' && !wake) lock(); }

  function el() { return document.getElementById('ritual'); }
  function draw() {
    var host = el(); if (!host || !R) return;
    var st = R.steps[R.i], C = 2 * Math.PI * 88, frac = st ? R.left / st.secs : 0;
    host.classList.remove('paused');
    if (!st) {
      clearInterval(tick); unlock();
      var complete = !R.skipped;
      host.innerHTML = '<div class="rt-in rt-summary' + (complete?' is-complete':'') + '">' +
        '<div class="rt-badge"><svg class="ico" aria-hidden="true"><use href="#i-' + (complete?'tick':'leaf') + '"/></svg></div>' +
        '<h2 id="rt-h" class="rt-h">' + (complete?'Ritual complete':'Session finished') + '</h2>' +
        '<p class="rt-sub">' + (complete?'Every step is checked off.':R.skipped+' step'+(R.skipped===1?'':'s')+' left in your routine.') + '</p>' +
        '<button class="btn" data-rt="close" type="button">Back to today</button></div>';
      host.querySelector('button').focus();
      g.GNMotion?.ritual(host, true);
      return;
    }
    var progress = R.steps.map(function (s, i) {
      return '<i class="' + (s.done?'done':i===R.i?'current':i<R.i?'skipped':'') + '"></i>';
    }).join('');
    var image = R.o.photo ? R.o.photo(st.n) : 5;
    var night = R.o.period === 'pm';
    host.innerHTML =
      '<div class="rt-in"><div class="rt-top"><span class="rt-count num">' +
      '<svg class="ico" aria-hidden="true"><use href="#i-'+ (night?'moon':'sun') +'"/></svg>' +
      (night?'Night':'Morning') + ' · Step ' + (R.i + 1) + ' of ' + R.steps.length + '</span>' +
      '<button class="icon-btn" data-rt="close" type="button" aria-label="Close ritual"><svg class="ico" aria-hidden="true"><use href="#i-x"/></svg></button></div>' +
      '<div class="rt-progress" aria-hidden="true">' + progress + '</div>' +
      '<h2 id="rt-h" class="rt-h" aria-live="polite">' + esc(st.n) + '</h2>' +
      '<div class="rt-ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="88" class="rt-bg"/><circle id="rt-arc" cx="100" cy="100" r="88" class="rt-arc" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - frac)).toFixed(1) + '" transform="rotate(-90 100 100)"/></svg>' +
      '<div class="rt-center"><span class="rt-product mini-photo photo-' + image + '" aria-hidden="true"></span>' +
      '<div class="rt-time num" id="rt-time" role="timer" aria-live="off">' + fmt(R.left) + '</div>' +
      '<span class="rt-state" role="status">Remaining</span></div></div>' +
      '<p class="rt-sub">' + (R.steps[R.i + 1] ? 'Next up · <strong>' + esc(R.steps[R.i + 1].n) + '</strong>' : 'Last step') + '</p>' +
      '<div class="rt-btns"><button class="btn ghost" data-rt="pause" type="button">Pause</button><button class="btn ghost" data-rt="skip" type="button">Skip</button><button class="btn" data-rt="next" type="button">' + (R.steps[R.i + 1] ? 'Done' : 'Finish') + '</button></div></div>';
    host.querySelector('[data-rt="next"]').focus({preventScroll:true});
    g.GNMotion?.ritual(host, false);
  }
  function upd() {
    var t = document.getElementById('rt-time'), a = document.getElementById('rt-arc'); if (!R || !t || !a) return;
    var st = R.steps[R.i], C = 2 * Math.PI * 88; t.textContent = fmt(R.left); a.setAttribute('stroke-dashoffset', (C * (1 - R.left / st.secs)).toFixed(1));
  }
  function advance(done) {
    var st = R.steps[R.i];
    if (done && st && R.o.onStepDone) R.o.onStepDone(st.id);
    st.done = done;
    if (!done) R.skipped++;
    R.paused = false;
    R.i++; if (R.i < R.steps.length) R.left = R.steps[R.i].secs;
    chime(); if (R.o.buzz) R.o.buzz(R.i >= R.steps.length ? [15, 60, 15] : 15);
    draw();
  }
  function loop() {
    if (!R || R.paused || R.i >= R.steps.length) return;
    R.left -= 1; if (R.left <= 0) { advance(true); return; } upd();
  }
  function close() {
    clearInterval(tick); tick = null; unlock();
    document.removeEventListener('keydown',onKey);document.querySelector('.app').inert=false;document.querySelector('.dock').inert=false;
    document.removeEventListener('visibilitychange', onVis);
    var host = el(); if (host) { host.hidden = true; host.innerHTML = ''; }
    document.documentElement.classList.remove('rt-open');
    var o = R && R.o; R = null; if (o && o.onClose) o.onClose();
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest('[data-rt]'); if (!b || !R) return;
    var a = b.getAttribute('data-rt');
    if (a === 'close') close();
    else if (a === 'pause') {
      R.paused = !R.paused;
      el().classList.toggle('paused', R.paused);
      b.textContent = R.paused ? 'Resume' : 'Pause';
      el().querySelector('.rt-state').textContent = R.paused ? 'Paused' : 'Remaining';
      if (R.o.buzz) R.o.buzz(10);
    }
    else if (a === 'skip' || a === 'next') advance(a==='next');
  }
  function onKey(e) { if (R && e.key === 'Escape') close(); }

  g.GNRitual = {
    secsFor: secsFor,
    plan: function (steps) { return (steps || []).map(function (s) { return { id: s.id, n: s.n, secs: secsFor(s.n) }; }); },
    start: function (o) {
      var steps = g.GNRitual.plan(o.steps); if (!steps.length) return false;
      var host = el(); if (!host) return false;
      R = { o: o, steps: steps, i: 0, left: steps[0].secs, paused: false, skipped: 0 };
      host.classList.toggle('rt-pm', o.period === 'pm');
      host.hidden = false; document.documentElement.classList.add('rt-open');
      host.onclick = onClick; document.addEventListener('keydown',onKey);document.querySelector('.app').inert=true;document.querySelector('.dock').inert=true;
      document.addEventListener('visibilitychange', onVis);
      lock(); draw(); clearInterval(tick); tick = setInterval(loop, 1000); return true;
    },
    stop: close
  };
})(window);
