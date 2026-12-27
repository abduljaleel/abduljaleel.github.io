/* Twelve boxes behind glass. Click one: the pane cracks from that point, the pieces fall to the
   floor and stay there, and the box opens. "Put the glass back" runs the fall in reverse. */
(() => {
  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const rand = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;

  /* Split a w by h pane into pieces around the point that was hit. */
  function fracture(w, h, px, py) {
    const turn = (x, y) => (Math.atan2(y - py, x - px) + TAU) % TAU;
    const n = 11, rays = [];
    const start = Math.random();
    for (let i = 0; i < n; i++) {
      const a = ((i + start + rand(-0.28, 0.28)) / n * TAU + TAU) % TAU;
      const c = Math.cos(a), s = Math.sin(a);
      const reach = Math.min(c > 0 ? (w - px) / c : c < 0 ? -px / c : 1e9, s > 0 ? (h - py) / s : s < 0 ? -py / s : 1e9);
      const at = f => [px + c * reach * f, py + s * reach * f];
      rays.push({ a, p: [at(rand(0.13, 0.24)), at(rand(0.4, 0.55)), at(rand(0.74, 0.9)), at(1)] });
    }
    rays.sort((p, q) => p.a - q.a);
    const corners = [[0, 0], [w, 0], [w, h], [0, h]].map(p => ({ p, a: turn(...p) }));
    const pieces = [];
    rays.forEach((r, i) => {
      const s = rays[(i + 1) % n];
      const span = (s.a - r.a + TAU) % TAU;
      const between = corners.map(c => ({ p: c.p, d: (c.a - r.a + TAU) % TAU })).filter(c => c.d < span).sort((p, q) => p.d - q.d);
      pieces.push({ pts: [[px, py], r.p[0], s.p[0]] });
      pieces.push({ pts: [r.p[0], r.p[1], s.p[1], s.p[0]] });
      pieces.push({ pts: [r.p[1], r.p[2], s.p[2], s.p[1]] });
      pieces.push({ pts: [r.p[2], r.p[3], ...between.map(c => c.p), s.p[3], s.p[2]], rim: Math.random() < 0.68 });
    });
    return pieces;
  }

  const polygon = pts => `<polygon points="${pts.map(p => p.map(v => v.toFixed(1)).join()).join(" ")}"/>`;

  function scene(el) {
    const canvas = el.querySelector(".shards"), ctx = canvas.getContext("2d");
    const floor = el.querySelector(".floor");
    const buttons = [...el.querySelectorAll(".case button")];
    const count = el.querySelector("[data-count]"), all = el.querySelector("[data-all]"), mend = el.querySelector("[data-mend]");
    let shards = [], running = false, last = 0, ground = 0, open = null, round = 0, mending = false;

    function size() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = el.clientWidth * dpr;
      canvas.height = el.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ground = floor.offsetTop;
      draw();
    }
    function draw() {
      ctx.clearRect(0, 0, el.clientWidth, el.clientHeight);
      ctx.lineWidth = 1.2;
      for (const s of shards) {
        ctx.save();
        ctx.translate(s.x, s.rest ? ground - s.lift : s.y);
        ctx.rotate(s.turn);
        ctx.scale(1, s.flat);
        ctx.beginPath();
        s.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
        ctx.closePath();
        ctx.fillStyle = s.rest ? "#ffffff9e" : "#ffffff80";
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.stroke();
        ctx.restore();
      }
    }
    function frame(now) {
      const dt = Math.min((now - last) / 1000, 0.034);
      last = now;
      let moving = false;
      for (const s of shards) {
        if (s.rest) continue;
        moving = true;
        if (s.home) {
          s.t = Math.min(1, s.t + dt / 0.55);
          const e = 1 - (1 - s.t) ** 3, mix = (a, b) => a + (b - a) * e;
          s.x = mix(s.from.x, s.home.x); s.y = mix(s.from.y, s.home.y);
          s.turn = mix(s.from.turn, 0); s.flat = mix(s.from.flat, 1);
          continue;
        }
        s.vy += 2300 * dt;
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.turn += s.spin * dt;
        s.roll += s.tumble * dt; s.flat = Math.cos(s.roll);
        if (s.y > ground - s.lift) {
          if (!s.bounced) { s.bounced = true; s.y = ground - s.lift; s.vy *= -0.16; s.vx *= 0.6; s.tumble *= 0.5; }
          else { s.rest = true; s.turn = rand(-0.12, 0.12); s.flat = rand(0.16, 0.34); }
        }
      }
      draw();
      if (moving) requestAnimationFrame(frame); else running = false;
    }
    function run() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

    function tally() {
      const n = buttons.filter(b => b.classList.contains("broken")).length;
      if (count) count.textContent = n ? `${n} of ${buttons.length} broken.` : count.dataset.count;
      if (all) all.hidden = n === buttons.length;
      if (mend) mend.hidden = !n;
    }

    function smash(button, at) {
      if (mending || button.classList.contains("broken")) return;
      const pane = button.querySelector(".pane"), glass = button.querySelector(".glass");
      const box = pane.getBoundingClientRect(), base = el.getBoundingClientRect();
      const inside = at && at.x > box.left && at.x < box.right && at.y > box.top && at.y < box.bottom;
      const px = inside ? Math.max(8, Math.min(box.width - 8, at.x - box.left)) : box.width * rand(0.35, 0.65);
      const py = inside ? Math.max(8, Math.min(box.height - 8, at.y - box.top)) : box.height * rand(0.3, 0.6);
      const pieces = fracture(box.width, box.height, px, py);
      button.classList.add("broken");
      glass.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
      const kept = pieces.filter(p => p.rim).map(p => polygon(p.pts)).join("");
      tally();
      if (still.matches) { glass.innerHTML = kept; return; }
      glass.innerHTML = pieces.map(p => polygon(p.pts)).join("");
      button.classList.add("hit");
      setTimeout(() => {
        button.classList.remove("hit");
        if (!button.classList.contains("broken")) return;
        glass.innerHTML = kept;
        const now = pane.getBoundingClientRect(), frameNow = el.getBoundingClientRect();
        const ox = now.left - frameNow.left, oy = now.top - frameNow.top;
        for (const p of pieces) {
          if (p.rim) continue;
          const cx = p.pts.reduce((s, q) => s + q[0], 0) / p.pts.length, cy = p.pts.reduce((s, q) => s + q[1], 0) / p.pts.length;
          const dx = cx - px, dy = cy - py, d = Math.hypot(dx, dy) || 1, push = 90 + 5200 / (d + 18);
          shards.push({
            button, cx, cy, pts: p.pts.map(q => [q[0] - cx, q[1] - cy]),
            x: ox + cx, y: oy + cy, vx: dx / d * push + rand(-40, 40), vy: dy / d * push * 0.6 - rand(20, 170),
            turn: 0, spin: rand(-5, 5), roll: 0, tumble: rand(-9, 9), flat: 1, lift: rand(1, 9)
          });
        }
        run();
      }, 110);
    }

    function restore() {
      round++;
      show(null);
      const broken = buttons.filter(b => b.classList.contains("broken"));
      const heal = () => {
        shards = []; mending = false;
        broken.forEach(b => { b.classList.remove("broken"); b.querySelector(".glass").innerHTML = ""; });
        draw(); tally();
      };
      if (still.matches || !shards.length) return heal();
      const base = el.getBoundingClientRect();
      ground = floor.offsetTop;
      for (const s of shards) {
        const box = s.button.querySelector(".pane").getBoundingClientRect();
        s.from = { x: s.x, y: s.rest ? ground - s.lift : s.y, turn: s.turn, flat: s.flat };
        s.home = { x: box.left - base.left + s.cx, y: box.top - base.top + s.cy };
        s.y = s.from.y; s.t = 0; s.rest = false;
      }
      mending = true;
      run();
      setTimeout(heal, 620);
    }

    /* Open one box at a time, without the page jumping under the pointer. */
    function show(button) {
      if (open === button) return;
      const anchor = button || open;
      const before = anchor ? anchor.getBoundingClientRect().top : 0;
      if (open) {
        open.setAttribute("aria-expanded", "false");
        document.getElementById(open.getAttribute("aria-controls")).hidden = true;
      }
      open = button;
      if (button) {
        const panel = document.getElementById(button.getAttribute("aria-controls"));
        button.setAttribute("aria-expanded", "true");
        panel.hidden = false;
        const b = button.getBoundingClientRect(), p = panel.getBoundingClientRect();
        panel.style.setProperty("--at", `${b.left + b.width / 2 - p.left - 12}px`);
      }
      if (anchor) {
        const moved = anchor.getBoundingClientRect().top - before;
        if (Math.abs(moved) > 1) scrollBy({ top: moved, behavior: "instant" });
      }
      if (button) {
        const panel = document.getElementById(button.getAttribute("aria-controls"));
        const p = panel.getBoundingClientRect(), top = button.getBoundingClientRect().top;
        const need = Math.min(p.bottom - innerHeight + 20, top - 12);
        if (need > 0) scrollBy({ top: need, behavior: still.matches ? "instant" : "smooth" });
      }
    }

    buttons.forEach(button => button.addEventListener("click", e => {
      const wasBroken = button.classList.contains("broken");
      smash(button, e.detail ? { x: e.clientX, y: e.clientY } : null);
      if (mending || !button.hasAttribute("aria-controls")) return;
      if (wasBroken) return show(open === button ? null : button);
      const now = round;
      setTimeout(() => { if (now === round) show(button); }, still.matches ? 0 : 430);
    }));
    el.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => {
      const from = open; show(null); if (from) from.focus({ preventScroll: true });
    }));
    if (all) all.addEventListener("click", () => {
      const now = round;
      buttons.filter(b => !b.classList.contains("broken")).forEach((b, i) => setTimeout(() => { if (now === round) smash(b); }, still.matches ? 0 : i * 75));
    });
    if (mend) mend.addEventListener("click", () => { restore(); if (all) { all.hidden = false; all.focus({ preventScroll: true }); } });

    if (!still.matches) el.addEventListener("pointermove", e => {
      if (e.pointerType === "mouse") el.style.setProperty("--glare", (e.clientX / innerWidth * 2 - 1).toFixed(2));
    });
    new ResizeObserver(size).observe(el);
    size(); tally();

    const linked = () => {
      const button = location.hash && buttons.find(b => b.parentElement.id === location.hash.slice(1));
      if (button && button.hasAttribute("aria-controls")) { smash(button); setTimeout(() => show(button), still.matches ? 0 : 430); }
    };
    addEventListener("hashchange", linked);
    linked();
  }

  root.classList.add("js", "ready");
  document.querySelectorAll(".open").forEach(p => { p.hidden = true; });
  document.querySelectorAll(".scene").forEach(scene);
})();
