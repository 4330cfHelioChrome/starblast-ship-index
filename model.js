// Ship model geometry for the 3D preview, ported from how the Starblast ship editor builds a ship from its data
// (bodies, wings, scale). Units are the editor's (the data's numbers times 0.01). A vertex is [L, F, A]:
//   L along the ship (negative = front), F sideways, A up. Faces keep the editor's triangles, with the texture number
//   of the section they belong to, so the viewer can colour panels. Textures themselves are game art and not used.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ShipModel = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const D2R = Math.PI / 180;
  const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
  const list = v => (Array.isArray(v) ? v : []);
  // the editor's getTextureIndex: a number applies everywhere, a list is indexed by section (last entry repeats)
  const texAt = (t, i) => (t == null ? 0 : typeof t === 'number' ? t : (t[i] != null ? t[i] : t[t.length - 1]) || 0);

  function addBody(m, e, t) {
    if (t === undefined) { addBody(m, e, 1); if (num(e.offset && e.offset.x) !== 0) addBody(m, e, -1); return; }
    const off = Object.assign({ x: 0, y: 0, z: 0 }, e.offset), pos = e.position || {};
    const px = list(pos.x), py = list(pos.y), pz = list(pos.z), W = list(e.width), H = list(e.height);
    const d = Math.min(px.length, py.length, W.length, H.length) - 1;
    if (d < 1) return;
    const ang = (e.angle || 0) * D2R * t, r = Math.cos(ang), v = Math.sin(ang);
    let f = 8, o;
    if (typeof e.section_segments === 'number') { f = e.section_segments; o = Array.from({ length: f }, (_, u) => u / f * 2 * Math.PI); }
    else if (Array.isArray(e.section_segments)) { f = e.section_segments.length; o = e.section_segments.map(a => a * D2R); }
    else o = Array.from({ length: f }, (_, u) => u / f * 2 * Math.PI);
    if (f < 3) return;
    const D = m.vertices.length;
    for (let c = 0; c <= d; c++) {
      const C = .01 * py[c];
      for (let u = 0; u < f; u++) {
        const s = o[u] + Math.PI / 2;
        const k = (.01 * px[c] + Math.cos(s) * W[c] * .01) * t;
        const A = Math.sin(s) * H[c] * .01 * t + .01 * off.z + .01 * num(pz[c]);
        let F = r * k + v * C, L = r * C - v * k;
        L += .01 * off.y; F += .01 * off.x * t;
        m.vertices.push(e.vertical ? [-A, F, L] : [L, F, A]);   // a "vertical" body is stood on end: the editor swaps A and L
      }
    }
    for (let c = 0; c < d; c++) {
      const tex = texAt(e.texture, c);
      for (let u = 0; u < f; u++) {
        const a = D + (c + 1) * f + u, b = D + c * f + u, n = D + c * f + (u + 1) % f, q = D + (c + 1) * f + (u + 1) % f;
        if (u < f / 2) { m.faces.push({ i: [a, b, n], tex, part: 'body' }, { i: [q, a, n], tex, part: 'body' }); }
        else { m.faces.push({ i: [a, b, q], tex, part: 'body' }, { i: [b, n, q], tex, part: 'body' }); }
      }
    }
  }

  // One half of a wing; `side` is 1 for the right side and -1 for the mirrored one (the editor builds both).
  function addWing(m, e, side) {
    const off = Object.assign({ x: 0, y: 0, z: 0 }, e.offset), bump = Object.assign({ size: 0, position: 0 }, e.bump);
    const len = list(e.length), wid = list(e.width), ang = list(e.angle), pos = list(e.position);
    const p = Math.min(len.length, wid.length - 1, ang.length, pos.length - 1);
    if (p < 1) return;
    const R = m.vertices.length;
    let v = 0, T = 0;
    for (let o = 0; o <= p; o++) {
      const c = .01 * pos[o], y = .01 * wid[o];
      const ox = .01 * off.x * side;
      m.vertices.push([.01 * off.y + c - y / 2, ox + v, .01 * off.z + T]);
      if (o < p) {
        let t = Math.cos(ang[o] * D2R), s = Math.sin(ang[o] * D2R);
        if (o === 0) { t = 1; s = 0; }
        const up = .01 * bump.size * y * t, sd = .01 * bump.size * y * s * -side;
        m.vertices.push([.01 * off.y + c + y * bump.position * .01, ox + v + sd, .01 * off.z + T + up]);
        m.vertices.push([.01 * off.y + c + y * bump.position * .01, ox + v - sd, .01 * off.z + T - up]);
      }
      m.vertices.push([.01 * off.y + c + y / 2, ox + v, .01 * off.z + T]);
      if (len[o] != null) {
        const t = Math.cos(ang[o] * D2R), s = Math.sin(ang[o] * D2R), r = .01 * len[o];
        v += r * t * side; T += r * s;
      }
    }
    for (let o = 0; o < p; o++) {
      const tex = texAt(e.texture, o), b = R + 4 * o, last = o >= p - 1;
      const tri = (a, b2, c) => m.faces.push({ i: side === 1 ? [a, b2, c] : [b2, a, c], tex, part: 'wing' });
      tri(b, b + 1, b + 4); tri(b + 4, b + 1, b + 5); tri(b + 1, b + 3, b + 5);
      if (!last) tri(b + 5, b + 3, b + 7);
      if (e.doubleside) {
        tri(b, b + 4, b + 2);
        if (!last) { tri(b + 4, b + 6, b + 2); tri(b + 2, b + 6, b + 3); tri(b + 6, b + 7, b + 3); }
        else { tri(b + 4, b + 5, b + 2); tri(b + 2, b + 5, b + 3); }
      }
    }
  }

  function build(ship) {
    const m = { vertices: [], faces: [], lasers: [] };
    for (const key in (ship.bodies || {})) addBody(m, ship.bodies[key]);
    for (const key in (ship.wings || {})) { addWing(m, ship.wings[key], 1); addWing(m, ship.wings[key], -1); }
    const sc = num(ship.scale, 1);
    if (sc !== 1) for (const p of m.vertices) { p[0] *= sc; p[1] *= sc; p[2] *= sc; }
    for (const l of list(ship.lasers)) m.lasers.push([.01 * num(l.y) * sc, .01 * num(l.x) * sc, .01 * num(l.z) * sc]);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const p of m.vertices) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    m.bounds = m.vertices.length ? { lo, hi } : null;
    return m;
  }

  return { build, texAt };
});
