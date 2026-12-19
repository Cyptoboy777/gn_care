/* GN Care interaction layer. State changes and controls work without the animation engine. */
(function (w, doc) {
  'use strict';
  const M = w.Motion;
  const system = w.matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();
  const curve = [.2, .76, .22, 1];
  const one = (selector, root = doc) => root.querySelector(selector);
  const all = (selector, root = doc) => Array.from(root.querySelectorAll(selector));
  const calm = () => system.matches || doc.body.classList.contains('no-motion');
  const enabled = () => !calm() && !!M?.animateMini && !!w.Element.prototype.animate;
  const spring = {type: M?.spring, duration: .42, bounce: .2};
  const identity = 'translate3d(0,0,0) scale(1)';
  const shift = (x, y) => 'translate3d(' + x + 'px,' + y + 'px,0)';

  // Keep one short animation per target. Restore stylesheet control, including on
  // interruption, so a completed animation never locks a hover or focus style.
  function play(el, frames, options = {}, after) {
    if (!el || !enabled()) { after?.(); return; }
    active.get(el)?.();
    const initial = Object.keys(frames).map(key => [key, el.style[key]]);
    let controls;
    function finish() {
      if (active.get(el) !== finish) return;
      active.delete(el);
      controls?.cancel();
      for (const [key, value] of initial) el.style[key] = value;
      after?.();
    }
    active.set(el, finish);
    try {
      controls = M.animateMini(el, frames, {duration: .36, ...(!options.type && {ease:curve}), ...options});
      controls.finished.then(finish, finish);
    } catch { finish(); }
  }

  function preferences() {
    if (calm()) for (const stop of [...active.values()]) stop();
  }
  system.addEventListener?.('change', preferences);
  function pop(el, delay = 0) {
    play(el, {transform:['scale(.72)', 'scale(1)']}, {...spring, bounce:.47, delay});
  }
  function reveal(el, x = 0, y = 12, delay = 0) {
    play(el, {transform:[shift(x, y), shift(0, 0)], opacity:[.32, 1]}, {delay, duration:.4});
  }
  function sequence(elements, x, y, offset = 0) {
    elements.slice(0, 6).forEach((el, i) => reveal(el, x, y, offset + i * .043));
  }
  function sky() {
    play(one('.sky'), {transform:['rotate(-60deg) scale(.62)', 'rotate(0deg) scale(1)']},
      {...spring, duration:.68, bounce:.29});
  }

  // Measure the old selected tab before the app replaces its markup. The
  // temporary background travels between them without shifting any labels.
  function selection(parent) {
    if (!enabled()) return;
    const selected = one(parent + ' [aria-current="page"],' + parent + ' [aria-pressed="true"]');
    if (!selected || !selected.offsetWidth) return;
    const rect = (one('.ink', selected) || selected).getBoundingClientRect();
    return {left:rect.left, width:rect.width, value:selected.dataset.v};
  }
  function slide(from, to) {
    if (!from || !to || from.value === to.dataset.v || !enabled()) return;
    const rect = to.getBoundingClientRect();
    if (!rect.width) return;
    const ink = doc.createElement('i');
    ink.className = 'ink';
    ink.setAttribute('aria-hidden','true');
    to.append(ink);
    to.classList.add('sliding');
    const delta = from.left - rect.left + (from.width - rect.width) / 2;
    play(ink, {transform:[
      'translateX(' + delta + 'px) scaleX(' + (from.width / rect.width) + ')',
      'translateX(0px) scaleX(1)'
    ]}, {...spring, duration:.37, bounce:.12}, () => {
      ink.remove();
      if (!one('.ink', to)) to.classList.remove('sliding');
    });
  }

  function snapshot(view, anim) {
    if (!enabled()) return;
    const old = {screen:view.dataset.screen};
    if (anim) {
      old.nav = selection('#nav-side') || selection('#nav-dock');
      old.market = selection('.market-tabs');
    }
    if (old.screen === 'picks' || old.screen === 'scan') {
      old.matches = all('.kit-row .save-item', view).map(b => b.dataset.v);
      old.total = one('.total', view)?.textContent;
      old.spend = one('.spend i', view)?.style.width;
    }
    return old;
  }
  function rendered(view, old, anim) {
    for (const [el, stop] of active) if (!el.isConnected) stop();
    if (!old || !enabled()) return;
    const section = view.dataset.screen;
    const routeChanged = old.screen !== section;
    if (anim && routeChanged) {
      const nav = all('#nav-side [data-tab]');
      const index = tab => nav.findIndex(b => b.dataset.tab === tab);
      slide(old.nav, one('#nav-side [aria-current]'));
      slide(old.nav, one('#nav-dock [aria-current]'));
      if (section === 'home') {
        const image = one('.welcome' + (one('.welcome.after-dark') ? ' .dusk .scene' : ' > .scene'));
        play(image, {transform:['scale(1.045)', 'scale(1)']}, {duration:1.28});
        sky();
        sequence(all('.welcome-copy > :not(h2)'), 0, 9);
        sequence(all('.routine,.insights > .tile'), 0, 18, .045);
      } else {
        const x = old.screen ? Math.sign(index(section) - index(old.screen)) * 18 : 0;
        sequence(all(':scope > .head,:scope > .tile,:scope > .grid > .tile,:scope > .market-tabs,:scope > .scan-stage,:scope > .scan-summary', view), x, 9);
        play(one('.portrait img'), {transform:['scale(1.045)', 'scale(1)']}, {duration:1.1});
      }
    } else if (anim) {
      const market = one('.market-tabs [aria-pressed=true]');
      if (market) {
        slide(old.market, market);
        sequence(all(':scope > .tile,:scope > .head h2,:scope > .match-input', view), 0, 10);
      } else {
        sequence(all(':scope > *', view), 0, 10);
      }
    }
    if (anim && section === 'picks') {
      play(one('.kit-scene', view), {transform:['scale(1.06)', 'scale(1)']}, {duration:1.04});
      reveal(one('.matcher', view), 0, 12);
    }
    const meter = one('.spend i', view);
    if (meter && meter.style.width !== old.spend)
      play(meter, {width:[old.spend || '0%', meter.style.width]}, {duration:.6});
    if (old.matches && !routeChanged) {
      const changed = all('.kit-row', view).filter((row, i) =>
        one('.save-item', row)?.dataset.v !== old.matches[i]);
      sequence(changed, -13, 0, .04);
      const total = one('.total', view);
      if (total && old.total !== total.textContent) pop(total);
    }
  }

  function period(from, next) {
    if (!enabled()) return;
    slide(from, one('.periods [aria-pressed=true]'));
    sky();
    reveal(one('.welcome .caption'), 0, 7);
    sequence(all('.task-line'), next === 'pm' ? 22 : -22, 0);
  }
  function flourish(origin) {
    if (!enabled() || !origin || doc.documentElement.classList.contains('lite')) return;
    const rect = origin.getBoundingClientRect();
    if (rect.y > w.innerHeight || rect.bottom < 0) return;
    const leaves = doc.createElement('span');
    leaves.className = 'leaves';
    leaves.setAttribute('aria-hidden', 'true');
    leaves.style.left = (rect.left + rect.width / 2) + 'px';
    leaves.style.top = (rect.top + rect.height / 2) + 'px';
    doc.body.append(leaves);
    for (let i = 0; i < 10; i++) {
      const leaf = doc.createElement('i');
      leaves.append(leaf);
      const theta = i * Math.PI / 5, distance = 42 + i % 3 * 13;
      const x = distance * Math.cos(theta), y = distance * Math.sin(theta) - 12;
      play(leaf, {transform:[
        'translate(0px,0px) rotate(0deg) scale(.5)',
        'translate(' + x + 'px,' + y + 'px) rotate(' + (i * 57) + 'deg) scale(1)',
        'translate(' + (x * 1.15) + 'px,' + (y + 18) + 'px) rotate(' + (i * 57 + 65) + 'deg) scale(.5)'
      ], opacity:[0,1,0]}, {duration:.76, delay:i * .012, ease:'easeOut'}, () => {
        leaf.remove();
        if (!leaves.children.length) leaves.remove();
      });
    }
  }
  function checked(button, completed) {
    if (!enabled()) return;
    const tick = one('.tick', button);
    pop(tick);
    pop(one('.progress-line strong'));
    if (button.getAttribute('aria-checked') === 'true') {
      play(one('.ico', tick), {strokeDashoffset:['22','0']}, {duration:.29, delay:.055});
    }
    if (completed) {
      flourish(tick);
      pop(one('.streak-pill'), .12);
      pop(one('.days [aria-current] b'), .16);
    }
  }
  function water(card, addition) {
    if (!enabled()) return;
    pop(one('.water-rate .ico', card));
    play(one('.water-value b', card), {transform:['translateY(5px)','translateY(0px)']}, spring);
    all('.water-art path', card).forEach((path, i) =>
      play(path, {transform:['scale(1) skewY(0deg)', 'scale(1.18,1.1) skewY(-2deg)', 'scale(1) skewY(0deg)']},
        {duration:.66, delay:i * .06, ease:'easeInOut'}));
    if (!addition) return;
    for (let i = 0; i < (addition === 500 ? 7 : 4); i++) {
      const bubble = doc.createElement('i');
      bubble.className = 'bubble';
      bubble.style.right = (6 + (i * 13) % 36) + '%';
      card.append(bubble);
      play(bubble, {transform:[shift(0, 0), shift(9, -40), shift(-2, -75 - i * 4)],
        opacity:[0,.96,0]}, {duration:.76, delay:i * .058, ease:'easeOut'}, () => bubble.remove());
    }
  }
  function favorite(button, savedTab) {
    if (!enabled()) return;
    pop(one('.ico', button));
    if (!savedTab || !one('#sheet').hidden) return;
    const end = savedTab.getBoundingClientRect();
    if (end.top < (one('.top').getBoundingClientRect().bottom) || end.bottom > w.innerHeight) return;
    const start = button.getBoundingClientRect();
    if (!start.width) return;
    const heart = one('.ico', button).cloneNode(true);
    heart.classList.add('heart-flight');
    const x = start.left + start.width / 2, y = start.top + start.height / 2;
    const dx = end.left + end.width / 2 - x, dy = end.top + end.height / 2 - y;
    heart.style.left = x + 'px';
    heart.style.top = y + 'px';
    doc.body.append(heart);
    play(heart, {transform:[identity, shift(dx * .45, dy * .6 - 34) + ' scale(1.24)', shift(dx,dy) + ' scale(.45)'],
      opacity:[.85,1,0]}, {duration:.59,ease:'easeInOut'}, () => heart.remove());
    pop(savedTab, .37);
  }

  function ritual(host, finished) {
    if (!enabled()) return;
    if (finished) {
      const badge = one('.rt-badge', host);
      pop(badge);
      if (one('.is-complete', host)) flourish(badge);
    } else {
      pop(one('.rt-product', host));
      reveal(one('.rt-sub', host),0,9,.08);
    }
    reveal(one('.rt-h', host));
  }
  function sheet(opened) {
    const dialog = one('.sheet-in');
    dialog.style.transform = '';
    if (!opened) { reveal(one('#sheet-body')); return; }
    const small = w.matchMedia('(max-width:639px)').matches;
    play(dialog, {opacity:[.55,1], transform:[small ? 'translateY(90px)' : 'translateY(16px) scale(.96)', 'translateY(0px) scale(1)']},
      {...spring, bounce:.08});
  }
  w.GNMotion = {calm, preferences, snapshot, rendered, selection, period, checked, water, favorite, ritual, sheet, pop};

  // Allow vertical scrolling and pinch zoom on the list. Only capture a drag
  // after horizontal intent is clear. Never mark a task at the end of a swipe.
  let drag = null;
  let suppress = null;
  doc.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    suppress = null;
    const sheet = e.target.closest('.sheet-grab');
    const list = e.target.closest('.tasks');
    if (!sheet && (!list || e.target.closest('.shop-step,.icon-btn') || one('#step-input'))) return;
    const el = sheet ? one('.sheet-in') : list;
    active.get(el)?.();
    if (sheet) {
      e.preventDefault();
      sheet.setPointerCapture?.(e.pointerId);
    }
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, el, sheet, moved:false};
  });
  doc.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    const main = drag.sheet ? dy : dx;
    const cross = drag.sheet ? dx : dy;
    if (!drag.moved) {
      if (Math.max(Math.abs(main), Math.abs(cross)) < 9) return;
      if (Math.abs(main) < Math.abs(cross) * 1.45) { drag = null; return; }
      drag.moved = true;
      if (!drag.sheet && drag.el.isConnected && drag.el.hasPointerCapture && !drag.el.hasPointerCapture(e.pointerId))
        drag.el.setPointerCapture(e.pointerId);
    }
    if (!calm()) drag.el.style.transform = drag.sheet ?
      shift(0, Math.max(0, main)) : shift(36 * Math.tanh(main / 90), 0);
  });
  doc.addEventListener('lostpointercapture', e => {
    if (drag && (drag.el === e.target || drag.sheet === e.target)) release(e);
  });
  function release(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const {sheet, el, moved} = drag;
    const amount = sheet ? e.clientY - drag.y : e.clientX - drag.x;
    drag = null;
    if (!moved) return;
    const start = el.style.transform;
    el.style.transform = '';
    if (!el.isConnected) return;
    const released = e.type === 'pointerup';
    if (released) suppress = {time:e.timeStamp, id:e.pointerId};
    if (released && sheet && amount >= 64) {
      const close = one('[data-act="closeSettings"]', el);
      if (!start) close.click();
      else {
        const finish = () => { if (!one('#sheet').hidden) close.click(); };
        play(el, {transform:[start,'translateY(105%)']}, {duration:.16, ease:'easeIn'}, finish);
      }
      return;
    }
    if (released && !sheet && Math.abs(amount) >= 54) {
      const next = one('.periods [data-v="' + (amount < 0 ? 'pm' : 'am') + '"]');
      if (next && next.getAttribute('aria-pressed') !== 'true') { next.click(); return; }
    }
    if (start) play(el, {transform:[start, shift(0, 0)]}, spring);
  }
  ['pointerup','pointercancel'].forEach(event => doc.addEventListener(event, release));
  doc.addEventListener('click', e => {
    if (!suppress || !e.detail || e.timeStamp - suppress.time > 400) return;
    if (e.pointerId !== undefined && e.pointerId !== suppress.id) return;
    suppress = null;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, true);
  doc.addEventListener('keydown', e => {
    const button = e.target.closest('.periods [data-act="period"]');
    if (!button || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    one('.periods [data-v="' + (e.key === 'ArrowLeft' ? 'am' : 'pm') + '"]').click();
  });
})(window, document);
