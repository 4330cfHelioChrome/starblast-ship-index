// Brings the test flight over from the Starblast Ship Studio: node sync-flight.js ../starblast-ship-studio
// flight.js, aliens.js, pods.js, duel.js, arms.js and gems.js are copied as they are. The Studio draws a flight with the 3D view of its page, so stage.js is put together here from the pieces of that view a flight needs.
const fs = require('fs');
const path = require('path');

const HEAD = `// The picture of a test flight: ships, asteroids, aliens, shots and stars, seen from above (WebGL).
// Made by sync-flight.js from the 3D view of the Starblast Ship Studio: change it there, or in sync-flight.js, not here.
window.FlightStage = (function () {
  let cv = null, gl = null, hue = 190, material = 'zinc', laser = 'single';
  const redraw = () => {}, refreshAtlasUrl = () => {};         // (the Studio's page needs these; a flight draws every frame anyway)
`;
const FOOT = `
  function size() {
    const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return { w, h, d };
  }
  return {
    // the canvas gets its WebGL at the first flight; false: this browser has none
    init(canvas) { if (!gl) { cv = canvas; gl = cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false }); } return !!gl; },
    look(o) { hue = o.hue; material = o.material; laser = o.laser; },
    draw: drawStage, dropMesh: m => { if (gl) dropMesh(m); },
  };
})();
`;
// [start, end]: from the line that starts with the first text to the line before the one that starts with the second
const PIECES = [
  ['  const MATERIALS = {', "  let material = 'zinc';"], ['  function makeLaserTex() {', '  let hue = 190;'], ['  const hsv = ', '  // Colors of the editor'], ['  const LIGHT = ', '  // scene axes'],
  ['  const hash = n =>', '  // Look taken from'], ['  const SLREF = ', '  function shots(t)'], ['  const locCache = ', '  let ghostKey = '], ['  const tileCache = ', '  let lastList = '], ['  function makeAtlas() {', '  // perspective: how strongly'],
  ['  function startHulls() {', '  /* 2D fallback'],
];
function stage(html) {
  const L = html.split('\n'), from = L.findIndex(l => l.startsWith('const viewer = ')); if (from < 0) throw new Error('the 3D view was not found in the Studio page');
  const at = (text, after) => { const i = L.findIndex((l, k) => k > after && l.startsWith(text)); if (i < 0) throw new Error('not found in the Studio page: ' + text.trim()); return i; };
  const body = PIECES.map(([a, b]) => { const i = at(a, from); return L.slice(i, at(b, i)).join('\n').trimEnd(); });
  return HEAD + "  const LASERS = ['single', 'double', 'digital', 'lightning']; let laserTex = null, atlasTex = null;\n" + body.join('\n') + FOOT;
}
function main(studio) {
  const read = f => fs.readFileSync(path.join(studio, f), 'utf8');
  for (const f of ['flight.js', 'aliens.js', 'pods.js', 'duel.js', 'arms.js', 'gems.js']) fs.writeFileSync(path.join(__dirname, f), read(f));
  fs.writeFileSync(path.join(__dirname, 'stage.js'), stage(read('index.html'))); console.log('Test flight taken over from ' + studio);
}
if (require.main === module) main(process.argv[2] || path.join(__dirname, '..', 'starblast-ship-studio'));
module.exports = { stage };
