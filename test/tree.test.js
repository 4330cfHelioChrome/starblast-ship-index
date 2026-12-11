const test = require('node:test');
const assert = require('node:assert/strict');
const { linkTargets, upgradeEdges } = require('../tree');

const page = `== Vanilla Starblast ships ==
{| class="wikitable" width="100%"
!Ship Name
!Upgrades From
!Upgrades To
!Picture
|-
|[[Fly]]
|N/A
|[[Delta-Fighter]], [[Trident]]
|[[File:Fly.png|border|center|241x241px]]
|}
{| class="wikitable"
!Ship Name
!Designer
!Upgrades From
!Upgrades To
!Picture
|-
|[[Delta-Fighter]]
|Neuronality
| rowspan="2" |[[Fly]]
|[[Scythe]], [[Pulse-Fighter]]
|[[File:Delta.png|center]]
|-
|[[Trident (MCST)|Trident]]
|Someone
|[[Harpy (MCST)|Harpy]],
[[Xenon]]
|[[File:T.png]]
|-
|[[Odyssey]]
|Designer
|[[Scorpion]]
|N/A
|[[File:O.png]]
|}
{| class="wikitable"
!Ship Name
!Upgrades From
!Upgrades To
!Picture
|-
|[[Advanced-Fighter]]
|[[U-Sniper]]
| rowspan="2" |[[Odyssey]], [[Shadow X-3]]
|[[File:A.png]]
|-
|[[Scorpion]]
|[[U-Sniper]], [[FuryStar|Furystar]]
|[[File:S.png]]
|}`;

test('linkTargets reads targets, ignores labels and files', () => {
  assert.deepEqual(linkTargets('[[A (MCST)|A]], [[B_C]] [[File:x.png|y]]'), ['A (MCST)', 'B C']);
  assert.deepEqual(linkTargets('N/A'), []);
});

test('upgradeEdges handles merged cells, wrapped lists and the last tier', () => {
  const e = upgradeEdges(page);
  assert.deepEqual(e['Fly'], ['Delta-Fighter', 'Trident']);
  assert.deepEqual(e['Delta-Fighter'], ['Scythe', 'Pulse-Fighter']);
  assert.deepEqual(e['Trident (MCST)'], ['Harpy (MCST)', 'Xenon']);
  assert.deepEqual(e['Odyssey'], []);
});

test('a shared "Upgrades To" cell is copied to every row it spans', () => {
  const e = upgradeEdges(page);
  assert.deepEqual(e['Advanced-Fighter'], ['Odyssey', 'Shadow X-3']);
  assert.deepEqual(e['Scorpion'], ['Odyssey', 'Shadow X-3']);
});
