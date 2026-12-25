// 貓薄荷神木: rope-wrapped trunk, spiral platforms and a leafy crown pushing up into the skylight.
import * as THREE from 'three';
import { L, EMI, catShape, pawShapes } from './kit.js';
import { lamp } from './lighting.js';
import { decal } from './decals.js';
import { C, wood, cloth, brass } from './furniture.js';
import { TREE } from './layout.js';
import { rng, lerp } from '../core/math.js';

const BARK = 0x8b5f3e, GREEN = [0x6fae72, 0x86c37f, 0x5a9a68, 0xa3d48e], LAV = [0xa98bd8, 0xc4a6ea, 0x8f74c9];

// scalloped, heart-shaped catnip leaf growing along +y, face toward +z
function leaf(b, len, wid, curl = 0.35) {
  const n = 5, base = b.P.length / 3, prof = [0.0, 0.92, 1, 0.74, 0.42, 0];
  for (let i = 0; i <= n; i++) { const t = i / n, w = prof[i] * wid / 2 * (i % 2 ? 1.06 : 0.97), y = len * t - (i === 1 ? len * 0.07 : 0), z = -curl * len * t * t; for (const s of [-1, 0, 1]) b.vert(s * w, y, z + Math.abs(s) * w * 0.32, s * -0.32, curl * t * 1.4, 1, s * w, len * t); }
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = base + i * 3 + k; b.quad(a, a + 1, a + 4, a + 3); }
}
function spike(b, h, r, c) { // catnip flower spike: stacked whorls
  const n = Math.max(4, Math.round(h / 0.028)); b.paint(0x6f9a63, 0, 0.8).tube([[0, -0.05, 0], [0, h, 0]], 0.004, 4, { straight: true, cap: false });
  for (let i = 0; i < n; i++) { const t = i / n; b.paint(c, 0, 0.8).blob(0, h * (0.15 + t * 0.85), 0, r * (1 - t * 0.62), r * 0.55, r * (1 - t * 0.62), 1, 7, 4); }
}

export function buildTree(props, art, foliage) {
  const T = TREE, r = rng(2024);
  const cx = (y) => Math.sin(y * 1.15) * 0.07, cz = (y) => Math.cos(y * 0.9 + 0.4) * 0.06 - 0.05; // the trunk leans a little as it climbs
  props.at(T.x, 0, T.z, () => {
    const b = props, rad = (y) => 0.33 + 0.17 * Math.exp(-y * 2.6) + (y > 2.5 ? (y - 2.5) * 0.02 : 0);
    // trunk
    b.paint(BARK, L.bark, 0.95); const seg = 30, rows = 34, H = 3.5, base = b.P.length / 3;
    const R = (a, y) => rad(y) * (1 + 0.075 * Math.sin(a * 5 + y * 1.3) * Math.exp(-y * 0.7) + 0.035 * Math.sin(a * 9 - y * 3));
    for (let i = 0; i <= rows; i++) { const y = H * i / rows; for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, q = R(a, y), dq = (R(a + 0.02, y) - R(a - 0.02, y)) / 0.04, s = Math.sin(a), c = Math.cos(a); b.vert(cx(y) + s * q, y, cz(y) + c * q, s - c * dq / q, 0.12, c + s * dq / q, a * 0.42, y); } }
    for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = base + i * (seg + 1) + j; b.quad(a, a + 1, a + seg + 2, a + seg + 1); }
    // roots gripping the floor
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + r() * 0.3, l = 0.62 + r() * 0.22, s = Math.sin(a), c = Math.cos(a); b.paint(BARK, L.bark, 0.95).tube([[s * 0.3, 0.26, c * 0.3], [s * 0.45, 0.11, c * 0.45], [s * l * 0.85, 0.035, c * l * 0.85], [s * (l + 0.12), -0.02, c * (l + 0.12)]], (t) => lerp(0.1, 0.018, t), 8, { n: 9 }); }
    // rope wrapping for scratching, two bands
    b.paint(C.rope, L.rope, 0.95); for (const [y0, y1] of [[0.52, 1.18], [1.95, 2.42]]) { const turns = Math.round((y1 - y0) / 0.034), pts = []; for (let i = 0; i <= turns * 14; i++) { const t = i / (turns * 14), a = t * turns * Math.PI * 2, y = lerp(y0, y1, t), q = rad(y) * 1.045 + 0.012; pts.push([cx(y) + Math.sin(a) * q, y, cz(y) + Math.cos(a) * q]); } b.tube(pts, 0.019, 5, { straight: true }); }
    // platforms
    T.plates.forEach((p, i) => {
      const s = Math.sin(p.a), c = Math.cos(p.a), px = s * p.R, pz = c * p.R;
      b.paint(BARK, L.bark, 0.95); for (const k of [-1, 1]) { const ka = p.a + k * 0.16; b.tube([[Math.sin(ka) * 0.24 + cx(p.y), p.y - 0.42, Math.cos(ka) * 0.24 + cz(p.y)], [px * 0.68 + c * k * 0.1, p.y - 0.17, pz * 0.68 - s * k * 0.1], [px + c * k * 0.12, p.y - 0.05, pz - s * k * 0.12]], (t) => lerp(0.055, 0.03, t), 8, { n: 8 }); }
      wood(b, C.oak, 0.5).lathe(px, p.y - 0.055, pz, [[0, 0], [p.r - 0.02, 0], [p.r, 0.014], [p.r, 0.04], [p.r - 0.012, 0.053], [0, 0.055]], 36); b.paint(BARK, L.bark, 0.95).lathe(px, p.y - 0.05, pz, [[p.r + 0.002, 0.006], [p.r + 0.008, 0.02], [p.r + 0.002, 0.036]], 36);
      const col = [C.persimmon, C.yolk, C.plum, C.sage, C.persimmon, C.pink][i]; if (!p.house) cloth(b, col).blob(px, p.y + 0.006, pz, p.r - 0.05, 0.022, p.r - 0.05, 0.6, 30, 8);
      if (p.house) b.at(px, p.y, pz, () => { // cat-head den with a round door facing away from the trunk
        b.paint(0xf4d9b8, L.knit, 0.95); const n = 34, m = 20, B = b.P.length / 3, open = 0.62; // sphere with an opening around +z
        for (let q = 0; q <= m; q++) { const th = lerp(open, Math.PI, q / m), st = Math.sin(th), ct = Math.cos(th); for (let j = 0; j <= n; j++) { const a = j / n * Math.PI * 2; b.vert(Math.cos(a) * st * 0.335, 0.27 + Math.sin(a) * st * 0.285, ct * 0.31, Math.cos(a) * st, Math.sin(a) * st, ct, a * 0.3, th * 0.3); } }
        for (let q = 0; q < m; q++) for (let j = 0; j < n; j++) { const a = B + q * (n + 1) + j; b.quad(a, a + n + 1, a + n + 2, a + 1); }
        b.paint(0xd98a62, L.fabric, 0.95); const B2 = b.P.length / 3; for (let q = 0; q <= 10; q++) { const th = lerp(open, Math.PI, q / 10), st = Math.sin(th), ct = Math.cos(th); for (let j = 0; j <= n; j++) { const a = j / n * Math.PI * 2; b.vert(Math.cos(a) * st * 0.31, 0.27 + Math.sin(a) * st * 0.26, ct * 0.285, -Math.cos(a) * st, -Math.sin(a) * st, -ct, a * 0.3, th * 0.3); } }
        for (let q = 0; q < 10; q++) for (let j = 0; j < n; j++) { const a = B2 + q * (n + 1) + j; b.quad(a, a + 1, a + n + 2, a + n + 1); }
        cloth(b, C.persimmon); const pts = []; for (let j = 0; j < 30; j++) { const a = j / 30 * Math.PI * 2; pts.push([Math.cos(a) * 0.19, 0.27 + Math.sin(a) * 0.162, 0.25]); } b.tube(pts, 0.022, 8, { closed: true, n: 30 });
        for (const k of [-1, 1]) b.at(k * 0.17, 0.485, 0.02, () => { b.paint(0xf4d9b8, L.knit, 0.95).lathe(0, 0, 0, [[0.085, -0.02], [0.075, 0.03], [0.04, 0.1], [0.012, 0.145], [0, 0.15]], 16); }, { rz: -k * 0.32, s: [1, 1, 0.62] }); cloth(b, C.persimmon).blob(0, 0.035, 0, 0.2, 0.03, 0.19, 0.7, 20, 6);
      }, { ry: p.a });
    });
    // name plate, paw medallion, dangling toys
    b.at(cx(1.45) + 0.02, 1.52, cz(1.45) + 0.365, () => { wood(b, C.dark).box(0, -0.13, 0, 0.5, 0.27, 0.025, 0.012); art.at(T.x + cx(1.45) + 0.02, 1.525, T.z + cz(1.45) + 0.365 + 0.0145, () => decal(art, 'tree', 0.46, 0.235)); b.paint(C.rope, L.rope, 0.9).tube([[-0.2, 0.13, 0], [0, 0.27, -0.03], [0.2, 0.13, 0]], 0.007, 6); });
    for (const [i, len, col] of [[1, 0.36, C.persimmon], [3, 0.5, C.yolk], [4, 0.62, C.matcha]]) { const p = T.plates[i], a = p.a + 0.24, x = Math.sin(a) * (p.R + 0.2), z = Math.cos(a) * (p.R + 0.2); b.paint(C.rope, 0, 0.9).tube([[x, p.y - 0.05, z], [x, p.y - 0.05 - len, z]], 0.004, 5, { straight: true }); cloth(b, col).blob(x, p.y - 0.09 - len, z, 0.045, 0.045, 0.045, 1, 14, 10); brass(b).blob(x, p.y - 0.14 - len, z, 0.014, 0.014, 0.014, 1, 8, 6); }
    // boughs reaching for the skylight
    const tips = [], bough = (pts, r0, r1) => { b.paint(BARK, L.bark, 0.95).tube(pts, (t) => lerp(r0, r1, t), 9, { n: 12 }); for (const q of pts.slice(1)) tips.push(q); };
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.35, s = Math.sin(a), c = Math.cos(a), l = i % 2 ? 1.55 : 1.15, up = i % 2 ? 3.12 : 3.95; bough([[cx(2.8) + s * 0.12, 2.72 + (i % 3) * 0.1, cz(2.8) + c * 0.12], [s * l * 0.5, up - 0.18 + (i % 2 ? 0.06 : -0.35), c * l * 0.5], [s * l * 0.82, up, c * l * 0.82], [s * l, up + (i % 2 ? -0.1 : 0.25), c * l]], 0.13, 0.025); }
    bough([[cx(3.3), 3.3, cz(3.3)], [0.1, 3.9, 0.05], [0.02, 4.35, 0]], 0.2, 0.05);
    // leaves: rosettes around bough points, denser toward the tips
    const f = foliage; f.at(T.x, 0, T.z, () => {
      const cluster = (x, y, z, n, size) => { for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, e = -0.5 + r() * 1.35, q = 0.05 + r() * 0.2; f.paint(GREEN[Math.floor(r() * 4)], 0, 0.72); f.at(x + Math.sin(a) * q, y + (r() - 0.45) * 0.24, z + Math.cos(a) * q, () => leaf(f, size * (0.75 + r() * 0.5), size * (0.62 + r() * 0.3), 0.2 + r() * 0.4), { ry: a, rx: 1.45 - e }); } };
      for (const [x, y, z] of tips) { cluster(x, y, z, 17, 0.2); if (r() < 0.8) for (let k = 0; k < 2; k++) f.at(x + (r() - 0.5) * 0.3, y + 0.08, z + (r() - 0.5) * 0.3, () => spike(f, 0.17 + r() * 0.12, 0.024, LAV[Math.floor(r() * 3)]), { rx: (r() - 0.5) * 0.7, rz: (r() - 0.5) * 0.7 }); }
      for (let i = 0; i < 16; i++) { const a = r() * Math.PI * 2, q = 0.7 + r() * 0.85; cluster(Math.sin(a) * q, 3.02 + r() * 0.22 + (q < 1.2 ? 0.5 : 0), Math.cos(a) * q, 10, 0.18); }
      // sprigs on the trunk and hanging vines
      for (const [y, a] of [[1.32, 0.9], [1.62, -0.9], [2.52, 0.4], [0.42, -0.5], [1.75, 2.6], [2.6, 3.4]]) cluster(cx(y) + Math.sin(a) * 0.36, y, cz(y) + Math.cos(a) * 0.36, 6, 0.13);
      for (let v = 0; v < 9; v++) { const a = v / 9 * Math.PI * 2 + 0.2, q = 1.2 + r() * 0.45, len = 0.45 + r() * 0.55, x = Math.sin(a) * q, z = Math.cos(a) * q, n = Math.round(len / 0.07); f.paint(0x5a8a52, 0, 0.8).tube([[x, 3.15, z], [x + 0.03, 3.15 - len * 0.5, z + 0.02], [x, 3.15 - len, z]], 0.005, 4, { cap: false }); for (let i = 1; i <= n; i++) { f.paint(GREEN[(i + v) % 4], 0, 0.72); f.at(x + 0.015, 3.15 - len * i / n, z, () => leaf(f, 0.085, 0.075, 0.3), { ry: i * 2.4, rx: 2.0 }); } }
    });
    // fruit lights hanging in the crown
    for (let i = 0; i < 14; i++) { const a = i * 2.4, q = 0.55 + (i % 5) * 0.23, y = 2.92 - (i % 4) * 0.09, x = Math.sin(a) * q, z = Math.cos(a) * q; b.paint(C.ink, 0, 0.8).tube([[x, y + 0.45, z], [x, y + 0.05, z]], 0.003, 4, { straight: true, cap: false }); b.paint([0xffd48a, 0xffc070, 0xffe3b0][i % 3], 0, 0.4, 0, EMI.lamp, 0.62).blob(x, y, z, 0.038, 0.048, 0.038, 1, 12, 9); brass(b).cyl(x, y + 0.04, z, 0.018, 0.012, 0.018, 8); }
  });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; lamp(T.x + Math.sin(a) * 1.05, 2.86, T.z + Math.cos(a) * 1.05, 0.62); }
}
