// The café interior: shell (walls, floor, ceiling) and all fixed furniture.
import * as THREE from 'three';
import { Batch, L, EMI, catShape, pawShapes } from './kit.js';
import { lamp } from './lighting.js';
import { decal } from './decals.js';
import * as F from './furniture.js';
import { BENCH, NOOKS, SHELVES, TABLES, CHAIRS, LOW, CUSHIONS } from './layout.js';
import { rng } from '../core/math.js';

const { C, wood, cloth, brass, glaze, iron } = F, PI = Math.PI;
export const WALL = { peach: 0xf3cda6, plum: 0x5b3465, plumDark: 0x47284f, ceil: 0x4d3a58, beam: 0x5d3a28, floor: 0xe0a467 };

// rectangle (2hw x 2hh) with a round hole, facing +z in the local frame
export function ringPanel(b, hw, hh, r, seg = 40) {
  const A = []; for (let i = 0; i <= seg; i++) A.push(i / seg * PI * 2); for (const s of [1, -1]) { const k = Math.atan2(hh, hw) * s; A.push((k + 2 * PI) % (2 * PI), (PI - k + 2 * PI) % (2 * PI)); } A.sort((p, q) => p - q);
  const base = b.P.length / 3; for (const a of A) { const c = Math.cos(a), s = Math.sin(a), t = Math.min(hw / Math.max(1e-6, Math.abs(c)), hh / Math.max(1e-6, Math.abs(s))); for (const q of [0, 0.5, 1]) { const R = r + (t - r) * q; b.vert(c * R, s * R, 0, 0, 0, 1, c * R, s * R); } }
  for (let i = 0; i < A.length - 1; i++) for (let k = 0; k < 2; k++) { const a = base + i * 3 + k; b.quad(a, a + 1, a + 4, a + 3); }
}
export const starShape = (r) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, q = i % 2 ? r * 0.46 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; };

export function buildInterior() {
  const ground = new Batch('ground'), shell = new Batch('shell'), props = new Batch('props'), art = new Batch('art');
  floorAndRugs(ground); walls(shell); windows(shell); ceiling(shell);
  bar(props, art); hearth(props, art); lounge(props); tables(props); climbing(props); nooks(props, art); backCentre(props, art); lights(props); wallArt(props, art);
  return { ground, shell, props, art };
}

function floorAndRugs(b) {
  b.paint(WALL.floor, L.floor, 0.42).sheet([-7, 0, 5], [14, 0, 0], [0, 0, -10.5], 0.28);
  const rug = (x, z, rings, sx = 1) => b.at(x, 0.004, z, () => { let y = 0; rings.forEach(([r, c], i) => { b.paint(c, L.carpet, 1).disc(0, y, 0, r, 56, i ? 3 : 7); y += 0.0035; }); }, { s: [sx, 1, 1] });
  rug(LOW.x, LOW.z, [[1.78, C.persimmon], [1.68, C.milk], [1.58, C.persimmon], [1.15, C.yolk], [1.08, 0xd9512a]]);
  rug(0, -0.6, [[1.95, C.sage], [1.85, 0xa9d6b4], [1.72, C.sage]]);
  // lounge rug: rounded rectangle with a cat-head medallion
  const rr = (w, d, r) => { const s = new THREE.Shape(); s.moveTo(-w + r, -d); s.lineTo(w - r, -d); s.quadraticCurveTo(w, -d, w, -d + r); s.lineTo(w, d - r); s.quadraticCurveTo(w, d, w - r, d); s.lineTo(-w + r, d); s.quadraticCurveTo(-w, d, -w, d - r); s.lineTo(-w, -d + r); s.quadraticCurveTo(-w, -d, -w + r, -d); return s; };
  const flat = (s, c, y) => { b.paint(c, L.carpet, 1); const g = new THREE.ShapeGeometry(s, 14); b.at(4.35, y, -2.95, () => b.geo(g), { rx: -PI / 2 }); };
  flat(rr(1.75, 1.3, 0.3), C.plum, 0.005); flat(rr(1.66, 1.21, 0.26), C.yolk, 0.0085); flat(rr(1.6, 1.15, 0.24), 0x7a4a86, 0.012); flat(catShape(0.72), C.persimmon, 0.0155);
  b.paint(0x5a3a2a, L.carpet, 1); b.at(0, 0.005, 4.15, () => { b.paint(C.ink, L.carpet, 1).geo(new THREE.ShapeGeometry(rr(0.75, 0.42, 0.1))); b.at(0, 0, 0.004, () => { b.paint(C.yolk, L.carpet, 1); pawShapes(0.2).forEach((s) => b.geo(new THREE.ShapeGeometry(s, 10))); }); }, { rx: -PI / 2 });
}

const WIN = [[-6.2, -1.4], [1.4, 6.2]], WY = [0.55, 2.75], DOOR = [-0.85, 0.85, 2.5];
function walls(b) {
  const T = 1.02, H = 3.6, plaster = () => b.paint(WALL.peach, L.plaster, 0.92), panel = () => b.paint(WALL.plum, L.wood, 0.55);
  const S = [[[-7, -5.5], [14, 0], 14], [[-7, 5], [0, -10.5], 10.5], [[7, -5.5], [0, 10.5], 10.5]];
  for (const [[x, z], [ux, uz]] of S) { panel().sheet([x, 0, z], [ux, 0, uz], [0, T, 0], 0.3); plaster().sheet([x, T, z], [ux, 0, uz], [0, H - T, 0], 0.3); }
  // street wall with openings (a runs from x = 7 to -7)
  const hole = (y0) => (a, h) => { const x = 7 - a, y = y0 + h; return (y > WY[0] && y < WY[1] && WIN.some(([p, q]) => x > p && x < q)) || (x > DOOR[0] && x < DOOR[1] && y < DOOR[2]); }, cx = [...WIN.flat(), DOOR[0], DOOR[1]].map((x) => 7 - x);
  panel().sheet([7, 0, 5], [-14, 0, 0], [0, T, 0], 0.3, hole(0), [cx, [WY[0]]]); plaster().sheet([7, T, 5], [-14, 0, 0], [0, H - T, 0], 0.3, hole(T), [cx, [WY[1] - T, DOOR[2] - T]]);
  // panel mouldings, dado rail, skirting, picture rail
  const run = (y, h, d, c) => { wood(b, c, 0.5); b.box(0, y, -5.5 + d / 2, 14, h, d, 0.008); b.box(-7 + d / 2, y, -0.25, d, h, 10.5, 0.008); b.box(7 - d / 2, y, -0.25, d, h, 10.5, 0.008); };
  run(0, 0.13, 0.03, WALL.plumDark); run(T - 0.03, 0.055, 0.045, C.walnut); run(2.98, 0.05, 0.035, C.walnut); run(3.42, 0.18, 0.06, WALL.beam);
  wood(b, WALL.plumDark); for (let i = 0; i <= 20; i++) { const x = -7 + i * 0.7; b.box(x, 0.13, -5.485, 0.045, T - 0.15, 0.03, 0.006); } for (let i = 0; i <= 15; i++) { const z = 5 - i * 0.7; for (const s of [-1, 1]) b.box(s * 6.985, 0.13, z, 0.03, T - 0.15, 0.045, 0.006); }
  wood(b, C.walnut); b.box(0, 3.42, 4.97, 14, 0.18, 0.06, 0.008); for (const s of [-1, 1]) { b.box(s * 6.6, T - 0.03, 4.978, 0.8, 0.055, 0.045, 0.008); b.box(s * 1.125, T - 0.03, 4.978, 0.5, 0.055, 0.045, 0.008); b.box(s * 6.6, 0, 4.985, 0.8, 0.13, 0.03, 0.006); b.box(s * 1.125, 0, 4.985, 0.5, 0.13, 0.03, 0.006); }
}
function windows(b) {
  const f = 0.09, zc = 5.1, d = 0.3;
  for (const [x0, x1] of WIN) {
    const w = x1 - x0, xc = (x0 + x1) / 2; wood(b, C.dark, 0.42); b.box(xc, WY[0] - 0.045, zc - 0.02, w + 0.2, 0.06, d + 0.14, 0.012); b.box(xc, WY[1] - f, zc, w + 0.02, f + 0.02, d, 0.01); for (const x of [x0 + f / 2, x1 - f / 2]) b.box(x, WY[0], zc, f, WY[1] - WY[0], d, 0.01);
    for (let i = 1; i < 4; i++) b.box(x0 + w * i / 4, WY[0], zc, 0.05, WY[1] - WY[0], 0.07, 0.008); b.box(xc, 2.2, zc, w, 0.045, 0.07, 0.008);
    for (const x of [x0 - 0.05, x1 + 0.05]) b.box(x, WY[0] - 0.05, 4.975, 0.1, WY[1] - WY[0] + 0.15, 0.05, 0.01); b.box(xc, WY[1], 4.975, w + 0.2, 0.1, 0.05, 0.01);
    // cat ears on the window head
    for (const s of [-1, 1]) { const e = new THREE.Shape(); e.moveTo(-0.17, 0); e.quadraticCurveTo(-0.05, 0.12, -0.02, 0.24); e.quadraticCurveTo(0, 0.27, 0.02, 0.24); e.quadraticCurveTo(0.05, 0.12, 0.17, 0); b.at(xc + s * w * 0.34, WY[1] + 0.09, 4.945, () => b.extrude(e, 0.04, 0.005, 6)); }
    // window seat: panelled chest with cushion on top
    wood(b, WALL.plum); b.box(xc, 0, (BENCH.z0 + 5) / 2 + 0.02, w + 0.1, BENCH.h - 0.09, 5 - BENCH.z0 - 0.04, 0.01); wood(b, C.walnut); b.box(xc, BENCH.h - 0.09, (BENCH.z0 + 5) / 2, w + 0.14, 0.035, 5 - BENCH.z0, 0.01);
    for (let i = 0; i < 4; i++) { const px = x0 + w * (i + 0.5) / 4; wood(b, WALL.plumDark); b.box(px, 0.07, BENCH.z0 + 0.035, w / 4 - 0.16, 0.24, 0.018, 0.006); brass(b).torus(px, 0.2, BENCH.z0 + 0.018, 0.022, 0.004, { axis: 'z', n: 14, seg: 6 }); }
    const n = 3; for (let i = 0; i < n; i++) cloth(b, [C.persimmon, C.cream, C.sage][(i + (x0 > 0 ? 1 : 0)) % 3]).blob(x0 + w * (i + 0.5) / n, BENCH.h - 0.02, 4.7, w / n / 2 - 0.006, 0.045, 0.25, 0.28, 26, 8);
  }
  wood(b, C.dark, 0.42); for (const s of [-1, 1]) { b.box(s * 0.9, 0, zc, 0.1, DOOR[2] + 0.1, d, 0.012); b.box(s * 0.93, 0, 4.975, 0.13, DOOR[2] + 0.12, 0.05, 0.01); } b.box(0, DOOR[2], zc, 1.9, 0.12, d, 0.012); b.box(0, DOOR[2], 4.975, 2.1, 0.14, 0.05, 0.01); wood(b, C.walnut).box(0, -0.01, zc, 1.7, 0.022, d, 0.004);
}
function ceiling(b) {
  const H = 3.6, q = 1.95, zc = -0.6, p = () => b.paint(WALL.ceil, L.plaster, 0.95); p();
  b.sheet([-7, H, -5.5], [14, 0, 0], [0, 0, 10.5], 0.4, (a, h) => Math.abs(a - 7) < q && Math.abs(h - 5.5 - zc) < q, [[7 - q, 7 + q], [5.5 + zc - q, 5.5 + zc + q]]);
  b.at(0, H, zc, () => ringPanel(b, q, q, 1.7, 48), { rx: PI / 2 });
  // skylight drum and timber ring
  wood(b, WALL.beam).lathe(0, H - 0.09, zc, [[1.7, 0.55], [1.7, 0.02], [1.72, 0], [1.94, 0], [1.96, 0.02], [1.96, 0.1]].reverse(), 56); b.paint(C.cream, L.plaster, 0.9).lathe(0, H - 0.09, zc, [[1.69, 0.72], [1.69, 0.1]].reverse().map(([r, y]) => [r, y]).reverse(), 56); brass(b).torus(0, H - 0.075, zc, 1.83, 0.013, { n: 56, seg: 6 });
  wood(b, WALL.beam, 0.6); for (const x of [-6.0, -4.0, -2.1, 2.1, 4.0, 6.0]) b.box(x, H - 0.2, -0.25, 0.15, 0.21, 10.5, 0.014); for (const z of [-4.2, 3.0]) b.box(0, H - 0.15, z, 14, 0.15, 0.11, 0.012);
  const r = rng(77); for (let i = 0; i < 54; i++) { const x = r() * 13.4 - 6.7, z = r() * 9.9 - 5.2; if (Math.hypot(x, z - zc) < 2.15 || [-6, -4, -2.1, 2.1, 4, 6].some((k) => Math.abs(k - x) < 0.16)) continue; b.paint(C.yolk, 0, 0.35, 0.9, EMI.fairy, 0.1); b.at(x, H - 0.012, z, () => b.extrude(starShape(0.028 + r() * 0.05), 0.006, 0.002, 1), { rx: PI / 2, rz: r() * 6 }); }
}

function bar(b, art) {
  const x0 = -6.95, x1 = -1.7, w = x1 - x0, xc = (x0 + x1) / 2, z = -3.85;
  b.paint(C.persimmon, L.scallop, 0.24).sheet([x0, 0.12, -3.56], [w, 0, 0], [0, 0.88, 0], 0.22); b.sheet([x1 - 0.02, 0.12, -3.56], [0, 0, -0.56], [0, 0.88, 0], 0.22);
  wood(b, WALL.plumDark); b.box(xc, 0, z, w - 0.08, 0.13, 0.52, 0.01); wood(b, C.walnut, 0.4); b.box(xc, 1.0, z + 0.005, w + 0.06, 0.05, 0.72, 0.016); b.box(xc, 0.13, z - 0.02, w - 0.06, 0.87, 0.53, 0.01); brass(b).tube([[x0 + 0.1, 0.2, -3.4], [x1 + 0.02, 0.2, -3.4]], 0.017, 10, { straight: true }); for (let i = 0; i < 5; i++) brass(b).tube([[x0 + 0.5 + i * 1.08, 0.2, -3.4], [x0 + 0.5 + i * 1.08, 0.2, -3.56]], 0.01, 7, { straight: true });
  b.paint(C.ink, 0, 0.5).box(x1 - 0.02, 0.13, -3.565, 0.03, 0.87, 0.02, 0.004);
  b.at(-5.55, 1.05, -3.9, () => F.espresso(b)); lamp(-5.55, 1.75, -3.5, 0.25);
  // pastry case: brass frame, two trays, warm light
  b.at(-3.95, 1.05, -3.86, () => {
    wood(b, C.walnut).box(0, 0, 0, 1.12, 0.05, 0.46, 0.012); brass(b); for (const sx of [-1, 1]) for (const [z0, z1] of [[-0.2, -0.2], [0.2, 0.14]]) b.tube([[sx * 0.53, 0.05, z0], [sx * 0.53, 0.42, z1]], 0.008, 7, { straight: true }); b.box(0, 0.415, -0.03, 1.1, 0.02, 0.38, 0.006); b.box(0, 0.23, -0.02, 1.06, 0.008, 0.36, 0.002);
    b.paint(0xfff0cf, 0, 0.6, 0, EMI.lamp, 0.85).box(0, 0.402, 0.1, 1.0, 0.012, 0.02, 0.003); for (const s of [-1, 1]) b.at(s * 0.36, 0.435, -0.03, () => { brass(b).lathe(0, 0, 0, [[0.07, 0], [0.035, 0.07], [0, 0.12]], 10); }, { s: [1, 1, 0.4] });
    for (let i = 0; i < 5; i++) { b.at(-0.42 + i * 0.21, 0.05, 0.02 + (i % 2) * 0.03, () => F.cake(b, i % 4)); b.at(-0.42 + i * 0.21, 0.239, -0.01, () => F.cake(b, (i + 2) % 4)); }
  }); lamp(-3.95, 1.42, -3.7, 0.12);
  // register, treat jar, stack of cups, plant
  b.at(-2.95, 1.05, -3.9, () => { b.paint(C.sage, 0, 0.35).box(0, 0, 0, 0.3, 0.13, 0.32, 0.02); b.at(0, 0.13, -0.04, () => { b.paint(C.sage, 0, 0.35).box(0, 0, 0, 0.26, 0.1, 0.18, 0.02); b.paint(C.milk, 0, 0.5); for (let i = 0; i < 12; i++) b.cyl(-0.075 + (i % 4) * 0.05, 0.03 + Math.floor(i / 4) * 0.028, 0.09 + 0.004, 0.014, 0.014, 0.012, 10, 0.003); }, { rx: -0.2 }); brass(b).box(0, 0.25, -0.1, 0.2, 0.1, 0.03, 0.01); });
  b.at(-2.5, 1.05, -3.72, () => F.jar(b, C.honey, 0.2, 0.07)); art.at(-2.5, 1.13, -3.647, () => decal(art, 'treat', 0.105, 0.065)); b.at(-6.5, 1.05, -3.75, () => { F.pot(b, 0.08, 0.13, C.milk); b.at(0, 0.12, 0, () => F.plant(b, 'fern', 5, 0.6)); });
  // back bar
  wood(b, WALL.plum); b.box(-4.3, 0, -5.27, 5.2, 0.9, 0.45, 0.012); wood(b, C.walnut, 0.4).box(-4.3, 0.9, -5.26, 5.26, 0.045, 0.5, 0.012);
  b.paint(0x8fd0b4, L.scallop, 0.25).sheet([-6.9, 0.945, -5.488], [5.2, 0, 0], [0, 1.1, 0], 0.25);
  for (const y of [1.42, 1.82]) { wood(b, C.walnut); b.box(-4.3, y, -5.36, 5.0, 0.035, 0.24, 0.008); brass(b); for (let i = 0; i < 5; i++) b.tube([[-6.6 + i * 1.15, y, -5.27], [-6.6 + i * 1.15, y - 0.12, -5.47]], 0.007, 6, { straight: true }); b.paint(0xffe0a8, 0, 0.6, 0, EMI.lamp, 0.5).box(-4.3, y - 0.012, -5.45, 4.9, 0.01, 0.015, 0.002); }
  lamp(-6, 1.35, -5.1, 0.16); lamp(-4.3, 1.35, -5.1, 0.16); lamp(-2.6, 1.35, -5.1, 0.16);
  const r = rng(12); for (let i = 0; i < 17; i++) { const x = -6.65 + i * 0.29; b.at(x, 1.455, -5.35, () => (i % 5 === 2 ? F.jar(b, [C.dark, C.honey, C.sage][i % 3], 0.2, 0.055) : i % 5 === 4 ? F.teaset(b) : F.cupStack(b, i)), { s: i % 5 === 4 ? 0.72 : 1, ry: r() }); b.at(x, 1.855, -5.35, () => (i % 4 === 3 ? F.cupStack(b, i + 1) : F.bottle(b, [0x8c3b2a, 0x3f6b4e, 0xd08a35, 0x5a3464, 0xc9b27a][i % 5], 0.24 + r() * 0.08))); }
  for (let i = 0; i < 6; i++) b.at(-6.4 + i * 0.32, 0.945, -5.25, () => F.jar(b, [C.dark, 0x6a3f28, C.honey, C.cream, C.sage, C.pink][i], 0.26, 0.075)); b.at(-3.0, 0.945, -5.22, () => { iron(b).cyl(0, 0, 0, 0.09, 0.11, 0.05, 20); b.paint(C.persimmon, 0, 0.25).lathe(0, 0.05, 0, [[0.1, 0], [0.085, 0.14], [0.04, 0.17], [0, 0.175]], 22); b.tube([[0.08, 0.15, 0], [0.15, 0.13, 0], [0.13, 0.05, 0], [0.09, 0.05, 0]], 0.009, 7); });
  // menu board
  F.frame(b, 0.001, 0.001, C.walnut, 0.0005); b.at(-4.3, 2.58, -5.47, () => { F.frame(b, 2.6, 1.04, C.walnut, 0.06); for (const s of [-1, 1]) b.at(s * 1.05, 0.59, 0.02, () => wood(b, C.walnut).lathe(0, 0, 0, [[0.13, 0], [0.06, 0.12], [0, 0.22]], 14), { s: [1, 1, 0.25] }); }); art.at(-4.3, 2.58, -5.455, () => decal(art, 'menu', 2.6, 1.04));
  for (const x of [-5.9, -4.3, -2.7]) { b.at(x, 2.12, -3.8, () => F.pendant(b, 1.1, [C.persimmon, C.milk, C.persimmon][Math.round((x + 5.9) / 1.6)], 0.19)); lamp(x, 2.1, -3.8, 1.5, 'lamp', { down: 0.7 }); }
}

function hearth(b, art) {
  const x = 4.2, zb = -5.5; // chimney breast, arched firebox, mantel
  b.paint(0x9c5a4a, L.brick, 0.9); for (const s of [-1, 1]) b.box(x + s * 0.72, 0, zb + 0.29, 0.36, 1.2, 0.58, 0.01); const arch = new THREE.Shape(); arch.moveTo(-0.55, 1.2); arch.lineTo(-0.55, 0.62); arch.absellipse(0, 0.62, 0.55, 0.4, PI, 0, true); arch.lineTo(0.55, 1.2); arch.closePath(); b.at(x, 0, zb, () => b.extrude(arch, 0.575, 0, 18));
  b.paint(0x6e4436, L.brick, 0.95); b.sheet([x - 0.55, 0, zb + 0.03], [1.1, 0, 0], [0, 1.1, 0], 0.15); b.sheet([x - 0.541, 0, zb + 0.58], [0, 0, -0.55], [0, 0.95, 0], 0.15); b.sheet([x + 0.541, 0, zb + 0.03], [0, 0, 0.55], [0, 0.95, 0], 0.15);
  b.paint(0x6b5a62, L.terrazzo, 0.35).box(x, 0, zb + 0.6, 1.9, 0.06, 0.62, 0.014); wood(b, C.walnut, 0.4); b.box(x, 1.2, zb + 0.32, 2.0, 0.09, 0.68, 0.02); b.box(x, 1.12, zb + 0.31, 1.86, 0.08, 0.62, 0.014);
  // andirons with cat heads, logs, embers
  iron(b); for (const s of [-1, 1]) { b.tube([[x + s * 0.3, 0.06, zb + 0.56], [x + s * 0.3, 0.3, zb + 0.55]], 0.012, 8, { straight: true }); b.at(x + s * 0.3, 0.34, zb + 0.54, () => b.extrude(catShape(0.05), 0.012, 0.004, 6)); b.tube([[x + s * 0.3, 0.13, zb + 0.55], [x + s * 0.3, 0.13, zb + 0.15]], 0.01, 6, { straight: true }); }
  b.paint(0x5a3826, L.bark, 1); for (const [dx, y, dz, a] of [[-0.02, 0.18, 0.3, 0.05], [0.03, 0.18, 0.44, -0.08], [0, 0.28, 0.36, 0.3]]) b.at(x + dx, y, zb + dz, () => b.tube([[-0.36, 0, 0], [0.36, 0, 0]], 0.055, 10, { straight: true }), { ry: a }); b.paint(0xd42a04, 0, 0.9, 0, EMI.fire, 0.3); const r = rng(5); for (let i = 0; i < 26; i++) b.blob(x - 0.36 + r() * 0.72, 0.075, zb + 0.18 + r() * 0.36, 0.035, 0.022, 0.03, 0.8, 7, 5);
  lamp(x, 0.45, zb + 0.75, 1.5, 'glow'); lamp(x, 0.25, zb + 0.4, 0.35, 'glow');
  b.at(x, 2.13, zb + 0.02, () => F.frame(b, 0.92, 1.15, C.brass, 0.085)); b.at(x, 2.13, zb + 0.045, () => F.frame(b, 0.92, 1.15, C.dark, 0.02)); art.at(x, 2.13, zb + 0.045, () => decal(art, 'boss', 0.92, 1.15)); brass(b).tube([[x, 2.8, zb + 0.02], [x, 2.92, zb + 0.16], [x, 2.88, zb + 0.24]], 0.009, 7); brass(b).at(x, 2.86, zb + 0.25, () => b.tube([[-0.2, 0, 0], [0.2, 0, 0]], 0.022, 10, { straight: true })); lamp(x, 2.75, zb + 0.35, 0.18);
  // candles and ornaments on the mantel
  for (const [dx, h] of [[-0.85, 0.2], [-0.74, 0.13], [0.8, 0.17]]) { brass(b).cyl(x + dx, 1.29, zb + 0.34, 0.04, 0.03, 0.03, 14); b.paint(C.milk, 0, 0.5).cyl(x + dx, 1.32, zb + 0.34, 0.021, 0.02, h, 12, 0.004); b.paint(0xffb347, 0, 0.5, 0, EMI.fire, 1).lathe(x + dx, 1.32 + h, zb + 0.34, [[0, 0], [0.008, 0.012], [0.005, 0.03], [0, 0.045]], 8); } b.at(x + 0.62, 1.29, zb + 0.36, () => F.jar(b, C.persimmon, 0.18, 0.06));
  // bookshelves either side
  for (const [cx, seed] of [[2.42, 3], [5.98, 40]]) {
    const w = 1.5, d = 0.34, h = 2.42, zc = zb + d / 2; wood(b, C.walnut, 0.5); for (const s of [-1, 1]) b.box(cx + s * (w / 2 - 0.02), 0, zc, 0.04, h, d, 0.008); wood(b, WALL.plumDark).box(cx, 0, zb + 0.02, w - 0.04, h, 0.02, 0.002); wood(b, C.walnut, 0.5); b.box(cx, h, zc + 0.01, w + 0.06, 0.05, d + 0.04, 0.012);
    for (let i = 0; i < 6; i++) { const y = 0.08 + i * 0.4; if (y < h - 0.2) b.box(cx, y - 0.03, zc, w - 0.06, 0.03, d - 0.02, 0.006); } b.box(cx, 0, zc, w - 0.04, 0.06, d - 0.03, 0.004);
    for (let i = 0; i < 6; i++) { const y = 0.08 + i * 0.4; if (y > h - 0.25) break; if ((i + seed) % 3 === 1) { F.bookRow(b, cx - 0.7, cx - 0.05, y, zb + 0.24, seed + i); b.at(cx + 0.35, y, zb + 0.18, () => (i % 2 ? (F.pot(b, 0.075, 0.12, C.milk), b.at(0, 0.11, 0, () => F.plant(b, i > 3 ? 'trail' : 'fern', seed + i, 0.55))) : catFigure(b, i)), { ry: -0.3 }); } else F.bookRow(b, cx - 0.7, cx + 0.7, y, zb + 0.24, seed * 7 + i); }
    for (const s of [-1, 1]) b.at(cx + s * 0.5, h + 0.05, zc, () => wood(b, C.walnut).lathe(0, 0, 0, [[0.14, 0], [0.07, 0.13], [0, 0.22]], 14), { s: [1, 1, 0.3] });
  }
}
function catFigure(b, i) { b.paint(i % 2 ? C.milk : C.ink, 0, 0.25); b.lathe(0, 0, 0, [[0, 0], [0.05, 0.002], [0.056, 0.03], [0.045, 0.09], [0.028, 0.13], [0, 0.14]], 18); b.blob(0, 0.165, 0.008, 0.042, 0.036, 0.037, 1, 16, 10); for (const s of [-1, 1]) b.at(s * 0.024, 0.188, 0.004, () => b.lathe(0, 0, 0, [[0.015, 0], [0.008, 0.017], [0, 0.03]], 8)); b.tube([[0.04, 0.02, -0.02], [0.08, 0.03, 0.02], [0.05, 0.02, 0.06]], 0.009, 7); }

function lounge(b) {
  b.at(6.42, 0, -3.2, () => { F.sofa(b, 1.95, C.plum); b.at(-0.55, 0.62, -0.02, () => F.pillow(b, C.yolk, 0.4), { rx: -0.35, rz: 0.12 }); b.at(0.6, 0.6, 0.0, () => F.pillow(b, C.persimmon, 0.36), { rx: -0.35, rz: -0.2 }); }, { ry: -PI / 2 });
  b.at(2.52, 0, -3.42, () => { F.armchair(b, C.sage); b.at(0, 0.6, -0.02, () => F.pillow(b, C.cream, 0.34), { rx: -0.35 }); }, { ry: 1.25 });
  b.at(4.4, 0, -3.1, () => { F.lowTable(b, 0.5, 0.38); b.at(0.02, 0.38, -0.06, () => F.teaset(b)); b.at(-0.25, 0.38, 0.14, () => F.cake(b, 2)); b.at(0.2, 0.38, 0.22, () => { F.book(b, 0.2, 0.025, 0.14, C.persimmon); b.at(0.01, 0.026, 0, () => F.book(b, 0.18, 0.02, 0.13, C.sage), { ry: 0.3 }); }); });
  b.at(4.4, 0, -1.9, () => F.pouf(b)); b.at(6.55, 0, -1.75, () => F.floorLamp(b, 1.6), { ry: PI }); lamp(6.28, 1.35, -1.75, 0.9);
  // blanket basket by the fire
  b.at(3.05, 0, -4.62, () => { b.paint(C.rope, L.rope, 0.95).lathe(0, 0, 0, [[0, 0], [0.17, 0], [0.2, 0.05], [0.21, 0.2], [0.2, 0.24], [0.18, 0.23], [0.18, 0.1]], 24); cloth(b, C.pink).blob(0.02, 0.22, 0, 0.16, 0.06, 0.15, 0.7, 18, 8); cloth(b, C.cream).blob(-0.03, 0.26, 0.02, 0.12, 0.05, 0.12, 0.6, 16, 8); });
}
function tables(b) {
  TABLES.forEach((t, i) => b.at(t.x, 0, t.z, () => { F.roundTable(b, t.r, t.h); b.at(0, t.h, 0, () => { b.at(-0.16, 0, 0.1, () => F.cup(b, i ? C.pink : C.milk)); b.at(0.17, 0, -0.08, () => (i ? F.glassCup(b) : F.cup(b, C.matcha, 0x9db56a))); b.at(0.08, 0, 0.17, () => F.cake(b, i)); b.at(-0.07, 0, -0.15, () => { glaze(b, C.milk).lathe(0, 0, 0, [[0, 0], [0.025, 0], [0.032, 0.03], [0.015, 0.075], [0.018, 0.09]], 14); b.at(0, 0.07, 0, () => F.plant(b, 'flower', 8 + i, 0.55)); }); }); }));
  CHAIRS.forEach((c, i) => b.at(c.x, 0, c.z, () => F.chair(b, [C.persimmon, C.sage, C.yolk, C.plum][i]), { ry: c.ry }));
  b.at(LOW.x, 0, LOW.z, () => { F.lowTable(b, LOW.r, LOW.h); b.at(0.05, LOW.h, 0, () => F.teaset(b), { ry: 0.6 }); b.at(-0.26, LOW.h, 0.12, () => F.cake(b, 1)); b.at(0.1, LOW.h, 0.32, () => F.cup(b, C.milk, 0x9db56a)); b.at(-0.1, LOW.h, -0.32, () => F.cup(b, C.pink)); });
  CUSHIONS.forEach(([x, z, i]) => b.at(x, 0.016, z, () => F.cushion(b, [C.plum, C.yolk, C.sage, C.persimmon][i], 0.56, 0.12), { ry: i * 0.4 }));
}
function climbing(b) { // cat shelves and the rope bridge
  SHELVES.forEach(([z, y], i) => { wood(b, C.oak, 0.5); b.box(-6.82, y - 0.035, z, 0.36, 0.035, 0.62, 0.015); cloth(b, [C.persimmon, C.sage, C.yolk, C.plum][i % 4]).blob(-6.82, y + 0.003, z, 0.15, 0.012, 0.27, 0.35, 20, 6); brass(b); for (const s of [-1, 1]) b.tube([[-6.68, y - 0.035, z + s * 0.2], [-6.98, y - 0.2, z + s * 0.2]], 0.008, 7, { straight: true }); });
  const [a, c] = [SHELVES[4], SHELVES[5]], n = 11; for (let i = 1; i < n; i++) { const t = i / n, z = a[0] - 0.31 + (c[0] - a[0] + 0.62) * t, y = a[1] - 0.05 - Math.sin(PI * t) * 0.14; wood(b, C.oak).box(-6.82, y, z, 0.3, 0.02, 0.07, 0.006); }
  b.paint(C.rope, L.rope, 0.95); for (const x of [-6.97, -6.67]) { const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([x, a[1] - 0.03 - Math.sin(PI * t) * 0.14, a[0] - 0.3 + (c[0] - a[0] + 0.6) * t]); } b.tube(pts, 0.01, 7); b.tube(pts.map(([p, y, z]) => [p, y + 0.2, z]), 0.008, 7); for (let i = 1; i < 8; i++) b.tube([pts[i], [pts[i][0], pts[i][1] + 0.2, pts[i][2]]], 0.004, 5, { straight: true }); }
}
function nooks(b, art) { // cabinet of round, lit cat dens
  const x = 6.42, z0 = -0.75, z1 = 2.85, H = 1.76, rowH = [0.18, 0.94], hh = 0.38, r = 0.31;
  wood(b, C.walnut, 0.5); b.box(6.72, H - 0.02, (z0 + z1) / 2, 0.66, 0.05, z1 - z0 + 0.1, 0.014); b.box(6.72, 0, (z0 + z1) / 2, 0.56, 0.17, z1 - z0, 0.01); for (const z of [z0, z1]) b.box(6.72, 0.17, z, 0.6, H - 0.18, 0.05, 0.01); wood(b, WALL.plum, 0.5);
  const face = (y, z, hw) => b.at(x, y, z, () => ringPanel(b, hw, hh, r, 36), { ry: -PI / 2 });
  NOOKS.forEach(([y, z], i) => { wood(b, WALL.plum, 0.5); face(y + 0.0, z, 0.45); b.at(x, y, z, () => { // ear trim and den interior
    brass(b).torus(0, 0, 0.004, r + 0.004, 0.014, { axis: 'z', n: 36, seg: 8 }); wood(b, C.oak); for (const s of [-1, 1]) b.at(s * 0.2, 0.235, 0.004, () => { const e = new THREE.Shape(); e.moveTo(-0.1, 0); e.quadraticCurveTo(-0.02, 0.07, 0, 0.14); e.quadraticCurveTo(0.03, 0.07, 0.1, 0); b.extrude(e, 0.014, 0.003, 5); }, { rz: -s * 0.55 });
    b.paint([0xf4c78c, 0xf0a48c, 0xa9d3b4, 0xc7a3d6][i % 4], L.plaster, 0.9); const seg = 28, base = b.P.length / 3; for (let j = 0; j <= seg; j++) { const a = j / seg * PI * 2, c = Math.cos(a), s = Math.sin(a); for (const [d, k] of [[0, 1], [-0.2, 1.05], [-0.42, 1.03], [-0.54, 0.86]]) b.vert(c * r * k, s * r * k, d, -c, -s, d < -0.5 ? 1 : 0, a * r, d); } for (let j = 0; j < seg; j++) for (let k = 0; k < 3; k++) { const p = base + j * 4 + k; b.quad(p, p + 4, p + 5, p + 1); } b.at(0, 0, -0.54, () => { const q = b.P.length / 3; b.vert(0, 0, 0, 0, 0, 1, 0, 0); for (let j = 0; j <= seg; j++) { const a = j / seg * PI * 2; b.vert(Math.cos(a) * r * 0.87, Math.sin(a) * r * 0.87, 0, 0, 0, 1, Math.cos(a) * r, Math.sin(a) * r); } for (let j = 0; j < seg; j++) b.tri(q, q + 1 + j, q + 2 + j); });
    cloth(b, [C.persimmon, C.sage, C.yolk, C.plum][(i * 3 + 1) % 4]).blob(0, -r + 0.055, -0.25, 0.235, 0.045, 0.23, 0.6, 22, 8); b.paint(0xffe2b0, 0, 0.6, 0, EMI.lamp, 0.9).blob(0, r * 0.93, -0.3, 0.035, 0.018, 0.035, 1, 10, 6);
  }, { ry: -PI / 2 }); lamp(x + 0.22, y + 0.12, z, 0.07); });
  // fill the staggered upper row's ends with a drawer block
  for (const [z, w] of [[-0.525, 0.45], [2.625, 0.45]]) { wood(b, WALL.plum, 0.5); b.box(x + 0.02, 0.94, z, 0.035, 0.76, w, 0.004); wood(b, WALL.plumDark); for (const y of [1.0, 1.35]) { b.box(x - 0.002, y, z, 0.02, 0.29, w - 0.1, 0.008); brass(b).torus(x - 0.016, y + 0.16, z, 0.022, 0.004, { axis: 'x', n: 14, seg: 6 }); wood(b, WALL.plumDark); } }
  wood(b, C.walnut).box(x - 0.003, 0.925, (z0 + z1) / 2, 0.02, 0.025, z1 - z0, 0.004); wood(b, WALL.plumDark).sheet([6.985, 0.17, z0], [0, 0, z1 - z0], [0, 1.55, 0], 0.5);
  b.at(6.7, H + 0.03, -0.35, () => { F.pot(b, 0.11, 0.17, C.terracotta); b.at(0, 0.15, 0, () => F.plant(b, 'trail', 9, 0.9)); }, { ry: -PI / 2 }); b.at(6.72, H + 0.03, 2.35, () => { F.pot(b, 0.1, 0.16, C.milk); b.at(0, 0.14, 0, () => F.plant(b, 'fern', 2, 1)); }); b.at(6.74, H + 0.03, 1.15, () => F.bookRow(b, -0.25, 0.25, 0, 0, 91, 0.22), { ry: -PI / 2 }); b.at(6.72, H + 0.03, 0.4, () => catFigure(b, 1), { ry: -PI / 2, s: 1.5 });
}
function backCentre(b, art) { // console with gramophone, staff cat door, gallery
  wood(b, C.walnut, 0.45); b.box(0, 0.78, -5.26, 1.8, 0.045, 0.44, 0.014); b.box(0, 0.12, -5.27, 1.7, 0.66, 0.4, 0.012); wood(b, C.dark); for (const s of [-1, 1]) for (const z of [-5.12, -5.42]) b.cyl(s * 0.78, 0, z, 0.016, 0.026, 0.13, 10);
  for (const s of [-1, 1]) { wood(b, C.oak, 0.45).box(s * 0.42, 0.18, -5.07, 0.76, 0.54, 0.018, 0.008); b.at(s * 0.42, 0.44, -5.06, () => { b.paint(C.persimmon, 0, 0.4).extrude(catShape(0.13), 0.008, 0.003, 8); }); brass(b).blob(s * 0.1, 0.46, -5.045, 0.014, 0.014, 0.014, 1, 10, 8); }
  b.at(0.42, 0.825, -5.24, () => F.gramophone(b), { ry: -0.25 }); b.at(-0.55, 0.825, -5.26, () => { F.pot(b, 0.11, 0.17, C.persimmon); b.at(0, 0.15, 0, () => F.plant(b, 'flower', 4, 1.3)); }); b.at(-0.15, 0.825, -5.24, () => catFigure(b, 0), { ry: 0.3 });
  const g = [['p1', -0.98, 1.95, 0.5], ['p4', -0.28, 2.18, 0.58], ['p2', 0.45, 1.98, 0.46], ['p3', 1.08, 2.2, 0.5]]; for (const [k, x, y, w] of g) { b.at(x, y, -5.485, () => F.frame(b, w, w * 4 / 3, x > 0.9 || x < -0.9 ? C.brass : C.walnut, 0.032)); art.at(x, y, -5.47, () => decal(art, k, w, w * 4 / 3)); }
  b.at(1.35, 0, -4.95, () => { F.pot(b, 0.19, 0.34, C.milk); b.at(0, 0.31, 0, () => F.plant(b, 'monstera', 14, 1.15)); });
  // round cat door in the wall, "staff only"
  b.at(-1.3, 0.26, -5.485, () => { b.paint(C.ink, 0, 0.9).disc(0, 0, 0, 0.001, 6, 1); brass(b).torus(0, 0, 0.02, 0.19, 0.016, { axis: 'z', n: 30, seg: 8 }); wood(b, C.persimmon); b.at(0, 0, 0.01, () => b.cyl(0, 0, 0, 0.185, 0.185, 0.012, 30), { rx: PI / 2 }); b.at(0, 0.01, 0.026, () => { b.paint(C.milk, 0, 0.5); pawShapes(0.075).forEach((s) => b.extrude(s, 0.004, 0.001, 8)); }); }); art.at(-1.3, 0.62, -5.46, () => decal(art, 'staff', 0.34, 0.18));
}
function lights(b) {
  for (const [x, y, z, r, i] of [[LOW.x, 2.2, LOW.z, 0.34, 2.3], [3.3, 2.15, 2.75, 0.28, 1.7], [4.85, 2.3, 0.75, 0.26, 1.6]]) { b.at(x, y, z, () => F.lantern(b, r, 3.6 - y - r * 0.8)); lamp(x, y, z, i); }
  for (const [x, z, ry] of [[-6.97, -1.0, PI / 2], [6.97, 3.35, -PI / 2], [6.97, -1.3, -PI / 2], [1.62, -5.47, 0], [-1.35, -5.47, 0]]) { b.at(x, 1.85, z, () => F.sconce(b), { ry }); lamp(x + Math.sin(ry) * 0.13, 1.98, z + Math.cos(ry) * 0.13, 0.5); }
  // fairy lights swagged from the skylight ring to the walls
  const ends = [[-6.9, 3.25, 4.6], [6.9, 3.25, 4.6], [-6.9, 3.25, -3.2], [6.9, 3.25, -2.4], [0, 3.3, 4.9], [-6.9, 3.25, 0.9], [6.9, 3.25, 1.3]];
  for (const [ex, ey, ez] of ends) { const a = Math.atan2(ex, ez + 0.6), sx = Math.sin(a) * 1.9, sz = -0.6 + Math.cos(a) * 1.9, len = Math.hypot(ex - sx, ez - sz), pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([sx + (ex - sx) * t, 3.46 + (ey - 3.46) * t - Math.sin(PI * t) * 0.42, sz + (ez - sz) * t]); } b.paint(C.ink, 0, 0.8).tube(pts, 0.004, 4, { cap: false }); const n = Math.round(len / 0.36), cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); for (let i = 1; i < n; i++) { const p = cv.getPoint(i / n); b.paint([0xffd79a, 0xffb46a, 0xffe6bd][i % 3], 0, 0.5, 0, EMI.fairy, 0.95).blob(p.x, p.y - 0.022, p.z, 0.015, 0.021, 0.015, 1, 8, 6); } }
}
function wallArt(b, art) {
  b.at(-6.985, 1.75, 4.35, () => F.frame(b, 0.42, 0.63, C.walnut, 0.03), { ry: PI / 2 }); art.at(-6.97, 1.75, 4.35, () => decal(art, 'rules', 0.42, 0.63), { ry: PI / 2 });
  b.at(6.985, 2.35, 0.25, () => F.frame(b, 0.62, 0.62, C.brass, 0.04), { ry: -PI / 2 }); art.at(6.97, 2.35, 0.25, () => decal(art, 'moon', 0.62, 0.62), { ry: -PI / 2 }); b.at(6.985, 2.3, 2.1, () => F.frame(b, 0.5, 0.667, C.walnut, 0.034), { ry: -PI / 2 }); art.at(6.97, 2.3, 2.1, () => decal(art, 'p1', 0.5, 0.667), { ry: -PI / 2 });
  b.at(-6.65, 0, -2.9, () => { F.pot(b, 0.22, 0.4, C.terracotta); b.at(0, 0.37, 0, () => F.plant(b, 'monstera', 21, 1.2)); }); b.at(6.6, 0, 3.9, () => { F.pot(b, 0.22, 0.42, C.sage); b.at(0, 0.38, 0, () => F.plant(b, 'monstera', 33, 1.35)); }); b.at(-6.65, 0, 4.1, () => { F.pot(b, 0.18, 0.34, C.milk); b.at(0, 0.31, 0, () => F.plant(b, 'snake', 6, 1.2)); });
  b.paint(C.rope, L.rope, 0.95); for (const [x, z, s] of [[-2.6, 4.75, 3], [2.6, 4.75, 8]]) { b.tube([[x, 3.4, z], [x, 2.72, z]], 0.006, 6, { straight: true }); b.at(x, 2.55, z, () => { F.pot(b, 0.12, 0.17, s === 3 ? C.persimmon : C.milk); b.at(0, 0.15, 0, () => F.plant(b, 'trail', s, 0.95), { ry: PI }); }); b.paint(C.rope, L.rope, 0.95); }
}
