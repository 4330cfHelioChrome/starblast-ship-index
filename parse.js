// Turns Starblast Wiki (Fandom) ship pages into plain numbers.
// Every ship page has a {{Ship-Infobox ...}} block with "base/max" pairs, e.g. shieldc=200/350, or a single
// value for fixed stats (tier 7 ships and mass).

// First number in the text: "7 ([[U-Series]] Team mode)" -> 7, "1,200" -> 1200
const num = s => {
  const m = /-?\d+(?:\.\d+)?/.exec(String(s ?? '').replace(/(\d),(\d{3})/g, '$1$2'));
  return m ? Number(m[0]) : null;
};

// "200/350" -> [200, 350]; "400" -> [400, 400]; anything unreadable -> null
function range(v) {
  if (v == null) return null;
  // pages that list a stat per mod put the first mod on the first line; only that line is read
  const parts = String(v).split('\n')[0].split('/').map(num);
  if (!parts.length || parts.some(p => p == null)) return null;
  return [parts[0], parts[parts.length - 1]];
}

// Remove wiki markup from a text value: [[a|b]] -> b, [[a]] -> a, ''' and '' dropped, templates dropped.
const plain = s => String(s ?? '').replace(/\{\{[^}]*\}\}/g, '').replace(/\[https?:\/\/\S+\s+([^\]]+)\]/g, '$1').replace(/\[https?:\/\/[^\]\s]+\]/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
  .replace(/'{2,}/g, '').replace(/<[^>]*>/g, '').trim();

// The text inside {{Ship-Infobox ... }}. The closing braces are found by counting nested templates, because some pages put
// them at the end of the last field instead of on a line of their own.
function infoboxBody(wikitext) {
  const text = String(wikitext || '');
  const m = /\{\{\s*Ship-Infobox/i.exec(text);
  if (!m) return null;
  let depth = 0;
  for (let i = m.index; i < text.length - 1; i++) {
    const two = text.slice(i, i + 2);
    if (two === '{{') { depth++; i++; }
    else if (two === '}}') { depth--; i++; if (depth === 0) return text.slice(m.index + m[0].length, i - 1); }
  }
  return null;
}

function parseInfobox(wikitext) {
  const body = infoboxBody(wikitext);
  if (body == null) return null;
  const fields = {};
  for (const part of ('\n' + body).split(/\n\s*\|/).slice(1)) {
    const i = part.indexOf('=');
    if (i > 0) fields[part.slice(0, i).trim().toLowerCase()] = part.slice(i + 1).trim();
  }
  return fields;
}

const STATS = [
  ['shield', 'shieldc'], ['shieldRegen', 'shieldr'], ['energy', 'energyc'], ['energyRegen', 'energyr'],
  ['turning', 'turning'], ['acceleration', 'acceleration'], ['speed', 'speed'], ['mass', 'mass'],
];

// A ship needs a tier and every stat; pages that miss one are skipped rather than shown wrong.
function toShip(title, wikitext, setId, opts = {}) {
  const f = parseInfobox(wikitext);
  if (!f) return null;
  let tier = num(f.tier);
  if (tier == null) { if (!opts.tierOptional) return null; tier = 0; }   // mods without tiers: 0 = no tier
  const stats = {};
  for (const [key, field] of STATS) {
    const r = range(f[field]);
    if (!r) return null;
    stats[key] = r;
  }
  const name = plain(f.name) || title.replace(/ \(MCST\)$/, '');
  return {
    name, set: setId, tier, stats,
    designer: plain(f.designer) || null,
    image: plain(f.image).split('|')[0].trim().replace(/^(file|image):/i, '') || null,   // wiki file name; build.js turns it into a thumbnail URL
    link: 'https://starblast.fandom.com/wiki/' + encodeURIComponent(title.replace(/ /g, '_')),
  };
}

// Ships kept in a mod's script as export strings:  var Name_101 = '{"name":"Name","level":1,"specs":{...},...}';
function scriptShips(text) {
  const out = [];
  for (const m of String(text).matchAll(/=\s*'(\{"name":[\s\S]*?\})'\s*[;,\n]/g)) {
    try { const o = JSON.parse(m[1]); if (o && typeof o.name === 'string') out.push(o); } catch (e) { /* not a ship string */ }
  }
  return out;
}

// number -> [n, n]; list -> [first, last] (the base and fully upgraded values)
const pair = v => {
  if (typeof v === 'number' && isFinite(v)) return [v, v];
  if (Array.isArray(v) && v.length && v.every(x => typeof x === 'number' && isFinite(x))) return [v[0], v[v.length - 1]];
  return null;
};

// A ship's stats straight from its export data. Pages on the wiki are not needed: specs hold the same numbers.
function shipFromScript(o, setId, link) {
  const sp = o.specs || {};
  const stats = {
    shield: pair(sp.shield && sp.shield.capacity), shieldRegen: pair(sp.shield && sp.shield.reload),
    energy: pair(sp.generator && sp.generator.capacity), energyRegen: pair(sp.generator && sp.generator.reload),
    turning: pair(sp.ship && sp.ship.rotation), acceleration: pair(sp.ship && sp.ship.acceleration),
    speed: pair(sp.ship && sp.ship.speed), mass: pair(sp.ship && sp.ship.mass),
  };
  if (Object.values(stats).some(v => !v)) return null;
  return { name: o.name.replace(/_/g, ' '), set: setId, tier: Number.isFinite(o.level) ? o.level : 0, stats,
    designer: typeof o.designer === 'string' ? o.designer : null, link, id: o.name };
}

module.exports = { scriptShips, shipFromScript, num, range, plain, parseInfobox, toShip, STATS };
