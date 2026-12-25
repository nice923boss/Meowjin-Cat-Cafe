// Pure geometry generator (no three.js): turns a breed description into skinned vertex arrays.
// Runs inside a worker so the page stays responsive while the cats are being sculpted.
import { clamp, lerp, smooth, rng, fbm, noise3, D2R } from '../core/math.js';
import { ellipsoid, cone, along, evalField, mesh } from './sdf.js';

export const BONE = {
  pelvis: 0, spine: 1, chest: 2, neck: 3, head: 4, jaw: 5, earL: 6, earR: 7,
  fL: 8, fR: 11, hL: 14, hR: 18, tail: 22,
  eyeL: 29, eyeR: 30, lidUL: 31, lidUR: 32, lidLL: 33, lidLR: 34,
};
export const PARENT = [
  -1, 0, 1, 2, 3, 4, 4, 4,
  2, 8, 9, 2, 11, 12,
  0, 14, 15, 16, 0, 18, 19, 20,
  0, 22, 23, 24, 25, 26, 27,
  4, 4, 4, 4, 4, 4,
];
export const TAIL_SEGS = 7;

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function skeleton(b) {
  const { len: L, leg: H, chest, girth: G } = b.body, S = b.head.size;
  const y = 0.158 + 0.067 * H, R = 0.062 * S, J = [];
  J[0] = [0, y, -0.13 * L]; J[1] = [0, y + 0.008, -0.03 * L]; J[2] = [0, y + 0.005, 0.07 * L];
  J[3] = [0, y + 0.03, 0.128 * L]; J[4] = [0, y + 0.03 + 0.05 * S, 0.128 * L + 0.05];
  const C = [0, J[4][1] + 0.034 * S, J[4][2] + 0.03 * S];
  J[5] = [0, C[1] - 0.34 * R, C[2] + 0.18 * R];
  const ex = 0.56 * b.head.wide;
  J[6] = [ex * R, C[1] + 0.66 * R, C[2] - 0.1 * R]; J[7] = [-ex * R, C[1] + 0.66 * R, C[2] - 0.1 * R];
  for (const s of [1, -1]) {
    const f = s > 0 ? 8 : 11, h = s > 0 ? 14 : 18, sx = s * 0.043 * chest, hx = s * 0.045 * G;
    J[f] = [sx, y - 0.035, 0.095 * L]; J[f + 1] = [sx * 1.02, 0.115 * H, 0.082 * L]; J[f + 2] = [sx, 0.036 * H, 0.096 * L];
    J[h] = [hx, y - 0.025, -0.13 * L]; J[h + 1] = [hx * 1.12, 0.125 * H, -0.09 * L];
    J[h + 2] = [hx * 1.02, 0.062 * H, -0.168 * L]; J[h + 3] = [hx * 1.02, 0.016, -0.152 * L];
  }
  const ts = 0.041 * b.tail.len;
  for (let i = 0; i < TAIL_SEGS; i++) J[22 + i] = [0, y + 0.014, -0.182 * L - i * ts];
  const e = eyeSpec(b, R);
  for (const s of [1, -1]) {
    const c = [C[0] + s * e.x * R, C[1] + e.y * R, C[2] + e.z * R], o = s > 0 ? 0 : 1;
    J[29 + o] = c; J[31 + o] = c; J[33 + o] = c;
  }
  return { J, R, C, y, ts };
}

export function eyeSpec(b, R) {
  const flat = clamp(1 - b.head.muzzle, 0, 1);
  return { x: 0.43 * lerp(1, b.head.wide, 0.7), y: 0.02 - flat * 0.04, z: 0.6 - flat * 0.03, r: 0.29 * b.eye.size * R };
}

function buildPrims(b, sk) {
  const { J, R, C, y } = sk, { len: L, leg: H, chest: ch, belly: be, girth: G, legR: lr } = b.body, hd = b.head;
  const P = [], h = (x, yy, z) => [C[0] + x * R, C[1] + yy * R, C[2] + z * R];
  const zs = [J[0][2], J[1][2], J[2][2], J[3][2] + 0.02 * L];
  const torsoW = (x, yy, z) => {
    if (z <= zs[0]) return [[0, 1]];
    for (let i = 0; i < 3; i++) if (z < zs[i + 1]) { const t = smooth(zs[i], zs[i + 1], z); return [[i, 1 - t], [i + 1, t]]; }
    return [[3, 1]];
  };
  const T = (f, k, bone, zone) => P.push({ f, k, bone, zone, w: torsoW });
  const one = (f, k, bone, zone) => P.push({ f, k, bone, zone, w: () => [[bone, 1]] });
  // limb segment that hands over to its parent and child around the joints
  const seg = (a, c, ra, rb, k, bone, parent, child, zone) => P.push({
    f: cone(a, c, ra, rb), k, bone, zone,
    w: (px, py, pz) => {
      const t = along(a, c, px, py, pz), up = parent >= 0 ? 0.5 * (1 - smooth(-0.05, 0.3, t)) : 0, dn = child >= 0 ? 0.5 * smooth(0.7, 1.05, t) : 0;
      return [[bone, 1 - up - dn], [parent, up], [child, dn]];
    },
  });

  T(ellipsoid([0, y - 0.01, -0.118 * L], [0.055 * G, 0.06 * G, 0.072 * L]), 0.03, 0, 'back');
  T(ellipsoid([0, y - 0.015, -0.02 * L], [0.056 * G * be, 0.06 * G * be, 0.105 * L]), 0.04, 1, 'back');
  T(ellipsoid([0, y - 0.014, 0.072 * L], [0.054 * ch * G ** 0.5, 0.068 * ch, 0.07 * L]), 0.04, 2, 'back');
  T(ellipsoid([0, y - 0.004, 0.112 * L], [0.044 * ch, 0.052 * ch, 0.042]), 0.03, 2, 'chest');
  const nk = h(0, -0.3, -0.38);
  P.push({
    f: cone([0, y + 0.01, 0.092 * L], nk, 0.047 * ch, 0.043 * hd.size), k: 0.035, bone: 3, zone: 'neck',
    w: (px, py, pz) => {
      const t = along([0, y + 0.01, 0.092 * L], nk, px, py, pz);
      if (t < 0.45) { const u = smooth(0, 0.45, t); return [[2, 1 - u], [3, u]]; }
      const u = smooth(0.45, 1, t); return [[3, 1 - u * 0.75], [4, u * 0.75]];
    },
  });
  for (const s of [1, -1]) {
    const f = s > 0 ? 8 : 11, q = s > 0 ? 14 : 18;
    const sh = J[f], el = J[f + 1], wr = J[f + 2], hip = J[q], kn = J[q + 1], hl = J[q + 2], toe = J[q + 3];
    P.push({ f: ellipsoid([sh[0] * 0.98, sh[1] + 0.012, sh[2] - 0.004], [0.024 * lr, 0.045, 0.034], -0.25), k: 0.032, bone: f, zone: 'back', w: () => [[2, 0.55], [f, 0.45]] });
    seg([sh[0], sh[1] - 0.005, sh[2]], el, 0.026 * lr, 0.0205 * lr, 0.024, f, 2, f + 1, 'leg');
    seg(el, wr, 0.0195 * lr, 0.0155 * lr, 0.014, f + 1, f, f + 2, 'leg');
    paw(wr[0], wr[2] + 0.012, f + 2, wr);
    P.push({ f: ellipsoid([hip[0] * 1.02, hip[1] - 0.026, hip[2] + 0.016 * L], [0.029 * lr, 0.056 * H, 0.043 * L], 0.45), k: 0.03, bone: q, zone: 'back', w: (px, py, pz) => { const u = smooth(hip[1] + 0.02, hip[1] - 0.04, py); return [[0, 1 - u * 0.85], [q, u * 0.85]]; } });
    seg(hip, kn, 0.036 * lr, 0.026 * lr, 0.024, q, 0, q + 1, 'leg');
    seg(kn, hl, 0.0245 * lr, 0.0142 * lr, 0.016, q + 1, q, q + 2, 'leg');
    seg(hl, [toe[0], toe[1] + 0.004, toe[2]], 0.0145 * lr, 0.0145 * lr, 0.01, q + 2, q + 1, q + 3, 'leg');
    paw(toe[0], toe[2] + 0.012, q + 3, null);
    function paw(px, pz, bone, wrist) {
      const g = lr ** 0.7;
      one(ellipsoid([px, 0.0165 * g, pz], [0.0195 * g, 0.0165 * g, 0.026 * g]), 0.012, bone, 'paw');
      if (wrist) seg([wrist[0], wrist[1], wrist[2]], [px, 0.018 * g, pz], 0.0155 * lr, 0.015 * lr, 0.01, bone, bone - 1, -1, 'paw');
      for (const [tx, tz] of [[-0.0128, 0.0155], [-0.0045, 0.0212], [0.0045, 0.0212], [0.0128, 0.0155]])
        one(ellipsoid([px + tx * g, 0.0112 * g, pz + tz * g], [0.0062 * g, 0.0108 * g, 0.0098 * g]), 0.0035, bone, 'paw');
    }
  }
  const tr = 0.0125 * b.tail.r;
  for (let i = 0; i < TAIL_SEGS; i++) {
    const a = J[22 + i], c = [0, a[1], a[2] - sk.ts], r = (t) => tr * (1.18 - 0.42 * t);
    P.push({ f: cone(a, c, r(i / TAIL_SEGS), r((i + 1) / TAIL_SEGS)), k: i ? 0.0012 : 0.012, bone: 22 + i, zone: 'tail', w: (px, py, pz) => {
      const t = along(a, c, px, py, pz), pa = i ? 21 + i : 0, chd = i < TAIL_SEGS - 1 ? 23 + i : -1;
      const up = 0.5 * (1 - smooth(0, 0.5, t)), dn = chd > 0 ? 0.5 * smooth(0.5, 1, t) : 0;
      return [[22 + i, 1 - up - dn], [pa, up], [chd, dn]];
    } });
  }
  // --- head ---
  const mz = hd.muzzle, w = hd.wide, ck = hd.cheek, nu = hd.noseUp || 0, mzZ = 0.5 + 0.3 * mz;
  one(ellipsoid(h(0, 0.06, -0.06), [1.0 * R * w, 0.9 * R, 0.95 * R]), 0.02, 4, 'head');
  for (const s of [1, -1]) {
    one(ellipsoid(h(s * 0.54 * w, -0.3, 0.2), [0.44 * R * ck, 0.42 * R * ck, 0.52 * R]), 0.3 * R, 4, 'cheek');
    one(ellipsoid(h(s * 0.185, -0.40 + nu, mzZ), [0.245 * R, 0.2 * R, 0.24 * R]), 0.16 * R, 4, 'cheek');
  }
  one(cone(h(0, 0.22, 0.62), h(0, -0.2 + nu, mzZ + 0.12), 0.22 * R, 0.135 * R), 0.24 * R, 4, 'head');
  one(ellipsoid(h(0, -0.60 + nu * 0.5, mzZ - 0.07), [0.21 * R * (hd.jaw || 1), 0.155 * R, 0.2 * R]), 0.1 * R, 5, 'chin');
  one(cone(h(0, -0.62, 0.15), h(0, -0.6 + nu * 0.5, mzZ - 0.16), 0.26 * R, 0.17 * R), 0.16 * R, 5, 'chin');
  const e = eyeSpec(b, R);
  for (const s of [1, -1]) P.push({ f: ellipsoid(h(s * (e.x + 0.01), e.y, e.z + 0.34), [e.r * 1.0, e.r * 0.92, 0.2 * R], 0, s * b.eye.slant * D2R), k: 0.12 * R, neg: 1, bone: 4 });
  return P;
}

function steps(lo, hi, fn) {
  const out = [lo];
  let v = lo;
  while (v < hi) { v += fn(v); out.push(v); }
  return Float32Array.from(out);
}

// Mutable vertex sink for everything that is not the furry body (lids, nose, whiskers, collar ...).
class Parts {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.si = []; this.sw = []; this.i = []; }
  get count() { return this.p.length / 3; }
  v(p, n, c, mat, skin) {
    this.p.push(...p); this.n.push(...n); this.c.push(...c); this.m.push(...mat);
    const s = [...skin].sort((a, b) => b[1] - a[1]).slice(0, 4); while (s.length < 4) s.push([0, 0]);
    const t = s.reduce((a, q) => a + q[1], 0) || 1;
    this.si.push(...s.map((q) => Math.max(0, q[0]))); this.sw.push(...s.map((q) => q[1] / t));
    return this.count - 1;
  }
  grid(nu, nv, fn, wrapU = false, flip = false) {
    const base = this.count;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = fn(i / nu, j / nv); this.v(q.p, q.n, q.c, q.m, q.s); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      if (flip) this.i.push(a, c, b, b, c, d); else this.i.push(a, b, c, b, d, c);
    }
  }
  // tube along points with radius callback
  tube(pts, rad, sides, col, mat, skinAt, closed = false) {
    const n = pts.length, base = this.count;
    let up = null;
    for (let k = 0; k < n; k++) {
      const a = pts[closed ? (k + n - 1) % n : Math.max(0, k - 1)], c = pts[closed ? (k + 1) % n : Math.min(n - 1, k + 1)];
      const t = norm(add(c, a, -1));
      if (!up) up = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const sd = norm(cross(t, up)), u2 = norm(cross(sd, t)); up = u2;
      const r = rad(k / (n - 1), k);
      for (let s = 0; s < sides; s++) {
        const an = (s / sides) * Math.PI * 2, nn = add([sd[0] * Math.cos(an), sd[1] * Math.cos(an), sd[2] * Math.cos(an)], u2, Math.sin(an));
        this.v(add(pts[k], nn, r), nn, typeof col === 'function' ? col(k / (n - 1)) : col, mat, skinAt(pts[k], k / (n - 1)));
      }
    }
    const lim = closed ? n : n - 1;
    for (let k = 0; k < lim; k++) for (let s = 0; s < sides; s++) {
      const a = base + k * sides + s, b = base + k * sides + ((s + 1) % sides), k2 = (k + 1) % n;
      const c = base + k2 * sides + s, d = base + k2 * sides + ((s + 1) % sides);
      this.i.push(a, b, c, b, d, c);
    }
  }
  ball(c, r, col, mat, skin, nu = 14, nv = 10, warp = null) {
    this.grid(nu, nv, (u, v) => {
      const a = u * Math.PI * 2, b = v * Math.PI;
      let n = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
      let q = [n[0] * r[0], n[1] * r[1], n[2] * r[2]];
      if (warp) q = warp(q, n);
      return { p: add(c, q), n: norm([n[0] / r[0], n[1] / r[1], n[2] / r[2]]), c: typeof col === 'function' ? col(n) : col, m: mat, s: skin };
    });
  }
}

const lin = (h) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return [f((h >> 16) & 255), f((h >> 8) & 255), f(h & 255)]; };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

export function sculpt(b, quality = 1) {
  const sk = skeleton(b), prims = buildPrims(b, sk), { J, R, C, y } = sk, L = b.body.len;
  const solid = prims.filter((p) => !p.neg);
  const q = 1 / quality, topY = C[1] + R * 1.15, neckZ = 0.12 * L;
  const X0 = 0.0052 * q, nX = Math.ceil((0.088 * Math.max(b.body.girth, b.head.wide * b.head.size)) / X0);
  const X = Float32Array.from({ length: 2 * nX + 2 }, (_, i) => (i - nX - 0.5) * X0);
  const Y = steps(-0.008, topY, (v) => (v < 0.03 ? 0.0044 : v > C[1] - R * 1.1 ? 0.0044 : 0.0066) * q);
  const Z = steps(J[28][2] - sk.ts - 0.03, C[2] + R * 1.5, (v) => (v > C[2] - R * 0.2 ? 0.0044 : v > -0.17 * L && v < 0.145 * L ? 0.0062 : v > neckZ ? 0.0052 : 0.0085) * q);
  const m = mesh(prims, X, Y, Z);
  const field = (p) => evalField(prims, p[0], p[1], p[2]);
  const grad = (p, e = 0.0012) => norm([field([p[0] + e, p[1], p[2]]) - field([p[0] - e, p[1], p[2]]), field([p[0], p[1] + e, p[2]]) - field([p[0], p[1] - e, p[2]]), field([p[0], p[1], p[2] + e]) - field([p[0], p[1], p[2] - e])]);
  // march from outside toward the surface
  const cast = (o, d, max = 0.3, f = field) => { let t = 0; for (let i = 0; i < 60 && t < max; i++) { const s = f(add(o, d, t)); if (s < 0.0002) break; t += s * 0.8; } return add(o, d, t); };

  const acc = new Float32Array(35);
  const skinOf = (px, py, pz, only) => {
    acc.fill(0);
    let dm = 1e3;
    const ds = solid.map((p) => { const d = p.f(px, py, pz); if (d < dm && (!only || only(p))) dm = d; return d; });
    for (let i = 0; i < solid.length; i++) {
      if (only && !only(solid[i])) continue;
      const g = Math.exp(-(ds[i] - dm) / 0.0045);
      if (g < 0.01) continue;
      for (const [bi, w] of solid[i].w(px, py, pz)) if (bi >= 0 && w > 0) acc[bi] += w * g;
    }
    const out = [];
    for (let i = 0; i < 35; i++) if (acc[i] > 0.004) out.push([i, acc[i]]);
    out.sort((a, c) => c[1] - a[1]); out.length = Math.min(4, out.length);
    const s = out.reduce((a, c) => a + c[1], 0) || 1;
    return out.map(([i, w]) => [i, w / s]);
  };

  // ---- body vertices ----
  const pos = Array.from(m.P), nor = Array.from(m.N), idx = m.I;
  const tip = [], root = [], fur = [], si = [], sw = [];
  const F = b.fur, nose = [0, C[1] - 0.18 * R, C[2] + 1.05 * R], es = eyeSpec(b, R);
  const eyeC = [J[29], J[30]];
  const short = 0.0045;
  const pushVert = (p, n, skin, ear, earIn, lenOverride, combOverride) => {
    const W = { head: 0, legF: 0, legH: 0, tail: 0, torso: 0 };
    for (const [i, w] of skin) {
      if (i === 4 || i === 5 || i === 6 || i === 7) W.head += w; else if (i >= 8 && i < 14) W.legF += w; else if (i >= 14 && i < 22) W.legH += w; else if (i >= 22 && i < 29) W.tail += w; else W.torso += w;
    }
    const hx = (p[0] - C[0]) / R, hy = (p[1] - C[1]) / R, hz = (p[2] - C[2]) / R;
    const v = {
      x: p[0], y: p[1], z: p[2], nx: n[0], ny: n[1], nz: n[2], ...W,
      legT: clamp(1 - p[1] / (y * 0.86)), tailT: clamp((J[22][2] - p[2]) / (sk.ts * TAIL_SEGS)),
      hx, hy, hz, ear, earIn,
    };
    let [ct, cr] = b.coat(v);
    // skin tone around the eyes so the lids blend in
    const eyeD = Math.min(Math.hypot(...add(p, eyeC[0], -1)), Math.hypot(...add(p, eyeC[1], -1))) / es.r;
    // fur length
    let len = F.len * (0.92 + 0.35 * noise3(p[0] * 40, p[1] * 40, p[2] * 40));
    const legW = W.legF + W.legH;
    len *= lerp(1, lerp(0.9, 0.3, smooth(0.35, 0.85, v.legT)), legW);
    len *= lerp(1, F.tail * lerp(0.75, 1, smooth(0, 0.35, v.tailT)) * lerp(1, 0.85, smooth(0.85, 1, v.tailT)), W.tail);
    const frontness = smooth(-0.35, 0.75, hz), ch = smooth(0.35, 0.8, Math.abs(hx)) * smooth(0.25, -0.35, hy);
    const faceLen = Math.min(F.len, short) * 0.8;
    const headLen = lerp(F.len * lerp(0.42, F.ruff * 0.8, ch * smooth(0.75, 0.2, hz)), faceLen, frontness * (1 - ch * smooth(0.7, 0.3, hz) * 0.9));
    len = lerp(len, headLen, W.head);
    // ruff around the neck and bib
    len *= lerp(1, F.ruff, (1 - W.head * 0.6) * smooth(0.085 * L, 0.125 * L, p[2]) * smooth(0.6, -0.1, n[1]) * (1 - legW));
    len *= lerp(1, 1.18, smooth(-0.2, -0.9, n[1]) * W.torso);
    const nd = Math.hypot((p[0] - nose[0]) / R, (p[1] - nose[1] + 0.12 * R) / R, (p[2] - nose[2]) / R);
    if (W.head > 0.3) len *= smooth(0.95, 1.35, eyeD) * smooth(0.16, 0.62, nd);
    if (lenOverride !== undefined) len = lenOverride;
    // comb direction
    const cTorso = [p[0] * 1.5, -0.42 - 0.5 * smooth(0.08 * L, 0.13 * L, p[2]), -1 * smooth(0.15 * L, 0.05 * L, p[2]) - 0.05];
    const away = norm(add(p, nose, -1)), cHead = [away[0], away[1] - 0.12 - 0.5 * ch, away[2] - 0.25];
    const cLeg = [0, -1, -0.25], cTail = [0, 0, -1];
    let cb = [0, 0, 0];
    cb = add(cb, norm(cTorso), W.torso); cb = add(cb, norm(cHead), W.head); cb = add(cb, norm(cLeg), legW); cb = add(cb, cTail, W.tail);
    if (combOverride) cb = combOverride;
    cb = add(cb, n, -dot(cb, n)); cb = norm(cb);
    if (b.wrinkle) { // hairless skin gets carved folds in the colour as well
      const wr = wrinkle(p, W); ct = mul3(ct, 1 - 0.35 * wr); cr = ct;
    }
    tip.push(...ct); root.push(...cr); fur.push(cb[0], cb[1], cb[2], Math.max(0, len));
    const s = skin.slice(); while (s.length < 4) s.push([0, 0]);
    si.push(...s.map((a) => a[0])); sw.push(...s.map((a) => a[1]));
    return v;
  };
  const wrinkle = (p, W) => {
    const hy = (p[1] - C[1]) / R, a = smooth(0.62, 1, Math.sin(p[0] * 150 + Math.sin(p[1] * 60) * 2)) * W.head * smooth(0.35, 0.6, hy);
    const nk = smooth(0.55, 1, Math.sin((p[2] * 0.7 + p[1]) * 260 + noise3(p[0] * 30, p[1] * 30, 1) * 3)) * smooth(0.1, 0.15, p[2]) * (1 - W.head) * (1 - W.legF);
    const lg = smooth(0.6, 1, Math.sin(p[1] * 330 + noise3(p[0] * 40, p[2] * 40, 2) * 3)) * Math.max(W.legF, W.legH) * 0.6;
    return clamp(a + nk + lg);
  };
  const nBody = pos.length / 3;
  for (let i = 0; i < nBody; i++) {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], n = [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]];
    const skin = skinOf(p[0], p[1], p[2]);
    pushVert(p, n, skin, 0, 0);
    if (b.wrinkle) {
      const W = { head: 0, legF: 0, legH: 0 };
      for (const [k, w] of skin) if (k === 4) W.head += w; else if (k >= 8 && k < 14) W.legF += w; else if (k >= 14 && k < 22) W.legH += w;
      const d = -0.0011 * wrinkle(p, W);
      for (let k = 0; k < 3; k++) pos[i * 3 + k] += n[k] * d;
    }
  }
  // ---- ears: outer shell + inner bowl, one closed crescent each ----
  const at3 = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
  const tri = (a, c, d, ref) => { // wind so the face agrees with its vertex normals
    const p = at3(pos, a), fn = cross(add(at3(pos, c), p, -1), add(at3(pos, d), p, -1)), vn = ref || add(add(at3(nor, a), at3(nor, c)), at3(nor, d));
    if (dot(fn, vn) >= 0) idx.push(a, c, d); else idx.push(a, d, c);
  };
  const ear = b.ear, eh = 1.12 * R * ear.h, ew = 0.56 * R * ear.w, earTips = [];
  for (const s of [1, -1]) {
    const bone = s > 0 ? 6 : 7, jb = J[bone], NU = 14, NV = 9;
    const out = ear.out * D2R, up = norm([s * Math.sin(out), Math.cos(out), -0.1]);
    const face = norm([s * 0.42, 0.05, 1]); // where the bowl opens to
    const fz = norm(add(face, up, -dot(face, up))), sd = cross(up, fz);
    const O = add(add(jb, up, -0.27 * R), fz, -0.02 * R);
    const at = (u, v, inner) => {
      const th = lerp(-1.95, 1.95, u), prof = Math.pow(1 - v, 0.62) * (1 + 0.32 * v), k = inner ? 0.88 : 1;
      const wd = ew * prof * k, dp = ew * 0.72 * prof * k;
      const lean = 0.1 * ew * v; // tips curl slightly inward
      let p = add(O, up, v * eh * (inner ? 0.975 : 1) + (inner ? 0.004 * R : 0));
      p = add(p, sd, Math.sin(th) * wd - s * lean * 0);
      p = add(p, fz, -Math.cos(th) * dp + dp * 0.35 - v * 0.06 * R);
      return p;
    };
    for (const inner of [0, 1]) {
      const base = pos.length / 3;
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
        const u = i / NU, v = Math.min(0.995, (j / NV) ** 0.9), e = 0.01;
        const p = at(u, v, inner), du = add(at(Math.min(1, u + e), v, inner), at(Math.max(0, u - e), v, inner), -1), dv = add(at(u, Math.min(0.999, v + e), inner), at(u, v - e, inner), -1);
        let n = norm(cross(du, dv)); const outward = add(p, add(O, up, v * eh), -1);
        if ((dot(n, outward) < 0) !== !!inner) n = [-n[0], -n[1], -n[2]];
        pos.push(...p); nor.push(...n);
        const wEar = smooth(0.1, 0.4, v), edge = Math.abs(u - 0.5) * 2;
        const lenE = inner ? Math.min(F.len, 0.005) * 0.55 * smooth(0.55, 1, Math.max(edge, v)) : Math.min(F.len, 0.007) * lerp(0.9, 0.5, v);
        const vv = pushVert(p, n, [[bone, wEar], [4, 1 - wEar]], smooth(0.12, 0.35, v), inner, lenE, up);
        if (inner) { // pink bowl
          const o = tip.length - 3, dark = b.boss ? 0.35 : 1, pink = mul3([0.78, 0.36, 0.32], dark), t = smooth(1, 0.55, Math.max(edge * 0.96, v)) * 0.88;
          for (let k = 0; k < 3; k++) { tip[o + k] = lerp(tip[o + k], pink[k], t); root[o + k] = tip[o + k] * lerp(1, 0.6, t * smooth(0.6, 0, v)); }
        }
        void vv;
      }
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
        const a = base + j * (NU + 1) + i, c = a + 1, d = a + NU + 1, e2 = d + 1;
        tri(a, c, d); tri(c, e2, d);
      }
      if (inner) { // rim between the two sheets
        const n = (NU + 1) * (NV + 1), a0 = base - n;
        const rim = []; for (let j = 0; j <= NV; j++) rim.push(j * (NU + 1)); for (let i = 1; i <= NU; i++) rim.push(NV * (NU + 1) + i); for (let j = NV - 1; j >= 0; j--) rim.push(j * (NU + 1) + NU);
        for (let k = 0; k + 1 < rim.length; k++) {
          const a = a0 + rim[k], c = a0 + rim[k + 1], d = base + rim[k], e2 = base + rim[k + 1];
          const ref = add(fz, up, 0.35); // the two sheets have opposite normals here, so point the rim at the opening
          tri(a, d, c, ref); tri(c, d, e2, ref);
        }
      }
    }
    earTips.push({ s, bone, O, up, fz, sd, at });
  }

  // ---- parts ----
  const A = new Parts(), rnd = rng(b.id.length * 977 + b.name.charCodeAt(0));
  const HEAD = [[4, 1]], coatAt = (p, ny = 0) => b.coat({ x: p[0], y: p[1], z: p[2], nx: 0, ny, nz: 1, head: 1, legF: 0, legH: 0, tail: 0, torso: 0, legT: 0, tailT: 0, hx: (p[0] - C[0]) / R, hy: (p[1] - C[1]) / R, hz: (p[2] - C[2]) / R, ear: 0, earIn: 0 })[0];
  const darkRim = b.boss ? [0.012, 0.01, 0.01] : [0.02, 0.01, 0.008];
  // eyelids
  for (const s of [1, -1]) {
    const o = s > 0 ? 0 : 1, c = J[29 + o], sl = s * b.eye.slant * D2R, ax = [Math.cos(sl), Math.sin(sl), 0], ay = [-Math.sin(sl), Math.cos(sl), 0];
    const rr = es.r * 1.05;
    for (const upLid of [1, -1]) {
      const bone = (upLid > 0 ? 31 : 33) + o, pt = (th, ph, r) => {
        const cx = Math.sin(th) * r, cy = Math.cos(th) * Math.sin(ph) * r * upLid, cz = Math.cos(th) * Math.cos(ph) * r;
        return add(c, [ax[0] * cx + ay[0] * cy, ax[1] * cx + ay[1] * cy, cz]);
      };
      const lidCol = mul3(coatAt(add(c, [s * 0.02 * R, upLid * es.r * 1.25, es.r])), 0.86);
      A.grid(16, 9, (u, v) => {
        const p = pt(lerp(-1.56, 1.56, u), v * 2.5, rr);
        return { p, n: norm(add(p, c, -1)), c: mix3(darkRim, lidCol, smooth(0.04, 0.13, v)), m: [0.75, 0, 0], s: [[bone, 1]] };
      }, false, upLid < 0);
      const pts = Array.from({ length: 17 }, (_, i) => pt(lerp(-1.57, 1.57, i / 16), 0, rr * 0.995));
      A.tube(pts, () => es.r * 0.062, 6, darkRim, [0.7, 0, 0], () => [[bone, 1]]);
    }
  }
  // nose
  const front = (hx, hy) => { const o = add(C, [hx * R, hy * R, 2.4 * R]); return cast(o, [0, 0, -1], 3 * R); };
  const nu = b.head.noseUp || 0, nY = -0.19 + nu, nP = front(0, nY);
  A.ball(add(nP, [0, 0, -0.045 * R]), [0.128 * R, 0.088 * R, 0.1 * R], (n) => mix3(b.nose, mul3(b.nose, 0.55), smooth(0.2, -0.8, n[1])), [0.38, 0, 0], HEAD, 18, 12, (pp, n) => {
    const t = clamp(-n[1] * 0.5 + 0.5); // wide on top, pointed below
    return [pp[0] * lerp(1.08, 0.36, t * t), pp[1] - 0.012 * R * (1 - n[0] * n[0]) * (n[1] < 0 ? 1 : -0.4), pp[2]];
  });
  for (const s of [1, -1]) A.ball(add(nP, [s * 0.062 * R, -0.026 * R, 0.022 * R]), [0.022 * R, 0.015 * R, 0.02 * R], mul3(b.nose, 0.12), [0.6, 0, 0], HEAD, 8, 6);
  // mouth: a seam that is closed at rest and opens when the jaw bone turns
  const mouthCol = b.boss ? [0.006, 0.004, 0.004] : [0.05, 0.02, 0.016];
  const mouthY = (x) => { const a = Math.abs(x); return -0.475 + nu * 0.8 + 0.085 * Math.pow(a / 0.25, 2.4) - 0.05 * Math.sin(clamp(a / 0.22) * Math.PI); };
  const lift = (p, k) => add(p, grad(p), k * R);
  const line = []; for (let i = 0; i <= 28; i++) { const x = lerp(-0.25, 0.25, i / 28); line.push(lift(front(x, mouthY(x)), 0.004)); }
  const philtrum = []; for (let i = 0; i <= 6; i++) philtrum.push(lift(front(0, lerp(nY - 0.08, mouthY(0), i / 6)), 0.004));
  A.tube(philtrum, () => 0.0085 * R, 5, mouthCol, [0.8, 0, 0], () => HEAD);
  A.tube(line, (t) => 0.0125 * R * Math.sin(Math.PI * clamp(t * 0.94 + 0.03)) ** 0.4, 5, mouthCol, [0.8, 0, 0], () => HEAD);
  A.grid(28, 7, (u, v) => {
    const p0 = line[Math.round(u * 28)], open = Math.sin(Math.PI * u) ** 0.6 * v;
    const p = add(p0, [0, 0, (0.012 + 0.05 * Math.sin(v * Math.PI)) * 0 + 0.001]);
    const tongue = smooth(0.45, 0.62, v) * smooth(0.5, 0.3, Math.abs(u - 0.5));
    const col = mix3([0.10, 0.012, 0.014], [0.72, 0.2, 0.2], tongue);
    return { p, n: [0, 0, 1], c: v > 0.94 ? mouthCol : col, m: [0.5, 0, 0], s: [[5, open], [4, 1 - open]] };
  }, false, true);
  // small fangs peeking from the upper lip, visible when the mouth opens (always for the boss)
  for (const s of [1, -1]) {
    const x = s * 0.155, p0 = front(x, mouthY(x) + 0.02), ln = b.boss ? 0.13 : 0.08;
    A.tube([add(p0, [0, 0.02 * R, -0.035 * R]), add(p0, [0, -ln * 0.5 * R, 0.0 * R]), add(p0, [0, -ln * R, -0.012 * R])], (t) => lerp(0.024, 0.003, t) * R, 6, [0.93, 0.9, 0.82], [0.25, 0, 0], () => HEAD);
  }
  // whiskers
  const wc = b.boss ? [0.55, 0.52, 0.5] : [0.95, 0.94, 0.92];
  for (const s of [1, -1]) {
    for (let i = 0; i < 6; i++) {
      const row = i % 3, colm = Math.floor(i / 3), o = front(s * (0.24 + colm * 0.07), -0.34 + nu - row * 0.055);
      const ln = R * lerp(1.0, 1.5, rnd()) * (b.wrinkle ? 0.35 : 1), a = lerp(0.3, -0.28, row / 2) + (rnd() - 0.5) * 0.12, bk = 0.15 + colm * 0.25;
      const pts = []; for (let k = 0; k <= 7; k++) { const t = k / 7; pts.push(add(o, [s * ln * t * Math.cos(a) * 0.95, ln * (Math.sin(a) * t - 0.2 * t * t), ln * (0.28 * t - bk * t * t)])); }
      A.tube(pts, (t) => 0.0068 * R * (1 - t * 0.9), 3, wc, [0.5, 0, 0.05], () => HEAD);
    }
    for (let i = 0; i < 2; i++) {
      const o = cast(add(C, [s * (0.4 + i * 0.1) * R, 0.42 * R, 2 * R]), [0, 0, -1], 3 * R), ln = R * 0.55 * (b.wrinkle ? 0.2 : 1);
      const pts = []; for (let k = 0; k <= 5; k++) { const t = k / 5; pts.push(add(o, [s * ln * (0.3 + i * 0.25) * t, ln * (0.95 * t - 0.3 * t * t), ln * (0.4 * t - 0.5 * t * t)])); }
      A.tube(pts, (t) => 0.005 * R * (1 - t * 0.9), 3, wc, [0.5, 0, 0.05], () => HEAD);
    }
  }
  // ear furnishings
  for (const e of earTips) {
    if (F.tuft > 0.01) {
      const n = Math.round(9 + F.tuft * 7), light = mix3(coatAt(add(C, [0, -0.4 * R, 0.8 * R])), [1, 0.97, 0.92], b.boss || b.id === 'siamese' || b.id === 'russian' ? 0 : 0.6);
      for (let i = 0; i < n; i++) {
        const u = e.s > 0 ? 0.12 + rnd() * 0.18 : 0.88 - rnd() * 0.18, v0 = 0.18 + rnd() * 0.32, o = e.at(u, v0, 1), ln = eh * (0.24 + rnd() * 0.24) * (0.55 + F.tuft * 0.5);
        const dir = norm(add(add(mul3(e.up, 0.75), e.sd, (e.s > 0 ? 1 : -1) * (0.45 + rnd() * 0.5)), e.fz, 0.55));
        const pts = []; for (let k = 0; k <= 4; k++) { const t = k / 4; pts.push(add(add(o, dir, ln * t), e.up, ln * 0.35 * t * t)); }
        A.tube(pts, (t) => 0.013 * R * (1 - t * 0.95), 3, light, [0.95, 0, 0], () => [[e.bone, 0.8], [4, 0.2]]);
      }
    }
    if (ear.lynx) for (let i = 0; i < 9; i++) {
      const o = e.at(0.5, 0.93, 0), ln = R * (0.2 + rnd() * 0.16), pts = [], sp = (rnd() - 0.5) * 0.35;
      for (let k = 0; k <= 4; k++) { const t = k / 4; pts.push(add(add(add(o, e.up, ln * t), e.sd, ln * sp * t), e.fz, -ln * 0.25 * t * t)); }
      A.tube(pts, (t) => 0.018 * R * (1 - t * 0.95), 3, [0.03, 0.018, 0.012], [0.95, 0, 0], () => [[e.bone, 1]]);
    }
  }

  // ---- accessories: loops are marched onto the sculpted surface so they always fit ----
  const torsoOnly = solid.filter((p) => p.w && ['back', 'chest', 'neck', 'belly'].includes(p.zone) && !(p.bone >= 8 && p.bone < 22));
  const tf = (p) => evalField(torsoOnly, p[0], p[1], p[2]);
  const loop = (c, axis, off, n, f = field) => {
    const a = norm(axis), sd = norm(cross(a, [0, 1, 0.001])), up = cross(sd, a);
    return Array.from({ length: n }, (_, i) => {
      const an = (i / n) * Math.PI * 2, d = add(mul3(sd, Math.cos(an)), up, Math.sin(an));
      return add(cast(add(c, d, 0.16), mul3(d, -1), 0.16, f), d, off);
    });
  };
  const nkA = [0, y + 0.01, 0.092 * L], nkB = [C[0], C[1] - 0.3 * R, C[2] - 0.38 * R], nAxis = norm(add(nkB, nkA, -1));
  const furAtNeck = b.wrinkle ? 0 : F.len * F.ruff;
  if (b.collar) {
    const c = add(nkA, add(nkB, nkA, -1), 0.6), col = lin(b.collar), neckF = (p) => evalField(torsoOnly, p[0], p[1], p[2]);
    const pts = loop(c, nAxis, 0.004 + furAtNeck * 0.42, 40, neckF), skin = (p) => skinOf(p[0], p[1], p[2], (q2) => q2.zone === 'neck');
    A.tube(pts, () => 0.0052, 8, col, [0.55, 0, 0], skin, true);
    const low = pts.reduce((a, p) => (p[1] - p[2] * 0.6 < a[1] - a[2] * 0.6 ? p : a), pts[0]), bell = add(low, [0, -0.012, 0.007]), sB = skin(low);
    A.ball(bell, [0.0098, 0.0098, 0.0098], [0.95, 0.62, 0.16], [0.22, 1, 0], sB, 16, 12);
    A.tube(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return add(bell, [Math.cos(a) * 0.0099, -0.001, Math.sin(a) * 0.0099]); }), () => 0.0011, 5, [0.8, 0.48, 0.1], [0.3, 1, 0], () => sB);
    A.ball(add(bell, [0, -0.0066, 0.0066]), [0.0024, 0.0024, 0.0024], [0.03, 0.02, 0.01], [0.6, 0, 0], sB, 8, 6);
  }
  if (b.sweater) {
    const col = lin(b.sweater), cream = lin(0xfff1da), rows = 22, seg = 72, rings = [];
    const z0 = -0.112 * L, z1 = 0.088 * L, clothed = solid.filter((p) => ['back', 'chest', 'neck', 'belly'].includes(p.zone));
    const cf = (p) => evalField(clothed, p[0], p[1], p[2]), worn = (p) => skinOf(p[0], p[1], p[2], (q2) => clothed.includes(q2));
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      if (t < 0.8) rings.push(loop([0, y - 0.012, lerp(z0, z1, t / 0.8)], [0, 0, 1], 0.0075, seg, cf));
      else { const k = (t - 0.8) / 0.2, ax = norm([0, lerp(0, nAxis[1], k), lerp(1, nAxis[2], k)]); rings.push(loop(add([0, y - 0.005 + 0.012 * k, z1], add(nkB, nkA, -1), k * 0.42), ax, 0.0075, seg, cf)); }
    }
    const nAt = (i, j) => {
      const g = (a, c2) => rings[clamp(c2, 0, rows)][(a + seg) % seg], du = add(g(i + 1, j), g(i - 1, j), -1), dv = add(g(i, j + 1), g(i, j - 1), -1);
      const n = norm(cross(dv, du)), o = add(g(i, j), [0, y - 0.01, g(i, j)[2]], -1);
      return dot(n, o) < 0 ? mul3(n, -1) : n;
    };
    A.grid(seg, rows, (u, v) => {
      const i = Math.round(u * seg) % seg, j = Math.round(v * rows), p = rings[j][i], n = nAt(i, j);
      const heart = j >= 7 && j <= 9 ? 1 : 0, ch = heart && (i + j) % 2 === 0;
      const band = j === 5 || j === 11 || j === 14 ? 1 : ch ? 1 : 0;
      const kn = 0.86 + 0.14 * ((i + j) % 2);
      return { p: add(p, n, ((i % 2) - 0.5) * 0.0009), n, c: mul3(band ? cream : col, kn), m: [0.95, 0, 0], s: worn(p) };
    }, true);
    for (const [j, r] of [[0, 0.0062], [rows, 0.0078]]) A.tube(rings[j], (t, k) => r * (0.9 + 0.12 * (k % 2)), 7, mul3(col, 0.82), [0.95, 0, 0], (p) => worn(p), true);
  }
  if (b.horns) for (const s of [1, -1]) {
    const o = add(C, [s * 0.25 * R, 0.82 * R, 0.3 * R]), pts = [];
    for (let k = 0; k <= 12; k++) { const t = k / 12, a = t * 1.35; pts.push(add(o, [s * R * (0.2 * Math.sin(a) + 0.05 * t), R * 0.62 * Math.sin(a * 0.95), -R * 0.4 * (1 - Math.cos(a)) + 0.24 * R * t * t])); }
    A.tube(pts, (t) => R * 0.125 * Math.pow(1 - t * 0.97, 0.72) * (1 + 0.07 * Math.sin(t * 44)), 12, (t) => mix3(lin(0x8c2f16), lin(0xffb35c), smooth(0.05, 0.9, t)), [0.32, 0, 0.12], () => HEAD);
  }
  if (b.cape) {
    const col = lin(b.cape), nu2 = 26, nv2 = 16, base = add(nkA, add(nkB, nkA, -1), 0.45);
    const sheet = (u, v, off) => { // u across, v from collar to hem
      const an = lerp(-1.42, 1.42, u) * lerp(0.9, 1.0, v), z = lerp(base[2], -0.125 * L, v), yc = lerp(base[1], y - 0.004, smooth(0, 0.35, v));
      const ax = norm([0, lerp(nAxis[1], 0, smooth(0, 0.4, v)), lerp(nAxis[2], 1, smooth(0, 0.4, v))]), up = norm(cross([1, 0, 0], ax)), u2 = up[1] < 0 ? mul3(up, -1) : up;
      const d = add(mul3([1, 0, 0], Math.sin(an)), u2, Math.cos(an)), c = [0, yc, z];
      const p = cast(add(c, d, 0.18), mul3(d, -1), 0.18, tf);
      return add(p, d, off + 0.0075 + 0.012 * v * v + 0.0045 * v * Math.sin(u * 21 + v * 2));
    };
    for (const side of [0, 1]) A.grid(nu2, nv2, (u, v) => {
      const e = 0.02, p = sheet(u, v, side ? 0 : 0.0016), du = add(sheet(Math.min(1, u + e), v, 0), sheet(Math.max(0, u - e), v, 0), -1), dv = add(sheet(u, Math.min(1, v + e), 0), sheet(u, Math.max(0, v - e), 0), -1);
      let n = norm(cross(du, dv)); if ((n[1] < 0) !== !!side) n = mul3(n, -1);
      const trim = v > 0.93 || u < 0.035 || u > 0.965;
      return { p, n, c: side ? lin(0x3a1530) : trim ? lin(0xffc94d) : col, m: [trim ? 0.4 : 0.78, trim ? 0.6 : 0, 0], s: skinOf(p[0], p[1], p[2], (q2) => torsoOnly.includes(q2)) };
    }, false, !side);
    const ring = loop(base, nAxis, 0.0068, 40, tf);
    A.tube(ring, () => 0.0062, 8, lin(0xffc94d), [0.3, 1, 0], (p) => skinOf(p[0], p[1], p[2], (q2) => q2.zone === 'neck'), true);
    const low = ring.reduce((a, p) => (p[1] - p[2] * 0.6 < a[1] - a[2] * 0.6 ? p : a), ring[0]);
    A.ball(add(low, [0, -0.008, 0.007]), [0.011, 0.013, 0.007], lin(0xff5a2a), [0.12, 0.1, 0.35], skinOf(low[0], low[1], low[2]), 16, 12);
  }

  // ---- eyeballs ----
  const E = { p: [], n: [], d: [], si: [], sw: [], i: [] };
  for (const s of [1, -1]) {
    const o = s > 0 ? 0 : 1, c = J[29 + o], yaw = s * 9 * D2R, NU = 22, NV = 12, bs = E.p.length / 3;
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const a = (i / NU) * Math.PI * 2, t = (j / NV) * 1.75, d = [Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)];
      const w = [d[0] * Math.cos(yaw) + d[2] * Math.sin(yaw), d[1], -d[0] * Math.sin(yaw) + d[2] * Math.cos(yaw)];
      E.p.push(...add(c, w, es.r)); E.n.push(...w); E.d.push(d[0], d[1], d[2], s); E.si.push(29 + o, 0, 0, 0); E.sw.push(1, 0, 0, 0);
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = bs + j * (NU + 1) + i, b2 = a + 1, c2 = a + NU + 1, d = c2 + 1; E.i.push(a, c2, b2, b2, c2, d); }
  }
  const f32 = (a) => Float32Array.from(a), u16 = (a) => Uint16Array.from(a), u8 = (a) => Uint8Array.from(a);
  return {
    id: b.id, J: J.map((j) => [...j]), R, C: [...C], eyeR: es.r, height: topY,
    body: { position: f32(pos), normal: f32(nor), tip: f32(tip), root: f32(root), fur: f32(fur), skinIndex: u8(si), skinWeight: f32(sw), index: u16(idx) },
    parts: { position: f32(A.p), normal: f32(A.n), color: f32(A.c), mat: f32(A.m), skinIndex: u8(A.si), skinWeight: f32(A.sw), index: u16(A.i) },
    eyes: { position: f32(E.p), normal: f32(E.n), dir: f32(E.d), skinIndex: u8(E.si), skinWeight: f32(E.sw), index: u16(E.i) },
  };
}

// The same primitives, reused at runtime for touch: ray vs posed cat, returns rest-space point and body zone.
export function touchField(b) {
  const sk = skeleton(b);
  return { sk, prims: buildPrims(b, sk).filter((p) => !p.neg) };
}
void fbm;
