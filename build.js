// Fetches ship data from the Starblast Wiki (Fandom) through its MediaWiki API and writes the site to dist/.
// The browser never calls the wiki: the page reads dist/ships.json, which this script rebuilds.
// If the wiki cannot be read, or too little parses, the build fails so the last good deploy stays online.
const fs = require('fs');
const path = require('path');
const { toShip } = require('./parse');
const { upgradeEdges, linkTargets } = require('./tree');

const API = 'https://starblast.fandom.com/api.php';
const UA = 'starblast-ship-index (static site built on GitHub Actions; github.com/4330cfHelioChrome/starblast-ship-index)';
// Each set: the wiki category listing its ships, and the pages whose tables hold the upgrade paths.
// The category misses a few ships (e.g. Delta-Fighter), so every ship named in the tables is loaded too.
const SETS = [
  { id: 'vanilla', name: 'Vanilla', category: 'Vanilla ships', min: 25,
    trees: [{ page: 'Ships', start: '== Vanilla Starblast ships ==' }] },
  { id: 'mcst', name: 'MCST', category: 'MCST (Multi-Class Ship Tree) ships', min: 150,
    trees: ['Fighter', 'Heavy', 'Speedster', 'Support'].map(c => ({ page: `MCST ${c} Class`, cls: c })) },
  { id: 'nautic', name: 'Nautic Series', category: 'Nautic Series ships', min: 25, trees: [{ page: 'Nautic Series' }] },
  { id: 'useries', name: 'U-Series', category: 'U-Series ships', min: 20, trees: [{ page: 'U-Series' }] },
  { id: 'alien', name: 'Alien Intrusion', category: 'Alien Intrusion ships', min: 30, trees: [{ page: "Goldman's Aerospace Alien Intrusion" }] },
  { id: 'kest', name: 'KEST', category: "KEST (Kleinem's Enhanced Ship Tree) ships", min: 30, trees: [{ page: 'KEST' }] },
  // Mods without an upgrade tree: ships are picked per match, so they only get the table.
  { id: 'br', name: 'Battle Royale', category: 'Battle Royale ships', min: 3, flat: true },
  { id: 'ctf', name: 'Capture the Flag', category: 'Capture the Flag (CTF) ships', min: 10, flat: true },
  { id: 'dtm', name: 'Destroy the Mothership', category: 'DTM (Destroy the Mothership) ships', min: 8, flat: true },
  { id: 'sdc', name: 'SDC', category: 'SDC', min: 8, flat: true },
  { id: 'src', name: 'SRC', category: 'Starblast Racing Championship ships', min: 4, flat: true },
  { id: 'racing', name: 'Racing (old)', category: 'Racing ships', min: 3, flat: true },
  { id: 'escalation', name: 'Escalation (old)', category: 'Escalation', min: 15, flat: true },
];

async function api(params) {
  const url = API + '?' + new URLSearchParams({ format: 'json', ...params });
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      if (attempt >= 3) throw new Error(`wiki API failed: ${e.message}`);
      await new Promise(r => setTimeout(r, 1500 * attempt));
    }
  }
}

async function members(category) {
  const out = [];
  let cont = null;
  do {
    const r = await api({ action: 'query', list: 'categorymembers', cmtitle: 'Category:' + category, cmlimit: '500', cmtype: 'page', ...(cont ? { cmcontinue: cont } : {}) });
    out.push(...r.query.categorymembers.map(m => m.title));
    cont = r.continue && r.continue.cmcontinue;
  } while (cont);
  return out;
}

// Page texts by final title. Titles that are redirects (e.g. Berserk -> Berserker) are followed, and `redirects`
// maps the old title to the real one so upgrade links to either name end up on the same ship.
async function wikitexts(titles) {
  const out = {}, redirects = {};
  for (let i = 0; i < titles.length; i += 25) {
    const r = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: titles.slice(i, i + 25).join('|') });
    for (const x of [...(r.query.normalized || []), ...(r.query.redirects || [])]) redirects[x.from] = x.to;
    for (const p of Object.values(r.query.pages)) if (p.revisions) out[p.title] = p.revisions[0].slots.main['*'];
  }
  // a chain such as A -> B -> C resolves to C
  const final = t => { let n = 0; while (redirects[t] && n++ < 5) t = redirects[t]; return t; };
  for (const k of Object.keys(redirects)) redirects[k] = final(k);
  return { texts: out, redirects };
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    e.isDirectory() ? copyDir(a, b) : fs.copyFileSync(a, b);
  }
}

// The part of a page from `start` to the next top-level heading.
function section(text, start) {
  if (!start) return text;
  const i = text.indexOf(start);
  if (i < 0) return '';
  const rest = text.slice(i + start.length);
  const j = rest.search(/\n==[^=]/);
  return j < 0 ? rest : rest.slice(0, j);
}

async function main() {
  const sets = [];
  for (const set of SETS) {
    const members_ = await members(set.category);
    const trees = set.trees || [];
    const { texts: treeTexts } = await wikitexts(trees.map(t => t.page));
    const edgesBy = {}, clsBy = {};            // title -> targets / classes
    const rawEdges = [];
    for (const t of trees) {
      const e = upgradeEdges(section(treeTexts[t.page] || '', t.start));
      if (!Object.keys(e).length) throw new Error(`${set.name}: no upgrade table found on "${t.page}"`);
      rawEdges.push([t, e]);
    }
    const named = new Set(members_);
    for (const [, e] of rawEdges) for (const [from, to] of Object.entries(e)) { named.add(from); to.forEach(x => named.add(x)); }
    const { texts, redirects } = await wikitexts([...named]);
    const real = t => redirects[t] || t;
    for (const [t, e] of rawEdges) for (const [from, to] of Object.entries(e)) {
      const f = real(from), targets = to.map(real);
      edgesBy[f] = [...new Set([...(edgesBy[f] || []), ...targets])];
      if (t.cls) for (const x of [f, ...targets]) (clsBy[x] = clsBy[x] || new Set()).add(t.cls);
    }
    const titles = [...new Set([...named].map(real))];
    const ships = [], skipped = [];
    for (const t of titles) {
      const s = texts[t] && toShip(t, texts[t], set.id, { tierOptional: !!set.flat });
      if (!s) { skipped.push(t); continue; }
      s.id = t;
      ships.push(s);
    }
    const known = new Set(ships.map(s => s.id));
    for (const s of ships) {
      s.to = (edgesBy[s.id] || []).filter(x => known.has(x) && x !== s.id);
      if (clsBy[s.id]) s.cls = [...clsBy[s.id]];
    }
    console.log(`${set.name}: ${ships.length} ships, ${ships.reduce((a, s) => a + s.to.length, 0)} upgrade paths, ${skipped.length} skipped${skipped.length ? ' (' + skipped.slice(0, 8).join(', ') + ')' : ''}`);
    if (ships.length < set.min) throw new Error(`${set.name}: only ${ships.length} ships parsed (expected at least ${set.min}); keeping the previous deploy`);
    ships.sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
    sets.push({ id: set.id, name: set.name, classes: trees.map(t => t.cls).filter(Boolean), ships });
  }
  fs.rmSync('dist', { recursive: true, force: true });
  fs.mkdirSync('dist', { recursive: true });
  fs.writeFileSync('dist/ships.json', JSON.stringify({ updated: new Date().toISOString(), sets }));
  const version = Date.now().toString(36);
  fs.writeFileSync('dist/index.html', fs.readFileSync('index.html', 'utf8').replace('style.css', `style.css?v=${version}`));
  fs.copyFileSync('style.css', 'dist/style.css');
  copyDir('vendor', 'dist/vendor');
  if (fs.existsSync('images')) copyDir('images', 'dist/images');
  console.log('Wrote dist/ (' + sets.map(s => `${s.name} ${s.ships.length}`).join(', ') + ')');
}

if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
module.exports = { members, wikitexts };
