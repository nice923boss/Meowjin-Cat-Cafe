// The storefront is one big cat demon: fur shingles, ears, horns, glowing eyes and an awning with fangs. Plus terrace and street.
import * as THREE from 'three';
import { Batch, L, EMI, catShape } from './kit.js';
import { lamp } from './lighting.js';
import { decal } from './decals.js';
import { C, wood, cloth, brass, iron, roundTable, chair, cup, cake, plant, pot } from './furniture.js';
import { GLYPHS, EM } from '../generated/glyphs.js';
import { rng, lerp, clamp } from '../core/math.js';

const FUR = 0x43305a, FUR2 = 0x5a4175, FZ = 5.2;
export const SIGN = '喵魔人咖啡館';
export const EYES = [-2.75, 2.75].map((x) => ({ x, y: 5.42, r: 0.86 }));
const headTop = (x) => { const t = Math.abs(x) / 7.35; return 3.35 + 3.75 * Math.pow(Math.max(0, 1 - Math.pow(t, 3.2)), 0.42); };
const bulge = (x, y) => { const t = clamp((y - 3.35) / 3.75); return 0.55 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / 7.35, 2.4)), 0.6) * Math.sin(Math.PI * Math.pow(t, 0.75) * 0.96 + 0.05); };
export const faceZ = (x, y) => FZ + bulge(x, y);

// street-side colliders, same format as layout.SOLIDS
export const OUT_SOLIDS = [
  { x0: -7.2, x1: -1.35, z0: 5, z1: 6.0, h: 0.5 }, { x0: 1.35, x1: 7.2, z0: 5, z1: 6.0, h: 0.5 },
  { x: -1.62, z: 6.45, r: 0.36, h: 1.3 }, { x: 1.62, z: 6.45, r: 0.36, h: 1.3 }, { x: -5.1, z: 7.85, r: 0.42, h: 0.72 }, { x: 5.3, z: 7.7, r: 0.42, h: 0.72 },
  { x: -5.8, z: 7.6, r: 0.22, h: 0.45 }, { x: -4.4, z: 8.15, r: 0.22, h: 0.45 }, { x: 4.6, z: 7.95, r: 0.22, h: 0.45 }, { x: 6.0, z: 7.5, r: 0.22, h: 0.45 },
  { x: 2.75, z: 7.35, r: 0.34, h: 1.0 }, { x: -6.6, z: 11.4, r: 0.16, h: 3 }, { x: 6.6, z: 11.4, r: 0.16, h: 3 },
];

function letterShapes(d) { // font outline to shapes; holes resolved by winding
  const p = new THREE.ShapePath(), t = d.match(/[A-Za-z]|-?\d+(?:\.\d+)?/g); let i = 0, x = 0, y = 0, cmd = ''; const n = () => parseFloat(t[i++]);
  while (i < t.length) { if (/[A-Za-z]/.test(t[i])) cmd = t[i++]; if (cmd === 'Z') continue; if (cmd === 'M') { x = n(); y = n(); p.moveTo(x, y); cmd = 'L'; } else if (cmd === 'L') { x = n(); y = n(); p.lineTo(x, y); } else if (cmd === 'H') { x = n(); p.lineTo(x, y); } else if (cmd === 'V') { y = n(); p.lineTo(x, y); } else if (cmd === 'Q') { const a = n(), b = n(); x = n(); y = n(); p.quadraticCurveTo(a, b, x, y); } }
  const area = (c) => THREE.ShapeUtils.area(c.getPoints(6)), subs = p.subPaths.filter((s) => s.curves.length), outer = [], holes = [], sg = Math.sign(area(subs.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a))));
  for (const s of subs) (Math.sign(area(s)) === sg ? outer : holes).push(s);
  const inside = (pt, poly) => { let c = false; for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) if ((poly[a].y > pt.y) !== (poly[b].y > pt.y) && pt.x < (poly[b].x - poly[a].x) * (pt.y - poly[a].y) / (poly[b].y - poly[a].y) + poly[a].x) c = !c; return c; };
  return outer.map((o) => { const s = new THREE.Shape(); s.curves = o.curves; const poly = o.getPoints(6); s.holes = holes.filter((h) => inside(h.getPoint(0), poly)); return s; });
}
export function letters(b, text, size, gap, depth, face, side) {
  const k = size / EM, w = [...text].length * (size + gap) - gap; [...text].forEach((ch, i) => {
    const g = new THREE.ExtrudeGeometry(letterShapes(GLYPHS[ch]), { depth: depth / k, bevelEnabled: true, bevelThickness: 14, bevelSize: 10, bevelSegments: 2, curveSegments: 5 }); g.translate(-EM / 2, -345, 0); g.scale(k, k, k);
    const n = g.attributes.normal, p = g.attributes.position; b.at(-w / 2 + size / 2 + i * (size + gap), 0, 0, () => { for (let v = 0; v < p.count; v += 3) { const f = n.getZ(v) + n.getZ(v + 1) + n.getZ(v + 2) > 2.6; if (f) face(b); else side(b); const a = [0, 1, 2].map((q) => b.vert(p.getX(v + q), p.getY(v + q), p.getZ(v + q), n.getX(v + q), n.getY(v + q), n.getZ(v + q), p.getX(v + q), p.getY(v + q))); b.tri(...a); } });
  });
}

function face(b) {
  const fur = () => b.paint(FUR, L.scallop, 0.78);
  // lower wall around windows and door
  const WIN = [[-6.2, -1.4], [1.4, 6.2]], hole = (a, y) => { const x = a - 7.35; return (y > 0.52 && y < 2.78 && WIN.some(([p, q]) => x > p && x < q)) || (Math.abs(x) < 0.88 && y < 2.52); };
  fur().sheet([-7.35, 0, FZ], [14.7, 0, 0], [0, 3.4, 0], 0.25, hole, [[...WIN.flat(), -0.88, 0.88].map((x) => x + 7.35), [0.52, 2.78, 2.52]]);
  b.paint(0x8c7a86, L.brick, 0.85).box(-4.15, 0, FZ + 0.04, 6.4, 0.5, 0.1, 0.01); b.box(4.15, 0, FZ + 0.04, 6.4, 0.5, 0.1, 0.01);
  // head: a grid that follows the outline, puffed toward the street
  fur(); const nx = 72, ny = 22, base = b.P.length / 3, X = (i) => 7.35 * Math.sin((i / nx - 0.5) * Math.PI), Y = (x, t) => lerp(3.35, headTop(x), t);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = X(i), y = Y(x, j / ny), e = 0.03, dx = (bulge(x + e, y) - bulge(x - e, y)) / (2 * e), dy = (bulge(x, y + e) - bulge(x, y - e)) / (2 * e); b.vert(x, y, faceZ(x, y), -dx, -dy, 1, x, y); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i; b.quad(a, a + 1, a + nx + 2, a + nx + 1); }
  // crown of the head running back over the roof
  const B2 = b.P.length / 3; for (let j = 0; j <= 6; j++) for (let i = 0; i <= nx; i++) { const x = X(i), y = headTop(x), s = Math.sign(x) * Math.pow(Math.abs(x) / 7.35, 4); b.vert(x, y - 0.06 * j, faceZ(x, y) - j * 0.42, s, 1, j ? 0 : 0.6, x, j * 0.42 + y); }
  for (let j = 0; j < 6; j++) for (let i = 0; i < nx; i++) { const a = B2 + j * (nx + 1) + i; b.quad(a, a + 1, a + nx + 2, a + nx + 1); }
  // lighter muzzle, nose and cheeks
  for (const s of [-1, 1]) { // ears
    b.at(s * 4.75, 6.05, 5.05, () => { fur().lathe(0, 0, 0, [[1.5, -0.7], [1.36, 0.1], [1.05, 0.9], [0.62, 1.7], [0.2, 2.35], [0.06, 2.52], [0, 2.55]], 36); }, { rz: -s * 0.2, s: [1, 1, 0.42] });
    b.at(s * 4.75, 6.1, 5.42, () => { b.paint(0xe58a78, L.plaster, 0.85).lathe(0, 0, 0, [[0.92, 0.1], [0.72, 0.75], [0.42, 1.38], [0.12, 1.86], [0, 1.93]], 26); }, { rz: -s * 0.2, s: [1, 1, 0.36] });
    // horns
    b.paint(C.yolk, 0, 0.35); const h = []; for (let i = 0; i <= 9; i++) { const t = i / 9; h.push([s * (1.5 + Math.sin(t * 2.2) * 0.62), 6.85 + t * 1.55, 5.1 + Math.sin(t * 2.6) * 0.22]); } b.tube(h, (t) => 0.27 * Math.pow(1 - t, 0.7) + 0.012 + 0.018 * Math.max(0, Math.sin(t * 42)), 16, { n: 48 });
    // eye sockets with brass porthole ring and heavy lid
    const e = EYES[s < 0 ? 0 : 1], ez = faceZ(e.x, e.y); wood(b, C.dark, 0.4); b.at(e.x, e.y, ez - 0.08, () => { b.paint(0x24152d, 0, 0.6).lathe(0, 0, 0, [[0, 0.02], [e.r + 0.16, 0.02], [e.r + 0.17, 0.16], [e.r + 0.1, 0.24], [e.r + 0.02, 0.24], [e.r + 0.0, 0.1], [0, 0.1]], 52); brass(b, 0.3).torus(0, 0.235, 0, e.r + 0.06, 0.035, { n: 56, seg: 8 }); }, { rx: Math.PI / 2 });
    b.paint(FUR2, L.scallop, 0.8); const br = []; for (let i = 0; i <= 12; i++) { const a = lerp(0.18, 0.86, i / 12) * Math.PI; br.push([e.x + Math.cos(a) * (e.r + 0.24), e.y + Math.sin(a) * (e.r + 0.2) + s * Math.cos(a) * 0.14, ez + 0.18]); } b.tube(br, (t) => 0.06 + 0.13 * Math.sin(t * Math.PI), 12, { n: 40 });
    // neon whiskers
    for (const [k, y] of [[0, 4.72], [1, 4.42], [2, 4.12]]) { const p = [], y1 = y + [0.42, 0.1, -0.24][k]; for (let i = 0; i <= 8; i++) { const t = i / 8, x = s * lerp(4.35, 7.55, t), yy = lerp(y, y1, t * t) + Math.sin(t * Math.PI) * 0.08; p.push([x, yy, Math.max(faceZ(clamp(x, -7.2, 7.2), yy), FZ + 0.1) + 0.12 + t * 0.12]); } b.paint(0xffa06a, 0, 0.4, 0, EMI.neon, 1).tube(p, 0.028, 8, { n: 26 }); lamp(s * 5.4, y, 5.95, 0.32, 'neon'); lamp(s * 6.6, y, 5.95, 0.26, 'neon'); }
  }
  for (const e of EYES) lamp(e.x, e.y, 6.6, 0.9, 'neon');
  b.paint(C.persimmon, 0, 0.35).blob(0, 4.74, faceZ(0, 4.74) + 0.04, 0.33, 0.2, 0.2, 0.75, 26, 14);
}

function sign(b) { // board and the six letters of the shop name
  const y = 3.86, z = 5.98; wood(b, 0x2a1838, 0.5); const s = new THREE.Shape(), w = 3.72, h = 0.58, r = 0.3; s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
  b.at(0, y, z - 0.12, () => b.extrude(s, 0.12, 0.02, 8)); const ring = [[-w + r, -h], [w - r, -h], [w, -h + r], [w, h - r], [w - r, h], [-w + r, h], [-w, h - r], [-w, -h + r]].flatMap((p, i, a) => { const q = a[(i + 1) % 8], n = i % 2 ? 1 : 14; return Array.from({ length: n }, (_, k) => [lerp(p[0], q[0], k / n), y + lerp(p[1], q[1], k / n), z + 0.03]); }); brass(b, 0.3).tube(ring, 0.032, 8, { closed: true, n: 120 });
  b.at(0, y, z + 0.03, () => letters(b, SIGN, 0.93, 0.21, 0.1, (q) => q.paint(0xfff3df, 0, 0.35, 0, EMI.neon, 0.62), (q) => q.paint(C.persimmon, 0, 0.4)));
  iron(b); for (const x of [-3.2, 3.2]) b.box(x, y - 0.1, z - 0.4, 0.06, 0.2, 0.6, 0.01);
  // gooseneck lamps over the board
  for (const x of [-3.9, -1.3, 1.3, 3.9]) { brass(b, 0.35).tube([[x, y + 0.72, 5.7], [x, y + 0.98, 6.05], [x, y + 0.96, 6.38], [x, y + 0.8, 6.46]], 0.018, 7); b.at(x, y + 0.66, 6.47, () => { b.paint(C.persimmon, 0, 0.4).lathe(0, 0, 0, [[0.13, 0], [0.11, 0.07], [0.05, 0.14], [0.02, 0.16]], 18); b.paint(0xffe6b8, 0, 0.4, 0, EMI.lamp, 1).blob(0, 0.02, 0, 0.05, 0.05, 0.05, 1, 12, 8); }, { rx: 0.35 }); lamp(x, y + 0.55, 6.55, 0.7, 'street'); }
}
function awning(b) { // upper lip with fangs
  for (const [x0, x1] of [[-7.1, 7.1]]) {
    const n = 30, w = (x1 - x0) / n, y0 = 3.22, y1 = 2.86, z0 = FZ + 0.02, z1 = 6.42;
    for (let i = 0; i < n; i++) { const a = x0 + i * w; b.paint(i % 2 ? 0xfff0dc : C.persimmon, L.fabric, 0.92); b.sheet([a, y1, z1], [w, 0, 0], [0, y0 - y1, z0 - z1], 0.4); const q = b.P.length / 3; // underside
      b.sheet([a + w, y1 - 0.012, z1], [-w, 0, 0], [0, y0 - y1, z0 - z1], 0.4); const v = new THREE.Shape(); v.moveTo(0, 0.001); v.lineTo(0, -0.12); v.bezierCurveTo(0.02, -0.24, w - 0.02, -0.24, w, -0.12); v.lineTo(w, 0.001); b.at(a, y1 + 0.005, z1 - 0.004, () => b.extrude(v, 0.012, 0.002, 6)); }
    iron(b).tube([[x0, y1, z1], [x1, y1, z1]], 0.02, 8, { straight: true }); for (const x of [x0 + 0.1, -1.25, 1.25, x1 - 0.1]) b.tube([[x, y1, z1], [x, 2.6, z0]], 0.014, 6, { straight: true });
  }
  b.paint(0xfffaf0, 0, 0.28); for (const s of [-1, 1]) { b.at(s * 1.02, 2.74, 6.44, () => b.lathe(0, 0, 0, [[0, -0.62], [0.03, -0.58], [0.1, -0.32], [0.15, -0.05], [0.16, 0.06], [0, 0.08]], 20), { s: [1, 1, 0.7] }); }
}
function door(b, art) {
  // leaf folded open against the wall, brass paw handle
  b.at(0.86, 0, FZ + 0.06, () => { wood(b, C.persimmon, 0.42); const w = 0.84, h = 2.42; for (const x of [0.06, w - 0.06]) b.box(x, 0.02, 0, 0.12, h, 0.05, 0.01); b.box(w / 2, 0.02, 0, w - 0.2, 0.62, 0.042, 0.01); b.box(w / 2, h - 0.12, 0, w - 0.2, 0.14, 0.05, 0.01); b.paint(C.yolk, 0, 0.4).at(w / 2, 0.36, 0.024, () => b.extrude(catShape(0.17), 0.012, 0.004, 6)); brass(b).tube([[w - 0.13, 0.92, 0.03], [w - 0.13, 0.95, 0.09], [w - 0.13, 1.35, 0.09], [w - 0.13, 1.38, 0.03]], 0.016, 8); art.at(0.86, 0, FZ + 0.06, () => { art.paint(0xffffff, 0, 0.6).at(w / 2, 1.72, 0.035, () => decal(art, 'open', 0.46, 0.288)); art.at(w - 0.27, 1.16, 0.03, () => decal(art, 'push', 0.19, 0.12)); }, { ry: -0.42 }); b.paint(C.rope, L.rope, 0.9).tube([[w / 2 - 0.2, 1.86, 0.03], [w / 2, 2.1, 0.035], [w / 2 + 0.2, 1.86, 0.03]], 0.005, 5); b.paint(0xd9efe8, 0, 0.08).box(w / 2, 0.66, 0, w - 0.22, 1.66, 0.012, 0.002); }, { ry: -0.42 });
  wood(b, C.dark, 0.5).box(0, -0.012, 5.55, 1.9, 0.035, 0.75, 0.01);
  // cat-ear transom above the door
  b.paint(0xfff0dc, 0, 0.3, 0, EMI.lamp, 0.5).box(0, 2.62, FZ + 0.02, 1.6, 0.14, 0.04, 0.01);
}
function topiary(b, g, s) { // clipped box cats guarding the door
  b.at(s * 1.62, 0, 6.45, () => { b.paint(0x54407a, L.plaster, 0.7).lathe(0, 0, 0, [[0, 0], [0.24, 0], [0.28, 0.03], [0.33, 0.42], [0.35, 0.44], [0.35, 0.48], [0.3, 0.48], [0.29, 0.43], [0, 0.42]], 30);
    const r = rng(5 + s), leaf = [0x3f7a4c, 0x4f8f55, 0x5da05e, 0x376b45], puff = (x, y, z, rx, ry, rz, n) => { b.paint(0x2f5f3d, L.carpet, 0.95).blob(x, y, z, rx, ry, rz, 1, 18, 12); for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * 6.283, c = Math.sqrt(1 - u * u), nx = Math.cos(a) * c, ny = u, nz = Math.sin(a) * c; g.paint(leaf[Math.floor(r() * 4)], 0, 0.7); g.at(s * 1.62 + x + nx * rx, y + ny * ry, 6.45 + z + nz * rz, () => { const l = 0.034 + r() * 0.022, k = g.P.length / 3; for (const [px, py, pz] of [[0, -0.2, 0], [0.34, 0.4, 0.12], [0, 1, 0.3], [-0.34, 0.4, 0.12]]) g.vert(px * l, py * l, pz * l, 0, -0.2, 1, 0.3, 0.02 + py * 0.02); g.quad(k, k + 1, k + 2, k + 3); }, { ry: Math.atan2(nx, nz) + (r() - 0.5), rx: -Math.asin(ny) - 0.5 + r() }); } };
    puff(0, 0.72, 0, 0.24, 0.32, 0.23, 620); puff(0, 1.17, 0.03, 0.2, 0.17, 0.18, 420); for (const k of [-1, 1]) { puff(k * 0.12, 1.36, 0.02, 0.06, 0.12, 0.04, 90); puff(k * 0.12, 0.5, 0.17, 0.07, 0.09, 0.09, 90); } puff(-s * 0.22, 0.6, -0.12, 0.07, 0.2, 0.07, 100);
    for (const k of [-1, 1]) b.paint(C.yolk, 0, 0.3, 0, EMI.lamp, 0.4).blob(k * 0.075, 1.2, 0.2, 0.026, 0.03, 0.014, 1, 12, 8); b.paint(C.persimmon, 0, 0.4).blob(0, 1.14, 0.215, 0.018, 0.013, 0.012, 1, 10, 8); }, { ry: -s * 0.2 });
}
function planter(b, g, x, w, seed) {
  wood(b, C.walnut, 0.6).box(x, 0, 5.72, w, 0.4, 0.42, 0.015); b.paint(0x4a3326, L.carpet, 1).box(x, 0.38, 5.72, w - 0.06, 0.03, 0.36, 0.004); brass(b).box(x, 0.3, 5.935, w, 0.025, 0.01, 0.003);
  const r = rng(seed), cs = [0xff8f6b, 0xffc94d, 0xf7b3c2, 0xb79be0, 0xfff0dc]; for (let i = 0; i < w * 20; i++) { const px = x + (r() - 0.5) * (w - 0.14), pz = 5.72 + (r() - 0.5) * 0.3, h = 0.1 + r() * 0.2; g.paint([0x4f8f55, 0x6aa860, 0x3f7a4c][i % 3], 0, 0.8); for (let k = 0; k < 4; k++) g.at(px, 0.4, pz, () => { const l = h * (0.7 + r() * 0.5), q = g.P.length / 3; g.vert(-0.012, 0, 0, 0, 0.3, 1, 0, 0); g.vert(0.012, 0, 0, 0, 0.3, 1, 0, 0); g.vert(0.018, l * 0.6, 0.02, 0, 0.3, 1, 0, 0.08); g.vert(-0.018, l * 0.6, 0.02, 0, 0.3, 1, 0, 0.08); g.vert(0, l, 0.06, 0, 0.5, 1, 0, 0.14); g.quad(q, q + 1, q + 2, q + 3); g.tri(q + 3, q + 2, q + 4); }, { ry: r() * 6.28, rx: 0.25 + r() * 0.4 });
    if (i % 2) { g.paint(cs[Math.floor(r() * 5)], 0, 0.75); const y = 0.4 + h * 1.15; g.at(px, y, pz, () => { for (let p = 0; p < 5; p++) { const a = p / 5 * 6.283, q = g.P.length / 3, c = Math.cos(a), s = Math.sin(a); g.vert(0, 0, 0, 0, 1, 0, 0, 0.1); g.vert(c * 0.03 - s * 0.016, 0.01, s * 0.03 + c * 0.016, 0, 1, 0, 0, 0.1); g.vert(c * 0.045, 0.004, s * 0.045, 0, 1, 0, 0, 0.1); g.vert(c * 0.03 + s * 0.016, 0.01, s * 0.03 - c * 0.016, 0, 1, 0, 0, 0.1); g.quad(q, q + 1, q + 2, q + 3); } }, { rx: 0.4 + r() * 0.6, ry: (r() - 0.5) * 1.4 }); b.paint(0xffd76a, 0, 0.7).blob(px, y + 0.006, pz, 0.01, 0.008, 0.01, 1, 6, 4); } }
}
function lampPost(b, x, z) {
  iron(b).lathe(x, 0, z, [[0, 0], [0.15, 0], [0.15, 0.05], [0.1, 0.09], [0.075, 0.3], [0.05, 0.36], [0.04, 0.5], [0.034, 2.7], [0.06, 2.74], [0.06, 2.78], [0.03, 2.82], [0, 2.83]], 20);
  b.at(x, 2.86, z, () => { b.paint(0xffe6bd, 0, 0.4, 0, EMI.lamp, 1).blob(0, 0.17, 0, 0.17, 0.16, 0.16, 0.9, 22, 14); iron(b); for (const s of [-1, 1]) b.at(s * 0.1, 0.27, 0, () => b.lathe(0, 0, 0, [[0.08, 0], [0.05, 0.08], [0.012, 0.16], [0, 0.165]], 14), { rz: -s * 0.3, s: [1, 1, 0.5] }); b.torus(0, 0.02, 0, 0.09, 0.014, { n: 20 }); }); lamp(x, 3.0, z, 3.4, 'street');
}
function menuBoard(b, art) { // LINE@ stand
  b.at(2.75, 0, 7.35, () => { wood(b, C.walnut); for (const s of [-1, 1]) { b.at(0, 1.06, 0, () => b.at(0, -1.06, 0, () => { b.box(-0.3, 0, 0, 0.04, 1.08, 0.03, 0.006); b.box(0.3, 0, 0, 0.04, 1.08, 0.03, 0.006); b.box(0, 0.16, 0, 0.6, 0.03, 0.028, 0.005); b.box(0, 1.03, 0, 0.64, 0.05, 0.034, 0.006); b.paint(0x33203e, 0, 0.8).box(0, 0.19, 0, 0.57, 0.84, 0.014, 0.003); }), { rx: s * -0.17 }); wood(b, C.walnut); } for (const s of [-1, 1]) b.at(s * 0.19, 1.05, 0.0, () => b.extrude((() => { const e = new THREE.Shape(); e.moveTo(-0.08, 0); e.quadraticCurveTo(-0.02, 0.07, 0, 0.14); e.quadraticCurveTo(0.02, 0.07, 0.08, 0); return e; })(), 0.03, 0.004, 5)); }, { ry: -0.35 });
  art.at(2.75, 0, 7.35, () => art.at(0, 1.06, 0, () => art.paint(0xffffff, 0, 0.7).at(0, -0.45, 0.0115, () => decal(art, 'line', 0.56, 0.8)), { rx: -0.17 }), { ry: -0.35 });
}
// Generic small-town building, front toward +z at the local origin.
function house(b, w, h, o) {
  const r = rng(o.seed), fl = Math.round(h / 2.9), fh = h / fl; b.paint(o.c, o.brick ? L.brick : L.plaster, 0.92).sheet([-w / 2, 0, 0], [w, 0, 0], [0, h, 0], o.step || 1.1); b.sheet([w / 2, 0, 0], [0, 0, -5], [0, h, 0], 1.6); b.sheet([-w / 2, 0, -5], [0, 0, 5], [0, h, 0], 1.6); b.paint(o.t, L.plaster, 0.8).box(0, h - 0.05, -0.1, w + 0.24, 0.26, 0.5, 0.02);
  const n = Math.max(2, Math.round(w / 1.7)); for (let f = 0; f < fl; f++) { b.paint(o.t, L.plaster, 0.8); if (f) b.box(0, f * fh - 0.04, 0.04, w, 0.09, 0.1, 0.01);
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n), y = f * fh + (f ? 0.85 : 0.5), ww = f ? 0.82 : 1.05, hh = f ? 1.3 : 1.75, on = r() < (f ? 0.55 : 0.8); if (!f && i === o.door) { wood(b, o.a, 0.5).box(x, 0, 0.03, 1.0, 2.2, 0.08, 0.012); b.paint(0xffe2a8, 0, 0.3, 0, EMI.city, on ? 0.8 : 0).box(x, 1.2, 0.075, 0.6, 0.8, 0.01, 0.002); continue; }
      wood(b, o.f || C.milk, 0.6).box(x, y - 0.06, 0.03, ww + 0.16, hh + 0.14, 0.07, 0.01); b.paint(on ? [0xffd890, 0xffc27a, 0xfde6c0][Math.floor(r() * 3)] : 0x5a6b86, 0, 0.14, 0, on ? EMI.city : 0, 0.5 + r() * 0.5).box(x, y, 0.062, ww, hh, 0.012, 0.002); wood(b, o.f || C.milk, 0.6).box(x, y, 0.07, 0.04, hh, 0.02, 0.003); b.box(x, y + hh * 0.62, 0.07, ww, 0.035, 0.02, 0.003);
      if (f && r() < 0.45) { wood(b, C.walnut).box(x, y - 0.24, 0.2, ww + 0.1, 0.16, 0.24, 0.01); for (let k = 0; k < 7; k++) b.paint([0x5c9a62, 0x7ab46e, 0xe9785a][k % 3], L.carpet, 0.9).blob(x + (k - 3) * 0.13, y - 0.02, 0.2, 0.09, 0.09, 0.09, 1, 8, 6); }
      if (f && r() < 0.5) { b.paint(o.a, 0, 0.6); for (const s of [-1, 1]) b.box(x + s * (ww / 2 + 0.24), y - 0.04, 0.03, 0.3, hh + 0.08, 0.04, 0.006); } } }
  const y1 = fh - 0.45; for (let i = 0, m = Math.round(w / 0.42); i < m; i++) { b.paint(i % 2 ? C.milk : o.a, L.fabric, 0.9).sheet([-w / 2 + i * w / m, y1, 0.85], [w / m, 0, 0], [0, 0.35, -0.82], 1); b.sheet([-w / 2 + i * w / m, y1 - 0.16, 0.85], [w / m, 0, 0], [0, 0.16, 0], 1); }
}
function scooter(b) { // every Taiwanese street has one
  const body = () => b.paint(C.matcha, 0, 0.28), rub = () => b.paint(0x26222a, 0, 0.85); for (const z of [-0.55, 0.58]) { rub().torus(0, 0.21, z, 0.16, 0.05, { axis: 'x', n: 26, seg: 10 }); b.paint(0xc9ccd2, 0, 0.3, 1).at(0, 0.21, z, () => b.cyl(0, -0.04, 0, 0.1, 0.1, 0.08, 18), { rz: Math.PI / 2 }); }
  body().blob(0, 0.52, -0.42, 0.17, 0.2, 0.38, 0.75, 24, 14); b.box(0, 0.25, 0.1, 0.3, 0.06, 0.44, 0.02); b.at(0, 0.3, 0.42, () => b.blob(0, 0.32, 0, 0.19, 0.36, 0.055, 0.7, 24, 14), { rx: -0.22 }); b.blob(0, 0.36, 0.6, 0.075, 0.075, 0.2, 0.9, 16, 10); b.blob(0, 0.98, 0.32, 0.14, 0.1, 0.12, 0.85, 20, 12); rub().blob(0, 0.75, -0.36, 0.14, 0.055, 0.33, 0.6, 22, 10); b.paint(0xc9ccd2, 0, 0.3, 1).tube([[-0.31, 1.03, 0.24], [0, 1.0, 0.31], [0.31, 1.03, 0.24]], 0.014, 7); rub(); for (const s of [-1, 1]) b.tube([[s * 0.24, 1.022, 0.262], [s * 0.35, 1.04, 0.226]], 0.021, 8, { straight: true });
  b.paint(0xfff2cf, 0, 0.2, 0, EMI.city, 0.6).blob(0, 0.97, 0.43, 0.06, 0.05, 0.03, 0.9, 16, 10); b.paint(C.persimmon, 0, 0.3).blob(0, 0.6, -0.8, 0.07, 0.035, 0.02, 0.7, 14, 8); for (const s of [-1, 1]) { b.paint(0xc9ccd2, 0, 0.3, 1).tube([[s * 0.2, 1.05, 0.27], [s * 0.27, 1.2, 0.27]], 0.006, 5, { straight: true }); rub().blob(s * 0.28, 1.24, 0.265, 0.055, 0.04, 0.012, 0.9, 14, 8); body(); b.at(s * 0.09, 1.05, 0.3, () => b.lathe(0, 0, 0, [[0.05, 0], [0.03, 0.05], [0, 0.1]], 12), { rz: -s * 0.3, s: [1, 1, 0.5] }); }
}

export function buildExterior() {
  const facade = new Batch('facade'), street = new Batch('street'), outside = new Batch('outside'), art = new Batch('sign'), green = new Batch('green'), b = facade, o = outside;
  face(b); sign(b); awning(b); door(b, art); topiary(b, green, -1); topiary(b, green, 1); planter(b, green, -4.1, 5.0, 3); planter(b, green, 4.3, 4.6, 9); menuBoard(b, art);
  for (const x of [-4.8, -2.8, 2.8, 4.8]) lamp(x, 2.55, 5.9, 0.5, 'street');
  // terrace furniture
  for (const [x, z, k] of [[-5.1, 7.85, 0], [5.3, 7.7, 1]]) { b.at(x, 0, z, () => { roundTable(b, 0.4, 0.72, C.oak); b.at(0.1, 0.75, 0.06, () => cup(b, [C.persimmon, C.matcha][k])); b.at(-0.14, 0.75, -0.05, () => cake(b, k + 1)); }); }
  for (const [x, z, ry, c] of [[-5.8, 7.6, 1.25, C.yolk], [-4.4, 8.15, -1.95, C.sage], [4.6, 7.95, 1.9, C.persimmon], [6.0, 7.5, -1.3, C.plum]]) b.at(x, 0, z, () => chair(b, c), { ry });
  lampPost(b, -6.6, 11.4); lampPost(b, 6.6, 11.4);
  // string lights from the ears to the lamp posts
  for (const s of [-1, 1]) for (const [x0, y0, z0, x1, y1, z1, sag] of [[s * 6.9, 4.6, 5.6, s * 6.6, 2.95, 11.4, 0.7], [s * 0.4, 3.2, 6.45, s * 6.6, 2.95, 11.4, 0.55]]) { const pts = [], n = 26; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([lerp(x0, x1, t), lerp(y0, y1, t) - Math.sin(t * Math.PI) * sag, lerp(z0, z1, t)]); } b.paint(0x2a2030, 0, 0.8).tube(pts, 0.006, 4, { n: 30, cap: false }); for (let i = 1; i < n; i += 2) b.paint([0xffd9a0, 0xffb27a, 0xfff0cc][i % 3], 0, 0.4, 0, EMI.fairy, 0.9).blob(pts[i][0], pts[i][1] - 0.035, pts[i][2], 0.03, 0.038, 0.03, 1, 9, 7); }
  // ground: paved terrace, kerb, road, far pavement
  street.paint(0xa8968a, L.paving, 0.75).sheet([-15, 0, 13.2], [30, 0, 0], [0, 0, -8.2], 0.42); street.paint(0x9c93a0, L.terrazzo, 0.7).box(0, -0.13, 13.32, 30, 0.135, 0.26, 0.02); street.paint(0x57505f, L.plaster, 0.8).sheet([-26, -0.13, 21.5], [52, 0, 0], [0, 0, -8.1], 0.7); street.paint(0xe9dfd0, L.plaster, 0.8); for (let i = 0; i < 9; i++) street.box(-2.4 + i * 0.6, -0.135, 17.4, 0.34, 0.012, 3.4, 0.004); street.paint(0xb9aa9c, L.paving, 0.8).sheet([-26, 0, 25.2], [52, 0, 0], [0, 0, -3.7], 0.9); street.paint(0x9c93a0, L.terrazzo, 0.7).box(0, -0.13, 21.5, 52, 0.135, 0.26, 0.02);
  // neighbours and the shops across the road
  o.at(-11.25, 0, 5.4, () => house(o, 7.6, 6.4, { c: 0xf2dcc0, t: 0xfff4e2, a: 0x4f9a86, seed: 3, door: 1 })); o.at(11.25, 0, 5.4, () => house(o, 7.6, 7.4, { c: 0xc97a5c, t: 0xf6e3cc, a: 0x3f5a8a, seed: 8, brick: true, door: 2 }));
  let x = -24; const cols = [[0xe7b98a, 0x6b4478], [0xf3e2cb, 0xd9633a], [0x8fb7ac, 0xe0a83c], [0xd98e74, 0x4f9a86], [0xf6d9a8, 0x7a4c8c], [0xb9c7d6, 0xd9633a], [0xefc4b0, 0x3f7a5c]]; for (let i = 0; i < 7; i++) { const w = 5.8 + (i * 37 % 5) * 0.5, h = 5.8 + (i * 53 % 4) * 1.4; o.at(x + w / 2, 0, 25, () => house(o, w, h, { c: cols[i][0], t: 0xfff0dc, a: cols[i][1], seed: 20 + i, door: i % 3, brick: i % 3 === 2, step: 1.8 }), { ry: Math.PI }); x += w + 0.05; }
  for (const [px, pz] of [[-9.4, 12.4], [9.6, 12.4], [-13, 23.2], [-4.5, 23.2], [4.5, 23.2], [13, 23.2]]) { o.paint(0x7a5640, L.bark, 0.95).tube([[px, -0.1, pz], [px + 0.05, 1.2, pz], [px - 0.02, 2.5, pz]], (t) => lerp(0.11, 0.06, t), 9); const r = rng(px * 7 + pz); for (let i = 0; i < 9; i++) { const a = r() * 6.28, q = r() * 0.75; o.paint([0x4f8f55, 0x64a562, 0x427c4d][i % 3], L.carpet, 0.95).blob(px + Math.sin(a) * q, 2.7 + r() * 1.1, pz + Math.cos(a) * q, 0.55 + r() * 0.3, 0.5 + r() * 0.25, 0.55 + r() * 0.3, 1, 14, 9); } }
  o.at(-7.6, 0, 9.4, () => scooter(o), { ry: 0.5 }); OUT_SOLIDS.push({ x: -7.6, z: 9.4, r: 0.6, h: 1 });
  o.paint(0x6f6a78, L.plaster, 0.9).cyl(8.4, -0.1, 13.0, 0.15, 0.11, 8.5, 14); for (const y of [7.2, 7.7]) o.paint(0x4c4650, 0, 0.7).box(8.4, y, 13.0, 1.6, 0.08, 0.08, 0.01); for (const k of [-0.7, 0, 0.7]) o.paint(0x26222a, 0, 0.8).tube([[-26, 7.6, 13 + k * 0.4], [-9, 6.9, 13 + k * 0.4], [8.4 + k, 7.78, 13], [26, 7.3, 13 + k * 0.4]], 0.012, 4, { n: 40, cap: false });
  return { facade, street, outside, sign: art, green };
}

// Living eyes: slit pupils that follow the visitor and blink now and then.
export function makeShopEyes() {
  const u = { uLook: { value: new THREE.Vector2() }, uLid: { value: 0 }, uSlit: { value: 0.3 }, uGlow: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vP = uv * 2.0 - 1.0; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `#include <common>
      varying vec2 vP; varying vec3 vW; uniform vec2 uLook; uniform float uLid, uSlit, uGlow;
      void main(){ vec2 p = vP; float r = length(p); vec2 q = p - uLook * 0.34; float a = atan(q.y, q.x), d = length(q);
        float fib = 0.5 + 0.5 * sin(a * 46.0 + sin(d * 9.0) * 1.5), f2 = 0.5 + 0.5 * sin(a * 17.0 + 2.0);
        vec3 c = mix(vec3(1.0, 0.72, 0.13), vec3(0.95, 0.30, 0.05), smoothstep(0.35, 1.1, d)); c = mix(c, vec3(1.0, 0.92, 0.45), smoothstep(0.62, 0.1, d) * 0.75); c *= 0.82 + 0.26 * fib * f2;
        float w = uSlit * (1.0 - 0.75 * pow(min(abs(q.y) / 0.78, 1.0), 1.6)); float s = smoothstep(w + 0.035, w - 0.02, abs(q.x)) * smoothstep(0.84, 0.74, abs(q.y)); c = mix(c, vec3(0.02, 0.008, 0.03), s);
        c += vec3(1.0, 0.97, 0.9) * (smoothstep(0.15, 0.11, length(p - vec2(-0.33, 0.4))) * 0.9 + smoothstep(0.07, 0.04, length(p - vec2(0.3, -0.35))) * 0.45);
        c *= smoothstep(1.02, 0.72, r) * 0.55 + 0.45; float lid = mix(1.12, -0.12, uLid), top = lid - 0.16 * p.x * p.x, bot = -lid + 0.16 * p.x * p.x; float shut = max(smoothstep(top - 0.01, top + 0.01, p.y), smoothstep(bot + 0.01, bot - 0.01, p.y)); vec3 fur = vec3(0.07, 0.042, 0.12);
        gl_FragColor = vec4(mix(c * uGlow, fur * (0.5 + 0.5 * uGlow), shut), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, 0.62); geo.rotateX(Math.PI / 2); const s = Math.sin(0.62), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / s / 2 + 0.5, p.getY(i) / s / 2 + 0.5);
  for (const e of EYES) { const h = new THREE.Mesh(geo, m), k = e.r / s; h.scale.set(k, k, k * 0.55); h.position.set(e.x, e.y, faceZ(e.x, e.y) + 0.03 - Math.cos(0.62) * k * 0.55); g.add(h); } g.userData = u; return g;
}
