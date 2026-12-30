// Bewegliche Figuren: zwei Grundmodelle (Mann, Frau) mit Knochen, Kleidung und Haar werden beim Laden eingefärbt
import * as THREE from './three.module.min.js';
import DATEN from './figuren-daten.js';
import { schlauch, verbinden, kugel } from './formen.js';
const V = (...a) => new THREE.Vector3(...a), roh = (s, T) => new T(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
const KNOCHEN = ['rumpf', 'kopf', 'armL', 'unterL', 'armR', 'unterR', 'beinL', 'wadeL', 'beinR', 'wadeR'], ELTERN = [-1, 0, 0, 2, 0, 4, 0, 6, 0, 8];
const bild = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const ART = {};
for (const art of ['mann', 'frau']) {
  const d = DATEN[art], g = new THREE.BufferGeometry(), a = (n, T, k, f) => new THREE.BufferAttribute(f ? Float32Array.from(roh(d[n], T), f) : roh(d[n], T), k);
  g.setAttribute('position', a('p', Int16Array, 3, v => v / 16000)); g.setAttribute('normal', a('nrm', Int8Array, 3, v => v / 127)); g.setAttribute('uv', a('uv', Uint16Array, 2, v => v / 65535));
  g.setAttribute('skinIndex', a('si', Uint8Array, 4)); g.setAttribute('skinWeight', a('sw', Uint8Array, 4, v => v / 255)); g.setIndex(a('i', Uint16Array, 1));
  ART[art] = { geo: g, j: Object.fromEntries(Object.entries(d.j).map(([k, v]) => [k, V(...v)])), z: (x, y) => d.g[`${x},${y}`] };
}
// Bild: Rot = Schattierung, Grün = Teil (Hose, Hemd, Haar, Haut, Schuh)
await Promise.all(Object.keys(ART).map(async art => { const i = await bild(new URL(`figur-${art}.webp`, import.meta.url).href), c = document.createElement('canvas'); c.width = c.height = 512; const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(i, 0, 0); ART[art].karte = q.getImageData(0, 0, 512, 512).data; }));
const stoffe = {};
function stoff(art, farben) {
  return stoffe[art + farben.join()] ||= (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const q = c.getContext('2d'), b = q.createImageData(512, 512), k = ART[art].karte, rgb = farben.map(f => [f >> 16 & 255, f >> 8 & 255, f & 255]);
    for (let i = 0; i < k.length; i += 4) { const f = rgb[Math.min(4, Math.max(0, Math.round((k[i + 1] - 20) / 40)))], s = k[i] / 150; b.data[i] = f[0] * s; b.data[i + 1] = f[1] * s; b.data[i + 2] = f[2] * s; b.data[i + 3] = 255; }
    q.putImageData(b, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.78 });
  })();
}
const gesichter = {};
function gesicht(art, haar, haut, mat) { // Augen, Brauen und Mund liegen scharf gezeichnet auf dem Kopf
  const geo = gesichter[art + haar + haut] ||= (() => {
    const { z, j } = ART[art], frau = art === 'frau', y = 1.59, t = [], braue = '#' + new THREE.Color(haar).lerp(new THREE.Color('#1c1210'), 0.45).getHexString(), mund = '#' + new THREE.Color(haut).lerp(new THREE.Color('#a8352f'), 0.62).getHexString();
    for (const s of [-1, 1]) { const x = s * 0.045, d = z(x, y); t.push([kugel(0.0125, 0.0185, 0.007, x, y, d, 14), '#1d1626'], [kugel(0.0038, 0.0045, 0.003, x + 0.0045, y + 0.007, d + 0.0062, 8), '#ffffff'], [schlauch([[s * 0.026, 1.624, z(s * 0.03, 1.62) + 0.003, 0.0032], [s * 0.046, frau ? 1.633 : 1.63, z(s * 0.045, 1.63) + 0.003, 0.0042], [s * 0.066, 1.624, z(s * 0.06, 1.62) + 0.001, 0.0025]], 6, 8), braue]); if (frau) t.push([schlauch([[s * 0.05, y + 0.014, d + 0.004, 0.0026], [s * 0.061, y + 0.019, z(s * 0.06, 1.6) + 0.004, 0.0015]], 5, 3), '#1d1626']); }
    t.push([schlauch([[-0.029, 1.507, z(-0.03, 1.51) + 0.002, 0.0026], [0, 1.495, z(0, 1.49) + 0.0035, 0.0042], [0.029, 1.507, z(0.03, 1.51) + 0.002, 0.0026]], 6, 10), mund]);
    return verbinden(t).translate(-j.kopf.x, -j.kopf.y, -j.kopf.z);
  })();
  return new THREE.Mesh(geo, mat);
}
const dreh = (v, n) => new THREE.Quaternion().setFromUnitVectors(v.clone().normalize(), n.clone().normalize());
// haltung: 'arbeit' (Hände vorn), 'locker' (Arme hängen), 'sitz' (Hände an der Tastatur)
export function mensch({ art, shirt, hair, skin, hose, schuh = 0xf4f6fc, haltung, bunt }) {
  const A = ART[art], j = A.j, mesh = new THREE.SkinnedMesh(A.geo, stoff(art, [hose, shirt, hair, skin, schuh])), B = {}, liste = KNOCHEN.map((n, i) => { const b = B[n] = new THREE.Bone(), e = ELTERN[i]; b.position.copy(j[n]); if (e >= 0) { b.position.sub(j[KNOCHEN[e]]); B[KNOCHEN[e]].add(b); } return b; });
  mesh.add(B.rumpf); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(liste)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; B.kopf.add(gesicht(art, hair, skin, bunt));
  for (const [L, s] of [['L', 1], ['R', -1]]) { // Arme aus der Grundhaltung ans Ziel drehen
    const ziel = haltung === 'locker' ? [V(s * 0.245, 1.055, -0.015), V(s * 0.262, 0.83, 0.075)] : haltung === 'sitz' ? [V(s * 0.27, 1.09, 0.1), V(s * 0.15, 1.13, 0.4)] : [V(s * 0.275, 1.075, 0.05), V(s * 0.185, 0.985, 0.36)];
    const o = dreh(j['unter' + L].clone().sub(j['arm' + L]), ziel[0].clone().sub(j['arm' + L])), u = dreh(j['hand' + L].clone().sub(j['unter' + L]), ziel[1].clone().sub(ziel[0]));
    B['arm' + L].quaternion.copy(o); B['unter' + L].quaternion.copy(o.clone().invert().multiply(u));
    if (haltung === 'sitz') { B['bein' + L].rotation.x = -1.5; B['wade' + L].rotation.x = 1.45; }
  }
  return { mesh, B, ruhe: Object.fromEntries(KNOCHEN.map(n => [n, B[n].quaternion.clone()])) };
}
// Knochen aus der Ruhehaltung um die Querachse des Körpers schwingen
const QX = new THREE.Quaternion(), X = V(1, 0, 0); export const schwing = (m, n, w) => { m.B[n].quaternion.copy(QX.setFromAxisAngle(X, w)).multiply(m.ruhe[n]); };

// ---------- Geräte ----------
import GERAETE from './geraete-daten.js';
const geraete = {};
await Promise.all(Object.keys(GERAETE).map(async n => {
  const d = GERAETE[n], g = new THREE.BufferGeometry(), t = new THREE.Texture(await bild(new URL(`geraet-${n}.webp`, import.meta.url).href));
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(roh(d.p, Int16Array), v => v * d.s), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(roh(d.nrm, Int8Array), v => v / 127), 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(roh(d.uv, Uint16Array), v => v / 65535), 2)); g.setIndex(new THREE.BufferAttribute(roh(d.i, Uint16Array), 1));
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.needsUpdate = true; geraete[n] = [g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.42 })];
}));
export const geraet = n => geraete[n];
