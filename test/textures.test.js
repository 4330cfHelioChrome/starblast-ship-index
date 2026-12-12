const test = require('node:test');
const assert = require('node:assert/strict');
const { tile, canon, COLS, ROWS, TINTED } = require('../textures');

test('texture numbers follow the editor: 15 shows as 13, 15.1 as 15, 31 is the same as 63', () => {
  assert.equal(canon(15), 13);
  assert.equal(canon(15.1), 15);
  assert.equal(canon(31), 63);
  assert.equal(canon(63), 63);
  assert.equal(canon(undefined), 0);
  assert.equal(canon(-3), 0);
  assert.equal(canon(200), 0);
});

test('every texture has its own place on the 8 x 8 sheet', () => {
  const seen = new Set();
  for (let n = 0; n < COLS * ROWS; n++) {
    const t = tile(n);
    assert.ok(t.col >= 0 && t.col < COLS && t.row >= 0 && t.row < ROWS);
    if (n !== 15 && n !== 31) seen.add(t.col + ',' + t.row);
  }
  assert.equal(seen.size, COLS * ROWS - 2);
});

test('the ship-color textures are flagged for tinting, the others are not', () => {
  for (const n of [10, 11, 16, 17, 18, 42, 43, 48, 49, 50, 63, 31]) assert.equal(tile(n).tint, 1, 'texture ' + n);
  for (const n of [0, 5, 6, 7, 8, 9, 12, 13, 14, 15, 39, 62]) assert.equal(tile(n).tint, 0, 'texture ' + n);
  assert.ok(TINTED.has(63));
});

test('chart groups list one row boundary more than textures and stay inside the image', () => {
  const T = require('../textures');
  const seen = new Set();
  for (const g of T.CHART) {
    assert.equal(g.ys.length, g.ns.length + 1);
    assert.ok(g.ys.every((y, i) => i === 0 || y > g.ys[i - 1]));
    assert.ok(g.x + g.w <= 1920 && g.ys[g.ys.length - 1] <= 1344);
    for (const n of g.ns) { assert.ok(n >= 0 && n < 64); assert.ok(!seen.has(n)); seen.add(n); }
  }
  assert.match(T.CHART_URL, /^https:\/\/static\.wikia\.nocookie\.net\//);
});

test('a decimal part slides the window over the sheet', () => {
  const { tile } = require('../textures');
  assert.equal(tile(3).frac, 0); assert.equal(tile(3.9).t, 3); assert.ok(Math.abs(tile(3.9).frac - .9) < 1e-9); assert.ok(Math.abs(tile(10.24).frac - .24) < 1e-9);
  assert.equal(tile(15.1).t, 15); assert.equal(tile(15).t, 13);                    // exactly 15 is shown as 13; 15.1 is the real 15
  assert.equal(tile(3.9).tint, tile(4).tint); assert.equal(tile(10.1).tint, tile(10).tint);
});
