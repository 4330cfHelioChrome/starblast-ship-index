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

async function wikitexts(titles) {
  const out = {};
  for (let i = 0; i < titles.length; i += 25) {
    const r = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: titles.slice(i, i + 25).join('|') });
    for (const p of Object.values(r.query.pages)) if (p.revisions) out[p.title] = p.revisions[0].slots.main['*'];
  }
  return out;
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
    const treeTexts = await wikitexts(set.trees.map(t => t.page));
    const edgesBy = {}, clsBy = {};            // title -> targets / classes
    const named = new Set();
    for (const t of set.trees) {
      const e = upgradeEdges(section(treeTexts[t.page] || '', t.start));
      if (!Object.keys(e).length) throw new Error(`${set.name}: no upgrade table found on "${t.page}"`);
      for (const [from, to] of Object.entries(e)) {
        edgesBy[from] = [...new Set([...(edgesBy[from] || []), ...to])];
        named.add(from); to.forEach(x => named.add(x));
        if (t.cls) for (const x of [from, ...to]) (clsBy[x] = clsBy[x] || new Set()).add(t.cls);
      }
    }
    const titles = [...new Set([...members_, ...named])];
    const texts = await wikitexts(titles);
    const ships = [], skipped = [];
    for (const t of titles) {
      const s = texts[t] && toShip(t, texts[t], set.id);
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
    sets.push({ id: set.id, name: set.name, classes: set.trees.map(t => t.cls).filter(Boolean), ships });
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
