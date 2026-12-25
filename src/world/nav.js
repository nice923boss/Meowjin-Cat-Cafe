// Where cats can go: a walkable floor grid with A*, and a graph of perches joined by jumps.
import { SOLIDS, TREE, SHELVES, NOOKS, CUSHIONS, TABLES, LOW } from './layout.js';
import { OUT_SOLIDS } from './exterior.js';
import { clamp, smooth } from '../core/math.js';

const C = 0.125, X0 = -7.25, Z0 = -5.5, NX = 116, NZ = 124, PAD = 0.15; // the grid reaches onto the terrace, z up to 10
const WALLS = [{ x0: -9, x1: -0.86, z0: 4.98, z1: 5.4, h: 9 }, { x0: 0.86, x1: 9, z0: 4.98, z1: 5.4, h: 9 }, { x0: 0.8, x1: 1.75, z0: 5.2, z1: 5.7, h: 2.4 }];
const slim = (s) => (TABLES.some((t) => t.x === s.x && t.z === s.z) ? { ...s, r: 0.1 } : s); // cats slip under café tables
export const BLOCK = [...SOLIDS, ...OUT_SOLIDS, ...WALLS];
const CAT = BLOCK.map(slim);
const hit = (s, x, z, p) => ('r' in s ? Math.hypot(x - s.x, z - s.z) < s.r + p : x > s.x0 - p && x < s.x1 + p && z > s.z0 - p && z < s.z1 + p);

const grid = new Uint8Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const x = X0 + (i + 0.5) * C, z = Z0 + (j + 0.5) * C;
  grid[j * NX + i] = Math.abs(x) > 6.85 || z < -5.3 || z > 9.4 || CAT.some((s) => hit(s, x, z, PAD)) ? 1 : 0;
}
const cell = (x, z) => [clamp(Math.floor((x - X0) / C), 0, NX - 1), clamp(Math.floor((z - Z0) / C), 0, NZ - 1)];
export const free = (x, z) => { const [i, j] = cell(x, z); return !grid[j * NX + i]; };
export function nearestFree(x, z) {
  if (free(x, z)) return [x, z];
  const [ci, cj] = cell(x, z); let best = null, bd = 1e9;
  for (let r = 1; r < 14 && (!best || r < 4); r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
    if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= NX || j >= NZ || grid[j * NX + i]) continue;
    const px = X0 + (i + 0.5) * C, pz = Z0 + (j + 0.5) * C, d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; best = [px, pz]; }
  }
  return best || [0, 2];
}
export function clearLine(ax, az, bx, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (C * 0.5)); for (let i = 1; i < n; i++) if (!free(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false; return true;
}

// A* over the grid with a binary heap, then string pulling
const g = new Float32Array(NX * NZ), from = new Int32Array(NX * NZ), stamp = new Uint32Array(NX * NZ), shut = new Uint32Array(NX * NZ); let run = 0;
export function findPath(ax, az, bx, bz) {
  [ax, az] = nearestFree(ax, az); [bx, bz] = nearestFree(bx, bz);
  if (clearLine(ax, az, bx, bz)) return [[ax, az], [bx, bz]];
  const [si, sj] = cell(ax, az), [ti, tj] = cell(bx, bz), S = sj * NX + si, T = tj * NX + ti; run++;
  const H = [], F = [], h = (k) => { const dx = Math.abs(k % NX - ti), dz = Math.abs(Math.floor(k / NX) - tj); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
  const push = (k, f) => { let i = H.length; H.push(k); F.push(f); while (i) { const p = (i - 1) >> 1; if (F[p] <= F[i]) break; [H[p], H[i]] = [H[i], H[p]]; [F[p], F[i]] = [F[i], F[p]]; i = p; } };
  const pop = () => { const k = H[0], a = H.pop(), b = F.pop(); if (H.length) { H[0] = a; F[0] = b; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < H.length && F[l] < F[m]) m = l; if (r < H.length && F[r] < F[m]) m = r; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; [F[m], F[i]] = [F[i], F[m]]; i = m; } } return k; };
  g[S] = 0; stamp[S] = run; from[S] = -1; push(S, h(S)); let found = false;
  while (H.length) {
    const k = pop(); if (k === T) { found = true; break; } if (shut[k] === run) continue; shut[k] = run; const i = k % NX, j = (k - i) / NX;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const n = b * NX + a; if (grid[n] || (di && dj && (grid[j * NX + a] || grid[b * NX + i]))) continue;
      const c = g[k] + (di && dj ? 1.414 : 1); if (stamp[n] !== run || c < g[n]) { stamp[n] = run; g[n] = c; from[n] = k; push(n, c + h(n)); }
    }
  }
  if (!found) return null;
  const raw = []; for (let k = T; k >= 0; k = from[k]) raw.push([X0 + (k % NX + 0.5) * C, Z0 + (Math.floor(k / NX) + 0.5) * C]); raw.reverse(); raw[0] = [ax, az]; raw[raw.length - 1] = [bx, bz];
  const out = [raw[0]]; let a = 0; while (a < raw.length - 1) { let b = raw.length - 1; while (b > a + 1 && !clearLine(...raw[a], ...raw[b])) b--; out.push(raw[b]); a = b; } return out;
}

// soft ground: floor cushions are low mounds
export const groundY = (x, z) => { let y = 0; if (z > 4 && z < 6 && Math.abs(x) < 0.9) y = 0.023 * smooth(4.95, 5.1, z) * smooth(5.95, 5.8, z); for (const [cx, cz] of CUSHIONS) { const d = Math.hypot(x - cx, z - cz); if (d < 0.34) y = Math.max(y, 0.135 * smooth(0.34, 0.2, d)); } return y; };

// ---- perches: p position, yaw facing (0 is +z), use which poses fit, up/down floor spot to jump from
const P = [], add = (id, x, y, z, yaw, kind, o = {}) => { const n = { id, x, y, z, yaw, kind, links: [], cat: null, ...o }; P.push(n); return n; };
const link = (a, b, type = 'jump') => { a.links.push({ to: b, type }); b.links.push({ to: a, type }); };
const plates = TREE.plates.map((p, i) => add('plate' + i, TREE.x + Math.sin(p.a) * p.R, p.y + (p.house ? 0.065 : 0.028), TREE.z + Math.cos(p.a) * p.R, p.a, p.house ? 'house' : 'plate', { top: i === 5 }));
// the cat-head den is entered from the front; climbers use its roof as a step
const den = plates[2], dir = [Math.sin(den.yaw), Math.cos(den.yaw)], roof = add('roof', den.x, 1.3 + 0.535, den.z, den.yaw, 'roof'); den.floor = [TREE.x + dir[0] * 1.72, TREE.z + dir[1] * 1.72];
link(plates[0], plates[1]); link(plates[1], roof); link(roof, plates[3]); link(plates[3], plates[4]); link(plates[4], plates[5]);
plates[0].floor = [1.5, 0.45];
const shelf = SHELVES.map(([z, y], i) => add('shelf' + i, -6.8, y + 0.014, z, Math.PI / 2, 'shelf'));
shelf[0].floor = [-6.1, 3.55]; for (let i = 1; i < shelf.length; i++) link(shelf[i - 1], shelf[i], i === 5 ? 'walk' : 'jump');
const bar = [[-4.8, 0.1], [-3.2, 0], [-2.4, -0.1]].map(([x, yaw], i) => add('bar' + i, x, 1.05, -3.74, yaw, 'top', { floor: [x, -3.05] })); link(shelf[7], bar[0]); link(bar[0], bar[1], 'walk'); link(bar[1], bar[2], 'walk');
NOOKS.forEach(([y, z], i) => add('nook' + i, 6.67, y - 0.212, z, -Math.PI / 2, 'nook', { floor: [5.95, z], den: i }));
const cab = [0.8, 1.7, 2.62].map((z, i) => add('cab' + i, 6.66, 1.79, i === 0 ? -0.02 : z === 1.7 ? 1.62 : z, -Math.PI / 2, 'top'));
link(cab[0], P.find((p) => p.id === 'nook4')); link(cab[1], P.find((p) => p.id === 'nook6')); link(cab[1], cab[2], 'walk');
for (const [i, x] of [-5.5, -3.55, -1.85].entries()) add('benchL' + i, x, 0.485, 4.66, [0, Math.PI, 0][i], 'bench', { floor: [x, 4.05], sill: 1 });
for (const [i, x] of [1.9, 3.0, 4.75].entries()) add('benchR' + i, x, 0.484, 4.66, [Math.PI, 0, 0][i], 'bench', { floor: [i === 1 ? 2.1 : x, 4.05], sill: 1 });
const sofa = [-3.72, -2.72].map((z, i) => add('sofa' + i, 6.28, 0.444, z, -Math.PI / 2, 'soft', { floor: [5.5, z] })); const back = add('sofaBack', 6.78, 0.874, -3.2, -Math.PI / 2, 'edge'); link(sofa[0], back); link(sofa[1], back);
const arm = add('arm', 2.62, 0.444, -3.42, Math.PI / 2, 'soft', { floor: [3.3, -3.42] }); void arm;
add('pouf', 4.4, 0.35, -1.9, 2.6, 'round', { floor: [4.4, -1.35] });
add('coffee', 4.62, 0.38, -3.0, 0.5, 'round', { floor: [4.95, -2.35] });
CUSHIONS.forEach(([x, z], i) => add('cush' + i, x, 0.143, z, Math.atan2(LOW.x - x, LOW.z - z), 'soft', { flat: 1, floor: [x + (x - LOW.x) * 0.45, z + (z - LOW.z) * 0.45] }));
add('hearth', 4.2, 0, -4.28, 0.15, 'warm', { flat: 1, floor: [4.2, -4.2] });
const con = add('console', 0.02, 0.825, -5.2, 0, 'top', { floor: [0.02, -4.6] }); void con;
for (const i of [0, 2]) { const c = [[2.62, 2.55, 1.27], [0, 0, 0], [4.2, 0.55, 1.27]][i]; add('chair' + i, c[0], 0.494, c[1], c[2], 'round', { floor: [c[0] - 0.55, c[1] - 0.1] }); }
const t = [0, 1].map((i) => add('table' + i, TABLES[i].x + 0.12, TABLES[i].h + 0.012, TABLES[i].z - 0.1, [0.4, -1.2][i], 'top')); link(t[0], P.find((p) => p.id === 'chair0')); link(t[1], P.find((p) => p.id === 'chair2'));
add('mat', 0, 0.004, 3.7, 0, 'warm', { flat: 1, floor: [0, 3.6] });
add('sunny', -1.7, 0, 2.6, 0.5, 'warm', { flat: 1, floor: [-1.7, 2.6] });
add('stoop', -1.05, 0.0, 6.9, 0.35, 'out', { flat: 1, floor: [-1.05, 6.9] });
for (const p of P) if (p.floor) p.floor = nearestFree(...p.floor);
export const PERCHES = P, perch = (id) => P.find((p) => p.id === id);
export const BOWLS = [[-1.15, -2.95], [-1.15, -2.62]];

// route between two spots ({perch} or {x,z}) as steps: walk {path}, jump {x,y,z}, walkway {x,y,z}
export function route(a, b, me = null) {
  const all = b.perch && !P.includes(b.perch) ? [...P, b.perch] : P, shut = (p) => p.cat && p.cat !== me && p !== b.perch;
  const steps = [], ground = (x0, z0, x1, z1) => { const p = findPath(x0, z0, x1, z1); if (!p) return false; steps.push({ type: 'walk', path: p }); return true; };
  if (!a.perch && !b.perch) return ground(a.x, a.z, b.x, b.z) ? steps : null;
  // Dijkstra over perches; the floor is one more node whose cost depends on where we step on and off it
  const dist = new Map(), prev = new Map(), done = new Set(), hop = (p, q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) + 0.6;
  const seed = (n, d, via) => { if (d < (dist.get(n) ?? 1e9)) { dist.set(n, d); prev.set(n, via); } };
  if (a.perch) seed(a.perch, 0, null); else for (const p of all) if (p.floor && !shut(p)) seed(p, Math.hypot(a.x - p.floor[0], a.z - p.floor[1]) + p.y * 1.3 + 0.5, 'floor');
  let bestExit = null, bestD = 1e9;
  for (;;) {
    let n = null, d = 1e9; for (const [k, v] of dist) if (!done.has(k) && v < d) { d = v; n = k; } if (!n || d >= bestD) break; done.add(n); if (b.perch === n) { bestD = d; bestExit = n; break; }
    if (n.floor && a.perch) { if (b.perch) { for (const p of all) if (p.floor && p !== n && !shut(p)) seed(p, d + p.y * 1.3 + 0.8 + Math.hypot(p.floor[0] - n.floor[0], p.floor[1] - n.floor[1]), { floorFrom: n }); } else { const e = d + 0.4 + Math.hypot(n.floor[0] - b.x, n.floor[1] - b.z); if (e < bestD) { bestD = e; bestExit = n; } } }
    for (const l of n.links || []) if (!shut(l.to)) seed(l.to, d + hop(n, l.to), n);
  }
  if (!bestExit) return null;
  const seq = []; let n = bestExit; while (n) { const v = prev.get(n); seq.unshift({ n, v }); n = v === 'floor' || !v ? null : v.floorFrom || v; }
  const up = (p) => steps.push(p.flat ? { type: 'settle', perch: p } : { type: 'jump', x: p.x, y: p.y, z: p.z, perch: p }), down = (p) => steps.push(p.flat ? { type: 'rise', x: p.floor[0], z: p.floor[1] } : { type: 'jump', x: p.floor[0], y: 0, z: p.floor[1] });
  for (const { n: q, v } of seq) {
    if (!v) continue;
    if (v === 'floor') { if (!ground(a.x, a.z, ...q.floor)) return null; up(q); } else if (v.floorFrom) { down(v.floorFrom); if (!ground(...v.floorFrom.floor, ...q.floor)) return null; up(q); } else steps.push({ type: v.links.find((l) => l.to === q).type === 'walk' ? 'walkway' : 'jump', x: q.x, y: q.y, z: q.z, perch: q });
  }
  if (!b.perch) { down(bestExit); if (!ground(...bestExit.floor, b.x, b.z)) return null; }
  return steps;
}
