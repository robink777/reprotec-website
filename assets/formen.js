// Runde Grundformen für den 3D-Laden: weiche Quader, Schläuche mit wechselndem Radius, Figuren, Fahrzeuge
import * as THREE from './three.module.min.js';
const PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Quader mit weich gerundeten Kanten
export function rund(w, h, d, r, n = 1) {
  r = Math.min(r, w / 2.02, h / 2.02, d / 2.02); const s = n * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, s, s, s), p = g.attributes.position, nor = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3(), half = [w / 2 - r, h / 2 - r, d / 2 - r];
  const grid = (t, i) => { const k = Math.round((t + 0.5) * s); return k <= n ? [-half[i], (k - n) / n || 0] : [half[i], (k - n - 1) / n || 0]; };
  for (let i = 0; i < p.count; i++) {
    const a = [p.getX(i), p.getY(i), p.getZ(i)].map(grid); c.set(a[0][0], a[1][0], a[2][0]); v.set(a[0][1], a[1][1], a[2][1]);
    // Auf jeder Seitenfläche liegt mindestens eine Koordinate am Rand, die Richtung ergibt die Rundung
    v.normalize(); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); nor.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
// Schlauch durch Punkte [x, y, z, Radius quer, Radius tief], an beiden Enden rund geschlossen
export function schlauch(pts, seg = 12, rings = 10, up = [0, 0, 1]) {
  const at = t => { const n = pts.length - 1, x = clamp(t) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n, i + 2)]; return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
  const full = pts.map(p => (p.length > 4 ? p : [...p, p[3]])); pts = full;
  const pos = [], idx = [], T = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3(), Z = new THREE.Vector3(...up), rows = [];
  const cap = 4; for (let i = 0; i < cap; i++) rows.push([0, Math.sin(i / cap * PI / 2), -Math.cos(i / cap * PI / 2)]); for (let i = 0; i <= rings; i++) rows.push([i / rings, 1, 0]); for (let i = cap - 1; i >= 0; i--) rows.push([1, Math.sin(i / cap * PI / 2), Math.cos(i / cap * PI / 2)]);
  for (const [t, k, o] of rows) {
    const p = at(t), a = at(t - 0.02), b = at(t + 0.02); T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); V.copy(Z).addScaledVector(T, -Z.dot(T)).normalize(); U.crossVectors(T, V);
    const r = Math.min(p[3], p[4]) * 0.8 * o;
    for (let j = 0; j < seg; j++) { const w = j / seg * PI * 2, x = Math.cos(w) * p[3] * k, y = Math.sin(w) * p[4] * k; pos.push(p[0] + U.x * x + V.x * y + T.x * r, p[1] + U.y * x + V.y * y + T.y * r, p[2] + U.z * x + V.z * y + T.z * r); }
  }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Teile mit Eckenfarben zu einem Körper verbinden
export function verbinden(list) {
  const P = [], N = [], K = [], c = new THREE.Color();
  for (const [geo, col, m] of list) { const g = geo.index ? geo.toNonIndexed() : geo; if (m) g.applyMatrix4(m); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); c.set(col); for (let i = 0; i < g.attributes.position.count; i++) K.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g;
}
// Normalen über flache Knicke hinweg glätten
export function glatt(geo, winkel = 0.7) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = new Float32Array(p.count * 3), F = [], at = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), lim = Math.cos(winkel);
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); const f = b.sub(a).cross(c.sub(a)).clone(); f.u = f.clone().normalize(); F.push(f); for (let k = 0; k < 3; k++) { const key = [p.getX(i + k), p.getY(i + k), p.getZ(i + k)].map(x => Math.round(x * 2e3)).join(); if (!at.has(key)) at.set(key, []); at.get(key).push(f); } }
  for (let i = 0; i < p.count; i++) { const f = F[Math.floor(i / 3)], key = [p.getX(i), p.getY(i), p.getZ(i)].map(x => Math.round(x * 2e3)).join(); a.set(0, 0, 0); for (const o of at.get(key)) if (o.u.dot(f.u) > lim) a.add(o); a.normalize(); n.set([a.x, a.y, a.z], i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return g;
}
export const kugel = (rx, ry, rz, x, y, z, n = 14, rot) => { const g = new THREE.SphereGeometry(1, n, Math.round(n * 0.75)); const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(rx, ry, rz)); return g.applyMatrix4(m); };

// ---------- Fahrzeuge ----------
// Umriss mit gerundeten Ecken
export function linie(pts, r = 0.16) { const s = new THREE.Shape(), n = pts.length, V = i => new THREE.Vector2(...pts[(i + n) % n]); for (let i = 0; i < n; i++) { const p = V(i), a = V(i - 1), b = V(i + 1), k = Math.min(r, p.distanceTo(a) * 0.45, p.distanceTo(b) * 0.45), u = p.clone().add(a.sub(p).setLength(k)), w = p.clone().add(b.sub(p).setLength(k)); if (i) s.lineTo(u.x, u.y); else s.moveTo(u.x, u.y); s.quadraticCurveTo(p.x, p.y, w.x, w.y); } s.closePath(); return s; }
const gitter = (nu, nv, f) => { const pos = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
// typ: top = Dachlinie von hinten unten nach vorn unten, hb = halbe Breite, ab = Höhe, ab der die Seite einzieht
const TYP = {
  pkw: { top: [[-1.98, 0.25], [-2.13, 0.5], [-2.13, 0.82], [-1.98, 0.99], [-1.72, 1.08], [-1.3, 1.34], [-0.75, 1.46], [-0.1, 1.48], [0.35, 1.42], [0.75, 1.2], [1.08, 1.0], [1.6, 0.92], [1.95, 0.8], [2.1, 0.62], [2.12, 0.42], [1.96, 0.25]], ab: 0.86, ein: 0.42, r: 0.1, y0: 0.24, bug: 0.17 },
  bus: { top: [[-2.44, 0.27], [-2.58, 0.6], [-2.58, 1.4], [-2.56, 2.05], [-2.42, 2.3], [-1.6, 2.36], [0, 2.38], [1.05, 2.36], [1.4, 2.24], [1.75, 1.76], [2.05, 1.33], [2.4, 1.18], [2.58, 0.96], [2.62, 0.6], [2.48, 0.27]], ab: 1.1, ein: 0.07, r: 0.17, y0: 0.26, bug: 0.1 },
};
export function karosserie(art, breite) {
  const T = TYP[art], hb = breite / 2, n = T.top.length - 1, L = 2.15 * (art === 'bus' ? 1.2 : 1);
  const oben = t => { const x = clamp(t) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i, a = T.top[Math.max(0, i - 1)], b = T.top[i], c = T.top[i + 1], d = T.top[Math.min(n, i + 2)]; return [0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
  const nach = t => { const a = oben(t - 0.01), b = oben(t + 0.01), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const Z = (x, y) => hb * (1 - T.ein * Math.max(0, y - T.ab) - 0.05 * clamp((0.55 - y) * 3)) * (1 - T.bug * Math.pow(clamp(Math.abs(x) / L), 5));
  const xs = T.top.map(p => p[0]), x0 = Math.min(...xs) + 0.26, x1 = Math.max(...xs) - 0.28, R = T.r, q = [];
  for (let k = 0; k <= 10; k++) q.push(['s', k / 10]); for (const k of [0.25, 0.5, 0.75, 1]) q.push(['r', k]); for (const k of [0.4, 1]) q.push(['d', k]);
  const reihe = [...q.map(a => [...a, 1]), ...q.slice(0, -1).reverse().map(a => [...a, -1])];
  const punkt = (t, [was, k, s]) => { const p = oben(t), m = nach(t), ix = p[0] - m[0] * R, iy = Math.max(T.y0, p[1] - m[1] * R), bx = clamp(ix, x0, x1);
    if (was === 's') { const x = mix(bx, ix, k), y = mix(T.y0, iy, k); return [x, y, s * Z(x, y)]; }
    const w = was === 'r' ? k * PI / 2 : PI / 2, x = ix + m[0] * R * Math.sin(w), y = iy + m[1] * R * Math.sin(w), z = Z(ix, iy) - R + R * Math.cos(w); return [x + (was === 'd' ? m[0] * 0.02 * k : 0), y + (was === 'd' ? m[1] * 0.02 * k : 0), s * (was === 'd' ? z * (1 - k) : z)]; };
  const geo = gitter(96, reihe.length - 1, (u, v) => punkt(u, reihe[Math.round(v * (reihe.length - 1))]));
  // Fläche auf der Seite: Ecken hinten unten, vorn unten, vorn oben, hinten oben; eck = 0 bleibt scharfkantig (für Aufdrucke)
  const seite = ([a, b, c, d], s = 1, ab = 0.006, eck = 7) => { const g = gitter(18, 10, (u, v) => {
    let U = u * 2 - 1, V = v * 2 - 1; if (eck) { const m = Math.pow(Math.pow(Math.abs(U), eck) + Math.pow(Math.abs(V), eck), 1 / eck), M = Math.max(Math.abs(U), Math.abs(V)); if (m) { U *= M / m; V *= M / m; } } u = (U + 1) / 2; v = (V + 1) / 2;
    const x = mix(mix(a[0], b[0], u), mix(d[0], c[0], u), v), y = mix(mix(a[1], b[1], u), mix(d[1], c[1], u), v); return [x, y, s * (Z(x, y) + ab)]; }); if (s < 0) g.index.array.forEach((_, i, A) => { if (i % 3 === 0) [A[i], A[i + 1]] = [A[i + 1], A[i]]; }); g.computeVertexNormals(); return g; };
  // Front- oder Heckscheibe zwischen zwei Stellen der Dachlinie (gezählt in Punkten)
  const scheibe = (t0, t1, z0 = -0.94, z1 = 0.94, ab = 0.026) => gitter(12, 8, (u, v) => { let U = u * 2 - 1, V = v * 2 - 1; const e = Math.pow(Math.pow(Math.abs(U), 7) + Math.pow(Math.abs(V), 7), 1 / 7), M = Math.max(Math.abs(U), Math.abs(V)); if (e) { U *= M / e; V *= M / e; } const t = mix(t0, t1, (V + 1) / 2) / n, p = oben(t), m = nach(t), z = (Z(p[0] - m[0] * R, p[1] - m[1] * R) - R * 0.55); return [p[0] + m[0] * ab, p[1] + m[1] * ab, mix(z1, z0, (U + 1) / 2) * z]; });
  const fuge = (pts, s) => schlauch(pts.map(([x, y]) => [x, y, s * (Z(x, y) + 0.001), 0.008, 0.005]), 5, pts.length * 4);
  return { geo, seite, scheibe, fuge, Z, oben: k => oben(k / n), R };
}
export function rad(r, b = 0.2) {
  const t = '#1c2238', f = '#dfe4ee', d = '#8d97ad', l = [[new THREE.TorusGeometry(r * 0.76, r * 0.25, 12, 30).applyMatrix4(new THREE.Matrix4().makeScale(1, 1, b / (r * 0.5))), t], [new THREE.CylinderGeometry(r * 0.6, r * 0.6, b * 0.5, 26).rotateX(PI / 2), d], [kugel(r * 0.14, r * 0.14, b * 0.42, 0, 0, 0, 10), f], [new THREE.TorusGeometry(r * 0.57, r * 0.045, 8, 28).translate(0, 0, b * 0.34), f], [new THREE.TorusGeometry(r * 0.57, r * 0.045, 8, 28).translate(0, 0, -b * 0.34), f]];
  for (let i = 0; i < 5; i++) for (const s of [1, -1]) l.push([rund(r * 0.13, r * 0.5, 0.025, 0.01).translate(0, r * 0.32, 0).rotateZ(i * PI * 0.4).translate(0, 0, s * b * 0.33), f]);
  return verbinden(l);
}
// Krone oder Wolke: Kugeln, die weich ineinander übergehen, oben hell und unten dunkler
export function krone(seed, tief, hell, n = 26, flach = 0) {
  const g = new THREE.SphereGeometry(1, 34, 24), p = g.attributes.position, v = new THREE.Vector3(), rnd = i => { const x = Math.sin(seed * 91.7 + i * 47.3) * 43758.5; return x - Math.floor(x); }, a = new THREE.Color(tief), b = new THREE.Color(hell), o = new THREE.Color(), K = [], B = [], tal = [];
  for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y), w = i * 2.39996 + seed; B.push([new THREE.Vector3(Math.cos(w) * r, y, Math.sin(w) * r), 0.8 + rnd(i) * 0.4]); }
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let s = 0; for (const [d, m] of B) s += Math.exp(26 * (v.dot(d) - 1) + m * 2.2); const k = 0.76 + Math.log(s + 0.02) * 0.085; tal.push(k); p.setXYZ(i, v.x * k, Math.max(flach ? -flach : -9, v.y * k), v.z * k); }
  const lo = Math.min(...tal), hi = Math.max(...tal); g.computeVertexNormals(); for (let i = 0; i < p.count; i++) { o.lerpColors(a, b, clamp(p.getY(i) * 0.42 + 0.42 + ((tal[i] - lo) / (hi - lo) - 0.6) * 0.3)); K.push(o.r, o.g, o.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g;
}
// Zylinder mit gerundeten Kanten
export function walze(r, h, seg = 24) { const e = Math.min(0.028, h * 0.3, r * 0.3), p = [[0, -h / 2]]; for (const k of [0, 0.5, 1]) p.push([r - e + e * Math.sin(k * PI / 2), -h / 2 + e - e * Math.cos(k * PI / 2)]); for (const k of [1, 0.5, 0]) p.push([r - e + e * Math.sin(k * PI / 2), h / 2 - e + e * Math.cos(k * PI / 2)]); p.push([0, h / 2]); return glatt(new THREE.LatheGeometry(p.map(a => new THREE.Vector2(Math.max(0.00001, a[0]), a[1])), seg), 0.95); }
