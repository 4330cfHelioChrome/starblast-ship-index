const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../editor');

const SHIP = `return model =
  name: "X"
  specs:
    shield:
      capacity: [75, 100]
  bodies:
    main:
      section_segments: 8
      laser:
        damage: [8, 12]
`;
const apply = (t, ed) => t.slice(0, ed.start) + ed.insert + t.slice(ed.end);

test('highlight keeps the text and colours keys, numbers, strings, keywords and comments', () => {
  const src = 'return model =\n  name: "A<B>"  # note\n  size: 1.5\n  on: true\n';
  const html = E.highlight(src);
  assert.equal(html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), src);
  assert.match(html, /<span class="tk-k">name<\/span>/);
  assert.match(html, /<span class="tk-s">"A&lt;B&gt;"<\/span>/);
  assert.match(html, /<span class="tk-c"># note<\/span>/);
  assert.match(html, /<span class="tk-n">1\.5<\/span>/);
  assert.match(html, /<span class="tk-w">true<\/span>/);
  assert.match(html, /<span class="tk-w">return<\/span>/);
});

test('Tab inserts spaces to the next stop; selected lines are indented and Shift+Tab outdents', () => {
  let ed = E.tabEdit('abc', 3, 3, false); assert.equal(apply('abc', ed), 'abc ');
  ed = E.tabEdit('ab', 2, 2, false); assert.equal(apply('ab', ed), 'ab  ');
  const t = 'a\n  b\nc';
  ed = E.tabEdit(t, 0, 5, false); assert.equal(apply(t, ed), '  a\n    b\nc');
  const u = '  a\n    b\nc';
  ed = E.tabEdit(u, 0, 9, true); assert.equal(apply(u, ed), 'a\n  b\nc');
  ed = E.tabEdit(' a', 2, 2, true); assert.equal(apply(' a', ed), 'a');
});

test('Enter keeps the indentation and goes one level deeper after a colon or equals sign', () => {
  assert.equal(apply('  a: 1', E.enterEdit('  a: 1', 6, 6)), '  a: 1\n  ');
  assert.equal(apply('  specs:', E.enterEdit('  specs:', 8, 8)), '  specs:\n    ');
  assert.equal(apply('return model =', E.enterEdit('return model =', 14, 14)), 'return model =\n  ');
});

test('pathAt follows the indentation', () => {
  const at = s => E.pathAt(SHIP, SHIP.indexOf(s) + s.length - s.trimStart().length);
  assert.deepEqual(at('      capacity'), ['specs', 'shield']);
  assert.deepEqual(at('      section'), ['bodies', 'main']);
  assert.deepEqual(at('        damage'), ['bodies', 'main', 'laser']);
  assert.deepEqual(at('  name'), []);
});

test('suggest offers the keys that fit the place and skips the ones already there', () => {
  let t = SHIP + '      sec';
  let r; assert.equal(E.suggest(t, t.length), null);                                             // already used in this body
  t = SHIP.replace('      section_segments: 8\n', '') + '      se';
  r = E.suggest(t, t.length); assert.deepEqual(r.items.map(i => i.label), ['section_segments']);
  t = 'return model =\n  sp'; r = E.suggest(t, t.length);
  assert.equal(r.items[0].label, 'specs'); assert.equal(r.items[0].insert, 'specs:\n    ');
  assert.equal(r.from, t.length - 2);
  t = 'return model =\n  specs:\n    shield:\n      '; r = E.suggest(t, t.length, true);
  assert.deepEqual(r.items.map(i => i.label), ['capacity', 'reload']);
  assert.equal(r.items[0].insert, 'capacity: ');
  t = 'return model =\n  bodies:\n    main:\n      laser:\n        '; r = E.suggest(t, t.length, true);
  assert.ok(r.items.some(i => i.label === 'damage'));
  assert.equal(E.suggest('return model =\n  name: "sp', 22), null);
  assert.equal(E.suggest('return model =\n  ', 17), null);                              // empty word, not forced
});

test('brackets and quotes close themselves, step over the closing one, and go away together', () => {
  const ap = (t, ed) => t.slice(0, ed.start) + ed.insert + t.slice(ed.end);
  assert.equal(ap('a: ', E.pairEdit('a: ', 3, 3, '[')), 'a: []');
  assert.equal(E.pairEdit('a: ', 3, 3, '[').selStart, 4);
  assert.equal(ap('x', E.pairEdit('x', 0, 1, '(')), '(x)');
  const skip = E.pairEdit('[]', 1, 1, ']'); assert.ok(skip.skip && skip.selStart === 2 && skip.insert === '');
  assert.equal(E.pairEdit("don", 3, 3, "'"), null);                                   // an apostrophe in a word
  assert.equal(ap('name: ', E.pairEdit('name: ', 6, 6, "'")), "name: ''");
  assert.equal(E.pairEdit('ab', 0, 0, '['), null);                                    // in front of a word
  assert.equal(E.pairEdit('x', 1, 1, 'z'), null);
  const bs = E.backspacePair('a[]', 2, 2); assert.equal(ap('a[]', bs), 'a');
  assert.equal(E.backspacePair('a[b]', 2, 2), null);
});

test('blockRange finds the lines of a part in the code', () => {
  const code = 'return model =\n  name: "X"\n  bodies:\n    main:\n      width: [1, 2]\n      laser:\n        rate: 2\n    other:\n      width: [3]\n  wings:\n    main:\n      length: [5]\n';
  assert.deepEqual(E.blockRange(code, 'bodies.main'), { from: 3, to: 6 });
  assert.deepEqual(E.blockRange(code, 'bodies.other'), { from: 7, to: 8 });
  assert.deepEqual(E.blockRange(code, 'wings.main'), { from: 10, to: 11 });
  assert.equal(E.blockRange(code, 'tori.main'), null); assert.equal(E.blockRange(code, 'bodies.none'), null);
});

test('blockRange also reads a lone child written on the key line', () => {
  const code = 'return model =\n  name: "X"\n  wings: main:\n    length: [5]\n    width: [1]\n  tori:\n    a:\n      radius: 3\n';
  assert.deepEqual(E.blockRange(code, 'wings.main'), { from: 2, to: 4 });
  assert.deepEqual(E.blockRange(code, 'tori.a'), { from: 6, to: 7 });
});
