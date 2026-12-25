/* The mechanism: every work on this page is a part on one shaft.
   A small orthographic renderer on a plain canvas, with no libraries.
   A part is a list of solids { o: outline, h: holes, z0, z1, f: finish }, one unit being its nominal radius. */
const Mech = (() => {
  const TAU = Math.PI * 2, { sin, cos, asin, atan2, hypot, sqrt, abs, min, max, round } = Math;
  const range = n => Array.from({ length: n }, (_, i) => i);
  const pt = (r, a) => [r * cos(a), r * sin(a)];
  const spin = (p, a) => p.map(([x, y]) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)]);
  const shift = (p, x, y) => p.map(([u, v]) => [u + x, v + y]);
  const rev = p => p.slice().reverse();

  /* ---- outlines (anticlockwise solids, clockwise holes) ---- */
  const circle = (r, n = 72) => Object.assign(range(n).map(i => pt(r, i / n * TAU)), { r });
  const polar = (f, n = 180) => range(n).map(i => pt(f(i / n * TAU), i / n * TAU));
  const bore = (r, x = 0, y = 0, n = 20) => rev(shift(range(n).map(i => pt(r, i / n * TAU)), x, y));
  const gear = (R, n, d = .085) => range(n).flatMap(i => [[0, 1], [.2, 1], [.27, .55], [.33, .12], [.4, 0], [.5, 0], [.57, .12], [.63, .55], [.7, 1]].map(([t, k]) => pt(R - d * k, (i + t) / n * TAU)));
  const ratchet = (R, n, d) => range(n).flatMap(i => [[0, d], [.86, 0], [.98, .008], [1, d]].map(([t, k]) => pt(R - k, (i + t) / n * TAU)));
  const lobes = cs => t => cs.reduce((m, [d, a, r]) => { const q = r * r - (d * sin(t - a)) ** 2; return q < 0 ? m : max(m, d * cos(t - a) + sqrt(q)); }, 0);

  // A cutter leaves a radius in every corner.
  const fillet = (p, r, k = 4) => p.flatMap((b, i) => {
    const a = p[(i - 1 + p.length) % p.length], c = p[(i + 1) % p.length];
    const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], lu = hypot(...u), lv = hypot(...v);
    if (!lu || !lv || (u[0] * v[0] + u[1] * v[1]) / (lu * lv) < -.9) return [b];
    const d = min(r, lu / 2, lv / 2), s = [0, 1].map(m => b[m] + u[m] / lu * d), e = [0, 1].map(m => b[m] + v[m] / lv * d);
    return range(k + 1).map(j => { const t = j / k, w = 1 - t; return [0, 1].map(m => w * w * s[m] + 2 * w * t * b[m] + t * t * e[m]); });
  });

  // The opening between two spokes of half-width w.
  const pane = (a0, a1, r0, r1, w, f = .04, n = 16) => {
    const R = typeof r1 === 'function' ? r1 : () => r1, o1 = asin(w / R(a0)), o0 = asin(min(.95, w / r0));
    return rev(fillet([
      ...range(n + 1).map(i => { const a = a0 + o1 + (a1 - a0 - 2 * o1) * i / n; return pt(R(a), a); }),
      ...range(n + 1).map(i => pt(r0, a1 - o0 - (a1 - a0 - 2 * o0) * i / n)),
    ], f));
  };
  const S = (o, h, z0, z1, f, x) => ({ o, h, z0, z1, f, ...x });
  const B = .13, hub = bore(B);
  const seat = (z, h, r = .22) => [S(circle(r, 40), [bore(B - .02)], z, z + h, 'steel'), S(circle(r * .72, 32), [bore(B - .04)], z + h, z + h + .012, 'jewel', { flat: 1 })];

  /* ---- the parts ---- */
  const parts = {
    // Twelve plates, each bounding the one below: twelve products on one stack.
    aletheia: f => [...range(12).map(i => S(circle(1.04 - i * .068, 84), [hub], i * .052, i * .052 + .044, f)), ...seat(.624, .056, .2)],

    // A cam with one cutting edge and five seats, one for each provider.
    ax: f => {
      const e = .66, side = [[.6, .4], [.34, .3], [-.3, .3], [-.62, .34]];
      const o = fillet([...range(23).map(i => pt(1.06, -e + 2 * e * i / 22)), ...side, ...rev(side).map(([x, y]) => [x, -y])], .1, 6);
      return [S(o, [hub, ...range(5).map(i => bore(.062, ...pt(.84, (i - 2) * .245), 16))], 0, .15, f), ...seat(.15, .09, .25)];
    },

    // Planet wheels in a ring: five populations, free to migrate.
    evolvehandsai: f => [S(circle(1.08, 96), [rev(gear(.9, 60, -.05))], 0, .17, f, { nest: [
      ...range(5).map(i => S(gear(.285, 15, .06), [bore(.07, 0, 0, 14)], .03, .15, 'steel', { at: pt(.62, i / 5 * TAU) })),
      S(gear(.38, 24, .06), [hub], .03, .15, f)] }), ...seat(.15, .1, .2)],

    // A Geneva wheel with four stops: deploy, message, update, retire.
    wharf: f => {
      const R = .96, w = .075, q = asin(w / R), o = [], arc = Math.PI;
      range(4).forEach(i => {
        const a = i * TAU / 4, on = p => spin([p], a)[0], c = pt(1.26, a + TAU / 8), p0 = pt(R, a + q + .13), p1 = pt(R, a + TAU / 4 - q - .13), k = hypot(p0[0] - c[0], p0[1] - c[1]);
        const s = atan2(p0[1] - c[1], p0[0] - c[0]); let d = atan2(p1[1] - c[1], p1[0] - c[0]) - s; if (d > arc) d -= TAU; if (d < -arc) d += TAU;
        o.push(pt(R, a - q), on([.42, -w]), ...range(7).map(j => on([.42 - w * cos((j - 3) / 6 * arc), w * sin((j - 3) / 6 * arc)])), on([.42, w]), pt(R, a + q), p0,
          ...range(15).map(j => [c[0] + k * cos(s + d * j / 14), c[1] + k * sin(s + d * j / 14)]), p1);
      });
      return [S(o, [hub], 0, .13, f), S(circle(.33, 48), [hub], .13, .2, f), ...seat(.2, .07, .2)];
    },

    // A lantern pinion: many hands working between the same two plates.
    agentbeing: f => [S(circle(.76), [], 0, .08, f), { bars: 10, r: .6, w: .055, z0: .08, z1: .66, f: 'steel' },
      S(circle(.76), range(10).map(i => bore(.045, ...pt(.6, i / 10 * TAU), 14)), .66, .74, f, { etch: .44 }), ...seat(.74, .08)],

    // Three clouds joined in one closed loop.
    loopbackcloud: f => {
      const o = lobes(range(3).map(i => [.52, i / 3 * TAU + TAU / 4, .58]));
      return [S(polar(o, 210), [...range(3).map(i => pane(i / 3 * TAU + TAU / 12, (i + 1) / 3 * TAU + TAU / 12, .3, a => o(a) - .15, .05, .05, 40)), hub], 0, .17, f), ...seat(.17, .09)];
    },

    // A mainspring barrel, staved and hooped: where the energy is stored.
    cask: f => {
      const n = 30, L = .92, hoop = i => (i > 3 && i < 8) || (i > 21 && i < 26), R = i => .6 + .15 * sin((i + .5) / n * Math.PI) + (hoop(i) ? .016 : 0);
      return [...range(n).map(i => S(circle(R(i)), [], i / n * L, (i + 1) / n * L, hoop(i) ? 'steel' : f, i === n - 1 ? { etch: .5 } : { bare: i < n / 2 && !(hoop(i) && !hoop(i + 1)), plain: 1, staves: hoop(i) ? 0 : 18 })), ...seat(L, .07, .2)];
    },

    // A ball race: facts held as separate atoms, all of them findable.
    'strand-db': f => [S(circle(1, 96), [rev(circle(.78, 84))], 0, .24, f, { race: { n: 12, r: .122, d: .655, z: .12, inner: S(circle(.53), [hub], 0, .24, f) } }), ...seat(.24, .06, .24)],

    // Two parties, crossed and coupled on one centre.
    'x-road': f => {
      const o = lobes(range(4).map(i => [.8, TAU / 8 + i * TAU / 4, .23]));
      const arm = a => max(.36, ...range(4).map(i => { const d = a - TAU / 8 - i * TAU / 4; return cos(d) > 0 ? min(.8, .135 / max(1e-3, abs(sin(d)))) : 0; }));
      return [S(polar(a => max(o(a), arm(a)), 240), [hub, ...range(4).map(i => bore(.1, ...pt(.8, TAU / 8 + i * TAU / 4), 24))], 0, .16, f), S(circle(.33, 48), [hub], .16, .24, f), ...seat(.24, .06, .2)];
    },

    // Spokes that branch: one upstream fault, and everything that inherits it.
    vim: f => {
      const w = .05, r0 = .27, r1 = .84, q = asin(w / r0), h = [];
      const off = (a, b, k) => { const d = hypot(b[0] - a[0], b[1] - a[1]), x = -(b[1] - a[1]) / d * k, y = (b[0] - a[0]) / d * k; return [[a[0] + x, a[1] + y], [b[0] + x, b[1] + y]]; };
      const meet = ([a, b], [c, d]) => { const D = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0]), P = a[0] * b[1] - a[1] * b[0], Q = c[0] * d[1] - c[1] * d[0]; return [0, 1].map(m => (P * (c[m] - d[m]) - (a[m] - b[m]) * Q) / D); };
      const rim = ([a, b]) => { const x = b[0] - a[0], y = b[1] - a[1], A = x * x + y * y, H = a[0] * x + a[1] * y, t = (-H + sqrt(H * H - A * (a[0] ** 2 + a[1] ** 2 - r1 * r1))) / A; return [a[0] + x * t, a[1] + y * t]; };
      const sweep = (a, b) => { const u = atan2(a[1], a[0]); let v = atan2(b[1], b[0]); while (v < u) v += TAU; return range(15).map(j => pt(r1, u + (v - u) * j / 14)); };
      range(3).forEach(i => {
        const a = i / 3 * TAU, b = a + TAU / 3, s = pt(.46, a), t = pt(.46, b), up = pt(.9, a + .52), dn = pt(.9, a - .52), nx = pt(.9, b - .52);
        h.push(rev(fillet([meet(off(s, up, -w), off(s, dn, w)), ...sweep(rim(off(s, dn, w)), rim(off(s, up, -w)))], .035)));
        const l = off(s, up, w), m = off(t, nx, -w);
        h.push(rev(fillet([pt(r0, a + q), meet(off([0, 0], s, w), l), ...sweep(rim(l), rim(m)), meet(m, off([0, 0], t, -w)), ...range(7).map(j => pt(r0, b - q - (TAU / 3 - 2 * q) * j / 7))], .035)));
      });
      return [S(circle(1.05, 96), [...h, hub], 0, .13, f), ...seat(.13, .09, .21)];
    },

    // An encoder disc: 64 patterns around the rim, 17 categories within.
    skillscan: f => [S(circle(1, 96), [hub, ...range(64).map(i => bore(.036, ...pt(i % 2 ? .9 : .79, i / 64 * TAU), 10)), ...range(17).map(i => pane(i / 17 * TAU, (i + 1) / 17 * TAU, .36, .66, .032, .02, 3))], 0, .075, f), ...seat(.075, .095, .24)],

    // A ratchet of 26 teeth: a year of fortnightly paydays, none allowed to slip back.
    superguardian: f => {
      const shield = fillet([[-.15, .16], [0, .2], [.15, .16], [.15, -.02], [.08, -.15], [0, -.21], [-.08, -.15], [-.15, -.02]], .05);
      return [S(ratchet(.98, 26, .11), [hub, ...range(4).map(i => rev(spin(shift(shield, 0, .56), i / 4 * TAU)))], 0, .14, f), ...seat(.14, .09, .24)];
    },

    // Constant width in every direction, around one small trusted kernel.
    'lean-dynamics': f => {
      const v = range(3).map(i => pt(.763, i / 3 * TAU + TAU / 4)), o = v.flatMap((c, i) => {
        const p = v[(i + 1) % 3], q = v[(i + 2) % 3], r = hypot(p[0] - c[0], p[1] - c[1]), a = atan2(p[1] - c[1], p[0] - c[0]); let b = atan2(q[1] - c[1], q[0] - c[0]); while (b < a) b += TAU;
        return range(26).map(j => [c[0] + r * cos(a + (b - a) * j / 26), c[1] + r * sin(a + (b - a) * j / 26)]);
      });
      return [S(o, [hub, ...range(3).map(i => bore(.1, ...pt(.5, i / 3 * TAU + TAU / 4), 28))], 0, .2, f), S(circle(.3, 48), [hub], .2, .28, f), ...seat(.28, .06, .2)];
    },

    // Six spokes for six plays, and a rim that closes the loop.
    'ai-native-sdlc': f => [S(gear(1.08, 48, .075), [...range(6).map(i => pane(i / 6 * TAU, (i + 1) / 6 * TAU, .27, .86, .045, .05)), hub], 0, .13, f), ...seat(.13, .1)],
  };
  // The foot of the shaft: a ruby bearing set in a steel plate, as under a watch pivot.
  parts.bearing = f => [S(circle(.52), [], 0, .1, f, { etch: .4 }), S(circle(.27, 48), [], .1, .16, 'gilt'), S(circle(.19, 40), [], .16, .18, 'jewel', { flat: 1 })];
  // Any work without a part of its own is given a plain wheel.
  const wheel = f => [S(gear(.95, 40, .08), [...range(4).map(i => pane(i / 4 * TAU, (i + 1) / 4 * TAU, .27, .74, .05, .05)), hub], 0, .13, f), ...seat(.13, .1)];

  /* ---- finishes: shadow, body, light, glint ---- */
  const FIN = Object.fromEntries(Object.entries({
    blue: ['#0a1130', '#1f3270', '#5573bd', '#d3e0fb'], gilt: ['#4d3712', '#ab8442', '#e0c283', '#fff7e2'], rose: ['#4a2219', '#a8674f', '#dea78e', '#fff0e8'],
    steel: ['#3b4558', '#8a96aa', '#d3dae4', '#ffffff'], jewel: ['#4d0418', '#a80f3c', '#ee4a75', '#ffd6e0'],
  }).map(([k, v]) => [k, v.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)))]));
  const css = (c, a = 1) => `rgba(${c.map(round).join(',')},${a})`;
  const tone = (f, t) => { const x = max(0, min(.9999, t)) * 3, i = x | 0; return FIN[f][i].map((v, m) => v + (FIN[f][i + 1][m] - v) * (x - i)); };
  // Two opposed lobes, as on a radially brushed dial.
  const SUNRAY = [[0, 1], [.045, .8], [.12, .34], [.25, 0], [.37, .3], [.455, .78], [.5, 1], [.55, .74], [.63, .3], [.75, .04], [.88, .36], [.955, .82], [1, 1]];

  /* ---- the view: k = sin(tilt), rho = screen angle of the shaft, light = [right, up, towards] ---- */
  function lens({ s, k = .44, rho = 0, light = [-.55, .62, .6], edge }) {
    const c = sqrt(1 - k * k), cr = cos(rho), sr = sin(rho), unit = v => v.map(q => q / hypot(...v));
    const L = unit(light), H = unit([L[0], L[1], L[2] + 1]), lut = {};
    const wall = (f, x, y) => { // colour of an upright face whose outward normal is (x, y)
      const T = lut[f] ||= range(121).map(i => {
        const [a, b] = pt(1, i / 120 * TAU), n = [cr * a + sr * b * k, -sr * a + cr * b * k, -b * c], dot = v => max(0, n[0] * v[0] + n[1] * v[1] + n[2] * v[2]);
        return css(tone(f, .06 + dot(L) * .52 + dot(H) ** 18 * .42));
      });
      return T[round((atan2(y, x) + TAU) % TAU / TAU * 120)];
    };
    const hx = cr * H[0] - sr * H[1], hy = (sr * H[0] + cr * H[1]) * k - H[2] * c;
    return { ctx: null, base: null, s, k, c, cr, sr, rho, edge, wall, L, ox: 0, oy: 0, glint: atan2(hy, hx) + Math.PI / 2, face: max(0, sr * c * L[0] + cr * c * L[1] + k * L[2]) };
  }
  const onto = (V, ctx, ox, oy) => Object.assign(V, { ctx, ox, oy, base: ctx.getTransform() });
  const put = (V, x, y, z) => { const Y = -(z * V.c + y * V.k); return [V.ox + V.s * (V.cr * x - V.sr * Y), V.oy + V.s * (V.sr * x + V.cr * Y)]; };
  const across = (V, f, m, w) => { // shading round a cylinder
    const g = V.ctx.createLinearGradient(m[0] - V.cr * w, m[1] - V.sr * w, m[0] + V.cr * w, m[1] + V.sr * w);
    range(13).forEach(i => { const x = i / 6 - 1; g.addColorStop(i / 12, V.wall(f, x, -sqrt(max(0, 1 - x * x)) - .001)); });
    return g;
  };

  // A round bar from za to zb. Without a cap it is taken to run on past zb.
  function rod(V, r, za, zb, { f = 'steel', x = 0, y = 0, cap = true } = {}) {
    const { ctx, k, rho } = V, a = put(V, x, y, za), b = put(V, x, y, zb), w = r * V.s;
    ctx.fillStyle = across(V, f, a, w); ctx.strokeStyle = V.edge; ctx.lineWidth = .7;
    ctx.beginPath(); if (!cap) ctx.moveTo(b[0] + V.cr * w, b[1] + V.sr * w);
    ctx.ellipse(...a, w, w * k, rho, 0, Math.PI);
    if (cap) ctx.ellipse(...b, w, w * k, rho, Math.PI, TAU), ctx.closePath(); else ctx.lineTo(b[0] - V.cr * w, b[1] - V.sr * w);
    ctx.fill(); ctx.stroke(); if (!cap) return;
    ctx.fillStyle = css(tone(f, .35 + V.face * .5)); ctx.beginPath(); ctx.ellipse(...b, w, w * k, rho, 0, TAU); ctx.fill(); ctx.stroke();
  }

  function solid(V, s, z, th) {
    const { ctx } = V, [px, py] = s.at ? spin([s.at], th)[0] : [0, 0], t = s.at ? th * -1.6 : th, ct = cos(t), st = sin(t);
    const P = (x, y, h) => put(V, ct * x - st * y + px, st * x + ct * y + py, h + z);
    const trace = loops => { const path = new Path2D(); for (const l of loops) { l.forEach((p, i) => i ? path.lineTo(...P(...p, s.z1)) : path.moveTo(...P(...p, s.z1))); path.closePath(); } return path; };

    // Walls. A turned rim is one shaded band; anything milled is drawn facet by facet, far to near.
    const quads = [];
    for (const l of [s.o, ...s.h]) {
      if (l.r) {
        const a = P(0, 0, s.z0), b = P(0, 0, s.z1), w = l.r * V.s;
        ctx.fillStyle = across(V, s.f, a, w); ctx.beginPath(); ctx.ellipse(...a, w, w * V.k, V.rho, 0, Math.PI); ctx.ellipse(...b, w, w * V.k, V.rho, Math.PI, 0, true); ctx.closePath(); ctx.fill();
        if (!s.plain) { ctx.strokeStyle = V.edge; ctx.lineWidth = .6; ctx.beginPath(); ctx.ellipse(...a, w, w * V.k, V.rho, 0, Math.PI); ctx.stroke(); }
        if (s.staves) { ctx.strokeStyle = css(FIN[s.f][0], .5); ctx.lineWidth = .7; ctx.beginPath(); range(s.staves).forEach(i => { const [x, y] = pt(l.r, i / s.staves * TAU); if (st * x + ct * y < -.02) { ctx.moveTo(...P(x, y, s.z0)); ctx.lineTo(...P(x, y, s.z1)); } }); ctx.stroke(); }
        continue;
      }
      l.forEach((p, i) => {
        const q = l[(i + 1) % l.length], dx = q[0] - p[0], dy = q[1] - p[1], d = hypot(dx, dy); if (d < 1e-5) return;
        const x = (ct * dy + st * dx) / d, y = (st * dy - ct * dx) / d;
        if (y < -.002) quads.push([st * (p[0] + q[0]) + ct * (p[1] + q[1]), p, q, V.wall(s.f, x, y)]);
      });
    }
    quads.sort((a, b) => b[0] - a[0]); ctx.lineWidth = .7;
    for (const [, p, q, col] of quads) {
      ctx.fillStyle = ctx.strokeStyle = col; ctx.beginPath();
      ctx.moveTo(...P(...p, s.z0)); ctx.lineTo(...P(...q, s.z0)); ctx.lineTo(...P(...q, s.z1)); ctx.lineTo(...P(...p, s.z1)); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (s.bare) return;

    // Front face. The highlight belongs to the light, so it stays put while the part turns.
    const m = P(0, 0, s.z1), u = P(1, 0, s.z1), v = P(0, 1, s.z1), lo = .2 + V.face * .22, hi = .5 + V.face * .42, face = trace([s.o, ...s.h]);
    ctx.save(); ctx.clip(face, 'evenodd');
    ctx.transform(u[0] - m[0], u[1] - m[1], v[0] - m[0], v[1] - m[1], ...m);
    if (s.flat || !ctx.createConicGradient) ctx.fillStyle = css(tone(s.f, .3 + V.face * .5));
    else { ctx.fillStyle = ctx.createConicGradient(V.glint - t, 0, 0); for (const [o, w] of SUNRAY) ctx.fillStyle.addColorStop(o, css(tone(s.f, lo + (hi - lo) * w))); }
    ctx.fillRect(-1.5, -1.5, 3, 3);
    if (!s.plain && !s.flat) { // contact shade round the hub, then a turned groove
      const q = s.at ? .16 : .42, a = ctx.createRadialGradient(0, 0, q * .4, 0, 0, q);
      a.addColorStop(0, css(FIN[s.f][0], .5)); a.addColorStop(1, css(FIN[s.f][0], 0)); ctx.fillStyle = a; ctx.fillRect(-1, -1, 2, 2);
      if (s.etch) for (const [o, i, w] of [[0, 0, .55], [.012, 3, .6]]) { ctx.beginPath(); ctx.arc(0, 0, s.etch + o, 0, TAU); ctx.lineWidth = .011; ctx.strokeStyle = css(FIN[s.f][i], w); ctx.stroke(); }
    }
    ctx.setTransform(V.base);
    if (!s.plain) { ctx.lineJoin = 'round'; ctx.lineWidth = s.at || s.flat ? 1 : V.s > 60 ? 2.6 : 1.8; ctx.strokeStyle = css(FIN[s.f][3], s.flat ? .5 : .62); ctx.stroke(face); } // polished bevel
    ctx.restore();

    // Whatever runs inside a ring is seen through its opening.
    if (s.nest || s.race) {
      ctx.save(); ctx.clip(trace([s.h[0]]));
      if (s.nest) s.nest.map(n => [n.at ? spin([n.at], th)[0][1] : 0, n]).sort((a, b) => b[0] - a[0]).forEach(([, n]) => solid(V, n, z, th));
      else {
        const { n, r, d, z: h, inner } = s.race, balls = range(n).map(i => pt(d, i / n * TAU + th * .4)).sort((a, b) => b[1] - a[1]);
        balls.filter(b => b[1] >= 0).forEach(b => ball(V, ...b, z + h, r)); solid(V, inner, z, th); balls.filter(b => b[1] < 0).forEach(b => ball(V, ...b, z + h, r));
      }
      ctx.restore();
    }
    if (!s.plain) { ctx.lineWidth = .9; ctx.strokeStyle = V.edge; ctx.stroke(face); }
  }

  function ball(V, x, y, z, r) {
    const { ctx } = V, [a, b] = put(V, x, y, z), R = r * V.s, g = ctx.createRadialGradient(a + V.L[0] * R * .5, b - V.L[1] * R * .5, R * .05, a, b, R);
    [[0, 3], [.25, 2], [.7, 1], [1, 0]].forEach(([o, i]) => g.addColorStop(o, css(FIN.steel[i])));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(a, b, R, 0, TAU); ctx.fill(); ctx.lineWidth = .7; ctx.strokeStyle = V.edge; ctx.stroke();
  }

  function draw(V, items, z, th) {
    for (const s of items) {
      if (!s.bars) { solid(V, s, z, th); continue; }
      const at = range(s.bars).map(i => pt(s.r, i / s.bars * TAU + th)).sort((a, b) => b[1] - a[1]), bar = ([x, y]) => rod(V, s.w, z + s.z0, z + s.z1, { f: s.f, x, y });
      at.filter(p => p[1] > 0).forEach(bar); rod(V, .1, z + s.z0, z + s.z1); at.filter(p => p[1] <= 0).forEach(bar);
    }
  }

  // How far a part's metal reaches in each of 180 directions.
  const profile = items => range(180).map(i => {
    const x = cos(i / 180 * TAU), y = sin(i / 180 * TAU); let r = 0;
    for (const { o } of items) if (o?.r) r = max(r, o.r); else o?.forEach((p, j) => {
      const q = o[(j + 1) % o.length], a = x * p[1] - y * p[0], b = x * q[1] - y * q[0];
      if (a * b <= 0 && a !== b) { const t = a / (a - b); r = max(r, x * (p[0] + (q[0] - p[0]) * t) + y * (p[1] + (q[1] - p[1]) * t)); }
    });
    return r;
  });

  const make = (name, finish) => {
    const items = (parts[name] || wheel)(finish), rim = profile(items);
    return { items, depth: max(...items.map(s => s.z1)), r: max(...rim), rim: a => rim[round((a % TAU + TAU) % TAU / TAU * 180) % 180] };
  };
  return { make, lens, onto, put, draw, rod };
})();

/* ---- the page ---- */
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)'), night = matchMedia('(prefers-color-scheme: dark)');
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), sum = a => a.reduce((x, y) => x + y, 0);
  const EDGE = { day: 'rgba(12,22,52,.62)', night: 'rgba(3,7,20,.9)' }, edge = () => night.matches ? EDGE.night : EDGE.day;
  const SHAFT = .1, PIVOT = .055, TURN = .0045; // shaft and pivot radii; radians turned per pixel scrolled
  const bore = w => Math.round(w / 23) * 2; // the page's shaft is a whole, even number of pixels wide, so drawn and styled lengths meet exactly
  const REST = { ax: 2.5, wharf: .5, 'x-road': .12, loopbackcloud: .3, 'lean-dynamics': .9 }; // resting angles that show a part's shape
  const roll = () => still.matches ? 0 : scrollY * TURN;
  // A machine that cannot redraw turning trains in time gets trains that only slide.
  let strain = 0, held = null;
  const trainRoll = () => strain < 6 ? roll() : held ??= roll();
  const timed = fn => (...a) => { const start = performance.now(); fn(...a); if (strain < 6) strain = Math.max(0, strain + (performance.now() - start > 26 ? 1 : -.5)); };

  const canvasIn = host => { const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); host.prepend(c); return c; };
  const size = (canvas, w, h) => {
    const d = Math.min(2, devicePixelRatio || 1), ctx = canvas.getContext('2d');
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0); return ctx;
  };
  // One frame per request, however many events ask for it.
  const framed = fn => { let id = 0; return () => { id ||= requestAnimationFrame(t => { id = 0; fn(t); }); }; };
  const watch = (el, fn) => new IntersectionObserver(([e]) => fn(e.isIntersecting), { rootMargin: '15% 0px' }).observe(el);

  /* Parts on one shaft, nearest first. Each part keeps its own drawing and is redrawn only when it has turned. */
  class Train {
    constructor(canvas, works) {
      this.canvas = canvas; this.next = 0;
      this.parts = works.map(({ part, finish }) => ({ ...Mech.make(part, finish), rest: REST[part] ?? .35, turn: 0, spin: 0, v: 0, sheet: document.createElement('canvas') }));
      this.solid = sum(this.parts.map(p => p.depth));
    }
    fit(w, h, view) {
      this.ctx = size(this.canvas, w, h); this.w = w; this.h = h; this.V = Mech.lens(view);
      for (const p of this.parts) { p.half = Math.ceil(p.r * this.V.s + p.depth * this.V.s * this.V.c) + 3; p.pen = size(p.sheet, 2 * p.half, 2 * p.half); p.drawn = NaN; }
    }
    refresh(budget) { // redraw turned parts in rotation until this frame's time is spent; true once all are current
      const start = performance.now(), n = this.parts.length;
      for (let i = 0; i < n; i++) {
        const p = this.parts[this.next]; this.next = (this.next + 1) % n;
        if (Math.abs(p.turn - p.drawn) < .002) continue;
        if (performance.now() - start > budget) { this.next = (this.next + n - 1) % n; return false; }
        p.pen.clearRect(0, 0, 2 * p.half, 2 * p.half); p.drawn = p.turn;
        Mech.draw(Mech.onto(this.V, p.pen, p.half, p.half), p.items, 0, p.turn);
      }
      return true;
    }
    stack(gap, middle) { // back-face heights with an equal gap between neighbours
      let z = middle + (this.solid + gap * (this.parts.length - 1)) / 2;
      return this.parts.map(p => { z -= p.depth; const at = z; z -= gap; return at; });
    }
    paint(ox, oy, z, from, to, under) {
      const { ctx, parts } = this, d = canvasDensity(this);
      ctx.clearRect(0, 0, this.w, this.h); under?.(ctx);
      const V = Mech.onto(this.V, ctx, ox, oy);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i], [x, y] = Mech.put(V, 0, 0, z[i]);
        if (z[i] > from) Mech.rod(V, SHAFT, from, z[i] + .01);
        ctx.drawImage(p.sheet, Math.round((x - p.half) * d) / d, Math.round((y - p.half) * d) / d, 2 * p.half, 2 * p.half);
        from = z[i] + p.depth;
      }
      Mech.rod(V, SHAFT, from, to); return V;
    }
  }
  const canvasDensity = t => t.canvas.width / t.w;

  /* ---- hero: the exploded view, which is also the index ---- */
  const hero = document.querySelector('.hero'), index = hero.querySelector('.train'), copy = hero.querySelector('.hero-copy');
  const links = [...index.querySelectorAll('a')], works = links.map(a => a.dataset);
  const train = new Train(canvasIn(index), works), n = links.length;
  let g, rule, lit, opened = 0, active = -1, seen = true, last = 0;

  function arrange() {
    const home = hero.getBoundingClientRect(), W = home.width, wide = matchMedia('(min-width: 1100px)').matches;
    index.classList.toggle('is-wide', wide);
    if (wide) {
      // Run the shaft from lower left to upper right at the largest scale that keeps clear of the copy.
      const H = home.height, words = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT), line = document.createRange(), rects = [...copy.querySelectorAll('.button')].map(b => b.getBoundingClientRect());
      while (words.nextNode()) { line.selectNodeContents(words.currentNode); rects.push(...line.getClientRects()); }
      const lines = rects.filter(r => r.width).map(r => [r.right - home.left, r.bottom - home.top]);
      const left = copy.getBoundingClientRect().left - home.left, right = W - Math.max(left - 190, Math.min(left, 90)), label = Math.max(...links.map(a => a.firstElementChild.offsetWidth)) + 14;
      const tilt = Mech.lens({ s: 1 }).c, tryout = (s, inset) => {
        const p1 = [right - label, 84 + s * .98]; let a = .5, p0, reach;
        for (let i = 0; i < 4; i++) { reach = s * 1.1 / Math.cos(a); p0 = [left + s * .62 + 34 + inset, H - reach - 62]; a = Math.atan2(p0[1] - p1[1], p1[0] - p0[0]); }
        g = { wide, W, H, s, a, p0, p1, drop: reach + 20, rho: Math.atan2(-Math.cos(a), -Math.sin(a)), len: Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / (s * tilt) };
        const near = p0[0] - s * (.5 + Math.sin(a) * .5); // nothing is drawn to the left of the first part
        return (g.len - train.solid) / (n - 1) > .5 && lines.every(([x, y]) => x + 16 < near || p0[1] - (x - p0[0]) * Math.tan(a) - reach - 16 > y);
      };
      search: for (let s = 118; s >= 44; s -= 2) for (let inset = 0; inset <= 240; inset += 24) if (tryout(s, inset)) break search;
      train.fit(W, H, { s: g.s, rho: g.rho, edge: edge() });
      const { s } = g, { c, k } = train.V;
      const z = train.stack((g.len - train.solid) / (n - 1), g.len / 2), V = Mech.onto(train.V, train.ctx, ...g.p1);
      const u = Math.sin(g.rho), v = -Math.cos(g.rho) / k; g.aim = Math.atan2(v, u); g.squash = Math.hypot(u, v); // straight down the screen, as seen on the face of a part
      g.at = z.map((h, i) => Mech.put(V, 0, 0, h + train.parts[i].depth / 2));
      links.forEach((a, i) => {
        const p = train.parts[i], [x, y] = g.at[i];
        a.style.cssText = `transform:translate(${x.toFixed(1)}px,${(y + g.drop).toFixed(1)}px);--drop:${g.drop.toFixed(1)}px;--along:${(2 * k * s * p.r + p.depth * s * c).toFixed(0)}px;--across:${(2 * s * p.r).toFixed(0)}px;--lean:${(-g.a).toFixed(3)}rad`;
      });
    } else {
      // Stand the shaft upright beside the list, one part to a row.
      const rows = links.map(a => { const r = a.parentElement.getBoundingClientRect(); return r.top + r.height / 2; }), top = index.getBoundingClientRect().top;
      const w = parseFloat(getComputedStyle(links[0]).paddingLeft) - 10, H = index.clientHeight, s = w / 2.7;
      links.forEach(a => { a.style.cssText = ''; });
      train.fit(w, H, { s, edge: edge() });
      const V = Mech.onto(train.V, train.ctx, w * .44, H), { c } = V;
      g = { wide, W: w, H, s, aim: 0, at: rows.map(y => [w * .44, y - top]) };
      g.z = g.at.map(([, y], i) => (H - y) / (s * c) - train.parts[i].depth / 2);
    }
  }

  function drawHero(now) {
    if (!seen || !g) return;
    const dt = clamp((now - last) / 1000, 0, .05), t = still.matches ? 1 : clamp((now - opened) / 1800, 0, 1), e = 1 - (1 - t) ** 4;
    last = now; let moving = t < 1;
    train.parts.forEach((p, i) => {
      const goal = i === active && !still.matches ? 2.6 : 0;
      p.v += (goal - p.v) * Math.min(1, dt * 4); if (!goal && p.v < .02) p.v = 0; if (p.v) moving = true;
      p.spin += p.v * dt; p.turn = p.rest + p.spin + trainRoll() - (strain < 6 ? (1 - e) * 2.4 : 0);
    });
    const first = Number.isNaN(train.parts[n - 1].drawn), current = train.refresh(first ? Infinity : 6);
    const leaders = ctx => links.forEach((a, i) => { // each rides on the rim of its part, as a follower rides on a cam
      const [x, y] = g.at[i], p = train.parts[i], r = (works[i].part === 'aletheia' ? .6 : p.rim(g.aim - p.turn) * .97) * g.s, on = i === active;
      ctx.globalAlpha = clamp(t * 4 - 3, 0, 1); ctx.strokeStyle = on ? lit : rule; ctx.lineWidth = on ? 1.5 : 1; ctx.beginPath();
      if (g.wide) { ctx.moveTo(x + .5, y + r / g.squash); ctx.lineTo(x + .5, y + g.drop + 19); }
      else { ctx.moveTo(x + r, y + .5); ctx.lineTo(g.W, y + .5); }
      ctx.stroke(); ctx.globalAlpha = 1;
    });
    if (g.wide) {
      const z = train.stack((g.len - train.solid) / (n - 1) * e, g.len / 2), a = -.75, b = g.len + .62, V = Mech.onto(train.V, train.ctx, ...g.p1);
      train.paint(...g.p1, z, a, b, ctx => { leaders(ctx); Mech.rod(V, PIVOT, a - .22, a); }); Mech.rod(V, PIVOT, b, b + .22);
    } else {
      const mid = sum(g.z) / n, V = Mech.onto(train.V, train.ctx, g.W * .44, g.H), b = g.z[0] + train.parts[0].depth + .5, a = g.z[n - 1] - .7;
      train.paint(g.W * .44, g.H, g.z.map(h => mid + (h - mid) * (.3 + .7 * e)), a, b, ctx => { leaders(ctx); Mech.rod(V, PIVOT, a - .22, a); }); Mech.rod(V, PIVOT, b, b + .22);
    }
    if (t === 1) index.classList.add('is-set');
    if (moving || !current) turnHero();
  }
  const turnHero = framed(timed(drawHero));
  const wake = i => { active = i; last = performance.now(); turnHero(); };
  links.forEach((a, i) => { a.addEventListener('pointerenter', () => wake(i)); a.addEventListener('pointerleave', () => wake(-1)); a.addEventListener('focus', () => wake(i)); a.addEventListener('blur', () => wake(-1)); });
  watch(hero, on => { seen = on; if (on) { last = performance.now(); turnHero(); } });

  /* ---- the work: the same parts, turning on the page's shaft as it scrolls ---- */
  const entries = [...document.querySelectorAll('.entry')].map(el => {
    const host = el.querySelector('.part'), { part, finish } = el.dataset, it = { host, canvas: canvasIn(host), rest: REST[part] ?? .35, on: false, ...Mech.make(part, finish) };
    watch(el, on => { it.on = on; if (on) drawEntry(it); }); return it;
  });
  function fitEntry(it) {
    const w = it.host.clientWidth, h = it.host.clientHeight; if (!w) return;
    it.w = w; it.h = h; it.ctx = size(it.canvas, w, h); it.V = Mech.lens({ s: bore(w) / 2 / SHAFT, edge: edge() }); it.through = matchMedia('(min-width: 760px)').matches;
  }
  function drawEntry(it) {
    if (!it.w) return;
    const { ctx, w, h, V, depth } = it; ctx.clearRect(0, 0, w, h); Mech.onto(V, ctx, w / 2, h / 2 + depth * V.s * V.c / 2);
    if (!it.through) { Mech.rod(V, PIVOT, -.86, -.62); Mech.rod(V, SHAFT, -.62, .01); }
    Mech.draw(V, it.items, 0, it.rest + roll());
    if (!it.through) { Mech.rod(V, SHAFT, depth, depth + .62); Mech.rod(V, PIVOT, depth + .62, depth + .86); return; }
    // On wide screens the page's own shaft runs behind the drawing, so paint only the length that crosses the part.
    ctx.globalCompositeOperation = 'source-atop'; Mech.rod(V, SHAFT, depth, depth + it.r * V.k / V.c, { cap: false }); ctx.globalCompositeOperation = 'source-over';
  }

  /* ---- the principle: scrolling closes all of them into one mechanism ---- */
  const hall = document.querySelector('.principle'), bay = hall.querySelector('.assembly'), whole = new Train(canvasIn(bay), works), foot = Mech.make('bearing', 'steel');
  let near = false;
  watch(hall, on => { near = on; if (on) turnRest(); });
  function drawHall() {
    if (!near || !whole.ctx) return;
    const r = bay.getBoundingClientRect(), t = still.matches ? 1 : clamp((innerHeight * 1.02 - r.top) / (innerHeight * .46 + r.height * .5), 0, 1), shut = t * t * (3 - 2 * t);
    whole.parts.forEach(p => { p.turn = p.rest + trainRoll(); });
    const current = whole.refresh(Number.isNaN(whole.parts[0].drawn) ? Infinity : 7), V = whole.V, u = V.s * V.c, w = whole.w, h = whole.h;
    const floor = h - V.s * .3, middle = (h * .5 - V.s * .2) / u, room = (h / u - whole.solid - 1.7) / (n - 1), z = whole.stack((1 - shut) * room, middle), base = foot.depth; // open as far as the bay allows
    const at = Mech.onto(V, whole.ctx, w / 2, floor), top = matchMedia('(min-width: 760px)').matches ? h / u + 1 : z[0] + whole.parts[0].depth + .5;
    whole.paint(w / 2, floor, z, base, top, () => Mech.draw(at, foot.items, 0, 0));
    if (!current) turnRest();
  }

  const turnRest = framed(timed(() => { for (const it of entries) if (it.on) drawEntry(it); drawHall(); }));
  function fit() {
    const ink = getComputedStyle(index); rule = ink.getPropertyValue('--line-strong'); lit = ink.getPropertyValue('--link');
    arrange(); entries.forEach(fitEntry);
    const w = bay.clientWidth, h = bay.clientHeight, d = bore(w), style = document.documentElement.style; whole.fit(w, h, { s: Math.min(d / 2 / SHAFT, h / 6.8), edge: EDGE.night });
    // The page's shaft, as two small images from the same drawing: its upper end, and a slice to repeat.
    const V = Mech.lens({ s: d / 2 / SHAFT, edge: edge() }), cut = (tall, draw) => { const c = document.createElement('canvas'); draw(Mech.onto(V, size(c, d + 4, tall), d / 2 + 2, 50)); return `url(${c.toDataURL()})`; };
    style.setProperty('--rod-w', d + 4 + 'px'); style.setProperty('--rod', cut(8, V => Mech.rod(V, SHAFT, -1, 3)));
    style.setProperty('--rod-end', cut(40, V => { Mech.rod(V, SHAFT, -1, 24 / V.s); Mech.rod(V, PIVOT, 24 / V.s, 44 / V.s); }));
    turnHero(); turnRest();
  }
  const page = document.documentElement.classList, bar = document.querySelector('.bar'), dusk = document.querySelector('main .night');
  const scrolled = () => { page.toggle('is-scrolled', scrollY > 12); bar.classList.toggle('night', dusk.getBoundingClientRect().top < bar.offsetHeight / 2); };
  addEventListener('scroll', () => { scrolled(); turnHero(); turnRest(); }, { passive: true });
  let width = 0; // phones change height while scrolling; only a new width needs a new fit
  addEventListener('resize', framed(() => { if (innerWidth !== width || innerWidth >= 1100) { width = innerWidth; fit(); } }));
  for (const q of [still, night]) q.addEventListener('change', fit);

  document.fonts.ready.then(() => { // text must have its final size before the mechanism is fitted round it
    width = innerWidth; opened = scrollY > innerHeight * .6 ? -1e9 : performance.now(); last = opened; page.add('js'); fit(); scrolled(); page.add('is-ready');
  });
})();
