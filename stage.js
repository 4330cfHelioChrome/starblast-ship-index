// The picture of a test flight: ships, asteroids, aliens, shots and stars, seen from above (WebGL).
// Made by sync-flight.js from the 3D view of the Starblast Ship Studio: change it there, or in sync-flight.js, not here.
window.FlightStage = (function () {
  let cv = null, gl = null, hue = 190, material = 'zinc', laser = 'single';
  const redraw = () => {}, refreshAtlasUrl = () => {};         // (the Studio's page needs these; a flight draws every frame anyway)
  const LASERS = ['single', 'double', 'digital', 'lightning']; let laserTex = null, atlasTex = null;
  const MATERIALS = {
    zinc: { ramp: null, spec: .04, shine: 8, specCol: [1, 1, 1], glass: [.17, .23, .3] },                                         // matte, a light steel-blue cockpit
    alloy: { ramp: [[.07, .07, .08], [.2, .21, .23], [.45, .48, .52], [.78, .81, .86], [1, 1, 1]], spec: .85, shine: 14, bump: 1.6, specCol: [.96, .98, 1], glass: [.17, .21, .27] },
    carbon: { ramp: [[.012, .012, .015], [.03, .03, .035], [.055, .055, .06], [.09, .09, .1], [.14, .14, .15]], spec: .2, shine: 14, bump: 1.8, hue: 0, specCol: [.92, .94, 1], glass: [.13, .14, .16], lighten: .36 },
    titanium: { ramp: [[.04, .04, .045], [.12, .12, .13], [.25, .25, .27], [.5, .5, .52], [.8, .8, .82]], spec: 1.3, shine: 60, bump: 1.4, specCol: [.98, .98, 1], glass: [.15, .17, .21], lighten: .1 },
    gold: { ramp: [[.15, .1, .05], [.26, .18, .08], [.44, .29, .11], [.62, .4, .14], [.9, .72, .22]], spec: 1.25, shine: 16, bump: 1.5, specCol: [1, .82, .24], glass: [.11, .1, .08] },
  };
  function makeLaserTex() {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256);
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    const hgrad = (x0, x1, stops) => { const gr = g.createLinearGradient(x0, 0, x1, 0); stops.forEach(([p, v]) => gr.addColorStop(p, `rgb(255,${v},0)`)); return gr; };
    const draw = (n, fn) => { g.save(); g.translate((n % 2) * 256, (n >> 1) * 128); g.beginPath(); g.rect(0, 0, 256, 128); g.clip(); fn(); g.restore(); };
    draw(0, () => {                                              // single: a rounded pill, white in the middle, ship colour at the rim
      g.filter = 'blur(3px)'; g.fillStyle = 'rgb(90,0,0)'; rr(14, 22, 228, 84, 36); g.fill(); g.filter = 'none';
      const gr = g.createRadialGradient(120, 64, 4, 128, 64, 120); gr.addColorStop(0, 'rgb(255,255,0)'); gr.addColorStop(.5, 'rgb(255,150,0)'); gr.addColorStop(1, 'rgb(255,95,0)');
      g.fillStyle = gr; rr(22, 28, 212, 72, 32); g.fill();
    });
    draw(1, () => {                                              // double: the single pill cut in two by a thin dark line along its middle
      g.filter = 'blur(3px)'; g.fillStyle = 'rgb(80,0,0)'; rr(14, 8, 228, 112, 44); g.fill(); g.filter = 'none';
      g.fillStyle = hgrad(22, 234, [[0, 90], [.3, 200], [.5, 255], [.7, 200], [1, 90]]); rr(22, 14, 212, 100, 40); g.fill();
      g.filter = 'blur(1px)'; g.fillStyle = '#000'; g.fillRect(10, 51, 236, 26); g.filter = 'none';
    });
    draw(2, () => {                                              // digital: four upright bars, the outer two more of the ship colour
      [[41, 70], [89, 190], [137, 230], [185, 80]].forEach(([x, v], k) => { g.fillStyle = k === 1 || k === 2 ? hgrad(x, x + 30, [[0, 255], [1, v]]) : `rgb(255,${v},0)`; rr(x, 21, 30, 86, 2); g.fill(); });   // four separate bars with gaps between them, as one picture
    });
    draw(3, () => {                                              // lightning: a jagged bolt with a thin spike on each side
      const P = [[19, 14.5], [26, 14], [27, 12], [30, 8], [31, 7], [34, 13], [39, 7], [43, 13], [48, 8], [53, 13], [58, 14.5], [53, 15.5], [50, 22], [47, 17], [44, 21], [41, 16], [37, 22], [34, 16], [30, 21], [28, 19], [27, 16], [24, 15.5]];
      const gr = g.createRadialGradient(128, 66, 6, 128, 66, 100); gr.addColorStop(0, 'rgb(255,255,0)'); gr.addColorStop(.6, 'rgb(255,170,0)'); gr.addColorStop(1, 'rgb(255,110,0)');
      g.fillStyle = gr; g.beginPath(); P.forEach(([c, r], k) => { const x = (c - 38.5) * 6.1 + 128, y = (r - 14.5) * 6.6 + 64; k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fill();
    });
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  const hsv = (h, sat, v) => { const f = n => { const k = (n + h * 6) % 6; return v - v * sat * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)].map(x => Math.round(x * 255)); };
  const LIGHT = [-.35, .55, .75], LL = Math.hypot(...LIGHT);
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, hashf = hash;
  const SLREF = 2;   // sizes and speeds are in units of a 2-unit ship (Fly), the same for every ship, so a bigger ship has relatively smaller shots
  const LIFE = 1.8, WID = .022, SPEEDK = 3;
  const locCache = new Map();                                  // getUniformLocation is slow: ask once per program and name
  const loc = (pr, name) => { let m = locCache.get(pr); if (!m) locCache.set(pr, m = {}); return name in m ? m[name] : (m[name] = gl.getUniformLocation(pr, name)); };

  /* WebGL */
  let prog = null, fprog = null, bprog = null, shotBuf = null, atlasCv = null, chartTried = false;
  // the game's own panels, cut live out of the wiki's texture chart (see textures.js); the drawn tiles remain if it cannot be read
  function fetchChart() {
    if (chartTried) return; chartTried = true;
    const img = new Image(); img.crossOrigin = 'anonymous'; img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      try {
        ShipTextures.fromChart(atlasCv, img); refreshAtlasUrl();
        gl.bindTexture(gl.TEXTURE_2D, atlasTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCv);
        redraw();
      } catch (e) { /* tainted canvas or lost context: keep the drawn tiles */ }
    };
    img.src = ShipTextures.CHART_URL;
  }
  function compile(vs, fs) {
    const mk = (t, src) => { const sh = gl.createShader(t); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  function initGL() {
    prog = compile(`attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUv; attribute vec3 aTile;
      uniform mat3 uRot; uniform vec3 uMid; uniform vec2 uScale; uniform vec2 uPan; uniform float uDepth; uniform float uPers; varying vec3 vNor; varying vec2 vUv; varying vec3 vTile;
      void main() { vec3 p = uRot * (aPos - uMid); vNor = uRot * aNor; vUv = aUv; vTile = aTile;
        float w = 1.0 - uPers * p.z; gl_Position = vec4(p.x * uScale.x + uPan.x * w, p.y * uScale.y + uPan.y * w, -p.z * uDepth * w, w); }`,
      `precision mediump float; varying vec3 vNor; varying vec2 vUv; varying vec3 vTile; uniform vec3 uLight; uniform sampler2D uTex; uniform vec3 uShip; uniform float uAlpha; uniform float uDark;      // uDark: 0 = as it is, 1 = black
      uniform float uMatOn, uSpec, uShine, uShipMix, uBump, uHue; uniform vec3 uM0, uM1, uM2, uM3, uM4, uSpecCol, uGlass;      // a ship material: a colour ramp for the grey of the hull, a shine, the colour of the cockpit glass
      float tileH(vec4 t, vec2 loc) { loc = clamp(loc, vec2(0.004, 0.008), vec2(0.996, 0.992)); vec3 c = texture2D(uTex, vec2(mod(t.x + t.w + loc.x, 8.0), t.y + loc.y) / 8.0).rgb; return t.z > 0.5 ? min(c.g, c.b) : dot(c, vec3(0.299, 0.587, 0.114)); }
      float barH(float y) { return max(1.0 - smoothstep(0.008, 0.022, abs(y - 0.22)), 1.0 - smoothstep(0.008, 0.022, abs(y - 0.62))); }
      vec3 ramp(float g) { g = clamp(g, 0.0, 1.0); return g < 0.25 ? mix(uM0, uM1, g * 4.0) : g < 0.5 ? mix(uM1, uM2, (g - 0.25) * 4.0) : g < 0.75 ? mix(uM2, uM3, (g - 0.5) * 4.0) : mix(uM3, uM4, (g - 0.75) * 4.0); }
      void main() {
        vec2 local = vec2(fract(vUv.x), clamp(vUv.y, 0.0, 1.0));
        local = clamp(local, vec2(0.004, 0.008), vec2(0.996, 0.992));
        float tn = step(2.0, vTile.z), fr = vTile.z - 4.0 * tn;                          // tint flag and the decimal part of the texture number (slides the window)
        vec3 col = texture2D(uTex, vec2(mod(vTile.x + fr + local.x, 8.0), vTile.y + local.y) / 8.0).rgb;
        float lum = dot(col, vec3(0.299, 0.587, 0.114)), glow = 0.0, isGlass = 0.0; vec3 shipC = mix(uShip, vec3(1.0), uShipMix);        // (a material can lighten the ship colour)
        if (tn > 0.5) {
          float base = min(col.g, col.b); glow = max(col.r - base, 0.0);
          col = (uMatOn > 0.5 ? ramp(base) : vec3(base)) + shipC * glow;                           // the grey follows the material, the ship colour stays
        } else if (uMatOn > 0.5 && vTile.y < 0.5 && floor(mod(vTile.x + fr + local.x, 8.0)) == 6.0) {
          col = ramp(clamp(lum * 1.15, 0.0, 1.0)) * mix(vec3(1.0), clamp(col / max(lum, 0.02), 0.4, 1.6), uHue);   // texture 6 is a plain hull plate: it follows the material but keeps part of its own colour
        } else if (col.b > col.r * 1.18 && col.b > col.g * 1.04 && lum < 0.5) {
          col = uGlass * clamp(lum / 0.28, 0.55, 1.6);
          isGlass = 1.0; float bars = barH(local.y);   // the cockpit frame: two thin pale cross bars between the upright struts
          vec3 barC = uMatOn > 0.5 ? ramp(0.74) : vec3(0.74, 0.74, 0.76);                       // the bars are the pale grey of the texture's own struts, so the material changes them too
          col = mix(col, barC, bars);
        } else if (uMatOn > 0.5 && max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b)) < 0.1 * (max(col.r, max(col.g, col.b)) + 0.001)) {
          col = ramp(lum);
        }
        vec3 nn = normalize(vNor);
        if (uBump > 0.0) {                                                                      // depth: the light and dark lines of a panel become raised and sunken edges
          vec4 tt = vec4(vTile.x, vTile.y, tn, fr); vec2 e = vec2(0.006, 0.024);
          float hx = tileH(tt, local + vec2(e.x, 0.0)) - tileH(tt, local - vec2(e.x, 0.0)), hy = tileH(tt, local + vec2(0.0, e.y)) - tileH(tt, local - vec2(0.0, e.y));
          hy += isGlass * (barH(local.y + e.y) - barH(local.y - e.y)) * 0.6;                       // the cross bars of the cockpit are raised too
          nn = normalize(nn + uBump * (vec3(hx, -hy, 0.0)));
        }
        float lit = abs(dot(nn, uLight));
        float sp = pow(abs(dot(nn, normalize(uLight + vec3(0.0, 0.0, 1.0)))), uShine) * uSpec;              // the shine of the material (on every surface, the ship colour too)
        vec3 c = col * (0.35 + 0.65 * lit) + uSpecCol * sp + shipC * glow * 0.5 * (1.0 - lit);             // lit dashes glow also on the shaded side
        gl_FragColor = vec4(c * (1.0 - uDark), uAlpha); }`);
    fprog = compile(`attribute vec3 aPos; attribute vec2 aUv; uniform mat3 uRot; uniform vec3 uMid; uniform vec2 uScale; uniform vec2 uPan; uniform float uDepth; uniform float uPers; varying vec2 vUv;
      void main() { vec3 p = uRot * (aPos - uMid); vUv = aUv; float w = 1.0 - uPers * p.z; gl_Position = vec4(p.x * uScale.x + uPan.x * w, p.y * uScale.y + uPan.y * w, -p.z * uDepth * w, w); }`,
      `precision mediump float; varying vec2 vUv; uniform vec3 uFlame; uniform vec2 uFlick;
      void main() { float along = min(vUv.y / uFlick.x, 1.0), across = abs(vUv.x * 2.0 - 1.0);
        float core = along < 0.25 ? smoothstep(0.0, 0.25, along) : pow(max(0.0, 1.0 - (along - 0.25) / 0.75), 2.2);
        float a = core * (1.0 - across * across) * 0.85 * uFlick.y * step(vUv.y, uFlick.x);
        gl_FragColor = vec4(uFlame * a, a); }`);
    // A shot, drawn in units of its own half-height (vUv: x along the flight, y across; vG: half-length of the body). As in the wiki's
    // pictures it is a flat rounded body of dim ship color, a bright white core with a soft bloom near its rear, and a small dot that
    // follows behind. The round halo is a separate quad (alpha sent negative) with no edge.
    bprog = compile(`attribute vec2 aClip; attribute vec2 aUv; attribute float aA; attribute float aZ; attribute float aG; attribute float aS; varying vec2 vUv; varying float vA; varying float vG; varying float vS;
      void main() { vUv = aUv; vA = aA; vG = aG; vS = aS; gl_Position = vec4(aClip, aZ, 1.0); }`,
      `precision mediump float; varying vec2 vUv; varying float vA; varying float vG; varying float vS; uniform vec3 uCol; uniform sampler2D uShot; uniform vec2 uShotTile; uniform float uShotAsp, uShotY;   // uShotAsp: a picture that is one compact piece (Digital) keeps its own proportions instead of being stretched along the shot
      vec3 laserTex(vec2 q) { q.y *= uShotY; if (abs(q.x) > 1.0 || abs(q.y) > 1.0) return vec3(0.0); vec2 t = uShotTile + (clamp(q, -0.99, 0.99) * 0.5 + 0.5) * 0.5; vec3 k = texture2D(uShot, t).rgb; return mix(uCol * 0.85, vec3(1.0), k.g) * k.r; }   // the laser picture: red = how much of it is there, green = how white it is, the rest takes the ship colour
      void main() {
        if (vA < 0.0) { float r = length(vUv); if (r > 1.0) discard; float a = 0.5 * smoothstep(1.0, 0.4, r) * -vA; gl_FragColor = vec4(uCol * a, a); return; }   // the halo: a fairly even, faint disc of the ship color with a soft edge, as in the recording
        if (vG < 0.0) { vec3 fc = laserTex(vec2(vUv.x / (-vG * 1.1), vUv.y / 1.1)); gl_FragColor = vec4(fc * vA, clamp(max(fc.r, max(fc.g, fc.b)), 0.0, 1.0) * vA); return; }   // a trailing piece: the same laser picture, smaller
        vec3 c = laserTex(vec2(vUv.x / ((uShotAsp > 0.0 ? uShotAsp : vG) * 1.1), vUv.y / 1.1));                          // the body: the laser picture laid over it
        float bl = vG; vec2 p = vUv;                                                       // the highlight: a small bright spot near the rear with a soft bloom round it
        float e = length(vec2((p.x + 0.2 * bl) / 1.5, p.y / 1.3)), hot = smoothstep(1.8, 3.2, vS);
        c += vec3(1.0) * (1.0 - smoothstep(0.3, 0.9, e)) * (0.25 + 0.3 * hot) + mix(uCol, vec3(1.0), 0.3) * pow(1.0 - smoothstep(0.0, 3.6, e), 2.2) * 0.4;
        float a = clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0) * vA; gl_FragColor = vec4(c * vA, a); }`);
  }
  const tileCache = new Map();
  // Every part's triangles are turned into graphics-card data once (positions in scene axes, without the view centre: the shader takes that off), and kept with the
  // part's geometry. When one part is moved or reshaped, only that part's data is made again and only its stretch of the buffers is replaced (like Blender, which
  // refreshes only the meshes that changed): on a ship with thousands of faces a drag no longer re-sends the whole ship on every step.
  const chunkOf = new WeakMap();
  function partChunk(geo) {
    let c = chunkOf.get(geo); if (c) return c;
    const V = geo.vertices, F = geo.faces, n = F.length;
    const pos = new Float32Array(n * 9), nor = new Float32Array(n * 9), uv = new Float32Array(n * 6), tile = new Float32Array(n * 9);
    for (let k = 0; k < n; k++) {
      const f = F[k], a = V[f.i[0]], b = V[f.i[1]], d = V[f.i[2]];
      const ax = a[1], ay = -a[0], az = a[2], ux = b[1] - ax, uy = -b[0] - ay, uz = b[2] - az, vx = d[1] - ax, vy = -d[0] - ay, vz = d[2] - az;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      let t = tileCache.get(f.tex); if (!t) { t = ShipTextures.tile(f.tex); tileCache.set(f.tex, t); } const tz = t.tint * 4 + t.frac;
      const o = k * 9, o2 = k * 6, P = [a, b, d];
      for (let c3 = 0; c3 < 3; c3++) {
        const p = P[c3], q = f.uv ? f.uv[c3] : null;
        pos[o + c3 * 3] = p[1]; pos[o + c3 * 3 + 1] = -p[0]; pos[o + c3 * 3 + 2] = p[2];
        nor[o + c3 * 3] = nx; nor[o + c3 * 3 + 1] = ny; nor[o + c3 * 3 + 2] = nz;
        uv[o2 + c3 * 2] = q ? q[0] : 0; uv[o2 + c3 * 2 + 1] = q ? q[1] : .5; tile[o + c3 * 3] = t.col; tile[o + c3 * 3 + 1] = t.row; tile[o + c3 * 3 + 2] = tz;
      }
    }
    c = { pos, nor, uv, tile, n }; chunkOf.set(geo, c); return c;
  }
  function flameData(m) {
    const fp = [], fu = [], U = [[0, 0], [0, 1], [1, 1], [1, 0]];
    for (const q of m.flames || []) for (const k of [0, 1, 2, 2, 3, 0]) { fp.push(q[k][1], -q[k][0], q[k][2]); fu.push(...U[k]); }
    return { fp, fu };
  }
  // A model with buffers of its own, for things that are not edited: the ship beside this one, and everything in a test flight
  const meshes = new Map();
  function meshOf(m) {
    let b = meshes.get(m); if (b) return b;
    const list = (m.parts || [{ geo: { vertices: m.vertices, faces: m.faces } }]).map(p => partChunk(p.geo)), nF = list.reduce((a, c) => a + c.n, 0), { fp, fu } = flameData(m);
    const put = arr => { const x = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); return x; };
    const all = (name, w) => { const out = new Float32Array(nF * w); let o = 0; for (const c of list) { out.set(c[name], o); o += c[name].length; } return put(out); };
    b = { pos: all('pos', 9), nor: all('nor', 9), uv: all('uv', 6), tile: all('tile', 9), n: nF * 3, flame: fp.length ? put(new Float32Array(fp)) : null, flameUv: fp.length ? put(new Float32Array(fu)) : null, nf: fp.length / 3 };
    meshes.set(m, b); return b;
  }
  function dropMesh(m) { const b = meshes.get(m); if (!b) return; meshes.delete(m); for (const k of ['pos', 'nor', 'uv', 'tile', 'flame', 'flameUv']) if (b[k]) gl.deleteBuffer(b[k]); }
  function makeAtlas() {
    if (!atlasTex) {                                          // the texture sheet is drawn once, then improved from the wiki's chart
      atlasTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      atlasCv = ShipTextures.atlas(); refreshAtlasUrl(); fetchChart();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCv);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
  }
  function startHulls() {
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    gl.useProgram(prog);
    gl.uniform3f(loc(prog, 'uLight'), LIGHT[0] / LL, LIGHT[1] / LL, LIGHT[2] / LL);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTex); gl.uniform1i(loc(prog, 'uTex'), 0);
    paintHull(hue);
    useMaterial(material);
  }
  const paintHull = tone => { const c = hsv(tone / 360, .7, 1); gl.uniform3f(loc(prog, 'uShip'), c[0] / 255, c[1] / 255, c[2] / 255); }, rivalHue = () => (hue + 170) % 360;       // the opponent of a duel has the opposite color, so two ships of one kind can be told apart
  function useMaterial(name) {
    { const M = MATERIALS[name], P = M || MATERIALS.zinc;
      gl.uniform1f(loc(prog, 'uMatOn'), M && M.ramp ? 1 : 0); gl.uniform1f(loc(prog, 'uSpec'), P.spec); gl.uniform1f(loc(prog, 'uShine'), P.shine); gl.uniform1f(loc(prog, 'uShipMix'), P.lighten || 0); gl.uniform1f(loc(prog, 'uHue'), P.hue === undefined ? .85 : P.hue); gl.uniform1f(loc(prog, 'uBump'), M && M.ramp ? (P.bump || 0) : 0);
      gl.uniform3f(loc(prog, 'uSpecCol'), P.specCol[0], P.specCol[1], P.specCol[2]); gl.uniform3f(loc(prog, 'uGlass'), P.glass[0], P.glass[1], P.glass[2]);
      for (let i = 0; i < 5; i++) { const c = P.ramp ? P.ramp[i] : [0, 0, 0]; gl.uniform3f(loc(prog, 'uM' + i), c[0], c[1], c[2]); } }
  }
  // a view: turn (R), the point in the middle (mid), scale and shift on the screen, strength of the perspective, depth range
  function setView(p, v) {
    gl.uniformMatrix3fv(loc(p, 'uRot'), false, v.R); gl.uniform3f(loc(p, 'uMid'), v.mid[0], v.mid[1], v.mid[2]);
    gl.uniform2fv(loc(p, 'uScale'), v.scale); gl.uniform2fv(loc(p, 'uPan'), v.pan); gl.uniform1f(loc(p, 'uPers'), v.pers); gl.uniform1f(loc(p, 'uDepth'), v.depth);
  }
  const hullView = v => setView(prog, v);
  function bindHull(b) {
    for (const [name, x, n] of [['aPos', b.pos, 3], ['aNor', b.nor, 3], ['aUv', b.uv, 2], ['aTile', b.tile, 3]]) {
      const at = gl.getAttribLocation(prog, name); gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0);
    }
  }
  function endHulls() { for (const name of ['aPos', 'aNor', 'aUv', 'aTile']) gl.disableVertexAttribArray(gl.getAttribLocation(prog, name)); }
  function drawFlames(b, v, length, strength, tone = hue) {               // booster flames: added light, hidden behind the hull but not hiding anything
    if (!b.flame) return;
    gl.useProgram(fprog); setView(fprog, v);
    const fl = hsv(tone / 360, .45, 1).map(x => x / 255); gl.uniform3f(loc(fprog, 'uFlame'), fl[0], fl[1], fl[2]);
    gl.uniform2f(loc(fprog, 'uFlick'), length, strength);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
    for (const [name, x, n] of [['aPos', b.flame, 3], ['aUv', b.flameUv, 2]]) {
      const at = gl.getAttribLocation(fprog, name); gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0);
    }
    gl.drawArrays(gl.TRIANGLES, 0, b.nf);
    gl.depthMask(true); gl.disable(gl.BLEND);
    for (const name of ['aPos', 'aUv']) gl.disableVertexAttribArray(gl.getAttribLocation(fprog, name));
  }
  // The highlight of a ship whose shield is hit: its own hull once more, a fifth larger, as added light in a pale ship color. Like the shield of the game it is bright along the edges and in
  // a cross on every face and has a dark spot in each quarter, so the hull shows through. power: 0 .. 1
  let shellProg = null;
  function drawShell(b, v, power, tone) {
    if (!shellProg) shellProg = compile(`attribute vec3 aPos; attribute vec2 aUv; uniform mat3 uRot; uniform vec3 uMid; uniform vec2 uScale; uniform vec2 uPan; uniform float uDepth; uniform float uPers; varying vec2 vUv;
      void main() { vec3 p = uRot * (aPos * 1.2 - uMid); vUv = aUv; float w = 1.0 - uPers * p.z; gl_Position = vec4(p.x * uScale.x + uPan.x * w, p.y * uScale.y + uPan.y * w, -p.z * uDepth * w, w); }`,
      `precision mediump float; varying vec2 vUv; uniform vec3 uTone;
      void main() { vec2 q = abs(fract(vec2(vUv.x, clamp(vUv.y, 0.001, 0.999)) * 2.0) - 0.5) * 0.5; float e = max(q.x, q.y); gl_FragColor = vec4(uTone * mix(clamp((length(q) - 0.05) / 0.45, 0.0, 1.0), 1.0, smoothstep(0.215, 0.235, e)), 1.0); }`);
    const c = hsv(tone / 360, .5, power); gl.useProgram(shellProg); setView(shellProg, v); gl.uniform3f(loc(shellProg, 'uTone'), c[0] / 255, c[1] / 255, c[2] / 255);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    const at = [['aPos', b.pos, 3], ['aUv', b.uv, 2]].map(([name, x, n]) => { const l = gl.getAttribLocation(shellProg, name); gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); return l; });
    gl.drawArrays(gl.TRIANGLES, 0, b.n); gl.depthMask(true); gl.disable(gl.BLEND); at.forEach(l => gl.disableVertexAttribArray(l));
  }
  // shots: bars built on the CPU in clip space, added light. sh: ten numbers each (see shots()), px: a point -> clip space, pxu: pixels per unit of the points
  function drawShots(sh, px, pxu, w, h, d, tone = hue) {
    if (!shotBuf) shotBuf = gl.createBuffer();
    const V = [], sl = SLREF;
    const fh = Math.max(.5 * d, .8 * WID * sl * pxu * 1.6);                                 // (no big floor: shots grow and shrink with the zoom)                           // half-height of a trailing fragment: the same for every shot, big or small
    for (let i = 0; i < sh.length; i += 10) {
      const A = px(sh.slice(i, i + 3)), B = px(sh.slice(i + 3, i + 6)), zf = sh[i + 7], seed = sh[i + 8], life = sh[i + 9];
      let ux = (A[0] - B[0]) * w / 2, uy = (A[1] - B[1]) * h / 2; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
      const hh = Math.max(.6 * d, 0.8 * WID * Math.pow(zf, 1.5) * sl * pxu * 1.6);   // half-height of the body: thin for a small shot, thick for a big one
      const nx = -uy, ny = ux, bl = Math.max(1, l / 2 / hh + 1);                       // seen end-on the body shortens to a round dot                       // body half-length in half-heights
      const C = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], al = sh[i + 6];
      const quad = (off, unit, x0, x1, y0, y1, a, g, ty = 1, sz = 0) => { for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]])
        V.push(C[0] + (ux * (off + x * unit)) * 2 / w + nx * y * unit * ty * 2 / w, C[1] + (uy * (off + x * unit)) * 2 / h + ny * y * unit * ty * 2 / h, x, y, a, C[2] + dz * (off + x * unit), g, sz); };
      const dz = (A[2] - B[2]) / l;                                                      // depth changes along the shot, so a hull can hide just part of it
      const R = (l / 2 + hh) * 2.4 / hh;
      const solo = seed < 0;
      if (!solo) quad(-.3 * (l / 2 + hh), hh, -R, R, -R, R, -al, 0);   // the halo sits a little behind the head, so it covers the first pieces too                                      // halo (no edge)
      quad(0, hh, -Math.max(bl, 2.1) * 1.1 - 4, Math.max(bl, 2.1) * 1.1 + 4, -5, 5, al, bl, 1, zf);                                 // body, core and bloom
      // trailing pieces, as in the recording of the real game: 4-5 small rounded pieces behind the head, each smaller and fainter than the one before.
      // Just after the shot leaves they touch the head (one continuous streak) and within ~0.13 s they come apart; the gaps keep growing slowly after that.
      // They stay the same size whatever the shot size.
      const n = solo ? 0 : (laser === 'single' ? 4 : 2) + Math.floor(seed * 2), g = 1 - Math.exp(-life / .05) + .6 * life;
      let used = l / 2 + hh * .3, gaps = 0;                                                  // where the pieces start: the rear end of the head
      for (let k = 0; k < n; k++) {
        const sz = fh * .8 * (1 - .17 * k) * (.9 + .2 * hashf(seed * 31 + k * 5)), asp = (laser === 'digital' ? 2 : 1.1 + .3 * hashf(seed * 17 + k)) * (1 + 4.2 * life);       // the pieces keep growing longer until they are gone (Digital starts with the proportions of its picture)
        gaps += fh * (.35 + .2 * k + .25 * hashf(seed * 53 + k * 3));
        quad(-(used + sz * asp + g * gaps), sz, -Math.max(asp, 2.1) * 1.1, Math.max(asp, 2.1) * 1.1, -1.1, 1.1, al * Math.pow(.82, k), -asp, 1);
        used += 2 * sz * asp;
      }
    }
    gl.useProgram(bprog);
    if (!laserTex) laserTex = makeLaserTex();
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, laserTex); gl.uniform1i(loc(bprog, 'uShot'), 1); gl.activeTexture(gl.TEXTURE0);
    { const li = LASERS.indexOf(laser); gl.uniform2f(loc(bprog, 'uShotTile'), (li % 2) * .5, (li >> 1) * .5); gl.uniform1f(loc(bprog, 'uShotAsp'), laser === 'digital' ? 2 : 0); gl.uniform1f(loc(bprog, 'uShotY'), laser === 'double' ? .8 : 1); }
    const sc3 = hsv(tone / 360, .6, 1).map(x => x / 255); gl.uniform3f(loc(bprog, 'uCol'), sc3[0], sc3[1], sc3[2]);
    gl.bindBuffer(gl.ARRAY_BUFFER, shotBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW);
    const L = ['aClip', 'aUv', 'aA', 'aZ', 'aG', 'aS'].map(n => gl.getAttribLocation(bprog, n)), SZ = [2, 2, 1, 1, 1, 1];
    let off = 0; L.forEach((l, k) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, SZ[k], gl.FLOAT, false, 32, off); off += SZ[k] * 4; });
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);      // hidden behind the hull, never hiding it
    gl.drawArrays(gl.TRIANGLES, 0, V.length / 8);
    gl.disable(gl.BLEND); gl.depthMask(true); for (const l of L) gl.disableVertexAttribArray(l);
  }
  // One picture of a test flight, seen straight from above by a camera that hangs `high` units over the middle of the view, as in the game.
  // items: { model, x, y, r (heading; 0 = right), k (scale), z, spin, flame, lean, rock, lit (0 .. 1: the highlight of a shield that was hit) }; shots: as from shots(), in map units (shotUnit: map units per model unit);
  // foes: the aliens (kit, x, y, z, r, k, lean, roll, hue, glow, wide), bolts: their shots as [hue, shots] ('rival': those of the opponent in a duel, whose unit is rivalUnit); bars: the opponent, for the two bars with its shield and its gems (0 to 1); small: the shots of the pods (unit 1);
  // sparks: 7 numbers each (x, y, z, radius, red, green, blue); lights: [x, y, z, power] of the hits, which light up the asteroids; dots / lines: the background
  function drawStage(S) {
    if (!gl) return;
    const { w, h, d } = size();
    gl.viewport(0, 0, w, h); gl.clearColor(0.027, 0.031, 0.039, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!prog) initGL(); makeAtlas();
    const sc = h * .5 / S.half, uScale = [sc / (w / 2), sc / (h / 2)], pe = 1 / S.high, dp = .5 / 30;
    const clip = (x, y, z) => { const k = 1 / Math.max(.05, 1 - z * pe); return [(x - S.x) * uScale[0] * k, (y - S.y) * uScale[1] * k]; };
    drawSky(S, clip, d);
    const view = o => {                                        // turn about the upright axis, then place: mid is the camera's place seen from the thing itself
      const a = o.r - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), k = o.k, dx = (S.x - o.x) / k, dy = (S.y - o.y) / k, R = o.spin ? turnOver(o.spin, a) : o.roll ? rolled(o.roll, c, s) : o.lean ? leaning(o.lean, c, s) : [c, s, 0, -s, c, 0, 0, 0, 1];
      const z = o.z || 0;
      return { R: new Float32Array(R), mid: [R[0] * dx + R[1] * dy - R[2] * z / k, R[3] * dx + R[4] * dy - R[5] * z / k, R[6] * dx + R[7] * dy - R[8] * z / k], scale: uScale.map(x => x * k), pan: [0, 0], pers: pe * k, depth: dp * k };
    };
    const seen = S.items.map(o => ({ o, v: view(o), b: meshOf(o.model) }));
    startHulls(); gl.uniform1f(loc(prog, 'uAlpha'), 1);
    for (const { o, v, b } of seen) {
      if (o.rock) continue; paintHull(o.rival ? rivalHue() : hue); gl.uniform1f(loc(prog, 'uDark'), .5 * (o.lit || 0)); hullView(v); bindHull(b); gl.drawArrays(gl.TRIANGLES, 0, b.n);
    }
    gl.uniform1f(loc(prog, 'uDark'), 0); endHulls(); drawAliens(S.foes, view); drawGems(S.gems, clip, uScale, dp); drawRocks(seen.filter(q => q.o.rock), S);
    for (const { o, v, b } of seen) if (o.lit > .02) drawShell(b, v, o.lit, o.rival ? rivalHue() : hue);
    for (const { o, v, b } of seen) if (o.flame > .02) drawFlames(b, v, o.flame, .85, o.rival ? rivalHue() : hue);
    if (S.shots.length) drawShots(S.shots, p => { const q = clip(p[0], p[1], p[2]); return [q[0], q[1], -.3]; }, sc * S.shotUnit, w, h, d);
    if (S.small.length) drawShots(S.small, p => { const q = clip(p[0], p[1], p[2]); return [q[0], q[1], -.3]; }, sc, w, h, d);
    for (const [tone, sh] of S.bolts) drawShots(sh, p => { const q = clip(p[0], p[1], p[2]); return [q[0], q[1], -.3]; }, tone === 'rival' ? sc * S.rivalUnit : sc, w, h, d, tone === 'rival' ? rivalHue() : tone);
    if (S.sparks.length) drawSparks(S, clip, uScale);
    drawBars(S.bars, clip, uScale, Math.min(w, h) < 500 * d); drawNotes(S.notes, clip, w, h, d);
  }
  const leaning = (l, c, s) => {                               // a ship whose side towards l (x ahead, y left; radians) is up, then turned to its heading
    const t = Math.hypot(l.x, l.y) || 1e-9, ex = -l.y / t, ey = l.x / t, C = Math.cos(t), S = Math.sin(t), D = 1 - C;      // e: that side in scene axes (nose = +y, left = -x)
    const X = [1 - D * ex * ex, -D * ex * ey, S * ex], Y = [-D * ex * ey, 1 - D * ey * ey, S * ey], Z = [-S * ex, -S * ey, C];
    return [X, Y, Z].flatMap(v => [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]]);
  };
  const rolled = (t, c, s) => { const C = Math.cos(t), S = Math.sin(t); return [c * C, s * C, -S, -s, c, 0, c * S, s * S, C]; };      // turns about its own long axis (saucers)
  // Aliens: the model and the two pictures of the game (see aliens.js). The second picture says where the alien glows; the glow has the colour of its level and fades with its shield.
  let alienProg = null; const alienMeshes = new Map();
  function alienMesh(kit) {
    let b = alienMeshes.get(kit); if (b) return b;
    const m = kit.model, pos = [], nor = [], uv = [], to = v => [v[1], -v[0], v[2]];
    for (const f of m.faces) {
      const P = f.i.map(k => to(m.vertices[k])), e = [0, 1, 2].map(k => P[1][k] - P[0][k]), g = [0, 1, 2].map(k => P[2][k] - P[0][k]), flat = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
      for (let k = 0; k < 3; k++) { pos.push(...P[k]); const n = f.n && m.normals[f.n[k]], t = f.t && m.uv[f.t[k]]; nor.push(...(n ? to(n) : flat)); uv.push(...(t || [0, 0])); }
    }
    const put = a => { const x = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); return x; };
    const tex = (img, col) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!img);
      if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(col));
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t;
    };
    b = { pos: put(pos), nor: put(nor), uv: put(uv), n: pos.length / 3, skin: tex(kit.lambert, [120, 120, 130, 255]), light: tex(kit.emissive, [90, 90, 90, 255]) }; alienMeshes.set(kit, b); return b;
  }
  function drawAliens(list, view) {
    if (!list.length) return;
    const B = list.map(o => alienMesh(o.kit));                  // (made before the state below is set)
    if (!alienProg) alienProg = compile(`attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUv; uniform mat3 uRot; uniform vec3 uMid; uniform vec2 uScale; uniform vec2 uPan; uniform float uDepth; uniform float uPers; varying vec3 vNor; varying vec2 vUv;
      void main() { vec3 p = uRot * (aPos - uMid); vNor = uRot * aNor; vUv = aUv; float w = 1.0 - uPers * p.z; gl_Position = vec4(p.x * uScale.x + uPan.x * w, p.y * uScale.y + uPan.y * w, -p.z * uDepth * w, w); }`,
      `precision mediump float; varying vec3 vNor; varying vec2 vUv; uniform sampler2D uSkin; uniform sampler2D uLit; uniform vec3 uLight; uniform vec3 uTone; uniform float uGlow;
      void main() { vec3 n = normalize(vNor); float sun = max(dot(n, uLight), 0.0), shine = pow(max(dot(n, normalize(uLight + vec3(0.0, 0.0, 1.0))), 0.0), 20.0);
        vec3 c = texture2D(uSkin, vUv).rgb * (0.16 + 0.95 * sun) + texture2D(uLit, vUv).rgb * uTone * uGlow + uTone * shine * 0.25 * uGlow; gl_FragColor = vec4(c, 1.0); }`);
    gl.useProgram(alienProg); gl.uniform3f(loc(alienProg, 'uLight'), LIGHT[0] / LL, LIGHT[1] / LL, LIGHT[2] / LL); gl.uniform1i(loc(alienProg, 'uSkin'), 0); gl.uniform1i(loc(alienProg, 'uLit'), 1);
    const at = ['aPos', 'aNor', 'aUv'].map(n => gl.getAttribLocation(alienProg, n)); at.forEach(l => gl.enableVertexAttribArray(l));
    list.forEach((o, i) => {
      const b = B[i], c = hsv(o.hue / 360, 1, 1); setView(alienProg, view(o)); gl.uniform3f(loc(alienProg, 'uTone'), c[0] / 255, c[1] / 255, c[2] / 255); gl.uniform1f(loc(alienProg, 'uGlow'), o.glow);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.light); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, b.skin);
      [b.pos, b.nor, b.uv].forEach((x, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.vertexAttribPointer(at[k], k < 2 ? 3 : 2, gl.FLOAT, false, 0, 0); }); gl.drawArrays(gl.TRIANGLES, 0, b.n);
    });
    at.forEach(l => gl.disableVertexAttribArray(l)); gl.bindTexture(gl.TEXTURE_2D, atlasTex);
  }
  // Gems: red stones of twenty facets that turn slowly, lit like the ships, with a hot edge where a facet faces away and now and then a flash; their soft halo is among the sparks.
  let gemProg = null, gemBuf = null; const GEM = (() => {
    const p = (1 + Math.sqrt(5)) / 2, V = []; for (const a of [-1, 1]) for (const b of [-p, p]) V.push([a, b, 0], [0, a, b], [b, 0, a]);
    const n = Math.hypot(1, p), P = V.map(v => v.map(x => x / n)), near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1.1, F = [];
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (near(P[i], P[j]) && near(P[j], P[k]) && near(P[i], P[k])) F.push([i, j, k]);
    return { P, F };
  })();
  function drawGems(list, clip, uScale, dp) {
    if (!list || !list.length) return; const V = [];
    for (const g of list) {
      const a = g.turn, b = 9 * g.seed, c = Math.cos(a), s = Math.sin(a), d = Math.cos(b), e = Math.sin(b), flash = Math.pow(Math.max(0, Math.sin(a * 2.3 + 40 * g.seed)), 24);
      const Q = GEM.P.map(([x, y, z], i) => { const w = 1 + .28 * Math.abs(Math.sin(i * 7.1 + 50 * g.seed)), Y = y * d - z * e, Z = y * e + z * d; return [w * (x * c - Y * s), w * (x * s + Y * c), w * Z]; });
      for (const f of GEM.F) {
        const [A, B, D] = f.map(i => Q[i]), u = [0, 1, 2].map(k => B[k] - A[k]), v = [0, 1, 2].map(k => D[k] - A[k]); let N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = (N[0] * A[0] + N[1] * A[1] + N[2] * A[2] < 0 ? -1 : 1) * Math.hypot(...N); N = N.map(x => x / l);
        if (N[2] <= 0) continue; for (const q of [A, B, D]) { const [x, y] = clip(g.x + g.k * q[0], g.y + g.k * q[1], g.z + g.k * q[2]); V.push(x, y, (-g.z - g.k * q[2]) * dp, ...N, flash); }
      }
    }
    if (!gemProg) { gemBuf = gl.createBuffer(); gemProg = compile('attribute vec3 aAt; attribute vec3 aNor; attribute float aFlash; varying vec3 vNor; varying float vFlash; void main() { vNor = aNor; vFlash = aFlash; gl_Position = vec4(aAt, 1.0); }',
      `precision mediump float; varying vec3 vNor; varying float vFlash; uniform vec3 uLight;
      void main() { vec3 n = normalize(vNor); float sun = max(dot(n, uLight), 0.0), shine = pow(max(dot(n, normalize(uLight + vec3(0.0, 0.0, 1.0))), 0.0), 18.0), edge = pow(1.0 - n.z, 2.0);
        gl_FragColor = vec4(vec3(0.26, 0.0, 0.02) + vec3(0.66, 0.03, 0.06) * sun + vec3(0.5, 0.12, 0.17) * edge + vec3(1.0, 0.75, 0.75) * (shine * 0.8 + vFlash * 0.45), 1.0); }`); }
    gl.useProgram(gemProg); gl.uniform3f(loc(gemProg, 'uLight'), LIGHT[0] / LL, LIGHT[1] / LL, LIGHT[2] / LL); gl.bindBuffer(gl.ARRAY_BUFFER, gemBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW);
    const at = ['aAt', 'aNor', 'aFlash'].map(n => gl.getAttribLocation(gemProg, n)); at.forEach((l, k) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k < 2 ? 3 : 1, gl.FLOAT, false, 28, k * 12); });
    gl.drawArrays(gl.TRIANGLES, 0, V.length / 7); at.forEach(l => gl.disableVertexAttribArray(l));
  }
  // The numbers of the gems that were just picked up: a small gem and the number, light red, moving up and fading as added light.
  let noteProg = null, noteBuf = null, noteTex = null;
  function noteStrip() {                                       // the ten figures and a cut gem in a row, 64 pixels each, in white
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const q = c.getContext('2d'); q.fillStyle = '#fff'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '600 68px "IBM Plex Sans", sans-serif';
    for (let i = 0; i < 10; i++) q.fillText(i, 32 + 64 * i, 36);
    const P = [[14, 10], [50, 10], [60, 26], [32, 58], [4, 26]], M = [[22, 26], [42, 26]]; q.translate(640, 0); q.beginPath(); P.forEach(p => q.lineTo(...p)); q.closePath(); q.fill();
    q.globalCompositeOperation = 'destination-out'; q.lineWidth = 3; q.beginPath(); for (const L of [[P[4], P[2]], [P[0], M[0], P[3]], [P[1], M[1], P[3]], [[32, 10], M[0]], [[32, 10], M[1]]]) L.forEach((p, i) => i ? q.lineTo(...p) : q.moveTo(...p)); q.stroke();
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t;
  }
  function drawNotes(list, clip, w, h, d) {
    if (!list || !list.length) return; const V = [], one = Math.max(.015 * w, 17 * d);
    for (const o of list) {
      const T = [10, ...String(o.n).split('').map(Number)], [x0, y0] = clip(o.x, o.y, 0), y = y0 + 2 * o.rise;
      T.forEach((f, i) => {
        const e = one * o.size * (i ? 1 : .67), x = x0 + (i - (T.length - 1) / 2) * .73 * one * 2 / w, a = e / w, b = e / h;
        for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) V.push(x + (2 * p - 1) * a, y + (2 * q - 1) * b, (f + .02 + .96 * p) / 16, 1 - q, o.fade);
      });
    }
    if (!noteProg) { noteTex = noteStrip(); noteBuf = gl.createBuffer(); noteProg = compile('attribute vec2 aAt; attribute vec3 aUv; varying vec3 vUv; void main() { vUv = aUv; gl_Position = vec4(aAt, 0.0, 1.0); }', 'precision mediump float; varying vec3 vUv; uniform sampler2D uPic; void main() { gl_FragColor = vec4(1.0, 0.5, 0.5, texture2D(uPic, vUv.xy).a * vUv.z); }'); }
    gl.useProgram(noteProg); gl.uniform1i(loc(noteProg, 'uPic'), 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, noteTex); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.bindBuffer(gl.ARRAY_BUFFER, noteBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW); const at = ['aAt', 'aUv'].map(n => gl.getAttribLocation(noteProg, n)); at.forEach((l, k) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2 + k, gl.FLOAT, false, 20, k * 8); });
    gl.drawArrays(gl.TRIANGLES, 0, V.length / 5); at.forEach(l => gl.disableVertexAttribArray(l)); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.bindTexture(gl.TEXTURE_2D, atlasTex);
  }
  let barProg = null, barBuf = null;
  function drawBars(list, clip, uScale, small) {               // under the opponent in a duel, as in the game: its shield, light blue, and under it its gems, light red; larger on a small screen
    const V = [], box = (x, y, w, h, c) => { for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) V.push(x + i * w, y + j * h, ...c); }, k = small ? 1.5 : 1, w = 8.75 * k * uScale[0], h = .375 * k * uScale[1], ex = .04 * k * uScale[0], ey = .04 * k * uScale[1];
    for (const o of list) for (const [part, down, c] of [[o.shield, 0, [.5, 1, 1, .75]], [o.gems, .5, [1, .5, .5, .75]]]) {
      const [x, y] = clip(o.x, o.y - o.wide - 2.375 - down * k, 0); box(x - w / 2 - ex, y - h - ey, w + 2 * ex, h + 2 * ey, [.16, .17, .2, .8]); box(x - w / 2, y - h, w * Math.max(0, Math.min(1, part)), h, c);
    }
    if (!V.length) return;
    if (!barProg) { barProg = compile('attribute vec2 aClip; attribute vec4 aCol; varying vec4 vCol; void main() { vCol = aCol; gl_Position = vec4(aClip, 0.0, 1.0); }', 'precision mediump float; varying vec4 vCol; void main() { gl_FragColor = vCol; }'); barBuf = gl.createBuffer(); }
    gl.useProgram(barProg); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.bindBuffer(gl.ARRAY_BUFFER, barBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW);
    const at = ['aClip', 'aCol'].map(n => gl.getAttribLocation(barProg, n)); at.forEach((l, k) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2 + 2 * k, gl.FLOAT, false, 24, k * 8); });
    gl.drawArrays(gl.TRIANGLES, 0, V.length / 6); at.forEach(l => gl.disableVertexAttribArray(l)); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
  }
  const turnOver = (t, a) => {                                 // a rock turns about a slanted axis
    const c = Math.cos(t), s = Math.sin(t), ca = Math.cos(a), sa = Math.sin(a);
    return [ca, sa, 0, -sa * c, ca * c, s, sa * s, -ca * s, c];
  };
  // Asteroids: bare facets of a mauve grey under the same light as the ships (from the upper left), nearly black where it does not reach; the hits of shots light them up in orange
  let rockProg = null;
  function drawRocks(list, S) {
    if (!list.length) return;
    if (!rockProg) rockProg = compile(`attribute vec3 aPos; attribute vec3 aNor; uniform mat3 uRot; uniform vec3 uMid; uniform vec2 uScale; uniform vec2 uPan; uniform float uDepth; uniform float uPers; uniform float uK; varying vec3 vNor; varying vec3 vAt;
      void main() { vec3 p = uRot * (aPos - uMid); vNor = uRot * aNor; vAt = p * uK; float w = 1.0 - uPers * p.z; gl_Position = vec4(p.x * uScale.x + uPan.x * w, p.y * uScale.y + uPan.y * w, -p.z * uDepth * w, w); }`,
      `#ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      varying vec3 vNor; varying vec3 vAt; uniform vec3 uLight; uniform vec4 uHit[8]; uniform float uHigh;                       // vAt and uHit: map units from the middle of the view; uHit.w: how strong
      void main() { vec3 n = normalize(vNor); if (dot(n, vec3(0.0, 0.0, uHigh) - vAt) < 0.0) n = -n;                  // the side that faces the camera
        float sun = max(dot(n, uLight), 0.0); vec3 c = vec3(0.36, 0.31, 0.33) * sun * sun + vec3(0.016, 0.014, 0.018);
        for (int i = 0; i < 8; i++) { vec3 l = uHit[i].xyz - vAt; float d2 = dot(l, l); c += vec3(1.5, 0.68, 0.22) * uHit[i].w * (0.08 + 0.92 * max(dot(n, l) / sqrt(d2 + 0.01), 0.0)) / (1.0 + d2 / 14.0); }
        gl_FragColor = vec4(c, 1.0); }`);
    gl.useProgram(rockProg); gl.uniform3f(loc(rockProg, 'uLight'), LIGHT[0] / LL, LIGHT[1] / LL, LIGHT[2] / LL); gl.uniform1f(loc(rockProg, 'uHigh'), S.high);
    const hits = new Float32Array(32); S.lights.slice(0, 8).forEach((l, k) => hits.set([l[0] - S.x, l[1] - S.y, l[2], l[3]], k * 4)); gl.uniform4fv(loc(rockProg, 'uHit'), hits);
    const at = ['aPos', 'aNor'].map(n => gl.getAttribLocation(rockProg, n)); at.forEach(l => gl.enableVertexAttribArray(l));
    for (const { o, v, b } of list) {
      setView(rockProg, v); gl.uniform1f(loc(rockProg, 'uK'), o.k); [b.pos, b.nor].forEach((x, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.vertexAttribPointer(at[k], 3, gl.FLOAT, false, 0, 0); });
      gl.drawArrays(gl.TRIANGLES, 0, b.n);
    }
    at.forEach(l => gl.disableVertexAttribArray(l));
  }
  let sparkProg = null, sparkBuf = null;
  function drawSparks(S, clip, uScale) {                       // sparks and flashes of hits: soft round spots of added light
    if (!sparkProg) {
      sparkProg = compile('attribute vec2 aClip; attribute vec2 aUv; attribute vec3 aCol; varying vec2 vUv; varying vec3 vCol; void main() { vUv = aUv; vCol = aCol; gl_Position = vec4(aClip, 0.0, 1.0); }',
        'precision mediump float; varying vec2 vUv; varying vec3 vCol; void main() { float a = max(0.0, 1.0 - dot(vUv, vUv)); gl_FragColor = vec4(vCol * a * a, 0.0); }');
      sparkBuf = gl.createBuffer();
    }
    const V = [], P = S.sparks;
    for (let i = 0; i < P.length; i += 7) { const [x, y] = clip(P[i], P[i + 1], P[i + 2]), rx = P[i + 3] * uScale[0], ry = P[i + 3] * uScale[1]; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) V.push(x + u * rx, y + v * ry, u, v, P[i + 4], P[i + 5], P[i + 6]); }
    gl.useProgram(sparkProg); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW);
    const at = ['aClip', 'aUv', 'aCol'].map(n => gl.getAttribLocation(sparkProg, n)); at.forEach((l, k) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k < 2 ? 2 : 3, gl.FLOAT, false, 28, k * 8); });
    gl.drawArrays(gl.TRIANGLES, 0, V.length / 7);
    at.forEach(l => gl.disableVertexAttribArray(l)); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
  }
  let skyProg = null, skyBuf = null;
  function drawSky(S, clip, d) {                               // the background: stars at several depths and the 10 x 10 squares of the map
    if (!skyProg) {
      skyProg = compile('attribute vec2 aClip; attribute vec2 aLook; varying float vA; void main() { vA = aLook.y; gl_PointSize = aLook.x; gl_Position = vec4(aClip, 0.0, 1.0); }',
        'precision mediump float; varying float vA; void main() { gl_FragColor = vec4(vec3(0.78, 0.84, 0.95) * vA, vA); }');
      skyBuf = gl.createBuffer();
    }
    const V = [];
    for (const l of S.lines) { const a = clip(l[0], l[1], 0), b = clip(l[2], l[3], 0); V.push(a[0], a[1], 1, l[4], b[0], b[1], 1, l[4]); }
    const nl = V.length / 4;
    for (const p of S.dots) { const a = clip(p[0], p[1], p[2]); V.push(a[0], a[1], p[3] * d, p[4]); }
    gl.useProgram(skyProg); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW);
    const at = ['aClip', 'aLook'].map(n => gl.getAttribLocation(skyProg, n)); at.forEach((l, k) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 16, k * 8); });
    gl.drawArrays(gl.LINES, 0, nl); gl.drawArrays(gl.POINTS, nl, S.dots.length);
    at.forEach(l => gl.disableVertexAttribArray(l)); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
  }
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
