// Der Laden in 3D: rund 200 m² Erdgeschoss, Grafik im Obergeschoss, Hof mit Garagen.
// Maße in Metern. Eingang bei z = 0, nach hinten wird z kleiner.
import * as THREE from './three.module.min.js';
import { rund, walze, kugel, schlauch, verbinden, glatt, linie, karosserie, rad, krone } from './formen.js';
import { mensch, schwing, geraet } from './figuren.js';

const C = { white: 0xfafbff, wall: 0xe6ecfa, light: 0xb9cbf7, mid: 0x6f8ff0, blue: 0x1c3fb4, deep: 0x10246f, yellow: 0xffd52e, ink: 0x0b1540, skin: 0xe9b795, skin2: 0x9a6547, hair: 0x4a2c1c, blond: 0xd9a441 };
const css = n => '#' + n.toString(16).padStart(6, '0');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = v => v * v * (3 - 2 * v);
const lerp = (a, b, t) => a + (b - a) * t;
const PI = Math.PI;

// Laufweg: [Halt, Standort, Blickpunkt]. Station 2 (Digitalisierung) belegt die Halte 2 bis 6, Station 3 folgt auf 7.
const WALK = [
  [0, [9.5, 7.4, 17.5], [-2.0, 3.9, -1]],
  [0.4, [5.2, 4.2, 11.5], [0, 2.6, -2]],
  [0.72, [0.9, 1.9, 3.6], [-0.4, 1.6, -5]],
  [1, [1.3, 2.05, -0.5], [-1.3, 1.25, -5.4]],
  [2, [-1.7, 2.1, -1.5], [-5.2, 1.15, -2.1]],
  [3, [-2.7, 2.1, -3.0], [-5.8, 1.15, -3.8]],
  [4, [-2.5, 2.1, -3.5], [-5.6, 2.05, -4.2]],
  [5, [-2.1, 2.3, -3.5], [-5.5, 1.6, -5.2]],
  [6, [-3.2, 2.3, -4.35], [-4.95, 1.75, -6.6]],
  [7, [1.0, 2.15, -1.7], [5.3, 1.15, -4.7]],
  [7.5, [2.3, 1.9, -6.2], [1.0, 1.5, -12]],
  [8, [2.9, 2.5, -8.7], [-2.2, 1.0, -13]],
  [8.35, [2.9, 2.0, -13], [2.4, 1.5, -20]],
  [8.65, [3.0, 2.0, -17], [1.5, 1.3, -25]],
  [9, [5.6, 3.1, -18.4], [-0.4, 0.9, -26.5]],
  [9.35, [9.2, 6.6, -20.5], [-3, 2.5, -19]],
  [9.7, [7.5, 8.2, -14.5], [-1.5, 4.2, -7]],
  [10, [3.6, 6.1, -9.6], [-1.6, 4.35, -3.6]],
];

export function createWorld(canvas, { still = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: still });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xf4f7ff, 38, 95);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 160);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xc3cff2, 1.0));
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.75);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  // Umgebungslicht: ein kleiner weißer Raum mit Leuchtflächen, der sich in Lack, Glas und Kacheln spiegelt
  {
    const raum = new THREE.Scene(), hell = (w, h, x, y, z, k, rx = 0, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 1.02), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); raum.add(m); };
    const kiste = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20, 1, 8, 1), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true })), y = kiste.geometry.attributes.position, c = []; for (let i = 0; i < y.count; i++) { const k = clamp(y.getY(i) / 10 + 0.5); c.push(lerp(0.42, 0.86, k), lerp(0.47, 0.9, k), lerp(0.62, 1, k)); } kiste.geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); raum.add(kiste);
    for (const x of [-5, 0, 5]) hell(1.6, 13, x, 4.9, 0, 5, PI / 2); hell(6, 3, 0, 2.2, 9.9, 3); hell(3, 4, 9.9, 1.5, 3, 2.2, 0, PI / 2); hell(3, 4, -9.9, 1.5, -4, 2.2, 0, PI / 2);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(raum, 0.03).texture; scene.environmentIntensity = 0.62; pm.dispose();
  }

  // ---------- Bausteine ----------
  const mats = {};
  for (const k in C) mats[k] = new THREE.MeshStandardMaterial({ color: C[k], roughness: { white: 0.38, wall: 0.95, hair: 0.8, skin: 0.7, skin2: 0.7 }[k] ?? 0.46 });
  const bunt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }), laub = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), teil = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfe0ff, transparent: true, opacity: 0.24, roughness: 0.04, envMapIntensity: 2.4, depthWrite: false });
  const M = m => (typeof m === 'string' ? mats[m] : m);
  function add(parent, geo, mat, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geo, M(mat)); mesh.position.set(x, y, z);
    mesh.castShadow = mat !== glass; mesh.receiveShadow = true;
    parent.add(mesh); return mesh;
  }
  // Quader, y ist die Unterkante
  // Kanten sind weich gerundet, außer bei Häusern (userData.kante gibt den größten Radius vor)
  const kante = p => { for (; p; p = p.parent) if (p.userData.kante !== undefined) return p.userData.kante; return 0.06; };
  const box = (p, w, h, d, m, x, y, z) => { const k = Math.min(kante(p), 0.1 * Math.min(w, h, d) + 0.008, 0.4 * Math.min(w, h, d)); return add(p, k ? rund(w, h, d, k, k > 0.03 ? 2 : 1) : new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z); };
  const cyl = (p, r, h, m, x, y, z, seg = 24) => add(p, r > 0.045 ? walze(r, h, Math.max(seg, 24)) : new THREE.CylinderGeometry(r, r, h, Math.min(seg, 12)), m, x, y, z);
  const group = (x, z, ry = 0, y = 0, parent = scene) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; };
  function tex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  const printed = (w, h, draw, extra = {}) => new THREE.MeshStandardMaterial({ map: tex(w, h, draw), roughness: 0.6, ...extra });
  const lit = (w, h, draw, extra = {}) => new THREE.MeshBasicMaterial({ map: tex(w, h, draw), toneMapped: false, ...extra });
  const font = (g, size, weight = 800) => { g.font = `${weight} ${size}px Archivo, Arial, sans-serif`; };
  const fill = (g, c, ...r) => { g.fillStyle = typeof c === 'number' ? css(c) : c; g.fillRect(...r); };
  const disc = (g, c, x, y, r) => { g.fillStyle = css(c); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  // Fläche mit Drehung [x, y, z]; ohne Drehung zeigt sie nach vorn (+z)
  function sheet(p, w, h, mat, x, y, z, rot = [0, 0, 0]) {
    const m = add(p, new THREE.PlaneGeometry(w, h), mat, x, y, z, false); m.rotation.set(...rot); m.castShadow = false; M(mat).side = THREE.DoubleSide; return m;
  }
  const FLAT = [-PI / 2, 0, 0];
  const acts = []; const on = (s, fn) => acts.push([s, fn]);
  // Weicher Bodenschatten unter Figuren und Autos
  const fleckMat = new THREE.MeshBasicMaterial({ map: tex(128, 128, (g, w) => { const a = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); a.addColorStop(0, 'rgba(11,21,64,.55)'); a.addColorStop(0.45, 'rgba(11,21,64,.3)'); a.addColorStop(1, 'rgba(11,21,64,0)'); g.fillStyle = a; g.fillRect(0, 0, w, w); }), transparent: true, depthWrite: false, toneMapped: false }); fleckMat.userData.fest = true;
  const fleck = (p, w, d, y = 0.036) => { const m = sheet(p, w, d, fleckMat, 0, y, 0, FLAT); m.receiveShadow = false; m.userData.fleck = true; return m; };
  let nr = 0; const HOSEN = [0x24305c, 0x33426f, 0x1b2342, 0x55617f];
  function person(p, x, z, { shirt = 'blue', ry = 0, y = 0, hair = 'hair', long = false, skin = 'skin', sit = false, pose = 'arbeit' } = {}) {
    const g = group(x, z, ry, y, p), i = nr++, m = mensch({ art: long ? 'frau' : 'mann', shirt: C[shirt], hair: C[hair], skin: C[skin], hose: HOSEN[i % 4], haltung: sit ? 'sitz' : pose, bunt });
    m.mesh.userData.live = true; g.add(m.mesh); if (sit) m.mesh.position.set(0, -0.33, -0.02); else fleck(g, 0.95, 0.8);
    g.userData.mensch = m;
    on(0, (n, t) => { m.B.kopf.rotation.set(0.05 + 0.035 * Math.sin(t * 0.8 + i * 1.7), 0.16 * Math.sin(t * 0.43 + i * 2.1), 0.02 * Math.sin(t * 0.6 + i)); });
    return g;
  }

  scene.background = tex(4, 512, (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#b9d0fb'); a.addColorStop(0.5, '#f4f7ff'); g.fillStyle = a; g.fillRect(0, 0, w, h); });
  // Schriftzug wie am Gebäude: REPRO gefüllt, TEC als Kontur
  function mark(g, x, y, size, a, b, max) { g.save(); g.translate(x, y); font(g, size, 900); const r = g.measureText('REPRO').width, all = r + g.measureText('TEC').width + size * 0.12; if (max && all > max) g.scale(max / all, 1); g.transform(1, 0, -0.2, 1, 0, 0); g.fillStyle = a; g.fillText('REPRO', 0, 0); g.strokeStyle = b; g.lineWidth = size * 0.045; g.lineJoin = 'round'; g.strokeText('TEC', r + size * 0.05, 0); g.restore(); }

  // ---------- Weiße Kacheln ----------
  const tileTex = tex(512, 512, (g, w) => {
    fill(g, '#ffffff', 0, 0, w, w);
    fill(g, '#f7f9ff', 0, 0, w / 2, w / 2); fill(g, '#f7f9ff', w / 2, w / 2, w / 2, w / 2);
    for (const p of [0, w / 2]) { fill(g, '#cbd6ee', p, 0, 5, w); fill(g, '#cbd6ee', 0, p, w, 5); }
  });
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping; tileTex.anisotropy = 16; tileTex.repeat.set(120, 120);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(192, 192), new THREE.MeshBasicMaterial({ map: tileTex, toneMapped: false })); ground.rotation.x = -PI / 2; scene.add(ground);
  const boden = { tSpiegel: { value: null }, mSpiegel: { value: new THREE.Matrix4() }, uSpiegel: { value: 0 }, tNah: { value: null }, tWeit: { value: null } }, FLUR = [-13, -33, 13, 3.4]; // Bereich für Kontaktschatten: x, z von, bis
  ground.material.onBeforeCompile = s => {
    Object.assign(s.uniforms, boden);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mSpiegel; varying vec4 vSp; varying vec3 vOrt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOrt = (modelMatrix * vec4(position, 1.)).xyz; vSp = mSpiegel * vec4(vOrt, 1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tSpiegel, tNah, tWeit; uniform float uSpiegel; varying vec4 vSp; varying vec3 vOrt;').replace('#include <map_fragment>', `#include <map_fragment>
      vec2 fl = vec2((vOrt.x - (${FLUR[0].toFixed(1)})) / ${(FLUR[2] - FLUR[0]).toFixed(1)}, (vOrt.z - (${FLUR[1].toFixed(1)})) / ${(FLUR[3] - FLUR[1]).toFixed(1)});
      if (uSpiegel > 0.) { vec2 q = vSp.xy / vSp.w; vec3 sp = min((textureLod(tSpiegel, q, 1.).rgb * .5 + textureLod(tSpiegel, q, 2.6).rgb * .5), vec3(1.)); vec3 zu = normalize(cameraPosition - vOrt); diffuseColor.rgb = mix(diffuseColor.rgb, sp, uSpiegel * (.1 + .55 * pow(1. - zu.y, 3.))); }
      if (all(greaterThan(fl, vec2(0.))) && all(lessThan(fl, vec2(1.)))) diffuseColor.rgb *= mix(vec3(1.), vec3(.3, .37, .62), clamp(texture2D(tNah, fl).r * .62 + texture2D(tWeit, fl).r * .42, 0., .85));`);
  };
  const shade = new THREE.Mesh(ground.geometry, new THREE.ShadowMaterial({ color: C.deep, opacity: 0.2 })); shade.rotation.x = -PI / 2; shade.position.y = 0.006; shade.receiveShadow = true; scene.add(shade);

  // Gelbe Leitlinie auf dem Boden
  {
    const curve = new THREE.CatmullRomCurve3([[1.0, 3.2], [0.9, 1.4], [0.8, -1.6], [1.4, -4], [2.25, -6.5], [2.4, -9], [2.7, -13], [2.8, -17], [1.6, -21.5], [-3, -23.2], [-9, -23]].map(p => new THREE.Vector3(p[0], 0.012, p[1])));
    const pos = [], uv = [], idx = [], N = 220, len = curve.getLength(), t = new THREE.Vector3();
    for (let i = 0; i <= N; i++) { const p = curve.getPointAt(i / N); curve.getTangentAt(i / N, t); const sx = -t.z * 0.22, sz = t.x * 0.22; pos.push(p.x - sx, p.y, p.z - sz, p.x + sx, p.y, p.z + sz); uv.push(0, i / N * len / 3, 1, i / N * len / 3); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const bt = tex(128, 870, (g, w, h) => { fill(g, C.yellow, 0, 0, w, h); g.translate(w / 2, h / 2); g.rotate(-PI / 2); g.fillStyle = css(C.blue); font(g, 84); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Reprotec', 0, 5); });
    bt.wrapS = bt.wrapT = THREE.RepeatWrapping; scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: bt, side: THREE.DoubleSide, toneMapped: false }))); scene.children.at(-1).userData.flach = true;
  }

  // ---------- Gebäude ----------
  const H = 3.2, house = group(0, 0); house.userData.kante = 0.022;
  const wall = (x1, z1, x2, z2, m = 'wall', h = H, y = 0, p = house) => add(p, new THREE.BoxGeometry(Math.abs(x2 - x1) + 0.16, h, Math.abs(z2 - z1) + 0.16), m, (x1 + x2) / 2, y + h / 2, (z1 + z2) / 2);
  wall(-6.5, 0, -6.5, -8); wall(-6.5, -8, -6.5, -16); wall(6.5, 0, 6.5, -8); wall(6.5, -8, 6.5, -16);
  wall(-6.5, -8, 1.35, -8, 'blue'); wall(3.35, -8, 6.5, -8, 'blue'); box(house, 2, 0.7, 0.16, 'blue', 2.35, 2.5, -8);
  wall(-6.5, -16, 1.1, -16); wall(4.7, -16, 6.5, -16); box(house, 3.6, 0.5, 0.4, 'blue', 2.9, 2.7, -16);
  // Schaufensterfront mit offener Tür
  for (const x of [-6.5, -3.6, -0.55, 2.35, 6.5]) box(house, 0.16, H, 0.2, 'blue', x, 0, 0);
  for (const [a, b] of [[-6.5, -3.6], [-3.6, -0.55], [2.35, 6.5]]) { box(house, b - a - 0.16, 0.45, 0.14, 'blue', (a + b) / 2, 0, 0); box(house, b - a - 0.16, 2.6, 0.04, glass, (a + b) / 2, 0.5, 0, false); }
  for (const [x, a] of [[-0.45, -1.15], [2.25, PI + 1.15]]) { const d = group(x, 0.1, a); box(d, 1.25, 2.6, 0.05, glass, 0.65, 0, 0); box(d, 0.05, 0.5, 0.12, 'yellow', 1.1, 0.9, 0, false); }
  // Schriftzug hinter der Kasse
  sheet(house, 3.9, 0.9, lit(800, 185, (g, w, h) => { mark(g, 30, 150, 150, '#fff', css(C.yellow), 740); }, { transparent: true }), -1.55, 2.6, -7.9);

  // Sockelleisten und Pflanzen
  for (const [x, z, w, d] of [[-6.4, -4, 0.05, 7.8], [6.4, -4, 0.05, 7.8], [-2.56, -7.9, 7.7, 0.05], [4.94, -7.9, 3.0, 0.05], [-6.4, -13.4, 0.05, 5], [6.4, -12, 0.05, 7.8]]) box(house, w, 0.11, d, 'white', x, 0, z);
  const gruen = [0x2f8f5b, 0x3fa56a, 0x27784f];
  function pflanze(x, z, s = 1, p = scene) {
    const g = group(x, z, x, 0, p), l = []; g.scale.setScalar(s); add(g, glatt(new THREE.LatheGeometry([[0, 0], [0.17, 0], [0.2, 0.03], [0.26, 0.4], [0.25, 0.43], [0.22, 0.42], [0.21, 0.36], [0, 0.36]].map(a => new THREE.Vector2(...a)), 28), 0.6), 'yellow').material.side = THREE.DoubleSide;
    for (let i = 0; i < 13; i++) { const a = i * 2.4, w = 0.12 + (i % 4) * 0.1, h = 1.25 - (i % 4) * 0.17, c = Math.cos(a), q = Math.sin(a); l.push([schlauch([[c * 0.05, 0.34, q * 0.05, 0.012, 0.01], [c * w * 0.5, 0.34 + h * 0.4, q * w * 0.5, 0.055, 0.008], [c * w * 1.3, 0.34 + h * 0.75, q * w * 1.3, 0.062, 0.008], [c * w * 2.5, 0.34 + h * 0.93, q * w * 2.5, 0.008, 0.004]], 10, 16, [c, 0.35, q]), gruen[i % 3]]); }
    add(g, verbinden(l), bunt); return g;
  }
  pflanze(3.75, -7.5, 1.05); pflanze(-0.98, -0.5, 0.8);

  // Ordner als Baustein
  const spineTex = {}; const spine = m => (spineTex[m] ||= printed(80, 320, (g, w, h) => { fill(g, C[m], 0, 0, w, h); fill(g, '#fff', 14, 40, 52, 110); fill(g, C.ink, 22, 60, 36, 8); fill(g, C.ink, 22, 78, 28, 8); disc(g, C.ink, 40, 250, 15); }));
  function binder(p, x, y, z, m, ry = 0) { const f = group(x, z, ry, y, p); box(f, 0.09, 0.34, 0.3, m, 0, 0, 0); sheet(f, 0.088, 0.335, spine(m), 0, 0.17, 0.153); return f; }
  const page = printed(200, 283, (g, w, h) => { fill(g, '#fff', 0, 0, w, h); fill(g, C.blue, 24, 28, 110, 16); for (let i = 0; i < 11; i++) fill(g, C.ink, 24, 62 + i * 17, 152 - (i % 4 === 3 ? 60 : 0), 6); });

  // ---------- 1 Kasse und Kopien ----------
  {
    const g = group(-1.45, -5.1);
    box(g, 2.9, 1.0, 0.75, 'yellow', 0, 0, 0); box(g, 3.05, 0.07, 0.9, 'white', 0, 1.0, 0);
    box(g, 0.75, 1.0, 1.7, 'yellow', -1.1, 0, -1.2); box(g, 0.9, 0.07, 1.7, 'white', -1.1, 1.0, -1.25);
    sheet(g, 1.5, 0.5, lit(420, 140, (q, w, h) => { fill(q, C.yellow, 0, 0, w, h); q.fillStyle = css(C.blue); font(q, 110); q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('Kasse', w / 2, h / 2 + 6); }), 0.15, 0.55, 0.385);
    // Kassensystem und Kartengerät
    box(g, 0.42, 0.1, 0.36, 'ink', 0.55, 1.07, -0.05); const mon = box(g, 0.5, 0.34, 0.04, 'ink', 0.55, 1.2, -0.1); mon.rotation.x = 0.25; box(g, 0.13, 0.05, 0.22, 'deep', 1.05, 1.07, 0.15); box(g, 0.34, 0.22, 0.02, 'white', 1.2, 1.07, -0.25);
    person(g, 0.35, -0.75, { shirt: 'blue', hair: 'blond', long: true });
    // Kundschaft mit Aktenordner
    const k = person(g, -0.55, 1.05, { shirt: 'light', ry: PI - 0.2, hair: 'hair' }); const bk = binder(k, 0, 0.95, 0.42, 'yellow', PI / 2); bk.rotation.z = 0; binder(k, 0, 1.0, 0.32, 'mid', PI / 2);
    // Regal mit Papier
    const r = group(-2.55, -7.6); r.scale.x = 0.85; for (let i = 0; i < 5; i++) box(r, 2.6, 0.04, 0.5, 'white', 0, 0.12 + i * 0.48, 0); for (const x of [-1.3, 1.3]) box(r, 0.05, 2.1, 0.5, 'white', x, 0, 0);
    ['light', 'yellow', 'white', 'mid'].forEach((m, i) => { for (let j = 0; j < 7; j++) box(r, 0.3, 0.16 + ((i * 3 + j * 5) % 4) * 0.055, 0.36, (i + j) % 3 ? m : 'white', -1.08 + j * 0.36, 0.16 + i * 0.48, 0); });
    // Selbstbedienungskopierer
    const c = group(0.62, -7.3, 0.12); add(c, ...geraet('kopierer'));
    // Prospektständer
    const st = group(3.6, -0.55, 0.2); box(st, 0.6, 1.5, 0.1, 'white', 0, 0.1, -0.05).rotation.x = -0.12; for (let i = 0; i < 3; i++) for (const x of [-0.15, 0.15]) box(st, 0.22, 0.32, 0.04, ['yellow', 'blue', 'mid'][(i + (x > 0)) % 3], x, 0.3 + i * 0.44, 0.09 - i * 0.05);
  }

  // ---------- 2 Digitalisierung: vom Ordner zur Antwort ----------
  // Der Ablauf hängt am Scrollen: u läuft von 0 bis 5, je Schritt eine Einheit
  // 0 Übergabe, 1 Scan, 2 Texterkennung, 3 Datenbank, 4 KI
  {
    box(house, 0.03, H, 7.8, 'deep', -6.4, 0, -4, false);
    const g = group(0, 0), part = (u, k, a = 0, b = 1) => smooth(clamp((u - k - a) / (b - a)));
    const glow = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
    // Annahmetisch, Archivkartons
    box(g, 1.1, 0.86, 0.8, 'yellow', -4.9, 0, -1.9); box(g, 1.25, 0.06, 0.95, 'white', -4.9, 0.86, -1.9);
    for (let j = 0; j < 3; j++) { box(g, 0.62, 0.36, 0.44, 'light', -6.0, j * 0.38, -0.75 - (j % 2) * 0.05); if (j === 2) for (let i = 0; i < 5; i++) binder(g, -6.22 + i * 0.11, j * 0.38 + 0.08, -0.72, ['blue', 'yellow', 'mid'][i % 3]); }
    const guest = person(g, -4.0, -0.75, { shirt: 'light', hair: 'hair', ry: PI }), staff = person(g, -4.9, -2.85, { shirt: 'yellow', hair: 'hair', skin: 'skin2' });
    const folder = binder(g, 0, 0, 0, 'yellow', PI / 2); folder.scale.setScalar(1.45);
    // Tisch mit Scanner
    box(g, 1.0, 0.08, 2.3, 'white', -5.85, 0.78, -3.95); for (const z of [-2.9, -5.0]) box(g, 0.85, 0.78, 0.08, 'light', -5.85, 0, z);
    for (let i = 0; i < 3; i++) binder(g, -5.95, 0.86, -2.92 - i * 0.12, ['mid', 'blue', 'mid'][i], PI / 2);
    const s = group(-5.85, -4.1, PI / 2, 0.86, g); box(s, 1.05, 0.34, 0.6, 'white', 0, 0, 0); box(s, 1.07, 0.09, 0.62, 'yellow', 0, 0.34, 0); box(s, 0.6, 0.03, 0.5, 'light', 0, 0.5, -0.32).rotation.x = 0.75; box(s, 0.6, 0.03, 0.4, 'light', 0, 0.02, 0.42);
    const beam = box(s, 0.86, 0.03, 0.02, glow(0x59b7ff), 0, 0.2, 0.305, false);
    // Blätter: aus dem Ordner, durch den Scanner, als Bild wieder heraus
    const scanned = printed(200, 283, (q, w, h) => { fill(q, '#dff0ff', 0, 0, w, h); fill(q, '#2f7bff', 24, 28, 110, 16); for (let i = 0; i < 11; i++) fill(q, '#7fb2ff', 24, 62 + i * 17, 152 - (i % 4 === 3 ? 60 : 0), 6); });
    const leafs = []; for (let i = 0; i < 9; i++) { const f = group(0, 0, 0, 0, g); f.a = sheet(f, 0.34, 0.48, page, 0, 0, 0); f.b = sheet(f, 0.34, 0.48, scanned, 0, 0, 0); leafs.push(f); }
    // Große Seite für die Texterkennung
    const pc = document.createElement('canvas'); pc.width = 720; pc.height = 960; const q = pc.getContext('2d'), pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = 8;
    const FIELDS = [['Wartungsvertrag', 60, 70, 470, 84, 58, 'Vertrag'], ['Heizungsanlage', 60, 290, 360, 62, 42, 'Heizung'], ['31. März 2027', 60, 520, 330, 62, 42, '31.03.2027'], ['480 € im Jahr', 60, 750, 330, 62, 42, '480 €']];
    let oldP = -1; const paintPage = k => { const n = Math.round(k * 80); if (n === oldP) return; oldP = n; const line = 960 * k;
      fill(q, '#ffffff', 0, 0, 720, 960);
      for (const [label, y] of [['Gegenstand', 270], ['Laufzeit bis', 500], ['Vergütung', 730]]) { q.fillStyle = '#5d6a92'; font(q, 28, 600); q.fillText(label, 60, y); }
      for (const y of [180, 206, 380, 406, 432, 610, 636, 662, 840, 866, 892]) fill(q, y < line ? '#b9cbf7' : '#d5d9e4', 60, y, 560 - (y * 7 % 190), 10);
      for (const [t, x, y, w, h, size] of FIELDS) { if (y + h < line) { fill(q, C.yellow, x - 14, y, w + 28, h); } q.fillStyle = y + h < line ? css(C.ink) : '#7c849c'; font(q, size, 750); q.fillText(t, x, y + h * 0.72, w); }
      if (k > 0.01 && k < 0.99) { fill(q, 'rgba(47,123,255,.16)', 0, 0, 720, line); fill(q, '#2f7bff', 0, line - 7, 720, 14); } pt.needsUpdate = true; };
    paintPage(0); const PX = -5.2, PY = 2.02, PZ = -4.1, pw = 1.02, ph = 1.36, big = group(PX, PZ, PI / 2, PY, g); box(big, pw + 0.08, ph + 0.08, 0.03, 'blue', 0, -ph / 2 - 0.04, -0.03, false); sheet(big, pw, ph, new THREE.MeshBasicMaterial({ map: pt, toneMapped: false }), 0, 0, 0);
    // Datenbank: vier Ebenen, die sich füllen
    const DX = -5.68, DZ = -5.8, off = new THREE.Color(0x3d5bc4), full = new THREE.Color(0xffffff); cyl(g, 0.76, 0.1, 'ink', DX, 0.05, DZ, 40, true); cyl(g, 0.5, 1.7, 'yellow', DX, 0.95, DZ, 32); const disks = [];
    for (let i = 0; i < 4; i++) { const m = new THREE.MeshStandardMaterial({ color: 0x3d5bc4, roughness: 0.3 }); cyl(g, 0.66, 0.33, m, DX, 0.34 + i * 0.45, DZ, 48, true); const led = []; if (i !== 2) for (let j = 0; j < 4; j++) { const a = 0.7 + j * 0.15; const l = add(g, new THREE.SphereGeometry(0.03, 10, 8), glow(C.blue), DX + Math.sin(a) * 0.665, 0.34 + i * 0.45, DZ + Math.cos(a) * 0.665, false); l.castShadow = false; led.push(l); } disks.push([m, led]); }
    // Beschriftung rund um die dritte Ebene
    add(g, new THREE.CylinderGeometry(0.67, 0.67, 0.25, 32, 1, true, 0, 1.75), lit(1000, 214, (c, w, h) => { fill(c, C.deep, 0, 0, w, h); c.fillStyle = '#fff'; font(c, 164); c.textAlign = 'center'; c.fillText('Datenbank', w / 2, 164); }), DX, 1.24, DZ, false).rotation.y = 0.98 - 0.875;
    // Erkannte Angaben als Kärtchen
    const chips = FIELDS.map(([, x, y, w, h, , t], i) => { const c = group(0, 0, PI / 2, 0, g); box(c, 0.62, 0.2, 0.03, 'yellow', 0, -0.1, -0.02, false); sheet(c, 0.62, 0.2, lit(372, 120, (k, W2, H2) => { fill(k, C.yellow, 0, 0, W2, H2); k.fillStyle = css(C.ink); font(k, 62); k.textAlign = 'center'; k.fillText(t, W2 / 2, 82, 340); }), 0, 0, 0); c.from = [PX + 0.06, PY + ph / 2 - (y + h / 2) / 960 * ph, PZ + pw / 2 - (x + w / 2) / 720 * pw]; c.i = i; return c; });
    const bits = (n, m) => Array.from({ length: n }, () => { const b = add(g, rund(0.08, 0.08, 0.08, 0.022), m, 0, 0, 0, false); b.castShadow = false; return b; });
    const inflow = bits(16, glow(0x59b7ff)), answer = bits(12, glow(C.yellow));
    // Bildschirm der KI
    const kc = document.createElement('canvas'); kc.width = 1080; kc.height = 680; const c = kc.getContext('2d'), kt = new THREE.CanvasTexture(kc); kt.colorSpace = THREE.SRGBColorSpace; kt.anisotropy = 8;
    const ASK = ['Wann endet der Wartungs-', 'vertrag für die Heizung?'], bubble = (col, x, y, w, h) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, 26); c.fill(); };
    let oldK = -1; const paintAI = k => { const n = Math.round(k * 100); if (n === oldK) return; oldK = n;
      fill(c, '#ffffff', 0, 0, 1080, 680); fill(c, C.blue, 0, 0, 1080, 104); c.fillStyle = '#fff'; font(c, 54); c.fillText('Ihre KI', 44, 72);
      const typed = Math.round(clamp(k / 0.3) * 48); bubble('#e4eafa', 190, 138, 846, 176); c.fillStyle = css(k > 0 ? C.ink : 0x5d6a92); font(c, 56, 650); if (k <= 0) c.fillText('Frage stellen …', 230, 244); else { c.fillText(ASK[0].slice(0, typed), 230, 212, 770); c.fillText(ASK[1].slice(0, Math.max(0, typed - 24)), 230, 280, 770); }
      if (k > 0.34 && k < 0.62) for (let i = 0; i < 3; i++) disc(c, C.blue, 90 + i * 52, 420, 13 + (Math.floor(k * 40) % 3 === i ? 6 : 0));
      if (k >= 0.62) { bubble(css(C.blue), 44, 350, 760, 160); c.fillStyle = '#fff'; font(c, 78); c.fillText('Am 31. März 2027.', 84, 458, 690); }
      if (k >= 0.74) { bubble(css(C.yellow), 44, 540, 760, 96); c.fillStyle = css(C.ink); font(c, 46, 650); c.fillText('Quelle: Verträge.pdf, Seite 4', 84, 604, 690); } kt.needsUpdate = true; };
    paintAI(0); const AX = -4.85, AZ = -7.4, ai = group(AX, AZ, 0.36, 0, g); box(ai, 0.1, 1.2, 0.1, 'ink', 0, 0, -0.08, false); box(ai, 0.8, 0.05, 0.5, 'ink', 0, 0, -0.08, false); box(ai, 2.24, 1.44, 0.07, 'ink', 0, 1.3, -0.045); sheet(ai, 2.14, 1.347, new THREE.MeshBasicMaterial({ map: kt, toneMapped: false }), 0, 2.02, 0);
    const arc = (o, a, b, k, up) => o.position.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k) + Math.sin(k * PI) * up, lerp(a[2], b[2], k));
    on(2, (n, t, pos, u) => {
      // Übergabe
      const come = part(u, 0, 0, 0.35), give = part(u, 0, 0.38, 0.62), take = part(u, 0, 0.66, 0.9), aside = part(u, 1, -0.05, 0.12), leave = part(u, 1, 0.1, 0.6);
      guest.position.set(lerp(-4.0, -4.9, come) + leave * 0.5, 0.03 * Math.abs(Math.sin(come * 12)), lerp(-0.75, -1.02, come) + leave * 0.35); guest.rotation.y = PI + (1 - come) * 0.6;
      staff.rotation.y = lerp(0, PI - 0.5, aside); staff.position.z = lerp(-2.78, -2.85, aside); staff.position.x = lerp(-4.9, -5.0, aside);
      folder.position.set(guest.position.x, 0.92, guest.position.z - 0.44); folder.rotation.y = PI / 2;
      if (give > 0) { folder.position.set(-4.9, lerp(0.92, 0.93, give) + Math.sin(give * PI) * 0.18, lerp(-1.46, -1.9, give)); }
      if (take > 0) folder.position.set(-4.9, lerp(0.94, 1.02, take) + Math.sin(take * PI) * 0.12, lerp(-1.9, -2.36, take));
      if (aside > 0) folder.position.set(lerp(-4.9, -5.6, aside), lerp(1.02, 0.86, aside) + Math.sin(aside * PI) * 0.4, lerp(-2.36, -3.36, aside));
      // Scan
      const running = u > 1.1 && u < 3; beam.visible = running; beam.scale.x = 0.75 + 0.25 * Math.sin(t * 5);
      leafs.forEach((f, i) => { const k = clamp((u - 1.12 - i * 0.075) / 0.3); f.visible = k > 0 && u < 2.12; if (!f.visible) return; const inn = k < 0.6; f.a.visible = inn; f.b.visible = !inn;
        if (inn) { const v = k / 0.6; arc(f, [-5.6, 1.25, -3.36], [-6.05, 1.62, -4.1], smooth(v), 0.55); f.rotation.set(-0.5 * v, PI / 2 * 1, Math.sin(v * PI) * 0.4); }
        else { const v = smooth((k - 0.6) / 0.4); f.position.set(lerp(-5.75, -5.36, v), 0.92 + i * 0.012, -4.1 + (i % 2 ? 0.02 : -0.02)); f.rotation.set(-PI / 2, 0, PI / 2); } });
      // Texterkennung
      const rise = part(u, 1, 0.93, 1.2), gone = part(u, 3, 0.6, 0.9); big.visible = rise > 0 && gone < 1; big.scale.setScalar(Math.max(0.01, rise * (1 - gone * 0.99))); big.position.set(lerp(-5.4, PX, rise) + Math.sin(gone * PI) * 0.6, lerp(1.0, PY, rise) + Math.sin(t * 1.3) * 0.012, lerp(PZ, DZ, gone)); paintPage(clamp((u - 2.2) / 0.55));
      // Datenbank
      let filled = 0; chips.forEach(ch => { const k = part(u, 3, 0.05 + ch.i * 0.1, 0.4 + ch.i * 0.1); ch.visible = u > 2.98 && k < 1; arc(ch, ch.from, [DX, 0.5 + ch.i * 0.45, DZ], k, 0.35); ch.position.x += Math.sin(k * PI) * 0.75; ch.scale.setScalar(k > 0.8 ? 1 - (k - 0.8) * 4 : 1); ch.rotation.y = PI / 2 - k * 0.5; });
      disks.forEach(([m, led], i) => { const k = part(u, 3, 0.36 + i * 0.1, 0.46 + i * 0.1); filled += k; m.color.lerpColors(off, full, k); led.forEach((l, j) => { l.visible = k > 0.5 && Math.sin(t * (2 + j) + i * 2.1) > -0.4; }); });
      inflow.forEach((b, i) => { const k = (t * 0.45 + i / inflow.length) % 1; b.visible = u > 3.35 && u < 4.05; if (b.visible) { arc(b, [-5.4, 1.15, -4.1], [DX, 1.9, DZ], k, 0.35 + (i % 3) * 0.1); b.position.x += ((i * 7) % 5 - 2) * 0.06; b.rotation.set(t + i, t * 0.7, 0); } });
      // KI fragt die Datenbank
      const a = clamp((u - 4.12) / 0.75); paintAI(a); answer.forEach((b, i) => { const k = (t * 0.5 + i / answer.length) % 1; b.visible = a > 0.3 && a < 0.98; if (b.visible) { arc(b, [DX, 1.75, DZ], [AX - 0.25, 1.85, AZ + 0.25], k, 0.4); b.position.y += Math.sin(i * 2.4) * 0.12; b.rotation.set(t + i, t, 0); } });
    });
  }

  // ---------- 3 Textildruck ----------
  {
    const g = group(5.2, -4.4);
    box(house, 0.03, H, 7.8, 'yellow', 6.4, 0, -4, false);
    const s = linie([[0, 2.34], [-0.45, 2.6], [-1.05, 2.42], [-1.9, 1.55], [-1.35, 1.05], [-1.0, 1.4], [-1.06, 0], [1.06, 0], [1.0, 1.4], [1.35, 1.05], [1.9, 1.55], [1.05, 2.42], [0.45, 2.6]], 0.2);
    const shirtGeo = glatt(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.11, bevelThickness: 0.12, bevelSegments: 4, curveSegments: 5 }).translate(0, 0, 0.05), 1.0);
    const decal = draw => printed(256, 300, (c, w, h) => { c.clearRect(0, 0, w, h); draw(c, w, h); }, { transparent: true });
    const num = (c, n, m) => { c.fillStyle = css(C[m]); font(c, 250); c.textAlign = 'center'; c.fillText(n, 128, 230); };
    const prints = [['white', c => { disc(c, C.blue, 128, 110, 70); fill(c, C.yellow, 40, 200, 176, 22); }], ['blue', c => num(c, '10', 'yellow')], ['light', c => { c.fillStyle = css(C.ink); font(c, 100); c.textAlign = 'center'; c.fillText('Abi', 128, 110); for (let i = 0; i < 6; i++) fill(c, C.ink, 48, 140 + i * 20, 160 - (i % 2) * 40, 7); }], ['deep', c => num(c, '7', 'white')], ['white', c => num(c, '4', 'blue')]].map(([m, d]) => [m, decal(d)]);
    // Kleiderstange an der Wand
    const rail = group(0.85, -0.4, -PI / 2, 0, g); const bar = cyl(rail, 0.025, 5.6, 'ink', 0, 2.35, 0, 12); bar.rotation.z = PI / 2; for (const x of [-2.75, 2.75]) cyl(rail, 0.025, 2.35, 'ink', x, 1.17, 0, 12);
    prints.forEach(([m, d], i) => { const h = group(-2.15 + i * 1.08, 0, 0, 2.35, rail); const b = add(h, shirtGeo, m, 0, -1.12, -0.03, false); b.scale.setScalar(0.38); cyl(h, 0.012, 0.2, 'ink', 0, -0.08, 0, 8); sheet(h, 0.55, 0.65, d, 0, -0.62, 0.085); on(3, (n, t) => { h.rotation.y = 0.12 * Math.sin(t * 0.9 + i); }); });
    // Transferpresse
    const p = group(-0.35, -0.5, -0.75, 0, g); box(p, 1.15, 0.85, 0.95, 'deep', 0, 0, 0); box(p, 1.05, 0.08, 0.88, 'light', 0, 0.85, 0);
    const ly = add(p, shirtGeo, 'white', 0, 0.95, 0.36, false); ly.rotation.x = -PI / 2; ly.scale.set(0.27, 0.27, 0.08); sheet(p, 0.34, 0.36, decal(c => { fill(c, C.blue, 20, 30, 216, 70); fill(c, C.yellow, 20, 120, 216, 70); fill(c, C.ink, 20, 210, 150, 40); }), 0, 0.99, 0.02, FLAT);
    box(p, 0.2, 0.85, 0.2, 'mid', 0, 0.85, -0.5); const arm = group(0, -0.45, 0, 1.5, p); box(arm, 1.0, 0.13, 0.8, 'yellow', 0, -0.05, 0.5); box(arm, 0.14, 0.09, 0.6, 'mid', 0, 0.08, 0.25); const hd = cyl(arm, 0.025, 0.6, 'ink', 0, 0.13, 0.86, 10); hd.rotation.z = PI / 2;
    on(3, (n, t) => { arm.rotation.x = lerp(-0.95, -0.02, smooth(clamp((Math.sin(t * 0.8) + 1) / 2 * 1.6 - 0.3))) ; arm.position.y = 1.18 + 0.12; });
    // Tisch mit gefalteten Shirts und Tassen
    const tb = group(-0.2, 2.1, 0, 0, g); box(tb, 1.5, 0.06, 0.8, 'white', 0, 0.78, 0); for (const x of [-0.65, 0.65]) box(tb, 0.06, 0.78, 0.7, 'light', x, 0, 0);
    for (const [x, z, m] of [[0.38, -0.2, 'yellow'], [0.58, 0.02, 'blue'], [0.36, 0.2, 'white']]) { cyl(tb, 0.055, 0.13, m, x, 0.905, z, 20); const h = add(tb, new THREE.TorusGeometry(0.035, 0.011, 8, 16), m, x + 0.06, 0.905, z, false); h.castShadow = false; }
    [['blue', 5], ['white', 7]].forEach(([m, n], i) => { for (let k = 0; k < n; k++) box(tb, 0.38, 0.055, 0.36, k % 2 ? 'white' : m, -0.45 + i * 0.45, 0.84 + k * 0.058, 0); });
    person(g, -1.0, -1.5, { shirt: 'blue', ry: 0.7, hair: 'hair' });
  }

  // ---------- 4 Druck und Plot ----------
  {
    // Großformatdrucker
    const g = group(-2.2, -14.0);
    // Druckbahn, die aus der Maschine über den Boden läuft
    const bahn = (w, pts) => { const k = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), geo = new THREE.PlaneGeometry(1, 1, 1, 24), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const v = k.getPointAt(0.5 - p.getY(i)); p.setXYZ(i, p.getX(i) * w, v.y, v.z); } geo.computeVertexNormals(); return geo; };
    add(g, ...geraet('drucker'));
    const art = tex(900, 620, (q, w, h) => { fill(q, C.blue, 0, 0, w, h); disc(q, C.yellow, 640, 250, 170); fill(q, C.light, 0, 430, w, 190); q.fillStyle = '#fff'; font(q, 170); q.fillText('Düren', 40, 230); fill(q, '#fff', 44, 280, 330, 24); fill(q, '#fff', 44, 325, 230, 24); });
    const am = new THREE.MeshStandardMaterial({ map: art, roughness: 0.85 }); add(g, bahn(2.9, [[0, 1.0, 0.42], [0, 0.93, 0.62], [0, 0.55, 0.86], [0, 0.16, 1.1], [0, 0.03, 1.45], [0, 0.025, 2.0]]), am).castShadow = false; am.side = THREE.DoubleSide;
    // A3-Produktionsdruck
    const a = group(-4.7, -10.6, 0.12); add(a, ...geraet('presse'));
    const poster = (n) => printed(420, 297, (q, w, h) => { if (n) { fill(q, C.yellow, 0, 0, w, h); disc(q, C.blue, 300, 130, 80); fill(q, C.ink, 26, 210, 200, 20); fill(q, C.ink, 26, 245, 140, 14); } else { fill(q, '#fff', 0, 0, w, h); fill(q, C.blue, 0, 0, 180, h); q.fillStyle = css(C.ink); font(q, 90); q.fillText('A3', 220, 130); fill(q, C.mid, 222, 165, 150, 14); fill(q, C.mid, 222, 195, 110, 14); } });
    const p3 = [poster(0), poster(1)]; const run = sheet(a, 0.42, 0.3, p3[0], 1.7, 0.9, 0, FLAT); for (let i = 0; i < 5; i++) box(a, 0.42, 0.012, 0.3, 'white', 1.52, 0.76 + i * 0.012, 0, false);
    on(4, (n, t) => { run.position.x = lerp(1.05, 1.52, smooth(clamp((t * 0.9) % 1 * 1.6))); run.position.y = 0.9 - ((t * 0.9) % 1) * 0.07; });
    // Schneidetisch mit A3-Drucken
    const tb = group(0.0, -10.9, -0.1); box(tb, 2.3, 0.09, 1.25, 'white', 0, 0.84, 0); for (const x of [-1, 1]) box(tb, 0.09, 0.84, 1.1, 'blue', x, 0, 0); [[-0.75, -0.25, 0, 0.1], [-0.2, 0.2, 1, -0.12], [0.35, -0.2, 0, 0.05], [0.8, 0.25, 1, 0.2]].forEach(([x, z, k, r], i) => { sheet(tb, 0.42, 0.3, p3[k], x, 0.95 + i * 0.002, z, [-PI / 2, 0, r]); }); box(tb, 0.9, 0.03, 0.06, 'yellow', 0.2, 0.94, 0.5);
    // Plotter mit Bauplan
    const pl = group(5.4, -11.6, -PI / 2); const pg = add(pl, ...geraet('drucker')); pg.scale.setScalar(0.6);
    sheet(pl, 1.4, 0.95, printed(700, 475, (q, w, h) => { fill(q, '#fff', 0, 0, w, h); q.strokeStyle = css(C.blue); q.lineWidth = 7; q.strokeRect(70, 60, 380, 280); q.beginPath(); q.moveTo(250, 60); q.lineTo(250, 220); q.moveTo(70, 220); q.lineTo(180, 220); q.moveTo(320, 220); q.lineTo(450, 220); q.stroke(); q.lineWidth = 3; q.strokeRect(490, 300, 180, 130); q.strokeRect(20, 20, 660, 435); }), -0.12, 0.42, 0.53, [-0.62, 0, 0]);
    // Rollenregal
    const rr = group(-6.05, -14.2, PI / 2); for (const x of [-0.9, 0.9]) box(rr, 0.08, 2.3, 0.6, 'blue', x, 0, 0); for (let i = 0; i < 5; i++) { const r = cyl(rr, 0.13, 2.1, ['yellow', 'white', 'mid', 'white', 'yellow'][i], 0, 0.3 + i * 0.44, 0.05, 20, true); r.rotation.z = PI / 2; }
    // Plakate an der Rückwand
    for (const [x, k] of [[-5.3, 1], [0.2, 0]]) sheet(house, 1.0, 0.7, p3[k], x, 2.35, -15.9);
    person(scene, 0.2, -12.1, { shirt: 'yellow', ry: 0.2, hair: 'hair' }); person(scene, -3.0, -9.6, { shirt: 'blue', ry: PI + 0.5, hair: 'blond' });
  }

  // Fahrzeuge mit gewölbter Karosserie, Scheiben, Leuchten und Felgen
  const lacke = {}, lack = f => { if (typeof f !== 'string') return Object.assign(f, { roughness: 0.22, side: THREE.DoubleSide }); return (lacke[f] ||= new THREE.MeshStandardMaterial({ color: mats[f].color, roughness: 0.2, envMapIntensity: 1.25, side: THREE.DoubleSide })); };
  const scheibe = new THREE.MeshStandardMaterial({ color: 0x18223f, roughness: 0.06, envMapIntensity: 1.7, side: THREE.DoubleSide });
  function wagen(p, art, farbe, breite) {
    const K = karosserie(art, breite), bus = art === 'bus', r = bus ? 0.36 : 0.33, achsen = bus ? [-1.62, 1.72] : [-1.32, 1.34], l = [], g = [], raeder = [], dunkel = '#1a2140';
    add(p, K.geo, lack(farbe)); fleck(p, bus ? 6 : 5, breite * 1.45, 0.045);
    for (const s of [1, -1]) {
      for (const x of achsen) { l.push([K.seite([[x - r * 1.2, r * 0.75], [x + r * 1.2, r * 0.75], [x + r * 1.2, r * 2.24], [x - r * 1.2, r * 2.24]], s, 0.013, 2.1), dunkel]); const w = add(p, rad(r, 0.2), teil, x, r, s * (K.Z(x, r) - 0.065)); raeder.push(w); }
      if (bus) g.push(K.seite([[1.02, 1.36], [1.98, 1.32], [1.5, 2.04], [1.02, 2.06]], s)); else g.push(K.seite([[-0.28, 1.0], [0.96, 1.0], [0.42, 1.36], [-0.28, 1.39]], s), K.seite([[-1.46, 1.04], [-0.35, 1.0], [-0.35, 1.39], [-0.98, 1.37]], s));
      for (const f of bus ? [[[0.94, 0.42], [0.94, 2.1]], [[-0.45, 0.42], [-0.45, 2.1]], [[-0.45, 1.2], [-2.4, 1.2]]] : [[[-0.31, 0.32], [-0.31, 0.98]], [[1.0, 0.72], [1.0, 0.98]], [[-1.46, 0.78], [-1.4, 1.02]]]) l.push([K.fuge(f, s), '#5d6a92']);
      l.push([K.seite(bus ? [[-1.15, 0.27], [1.28, 0.27], [1.28, 0.42], [-1.15, 0.42]] : [[-0.9, 0.24], [0.92, 0.24], [0.92, 0.34], [-0.9, 0.34]], s, 0.008), dunkel]);
      for (const [x, y] of bus ? [[1.12, 1.18], [-0.3, 1.12]] : [[-0.16, 0.86], [-1.16, 0.88]]) l.push([rund(0.17, 0.032, 0.03, 0.014).translate(x, y, s * (K.Z(x, y) + 0.012)), '#dfe4ee']);
      const mx = bus ? 1.98 : 0.86, my = bus ? 1.42 : 1.04; l.push([kugel(0.07, bus ? 0.15 : 0.075, 0.1, mx, my, s * (K.Z(mx, my) + 0.12), 12), dunkel]);
      const [a, b] = bus ? [11.35, 12.35] : [11.45, 12.55]; l.push([K.scheibe(a, b, s * 0.56, s * 0.97, 0.01), '#f6f9ff']); l.push([K.scheibe(...(bus ? [0.8, 1.7] : [1.9, 2.75]), s * 0.68, s * 0.98, 0.01), '#d23a4e']);
    }
    g.push(K.scheibe(...(bus ? [8.15, 9.8] : [8.2, 9.85]))); g.push(K.scheibe(...(bus ? [2.1, 2.9] : [4.2, 5.75])));
    l.push([K.scheibe(...(bus ? [12.5, 13.3] : [13.0, 13.8]), -0.62, 0.62, 0.022), dunkel], [K.scheibe(...(bus ? [12.75, 13.05] : [13.15, 13.55]), -0.26, 0.26, 0.034), '#ffffff'], [K.scheibe(...(bus ? [0.5, 0.75] : [1.0, 1.5]), -0.26, 0.26, 0.012), '#ffffff']);
    add(p, verbinden(l), Object.assign(teil, { side: THREE.DoubleSide })).castShadow = false; add(p, verbinden(g.map(x => [x, '#fff'])), scheibe).castShadow = false;
    return { ...K, raeder };
  }

  // ---------- 5 Hof mit Garagen ----------
  {
    const g = group(0, -30);
    wall(-12, -16, -11, -16, 'light', 1.6); wall(-11, -8.2, -11, -16, 'light', 1.6); wall(-12, -16, -12, -30, 'light', 1.6); wall(6.5, -16, 12, -16, 'light', 1.6); wall(12, -16, 12, -22, 'light', 1.6);
    // Garagenzeile
    const W = 4.1; box(g, W * 5 + 0.3, 0.3, 6, 'white', 0, 3.1, -3); box(g, W * 5 + 0.3, 0.6, 0.12, 'yellow', 0, 2.95, 0.05);
    sheet(g, 8, 0.52, lit(1200, 78, (q, w, h) => { fill(q, C.yellow, 0, 0, w, h); q.fillStyle = css(C.blue); font(q, 66); q.textBaseline = 'middle'; q.textAlign = 'center'; q.fillText('Fahrzeugfolierung', w / 2, h / 2 + 4); }), 0, 3.25, 0.125);
    for (let i = 0; i <= 5; i++) box(g, 0.22, 3.1, 6, 'white', -W * 2.5 + i * W, 0, -3); box(g, W * 5, 3.1, 0.15, 'wall', 0, 0, -5.9);
    const door = (i, open) => { const x = -W * 2 + i * W; const h = 2.85 * (1 - open); for (let k = 0; k < Math.floor(h / 0.36); k++) box(g, W - 0.3, 0.34, 0.08, 'blue', x, 2.85 - (k + 1) * 0.36, -0.12); };
    door(0, 0); door(1, 0.85); door(2, 0); door(3, 0.88); door(4, 0.4);
    // Transporter, die Folie wandert mit dem Scrollen
    const v = group(-1.6, 3.4, 0, 0, g); const wd = 1.95, bus = wagen(v, 'bus', 'white', wd), geo = bus.geo;
    const cut = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
    const skin = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: C.yellow, roughness: 0.2, envMapIntensity: 1.25, side: THREE.DoubleSide, clippingPlanes: [cut] })); skin.scale.set(1.0015, 1.0015, 1.004); v.add(skin);
    const side = printed(1000, 400, (q, w, h) => { q.clearRect(0, 0, w, h); q.fillStyle = css(C.blue); q.beginPath(); q.moveTo(0, h); q.lineTo(0, 300); q.lineTo(1000, 235); q.lineTo(1000, h); q.fill(); font(q, 150); q.fillText('Ihre Werbung', 30, 190, 640); }, { transparent: true, clippingPlanes: [cut] }); Object.assign(side, { side: THREE.DoubleSide, roughness: 0.25 }); add(v, bus.seite([[-2.4, 0.44], [2.3, 0.44], [2.3, 2.14], [-2.4, 2.14]], 1, 0.0075, 0), side).castShadow = false;
    const film = group(0, 0, 0, 0, g); const roll = cyl(film, 0.11, 2.0, 'yellow', 0, 1.35, 4.65); cyl(film, 0.04, 2.3, 'deep', 0, 1.35, 4.65); person(film, 0.5, 5.15, { shirt: 'blue', ry: PI + 0.5, hair: 'hair' });
    on(5, (n, t, pos) => { const k = pos < 0.5 || pos > 5 ? 1 : smooth(clamp((n - 0.3) / 0.68)), x = -1.6 + lerp(-2.75, 2.75, k); cut.constant = x; film.position.x = x; roll.rotation.y = -x * 6; });
    // Wagen in den Garagen und im Hof
    const c1 = group(-W, -2.8, PI / 2, 0, g); wagen(c1, 'pkw', 'mid', 1.74);
    const c2 = group(6.6, 3.2, -0.45, 0, g); const k2 = wagen(c2, 'pkw', 'blue', 1.74);
    const st = printed(600, 160, (q, w, h) => { q.clearRect(0, 0, w, h); mark(q, 30, 115, 100, '#fff', css(C.yellow), 540); }, { transparent: true }); Object.assign(st, { side: THREE.DoubleSide, roughness: 0.25 }); add(c2, k2.seite([[-1.0, 0.42], [0.95, 0.42], [0.95, 0.93], [-1.0, 0.93]], 1, 0.01, 0), st).castShadow = false;
    const c3 = group(W, -2.6, PI / 2, 0, g); wagen(c3, 'pkw', 'yellow', 1.74); 
    // Folienrollen und Wagen
    const ro = group(-6.6, 3.0, 0.3, 0, g); box(ro, 1.6, 0.1, 0.8, 'deep', 0, 0.25, 0); for (let i = 0; i < 5; i++) { const r = cyl(ro, 0.14, 1.5, ['yellow', 'blue', 'mid', 'white', 'yellow'][i], 0, 0.49 + (i > 2 ? 0.25 : 0), -0.28 + (i % 3) * 0.28 + (i > 2 ? 0.14 : 0), 20, true); r.rotation.z = PI / 2; }
    // Roll-ups
    const ru = printed(240, 600, (q, w, h) => { fill(q, '#fff', 0, 0, w, h); fill(q, C.blue, 0, 0, w, 260); disc(q, C.yellow, 120, 260, 76); fill(q, C.ink, 30, 390, 180, 24); fill(q, C.ink, 30, 430, 130, 24); });
    for (const [x, z, a] of [[2.75, 1.5, 0.15], [3.75, 1.9, 0.3]]) { const r = group(x, z, a, 0, g); box(r, 0.9, 0.1, 0.3, 'light', 0, 0, 0); box(r, 0.8, 2, 0.03, 'white', 0, 0.1, 0, false); sheet(r, 0.8, 2, ru, 0, 1.1, 0.02); }
    person(g, 5.0, 4.9, { shirt: 'yellow', ry: 2.4, hair: 'blond' });
  }

  // ---------- 6 Obergeschoss: Gestaltung ----------
  const decke = new THREE.MeshStandardMaterial({ color: C.white, emissive: 0xdfe7ff, emissiveIntensity: 0.3, roughness: 0.9 }), upper = group(0, 0, 0, H), furn = group(0, 0, 0, 0.2, upper);
  {
    const slab = box(upper, 13.3, 0.2, 8.2, decke, 0, 0, -4); slab.castShadow = false;
    const ft = tileTex.clone(); ft.repeat.set(8.2, 5); const fl = sheet(upper, 13.1, 8, new THREE.MeshStandardMaterial({ map: ft, color: 0xe3e8f6, roughness: 0.35 }), 0, 0.212, -4, FLAT); fl.receiveShadow = true;
    const g = furn; const h = 2.6;
    wall(-6.5, 0, -6.5, -8, 'wall', h, 0, g); wall(6.5, 0, 6.5, -8, 'wall', 1.0, 0, g); wall(-6.5, 0, 6.5, 0, 'blue', 0.8, 0, g);
    for (let i = 0; i <= 5; i++) box(g, 0.1, h - 0.8, 0.12, 'blue', -6.5 + i * 2.6, 0.8, 0); box(g, 13.1, 0.12, 0.14, 'blue', 0, h, 0); for (let i = 0; i < 5; i++) box(g, 2.45, 1.7, 0.03, glass, -5.2 + i * 2.6, 0.85, 0, false);
    // Geländer nach hinten
    for (let i = 0; i <= 8; i++) cyl(g, 0.02, 0.9, 'blue', -6.4 + i * 1.6, 0.45, -8, 8); const hr = cyl(g, 0.03, 12.8, 'blue', 0, 0.92, -8, 8); hr.rotation.z = PI / 2;
    // Arbeitsplätze
    const cv = document.createElement('canvas'); cv.width = 1000; cv.height = 600; const c = cv.getContext('2d'), st = new THREE.CanvasTexture(cv); st.colorSpace = THREE.SRGBColorSpace; st.anisotropy = 8; let old = -1;
    const paint = k => { const n = Math.round(k * 60); if (n === old) return; old = n;
      fill(c, '#e8edfb', 0, 0, 1000, 600); fill(c, C.deep, 0, 0, 60, 600); for (let i = 0; i < 7; i++) fill(c, C.light, 17, 34 + i * 54, 26, 26); fill(c, '#fff', 290, 40, 380, 520);
      c.save(); c.beginPath(); c.rect(290, 40, 380, 520); c.clip(); fill(c, C.blue, 290, 40, 380, 290 * clamp(k * 3)); disc(c, C.yellow, 530, 225, 100 * clamp(k * 3 - 0.8)); c.fillStyle = css(C.ink); font(c, 64); c.fillText('Sommerfest'.slice(0, Math.round(10 * clamp(k * 2.4 - 1))), 316, 410, 330); fill(c, C.ink, 316, 440, 300 * clamp(k * 4 - 2.8), 12); fill(c, C.ink, 316, 468, 240 * clamp(k * 4 - 3), 12); c.restore();
      ['yellow', 'blue', 'light', 'ink'].forEach((m, i) => fill(c, C[m], 760, 70 + i * 80, 180, 60)); st.needsUpdate = true; };
    paint(1); on(6, n => paint(smooth(clamp((n - 0.4) / 0.6))));
    const other = lit(500, 300, (q, w, hh) => { fill(q, '#fff', 0, 0, w, hh); fill(q, C.yellow, 40, 40, 190, 220); disc(q, C.blue, 135, 130, 55); fill(q, C.mid, 270, 50, 190, 24); fill(q, C.light, 270, 95, 190, 12); fill(q, C.light, 270, 120, 150, 12); fill(q, C.blue, 270, 200, 90, 50); });
    // Bildschirme zeigen nach hinten, zur Kamera; das Team sitzt davor
    const desk = (x, z, mat, o) => { const d = group(x, z, o.ry, 0, g); box(d, 1.9, 0.06, 0.85, 'white', 0, 0.74, 0); for (const s of [-0.85, 0.85]) box(d, 0.06, 0.74, 0.75, 'yellow', s, 0, 0); box(d, 1.1, 0.66, 0.05, 'ink', 0, 0.98, -0.2); box(d, 0.08, 0.2, 0.06, 'light', 0, 0.8, -0.24, false); box(d, 0.35, 0.02, 0.22, 'light', 0, 0.8, -0.24); sheet(d, 1.04, 0.61, mat, 0, 1.31, -0.17); box(d, 0.5, 0.025, 0.17, 'light', 0, 0.8, 0.15); cyl(d, 0.045, 0.11, 'yellow', 0.65, 0.86, 0.1, 16); box(d, 0.5, 0.08, 0.5, 'blue', o.sx, 0.42, 0.85); cyl(d, 0.03, 0.42, 'ink', o.sx, 0.21, 0.85, 8); box(d, 0.46, 0.45, 0.06, 'blue', o.sx, 0.6, 1.1); person(d, o.sx, 0.82, { sit: true, ry: PI, long: true, ...o }); };
    desk(-0.6, -5.0, new THREE.MeshBasicMaterial({ map: st, toneMapped: false }), { ry: 2.7, sx: 0.55, shirt: 'yellow', hair: 'blond' });
    desk(-4.2, -4.6, other, { ry: 2.5, sx: 0.5, shirt: 'mid', hair: 'hair' }); desk(2.6, -2.6, other, { ry: 3.0, sx: 0.55, shirt: 'blue', hair: 'hair', skin: 'skin2' });
    // Entwurfswand
    const bd = group(-6.36, -3.6, PI / 2, 0.7, g); box(bd, 4.4, 1.6, 0.05, 'light', 0, 0, 0); [[-1.7, 0.85, 0], [-0.95, 0.7, 1], [-0.1, 0.9, 2], [0.8, 0.75, 1], [1.6, 0.85, 0]].forEach(([x, y, k], i) => sheet(bd, 0.55, 0.78, printed(200, 283, (q, w, hh) => { fill(q, [C.blue, C.yellow, C.white][k], 0, 0, w, hh); disc(q, [C.yellow, C.blue, C.mid][k], 60 + i * 20, 100, 48); fill(q, k ? C.ink : '#fff', 20, 190, 130, 14); fill(q, k ? C.ink : '#fff', 20, 216, 90, 14); }), x, y, 0.04, [0, 0, (i % 2 ? 1 : -1) * 0.04]));
    // Besprechungstisch mit Farbfächer
    const mt = group(4.4, -5.9, 0, 0, g); cyl(mt, 0.75, 0.06, 'white', 0, 0.77, 0, 36, true); cyl(mt, 0.06, 0.76, 'blue', 0, 0.38, 0, 12); ['yellow', 'white', 'light', 'mid', 'blue', 'deep', 'ink'].forEach((m, i) => { const f = group(0.2, 0.3, 1.25 - i * 0.24, 0.81 + i * 0.012, mt); box(f, 0.13, 0.01, 0.6, m, 0, 0, -0.27); });
    // Pflanze
    pflanze(-5.8, -0.8, 1, g);
    // Deckenlampen im Laden
    for (const [x, z] of [[-1.4, -3.4], [-5, -3.4], [4.6, -3.4], [1.6, -1.2]]) { const l = box(upper, 1.5, 0.05, 0.18, new THREE.MeshBasicMaterial({ color: 0xfffdf2, toneMapped: false }), x, -0.12, z); l.castShadow = false; }
  }
  // Treppe vom Druckraum nach oben
  for (let i = 0; i < 10; i++) box(house, 1.0, 0.34 * (i + 1), 0.3, i % 2 ? 'light' : 'white', -5.9, 0, -11.6 + i * 0.33, false);

  // ---------- Straße, Fassade und Nachbarschaft ----------
  // Fassade nach Fotos: blaue Pfeiler, vorspringende Schaukästen, Hofdurchfahrt links, Backsteinhaus links, helles Haus rechts
  const F = { face: 0x5b6cc4, navy: 0x202c6b, soffit: 0x39426b, lime: 0xdfe88f, gold: 0xf0b63a };
  const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
  for (const k in F) mats[k] = mat(F[k]);
  const city = group(0, 0), top = group(0, 0); city.userData.kante = 0; top.userData.kante = 0.02; // top: alles über dem Laden, wird für den Blick ins Grafikbüro abgenommen
  {
    const slate = mat(0x66708c), pale = mat(0xeef1f8), asphalt = mat(0xc9d0e0), lawn = mat(0xcfe6d3), hedge = mat(0x6fae8f), trunk = mat(0x6b5146), iron = mat(0x2b3352);
    const flat = (w, d, m, x, z, y = 0.02) => sheet(city, w, d, m, x, y, z, FLAT);
    // Fahrbahn mit Parkstreifen
    flat(190, 9, asphalt, 0, 8, 0.02);
    for (const z of [3.42, 12.58]) box(city, 190, 0.12, 0.18, 'white', 0, 0, z, false);
    for (let x = -80; x < 80; x += 4.5) flat(2.2, 0.14, mats.white, x, 9.2, 0.03);
    for (let x = -82; x < 84; x += 6) if (x < -3 || x > 6) flat(0.1, 2.2, mats.white, x, 4.75, 0.03);
    for (const s of [[-1, -42.6], [1, 45]]) flat(77, 0.1, mats.white, s[1], 5.9, 0.03);
    // Überweg direkt vor der Tür
    for (let i = 0; i < 9; i++) flat(3, 0.5, mats.white, 1.1, 4 + i * 1.0, 0.032);
    // Bäume
    const kronen = [[0x2c7a62, 0xa4d98f], [0x37866a, 0xb4e09a], [0x256e5c, 0x93cf8d]].map((c, i) => krone(i + 1, ...c)), wolke = krone(5, 0xc3d4fa, 0xffffff, 18, 0.45);
    const trees = [];
    const tree = (x, z, s = 1, bed = true) => { const g = group(x, z, x * 1.7 + z, 0, city); add(g, schlauch([[0, -0.05, 0, 0.17 * s], [0.02, 0.5 * s, 0, 0.115 * s], [-0.02, 1.7 * s, 0.02, 0.1 * s], [0.03, 2.9 * s, 0, 0.07 * s]], 10, 6), trunk); const c = add(g, kronen[trees.length % 3], laub, 0, 3.45 * s, 0); c.scale.set(1.25 * s, 1.45 * s, 1.2 * s); fleck(g, 3.4 * s, 3.4 * s, 0.05); if (bed) box(g, 1.3, 0.1, 1.3, 'light', 0, 0, 0, false); trees.push(g); };
    const bush = (x, z, s = 1) => { const b = add(city, kronen[1], laub, x, 0.45 * s, z); b.scale.set(0.95 * s, 0.6 * s, 0.75 * s); };
    for (const x of [-34, -25, -15.5, 9.6, 19, 28, 38]) tree(x, 2.5, 1.05 + 0.12 * Math.sin(x));
    for (const x of [-30, -19, -8.5, 15.5, 24, 33]) tree(x, 14.6, 1 + 0.15 * Math.sin(x * 2));
    // Häuser: gezeichnete Fassade vor einem Quader mit Satteldach
    const front = (w, h, o) => printed(Math.round(w * 72), Math.round(h * 72), (q, W, Hp) => {
      const s = 72; fill(q, o.wall, 0, 0, W, Hp);
      const bricks = (a, b, y0, y1) => { fill(q, a, 0, y0, W, y1 - y0); for (let y = y0, r = 0; y < y1; y += 11, r++) for (let x = -(r % 2) * 14; x < W; x += 28) { const v = (Math.sin(x * 12.9 + y * 78.2) + 1) / 2; q.fillStyle = b; q.globalAlpha = 0.25 + v * 0.55; q.fillRect(x + 1, y + 1, 26, 9); } q.globalAlpha = 1; };
      const ground = 3.1 * s;
      if (o.brick) { bricks('#8f6a5b', '#a55f49', 0, Hp - ground); bricks('#d9c78c', '#ead48a', Hp - ground, Hp); }
      fill(q, o.trim || '#ffffff', 0, Hp - ground - 9, W, 14);
      const n = o.cols, cw = W / n;
      for (let f = 0; f < o.floors; f++) for (let c = 0; c < n; c++) {
        const shop = f === 0 && o.shop, ww = (shop ? 0.74 : 0.5) * cw, hh = (shop ? 2.3 : 1.45) * s, x = c * cw + (cw - ww) / 2, y = Hp - (f ? 3.1 + (f - 1) * 2.8 + 0.75 : shop ? 0.35 : 0.95) * s - hh;
        if (f === 0 && c === (o.door ?? -1)) { fill(q, '#5b6789', x + ww * 0.15, Hp - 2.35 * s, ww * 0.7, 2.35 * s); fill(q, '#c6d3ee', x + ww * 0.3, Hp - 2.1 * s, ww * 0.4, 1.1 * s); continue; }
        fill(q, shop ? css(F.navy) : '#ffffff', x - 7, y - 7, ww + 14, hh + 14); fill(q, shop ? '#8fa3cc' : '#7d8fb6', x, y, ww, hh);
        q.fillStyle = 'rgba(255,255,255,.3)'; q.beginPath(); q.moveTo(x + ww * 0.15, y + hh); q.lineTo(x + ww * 0.55, y); q.lineTo(x + ww * 0.85, y); q.lineTo(x + ww * 0.45, y + hh); q.fill();
        if (!shop) { fill(q, '#ffffff', x + ww / 2 - 3, y, 6, hh); if (o.shutter) { const sh = hh * [0.25, 0.72, 0.4, 0.55][(f * 3 + c) % 4]; fill(q, '#dfe3ea', x, y, ww, sh); for (let k = 0; k < sh; k += 8) fill(q, '#c3c9d6', x, y + k, ww, 2); } fill(q, '#ffffff', x - 12, y + hh + 6, ww + 24, 8); }
      }
      if (o.extra) o.extra(q, W, Hp, s);
    });
    const gable = (w, d, h) => { const s = new THREE.Shape(); s.moveTo(-0.35, 0); s.lineTo(d + 0.35, 0); s.lineTo(d / 2, h); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.rotateY(PI / 2); return g; };
    // x: linke Kante, dir: 1 zeigt zur Straße vor dem Laden, -1 zur Gegenrichtung
    function home(x, z, w, d, o, turn = 0) {
      const g = group(x + (turn ? w : 0), z, turn, 0, city), h = 3.1 + (o.floors - 1) * 2.8 + 0.35;
      box(g, w, h, d, mat(o.wall), w / 2, 0, -d / 2, false); const fm = front(w, h, o); sheet(g, w, h, fm, w / 2, h / 2, 0.02); if (o.brick) sheet(g, w, h, fm, w / 2, h / 2, -d - 0.02, [0, PI, 0]);
      const r = add(g, gable(w, d, o.roofH || 2.6), o.roof || slate, 0, h, 0, true); r.castShadow = true; box(g, w, 0.14, 0.2, iron, w / 2, h - 0.05, 0.3, false);
      for (const dx of o.dormers || []) { box(g, 1.7, 1.35, 1.9, pale, dx, h + 0.25, -1.35); sheet(g, 1.2, 0.95, mats.mid, dx, h + 0.95, -0.38); box(g, 1.95, 0.1, 2.1, iron, dx, h + 1.6, -1.35, false); }
      if (o.chimney) box(g, 0.6, 1.5, 0.6, 'wall', o.chimney, h + 1.6, -d / 2 - 0.5);
      return g;
    }
    const soft = [0xf3f0ea, 0xe7ecf7, 0xf6f3e4, 0xe9e6ee, 0xeef3f0], softRoof = [0x8a94ad, 0xa7857a, 0x7c87a2].map(c => mat(c));
    home(-21.2, 0, 10, 9, { wall: 0xa0654f, brick: true, floors: 3, cols: 3, door: 0, shutter: true, roof: mat(0x8b6358), dormers: [2.6, 6.8], roofH: 3, chimney: 8.6 });
    home(6.75, 0, 9.6, 9, { wall: 0xe4e7ee, floors: 3, cols: 4, shop: true, door: 3, chimney: 7, extra: (q, W, Hp) => { q.fillStyle = '#fff'; q.font = 'italic 600 21px Archivo, Arial'; q.fillText('Wir bringen Farbe', 44, Hp - 120); q.fillText('nicht nur auf Papier!', 44, Hp - 92); } });
    let xl = -21.3, xr = 16.45;
    [[9, 3], [11, 2], [8, 3], [10, 3], [9, 2]].forEach(([w, f], i) => { xl -= w + 0.05; home(xl, 0, w, 9, { wall: soft[i], floors: f, cols: Math.round(w / 2.6), door: 1, shutter: i % 2 === 0, roof: softRoof[i % 3], chimney: w * 0.7, dormers: i % 2 ? [w * 0.35] : [] });
      const w2 = w === 9 ? 10 : w; home(xr, 0, w2, 9, { wall: soft[(i + 2) % 5], floors: f, cols: Math.round(w2 / 2.6), door: 0, shutter: i % 2 === 1, roof: softRoof[(i + 1) % 3], chimney: w2 * 0.3, dormers: i % 2 ? [] : [w2 * 0.6] }); xr += w2 + 0.05; });
    // Gegenüber und hinter dem Hof
    for (let i = 0, x = -48; i < 10; i++) { const w = 9 + (i * 3) % 4; home(x, 29, w, 9, { wall: soft[i % 5], floors: 2 + (i * 2) % 3 % 2, cols: 3, door: 1, shutter: i % 2 === 0, roof: softRoof[i % 3], roofH: 2.8 }, PI); x += w + (i % 3 ? 0.05 : 3); }
    for (let i = 0, x = -56; i < 9; i++) { const w = 9 + (i * 5) % 4; home(x, -47, w, 9, { wall: soft[(i + 1) % 5], floors: 2 + i % 2, cols: 3, roof: softRoof[(i + 2) % 3], roofH: 3.2, chimney: w / 3 }); x += w + 2.5; }
    // Gärten, Hecken, Bäume um den Hof
    flat(42, 30, lawn, -34, -25); flat(42, 30, lawn, 34, -25); flat(26, 9, lawn, 0, -42);
    for (const s of [-1, 1]) { box(city, 0.7, 1.3, 26, hedge, s * 12.9, 0, -27, false); box(city, 26, 1.1, 0.7, hedge, s * 26, 0, -24, false); }
    [[-17, -14, 1.1], [-22, -20, 1.3], [-16, -29, 1.25], [-27, -33, 1.2], [16.5, -15, 1.1], [18, -23, 1.35], [15.8, -33, 1.2], [26, -30, 1.15], [-9, -40, 1.35], [-1.5, -41.5, 1.5], [6, -40, 1.3], [13, -42, 1.45], [-34, -18, 1.2], [32, -17, 1.2]].forEach(([x, z, s]) => tree(x, z, s, false));
    for (const [x, z, s] of [[-14.6, -18, 1], [-15, -24, 1.3], [14.6, -19, 1.2], [15, -28, 1], [-22, -26, 1.4], [21, -18, 1.3]]) bush(x, z, s);

    // Fassade Reprotec: Pfeiler
    const X = [-11, -3.6, 6.5], upright = (text, h, o = {}) => lit(Math.round(h * 150), 90, (q, w, hh) => { fill(q, F.navy, 0, 0, w, hh); if (o.logo) mark(q, 18, 68, 66, '#fff', '#fff'); else { q.fillStyle = '#fff'; q.setTransform(1, 0, -0.16, 1, 14, 0); font(q, 54, 700); q.fillText(text, 14, 64, w - 40); } });
    [['Digitaldruck'], ['', { logo: true }], ['Kopien aller Art']].forEach(([t, o], i) => { box(house, 0.62, 3.3, 0.5, 'navy', X[i], 0, 0.2); sheet(house, 2.7, 0.54, upright(t, 2.7, o), X[i], 1.6, 0.456, [0, 0, PI / 2]); box(top, 0.6, 4.6, 0.42, 'face', X[i], 3.3, 0.2); });
    box(house, 0.4, 3.2, 0.3, 'navy', -6.5, 0, 0.05);
    // Schaukästen mit Plakaten
    const label = (q, w, h, t) => { fill(q, F.lime, 0, h - 86, w, 86); q.fillStyle = css(F.navy); font(q, 38, 650); q.textAlign = 'center'; q.fillText('| ' + t + ' |', w / 2, h - 30, w - 20); q.textAlign = 'left'; };
    const grad = (q, w, h, a, b, c) => { const g = q.createLinearGradient(0, 0, w * 0.6, h); g.addColorStop(0, a); g.addColorStop(0.55, b); g.addColorStop(1, c); q.fillStyle = g; q.fillRect(0, 0, w, h); };
    const blob = (q, c, pts) => { q.fillStyle = c; q.beginPath(); q.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 4) q.quadraticCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]); q.fill(); };
    const birds = (q, w, h) => { grad(q, w, h, '#d9cdf0', '#8f86c4', '#2f4a45'); q.translate(-w * 0.12, 10); q.scale(1.24, 1.24); grad(q, w, h, '#d9cdf0', '#8f86c4', '#2f4a45'); for (let i = 0; i < 26; i++) { q.fillStyle = ['#2c5a48', '#3b7158', '#20443b'][i % 3]; q.beginPath(); q.ellipse(i * w / 25, h - 90 - (i * 37 % 60), 46, 26, i, 0, 7); q.fill(); }
      for (const [x, m] of [[w * 0.36, 1], [w * 0.62, -1]]) { q.save(); q.translate(x, 90); q.scale(m, 1); blob(q, '#e2456b', [0, 60, 10, 0, 66, 10, 120, 24, 112, 90, 118, 170, 70, 230, 10, 220, 0, 60]); blob(q, '#fff', [66, 34, 104, 30, 108, 74, 78, 84, 66, 34]); blob(q, '#26304f', [104, 44, 142, 58, 112, 104, 104, 80, 104, 44]); disc(q, C.ink, 86, 54, 6); blob(q, '#2b7fd0', [6, 120, -40, 210, -6, 330, 40, 250, 50, 150, 30, 110, 6, 120]); blob(q, '#f4c53d', [10, 130, -10, 170, 4, 220, 40, 180, 44, 140, 28, 118, 10, 130]); q.restore(); } fill(q, '#e9e4dc', w * 0.12, 318, w * 0.78, 16); };
    const facePic = (q, w, h) => { fill(q, '#171a2e', 0, 0, w, h); const x = w * 0.5; q.translate(-w * 0.1, -20); q.scale(1.2, 1.2); for (let i = 0; i < 17; i++) { q.strokeStyle = ['#7fd6b4', '#e98bb8', '#b7f0cf', '#8e7be0', '#f4c53d'][i % 5]; q.lineWidth = 20; q.beginPath(); q.moveTo(x - 40 + i * 11, 190); q.quadraticCurveTo(x - 60 + i * 26, 60, x - 190 + i * 40, -10 + (i % 4) * 16); q.stroke(); }
      blob(q, '#7c93d6', [x - 70, 130, x - 96, 200, x - 110, 228, x - 150, 292, x - 146, 300, x - 120, 306, x - 122, 322, x - 136, 340, x - 118, 350, x - 124, 372, x - 108, 380, x - 100, 420, x - 20, 400, x + 30, 440, x + 40, 520, x + 150, 480, x + 130, 380, x + 170, 180, x + 60, 120, x - 20, 100, x - 70, 130]);
      blob(q, '#d9679f', [x + 10, 150, x + 130, 170, x + 120, 330, x + 60, 380, x + 40, 300, x + 60, 220, x + 10, 150]); blob(q, '#a7ecd0', [x - 84, 214, x - 40, 180, x + 20, 222, x - 30, 262, x - 84, 214]); blob(q, '#10162f', [x - 78, 226, x - 50, 208, x - 14, 230, x - 46, 240, x - 78, 226]); for (let i = 0; i < 40; i++) disc(q, [0xffffff, 0xf4c53d, 0x7fd6b4][i % 3], x - 60 + (i * 53 % 160), 170 + (i * 71 % 200), 2 + i % 4); };
    const words = (q, w, h, cols, lines) => { grad(q, w, h, ...cols); q.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 3; i++) { q.beginPath(); q.arc(w * (0.2 + i * 0.35), h * (0.25 + i * 0.12), 90 + i * 40, 0, 7); q.fill(); } q.fillStyle = '#fff'; lines.forEach(([t, s, y]) => { font(q, s, s > 60 ? 800 : 500); q.fillText(t, 30, y, w - 50); }); };
    function bay(x1, x2, zp, n, draw, labels) {
      const w = x2 - x1, s = new THREE.Shape([[0, 2.95], [0, 6], [-zp, 6], [-zp, 3.72]].map(p => new THREE.Vector2(...p))), geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); geo.rotateY(PI / 2);
      add(top, geo, 'soffit', x1, 0, 0); box(top, w + 0.06, 0.5, zp + 0.08, 'face', (x1 + x2) / 2, 5.6, zp / 2 + 0.03); box(top, w + 0.16, 0.08, zp + 0.18, 'navy', (x1 + x2) / 2, 6.1, zp / 2 + 0.05, false);
      sheet(top, w - 0.06, 1.88, lit(Math.round(w * 170), 640, (q, W, Hp) => { q.save(); draw(q, W, Hp - 86); q.restore(); labels.forEach((t, i) => { q.save(); q.beginPath(); q.rect(i * W / n, 0, W / n, Hp); q.clip(); q.translate(i * W / n, 0); label(q, W / n, Hp, t); q.restore(); }); }), (x1 + x2) / 2, 4.67, zp + 0.012);
      for (let i = 0; i <= n; i++) box(top, 0.05, 1.9, 0.05, 'navy', x1 + i * w / n, 3.7, zp + 0.02, false);
    }
    bay(-10.7, -6.7, 0.95, 2, birds, ['Plotservice', 'Scanservice']);
    bay(-6.68, -3.9, 1.25, 1, (q, w, h) => words(q, w, h, ['#f3b9cf', '#d4508f', '#e58bb4'], [['Digital-', 74, 250], ['DRUCKE', 92, 335]]), ['Plakate']);
    bay(-3.3, 0.6, 1.25, 1, (q, w, h) => words(q, w, h, ['#a9d8d6', '#4f9fae', '#3d6fa6'], [['Kreative', 50, 250], ['WERBE-', 100, 345], ['Gestaltung', 74, 420]]), ['Autobeschriftung']);
    bay(0.62, 6.2, 0.95, 2, facePic, ['Werbeschilder', 'Textildruck']);
    // Ausleger mit Schriftzug
    box(top, 0.34, 3.5, 1.05, 'navy', -3.6, 3.75, 2.1); for (const y of [4.3, 6.4]) box(top, 0.08, 0.08, 1.3, iron, -3.6, y, 1, false);
    for (const s of [1, -1]) { const m = lit(1050, 300, (q, w, h) => { fill(q, F.navy, 0, 0, w, h); mark(q, 46, 220, 204, '#fff', css(F.gold), w - 90); }); const e = new THREE.Group(); e.position.set(-3.6 + s * 0.176, 5.5, 2.1); e.rotation.y = s * PI / 2; top.add(e); sheet(e, 3.4, 0.97, m, 0, 0, 0, [0, 0, PI / 2]); }
    // Zweites Obergeschoss, Gaubenband und Dach
    box(top, 17.5, 1.75, 8, 'wall', -2.25, 6.02, -4.05, false); box(top, 17.5, 0.24, 0.16, 'face', -2.25, 7.55, 0.02, false);
    const shut = (x, w, k) => { box(top, w, 1.32, 0.05, 'white', x, 6.2, -0.02); box(top, w - 0.16, 1.16, 0.03, 'mid', x, 6.28, 0.02, false); box(top, w - 0.1, 1.2 * k, 0.05, pale, x, 6.26 + 1.2 * (1 - k), 0.04); box(top, w + 0.1, 0.2, 0.24, 'white', x, 7.42, 0.1, false); for (let i = 1; i < 3; i++) box(top, 0.06, 1.2, 0.06, 'white', x - w / 2 + i * w / 3, 6.26, 0.04, false); };
    shut(-9.1, 3.1, 0.35); shut(-5.6, 3.1, 0.85); shut(-1.0, 4.2, 0.6); shut(3.9, 4.2, 0.3);
    box(top, 17.7, 0.16, 0.5, iron, -2.25, 7.78, 0.2, false); { const s = new THREE.Shape([[0, 7.8], [0.95, 9.2], [8, 9.2], [8, 7.8]].map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: 17.5, bevelEnabled: false }); g.rotateY(PI / 2); add(top, g, slate, -11, 0, 0); }
    box(top, 15.6, 1.35, 1.2, 'white', -2.25, 7.95, -0.85); for (let i = 0; i < 9; i++) { sheet(top, 1.2, 0.95, mats.mid, -9.2 + i * 1.74, 8.62, -0.235); box(top, 0.05, 0.95, 0.03, 'white', -9.2 + i * 1.74, 8.15, -0.23, false); } box(top, 16, 0.12, 1.6, iron, -2.25, 9.3, -0.8, false);
    box(top, 17.5, 0.1, 7.2, pale, -2.25, 9.2, -4.5, false); for (const x of [-8, -3, 2]) { box(top, 1.3, 0.35, 1.3, slate, x, 9.3, -4.5); box(top, 1.0, 0.08, 1.0, 'light', x, 9.65, -4.5, false); } cyl(top, 0.03, 2.2, iron, 5.2, 10.4, -5, 6); cyl(top, 0.35, 1.0, 'light', 4, 9.8, -6.6, 12);

    // Durchfahrt zum Hof
    box(house, 4.35, 2.75, 8, 'wall', -8.78, 3.2, -4.05); sheet(house, 7.9, 3.15, 'white', -10.98, 1.6, -4, [0, PI / 2, 0]); box(house, 0.06, 0.75, 7.9, 'navy', -10.96, 0, -4, false);
    sheet(house, 3.6, 1.75, lit(900, 438, (q, w, h) => { fill(q, '#e9ecf3', 0, 0, w, h); fill(q, F.navy, 0, 0, w, 100); mark(q, 40, 74, 66, '#fff', '#fff'); q.fillStyle = '#fff'; font(q, 28, 600); q.fillText('Reprotechnik Rur GmbH', 510, 62, 360); q.fillStyle = css(F.navy); font(q, 27, 650); ['Farbkopien', 'Plan-Service', 'Scan-Service', 'Digitaldrucke', 'Broschüren', 'Plakate', 'Beschriftungen', 'Laminieren', 'Textildruck'].forEach((t, i) => q.fillText(t, 50 + Math.floor(i / 3) * 290, 160 + (i % 3) * 48)); fill(q, F.navy, 0, 318, w, 120); q.fillStyle = '#fff'; font(q, 78, 850); q.fillText('KUNDEN  P', 60, 406); q.beginPath(); q.moveTo(640, 350); q.lineTo(760, 350); q.lineTo(760, 330); q.lineTo(830, 378); q.lineTo(760, 426); q.lineTo(760, 406); q.lineTo(640, 406); q.fill(); }), -10.94, 1.95, -2.4, [0, PI / 2, 0]);
    flat(4.1, 19.5, asphalt, -8.8, -6.4, 0.018); for (const z of [-2, -8, -14]) { flat(0.16, 2.2, mats.white, -8.8, z, 0.03); }
    const pk = group(-10.6, 1.0, 0.25, 0, city); cyl(pk, 0.04, 2.6, iron, 0, 1.3, 0, 8); sheet(pk, 0.7, 0.9, lit(210, 270, (q, w, h) => { fill(q, F.navy, 0, 0, w, h); q.fillStyle = '#fff'; font(q, 130); q.textAlign = 'center'; q.fillText('P', w / 2, 130); font(q, 40, 700); q.fillText('Kunden', w / 2, 190); font(q, 60); q.fillText('↑', w / 2, 250); }), 0, 2.2, 0.05);

    // Straßenleben
    const lamp = x => { const l = group(x, 3.0, 0, 0, city); cyl(l, 0.05, 5, iron, 0, 2.5, 0, 8); box(l, 0.1, 0.08, 1.4, iron, 0, 4.95, 0.6, false); box(l, 0.24, 0.07, 0.6, 'yellow', 0, 4.88, 1.2, false); }; [-22, -12.6, 13, 31].forEach(lamp);
    const auto = (p, m) => wagen(p, 'pkw', m, 1.74);
    const red = mat(0xc93a50), silver = mat(0xdde2ec); [[-28, 'light'], [-21.5, silver], [-15.5, 'ink'], [9.2, red], [21, 'white'], [27, 'mid'], [39, silver]].forEach(([x, m]) => auto(group(x, 4.7, x % 2 ? PI : 0, 0, city), m));
    const lkw = group(15.2, 4.7, PI, 0, city); const lk = wagen(lkw, 'bus', 'face', 1.95); const lg = printed(900, 220, (q, w, h) => { q.clearRect(0, 0, w, h); mark(q, 20, 160, 165, '#fff', css(F.gold)); }, { transparent: true }); Object.assign(lg, { side: THREE.DoubleSide, roughness: 0.25 }); for (const s of [1, -1]) { const g = lk.seite(s > 0 ? [[-2.2, 1.24], [0.75, 1.24], [0.75, 1.96], [-2.2, 1.96]] : [[0.75, 1.24], [-2.2, 1.24], [-2.2, 1.96], [0.75, 1.96]], s, 0.01, 0); add(lkw, g, lg).castShadow = false; }
    const go = [['white', 7.5, -1, 6.5, 26], ['yellow', 10.9, 1, 7.5, 58], ['blue', 10.9, 1, 7.5, 6]].map(([m, z, d, v, o]) => { const g = group(0, z, d < 0 ? PI : 0, 0, city); return [g, d, v, o, auto(g, m).raeder]; });
    const walk = [[-14, 1.5, 1, 'yellow', 'blond', true], [11, 1.2, -1, 'mid', 'hair', false], [-4, 13.6, 1, 'blue', 'hair', false], [20, 13.8, -1, 'light', 'blond', true]].map(([x, z, d, shirt, hair, long]) => [person(city, x, z, { shirt, hair, long, ry: d * PI / 2, pose: 'locker' }), x, d]);
    
    on(0, (n, t) => { for (const [g, d, v, o, w] of go) { g.position.x = d * (((t * v + o) % 110) - 55); for (const r of w) r.rotation.z = -(t * v / 0.33) % (PI * 2); } for (const [g, x, d] of walk) { g.position.x = ((x + d * t * 0.9 + 540) % 80) - 40; const m = g.userData.mensch, s = Math.sin(t * 5.2 + x), c = Math.cos(t * 5.2 + x); g.position.y = 0.02 * (1 - Math.abs(s)); schwing(m, 'beinL', -s * 0.45); schwing(m, 'beinR', s * 0.45); schwing(m, 'wadeL', 0.12 + 0.55 * clamp(c)); schwing(m, 'wadeR', 0.12 + 0.55 * clamp(-c)); schwing(m, 'armL', s * 0.4); schwing(m, 'armR', -s * 0.4); } });
    // Kundin mit Ordner auf dem Weg zur Tür, zwei im Gespräch, Fahrräder, Kundenstopper, Kübel
    const kd = person(city, 2.6, 2.6, { shirt: 'yellow', ry: PI + 0.5, hair: 'hair', long: true }); binder(kd, 0.02, 0.95, 0.42, 'blue', PI / 2);
    person(city, -5.2, 2.6, { shirt: 'white', ry: 1.3, hair: 'blond', long: true, pose: 'locker' }); person(city, -4.3, 2.8, { shirt: 'mid', ry: -1.5, hair: 'hair', skin: 'skin2', pose: 'locker' });
    const ring = new THREE.TorusGeometry(0.33, 0.025, 6, 22); const bike = (x, m) => { const b = group(x, 1.35, 1.25, 0, city); for (const s of [-0.52, 0.52]) add(b, ring, iron, s, 0.35, 0, false); const bar = (x1, y1, x2, y2) => { const l = Math.hypot(x2 - x1, y2 - y1), r = box(b, l, 0.045, 0.045, m, (x1 + x2) / 2, (y1 + y2) / 2 - 0.02, 0, false); r.rotation.z = Math.atan2(y2 - y1, x2 - x1); }; bar(-0.52, 0.35, -0.2, 0.85); bar(-0.2, 0.75, 0.38, 0.8); bar(-0.05, 0.35, 0.38, 0.8); bar(-0.05, 0.35, -0.25, 0.9); bar(0.52, 0.35, 0.36, 1.0); box(b, 0.24, 0.05, 0.12, 'ink', -0.26, 0.9, 0, false); box(b, 0.04, 0.04, 0.5, 'ink', 0.36, 1.0, 0, false); }; bike(5.0, 'yellow'); bike(5.7, 'blue');
    const ks = group(-1.6, 1.9, 0.35, 0, city), kt = printed(280, 420, (q, w, h) => { fill(q, C.yellow, 0, 0, w, h); q.fillStyle = css(F.navy); font(q, 58); ['Kopien', 'Druck', 'Textil', 'Scan'].forEach((t, i) => q.fillText(t, 28, 96 + i * 88)); }); for (const s of [1, -1]) { const b = box(ks, 0.75, 1.1, 0.04, 'navy', 0, 0.02, s * 0.17); b.rotation.x = -s * 0.2; } sheet(ks, 0.66, 0.98, kt, 0, 0.57, 0.2, [-0.2, 0, 0]);
    for (const x of [-6.0, 3.6]) { box(city, 0.7, 0.55, 0.7, 'navy', x, 0, 1.0); bush(x, 1.0, 0.62); city.children.at(-1).position.y = 0.85; }
    // Wolken
    const cloud = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }); for (const [x, y, z, s] of [[-38, 25, -62, 4], [-8, 30, -75, 5], [30, 26, -66, 4.4], [58, 22, -50, 4], [-60, 20, -40, 4]]) for (const [a, b, r] of [[0, 0, 1], [1.1, -0.2, 0.75], [-1.1, -0.25, 0.7], [0.4, 0.45, 0.7]]) { const c = add(city, wolke, cloud, x + a * s, y + b * s, z, false); c.scale.set(r * s, r * s * 0.62, r * s); c.castShadow = c.receiveShadow = false; }
  }
  // Flachdach über dem Druckraum, mit Aussparung für die Treppe
  { const roof = [box(house, 11.6, 0.18, 7.9, decke, 0.75, H, -12.05), box(house, 1.3, 0.18, 4.4, 'white', -5.75, H, -13.8), box(house, 1.44, 2.4, 3.75, 'wall', -5.8, H - 0.01, -9.86)]; roof.forEach(r => (r.castShadow = false)); for (const x of [-2, 2.5]) { box(house, 1.8, 0.3, 1.8, 'light', x, H + 0.18, -12, true).castShadow = false; } }
  // Was sich in den Abläufen bewegt, bleibt einzeln, der Rest wird zusammengefasst
  {
    const alle = [], werte = o => [...o.position.toArray(), o.quaternion.x, o.quaternion.y, o.quaternion.z, o.scale.x, o.scale.y, +o.visible];
    scene.traverse(o => { if (o !== scene && o !== sun && o !== sun.target) alle.push([o, null]); });
    for (let i = 0; i < 26; i++) { for (const [, fn] of acts) fn((i * 0.37) % 1, i * 1.73, (i * 0.83) % 6.3, (i * 0.2) % 5.1); for (const a of alle) { const w = werte(a[0]); if (a[1] && w.some((v, k) => Math.abs(v - a[1][k]) > 1e-6)) a[0].userData.live = true; a[1] ??= w; } }
  }
  // Unbewegte Teile je Material zusammenfassen, damit auch Handys flüssig bleiben
  function bake(root) {
    root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert(), sets = new Map(), gone = [];
    (function visit(o) {
      if (o !== root && (o.userData.live || o.userData.eigen)) return;
      if (o !== root && (o.isMesh || o.isLineSegments) && !(o.material.transparent && !o.material.userData.fest)) {
        const key = [o.material.uuid, o.castShadow, o.receiveShadow, !!o.userData.fleck].join(); if (!sets.has(key)) sets.set(key, { o, list: [] });
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld).applyMatrix4(inv); sets.get(key).list.push(g); gone.push(o);
      }
      o.children.forEach(visit);
    })(root);
    for (const o of gone) { for (const c of [...o.children]) if (!gone.includes(c)) root.attach(c); }
    for (const o of gone) o.removeFromParent();
    for (const { o, list } of sets.values()) {
      const geo = new THREE.BufferGeometry();
      for (const [name, size] of o.isMesh ? [['position', 3], ['normal', 3], ['uv', 2], ...(o.material.vertexColors ? [['color', 3]] : [])] : [['position', 3]]) {
        const all = new Float32Array(list.reduce((n, g) => n + g.attributes.position.count, 0) * size); let at = 0;
        for (const g of list) { const a = g.attributes[name]; if (a) all.set(a.array, at); at += g.attributes.position.count * size; }
        geo.setAttribute(name, new THREE.BufferAttribute(all, size));
      }
      const m = o.isMesh ? new THREE.Mesh(geo, o.material) : new THREE.LineSegments(geo, o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; if (o.userData.fleck) m.userData.fleck = true; root.add(m);
    }
  }
  const flach = scene.children.filter(o => o.userData.flach), hof = [], drin = [], wurzeln = [city, top, house, upper, furn]; for (const o of wurzeln) o.userData.eigen = true;
  for (const o of [...scene.children]) if (o.isGroup && !wurzeln.includes(o) && !o.userData.live) (o.position.z < -20 ? hof : drin).push(o);
  const innen = group(0, 0), aussen = group(0, 0); for (const o of drin) innen.add(o); for (const o of hof) aussen.add(o); wurzeln.push(innen, aussen);
  const lebt = []; scene.traverse(o => { if (o.userData.live && o.children.length) lebt.push(o); }); [...lebt.reverse(), ...wurzeln].forEach(bake);
  const shy = []; for (const g of [top, city]) g.traverse(o => { if (o.isMesh && o.castShadow) shy.push(o); }); let wasIn = null;

  // Kontaktschatten: Blick von unten auf alles, was dicht über den Kacheln steht, danach weichgezeichnet
  {
    const w = FLUR[2] - FLUR[0], h = FLUR[3] - FLUR[1], X = 640, Y = Math.round(640 * h / w), ziel = () => new THREE.WebGLRenderTarget(X, Y, { depthBuffer: true }), a = ziel(), b = ziel(), nah = ziel(), weit = ziel();
    const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0, 1.4); cam.position.set((FLUR[0] + FLUR[2]) / 2, -0.1, (FLUR[1] + FLUR[3]) / 2); cam.up.set(0, 0, 1); cam.lookAt(cam.position.x, 1, cam.position.z);
    const tiefe = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float y; void main(){ vec4 p = modelMatrix * vec4(position, 1.); y = p.y; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying float y; void main(){ float k = clamp(1. - y / 1.2, 0., 1.); gl_FragColor = vec4(vec3(k * k), 1.); }' });
    const wisch = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; uniform vec2 d; varying vec2 u; void main(){ float s = 0., g = 0.; for (int i = -12; i <= 12; i++) { float x = float(i) / 6., w = exp(-x * x); s += w * texture2D(t, u + d * x).r; g += w; } gl_FragColor = vec4(vec3(s / g), 1.); }' });
    const blatt = new THREE.Scene(); blatt.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), wisch)); const flachCam = new THREE.Camera(), weg = [city, top, upper, ground, shade, ...flach], war = [], hg = scene.background;
    scene.traverse(o => { if (weg.includes(o) || (o.userData.live && o.parent) || o.userData.fleck || o.isSkinnedMesh || (o.isMesh && o.material.transparent)) { war.push([o, o.visible]); o.visible = false; } });
    scene.background = null; scene.overrideMaterial = tiefe; renderer.shadowMap.enabled = false; renderer.setClearColor(0, 1); renderer.setRenderTarget(a); renderer.clear(); renderer.render(scene, cam);
    const wische = (von, nach, m) => { for (const [q, z, dx, dy] of [[von, b, m / w, 0], [b, nach, 0, m / h]]) { wisch.uniforms.t.value = q.texture; wisch.uniforms.d.value.set(dx, dy); renderer.setRenderTarget(z); renderer.render(blatt, flachCam); } };
    wische(a, nah, 0.06); wische(a, weit, 0.36); renderer.setRenderTarget(null); renderer.shadowMap.enabled = true; scene.overrideMaterial = null; scene.background = hg; for (const [o, v] of war) o.visible = v;
    boden.tNah.value = nah.texture; boden.tWeit.value = weit.texture; a.dispose(); b.dispose();
  }
  // Spiegelung der Einrichtung in den glänzenden Kacheln, nur im Laden
  const spiegel = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), sCam = new THREE.PerspectiveCamera(), zeig = new THREE.Vector3(); boden.tSpiegel.value = spiegel.texture; let glanz = true;
  function spiegeln() {
    v.set(0, 0, -1).applyQuaternion(camera.quaternion); zeig.copy(camera.position).add(v); zeig.y *= -1;
    sCam.position.copy(camera.position); sCam.position.y *= -1; sCam.up.set(0, 1, 0).applyQuaternion(camera.quaternion); sCam.up.y *= -1; sCam.lookAt(zeig); sCam.updateMatrixWorld();
    sCam.projectionMatrix.copy(camera.projectionMatrix); sCam.projectionMatrix.elements[8] *= -1; sCam.projectionMatrixInverse.copy(sCam.projectionMatrix).invert();
    boden.mSpiegel.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(sCam.projectionMatrix).multiply(sCam.matrixWorldInverse);
    ground.visible = shade.visible = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(spiegel); renderer.clear(); renderer.render(scene, sCam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = true; ground.visible = shade.visible = true;
  }

  // ---------- Kamera ----------
  const ps = WALK.map(w => w[0]);
  const curve = i => new THREE.CatmullRomCurve3(WALK.map(w => new THREE.Vector3(...w[i])), false, 'centripetal');
  const way = curve(1), aim = curve(2), eye = new THREE.Vector3(), look = new THREE.Vector3(), v = new THREE.Vector3();
  let W = 1, Hh = 1;
  function resize(w, h, dpr, shift) { // shift: Bildverschiebung für die Textkarte, sonst automatisch
    W = w; Hh = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); spiegel.setSize(Math.round(w * dpr * 0.5), Math.round(h * dpr * 0.5)); camera.aspect = w / h;
    const narrow = w < 820, need = narrow ? 50 : 72; // Bildwinkel in der Breite
    camera.fov = clamp(2 * Math.atan(Math.tan(need * PI / 360) / camera.aspect) * 180 / PI, 46, 82);
    const s = shift || (still ? [0, 0] : narrow ? [0, 0.07] : [-0.14, 0.02]); // Platz für die Textkarte
    camera.setViewOffset(w, h, s[0] * w, s[1] * h, w, h); camera.updateProjectionMatrix();
  }
  // story: Fortschritt der Digitalisierung von 0 bis 5, cam: Kamerahalt darin von 0 bis 4
  function render(pos, time, story = pos > 2 ? 5 : 0, cam = pos > 2 ? 4 : 0, free = null, dreh = null) { // dreh: umsehen, [links/rechts, hoch/runter] im Bogenmaß
    const at = pos + cam; let i = 0; while (i < ps.length - 2 && at > ps[i + 1]) i++;
    const u = (i + clamp((at - ps[i]) / (ps[i + 1] - ps[i]))) / (ps.length - 1);
    way.getPoint(u, eye); aim.getPoint(u, look); if (free) { eye.set(...free[0]); look.set(...free[1]); } // free: feste Ansicht für Standbilder
    if (camera.aspect < 0.8 && pos < 0.4) eye.sub(look).multiplyScalar(lerp(1.35, 1, pos / 0.4)).add(look);
    camera.position.copy(eye); camera.lookAt(look); if (dreh) { camera.rotateY(-dreh[0]); camera.rotateX(dreh[1]); camera.up.set(0, 1, 0); v.set(0, 0, -1).applyQuaternion(camera.quaternion).add(eye); camera.lookAt(v); } camera.updateMatrixWorld();
    const inside = pos > 0.62 && pos < 4.2; furn.visible = !inside; // Möbel oben werfen sonst Schatten in den Laden
    top.visible = pos < 4.7; // danach Blick ins offene Obergeschoss
    if (inside !== wasIn) { wasIn = inside; for (const o of shy) o.castShadow = !inside; }
    const far = eye.distanceTo(look); scene.fog.near = far + 26; scene.fog.far = far + 85;
    const ext = pos < 0.6 || pos > 4.4 ? 26 : 10, s = sun.shadow.camera;
    sun.position.set(look.x + 9, 24, look.z + 11); sun.target.position.copy(look);
    if (s.right !== ext) { s.left = s.bottom = -ext; s.right = s.top = ext; s.near = 1; s.far = 60; s.updateProjectionMatrix(); }
    for (const [n, fn] of acts) fn(clamp(1 - Math.abs(pos - n)) || (pos < 0.5 ? 1 : 0), time, pos, story);
    boden.uSpiegel.value = glanz && inside ? 1 : 0; if (boden.uSpiegel.value) spiegeln();
    renderer.render(scene, camera);
  }
  function project(p) { v.set(...p).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * Hh, v.z < 1]; }
  return { resize, render, project, renderer, glanz: an => { glanz = an; } };
}
