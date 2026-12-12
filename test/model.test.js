const test = require('node:test');
const assert = require('node:assert/strict');
const { build, texAt } = require('../model');

// a small made-up ship: one round body down the middle, one wing pair
const ship = {
  name: 'Test', scale: 1,
  bodies: { main: { section_segments: 8, offset: { x: 0, y: 0, z: 0 }, position: { x: [0, 0, 0], y: [-50, 0, 50], z: [0, 0, 0] },
    width: [0, 20, 0], height: [0, 10, 0], texture: [4, 63] } },
  wings: { w: { offset: { x: 10, y: 0, z: 0 }, length: [40, 20], width: [40, 20, 10], angle: [0, 10], position: [0, 10, 20], doubleside: true,
    bump: { position: 0, size: 10 }, texture: [63] } },
  lasers: [{ x: 0, y: -50, z: 0 }],
};

test('a centered body is built once, and its size follows the data', () => {
  const m = build({ bodies: ship.bodies });
  assert.equal(m.vertices.length, 3 * 8);
  assert.equal(m.faces.length, 2 * 8 * 2);
  assert.ok(Math.abs(m.bounds.lo[0] - -0.5) < 1e-9 && Math.abs(m.bounds.hi[0] - 0.5) < 1e-9, 'length -0.5..0.5');
  assert.ok(Math.abs(m.bounds.hi[1] - 0.2) < 1e-9, 'half width 0.2');
});

test('a body with an x offset is mirrored', () => {
  const b = JSON.parse(JSON.stringify(ship.bodies));
  b.main.offset.x = 30;
  const m = build({ bodies: b });
  assert.equal(m.vertices.length, 2 * 3 * 8);
  const ys = m.vertices.map(v => v[1]);
  assert.ok(Math.min(...ys) < -0.3 && Math.max(...ys) > 0.3);
});

test('wings are built on both sides and are symmetric', () => {
  const m = build({ wings: ship.wings });
  const ys = m.vertices.map(v => v[1]);
  assert.ok(Math.abs(Math.min(...ys) + Math.max(...ys)) < 1e-9, 'symmetric about the middle');
  assert.ok(m.faces.every(f => f.part === 'wing'));
  assert.ok(m.faces.length > 0);
});

test('faces only point at existing vertices', () => {
  const m = build(ship);
  for (const f of m.faces) for (const i of f.i) assert.ok(Number.isInteger(i) && i >= 0 && i < m.vertices.length);
});

test('lasers become points and scale applies', () => {
  const m = build(Object.assign({}, ship, { scale: 2 }));
  assert.deepEqual(m.lasers[0].map(x => Math.round(x * 1000) / 1000), [-1, 0, 0]);
});

test('texture lookup follows the editor: number everywhere, list by section with the last entry repeating', () => {
  assert.equal(texAt(7, 3), 7);
  assert.equal(texAt([1, 2], 0), 1);
  assert.equal(texAt([1, 2], 5), 2);
  assert.equal(texAt(undefined, 0), 0);
});

test('broken data gives an empty model instead of an error', () => {
  const m = build({ bodies: { x: { section_segments: 8, position: { x: [], y: [], z: [] }, width: [], height: [] } }, wings: { y: {} } });
  assert.equal(m.vertices.length, 0);
  assert.equal(m.bounds, null);
});

test('a ring is swept round the length axis and closes on itself', () => {
  const m = build({ tori: { r: { segments: 12, section_segments: 6, radius: 100, offset: { x: 0, y: 0, z: 0 }, position: { x: [0], y: [0], z: [0] },
    width: [10], height: [10], texture: [4] } } });
  assert.equal(m.vertices.length, 13 * 6);
  assert.equal(m.faces.length, 12 * 6 * 2);
  assert.ok(m.faces.every(f => f.part === 'ring'));
  // radius 1.0 plus the cross-section (0.1) in the plane across the ship: |sideways|, |up| stay within 1.1
  assert.ok(m.bounds.hi[1] <= 1.1 + 1e-9 && m.bounds.lo[1] >= -1.1 - 1e-9);
  assert.ok(m.bounds.hi[2] > 0.9 && m.bounds.lo[2] < -0.9, 'the ring goes right round');
  assert.ok(m.bounds.hi[0] <= 0.1 + 1e-9, 'its thickness runs along the length axis');
});

test('a propeller body gets six flame quads behind its rear, two sets when mirrored', () => {
  const b = JSON.parse(JSON.stringify(ship.bodies)); b.main.propeller = true; b.main.width = [0, 20, 10]; b.main.height = [0, 10, 6];
  const m = build({ bodies: b });
  assert.equal(m.flames.length, 6);
  const maxL = Math.max(...m.flames.flat().map(p => p[0]));
  assert.ok(maxL > 0.5, 'the flame reaches behind the rear section (y = 50 -> 0.5)');
  b.main.offset.x = 30;
  assert.equal(build({ bodies: b }).flames.length, 12);
  assert.equal(build({ bodies: ship.bodies }).flames.length, 0, 'no propeller, no flame');
});

test('faces carry texture coordinates, and long thin bodies repeat the texture', () => {
  const m = build(ship);
  assert.ok(m.faces.every(f => f.uv && f.uv.length === 3 && f.uv.every(p => p.length === 2 && p.every(Number.isFinite))));
  assert.ok(m.faces.every(f => f.uv.every(p => p[1] >= 0 && p[1] <= 1)), 'down the texture stays inside it');
  const thin = build({ bodies: { x: { section_segments: 8, position: { x: [0, 0], y: [0, 5] }, width: [20, 20], height: [20, 20] } } });
  const us = thin.faces.flatMap(f => f.uv.map(p => p[0]));
  assert.ok(Math.max(...us) > 1 || Math.min(...us) < 0 || us.some(v => v > 0.5), 'u is set');
});

test('body lasers become mirrored guns that fire forward', () => {
  const m = build({ bodies: { g: { offset: { x: 30, y: -20, z: 0 }, position: { x: [0, 0], y: [-10, 10], z: [0, 0] },
    width: [0, 5], height: [0, 5], laser: { damage: [5, 8], rate: 4, speed: [120, 180], number: 1, error: 0, angle: 0 } } } });
  assert.equal(m.guns.length, 2);
  assert.deepEqual(m.guns[0].d, [-1, 0, 0]);
  assert.equal(m.guns[0].rate, 4);
  assert.deepEqual(m.guns[0].p.map(x => Math.round(x * 100) / 100), [-.3, .3, 0]);
  assert.equal(Math.round(m.guns[1].p[1] * 100) / 100, -.3);
});

test('a body angle turns its gun: angle 180 fires backward, from the rear side of the body', () => {
  const m = build({ bodies: { g: { offset: { x: 110, y: 0, z: 0 }, position: { x: [0, 0], y: [-25, 25], z: [0, 0] }, width: [0, 5], height: [0, 5],
    angle: 180, laser: { rate: 3, speed: [200, 200], damage: [20, 20] } } } });
  assert.equal(m.guns.length, 2);
  for (const g of m.guns) { assert.ok(g.d[0] > .99); assert.ok(Math.abs(g.d[1]) < 1e-9); assert.ok(g.p[0] > 0); }   // model +x is the rear
});

test('side guns turn as in the game: angle -60 on the right side fires out to the right, from the rod tip swung outwards', () => {
  const m = build({ bodies: { g: { offset: { x: 80, y: -28, z: 10 }, position: { x: [0, 0], y: [-60, -20], z: [0, 0] }, width: [0, 5], height: [0, 5],
    angle: -60, laser: { rate: 2, speed: [190, 240], damage: [70, 100] } } } });
  const r = m.guns.find(g => g.p[1] > 0);                          // the right-hand gun
  assert.ok(Math.abs(r.p[1] - 1.32) < .01 && Math.abs(r.p[0] - -.58) < .01, JSON.stringify(r.p));   // game: x 5.062, y -2.268 (a 0.0387 scale)
  assert.ok(r.d[1] > .8 && r.d[0] < -.4);                          // out to the right and a little forward
  const h = build({ bodies: { g: { offset: { x: 0, y: 0, z: 0 }, position: { x: [0, 0], y: [-118, -5], z: [0, 0] }, width: [0, 5], height: [0, 5],
    angle: 10, laser: { rate: 2, speed: [190, 190], damage: [80, 80] } } } });
  assert.ok(h.guns[0].p[1] < 0 && h.guns[0].d[1] < 0);            // game: x -1.25 with angle 10: left of the ship, firing outwards
});

test('several shots per gun: laser.angle is the fan, centered on the body direction', () => {
  const m = build({ bodies: { g: { offset: { x: 0, y: 0, z: 0 }, position: { x: [0, 0], y: [-3, 5], z: [0, 0] }, width: [0, 5], height: [0, 5],
    laser: { rate: 1, speed: [170, 190], damage: [20, 25], number: 3, angle: 240 } } } });
  assert.equal(m.guns.length, 1);
  assert.equal(m.guns[0].spread, 240); assert.equal(m.guns[0].number, 3);
  assert.deepEqual(m.guns[0].d, [-1, 0, 0]);                    // the fan is centered on straight ahead
});
