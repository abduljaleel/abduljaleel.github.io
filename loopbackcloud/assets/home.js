// The opening scene. Prices use the emulator's own list price for one t3.micro ($0.0104 an hour).
{
const $ = (id) => document.getElementById(id);
const st = { chaos: false, azure: false, gcp: false, day: 0, last: "" };
const shape = "M-104 44a45 45 0 0 1-6-89 66 66 0 0 1 116-34 54 54 0 0 1 84 32 46 46 0 0 1 14 91z";
const cloud = (n, sub, x, y, s, tint, extra = "", cls = "") => `<g transform="translate(${x} ${y}) scale(${s})"><g class="cl ${cls}"><clipPath id="c-${n}"><path d="${shape}"/></clipPath><path d="${shape}" fill="${cls ? "#2b3550" : "#fff"}"/><path d="M-170 14c60 18 90-14 150 4s90-8 160-6v60h-310z" fill="${tint}" clip-path="url(#c-${n})"/><text class="cn" y="-12" text-anchor="middle">${n}</text><text class="cs" y="${34}" text-anchor="middle">${sub}</text>${extra}</g></g>`;
const draw = () => {
  const z = $("scene"), W = z.clientWidth, H = z.clientHeight, m = W < 860, cx = W / 2, gy = H - 14;
  const wide = Math.min(420, W * .33);
  const p = m ? { AWS: [W * .36, 84, .82], Azure: [W * .7, 236, .74], GCP: [W * .32, 366, .74] } : { AWS: [cx - wide, 158, 1.2], Azure: [cx + 30, 104, 1.05], GCP: [cx + wide + 10, 190, 1.1] };
  const lw = m ? 190 : 300, lh = m ? 112 : 142, ly = gy - lh - 12, py = ly + lh * .5;
  const f = st.day / 30, sx = W * (m ? .84 : .64) + W * (m ? .08 : .31) * f, sy = m ? 60 + 330 * f : 60 + (gy - 90) * f ** 1.4;
  // One cloud plugs into the top of the laptop, the others into its sides.
  const topCloud = m ? "AWS" : "Azure", right = m ? "Azure" : "GCP";
  const cord = (n) => {
    const [x, y, s] = p[n], y0 = y + 40 * s, k = n === topCloud ? 0 : n === right ? 1 : -1;
    const ex = cx + k * lw / 2;
    if (!k) { const x0 = m ? W * .53 : x; return `<path class="cord" d="M${x0} ${y0}C${x0} ${(y0 + ly) / 2} ${cx} ${(y0 + ly) / 2} ${cx} ${ly}"/><rect x="${cx - 9}" y="${ly - 15}" width="18" height="18" rx="4" fill="#ffd23f"/>`; }
    const x0 = m ? cx + k * W * .4 : x, r = Math.min(46, Math.abs(ex - x0) - 14);
    return `<path class="cord" d="M${x0} ${y0}V${py - r}Q${x0} ${py} ${x0 - k * r} ${py}H${ex}"/><rect x="${k > 0 ? ex - 3 : ex - 15}" y="${py - 9}" width="18" height="18" rx="4" fill="#ffd23f"/>`;
  };
  const link = (n) => {
    const [ax, ay, as] = p.AWS, [bx, by, bs] = p[n];
    let d, gx, g2;
    if (m) {
      const x = n === "GCP" ? W * .17 : W * .8, y1 = ay + 20, y2 = by - 20;
      d = `M${x} ${y1}V${y2}`; gx = x; g2 = n === "GCP" ? (ay + by) / 2 : ay + 62;
      if (n === "Azure") d = `M${ax + 80} ${ay + 14}Q${x} ${ay + 14} ${x} ${y2}`;
    } else {
      const x1 = ax + 120 * as, x2 = bx - 120 * bs, y1 = ay + (n === "GCP" ? 34 : -6), y2 = by + 26, qx = (x1 + x2) / 2, qy = n === "GCP" ? Math.max(y1, y2) + 22 : (y1 + y2) / 2 - 16;
      d = `M${x1} ${y1}Q${qx} ${qy} ${x2} ${y2}`;
      const t = n === "GCP" ? .28 : .5; gx = (1 - t) ** 2 * x1 + 2 * t * (1 - t) * qx + t * t * x2; g2 = (1 - t) ** 2 * y1 + 2 * t * (1 - t) * qy + t * t * y2;
    }
    const on = n === "GCP" ? st.gcp : st.azure;
    return [`<path class="link ${on ? "on" : ""}" d="${d}"/>`, `<g transform="translate(${gx} ${g2})"><rect x="-29" y="-17" width="58" height="34" rx="17" fill="${on ? "#ffd23f" : "#ff7a59"}"/><text class="gate" text-anchor="middle" y="6">${on ? "200" : "403"}</text></g>`];
  };
  const la = link("Azure"), lg = link("GCP");
  const bolt = `<path class="bolt" d="M44 54l-22 44h20l-10 36 40-52h-22l14-28z" fill="#ffd23f"/>`;
  z.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Three clouds tethered to a laptop. AWS is ${st.chaos ? "stormy: DynamoDB is failing" : "calm"}. The link to Azure is ${st.azure ? "open" : "closed"}. The link to GCP is ${st.gcp ? "open" : "closed"}.">
    <circle cx="${sx}" cy="${sy}" r="${m ? 34 : 58}" fill="#ffd23f"/>
    ${la[0]}${lg[0]}${cord("AWS")}${cord("Azure")}${cord("GCP")}
    ${cloud("AWS", st.chaos ? "DynamoDB is failing" : "localhost:4566", ...p.AWS, st.chaos ? "#46527a" : "#ffc27a", st.chaos ? bolt : "", st.chaos ? "storm" : "")}
    ${cloud("Azure", "localhost:4577", ...p.Azure, "#a9d3ff")}${cloud("GCP", "localhost:4588", ...p.GCP, "#b8efc4")}${la[1]}${lg[1]}
    <rect x="0" y="${gy}" width="${W}" height="60" fill="#0b2352"/>
    <rect x="${cx - lw / 2}" y="${ly}" width="${lw}" height="${lh}" rx="14" fill="#0b2352"/><rect x="${cx - lw / 2 + 10}" y="${ly + 10}" width="${lw - 20}" height="${lh - 20}" rx="7" fill="#fff"/>
    <path d="M${cx - lw / 2 - 34} ${gy}l22-14h${lw + 24}l22 14z" fill="#c9d6ec"/>
    <text x="${cx}" y="${ly + lh / 2 - (m ? 8 : 6)}" text-anchor="middle" style="font:800 ${m ? 26 : 38}px Gabarito,sans-serif;fill:#0b2352">127.0.0.1</text>
    <text x="${cx}" y="${ly + lh / 2 + (m ? 18 : 26)}" text-anchor="middle" class="cs">${st.day ? `Day ${st.day}: $${(0.0104 * 24 * st.day).toFixed(2)} saved` : "Spent so far: $0.00"}</text></svg>`;
  $("hero").className = "hero" + (st.day > 24 ? " eve" : st.day > 15 ? " dusk" : "");
};
const api = "localhost:4566/_loopback";
const say = {
  "": ["Try the controls. Each one is a real feature, shown with the real command.", `$ <b>docker compose -f docker-compose.multicloud.yml up</b>\nAWS on :4566, Azure on :4577, GCP on :4588`],
  chaos1: ["Half of all DynamoDB calls now fail with the error AWS sends when you’re going too fast. Does your app cope?", `$ <b>curl ${api}/chaos -H 'Content-Type: application/json' \\\n  -d '{"service":"dynamodb","errorCode":"ThrottlingException","probability":0.5}'</b>`],
  chaos0: ["The storm has passed. One command clears every fault you’ve set.", `$ <b>curl -X DELETE ${api}/chaos</b>`],
  link1: (c) => [`AWS can now call ${c}. Until you open a link, calls between clouds are refused with a 403, just as they would be without the network set up.`, `$ <b>curl -X POST ${api}/interconnects \\\n  -H 'Content-Type: application/json' -d '{"targetCloud":"${c.toLowerCase()}"}'</b>`],
  link0: (c) => [`The link to ${c} is gone, and calls get a 403 again. A good way to see how your app handles a lost connection.`, `$ <b>curl -X DELETE ${api}/interconnects/&lt;id&gt;</b>`],
  day: (d) => [`${d} day${d > 1 ? "s" : ""} later. Tokens have expired, old rows are gone and scheduled jobs have fired. One small server would have cost $${(0.0104 * 24 * d).toFixed(2)}. You paid nothing.`, `$ <b>curl -X POST ${api}/clock/advance \\\n  -H 'Content-Type: application/json' -d '{"days":${d}}'</b>`],
};
const tell = ([t, c]) => { $("say-t").textContent = t; $("say-c").innerHTML = c; };
const flip = (id, key) => { st[key] = !st[key]; $(id).setAttribute("aria-pressed", st[key]); draw(); };
$("k-chaos").onclick = () => { flip("k-chaos", "chaos"); $("k-chaos").textContent = st.chaos ? "Mend DynamoDB" : "Break DynamoDB"; tell(st.chaos ? say.chaos1 : say.chaos0); };
$("k-azure").onclick = () => { flip("k-azure", "azure"); $("k-azure").textContent = st.azure ? "Cut the Azure link" : "Link AWS to Azure"; tell(say[st.azure ? "link1" : "link0"]("Azure")); };
$("k-gcp").onclick = () => { flip("k-gcp", "gcp"); $("k-gcp").textContent = st.gcp ? "Cut the GCP link" : "Link AWS to GCP"; tell(say[st.gcp ? "link1" : "link0"]("GCP")); };
$("k-day").oninput = () => { st.day = +$("k-day").value; $("day-v").textContent = st.day ? `${st.day} day${st.day > 1 ? "s" : ""}` : "Today"; draw(); tell(st.day ? say.day(st.day) : say[""]); };
tell(say[""]);
const ro = new ResizeObserver(draw); ro.observe($("scene"));
for (const t of document.querySelectorAll("[data-tabs]")) {
  const panes = document.querySelectorAll(t.dataset.tabs === "svc" ? ".svc" : ".shot"), bs = [...t.children];
  t.onclick = (e) => { const i = bs.indexOf(e.target.closest("button")); if (i < 0) return; bs.forEach((b, j) => { b.setAttribute("aria-pressed", i === j); panes[j].hidden = i !== j; }); };
}
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText($("cmd").textContent); $("copy").textContent = "Copied"; }
  catch { $("copy").textContent = "Select the text to copy it"; }
  setTimeout(() => { $("copy").textContent = "Copy"; }, 1800);
};
}
