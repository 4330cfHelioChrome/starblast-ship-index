// Turns Starblast Wiki (Fandom) ship pages into plain numbers.
// Every ship page has a {{Ship-Infobox ...}} block with "base/max" pairs, e.g. shieldc=200/350, or a single
// value for fixed stats (tier 7 ships and mass).

(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ShipParse = factory();
})(typeof self !== 'undefined' ? self : this, function () {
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

// Ships kept in a mod's script. Three forms are read:
//   '{"name":"Fly",...}'                a quoted JSON string (`var Fly_101 = '...'`, `Fly_101: '...'`, or inside a list)
//   '{"name":"Fly",...,' + '"b":...}'   the same string split over several quoted pieces joined with +
//   {"name":"Fly",...}                  a plain object written as JSON (some mods keep ships as data, not strings)
// Anything that does not parse as a ship object is skipped.
function readString(text, start) {          // the quoted JS string that opens at text[start], plus any '+ "..."' pieces -> { s, end }
  let out = '', i = start;
  for (;;) {
    const q = text[i];
    if (q !== "'" && q !== '"') return null;
    let j = i + 1, piece = '';
    for (; j < text.length && text[j] !== q; j++) {
      if (text[j] === '\\') {
        const c = text[++j];
        if (c === 'n') piece += '\n'; else if (c === 't') piece += '\t'; else if (c === 'r') piece += '\r';
        else if (c === 'u') { piece += String.fromCharCode(parseInt(text.slice(j + 1, j + 5), 16)); j += 4; }
        else piece += c;
      } else piece += text[j];
    }
    if (j >= text.length) return null;
    out += piece; j++;
    const m = /^\s*\+\s*(?=['"])/.exec(text.slice(j, j + 40));
    if (!m) return { s: out, end: j };
    i = j + m[0].length;
  }
}
function matchBraces(text, start) {        // the {...} that opens at text[start] (strings respected)
  let d = 0, q = null;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === '{') d++; else if (c === '}' && --d === 0) return text.slice(start, i + 1);
  }
  return null;
}
function scriptShips(text) {
  text = String(text);
  const out = [], inside = [];                 // `inside`: stretches already read, whose nested {"name": (the typespec) must not count
  const take = s => { try { const o = JSON.parse(s); if (o && typeof o.name === 'string' && o.specs) out.push(o); } catch (e) { /* not a ship */ } };
  // quoted forms: a quote followed by {"name":
  for (const m of text.matchAll(/(['"])\{(?:\\?")name\\?":/g)) {
    if (inside.some(r => m.index >= r[0] && m.index < r[1])) continue;
    const r = readString(text, m.index);
    if (r) { inside.push([m.index, r.end]); take(r.s); }
  }
  // plain objects: {"name": not directly after a quote
  for (const m of text.matchAll(/\{"name":"/g)) {
    const prev = text[m.index - 1];
    if (prev === "'" || prev === '"' || prev === '`') continue;
    if (inside.some(r => m.index >= r[0] && m.index < r[1])) continue;
    const lit = matchBraces(text, m.index);
    if (lit) { inside.push([m.index, m.index + lit.length]); take(lit); }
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
// Damage and damage per second of a ship's cannons, from the compiled `lasers` list of its script: each cannon fires `number` shots of
// `damage` (a [base, max] pair or a single number) `rate` times a second. Returns { guns, damage: [base, max] (one volley of every cannon),
// dps: [base, max] } or null when the ship has no cannons.
function weaponOf(o) {
  const raw = (o && o.lasers) || (o && o.typespec && o.typespec.lasers);        // the game's compiled list (mirrored cannons are listed twice)
  const ls = Array.isArray(raw) ? raw.filter(l => l && typeof l === 'object') : [];
  if (!ls.length) return null;
  const ends = v => { const a = Array.isArray(v) ? v.filter(Number.isFinite) : Number.isFinite(v) ? [v] : []; return a.length ? [a[0], a[a.length - 1]] : [0, 0]; };
  let volley = [0, 0], dps = [0, 0];
  for (const l of ls) {
    const n = Number.isFinite(l.number) && l.number > 0 ? l.number : 1, r = Number.isFinite(l.rate) && l.rate > 0 ? l.rate : 1, d = ends(l.damage);
    volley = volley.map((x, i) => x + d[i] * n); dps = dps.map((x, i) => x + d[i] * n * r);
  }
  const rd = x => Math.round(x * 10) / 10;
  return { guns: ls.length, damage: volley.map(rd), dps: dps.map(rd) };
}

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
    designer: typeof o.designer === 'string' ? o.designer : typeof o.author === 'string' ? o.author : null, link, id: o.name, weapon: weaponOf(o) };
}


// js2coffee writes every array item on its own line (ten zeros take twelve lines). Put plain arrays (numbers, booleans, short strings) back
// on one line, or on a few lines of up to `width` characters when they are long. The result is still valid CoffeeScript.
function compactCoffee(code, width = 100) {
  const item = "(?:-?\\d+(?:\\.\\d+)?(?:e[+-]?\\d+)?|true|false|null|'[^'\\n]*')";
  const re = new RegExp('\\[\\n((?:[ \\t]+' + item + '\\n)+)([ \\t]*)\\]', 'g');
  return String(code).replace(re, (m, body, close, offset, all) => {
    const items = body.split('\n').map(x => x.trim()).filter(Boolean);
    const lineStart = all.lastIndexOf('\n', offset) + 1;
    const head = all.slice(lineStart, offset), base = head.length;
    const one = '[' + items.join(', ') + ']';
    if (base + one.length <= width) return one;
    const pad = ' '.repeat(head.match(/^ */)[0].length + 2), rows = [];
    let row = '';
    for (const it of items) {
      const next = row ? row + ', ' + it : it;
      if (pad.length + next.length > width && row) { rows.push(row + ','); row = it; } else row = next;
    }
    rows.push(row);
    return '[' + rows.join('\n' + pad) + ']';
  });
}

// Some script ships (the Prototypes mod) have no `laser` in their bodies: their cannons exist only in the compiled `typespec.lasers`, in game units
// (editor units * 0.02 * size). This gives them as a `lasers` list in editor units, which the 3D model understands; null when the ship has cannons
// in its bodies already (or none at all).
function viewLasers(o) {
  if (!o || o.lasers || Object.values(o.bodies || {}).some(b => b && b.laser)) return null;
  const ls = o.typespec && o.typespec.lasers; if (!Array.isArray(ls) || !ls.length) return null;
  const k = 0.02 * (Number(o.size) || 1), r = x => Math.round(x / k * 100) / 100;
  return ls.filter(l => l && typeof l === 'object').map(l => Object.assign({}, l, { x: r(l.x || 0), y: r(l.y || 0), z: r(l.z || 0) }));
}
// bodies that only draw the team ring under a ship (teamMarker, teamMarkerOuter): the preview leaves them out
const isMarker = key => /^teamMarker/i.test(String(key));

return { viewLasers, isMarker, weaponOf, scriptShips, shipFromScript, compactCoffee, num, range, plain, parseInfobox, toShip, STATS };
});
