// Upgrade paths ("Upgrades To") from the wiki's ship tables.
// The Ships page has one table per tier for the vanilla tree, and each MCST class page has the same kind of table.
// A cell that is shared by several rows uses rowspan, and which column is shared differs from table to table
// (e.g. one "Upgrades From" for two ships, or one "Upgrades To"). So the tables are rebuilt into a full grid first
// and the columns are picked by their header names.

// [[Target|Label]] -> "Target" (underscores become spaces), skipping files and categories
function linkTargets(text) {
  const out = [];
  for (const m of String(text).matchAll(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g)) {
    const t = m[1].trim().replace(/_/g, ' ');
    if (!/^(file|image):|^category:/i.test(t)) out.push(t);
  }
  return out;
}

// Parses one cell line body: optional attributes ("rowspan=2 |") then the value.
function cellOf(body) {
  const a = /^\s*((?:[a-z-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s|"']+)\s*)+)\|(?!\|)/i.exec(body);
  const attrs = a ? a[1] : '';
  const span = /rowspan\s*=\s*"?(\d+)"?/i.exec(attrs);
  return { text: (a ? body.slice(a[0].length) : body).trim(), rowspan: span ? Math.max(1, +span[1]) : 1 };
}

// Wikitext -> [{ headers: [...], rows: [[cell text, ...], ...] }] with rowspans filled in.
function tables(wikitext) {
  const out = [];
  let t = null, row = null, cur = null, header = false;
  const endCell = () => { if (cur && row) row.push(cur); cur = null; };
  const endRow = () => { endCell(); if (t && row && row.length) t.raw.push(row); row = null; };
  for (const line of String(wikitext).split('\n')) {
    if (/^\{\|/.test(line)) { t = { headers: [], raw: [] }; row = null; continue; }
    if (!t) continue;
    if (/^\|\}/.test(line)) { endRow(); out.push(t); t = null; continue; }
    if (/^\|-/.test(line)) { endRow(); row = []; header = false; continue; }
    if (/^!/.test(line)) { endCell(); t.headers.push(cellOf(line.slice(1)).text.replace(/'{2,}/g, '').toLowerCase()); header = true; continue; }
    if (/^\|/.test(line)) { endCell(); if (!row) row = []; cur = cellOf(line.slice(1)); continue; }
    if (cur) cur.text += '\n' + line;
  }
  return out.map(tb => {
    const pending = [];                     // column -> { text, left } for cells carried down by rowspan
    const rows = tb.raw.map(cells => {
      const full = [];
      let i = 0;
      for (let c = 0; i < cells.length || pending.some((p, k) => p && k >= c); c++) {
        if (pending[c] && pending[c].left > 0) { full[c] = pending[c].text; if (--pending[c].left === 0) pending[c] = null; continue; }
        if (i >= cells.length) break;
        const cell = cells[i++];
        full[c] = cell.text;
        if (cell.rowspan > 1) pending[c] = { text: cell.text, left: cell.rowspan - 1 };
      }
      return full;
    });
    return { headers: tb.headers, rows };
  });
}

// -> { "Ship title": ["Target title", ...] } for every table that has "Ship Name" (or "Name") and "Upgrades To" columns
function upgradeEdges(wikitext) {
  const edges = {};
  for (const tb of tables(wikitext)) {
    const nameCol = tb.headers.findIndex(h => /^(ship )?name$/.test(h)), toCol = tb.headers.findIndex(h => /upgrades to/.test(h));
    if (nameCol < 0 || toCol < 0) continue;
    for (const r of tb.rows) {
      const from = linkTargets(r[nameCol] || '')[0];
      if (!from) continue;
      edges[from] = [...new Set([...(edges[from] || []), ...linkTargets(r[toCol] || '')])];
    }
  }
  return edges;
}

module.exports = { linkTargets, tables, upgradeEdges };
