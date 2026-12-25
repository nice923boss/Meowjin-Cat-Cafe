// Procedural modelling kit: everything static in the café is accumulated into a few big vertex batches.
import * as THREE from 'three';
import { L, TILE } from './textures.js';

const v = new THREE.Vector3(), nm = new THREE.Matrix3(), c = new THREE.Color();
export const EMI = { none: 0, lamp: 1, neon: 2, fire: 3, city: 4, fairy: 5 };

export class Batch {
  constructor(name) { this.name = name; this.P = []; this.N = []; this.U = []; this.C = []; this.M = []; this.I = []; this.stack = [new THREE.Matrix4()]; this.fixN(); this.paint(0xffffff); }
  get m() { return this.stack[this.stack.length - 1]; }
  fixN() { nm.getNormalMatrix(this.m); this.nm = nm.clone(); this.flip = this.m.determinant() < 0; }
  // run fn inside a local frame
  at(x, y, z, fn, o = {}) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), s = o.s ?? 1, sv = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
    this.stack.push(new THREE.Matrix4().multiplyMatrices(this.m, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, sv))); this.fixN();
    fn(); this.stack.pop(); this.fixN(); return this;
  }
  paint(color, layer = 0, rough = 0.6, metal = 0, emi = 0, str = 1) { c.set(color); this.col = [c.r, c.g, c.b]; this.mat = [layer, rough * 255, metal * 255, emi ? emi * 32 + Math.round(str * 31) : 0]; this.tile = TILE[layer]; return this; }
  vert(x, y, z, nx, ny, nz, u, w) {
    v.set(x, y, z).applyMatrix4(this.m); this.P.push(v.x, v.y, v.z);
    v.set(nx, ny, nz).applyMatrix3(this.nm).normalize(); this.N.push(v.x, v.y, v.z);
    this.U.push(u / this.tile, w / this.tile); this.C.push(...this.col); this.M.push(...this.mat); return this.P.length / 3 - 1;
  }
  tri(a, b, d) { if (this.flip) this.I.push(a, d, b); else this.I.push(a, b, d); }
  quad(a, b, d, e) { this.tri(a, b, d); this.tri(a, d, e); }

  // Bevelled box, (x, y, z) is the centre of its base.
  box(x, y, z, w, h, d, r = 0.012) {
    y += h / 2; const hx = w / 2, hy = h / 2, hz = d / 2; r = Math.min(r, hx * 0.9, hy * 0.9, hz * 0.9);
    const dims = [w, h, d], id = {}, ax = [[0, 2, 1], [1, 0, 2], [2, 0, 1]];
    for (const [a, b, e] of ax) for (const s of [1, -1]) {
      const along = dims[b] >= dims[e], n = [0, 0, 0]; n[a] = s; const f = [];
      for (const [sb, se] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = [0, 0, 0]; p[a] = s * (dims[a] / 2); p[b] = sb * (dims[b] / 2 - r); p[e] = se * (dims[e] / 2 - r);
        const q = [x + p[0] + hx, y + p[1] + hy, z + p[2] + hz]; // offsets keep neighbouring boards from sharing grain
        const i = this.vert(x + p[0], y + p[1], z + p[2], ...n, along ? q[b] : q[e], along ? q[e] + (b === 0 ? y : 0) * 0.37 : q[b] + q[a] * 0.37);
        const sg = [0, 0, 0]; sg[a] = s; sg[b] = sb; sg[e] = se; id[a + '' + sg] = i; f.push(i);
      }
      const ccw = (a === 0 ? -s : a === 1 ? -s : s) > 0; if (ccw) this.quad(f[0], f[1], f[2], f[3]); else this.quad(f[0], f[3], f[2], f[1]);
    }
    if (r <= 0) return this;
    const S = [1, -1], F = (a, sg) => id[a + '' + sg];
    for (const sy of S) for (const sz of S) this.face4(F(1, [-1, sy, sz]), F(1, [1, sy, sz]), F(2, [1, sy, sz]), F(2, [-1, sy, sz]), [0, sy, sz]);
    for (const sx of S) for (const sz of S) this.face4(F(0, [sx, -1, sz]), F(0, [sx, 1, sz]), F(2, [sx, 1, sz]), F(2, [sx, -1, sz]), [sx, 0, sz]);
    for (const sx of S) for (const sy of S) this.face4(F(0, [sx, sy, -1]), F(0, [sx, sy, 1]), F(1, [sx, sy, 1]), F(1, [sx, sy, -1]), [sx, sy, 0]);
    for (const sx of S) for (const sy of S) for (const sz of S) { const g = [sx, sy, sz], a = F(0, g), b = F(1, g), e = F(2, g); if (sx * sy * sz > 0) this.tri(a, b, e); else this.tri(a, e, b); }
    return this;
  }
  face4(a, b, d, e, n) { // emit with winding that matches the outward direction n (local axes)
    const P = this.P, g = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], A = g(a), B = g(b), D = g(d);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = D[0] - A[0], wy = D[1] - A[1], wz = D[2] - A[2];
    v.set(...n).applyMatrix3(this.nm); const s = (uy * wz - uz * wy) * v.x + (uz * wx - ux * wz) * v.y + (ux * wy - uy * wx) * v.z;
    if (s > 0) this.I.push(a, b, d, a, d, e); else this.I.push(a, d, b, a, e, d);
  }
  // Surface of revolution around y. profile: [[radius, y], ...] bottom to top on the outside.
  lathe(x, y, z, prof, seg = 20, o = {}) {
    const n = prof.length, base = this.P.length / 3, arc = o.arc ?? Math.PI * 2, a0 = o.a0 ?? 0; let len = 0; const acc = [0];
    for (let i = 1; i < n; i++) { len += Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]); acc.push(len); }
    const nr = prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(n - 1, i + 1)]; let dx = b[1] - a[1], dy = -(b[0] - a[0]); const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; });
    const rm = Math.max(...prof.map((p) => p[0]));
    for (let j = 0; j <= seg; j++) { const a = a0 + arc * j / seg, s = Math.sin(a), k = Math.cos(a); for (let i = 0; i < n; i++) this.vert(x + prof[i][0] * s, y + prof[i][1], z + prof[i][0] * k, nr[i][0] * s, nr[i][1], nr[i][0] * k, a * rm, acc[i]); }
    for (let j = 0; j < seg; j++) for (let i = 0; i < n - 1; i++) { const a = base + j * n + i, b = a + n; this.quad(a, b, b + 1, a + 1); }
    return this;
  }
  // Cylinder / cone with softened rims; (x, y, z) centre of the base.
  cyl(x, y, z, r0, r1, h, seg = 18, b = 0.006) {
    b = Math.min(b, h * 0.4, Math.max(r0, r1) * 0.5); const k = 0.4;
    return this.lathe(x, y, z, [[0, 0], [Math.max(0, r0 - b), 0], [Math.max(0, r0 - b * k), b * 0.2], [r0, b], [r1, h - b], [Math.max(0, r1 - b * k), h - b * 0.2], [Math.max(0, r1 - b), h], [0, h]], seg);
  }
  // Superellipsoid: e = 1 sphere, smaller = boxier (cushions).
  blob(x, y, z, rx, ry, rz, e = 1, su = 18, sv = 12) {
    const base = this.P.length / 3, pw = (t) => Math.sign(t) * Math.pow(Math.abs(t), e);
    for (let i = 0; i <= sv; i++) { const p = Math.PI * (i / sv - 0.5), cp = Math.cos(p), sp = Math.sin(p);
      for (let j = 0; j <= su; j++) { const a = Math.PI * 2 * j / su, ca = Math.cos(a), sa = Math.sin(a), X = pw(cp) * pw(sa), Y = pw(sp), Z = pw(cp) * pw(ca), q = 2 / e - 1;
        const nn = (t, r) => Math.sign(t) * Math.pow(Math.abs(t) + 1e-6, q) / r; this.vert(x + X * rx, y + Y * ry, z + Z * rz, nn(X, rx), nn(Y, ry), nn(Z, rz), Math.abs(Y) > 0.72 ? x + X * rx : a * (rx + rz) / 2, Math.abs(Y) > 0.72 ? z + Z * rz : y + Y * ry); } }
    const w = su + 1; for (let i = 0; i < sv; i++) for (let j = 0; j < su; j++) { const a = base + i * w + j; this.quad(a, a + 1, a + w + 1, a + w); }
    return this;
  }
  tube(pts, r, seg = 8, o = {}) {
    const curve = pts.length > 2 && !o.straight ? new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), !!o.closed) : null, n = o.n || (curve ? pts.length * 5 : pts.length - 1);
    const P = curve ? curve.getSpacedPoints(n) : pts.map((p) => new THREE.Vector3(...p)), base = this.P.length / 3, T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(); let len = 0;
    const rad = typeof r === 'function' ? r : () => r;
    P.forEach((p, i) => {
      T.subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]).normalize(); if (o.closed && (i === 0 || i === P.length - 1)) T.subVectors(P[1], P[P.length - 2]).normalize();
      if (i === 0) A.set(Math.abs(T.y) > 0.9 ? 1 : 0, Math.abs(T.y) > 0.9 ? 0 : 1, 0); else len += p.distanceTo(P[i - 1]);
      A.addScaledVector(T, -A.dot(T)).normalize(); B.crossVectors(T, A); const R = rad(i / (P.length - 1));
      for (let j = 0; j <= seg; j++) { const a = Math.PI * 2 * j / seg, ca = Math.cos(a), sa = Math.sin(a), nx = A.x * ca + B.x * sa, ny = A.y * ca + B.y * sa, nz = A.z * ca + B.z * sa; this.vert(p.x + nx * R, p.y + ny * R, p.z + nz * R, nx, ny, nz, a * Math.max(R, 0.02), len); }
    });
    const w = seg + 1; for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < seg; j++) { const a = base + i * w + j; this.quad(a, a + 1, a + w + 1, a + w); }
    if (!o.closed && o.cap !== false) for (const [i, s] of [[0, -1], [P.length - 1, 1]]) { const p = P[i]; T.subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]).normalize().multiplyScalar(s); const m = this.vert(p.x, p.y, p.z, T.x, T.y, T.z, 0, 0), b = base + i * w; for (let j = 0; j < seg; j++) if (s > 0) this.tri(m, b + j, b + j + 1); else this.tri(m, b + j + 1, b + j); }
    return this;
  }
  torus(x, y, z, R, r, o = {}) { const n = o.n || 24, p = []; for (let i = 0; i < n; i++) { const a = Math.PI * 2 * i / n; p.push(o.axis === 'x' ? [x, y + Math.cos(a) * R, z + Math.sin(a) * R] : o.axis === 'z' ? [x + Math.cos(a) * R, y + Math.sin(a) * R, z] : [x + Math.cos(a) * R, y, z + Math.sin(a) * R]); } return this.tube(p, r, o.seg || 8, { closed: true, n: n * 1 }); }
  // Tessellated rectangle: origin corner, two edge vectors (normal = u x v), optional hole test.
  sheet(o, u, w, step = 0.3, hole = null, cuts = null) {
    const lu = Math.hypot(...u), lv = Math.hypot(...w), nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0], nl = Math.hypot(nx, ny, nz);
    const split = (len, extra) => { const e = [0, len, ...(extra || []).filter((t) => t > 0 && t < len)].sort((a, b) => a - b), r = []; for (let i = 0; i < e.length - 1; i++) { const d = e[i + 1] - e[i]; if (d < 1e-5) continue; const n = Math.max(1, Math.round(d / step)); for (let j = 0; j < n; j++) r.push(e[i] + d * j / n); } r.push(len); return r; };
    const su = split(lu, cuts?.[0]), sw = split(lv, cuts?.[1]), base = this.P.length / 3, W = su.length;
    for (const b of sw) for (const a of su) this.vert(o[0] + u[0] * a / lu + w[0] * b / lv, o[1] + u[1] * a / lu + w[1] * b / lv, o[2] + u[2] * a / lu + w[2] * b / lv, nx / nl, ny / nl, nz / nl, a, b);
    for (let j = 0; j < sw.length - 1; j++) for (let i = 0; i < W - 1; i++) { if (hole && hole((su[i] + su[i + 1]) / 2, (sw[j] + sw[j + 1]) / 2)) continue; const a = base + j * W + i; this.quad(a, a + 1, a + W + 1, a + W); }
    return this;
  }
  disc(x, y, z, r, seg = 28, rings = 4, down = false) {
    const base = this.P.length / 3, s = down ? -1 : 1; this.vert(x, y, z, 0, s, 0, x, z);
    for (let i = 1; i <= rings; i++) for (let j = 0; j <= seg; j++) { const a = Math.PI * 2 * j / seg, q = r * i / rings; this.vert(x + Math.sin(a) * q, y, z + Math.cos(a) * q, 0, s, 0, x + Math.sin(a) * q, z + Math.cos(a) * q); }
    const w = seg + 1; for (let j = 0; j < seg; j++) { const a = base + 1 + j; if (s > 0) this.tri(base, a, a + 1); else this.tri(base, a + 1, a); for (let i = 0; i < rings - 1; i++) { const p = a + i * w; if (s > 0) this.quad(p, p + w, p + w + 1, p + 1); else this.quad(p, p + 1, p + w + 1, p + w); } }
    return this;
  }
  geo(g) { // import a three.js geometry (extruded shapes)
    g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal; let q = -1;
    for (let i = 0; i < p.count; i++) { const an = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = this.vert(x, y, z, n.getX(i), n.getY(i), n.getZ(i), an[0] > 0.8 ? z : x, an[1] > 0.8 ? z : y); if (i % 3 === 0) q = k; else if (i % 3 === 2) this.tri(q, q + 1, q + 2); }
    g.dispose(); return this;
  }
  extrude(shape, depth, bevel = 0.01, seg = 8) { return this.geo(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: seg })); }
  build() {
    const g = new THREE.BufferGeometry(), n = this.P.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.N), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.U), 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.C), 3)); g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(this.M.map((q) => Math.max(0, Math.min(255, Math.round(q))))), 4));
    g.setAttribute('aLight', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(255), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.I), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    this.P = this.N = this.U = this.C = this.M = this.I = null; return g;
  }
}
// cat-head outline used all over the café (ears up), centred, unit = half width
export function catShape(s = 1, ear = 1) {
  const h = new THREE.Shape(); h.moveTo(-0.98 * s, -0.05 * s); h.bezierCurveTo(-1.02 * s, 0.3 * s, -0.95 * s, 0.5 * s, -0.9 * s, (0.62 + 0.5 * ear) * s); h.quadraticCurveTo(-0.86 * s, (0.72 + 0.5 * ear) * s, -0.76 * s, (0.63 + 0.47 * ear) * s); h.lineTo(-0.36 * s, 0.76 * s); h.quadraticCurveTo(0, 0.84 * s, 0.36 * s, 0.76 * s); h.lineTo(0.76 * s, (0.63 + 0.47 * ear) * s); h.quadraticCurveTo(0.86 * s, (0.72 + 0.5 * ear) * s, 0.9 * s, (0.62 + 0.5 * ear) * s); h.bezierCurveTo(0.95 * s, 0.5 * s, 1.02 * s, 0.3 * s, 0.98 * s, -0.05 * s); h.bezierCurveTo(0.9 * s, -0.6 * s, 0.5 * s, -0.8 * s, 0, -0.8 * s); h.bezierCurveTo(-0.5 * s, -0.8 * s, -0.9 * s, -0.6 * s, -0.98 * s, -0.05 * s); return h;
}
export function pawShapes(s = 1) { const e = (x, y, rx, ry, r = 0) => { const q = new THREE.Shape(); q.absellipse(x * s, y * s, rx * s, ry * s, 0, Math.PI * 2, false, r); return q; }; return [e(0, -0.25, 0.5, 0.4), e(-0.62, 0.22, 0.2, 0.27, 0.35), e(-0.23, 0.58, 0.21, 0.29, 0.1), e(0.23, 0.58, 0.21, 0.29, -0.1), e(0.62, 0.22, 0.2, 0.27, -0.35)]; }
export { L };
