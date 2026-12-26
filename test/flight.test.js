const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const html = read('index.html'), C = require('../flight.js'), D = require('../duel.js'), M = require('../model.js');

test('the page has everything the flight of the Studio asks for', () => {
  const own = new Set([...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1])), stand = new Set(/for \(const id of \[('realBtn'[^\]]*)\]/.exec(html)[1].match(/\w+/g));
  const later = /^(testName|testInfo|testRows|testWon|sizeA|sizeB)$/;          // only touched while the duel test or Real size is open
  for (const [, id] of read('flight.js').matchAll(/\$\('(\w+)'\)/g)) assert.ok(own.has(id) || stand.has(id) || later.test(id), id);
  for (const id of stand) assert.ok(!own.has(id), id + ' is there twice');
});
test('the page loads the scripts of the flight in the right order, and the build copies them', () => {
  const at = ['model', 'textures', 'flight', 'aliens', 'pods', 'duel', 'arms', 'gems', 'stage'].map(f => html.indexOf(`<script src="${f}.js">`)); assert.ok(at.every((x, k) => x > 0 && (!k || x > at[k - 1])));
  for (const f of ['flight', 'aliens', 'pods', 'duel', 'arms', 'gems', 'stage']) assert.ok(read('build.js').includes(`'${f}.js'`), f);
});
test('the stage is complete: it loads on its own and offers what the page uses', () => {
  const window = {}; vm.runInNewContext(read('stage.js'), { window, Math, Map, WeakMap, Float32Array }); for (const k of ['init', 'look', 'draw', 'dropMesh']) assert.equal(typeof window.FlightStage[k], 'function', k);
});
test('a ship is flown at the size of the game', () => {
  const body = { section_segments: 8, offset: { x: 0, y: 0, z: 0 }, position: { x: [0, 0], y: [-50, 50], z: [0, 0] }, width: [10, 10], height: [10, 10], texture: [1] };
  const m = M.build({ size: 1.5, bodies: { main: body } }); assert.equal(m.unit, 3); assert.ok(Math.abs(C.extent(m).length - 3) < .05);
  assert.equal(M.build({ bodies: { main: body } }).unit, 2); assert.ok(D.LEVELS.normal);
});
