// Furniture and small props, each modelled around its own origin on the floor, front facing +z.
import * as THREE from 'three';
import { L, EMI, catShape, pawShapes } from './kit.js';
import { rng } from '../core/math.js';

export const C = { ink: 0x2b1a33, plum: 0x5a3464, plumDark: 0x3d2347, persimmon: 0xef6a34, milk: 0xfff0dc, matcha: 0x86c3a0, sage: 0x5f9478, yolk: 0xffc24d, walnut: 0x7a4a2e, dark: 0x4a2c20, honey: 0xc98a52, oak: 0xdcaa72, brass: 0xe0a552, cream: 0xf0dcc2, pink: 0xf3a79a, iron: 0x2a2428, terracotta: 0xc9694a, rope: 0xd8b487, leaf: 0x5d9a5b };
const wood = (b, c = C.walnut, r = 0.5) => b.paint(c, L.wood, r), cloth = (b, c) => b.paint(c, L.fabric, 0.95), brass = (b, r = 0.28) => b.paint(C.brass, 0, r, 1), glaze = (b, c) => b.paint(c, 0, 0.22), iron = (b) => b.paint(C.iron, 0, 0.45, 0.6);

export function roundTable(b, r = 0.4, h = 0.72, top = C.oak) {
  wood(b, top, 0.42).cyl(0, h - 0.035, 0, r - 0.012, r, 0.035, 36, 0.012);
  brass(b).torus(0, h - 0.02, 0, r + 0.001, 0.006, { n: 36, seg: 6 });
  iron(b).cyl(0, 0.02, 0, 0.032, 0.028, h - 0.05, 12); b.cyl(0, h - 0.06, 0, 0.05, 0.13, 0.025, 16);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; b.tube([[Math.sin(a) * 0.02, 0.12, Math.cos(a) * 0.02], [Math.sin(a) * 0.14, 0.06, Math.cos(a) * 0.14], [Math.sin(a) * r * 0.72, 0.016, Math.cos(a) * r * 0.72]], 0.013, 7); }
}
export function lowTable(b, r = 0.55, h = 0.34) {
  wood(b, C.walnut, 0.38).cyl(0, h - 0.05, 0, r - 0.02, r, 0.05, 40, 0.018);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, x = Math.sin(a) * r * 0.66, z = Math.cos(a) * r * 0.66; b.tube([[x * 1.12, 0, z * 1.12], [x, h - 0.045, z]], (t) => 0.02 + 0.012 * t, 10, { straight: true }); }
}
// bentwood chair with little ears on the back rest
export function chair(b, seat = C.persimmon) {
  const h = 0.45; wood(b, C.walnut, 0.45).cyl(0, h - 0.03, 0, 0.19, 0.2, 0.03, 26, 0.01); cloth(b, seat).lathe(0, h, 0, [[0.185, 0], [0.19, 0.012], [0.175, 0.032], [0.1, 0.042], [0, 0.044]], 26);
  wood(b, C.walnut, 0.45); for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) b.tube([[x * 0.13, h - 0.03, z * 0.13], [x * 0.155, h * 0.5, z * 0.155], [x * 0.185, 0, z * 0.19]], (t) => 0.015 - 0.004 * t, 8);
  b.torus(0, 0.2, 0, 0.15, 0.007, { n: 24, seg: 6 });
  b.tube([[-0.165, h - 0.02, -0.1], [-0.18, h + 0.2, -0.17], [-0.15, h + 0.40, -0.215], [-0.115, h + 0.455, -0.225], [-0.07, h + 0.41, -0.222], [0, h + 0.40, -0.222], [0.07, h + 0.41, -0.222], [0.115, h + 0.455, -0.225], [0.15, h + 0.40, -0.215], [0.18, h + 0.2, -0.17], [0.165, h - 0.02, -0.1]], 0.0125, 8);
  b.tube([[-0.1, h, -0.15], [-0.1, h + 0.17, -0.185], [0, h + 0.27, -0.205], [0.1, h + 0.17, -0.185], [0.1, h, -0.15]], 0.009, 7);
}
export function cushion(b, c, s = 0.5, h = 0.1) { cloth(b, c).blob(0, h * 0.5, 0, s / 2, h * 0.5, s / 2, 0.42, 26, 10); b.paint(C.yolk, 0, 0.6).blob(0, h + 0.001, 0, 0.016, 0.006, 0.016, 1, 10, 6); }
export function pillow(b, c, s = 0.4) { cloth(b, c).blob(0, 0, 0, s / 2, s / 2, 0.075, 0.55, 22, 12); }
export function sofa(b, w = 1.9, c = C.plum) {
  const d = 0.86, a = 0.17; wood(b, C.dark); for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-d / 2 + 0.09, d / 2 - 0.09]) b.cyl(x, 0, z, 0.018, 0.03, 0.12, 10);
  cloth(b, c); b.box(0, 0.11, -0.01, w - 0.06, 0.19, d - 0.06, 0.03);
  const n = w > 1.3 ? 2 : 1, cw = (w - a * 2) / n; for (let i = 0; i < n; i++) b.blob(-w / 2 + a + cw * (i + 0.5), 0.36, 0.07, cw / 2, 0.085, d / 2 - 0.09, 0.32, 24, 10);
  for (let i = 0; i < n; i++) b.at(-w / 2 + a + cw * (i + 0.5), 0.62, -d / 2 + 0.15, () => b.blob(0, 0, 0, cw / 2 - 0.004, 0.27, 0.12, 0.36, 24, 12), { rx: -0.14 });
  for (const s of [-1, 1]) { b.blob(s * (w / 2 - a / 2), 0.35, 0, a / 2 + 0.012, 0.23, d / 2, 0.45, 18, 12); b.at(s * (w / 2 - a / 2), 0.55, 0, () => b.blob(0, 0, 0, a / 2 + 0.03, 0.055, d / 2 + 0.005, 0.6, 18, 10)); }
  b.box(0, 0.25, -d / 2 + 0.05, w - a * 1.6, 0.62, 0.09, 0.035);
}
export const armchair = (b, c = C.sage) => sofa(b, 0.94, c);
export function pouf(b, c = C.yolk) { cloth(b, c); b.blob(0, 0.17, 0, 0.26, 0.17, 0.26, 0.6, 28, 12); b.paint(C.brass, 0, 0.3, 1).blob(0, 0.342, 0, 0.018, 0.008, 0.018, 1, 10, 6); }

export function shade(b, c = C.persimmon, r = 0.17, em = 0.55) { // pendant shade with cat ears, glowing inside
  b.paint(c, 0, 0.38); const pr = [[0.03, r * 0.98], [r * 0.35, r * 0.93], [r * 0.72, r * 0.7], [r * 0.95, r * 0.32], [r, 0]]; b.lathe(0, 0, 0, [...pr].reverse(), 30);
  for (const s of [-1, 1]) b.at(s * r * 0.62, r * 0.66, 0, () => b.lathe(0, 0, 0, [[r * 0.27, -r * 0.1], [r * 0.16, r * 0.24], [0, r * 0.52]], 12), { rz: -s * 0.42, s: [1, 1, 0.6] });
  b.paint(0xffe2b0, 0, 0.8, 0, EMI.lamp, 0.42); const q = 0.96; b.lathe(0, 0.002, 0, pr.map(([a, y]) => [a * q, y * q]), 30);
  b.paint(0xfff2d8, 0, 0.5, 0, EMI.lamp, 1).blob(0, r * 0.36, 0, r * 0.26, r * 0.28, r * 0.26, 1, 14, 10); brass(b).cyl(0, r * 0.95, 0, 0.026, 0.02, 0.05, 12);
}
export function pendant(b, drop, c, r) { shade(b, c, r); b.paint(C.ink, 0, 0.7).cyl(0, r + 0.03, 0, 0.004, 0.004, drop, 6, 0); brass(b).cyl(0, r + drop, 0, 0.05, 0.045, 0.03, 16); }
export function lantern(b, r = 0.3, drop = 0.6) { // paper globe with bamboo rings
  b.paint(0xffe6c4, L.plaster, 0.9, 0, EMI.lamp, 0.34).blob(0, 0, 0, r, r * 0.86, r, 1, 30, 18); wood(b, C.honey); for (let i = 1; i < 9; i++) { const p = Math.PI * (i / 9 - 0.5), k = Math.cos(p); b.torus(0, Math.sin(p) * r * 0.865, 0, k * r * 1.004, 0.0035, { n: 30, seg: 5 }); }
  b.paint(C.ink, 0, 0.7).cyl(0, r * 0.84, 0, 0.045, 0.045, 0.03, 14); b.cyl(0, r * 0.86, 0, 0.004, 0.004, drop, 6, 0); b.at(0, 0, 0, () => { b.paint(C.persimmon, 0, 0.9, 0, EMI.lamp, 0.2); pawShapes(0.085).forEach((s) => b.at(0, 0.0, r * 0.985, () => b.extrude(s, 0.004, 0.001, 8))); });
}
export function floorLamp(b, h = 1.55) { iron(b).cyl(0, 0, 0, 0.14, 0.13, 0.025, 26); brass(b).tube([[0, 0.02, 0], [0, h * 0.7, 0], [0.03, h * 0.93, 0], [0.16, h, 0], [0.26, h - 0.06, 0]], 0.011, 8); b.at(0.27, h - 0.27, 0, () => shade(b, C.yolk, 0.18)); }
export function sconce(b) { brass(b).cyl(0, -0.05, 0.012, 0.045, 0.045, 0.02, 16); b.tube([[0, 0, 0.02], [0, -0.03, 0.09], [0, 0.03, 0.12]], 0.008, 7); b.paint(0xffe0b4, 0, 0.8, 0, EMI.lamp, 0.6).lathe(0, 0.03, 0.12, [[0.03, 0], [0.058, 0.03], [0.066, 0.09], [0.05, 0.14]], 18); b.lathe(0, 0.03, 0.12, [[0.05, 0.14], [0.06, 0.09], [0.03, 0.004]], 18); }

export function cup(b, c = C.milk, drink = 0x8a5230, s = 1) { b.at(0, 0, 0, () => { glaze(b, c).lathe(0, 0, 0, [[0, 0.002], [0.062, 0.004], [0.072, 0.014], [0.07, 0.016], [0.03, 0.009]], 24); b.lathe(0, 0.009, 0, [[0.018, 0], [0.03, 0.008], [0.041, 0.035], [0.044, 0.056], [0.0415, 0.057], [0.037, 0.034]], 24); b.torus(0.05, 0.038, 0, 0.0145, 0.0036, { axis: 'z', n: 14, seg: 6 }); b.paint(drink, 0, 0.3).disc(0, 0.053, 0, 0.0395, 24, 1); b.paint(C.milk, 0, 0.6); catFoam(b, 0.0545, 0.017); }, { s }); }
function catFoam(b, y, s) { b.at(0, y, 0, () => b.extrude(catShape(s), 0.0004, 0, 5), { rx: -Math.PI / 2 }); }
export function glassCup(b, c = 0xf0a94a) { b.paint(c, 0, 0.12).cyl(0, 0.004, 0, 0.026, 0.034, 0.1, 18, 0.004); b.paint(0xf4faf6, 0, 0.1).torus(0, 0.112, 0, 0.0355, 0.002, { n: 20, seg: 5 }); b.paint(C.matcha, 0, 0.6).blob(0.01, 0.108, 0, 0.014, 0.005, 0.009, 1, 8, 6); b.paint(C.persimmon, 0, 0.5).tube([[0.005, 0.06, 0], [0.022, 0.17, 0.005]], 0.003, 6, { straight: true }); }
export function cake(b, kind = 0) {
  glaze(b, C.milk).lathe(0, 0, 0, [[0, 0.004], [0.075, 0.006], [0.092, 0.014], [0.09, 0.017], [0.06, 0.009]], 28);
  if (kind === 0) { // strawberry shortcake slice with ears
    b.at(0, 0.012, 0, () => { const f = new THREE.Shape(); f.moveTo(0, 0.055); f.lineTo(0.038, -0.045); f.lineTo(-0.038, -0.045); f.closePath(); const lay = (c, y, h, r = 0.8) => { b.paint(c, 0, r); b.at(0, y + h, 0, () => b.extrude(f, h - 0.002, 0.001, 4), { rx: Math.PI / 2 }); }; lay(0xf3cf8f, 0, 0.018); lay(0xfff6ea, 0.018, 0.008); lay(0xf3cf8f, 0.026, 0.018); lay(0xfff6ea, 0.044, 0.012, 0.5); b.paint(0xd8322e, 0, 0.3).blob(0, 0.066, -0.02, 0.012, 0.015, 0.012, 1, 12, 8); });
  } else if (kind === 1) { // cat pudding
    b.paint(0xf6c65c, 0, 0.28).lathe(0, 0.01, 0, [[0.046, 0], [0.044, 0.02], [0.037, 0.042], [0.03, 0.046]], 26); b.paint(0x7a3512, 0, 0.15).lathe(0, 0.01, 0, [[0.039, 0.037], [0.036, 0.046], [0.02, 0.05], [0, 0.05]], 26); for (const s of [-1, 1]) b.at(s * 0.02, 0.055, 0, () => b.lathe(0, 0, 0, [[0.011, 0], [0.006, 0.01], [0, 0.017]], 8)); b.paint(C.ink, 0, 0.4); for (const s of [-1, 1]) b.blob(s * 0.014, 0.038, 0.036, 0.003, 0.004, 0.002, 1, 8, 6);
  } else if (kind === 2) { // paw macarons
    [0xf3a79a, 0x86c3a0, 0xffc24d].forEach((c, i) => b.at(Math.sin(i * 2.1) * 0.033, 0.014, Math.cos(i * 2.1) * 0.033, () => { b.paint(c, 0, 0.6).blob(0, 0.009, 0, 0.025, 0.009, 0.025, 0.7, 18, 8); b.blob(0, 0.029, 0, 0.025, 0.009, 0.025, 0.7, 18, 8); b.paint(C.milk, 0, 0.7).cyl(0, 0.014, 0, 0.022, 0.022, 0.01, 18, 0.002); }));
  } else { b.paint(0xc97b3a, 0, 0.45); b.tube([[-0.045, 0.02, 0.015], [-0.02, 0.028, -0.006], [0.02, 0.028, -0.006], [0.045, 0.02, 0.015]], (t) => 0.005 + 0.019 * Math.sin(Math.PI * t) ** 0.6, 12); }
}
export function book(b, w, h, d, c) { b.paint(c, L.fabric, 0.7).box(0, 0, 0, w, h, d, 0.003); if (h > 0.2) b.paint(C.yolk, 0, 0.4, 0.5).box(0, h * 0.72, d / 2, w * 0.86, 0.008, 0.002, 0); }
export function bookRow(b, x0, x1, y, z, seed, hMax = 0.27) {
  const r = rng(seed), pal = [C.plum, C.persimmon, C.sage, C.yolk, 0x9c4a3c, 0x3f5f73, C.cream, C.pink, 0x7a5a8c, C.dark]; let x = x0;
  while (x < x1 - 0.05) { if (r() < 0.12) { x += 0.05 + r() * 0.07; continue; } const w = 0.018 + r() * 0.028, h = hMax * (0.68 + 0.32 * r()), d = 0.15 + r() * 0.05; if (x + w > x1) break; b.at(x + w / 2, y, z - (0.2 - d) / 2, () => book(b, w, h, d, pal[Math.floor(r() * pal.length)]), { rz: r() < 0.08 ? -0.09 : 0 }); x += w + 0.0015; }
}
export function pot(b, r, h, c = C.terracotta) { b.paint(c, L.plaster, 0.75).lathe(0, 0, 0, [[0, 0], [r * 0.68, 0], [r * 0.72, 0.01], [r * 0.95, h * 0.86], [r * 1.04, h * 0.87], [r * 1.04, h], [r * 0.9, h], [r * 0.86, h * 0.9]], 24); b.paint(0x3a2418, L.bark, 1).disc(0, h * 0.91, 0, r * 0.9, 20, 1); }
// a leaf blade: two bent quads either side of the midrib
export function blade(b, len, wid, bend = 0.5, n = 5) {
  const base = b.P.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, a = bend * t, y = len * t * Math.cos(a * 0.7), z = len * t * Math.sin(a) * 0.9, w = wid * Math.sin(Math.PI * Math.min(0.985, 0.08 + 0.92 * t ** 0.8)) * 0.5, ny = Math.sin(a * 1.4), nz = -Math.cos(a * 1.4); for (const s of [-1, 0, 1]) b.vert(s * w, y, z - Math.abs(s) * w * 0.35, s * 0.35, ny, -nz * 0.9, s * w, y); }
  for (let i = 0; i < n; i++) for (let s = 0; s < 2; s++) { const a = base + i * 3 + s; b.quad(a, a + 1, a + 4, a + 3); b.quad(a, a + 3, a + 4, a + 1); }
}
export function plant(b, kind, seed = 1, s = 1) {
  const r = rng(seed);
  if (kind === 'monstera') for (let i = 0; i < 13; i++) { const a = i * 2.4, h = (0.25 + 0.6 * r()) * s, o = (0.08 + 0.22 * r()) * s; b.paint(0x4d7f4a, 0, 0.5).tube([[0, 0, 0], [Math.sin(a) * o * 0.4, h * 0.6, Math.cos(a) * o * 0.4], [Math.sin(a) * o, h, Math.cos(a) * o]], 0.0055 * s, 5); b.paint(i % 3 ? 0x4c8f54 : 0x72ab5e, 0, 0.36); b.at(Math.sin(a) * o, h, Math.cos(a) * o, () => blade(b, 0.27 * s, 0.24 * s, 0.7, 5), { ry: a, rx: 1.0 + r() * 0.4 }); }
  else if (kind === 'fern') for (let i = 0; i < 34; i++) { const a = i * 2.4; b.paint(i % 4 ? 0x5d9f58 : 0x8cc070, 0, 0.55); b.at(0, 0, 0, () => blade(b, (0.2 + 0.2 * r()) * s, 0.034 * s, 1.2 + r() * 0.8, 6), { ry: a, rx: 0.15 + r() * 0.75 }); }
  else if (kind === 'snake') for (let i = 0; i < 12; i++) { const a = i * 2.4; b.paint(i % 2 ? 0x5a8a4e : 0x9db95c, 0, 0.42); b.at(Math.sin(a) * 0.05 * s, 0, Math.cos(a) * 0.05 * s, () => blade(b, (0.35 + 0.3 * r()) * s, 0.055 * s, 0.12, 5), { ry: a, rx: 0.06 + 0.14 * r() }); }
  else if (kind === 'trail') for (let i = 0; i < 9; i++) { const a = i * 0.7 - 2.8, l = (0.35 + 0.55 * r()) * s, ox = Math.sin(a) * 0.11 * s, oz = Math.abs(Math.cos(a)) * 0.10 * s; b.paint(0x4d7f4a, 0, 0.6).tube([[0, 0, 0], [ox, 0.03, oz], [ox * 1.15, -l * 0.5, oz * 1.1], [ox * 1.2, -l, oz]], 0.0028, 4); for (let k = 0; k < l / 0.045; k++) { b.paint(k % 3 ? 0x5fa05a : 0x9acb7c, 0, 0.5); b.at(ox * 1.15, -k * 0.045, oz * 1.08, () => blade(b, 0.055 * s, 0.045 * s, 0.6, 2), { ry: k * 2.2 + i, rx: 1.7 }); } }
  else if (kind === 'flower') for (let i = 0; i < 26; i++) { const a = i * 2.4, h = (0.12 + 0.16 * r()) * s, o = 0.1 * s * Math.sqrt(r()); b.paint(0x5a8f50, 0, 0.6); b.at(0, 0, 0, () => blade(b, h * 0.9, 0.03 * s, 0.8, 3), { ry: a, rx: 0.4 }); b.paint([0xb18be0, 0xf0835a, 0xffd06a, 0xf5b7c8][i % 4], 0, 0.7); b.at(Math.sin(a) * o * 1.6, h, Math.cos(a) * o * 1.6, () => { for (let k = 0; k < 5; k++) b.at(0, 0, 0, () => blade(b, 0.032 * s, 0.026 * s, 0.4, 2), { ry: k * 1.257, rx: 1.25 }); b.paint(C.yolk, 0, 0.6).blob(0, 0.004, 0, 0.007 * s, 0.005 * s, 0.007 * s, 1, 6, 4); }); }
}
export function espresso(b) { // two-group machine
  b.paint(C.persimmon, 0, 0.22).box(0, 0.09, 0, 0.74, 0.34, 0.42, 0.045); brass(b, 0.2).box(0, 0.42, 0, 0.76, 0.03, 0.44, 0.012); b.paint(0xd8d4d0, 0, 0.18, 1); b.box(0, 0.12, 0.2, 0.64, 0.17, 0.05, 0.012); b.box(0, 0.045, 0.16, 0.7, 0.045, 0.3, 0.012); iron(b); for (const x of [-0.3, 0.3]) for (const z of [-0.14, 0.14]) b.cyl(x, 0, z, 0.024, 0.024, 0.06, 10);
  for (const x of [-0.17, 0.17]) { b.paint(0xd8d4d0, 0, 0.16, 1).cyl(x, 0.215, 0.255, 0.043, 0.046, 0.05, 20); b.cyl(x, 0.185, 0.255, 0.037, 0.037, 0.03, 20); wood(b, C.dark).tube([[x, 0.2, 0.29], [x, 0.185, 0.43]], (t) => 0.011 + 0.006 * t, 9, { straight: true }); b.at(x, 0.09, 0.255, () => cup(b, C.milk, 0x5b2f18, 0.75)); }
  b.paint(0xd8d4d0, 0, 0.16, 1); for (const s of [-1, 1]) { b.tube([[s * 0.33, 0.3, 0.19], [s * 0.35, 0.31, 0.27], [s * 0.345, 0.1, 0.3]], 0.0065, 7); wood(b, C.dark).cyl(s * 0.33, 0.33, 0.215, 0.02, 0.02, 0.03, 12); b.paint(0xd8d4d0, 0, 0.16, 1); }
  b.paint(0xfff5e4, 0, 0.3, 0, EMI.lamp, 0.3).cyl(0, 0, 0, 0.001, 0.001, 0.001, 3); for (const s of [-1, 1]) b.at(s * 0.23, 0.44, 0, () => { b.paint(C.persimmon, 0, 0.22).lathe(0, 0, 0, [[0.075, 0], [0.045, 0.06], [0, 0.11]], 12); }, { s: [1, 1, 0.5] });
  for (let i = 0; i < 8; i++) b.at(-0.24 + (i % 4) * 0.1 + 0.09, 0.45, -0.1 + Math.floor(i / 4) * 0.12, () => cupStack(b, i));
}
export function cupStack(b, i = 0) { const c = [C.milk, C.pink, C.matcha, C.milk][i % 4]; for (let k = 0; k < 2; k++) glaze(b, c).lathe(0, k * 0.03, 0, [[0.041, 0], [0.043, 0.02], [0.03, 0.05], [0.018, 0.058], [0, 0.058]], 16); }
export function jar(b, c, h = 0.2, r = 0.06) { b.paint(c, L.carpet, 0.8).cyl(0, 0.006, 0, r * 0.9, r * 0.9, h * 0.72, 16); b.paint(0xe9f3ee, 0, 0.06).torus(0, h * 0.8, 0, r * 0.93, 0.004, { n: 18, seg: 5 }); b.torus(0, 0.008, 0, r * 0.93, 0.005, { n: 18, seg: 5 }); wood(b, C.honey).cyl(0, h * 0.8, 0, r, r, 0.03, 18); b.blob(0, h * 0.8 + 0.04, 0, 0.014, 0.012, 0.014, 1, 10, 8); }
export function bottle(b, c, h = 0.27) { b.paint(c, 0, 0.12).lathe(0, 0, 0, [[0, 0], [0.032, 0], [0.036, 0.006], [0.036, h * 0.58], [0.028, h * 0.68], [0.0125, h * 0.78], [0.012, h * 0.94], [0.015, h * 0.95], [0.015, h], [0, h]], 16); b.paint(C.cream, L.plaster, 0.9).lathe(0, 0, 0, [[0.0367, h * 0.18], [0.0367, h * 0.46]], 16); }
export function gramophone(b) { wood(b, C.walnut, 0.35).box(0, 0, 0, 0.34, 0.16, 0.34, 0.015); b.paint(C.ink, 0, 0.35).cyl(0, 0.162, 0, 0.14, 0.14, 0.012, 32, 0.003); b.paint(C.persimmon, 0, 0.5).cyl(0, 0.174, 0, 0.045, 0.045, 0.002, 20, 0); brass(b, 0.22).tube([[-0.13, 0.16, -0.13], [-0.14, 0.32, -0.15], [-0.06, 0.40, -0.13], [-0.0, 0.42, -0.06]], (t) => 0.013 + 0.012 * t, 10); b.at(0.0, 0.43, -0.05, () => { const p = [[0.026, 0], [0.036, 0.06], [0.06, 0.13], [0.12, 0.2], [0.19, 0.235]]; b.lathe(0, 0, 0, p, 28); b.paint(C.persimmon, 0, 0.3).lathe(0, 0, 0, p.map(([r, y]) => [r - 0.004, y + 0.001]).reverse(), 28); }, { rx: 0.95 }); }
export function teaset(b) { glaze(b, C.sage).lathe(0, 0.02, 0, [[0, 0], [0.045, 0], [0.072, 0.03], [0.074, 0.055], [0.05, 0.09], [0.028, 0.096], [0.012, 0.104], [0.012, 0.115], [0, 0.12]], 24); b.tube([[0.062, 0.05, 0], [0.1, 0.065, 0], [0.12, 0.1, 0]], (t) => 0.014 - 0.007 * t, 9); b.tube([[-0.06, 0.09, 0], [-0.1, 0.09, 0], [-0.1, 0.04, 0], [-0.068, 0.035, 0]], 0.0055, 7); for (const s of [-1, 1]) b.at(s * 0.03, 0.105, 0, () => b.lathe(0, 0, 0, [[0.013, 0], [0.007, 0.012], [0, 0.022]], 8)); wood(b, C.honey).cyl(0.02, 0, 0.0, 0.17, 0.175, 0.018, 34); for (const [x, z] of [[0.02, 0.115], [0.12, 0.06]]) glaze(b, C.milk).lathe(x, 0.02, z, [[0, 0], [0.018, 0], [0.027, 0.03], [0.0245, 0.031], [0.016, 0.008]], 16); }
// framed picture; the painting itself comes from the canvas atlas (see decals)
export function frame(b, w, h, c = C.brass, t = 0.035) { if (c === C.brass) brass(b, 0.35); else wood(b, c); b.box(0, h / 2, 0.015, w + t * 2, t, 0.035, 0.008); b.box(0, -h / 2 - t, 0.015, w + t * 2, t, 0.035, 0.008); for (const s of [-1, 1]) b.box(s * (w / 2 + t / 2), -h / 2, 0.015, t, h, 0.035, 0.008); }
export { wood, cloth, brass, glaze, iron };
