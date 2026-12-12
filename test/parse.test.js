const test = require('node:test');
const assert = require('node:assert/strict');
const { range, plain, parseInfobox, toShip, scriptShips, shipFromScript, weaponOf } = require('../parse');

const page = `{{SameName|X}}
{{Ship-Infobox
|name=Advanced-Fighter
|image=Advanced-Fighter.png
|shieldc=200/350
|shieldr=4/6
|energyc=120/200
|energyr=50/60
|turning=30/50
|acceleration=70/100
|speed=70/80
|tier=6
|mass=400
|designer=[[User:Someone|Someone]]
}}
The '''Advanced-Fighter''' is a ship.`;

test('range reads pairs and single values', () => {
  assert.deepEqual(range('200/350'), [200, 350]);
  assert.deepEqual(range('400'), [400, 400]);
  assert.equal(range(''), null);
  assert.equal(range('abc'), null);
  assert.equal(range(undefined), null);
});

test('num takes the first number', () => {
  assert.equal(require('../parse').num('7 ([[U-Series]] Team mode)'), 7);
  assert.equal(require('../parse').num('1,200'), 1200);
  assert.equal(require('../parse').num('x'), null);
});

test('range reads only the first line of a multi-mod value', () => {
  assert.deepEqual(range('40/55 ([[Intrusion|Alien Intrusion]] mod)\nN/A ([[Battle Royale]])'), [40, 55]);
});

test('plain strips wiki markup', () => {
  assert.equal(plain("[[User:Someone|Someone]] and [[Other]] ''x''"), 'Someone and Other x');
});

test('plain keeps the label of an external link', () => {
  assert.equal(plain('[https://example.com/x Senko]'), 'Senko');
});

test('parseInfobox finds the fields', () => {
  const f = parseInfobox(page);
  assert.equal(f.shieldc, '200/350');
  assert.equal(f.tier, '6');
  assert.equal(parseInfobox('no infobox here'), null);
});

test('parseInfobox handles closing braces at the end of the last field', () => {
  const f = parseInfobox('{{Ship-Infobox\n|name=A\n|tier=5\n|designer=Malefor}}\nThe A is a long text.\n{{Other|x}}\n}}');
  assert.equal(f.designer, 'Malefor');
  assert.equal(f.tier, '5');
});

test('parseInfobox copes with nested templates inside a field', () => {
  const f = parseInfobox('{{Ship-Infobox\n|name=A\n|designer={{User|Bob}}\n|tier=5\n}}');
  assert.equal(f.tier, '5');
  assert.match(f.designer, /Bob/);
});

test('toShip builds a ship', () => {
  const s = toShip('Advanced-Fighter', page, 'vanilla');
  assert.equal(s.name, 'Advanced-Fighter');
  assert.equal(s.tier, 6);
  assert.deepEqual(s.stats.shield, [200, 350]);
  assert.deepEqual(s.stats.mass, [400, 400]);
  assert.equal(s.designer, 'Someone');
  assert.equal(s.link, 'https://starblast.fandom.com/wiki/Advanced-Fighter');
});

test('toShip drops options after the image file name', () => {
  const s = toShip('X', page.replace('|image=Advanced-Fighter.png', '|image=Fly.png|border'), 'vanilla');
  assert.equal(s.image, 'Fly.png');
});

test('toShip skips pages with a missing stat', () => {
  assert.equal(toShip('X', page.replace('|speed=70/80\n', ''), 'vanilla'), null);
  assert.equal(toShip('X', page.replace('|tier=6\n', ''), 'vanilla'), null);
});

test('MCST suffix is removed from the title when the infobox has no name', () => {
  const s = toShip('A-Speedster (MCST)', page.replace('|name=Advanced-Fighter\n', ''), 'mcst');
  assert.equal(s.name, 'A-Speedster');
});

const script = `var map = 'x';
var Fly_101 = '{"name":"Fly","level":1,"specs":{"shield":{"capacity":[75,100],"reload":[2,3]},"generator":{"capacity":[40,60],"reload":[10,15]},"ship":{"mass":60,"speed":[125,145],"rotation":[110,130],"acceleration":[100,120]}},"typespec":{"name":"Fly"}}';
a.Other = '{"name":"Other","level":2,"designer":"Me","specs":{"shield":{"capacity":[1,2],"reload":[1,2]}}}';
var text = 'not a ship';`;

test('scriptShips finds the ship strings whatever the variable is called', () => {
  const l = scriptShips(script);
  assert.deepEqual(l.map(s => s.name), ['Fly', 'Other']);
});

test('shipFromScript reads the stats from the specs, and skips ships that lack some', () => {
  const [fly, other] = scriptShips(script);
  const s = shipFromScript(fly, 'mod', 'https://example.com');
  assert.equal(s.tier, 1);
  assert.deepEqual(s.stats.shield, [75, 100]);
  assert.deepEqual(s.stats.mass, [60, 60]);
  assert.equal(s.link, 'https://example.com');
  assert.equal(shipFromScript(other, 'mod', ''), null);
});

test('scriptShips also reads strings split with +, list items, "key: string" and plain JSON objects', () => {
  const one = '{"name":"%s","level":1,"specs":{"shield":{"capacity":[1,2],"reload":[1,2]}},"typespec":{"name":"%s","specs":{"shield":{}}}}';
  const f = n => one.replace(/%s/g, n);
  const split = f('Split').replace('"level":1,', '"level":1,\'+\n\'');
  const text = `var A = '${f('Alpha')}';\nconst list = [\n  '${f('Beta')}',\n  '${f('Gamma')}'\n];\nconst o = { Delta_1: '${f('Delta')}' };\nvar S = '${split}';\nvar raw = ${f('Epsilon')};`;
  const names = scriptShips(text).map(s => s.name);
  assert.deepEqual(names, ['Alpha', 'Beta', 'Gamma', 'Delta', 'Split', 'Epsilon']);
});


test('compactCoffee puts plain arrays back on one line and wraps long ones', () => {
  const { compactCoffee } = require('../parse');
  const src = "return model =\n  position:\n    x: [\n      0\n      0\n      -1.5\n    ]\n    name: 'a'\n";
  assert.equal(compactCoffee(src), "return model =\n  position:\n    x: [0, 0, -1.5]\n    name: 'a'\n");
  const long = '  y: [\n' + Array.from({ length: 60 }, (_, i) => '    ' + (i * 10) + '\n').join('') + '  ]\n';
  const out = compactCoffee(long, 80);
  assert.ok(out.split('\n').every(l => l.length <= 80));
  assert.ok(out.includes('[0, 10, 20') && out.trim().endsWith(']'));
  const objs = 'a: [\n  {\n    x: 1\n  }\n]\n';
  assert.equal(compactCoffee(objs), objs);                   // arrays of objects are left alone
});

test('weaponOf adds up the cannons: damage per volley and damage per second', () => {
  assert.equal(weaponOf({ name: 'X' }), null);
  assert.deepEqual(weaponOf({ lasers: [{ damage: [6, 8], rate: 3, number: 1 }, { damage: [6, 8], rate: 3, number: 1 }] }), { guns: 2, damage: [12, 16], dps: [36, 48] });
  assert.deepEqual(weaponOf({ lasers: [{ damage: 10, rate: 2, number: 3 }] }), { guns: 1, damage: [30, 30], dps: [60, 60] });
  assert.deepEqual(weaponOf({ lasers: [{ damage: [1.25, 1.25], rate: 1.5 }] }).dps, [1.9, 1.9]);
});

test('weaponOf also reads the lasers of a typespec', () => {
  assert.deepEqual(weaponOf({ typespec: { lasers: [{ damage: [5, 6], rate: 4 }] } }), { guns: 1, damage: [5, 6], dps: [20, 24] });
});

test('viewLasers turns compiled cannons into editor units, and isMarker finds the team ring bodies', () => {
  const { viewLasers, isMarker } = require('../parse');
  const o = { size: 1.2, bodies: { a: {} }, typespec: { lasers: [{ x: 1.2, y: -2.4, z: 0, angle: 0, damage: [1, 2], rate: 2, number: 1 }] } };
  const l = viewLasers(o); assert.deepEqual([l[0].x, l[0].y, l[0].z, l[0].rate], [50, -100, 0, 2]);
  assert.equal(viewLasers({ ...o, bodies: { a: { laser: {} } } }), null); assert.equal(viewLasers({ ...o, lasers: [] }), null); assert.equal(viewLasers({ size: 1, bodies: {} }), null);
  assert.ok(isMarker('teamMarker') && isMarker('teamMarkerOuter') && !isMarker('marker'));
});
