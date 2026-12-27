/* The year wheel: ten predictions on a metal wheel. Drag it, press a number, or use the button.
   It borrows the renderer from machine.js. Without this file the predictions are a plain list. */
(() => {
  const box = document.querySelector('.ahead'), host = box.querySelector('.wheel'), list = box.querySelector('.bets'), items = [...list.children];
  const next = box.querySelector('[data-next]'), all = box.querySelector('[data-all]'), said = box.querySelector('.said');
  const still = matchMedia('(prefers-reduced-motion: reduce)'), roomy = matchMedia('(min-width: 1000px)');
  const N = items.length, TAU = Math.PI * 2, STEP = TAU / N, SEAT = .865, mod = i => (i % N + N) % N;
  const layer = () => { const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); host.append(c); return c; };
  const low = layer(), high = layer(); // the wheel; and the tower in front of its far side
  const coins = items.map((li, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = i + 1;
    b.setAttribute('aria-label', `Prediction ${i + 1}: ${li.querySelector('h3').lastChild.textContent.trim()}`); host.append(b); return b;
  });
  const line = document.createElement('i'); host.append(line); // from the text to the current number
  const bed = Mech.make('bed', 'blue'), year = Mech.make('year', 'gilt'), pinion = Mech.make('pinion', 'rose');
  // The tower: part, finish, size, and how far it turns for each turn of the wheel.
  const tower = [['agentbeing', 'blue', .25, -2.4], ['skillscan', 'rose', .235, 3.4], ['strand-db', 'gilt', .2, -1.7], ['superguardian', 'rose', .17, 5.2], ['aletheia', 'blue', .13, 1]].map(([name, f, size, pace]) => ({ ...Mech.make(name, f), size, pace }));

  let W, Hh, ox, oy, s, V, station, coin, rule, lineFrom, pen, ink;
  let pos = 0, v = 0, goal = 0, shown = 0, begun = false, seen = false, last = 0, grip = null, dragged = false;

  const size = (c, w, h) => { const d = Math.min(2, devicePixelRatio || 1), x = c.getContext('2d'); c.width = Math.round(w * d); c.height = Math.round(h * d); c.style.width = w + 'px'; c.style.height = h + 'px'; x.setTransform(d, 0, 0, d, 0, 0); return x; };
  function fit() {
    const wide = roomy.matches; W = host.clientWidth;
    station = wide ? Math.PI : -Math.PI / 2; // where the current number stops: beside the text, or in front
    const k = wide ? .42 : .5;
    if (wide) {
      s = Math.min(W * .435, 520); const at = list.getBoundingClientRect(), from = host.getBoundingClientRect();
      rule = at.top - from.top; lineFrom = at.left - from.left; line.style.cssText = `top:${rule}px;left:${lineFrom}px`;
      ox = Math.min(W - s * 1.12 - 24, s * 1.12 + W * .11); oy = rule + s * .054 + 38; Hh = Math.ceil(oy + s * k * 1.12 + 70); // the current number sits on the rule above its text
    } else { s = Math.min(W / 2.24, 300); ox = W / 2; oy = s * .74 + 14; Hh = Math.ceil(oy + s * k * 1.1 + 34); rule = null; }
    coin = wide ? 54 : 42; host.style.height = Hh + 'px'; host.style.setProperty('--coin', coin + 'px');
    V = z => Mech.lens({ s: s * z, k, edge: 'rgba(3,7,20,.9)' });
    V.wheel = V(1); tower.forEach(p => { p.V = V(p.size); });
    pen = size(low, W, Hh); ink = size(high, W, Hh); paint();
  }

  function paint() {
    const th = station - pos * STEP, L = V.wheel, on = ctx => Mech.onto(L, ctx, ox, oy);
    pen.clearRect(0, 0, W, Hh); ink.clearRect(0, 0, W, Hh);
    on(pen); Mech.rod(L, .035, -.42, 0); Mech.draw(L, bed.items, -.13, 0);
    const at = -.62, d = 1 + 20 / 120 - .03, [px, py] = Mech.put(on(pen), d * Math.cos(at), d * Math.sin(at), 0);
    Mech.draw(L, year.items, 0, th);
    Mech.onto(L, pen, px, py); Mech.rod(L, .022, -.2, 0); Mech.draw(L, pinion.items, -.008, -th * 6 + .05); Mech.rod(L, .022, .06, .15);
    on(pen);
    const spots = coins.map((b, i) => { const a = th + i * STEP, x = SEAT * Math.cos(a), y = SEAT * Math.sin(a); return { b, i, x, y, near: (1 - y / SEAT) / 2 }; }).sort((a, b) => b.y - a.y);
    const now = mod(Math.round(pos));
    for (const { b, i, x, y, near } of spots) {
      const lit = i === now, size = (.72 + near * .36) * (lit ? 1.22 : 1), r = coin * size / 2;
      Mech.rod(L, .011, .06, .06 + (r * .5) / s, { x, y });
      const [X, Y] = Mech.put(L, x, y, .06), cy = Y - r * 1.25;
      b.style.transform = `translate(${X - coin / 2}px,${cy - coin / 2}px) scale(${size})`;
      b.style.zIndex = y > 0 ? 1 : lit ? 5 : 4; b.classList.toggle('lit', lit); b.setAttribute('aria-pressed', lit);
      if (lit) { line.hidden = rule === null; line.style.width = X - r - lineFrom + 'px'; line.style.opacity = Math.max(0, 1 - Math.abs(pos - Math.round(pos)) / .3); }
    }
    let z = .06; // up the tower, in wheel units
    for (const p of tower) {
      const T = Mech.onto(p.V, ink, ox, oy), gap = .035;
      Mech.rod(T, .1, z / p.size, (z + gap) / p.size); z += gap;
      Mech.draw(T, p.items, z / p.size, (th - station) * p.pace + .4); z += p.depth * p.size;
    }
    const T = Mech.onto(tower.at(-1).V, ink, ox, oy); Mech.rod(T, .055, z / tower.at(-1).size, z / tower.at(-1).size + .5);
  }

  function show(i) {
    if (i === shown) return; shown = i;
    items.forEach((li, k) => { li.classList.toggle('on', k === i); });
  }
  let id = 0;
  const turn = () => { id ||= requestAnimationFrame(step); };
  function step(t) {
    id = 0; if (!V) return;
    const dt = Math.min(.04, (t - last) / 1000 || .016); last = t;
    if (!grip) {
      if (still.matches) { pos = goal; v = 0; }
      else for (let i = 0; i < 4; i++) { v += ((goal - pos) * 46 - v * 11) * dt / 4; pos += v * dt / 4; }
      if (Math.abs(goal - pos) < .002 && Math.abs(v) < .02) { pos = goal = mod(goal); v = 0; }
    }
    if (grip || Math.abs(goal - pos) < .5) show(mod(Math.round(pos)));
    paint();
    if (!grip && (pos !== goal || v)) seen ? turn() : (pos = goal = mod(goal), v = 0, show(goal), paint());
  }
  const to = i => { const d = mod(i - goal); goal += d > N / 2 ? d - N : d; begun = true; last = performance.now(); turn(); };
  const say = i => { said.textContent = `Prediction ${i + 1}: ${items[i].innerText.replace(/^\d+\s*/, '')}`; };

  coins.forEach((b, i) => b.addEventListener('click', () => { if (!dragged) { to(i); say(i); } }));
  next.addEventListener('click', () => { const i = mod(goal + 1); to(i); say(i); });
  all.addEventListener('click', () => {
    const on = box.classList.toggle('listed'); all.setAttribute('aria-pressed', on); all.textContent = on ? 'Back to the wheel' : 'Show all ten'; next.hidden = on;
    if (!on) fit();
  });

  // Dragging moves the near side of the wheel with the pointer, and the far side against it.
  host.addEventListener('pointerdown', e => { dragged = false; if (e.button === 0) grip = { id: e.pointerId, x: e.clientX, pos, side: e.clientY - host.getBoundingClientRect().top < oy - s * .1 ? -1 : 1, t: performance.now(), px: e.clientX }; });
  host.addEventListener('pointermove', e => {
    if (!grip || e.pointerId !== grip.id) return;
    const dx = e.clientX - grip.x;
    if (!dragged) { if (Math.abs(dx) < 6) return; dragged = true; host.setPointerCapture(e.pointerId); host.classList.add('held'); }
    const now = performance.now(), was = pos; pos = grip.pos - grip.side * dx / (s * STEP);
    v = .6 * v + .4 * (pos - was) / Math.max(.008, (now - grip.t) / 1000); grip.t = now; turn();
  });
  const drop = () => {
    if (!grip) return; const idle = performance.now() - grip.t > 90; grip = null; host.classList.remove('held'); if (!dragged) return;
    if (idle) v = 0; v = Math.max(-14, Math.min(14, v)); goal = Math.round(pos + v * .16); last = performance.now(); turn(); say(mod(goal)); setTimeout(() => { dragged = false; });
  };
  host.addEventListener('pointerup', drop); host.addEventListener('pointercancel', drop);

  box.classList.add('spun');
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting; if (!seen || begun) return;
    begun = true; if (!still.matches) { pos = goal - 4; v = 0; last = performance.now(); turn(); } // it winds up the first time it is seen
  }, { threshold: .35 }).observe(host);
  let width = 0;
  const refit = () => { if (host.clientWidth !== width || roomy.matches) { width = host.clientWidth; if (width) fit(); } };
  addEventListener('resize', () => requestAnimationFrame(refit));
  document.fonts.ready.then(refit);
})();
