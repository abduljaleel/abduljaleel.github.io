// Puts the ten latest Medium articles on the calendar in index.html.
// Run daily by .github/workflows/articles.yml. To try it: node .github/scripts/articles.mjs
//
// It only rewrites what lies between the "pages" and "titles" comments. A picture already on the page
// stays with its article, so a picture drawn by hand can replace one of these and will be kept.
import { readFile, writeFile } from 'node:fs/promises';

const PAGE = new URL('../../index.html', import.meta.url);
const FEEDS = ['https://abduljaleelkavungal.medium.com/feed', 'https://medium.com/feed/@abduljaleelkavungal'];
const COUNT = 10;
const RED = '#d92d1c';

/* ---- pictures, 120 by 120, chosen by an article's Medium tags; the first match wins ---- */
const PICTURES = [
  [/^(cybersecurity|security|information-security|infosec|hacking|supply-chain-security)$/, `<path d="M36 54V38a24 24 0 0 1 48 0v16"/><rect x="20" y="54" width="80" height="56" rx="8"/><path d="M60 78v12" stroke="${RED}"/><circle cx="60" cy="76" r="5" fill="${RED}" stroke="${RED}"/>`],
  [/^(privacy|data-privacy|data-protection|gdpr|compliance|regulation|governance)$/, `<path d="M60 9l42 15v32q0 38-42 55-42-17-42-55V24z"/><path d="M41 60l14 14 26-30" stroke="${RED}"/>`],
  [/^(robotics|robots|humanoid.*|drones)$/, `<path d="M60 30V12"/><circle cx="60" cy="10" r="4"/><rect x="20" y="30" width="80" height="62" rx="12"/><path d="M42 76h36M44 92v18M76 92v18"/><circle cx="43" cy="56" r="6" fill="${RED}" stroke="${RED}"/><circle cx="77" cy="56" r="6" fill="${RED}" stroke="${RED}"/>`],
  [/^(aws|amazon-web-services|azure|google-cloud.*|cloud.*|kubernetes|serverless)$/, `<path d="M36 82a23 23 0 0 1 0-46 29 29 0 0 1 55 6 20 20 0 0 1-3 40"/><path d="M62 112V64M46 80l16-16 16 16" stroke="${RED}"/>`],
  [/^(devops|sre|site-reliability.*|observability|platform-engineering|automation)$/, `<path d="M104 50a46 46 0 0 0-86-10M18 16v26h26"/><path d="M16 70a46 46 0 0 0 86 10M102 104V78H76" stroke="${RED}"/>`],
  [/^(open-source.*|github|git)$/, `<circle cx="32" cy="22" r="12"/><circle cx="32" cy="98" r="12"/><path d="M32 34v52"/><circle cx="88" cy="40" r="12" stroke="${RED}"/><path d="M88 52q0 22-54 26" stroke="${RED}"/>`],
  [/^(startups?|business|finance|investing|venture-capital|economics|ipo|finops|leadership|management|enterprise.*)$/, `<path d="M14 10v96h96"/><path d="M30 82l22-24 18 14 34-42M82 28h24v24" stroke="${RED}"/>`],
  [/^(data.*|database.*|knowledge-graph.*|rag|retrieval.*|analytics|sql)$/, `<ellipse cx="60" cy="24" rx="42" ry="15"/><path d="M18 24v72c0 8 19 15 42 15s42-7 42-15V24"/><path d="M18 48c0 8 19 15 42 15s42-7 42-15M18 72c0 8 19 15 42 15s42-7 42-15" stroke="${RED}"/>`],
  [/^(programming|coding|software-development|developer-tools|javascript|python|rust|java|php|typescript)$/, `<rect x="8" y="16" width="104" height="88" rx="9"/><path d="M8 38h104"/><path d="M44 56L30 71l14 15M76 56l14 15-14 15M66 52l-12 38" stroke="${RED}"/>`],
  [/^(formal-verification|mathematics|testing|quality.*|benchmark.*)$/, `<path d="M24 10h52l22 22v78H24z"/><path d="M42 66l14 14 26-30" stroke="${RED}"/>`],
  [/^(ai-agents?|agents?|agentic.*|llm.*|large-language-models|generative-ai.*|machine-learning|artificial-intelligence)$/, `<path d="M10 14h100v70H54l-24 24V84H10z"/><path d="M60 30c2 14 6 18 20 20-14 2-18 6-20 20-2-14-6-18-20-20 14-2 18-6 20-20z" fill="${RED}" stroke="${RED}" stroke-width="3"/>`],
];
const PEN = `<path d="M22 98l8-32L78 18l24 24-48 48z"/><path d="M66 30l24 24"/><path d="M56 108h48" stroke="${RED}"/>`;
const pictureFor = tags => { for (const [match, svg] of PICTURES) if (tags.some(t => match.test(t))) return svg; return PEN; };

/* ---- reading the feed ---- */
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
const decode = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, e) => e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : NAMED[e] ?? all);
const plain = html => decode(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const curl = s => s.replace(/(\w)'(?=\w)/g, '$1’');
const shorten = (s, max) => { if (s.length <= max) return s; const cut = s.slice(0, max); const stop = cut.lastIndexOf('. '); return stop > max * .45 ? cut.slice(0, stop + 1) : cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:–—-]$/, '') + '…'; };

export function read(xml) {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [], seen = new Set();
  return items.map(item => {
    const field = name => (item.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? '').replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, '');
    const tags = [...item.matchAll(/<category>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/category>/g)].map(m => m[1].toLowerCase());
    // Members' articles come with a snippet. Free ones come whole, so take the subtitle or the first paragraph.
    const snippet = field('description').match(/<p class="medium-feed-snippet">([\s\S]*?)<\/p>/)?.[1];
    const body = field('content:encoded'), lead = snippet ?? body.match(/<h4>([\s\S]*?)<\/h4>/)?.[1] ?? body.match(/<p>([\s\S]*?)<\/p>/)?.[1] ?? '';
    return { title: curl(shorten(plain(decode(field('title'))), 150)), url: decode(field('link')).trim().split('?')[0], date: new Date(field('pubDate')), tags, summary: curl(shorten(plain(lead), 200)) };
  // Medium lists replies to other people's articles in the same feed. They have no tags.
  }).filter(a => a.title && a.tags.length && !Number.isNaN(+a.date) && /^https:\/\/(abduljaleelkavungal\.medium\.com|medium\.com\/@abduljaleelkavungal)\/[\w%-]+$/.test(a.url) && !seen.has(a.url) && seen.add(a.url))
    .sort((a, b) => b.date - a.date).slice(0, COUNT);
}

/* ---- writing the page ---- */
const say = (date, options) => date.toLocaleDateString('en-GB', { timeZone: 'UTC', ...options }); // the feed's own dates
const isRed = d => d.getUTCDay() === 0 || ['12-25', '01-01'].includes(d.toISOString().slice(5, 10)); // Sundays and holidays, as on any calendar

const leaf = (a, i, picture) => `
          <article class="leaf${i ? '' : ' on'}${isRed(a.date) ? ' red' : ''}" data-date="${say(a.date, { day: 'numeric', month: 'long', year: 'numeric' })}">
            <p class="when"><b>${a.date.getUTCDate()}</b><span>${say(a.date, { weekday: 'long' })}<br>${say(a.date, { month: 'long' })}</span></p>
            <svg viewBox="0 0 120 120" aria-hidden="true">${picture}</svg>
            <p class="name">${escape(a.title)}</p>
            <p>${escape(a.summary)}</p>
            <a href="${a.url}">Read it on Medium</a>
          </article>`;
const months = list => {
  const groups = new Map();
  for (const a of list) { const m = say(a.date, { month: 'long', year: 'numeric' }); groups.set(m, [...groups.get(m) ?? [], a]); }
  return [...groups].map(([m, g]) => `
        <h3>${m}</h3>
        <ol class="dated">${g.map(a => `
          <li><a href="${a.url}"><time datetime="${a.date.toISOString().slice(0, 10)}">${a.date.getUTCDate()}</time><span>${escape(a.title)}</span></a></li>`).join('')}
        </ol>`).join('');
};
const between = (html, name, text) => {
  const parts = html.split(new RegExp(`(<!-- ${name} -->|<!-- /${name} -->)`));
  if (parts.length !== 5) throw new Error(`index.html needs one <!-- ${name} --> and one <!-- /${name} -->`);
  parts[2] = text; return parts.join('');
};
export function render(html, list) {
  const kept = new Map([...html.matchAll(/<article class="leaf[\s\S]*?<svg[^>]*>([\s\S]*?)<\/svg>[\s\S]*?<a href="([^"]+)"/g)].map(m => [m[2], m[1]]));
  html = between(html, 'pages', list.map((a, i) => leaf(a, i, kept.get(a.url) ?? pictureFor(a.tags))).join('') + '\n          ');
  html = html.replace(/(<div class="bar"><span>)\d{4}/, (all, start) => start + list[0].date.getUTCFullYear());
  return between(html, 'titles', months(list) + '\n        ');
}

/* ---- the job ---- */
async function fetchFeed() {
  const problems = [];
  for (const wait of [0, 15, 45]) {
    if (wait) await new Promise(r => setTimeout(r, wait * 1000));
    for (const url of FEEDS) try {
      const r = await fetch(url, { headers: { accept: 'application/rss+xml, application/xml', 'user-agent': 'feed-reader/1.0' }, signal: AbortSignal.timeout(20000) });
      const text = await r.text();
      if (r.ok && text.includes('<item>')) return text;
      problems.push(`${url}: ${r.status}`);
    } catch (e) { problems.push(`${url}: ${e.message}`); }
  }
  throw new Error(`Could not read the Medium feed, so the calendar is unchanged. ${problems.join('; ')}`);
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const from = process.argv.indexOf('--feed'), xml = from > 0 ? await readFile(process.argv[from + 1], 'utf8') : await fetchFeed();
  const list = read(xml);
  if (list.length < 5) throw new Error(`Only ${list.length} usable articles in the feed, so the calendar is unchanged.`);
  const was = await readFile(PAGE, 'utf8'), now = render(was, list);
  if (now !== was) await writeFile(PAGE, now);
  console.log(now === was ? 'The calendar is up to date.' : 'The calendar has changed.', `Latest: ${list[0].date.toISOString().slice(0, 10)}, ${list[0].title}`);
}
