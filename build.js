// Fetches ship data from the Starblast Wiki (Fandom) through its MediaWiki API and writes the site to dist/.
// The browser never calls the wiki: the page reads dist/ships.json, which this script rebuilds.
// If the wiki cannot be read, or too little parses, the build fails so the last good deploy stays online.
const fs = require('fs');
const path = require('path');
const { toShip, scriptShips, shipFromScript, weaponOf } = require('./parse');
const { upgradeEdges, linkTargets } = require('./tree');

const API = 'https://starblast.fandom.com/api.php';
const UA = 'starblast-ship-index (static site built on GitHub Actions; github.com/4330cfHelioChrome/starblast-ship-index)';
// Each set: the wiki category listing its ships, and the pages whose tables hold the upgrade paths.
// The category misses a few ships (e.g. Delta-Fighter), so every ship named in the tables is loaded too.
const SETS = [
  { id: 'vanilla', name: 'Vanilla', category: 'Vanilla ships', min: 25,
    trees: [{ page: 'Ships', start: '== Vanilla Starblast ships ==' }] },
  { id: 'mcst', archive: 'Multi-Class Ship Tree', name: 'MCST', category: 'MCST (Multi-Class Ship Tree) ships', min: 150,
    trees: ['Fighter', 'Heavy', 'Speedster', 'Support'].map(c => ({ page: `MCST ${c} Class`, cls: c })) },
  { id: 'nautic', archive: 'Nautic Series', name: 'Nautic Series', category: 'Nautic Series ships', min: 25, trees: [{ page: 'Nautic Series' }] },
  { id: 'useries', archive: 'U-Series', name: 'U-Series', category: 'U-Series ships', min: 20, trees: [{ page: 'U-Series' }] },
  { id: 'alien', archive: 'Alien Intrusion', name: 'Alien Intrusion', category: 'Alien Intrusion ships', min: 30, trees: [{ page: "Goldman's Aerospace Alien Intrusion" }] },
  { id: 'kest', name: 'KEST', category: "KEST (Kleinem's Enhanced Ship Tree) ships", min: 30, trees: [{ page: 'KEST' }] },
  // Mods without an upgrade tree: ships are picked per match, so they only get the table.
  { id: 'br', note: 'Stats only: the Mods Archive link to the Battle Royale script no longer works.', name: 'Battle Royale', category: 'Battle Royale ships', min: 3, flat: true },
  { id: 'ctf', archive: 'Capture The Flag', name: 'Capture the Flag', category: 'Capture the Flag (CTF) ships', min: 10, flat: true },
  { id: 'dtm', archive: 'Destroy the Mothership', name: 'Destroy the Mothership', category: 'DTM (Destroy the Mothership) ships', min: 8, flat: true },
  { id: 'sdc', archive: 'Starblast Dueling Championship', name: 'SDC', category: 'SDC', min: 8, flat: true },
  { id: 'src', name: 'SRC', category: 'Starblast Racing Championship ships', min: 4, flat: true },
  { id: 'racing', archive: 'Starblast Racing', name: 'Racing (old)', category: 'Racing ships', min: 3, flat: true },
  { id: 'escalation', archive: 'Escalation', name: 'Escalation (old)', category: 'Escalation', min: 15, flat: true },
];

// Mods whose ships come from the script itself (no wiki pages): the Mods Archive entry name for each.
const ARCHIVE_URL = 'https://bhpsngum.github.io/starblast/mods/modsinfo.json';
const SCRIPT_SETS = [
  { id: 'op', name: 'Starblast O.P', archive: 'Starblast O.P', min: 50 },
  { id: 'newage', name: 'New-Age', archive: 'New-Age', min: 50 },
  { id: 'strawberry', name: 'Strawberry', archive: 'Strawberry', min: 20 },
  { id: 'barracuda', name: 'Barracuda Series', archive: 'Barracuda Series', min: 20 },
  { id: 'piranha', name: 'Piranha Mod', archive: 'Piranha Mod', min: 3 },
  { id: 'rumble', name: 'Rumble', archive: 'Rumble', min: 2 },
  { id: 'megarumble', name: 'Mega Rumble', archive: 'Mega Rumble', min: 2 },
  // Pastebin mods: the build can read them, a visitor's browser cannot (Pastebin does not allow it), so stats only
  ...[['hseries', 'H-Series', 'PzYfZBMi', 20], ['xseries', 'X-Series', 'HHK4dyYN', 20], ['cursed', 'Cursed Series', 'MN6YQqHe', 20],
    ['city', 'City Mod', 'AGPTfXy7', 10], ['pirate', 'Pirate Mod', '7rNLrjAN', 2]].map(([id, name, paste, min]) => ({ id, name, paste, min,
      note: 'Stats only: this mod\'s script is on Pastebin, which does not let other sites read it, so there is no code or 3D view.',
      noteLink: `https://pastebin.com/${paste}` })),
  // mods kept in a repository: the archive only links the repository, so the script files are named here
  { id: 'aow', name: 'Alpha Orionis War', archive: 'Alpha Orionis War', min: 60,
    files: ['AOW BETA (I).js', 'AOW MU (II).js', 'AOW PI (III).js', 'AOW EPSILON(IV).js', 'AOW ACAMAR (VIII).js'].map(f => `GoldmanAerospace/AOW/master/${f}`) },
  { id: 'prototypes', name: 'Starblast Prototypes', archive: 'Starblast Prototypes', min: 25,
    files: ["avalanche.js", "brrrt.js", "burstcharger.js", "cupoladef.js", "dblast.js", "fivestars.js", "flea.js", "fusionburner.js", "harbinger.js", "hotswap.js",
      "hyperspeedsters.js", "inferno.js", "linker.js", "lobster.js", "longlegs.js", "niteracer.js", "onmypos.js", "shadow-phoenix.js", "sidewinder.js", "splitter.js",
      "stealth1.js", "stinger.js", "swordnshield.js", "turtle.js", "umonitor.js", "unstablecore.js", "virtualblade.js", "wyvern-malefor.js"].map(f => `Bhpsngum/Uranus-Starblast-Prototypes/master/ships/${f}`) },
  { id: 'arena', name: 'Arena Mod', archive: 'Arena Mod Remake/Recontinuation', min: 40, files: ['Bhpsngum/Arena-mod-remake/main/releases/Arena_Mod_v4.0.0_Main.js'] },
  { id: 'starfleet', name: 'Starfleet', archive: 'Starfleet', min: 10, files: ['InterdictorSD/starfleetships-public/master/Alliance-Mod-alpha'] },
  { id: 'anarchy', name: 'Anarchy', archive: 'Anarchy Mod', min: 20, files: ['MALEFOR27/Anarchy/master/starblast-mod_Anarchy_v1.5.txt'] },
];
// GitHub file link -> raw file URL (same rule as the page)
const rawUrl = u => { const m = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/(?:blob|tree)\/(.+)$/.exec(u || ''); return m ? `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}` : null; };

async function getText(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      if (attempt >= 3) throw new Error(`${url}: ${e.message}`);
      await new Promise(r => setTimeout(r, 1500 * attempt));
    }
  }
}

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

// Thumbnails: the file name from each infobox -> a Fandom CDN thumbnail URL (stored without the host to keep the
// JSON small). Images are decoration, so any failure here only means a ship has no picture.
const IMG_HOST = 'https://static.wikia.nocookie.net/';
async function thumbnails(files) {
  const out = {};
  const list = [...new Set(files)];
  for (let i = 0; i < list.length; i += 25) {
    try {
      const r = await api({ action: 'query', prop: 'imageinfo', iiprop: 'url', iiurlwidth: '192', titles: list.slice(i, i + 25).map(f => 'File:' + f).join('|') });
      const back = {};
      for (const x of [...(r.query.normalized || [])]) back[x.to] = x.from.replace(/^File:/, '');
      for (const p of Object.values(r.query.pages)) {
        const u = p.imageinfo && p.imageinfo[0] && p.imageinfo[0].thumburl;
        if (u && u.startsWith(IMG_HOST)) out[back[p.title] || p.title.replace(/^File:/, '')] = u.slice(IMG_HOST.length);
      }
    } catch (e) { console.warn('thumbnails skipped for a batch:', e.message); }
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
    sets.push({ id: set.id, name: set.name, archive: set.archive || null, note: set.note || null, noteLink: set.noteLink || null, classes: trees.map(t => t.cls).filter(Boolean), ships });
  }
  // mods read straight from their scripts in the Mods Archive
  const archive = JSON.parse(await getText(ARCHIVE_URL));
  for (const set of SCRIPT_SETS) {
    const mod = archive.find(m => m.name === set.archive);
    // one script (found through the archive) or several named files of a repository
    let sources;
    if (set.paste) sources = [{ raw: `https://pastebin.com/raw/${set.paste}`, link: `https://pastebin.com/${set.paste}` }];
    else if (set.files) sources = set.files.map(f => { const [owner, repo, branch, ...path] = f.split('/'), p = path.join('/');
      return { raw: `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${p.split('/').map(encodeURIComponent).join('/')}`, link: `https://github.com/${owner}/${repo}/blob/${branch}/${p.split('/').map(encodeURIComponent).join('/')}` }; });
    else { const raw = mod && rawUrl(mod.link && mod.link.url);
      if (!raw) throw new Error(`${set.name}: "${set.archive}" has no script file in the Mods Archive any more`);
      sources = [{ raw, link: mod.link.url }]; }
    const seen = new Set(), ships = [];
    let skipped = 0;
    for (const src of sources) for (const o of scriptShips(await getText(src.raw))) {
      const s = shipFromScript(o, set.id, src.link);
      if (!s || s.stats.shield[1] < 1) { skipped++; continue; }   // utility ships (spectator, cameras) have no real shield
      if (seen.has(s.id)) continue;           // a script can list a ship twice, and seasons share ships
      seen.add(s.id); s.to = []; if (set.files) s.src = src.raw; ships.push(s);
    }
    console.log(`${set.name}: ${ships.length} ships from ${sources.length} script(s), ${skipped} without full stats`);
    if (ships.length < set.min) throw new Error(`${set.name}: only ${ships.length} ships found (expected at least ${set.min}); keeping the previous deploy`);
    ships.sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
    sets.push({ id: set.id, name: set.name, archive: set.paste ? null : set.archive, note: set.note || null, noteLink: set.noteLink || null, classes: [], ships });
  }

  const thumbs = await thumbnails(sets.flatMap(s => s.ships.map(x => x.image)).filter(Boolean));
  let withImg = 0;
  for (const set of sets) for (const s of set.ships) {
    if (s.image && thumbs[s.image]) { s.img = thumbs[s.image]; withImg++; }
    delete s.image;
  }
  console.log(`Thumbnails: ${withImg} of ${sets.reduce((a, s) => a + s.ships.length, 0)} ships`);
  await markCode(sets);
  await markLive(sets);
  fs.rmSync('dist', { recursive: true, force: true });
  fs.mkdirSync('dist', { recursive: true });
  fs.writeFileSync('dist/ships.json', JSON.stringify({ updated: new Date().toISOString(), imageHost: IMG_HOST, sets }));
  const version = Date.now().toString(36);
  fs.writeFileSync('dist/index.html', fs.readFileSync('index.html', 'utf8').replace('style.css', `style.css?v=${version}`).replace('src="model.js"', `src="model.js?v=${version}"`).replace('src="parse.js"', `src="parse.js?v=${version}"`).replace('src="textures.js"', `src="textures.js?v=${version}"`).replace('src="editor.js"', `src="editor.js?v=${version}"`));
  fs.copyFileSync('style.css', 'dist/style.css');
  fs.copyFileSync('model.js', 'dist/model.js');
  fs.copyFileSync('parse.js', 'dist/parse.js');
  fs.copyFileSync('textures.js', 'dist/textures.js');
  fs.copyFileSync('editor.js', 'dist/editor.js');
  copyDir('vendor', 'dist/vendor');
  if (fs.existsSync('images')) copyDir('images', 'dist/images');
  console.log('Wrote dist/ (' + sets.map(s => `${s.name} ${s.ships.length}`).join(', ') + ')');
}

// Which ships have code to show: a ship gets `code: true` when its name is in the mod's script (the file the Mods Archive links to) or,
// for vanilla ships, in the ship editor page; `false` when the script is there but the ship is not in it. If a script cannot be read the
// flag stays unset and the page falls back to "the set has a script". Ships found in a script (script-based sets) always have code.
const squash = n => String(n).toLowerCase().replace(/[^a-z0-9]/g, '');
// Ship code now comes first from pmgl's Starblast modding repository (github.com/pmgl/starblast-modding, mods/); a set's own file first, then vanilla.js
// (which also holds Toscain and H-Mercury). Sets or ships it does not cover keep their old source (the ship editor / the Mods Archive script).
const PMGL_BASE = 'https://raw.githubusercontent.com/pmgl/starblast-modding/master/mods/';
const PMGL_FILE = { vanilla: 'vanilla.js', mcst: 'mcst.js', nautic: 'nauticseries.js', useries: 'useries.js', alien: 'alienintrusion.js', kest: 'kest.js',
  ctf: 'capture_the_flag.js', dtm: 'destroy_the_mothership.js', sdc: 'dueling_championship.js', src: 'racing_championship.js', racing: 'racing.js',
  escalation: 'escalation.js', rumble: 'rumble.js', megarumble: 'mega_rumble.js', strawberry: 'strawberry.js', prototypes: 'prototypes.js' };
async function markCode(sets) {
  try {
    const scriptSets = new Set(SCRIPT_SETS.map(x => x.id));
    for (const st of sets) if (scriptSets.has(st.id) && st.archive) for (const sh of st.ships) sh.code = true;
    const editor = await getText('https://starblast.data.neuronality.com/shipeditor/index.html');
    const vanilla = new Set([...editor.matchAll(/\.add\(\{name:"([^"]+)"/g)].map(m => squash(m[1])));
    const van = sets.find(x => x.id === 'vanilla');
    if (van && vanilla.size) for (const sh of van.ships) sh.code = vanilla.has(squash(sh.name)) || vanilla.has(squash(sh.id));
    const archive = JSON.parse(await getText(ARCHIVE_URL)), cache = new Map();
    const names = async raw => {
      if (!cache.has(raw)) { try { cache.set(raw, new Map(scriptShips(await getText(raw)).map(o => [squash(o.name), weaponOf(o)]))); } catch (e) { cache.set(raw, null); } }
      return cache.get(raw);
    };
    for (const st of sets) {
      if (!st.archive || scriptSets.has(st.id) || st.id === 'vanilla') continue;
      const mod = archive.find(m => m.name === st.archive), raw = mod && rawUrl(mod.link && mod.link.url);
      if (!mod) continue;
      const have = raw && await names(raw);
      if (raw && !have) continue;                              // script not readable now: leave the flag unset
      for (const sh of st.ships) {
        sh.code = !!(have && (have.has(squash(sh.name)) || have.has(squash(sh.id))));
        const w = have && (have.get(squash(sh.name)) || have.get(squash(sh.id))); if (w && !sh.weapon) sh.weapon = w;
      }
    }
    // pmgl's repository: a ship found there has code, whatever the old source said
    const pcache = new Map();
    const pnames = async f => {
      if (!pcache.has(f)) { try { pcache.set(f, new Map(scriptShips(await getText(PMGL_BASE + f)).map(o => [squash(o.name), weaponOf(o)]))); } catch (e) { pcache.set(f, null); } }
      return pcache.get(f);
    };
    for (const st of sets) {
      const own = PMGL_FILE[st.id]; if (!own) continue;
      const lists = [await pnames(own), own === 'vanilla.js' ? null : await pnames('vanilla.js')].filter(Boolean);
      if (!lists.length) continue;
      for (const sh of st.ships) {
        const inP = lists.some(l => l.has(squash(sh.name)) || l.has(squash(sh.id)));
        if (inP) { sh.code = true; const l = lists.find(x => x.has(squash(sh.name)) || x.has(squash(sh.id))), w = l.get(squash(sh.name)) || l.get(squash(sh.id)); if (w) sh.weapon = w; }
        else if (sh.code === undefined) sh.code = false;
      }
    }
    const n = sets.reduce((a, st) => a + st.ships.filter(x => x.code === false).length, 0);
    console.log(`Code check: ${n} ship(s) without code`);
  } catch (e) { console.warn('code check skipped (' + e.message + ')'); }
}

// Which sets are in the game's own mod rotation right now: starblast.io/modsinfo.json lists every official mod with an `active` flag.
// Community mods are not in it (live: false); if the list cannot be read, `live` stays unset and the page keeps its plain order.
const GAME_MOD = { useries: 'useries', br: 'battleroyale', alien: 'alienintrusion', nautic: 'nauticseries', src: 'src2', rumble: 'rumble',
  ctf: 'ctf', dtm: 'dtm', mcst: 'mcst', sdc: 'sdc', racing: 'racing', escalation: 'escalation' };
async function markLive(sets) {
  try {
    const info = JSON.parse(await getText('https://starblast.io/modsinfo.json'));
    const active = new Set([info].flat(2).filter(m => m && m.active).map(m => m.mod_id));
    if (!active.size) throw new Error('empty list');
    for (const st of sets) st.live = st.id === 'vanilla' || (GAME_MOD[st.id] ? active.has(GAME_MOD[st.id]) : false);
    console.log('In service: ' + sets.filter(x => x.live).map(x => x.name).join(', '));
  } catch (e) { console.warn('modsinfo.json unavailable (' + e.message + '): sets keep their order'); }
}

if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
module.exports = { members, wikitexts };
