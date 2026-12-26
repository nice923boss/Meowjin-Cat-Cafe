// The visitor: walking, collisions, sitting down, and handing the camera over to close-ups.
import * as THREE from 'three';
import { BLOCK, groundY, free, nearestFree } from '../world/nav.js';
import { SEATS } from '../world/layout.js';
import { clamp, lerp, damp, smooth, angDiff, D2R } from '../core/math.js';

const R = 0.27, EYE = 1.55, LIM = { x0: -8.2, x1: 8.2, z0: -5.2, z1: 13.4 }, C = 0.2, NX = 82, NZ = 94;
const inside = (s, x, z, p) => ('r' in s ? Math.hypot(x - s.x, z - s.z) < s.r + p : x > s.x0 - p && x < s.x1 + p && z > s.z0 - p && z < s.z1 + p);
const wall = (x, z, p = R) => (z < 5.2 && Math.abs(x) > 7 - p) || x < LIM.x0 || x > LIM.x1 || z < LIM.z0 || z > LIM.z1;
export const open = (x, z, p = R) => !wall(x, z, p) && !BLOCK.some((s) => inside(s, x, z, p));
const grid = new Uint8Array(NX * NZ), gx = (i) => LIM.x0 + (i + 0.5) * C, gz = (j) => LIM.z0 + (j + 0.5) * C, gi = (x) => clamp(Math.floor((x - LIM.x0) / C), 0, NX - 1), gj = (z) => clamp(Math.floor((z - LIM.z0) / C), 0, NZ - 1);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) grid[j * NX + i] = open(gx(i), gz(j), R + 0.03) ? 0 : 1;

export function nearestOpen(x, z) {
  let best = null, bd = 1e9; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { if (grid[j * NX + i]) continue; const d = (gx(i) - x) ** 2 + (gz(j) - z) ** 2; if (d < bd) { bd = d; best = [gx(i), gz(j)]; } } return best;
}
const sees = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.08); for (let i = 1; i <= n; i++) if (!open(lerp(ax, bx, i / n), lerp(az, bz, i / n), R + 0.01)) return false; return true; };
// A* on a coarse grid, then pulled taut
export function walkPath(ax, az, bx, bz) {
  if (sees(ax, az, bx, bz)) return [[bx, bz]]; const s0 = nearestOpen(ax, az), s = gj(s0[1]) * NX + gi(s0[0]), g0 = nearestOpen(bx, bz), g = gj(g0[1]) * NX + gi(g0[0]), G = new Float32Array(NX * NZ).fill(1e9), from = new Int32Array(NX * NZ).fill(-1), done = new Uint8Array(NX * NZ), Q = [[0, s]]; G[s] = 0;
  while (Q.length) {
    let b = 0; for (let k = 1; k < Q.length; k++) if (Q[k][0] < Q[b][0]) b = k; const c = Q[b][1]; Q[b] = Q[Q.length - 1]; Q.pop(); if (c === g) break; if (done[c]) continue; done[c] = 1; const ci = c % NX, cj = (c / NX) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const i = ci + di, j = cj + dj, n = j * NX + i; if ((!di && !dj) || i < 0 || j < 0 || i >= NX || j >= NZ || grid[n] || (di && dj && (grid[cj * NX + i] || grid[j * NX + ci]))) continue; const w = G[c] + Math.hypot(di, dj); if (w < G[n]) { G[n] = w; from[n] = c; Q.push([w + Math.hypot(i - g % NX, j - ((g / NX) | 0)), n]); } }
  }
  if (from[g] < 0 && g !== s) return null; const cells = []; for (let c = g; c !== s && c >= 0; c = from[c]) cells.unshift([gx(c % NX), gz((c / NX) | 0)]); if (open(bx, bz)) cells.push([bx, bz]);
  const out = []; let x = ax, z = az, k = 0; while (k < cells.length) { let m = k; for (let n = cells.length - 1; n > k; n--) if (sees(x, z, ...cells[n])) { m = n; break; } [x, z] = cells[m]; out.push(cells[m]); k = m + 1; } return out;
}

const eul = new THREE.Euler(0, 0, 0, 'YXZ'), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), pa = new THREE.Vector3(), pb = new THREE.Vector3(), look = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), tv = new THREE.Vector3();
// distance from which the whole shop sign (7.9 m with margin) fits the width of the screen
export const titleZ = () => clamp(6 + 3.95 / (Math.tan(baseFov() * Math.PI / 360) * innerWidth / innerHeight), 12.75, 19.6);
export const baseFov = () => { const a = innerWidth / innerHeight; return a >= 1.2 ? 62 : a >= 0.8 ? 68 : 76; };

// Where a cat stands before it hops onto the lap: in front if there is room, else beside a knee.
const landing = (s, fx, fz) => { for (const [f, r] of [...(s.table ? [] : [[0.95, 0], [0.75, 0.55], [0.75, -0.55]]), [0.35, 0.8], [0.35, -0.8], [0.1, 0.8], [0.1, -0.8], [-0.2, 0.8], [-0.2, -0.8]]) { const x = s.x + fx * f - fz * r, z = s.z + fz * f + fx * r; if (free(x, z)) return [x, z]; } return nearestFree(s.x + fx * 0.95, s.z + fz * 0.95); };
export class Player {
  constructor(cafe, gyro) {
    this.gyro = gyro; this.gk = 0; this.cafe = cafe; this.s = cafe.player; this.cam = cafe.cam; this.x = 0; this.z = titleZ(); this.atTitle = true; this.yaw = 0; this.pitch = 0.115; this.vx = this.vz = 0; this.y = EYE; this.path = null; this.then = null; this.seat = null; this.sitK = 0; this.bob = 0; this.step = 0; this.zoom = 1; this.zoomTo = 1;
    this.focus = null; this.fw = 0; this.last = null; this.turnTo = null; this.intro = null; this.on = {}; this.fov = baseFov(); this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  get walking() { return Math.hypot(this.vx, this.vz) > 0.2; }
  // sideways the scene follows the mouse or finger; a swiping finger turns faster, and up and down it moves the gaze instead. With the gyro on only the phone itself looks up and down
  drag(dx, dy, swipe = false) { const k = swipe ? 0.0052 : this.cam.fov * D2R / innerHeight; this.yaw += dx * k; if (!this.gyro.on) this.pitch = clamp(this.pitch + (swipe ? -dy : dy) * k, -1.25, 1.2); this.turnTo = null; }
  walkTo(x, z, then = null) { const g = open(x, z) ? [x, z] : nearestOpen(x, z), p = walkPath(this.x, this.z, ...g); if (!p) return null; if (this.seat) this.stand(); this.path = p; this.then = then; return g; }
  stop() { this.path = null; this.then = null; }
  look(pitch) { this.turnTo = { yaw: this.seat ? this.seat.yaw : this.yaw, pitch }; }
  face(x, z, pitch = null) { this.turnTo = { yaw: Math.atan2(-(x - this.x), -(z - this.z)), pitch }; }
  sit(id) { const s = SEATS.find((q) => q.id === id); this.stop(); this.seat = s; this.vx = this.vz = 0; this.from = { x: this.x, z: this.z }; this.turnTo = { yaw: s.yaw, pitch: -0.12 }; const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), k = s.lap < 0.3 ? 0.42 : s.table ? 0.24 : 0.32; this.s.seat = { perch: { id: 'lap', x: s.x + fx * k, y: s.lap, z: s.z + fz * k, yaw: Math.atan2(fx, fz) + 0.6, floor: landing(s, fx, fz), kind: 'lap' }, cat: null }; this.on.sit?.(s); }
  stand() { if (!this.seat) return; const s = this.seat, fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw); this.seat = null; this.s.seat = null; const [x, z] = nearestOpen(s.x + fx * 0.7, s.z + fz * 0.7); this.rise = { x0: this.x, z0: this.z, x, z, t: 0 }; this.on.stand?.(); }
  setFocus(f) { this.focus = f; if (f) { this.stop(); this.last = f; } }
  update(dt, axis) {
    const s = this.s, g = this.gyro, turned = g.update(dt); let ax = axis.x, ay = axis.y; this.gk = damp(this.gk, g.on && !this.intro && !this.atTitle ? 1 : 0, 4, dt); if (g.on && !this.intro && !this.atTitle) { this.yaw += turned; this.pitch = lerp(this.pitch, g.pitch, this.gk); }
    if (this.focus || this.intro) ax = ay = 0; else this.yaw += axis.turn * 1.9 * dt;
    if ((ax || ay) && this.seat) this.stand(); if (ax || ay) { this.stop(); this.turnTo = null; }
    if (this.turnTo) { // with the gyro on the turn is a fixed amount, so it never fights the visitor's own movement
      const t = this.turnTo, d = g.on ? t.left ??= angDiff(this.yaw, t.yaw) : angDiff(this.yaw, t.yaw), k = 1 - Math.exp(-4.5 * dt), p = g.on ? null : t.pitch; this.yaw += d * k; if (g.on) t.left -= d * k; if (p !== null) this.pitch = lerp(this.pitch, p, k); if (Math.abs(d) < 0.01 && (p === null || Math.abs(this.pitch - p) < 0.01)) this.turnTo = null;
    }
    if (this.intro) this.walkIn(dt); else if (this.atTitle) this.z = titleZ();
    else if (this.seat) { const k = 1 - Math.exp(-4 * dt); this.x = lerp(this.x, this.seat.x, k); this.z = lerp(this.z, this.seat.z, k); this.vx = this.vz = 0; }
    else if (this.rise) { const r = this.rise; r.t = Math.min(1, r.t + dt / 0.55); const e = smooth(0, 1, r.t); this.x = lerp(r.x0, r.x, e); this.z = lerp(r.z0, r.z, e); if (r.t >= 1) this.rise = null; }
    else this.walk(dt, ax, ay, axis.run);
    this.sitK = damp(this.sitK, this.seat ? 1 : 0, 4.2, dt); const sp = Math.hypot(this.vx, this.vz); if (this.seat) this.seatY = this.seat.y;
    const was = this.step; this.step += sp * dt / 0.72; if (sp > 0.4 && Math.floor(was) !== Math.floor(this.step)) this.on.step?.(this.z > 5.15); this.bob = damp(this.bob, this.still ? 0 : clamp(sp / 1.8), 7, dt);
    this.y = lerp(EYE + groundY(this.x, this.z) * 0.6, this.seatY ?? EYE, this.sitK) + Math.sin(this.step * Math.PI * 2) * 0.011 * this.bob; this.compose(dt);
    const c = this.cam.position; s.x = c.x; s.z = c.z; s.y = this.y; s.look = c.y; s.yaw = this.yaw; s.pitch = this.pitch; s.speed = this.focus ? 0 : sp;
  }
  walk(dt, ax, ay, run) {
    let tx = 0, tz = 0; const V = run ? 2.9 : 1.75;
    if (this.path) {
      const [px, pz] = this.path[0], dx = px - this.x, dz = pz - this.z, d = Math.hypot(dx, dz), lastLeg = this.path.length === 1, sp = V * 1.05 * (lastLeg ? clamp(d / 0.55, 0.22, 1) : 1); if (d < (lastLeg ? 0.06 : 0.16)) { this.path.shift(); if (!this.path.length) { const t = this.then; this.stop(); t?.(); } } else { tx = dx / d * sp; tz = dz / d * sp; }
      if (this.path && this.pathAge > 0.6 && Math.hypot(this.vx, this.vz) < 0.08) { const t = this.then; this.stop(); t?.(); } this.pathAge = this.path ? (this.pathAge || 0) + dt : 0;
    } else { this.pathAge = 0; const s = Math.sin(this.yaw), c = Math.cos(this.yaw); tx = (ax * c - ay * s) * V; tz = (-ax * s - ay * c) * V; }
    const k = 1 - Math.exp(-(tx || tz ? 8 : 11) * dt); this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k; const n = Math.ceil(Math.hypot(this.vx, this.vz) * dt / 0.1) || 1, x0 = this.x, z0 = this.z;
    for (let i = 0; i < n; i++) { this.x += this.vx * dt / n; this.z += this.vz * dt / n; this.collide(); } if (dt > 0) { const rx = (this.x - x0) / dt, rz = (this.z - z0) / dt; if (Math.hypot(rx, rz) < Math.hypot(this.vx, this.vz) * 0.98) { this.vx = lerp(this.vx, rx, 0.5); this.vz = lerp(this.vz, rz, 0.5); } }
    if ((z0 - 5.2) * (this.z - 5.2) < 0) this.on.door?.(this.z < 5.2);
  }
  collide() {
    for (let it = 0; it < 3; it++) for (const s of BLOCK) {
      if ('r' in s) { const dx = this.x - s.x, dz = this.z - s.z, d = Math.hypot(dx, dz), m = s.r + R; if (d < m) { const q = d || 1e-3; this.x = s.x + dx / q * m; this.z = s.z + dz / q * m; } continue; }
      const cx = clamp(this.x, s.x0, s.x1), cz = clamp(this.z, s.z0, s.z1), dx = this.x - cx, dz = this.z - cz, d = Math.hypot(dx, dz); if (d >= R) continue;
      if (d > 1e-5) { this.x = cx + dx / d * R; this.z = cz + dz / d * R; } else { const e = [[this.x - s.x0, 0], [s.x1 - this.x, 1], [this.z - s.z0, 2], [s.z1 - this.z, 3]].sort((a, b) => a[0] - b[0])[0][1]; if (e === 0) this.x = s.x0 - R; else if (e === 1) this.x = s.x1 + R; else if (e === 2) this.z = s.z0 - R; else this.z = s.z1 + R; }
    }
    if (this.z < 5.2) this.x = clamp(this.x, -7 + R, 7 - R); this.x = clamp(this.x, LIM.x0, LIM.x1); this.z = clamp(this.z, LIM.z0, LIM.z1);
  }
  // opening shot: a slow drift in front of the shop, then through the door
  enter(done) { this.atTitle = false; this.intro = { t: 0, x: this.x, z: this.z, yaw: this.yaw, pitch: this.pitch, done, rung: false }; }
  walkIn(dt) {
    const i = this.intro; i.t += dt; const T = 3.6 + (i.z - 12.75) * 0.16, k = clamp(i.t / T), e = k * k * (3 - 2 * k), z = lerp(i.z, 3.0, e), px = this.x, pz = this.z; this.x = lerp(i.x, 0, smooth(0, 0.6, k)); this.z = z; this.yaw = lerp(i.yaw, 0, smooth(0, 0.7, k)); this.pitch = lerp(i.pitch, -0.05, smooth(0.1, 0.8, k));
    if (dt > 0) { this.vx = (this.x - px) / dt; this.vz = (z - pz) / dt; } if (!i.rung && z < 6.1) { i.rung = true; this.on.door?.(true); } if (k >= 1) { this.intro = null; this.vx = this.vz = 0; i.done?.(); }
  }
  compose(dt) {
    const c = this.cam; this.zoom = damp(this.zoom, this.zoomTo, 9, dt); this.fw = damp(this.fw, this.focus ? 1 : 0, this.focus ? 3.6 : 4.6, dt); if (this.fw < 0.002 && !this.focus) { this.fw = 0; this.last = null; }
    pa.set(this.x + (this.still ? 0 : Math.cos(this.step * Math.PI) * 0.008 * this.bob * Math.cos(this.yaw)), this.y, this.z); qa.setFromEuler(eul.set(this.pitch, this.yaw, 0)); if (this.gk > 0.002) qa.slerp(qb.setFromAxisAngle(UP, this.yaw - this.gyro.yaw).multiply(qc.copy(this.gyro.q)), this.gk); let fov = baseFov() / this.zoom;
    if (this.last) { const f = this.last.frame(dt, pb, tv), e = smooth(0, 1, this.fw); look.lookAt(pb, tv, UP); qb.setFromRotationMatrix(look); pa.lerp(pb, e); qa.slerp(qb, e); fov = lerp(fov, f, e); }
    c.position.copy(pa); c.quaternion.copy(qa); if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
  }
}
