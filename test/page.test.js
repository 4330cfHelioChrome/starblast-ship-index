const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');

test('the 3D preview offers the ship materials and the laser styles', () => {
  for (const id of ['matSel', 'laserSel']) assert.ok(html.includes(`id="${id}"`), id);
  for (const m of ['zinc', 'alloy', 'carbon', 'titanium', 'gold']) assert.ok(html.includes(`<option value="${m}"`) && new RegExp(`${m}: \\{`).test(html), m);
  for (const l of ['single', 'double', 'digital', 'lightning']) assert.ok(html.includes(`<option value="${l}"`), l);
});
test('the shots follow the Studio: texture laser, growing trailing pieces, one clump for a narrow fan', () => {
  assert.ok(html.includes('function makeLaserTex()') && html.includes('uShotTile'));
  assert.ok(html.includes('(1 + 4.2 * life)'), 'the pieces keep growing until they are gone');
  assert.ok(html.includes('const clump = g.number < 8 && g.spread > 0'), 'a few shots in a narrow fan leave as one clump');
});
