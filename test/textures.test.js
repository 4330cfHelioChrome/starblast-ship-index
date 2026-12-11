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

test('the ship-colour textures are flagged for tinting, the others are not', () => {
  for (const n of [10, 11, 16, 17, 18, 42, 43, 48, 49, 50, 63, 31]) assert.equal(tile(n).tint, 1, 'texture ' + n);
  for (const n of [0, 5, 6, 7, 8, 9, 12, 13, 14, 15, 39, 62]) assert.equal(tile(n).tint, 0, 'texture ' + n);
  assert.ok(TINTED.has(63));
});
