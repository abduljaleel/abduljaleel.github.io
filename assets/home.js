/* A board of twelve tools. They swing when the pointer brushes past. Take one down and it flies to
   the bench, leaving its painted outline on the board, and its real site can be tried on the screen. */
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const board = document.querySelector(".board");
  const tools = [...board.querySelectorAll(".tool")];
  const clear = document.querySelector(".clear");
  const job = tool => document.getElementById(tool.getAttribute("aria-controls"));
  const page = el => { const r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; };
  let out = null;

  /* Swinging: a damped pendulum for each tool, asleep unless something is moving. */
  const bobs = tools.map(tool => ({ el: tool.querySelector(".thing"), angle: 0, speed: 0 }));
  let awake = false, last = 0;
  function swing(now) {
    const dt = Math.min((now - last) / 1000, 0.03);
    last = now;
    let busy = false;
    for (const b of bobs) {
      if (!b.angle && !b.speed) continue;
      b.speed += (-46 * b.angle - 2.9 * b.speed) * dt;
      b.angle += b.speed * dt;
      if (Math.abs(b.angle) < 0.12 && Math.abs(b.speed) < 0.6) b.angle = b.speed = 0; else busy = true;
      b.el.style.setProperty("--swing", b.angle.toFixed(2) + "deg");
    }
    if (busy) requestAnimationFrame(swing); else awake = false;
  }
  function push(i, amount) {
    if (still.matches) return;
    bobs[i].speed = Math.max(-150, Math.min(150, bobs[i].speed + amount));
    if (!awake) { awake = true; last = performance.now(); requestAnimationFrame(swing); }
  }
  board.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    const i = tools.indexOf(e.target.closest(".tool"));
    if (i >= 0) push(i, -e.movementX * 2.4);
  });
  let lastScroll = scrollY;
  addEventListener("scroll", () => {
    const by = scrollY - lastScroll;
    lastScroll = scrollY;
    if (Math.abs(by) < 200) bobs.forEach((b, i) => push(i, by * (i % 2 ? 0.5 : -0.5) * (0.6 + (i % 5) / 8)));
  }, { passive: true });

  /* Move a copy of the tool between the board and the bench. */
  function fly(shape, from, to, turn, done) {
    if (still.matches) return done();
    const copy = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    copy.setAttribute("viewBox", "0 0 200 200");
    copy.setAttribute("class", "flying");
    copy.setAttribute("aria-hidden", "true");
    copy.innerHTML = `<use href="${shape}"/>`;
    Object.assign(copy.style, { left: from.x + "px", top: from.y + "px", width: from.w + "px", height: from.w + "px" });
    document.body.append(copy);
    const dx = to.x - from.x + (to.w - from.w) / 2, dy = to.y - from.y + (to.w - from.w) / 2, s = to.w / from.w;
    const lift = Math.min(0, dy) - 46;
    copy.animate([
      { transform: "none", easing: "cubic-bezier(.3,0,.6,1)" },
      { transform: `translate(${dx * 0.35}px,${dy > 0 ? lift : dy * 0.6}px) rotate(${turn}deg) scale(${(1 + s) / 2})`, offset: 0.36, easing: "cubic-bezier(.5,0,.8,.7)" },
      { transform: `translate(${dx}px,${dy}px) scale(${s})` }
    ], { duration: 560 }).finished.catch(() => {}).then(() => { copy.remove(); done(); });
  }
  const shape = tool => tool.querySelector(".thing use").getAttribute("href");
  const hook = tool => { const p = page(tool.querySelector(".peg")); return { x: p.x + p.w / 22, y: p.y + p.h * 34 / 240, w: p.w * 200 / 220 }; };

  function quiet(tool) {
    const glass = job(tool).querySelector(".glass");
    if (glass.classList.contains("live")) glass.querySelector("[data-live]").click();
  }

  function hang(tool, from) {
    const thing = tool.querySelector(".thing");
    thing.style.opacity = 0;
    fly(shape(tool), from, hook(tool), -20, () => { thing.style.opacity = ""; push(tools.indexOf(tool), 70); });
  }

  function take(tool) {
    if (out === tool) return look(job(tool));
    const back = out, from = back && page(job(back).querySelector(".rest"));
    if (back) { quiet(back); back.setAttribute("aria-expanded", "false"); job(back).hidden = true; }
    clear.hidden = true;
    tool.setAttribute("aria-expanded", "true");
    job(tool).hidden = false;
    out = tool;
    if (back) hang(back, from);
    const rest = job(tool).querySelector(".rest");
    rest.style.opacity = 0;
    fly(shape(tool), hook(tool), page(rest), 24, () => { rest.style.opacity = ""; });
    look(job(tool));
  }

  function putBack() {
    const tool = out, from = page(job(tool).querySelector(".rest"));
    quiet(tool);
    out = null;
    tool.setAttribute("aria-expanded", "false");
    job(tool).hidden = true;
    clear.hidden = false;
    hang(tool, from);
    tool.focus({ preventScroll: true });
    const top = tool.getBoundingClientRect().top;
    if (top < 10) scrollBy({ top: top - 20, behavior: still.matches ? "instant" : "smooth" });
  }

  function look(panel) {
    const p = panel.getBoundingClientRect(), need = Math.min(p.bottom - innerHeight + 44, p.top - 8);
    if (need > 0 || p.top < 0) scrollBy({ top: need > 0 ? need : p.top - 8, behavior: still.matches ? "instant" : "smooth" });
  }

  tools.forEach(tool => tool.addEventListener("click", () => take(tool)));
  document.querySelectorAll("a[data-tool]").forEach(a => a.addEventListener("click", e => {
    e.preventDefault();
    const tool = tools.find(t => t.parentElement.id === a.dataset.tool);
    take(tool);
    job(tool).querySelector("h2").focus({ preventScroll: true });
  }));
  document.querySelectorAll("[data-back]").forEach(b => b.addEventListener("click", putBack));
  document.querySelectorAll("[data-live]").forEach(b => b.addEventListener("click", () => {
    const glass = b.closest(".glass"), img = glass.querySelector("img"), on = glass.classList.toggle("live");
    if (on) {
      const frame = document.createElement("iframe");
      frame.src = b.dataset.live;
      frame.title = `${b.dataset.name} site`;
      glass.prepend(frame);
    } else glass.querySelector("iframe").remove();
    img.closest(".pic").hidden = on;
    b.textContent = on ? "Back to the picture" : "Try it here";
  }));

  tools.forEach(tool => { job(tool).hidden = tool.getAttribute("aria-expanded") !== "true"; });
  out = tools.find(tool => tool.getAttribute("aria-expanded") === "true");
  document.documentElement.classList.add("ready");
  const linked = () => {
    const tool = location.hash && tools.find(t => t.parentElement.id === location.hash.slice(1));
    if (tool) take(tool);
  };
  addEventListener("hashchange", linked);
  linked();
})();
