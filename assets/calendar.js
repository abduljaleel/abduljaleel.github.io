/* The calendar: one page for each article. A page comes off by button, by dragging it,
   or by pointing at a title in the list. Without this file, the list still has every article. */
(() => {
  const pad = document.querySelector('.pad'), hang = pad.querySelector('.hang'), stack = pad.querySelector('.leaves');
  const leaves = [...stack.querySelectorAll('.leaf')], links = [...document.querySelectorAll('.dated a')];
  const year = pad.querySelector('.bar span'), tearing = pad.querySelector('[data-tear]'), untear = pad.querySelector('[data-untear]'), said = pad.querySelector('.said');
  const still = matchMedia('(prefers-reduced-motion: reduce)'), last = leaves.length - 1;
  let at = 0;

  // The torn edge: a zigzag along the top of a page that has come away.
  const rough = 'polygon(' + Array.from({ length: 25 }, (_, i) => `${i / 24 * 100}% ${i % 2 ? 9 + i * 7 % 5 : 2 + i * 5 % 4}px`).join(',') + ',100% 100%,0 100%)';
  const swing = (deg, ms) => { if (!still.matches) hang.animate([0, 1, -.62, .36, -.18, .07, 0].map(k => ({ transform: `rotate(${k * deg}deg)` })), { duration: ms, easing: 'ease-in-out' }); };
  const reset = leaf => { leaf.getAnimations().forEach(a => a.cancel()); leaf.classList.remove('off'); leaf.style.transform = leaf.style.clipPath = ''; };

  function set(i) {
    at = i;
    leaves.forEach((leaf, k) => { leaf.classList.toggle('on', k === i); leaf.classList.toggle('under', k === i + 1); leaf.inert = k !== i; });
    links.forEach((a, k) => k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    year.textContent = leaves[i].dataset.date.slice(-4);
    stack.style.setProperty('--left', last - i);
    stack.classList.toggle('torn', i > 0);
    tearing.textContent = i === last ? 'Put them all back' : 'Tear off this page';
    untear.hidden = i === 0 || i === last;
  }

  // Take the top page off and let it fall. It leaves from wherever it was dragged to.
  function fall(leaf, from, side) {
    reset(leaf);
    if (still.matches) return;
    leaf.classList.add('off'); leaf.style.clipPath = rough;
    const drop = innerHeight * .9 + 300;
    leaf.animate([
      { transform: from || 'none', easing: 'cubic-bezier(.3,0,.7,.4)' },
      { transform: `translate(${side * 26}px,46px) rotate(${side * 7}deg)`, offset: .2, easing: 'cubic-bezier(.4,.1,.8,.6)' },
      { transform: `translate(${side * 130}px,${drop * .45}px) rotate(${side * -9}deg) rotateX(28deg)`, offset: .62, easing: 'linear' },
      { transform: `translate(${side * 60}px,${drop}px) rotate(${side * 22}deg) rotateX(-20deg)` }
    ], { duration: 1050 }).onfinish = () => reset(leaf);
    swing(side * -1.5, 1300);
  }
  // Bring a page back up onto the pad.
  function rise(leaf) {
    reset(leaf);
    if (still.matches) return;
    leaf.animate([{ transform: 'translate(70px,420px) rotate(16deg)', opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' });
    swing(.7, 900);
  }
  function go(i, from, side = i % 2 ? 1 : -1) {
    if (i === at) return;
    const top = leaves[at], forward = i > at;
    leaves.forEach((leaf, k) => { if (k !== at && !forward) reset(leaf); });
    reset(leaves[i]); set(i);
    if (forward) fall(top, from, side); else { reset(top); rise(leaves[i]); }
  }
  const say = () => { said.textContent = `${leaves[at].dataset.date}: ${leaves[at].querySelector('.name').textContent}`; };

  tearing.addEventListener('click', () => { go(at === last ? 0 : at + 1); say(); });
  untear.addEventListener('click', () => { go(at - 1); say(); if (untear.hidden) tearing.focus(); });

  let wait;
  links.forEach((a, i) => {
    a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { clearTimeout(wait); wait = setTimeout(go, 130, i); } });
    a.addEventListener('pointerleave', () => clearTimeout(wait));
    a.addEventListener('focus', () => { if (a.matches(':focus-visible')) go(i); });
  });

  // Drag a page and it lifts from its top edge, then gives way.
  let grip = null, dragged = false;
  stack.addEventListener('dragstart', e => e.preventDefault());
  stack.addEventListener('pointerdown', e => { dragged = false; if (e.button === 0 && at < last && leaves[at].contains(e.target)) grip = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  stack.addEventListener('pointermove', e => {
    if (!grip || e.pointerId !== grip.id) return;
    const leaf = leaves[at], dx = e.clientX - grip.x, dy = e.clientY - grip.y, far = Math.hypot(dx, dy);
    if (!dragged) { if (far < 7) return; dragged = true; stack.setPointerCapture(e.pointerId); leaf.classList.add('held'); }
    const pull = `translate(${dx * .12}px,${Math.max(0, dy) * .12}px) rotate(${dx * -.035}deg)`;
    if (far > 120) { const side = Math.sign(dx) || 1; letGo(); go(at + 1, pull, side); say(); }
    else leaf.style.transform = pull;
  });
  function letGo() { grip = null; leaves[at].classList.remove('held'); }
  const drop = () => {
    if (!grip) return;
    const leaf = leaves[at], from = leaf.style.transform; letGo(); leaf.style.transform = '';
    if (from && !still.matches) leaf.animate([{ transform: from }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,1.5,.4,1)' });
  };
  stack.addEventListener('pointerup', drop); stack.addEventListener('pointercancel', drop);
  stack.addEventListener('click', e => { if (dragged) { e.preventDefault(); dragged = false; } }, true);

  pad.classList.add('ready-cal');
  set(0);
})();
