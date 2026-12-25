// Turns pose parameters into bone rotations: forward kinematics for the trunk, two-bone IK for the legs,
// a floor-aware tail chain, look-at, blinking, breathing and ear motion.
import * as THREE from 'three';
import { clamp, lerp, damp, smooth, D2R, angDiff } from '../core/math.js';
import { KEYS, REST, POSES } from './poses.js';
import { TAIL_SEGS } from './sculpt.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const E = new THREE.Euler(0, 0, 0, 'YXZ'), M = new THREE.Matrix4();
const X1 = V(1, 0, 0), t1 = V(), t2 = V(), t3 = V(), u = V(), n = V(), w = V(), d1 = V(), hipP = V(), tgt = V(), knee = V(), q1 = Q(), q2 = Q(), qi = Q();
const euler = (out, p, y, r) => out.setFromEuler(E.set(p * D2R, y * D2R, r * D2R));
const basis = (out, d, s) => { t3.crossVectors(d, s); M.makeBasis(d, s, t3); return out.setFromRotationMatrix(M); };

export class Rig {
  constructor(model) {
    this.m = model; this.J = model.data.J.map((j) => V(...j)); this.b = model.bones; this.y0 = this.J[0].y;
    this.out = {}; this.from = {}; this.live = {};
    for (const k of KEYS) this.out[k] = this.from[k] = REST[k] ?? 0;
    this.legs = [['fl', 8, 1, 1, 2], ['fr', 11, 1, -1, 2], ['hl', 14, -1, 1, 0], ['hr', 18, -1, -1, 0]].map(([k, i, sgn, side, par]) => {
      const a = this.J[i], c = this.J[i + 1], e = this.J[i + 2], up = V().subVectors(c, a), lo = V().subVectors(e, c), la = up.length(), lb = lo.length();
      const inv = (d) => { d.normalize(); const s = V(1, 0, 0).addScaledVector(d, -d.x).normalize(); return basis(Q(), d, s).invert(); };
      return { k, i, sgn, side, par, la, lb, ru: inv(up), rl: inv(lo), hind: sgn < 0, meta: sgn < 0 ? V().subVectors(this.J[i + 3], e) : null, foot: this.J[sgn < 0 ? i + 3 : i + 2] };
    });
    this.W = this.J.map(() => Q()); this.P = this.J.map(() => V()); // group-frame rotations and positions
    this.ctx = { t: 0, speed: 0, phase: Math.random(), turn: 0, stride: 0.21 * model.breed.body.leg, side: 1, mood: 0.5, k: 0 };
    this.name = 'stand'; this.w = 1; this.dur = 0.4; this.time = Math.random() * 50; this.phase = Math.random() * 6;
    this.lookAt = null; this.ly = 0; this.lp = 0; this.lw = 0; this.ey = 0; this.ep = 0;
    this.blinkT = 1 + Math.random() * 4; this.blink = 0; this.squint = 0; this.slow = 0; this.earT = 2; this.earF = [0, 0]; this.pupil = 0.35; this.pupilTo = 0.35;
    this.lean = V(); this.leanTo = V(); this.press = 0; this.jawAdd = 0; this.mewT = 0; this.tailPuff = 0;
    this.ts = Math.abs(this.J[23].z - this.J[22].z);
    this.set('stand', 0);
  }
  set(name, dur = 0.45, ctx = null) {
    if (ctx) Object.assign(this.ctx, ctx);
    if (name === this.name && !ctx?.restart) return;
    for (const k of KEYS) this.from[k] = this.out[k];
    this.name = name; this.ctx.t = 0; this.w = dur > 0 ? 0 : 1; this.dur = dur;
  }
  mew(len = 0.5) { this.mewT = len; this.mewL = len; }
  slowBlink() { this.slow = 1.9; }
  update(dt) {
    const c = this.ctx, live = this.live, o = this.out;
    c.t += dt; this.time += dt;
    for (const k of KEYS) live[k] = REST[k] ?? 0;
    live.fly = live.fry = this.J[10].y; live.hly = live.hry = this.J[17].y;
    if (c.speed > 0.01) { const v = c.speed, tr = smooth(0.55, 0.95, v), ru = smooth(1.5, 2.2, v), duty = lerp(lerp(0.66, 0.5, tr), 0.34, ru); c.phase = (c.phase + dt * v * duty / Math.max(0.05, c.stride * clamp(v / 0.22) * (1 + ru * 0.6))) % 1; }
    POSES[this.name](live, c);
    this.w = Math.min(1, this.w + dt / Math.max(1e-3, this.dur));
    const e = this.w * this.w * (3 - 2 * this.w);
    for (const k of KEYS) o[k] = lerp(this.from[k], live[k], e);
    this.solve(o, dt);
  }
  toRoot(v, o) { // pose space to group space (whole body roll about its axis)
    const a = o.roll * D2R, s = Math.sin(a), k = Math.cos(a), x = v.x, y = v.y - this.y0;
    v.x = x * k - y * s; v.y = this.y0 + x * s + y * k - o.drop; return v;
  }
  solve(o, dt) {
    const { J, b, W, P } = this, tm = this.time, roll = q1.setFromAxisAngle(t1.set(0, 0, 1), o.roll * D2R).clone();
    const L = this.lean; L.lerp(this.leanTo, 1 - Math.exp(-6 * dt));
    // --- look-at, expressed relative to the chest ---
    const want = this.lookAt ? o.look : 0;
    this.lw = damp(this.lw, want, 5, dt);
    if (this.lookAt) {
      t1.copy(this.lookAt); this.m.group.worldToLocal(t1).sub(P[4]);
      const a = -o.roll * D2R, x = t1.x * Math.cos(a) - t1.y * Math.sin(a), y = t1.x * Math.sin(a) + t1.y * Math.cos(a), z = t1.z;
      const yaw = clamp(Math.atan2(x, z) / D2R - o.cY, -82, 82), pit = clamp(-Math.atan2(y, Math.hypot(x, z)) / D2R, -58, 46);
      const k = Math.abs(yaw) > 80 && Math.abs(Math.atan2(x, z)) > 2.3 ? 0.35 : 1;
      this.ly = damp(this.ly, yaw * k, 5.5, dt); this.lp = damp(this.lp, pit * k, 5.5, dt);
      this.ey = damp(this.ey, clamp((yaw - this.ly) * 0.9, -16, 16), 14, dt); this.ep = damp(this.ep, clamp((pit - this.lp) * 0.9, -12, 12), 14, dt);
    } else { this.ey = damp(this.ey, 0, 6, dt); this.ep = damp(this.ep, 0, 6, dt); }
    const lw = this.lw, hY = lerp(o.hY, o.cY + this.ly, lw) + L.x * 10, hP = lerp(o.hP, this.lp, lw) + L.y * 14, nY = lerp(o.nY, o.cY + this.ly * 0.45, lw) + L.x * 6, nP = lerp(o.nP, o.nP * 0.75 + this.lp * 0.3, lw) + L.y * 6;
    // --- trunk ---
    const br = Math.sin((this.phase += dt * o.br * 2.1)), A = [[o.pP, o.pY, o.pR], [o.sP, o.sY, (o.pR + o.cR) / 2], [o.cP + br * 0.5, o.cY + L.x * 3, o.cR + L.x * 4], [nP, nY, o.cR * 0.5 + L.z * 6], [hP + br * 0.35, hY, o.hR + L.z * 16]];
    this.toRoot(P[0].set(o.px + L.x * 0.012, o.ph * this.y0 - this.press * 0.008, J[0].z + o.pz), o);
    for (let i = 0; i < 5; i++) {
      euler(W[i], A[i][0], A[i][1], A[i][2]).premultiply(roll);
      if (i) P[i].copy(this.m.rest[i]).applyQuaternion(W[i - 1]).add(P[i - 1]);
      if (i === 0) { b[0].position.copy(P[0]); b[0].quaternion.copy(W[0]); } else b[i].quaternion.copy(qi.copy(W[i - 1]).invert()).multiply(W[i]);
    }
    for (let i = 5; i < 8; i++) { W[i].copy(W[4]); P[i].copy(this.m.rest[i]).applyQuaternion(W[4]).add(P[4]); } // jaw and ears ride on the head
    const s = 1 + br * 0.014; b[1].scale.set(s, s, 1); b[2].scale.set(1 / s, 1 / s, 1);
    // --- legs ---
    for (const g of this.legs) {
      const k = g.k, i = g.i, Wp = W[g.par];
      hipP.copy(this.m.rest[i]).applyQuaternion(Wp).add(P[g.par]);
      this.toRoot(tgt.set(g.foot.x + o[k + 'x'], o[k + 'y'], g.foot.z + o[k + 'z']), o);
      if (g.hind) { euler(q2, o[k + 'm'], o.pY * 0.4, 0).premultiply(roll); W[i + 2].copy(q2); tgt.sub(t1.copy(g.meta).applyQuaternion(q2)); }
      u.subVectors(tgt, hipP); const dist = u.length() || 1e-4; u.multiplyScalar(1 / dist);
      const d = clamp(dist, Math.abs(g.la - g.lb) + 0.003, g.la + g.lb - 0.0004);
      n.copy(X1).applyQuaternion(Wp); n.addScaledVector(u, -n.dot(u)).normalize();
      w.crossVectors(n, u).multiplyScalar(g.sgn);
      const oa = o[k + 'o'] * D2R * g.side, so = Math.sin(oa), co = Math.cos(oa);
      t2.copy(w); w.multiplyScalar(co).addScaledVector(n, so); n.multiplyScalar(co).addScaledVector(t2, -so);
      const ca = clamp((g.la * g.la + d * d - g.lb * g.lb) / (2 * g.la * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
      knee.copy(hipP).addScaledVector(u, ca * g.la).addScaledVector(w, sa * g.la);
      basis(W[i], d1.subVectors(knee, hipP).normalize(), n).multiply(g.ru);
      t1.copy(hipP).addScaledVector(u, d);
      basis(W[i + 1], d1.subVectors(t1, knee).normalize(), n).multiply(g.rl);
      P[i].copy(hipP); P[i + 1].copy(knee); P[i + 2].copy(t1);
      b[i].quaternion.copy(qi.copy(Wp).invert()).multiply(W[i]);
      b[i + 1].quaternion.copy(qi.copy(W[i]).invert()).multiply(W[i + 1]);
      if (g.hind) {
        b[i + 2].quaternion.copy(qi.copy(W[i + 1]).invert()).multiply(W[i + 2]);
        euler(q2, o[k + 't'], o.pY * 0.4 + g.side * 6, 0).premultiply(roll); b[i + 3].quaternion.copy(qi.copy(W[i + 2]).invert()).multiply(q2);
        P[i + 3].copy(g.meta).applyQuaternion(W[i + 2]).add(P[i + 2]); W[i + 3].copy(q2);
      } else { euler(q2, o[k + 'p'], o.cY * 0.5 + g.side * 4, 0).premultiply(roll); b[i + 2].quaternion.copy(qi.copy(W[i + 1]).invert()).multiply(q2); W[i + 2].copy(q2); }
    }
    // --- tail: angles live in the group frame so it always knows where the floor is ---
    t1.copy(this.m.rest[22]).applyQuaternion(W[0]).add(P[0]);
    let prev = W[0], pit = o.tP, yaw = o.tY + o.pY; const flop = Math.abs(o.roll) > 40;
    for (let i = 0; i < TAIL_SEGS; i++) {
      const wave = Math.sin(tm * o.twF * 2.2 - i * 0.62) * o.twA * (0.3 + i * 0.16);
      const rise = Math.sin(tm * o.twF * 1.3 - i * 0.5 + 1) * o.twA * 0.18;
      let p = pit + o.tC * i + rise; const y = yaw + o.tW * i + wave, lo = 0.013 + (flop ? 0.004 : 0);
      if (t1.y + Math.sin(p * D2R) * this.ts < lo && Math.cos(p * D2R) > 0) p = Math.asin(clamp((lo - t1.y) / this.ts, -1, 1)) / D2R;
      euler(W[22 + i], p, y, 0); P[22 + i].copy(t1);
      b[22 + i].quaternion.copy(qi.copy(prev).invert()).multiply(W[22 + i]); prev = W[22 + i];
      t1.add(t2.set(0, 0, -this.ts).applyQuaternion(W[22 + i]));
    }
    this.face(o, dt);
  }
  face(o, dt) {
    const b = this.b, e = this.m.breed.eye;
    this.blinkT -= dt; if (this.blinkT < 0) { this.blinkT = 2.2 + Math.random() * 5; this.blink = 0.24; }
    this.blink = Math.max(0, this.blink - dt); this.slow = Math.max(0, this.slow - dt);
    const bl = Math.sin(clamp(this.blink / 0.24) * Math.PI), sl = smooth(1.9, 1.5, this.slow) * smooth(0, 0.5, this.slow);
    const open = clamp(o.lid * (1 - this.squint * 0.8) * (1 - bl) * (1 - (this.slow > 0 ? sl : 0) * 0.94)), low = clamp(o.low * (1 - this.squint * 0.42) * (1 - bl * 0.5));
    for (const [k, s] of [[31, 1], [32, -1]]) b[k].quaternion.setFromAxisAngle(t1.set(Math.cos(e.slant * s * D2R), Math.sin(e.slant * s * D2R), 0), -(open * (e.up + 22) - 22 - this.ep * 0.4) * D2R);
    for (const [k, s] of [[33, 1], [34, -1]]) b[k].quaternion.setFromAxisAngle(t1.set(Math.cos(e.slant * s * D2R), Math.sin(e.slant * s * D2R), 0), (low * (e.low - 22) + 22 + this.ep * 0.3) * D2R);
    euler(b[29].quaternion, this.ep, this.ey, 0); b[30].quaternion.copy(b[29].quaternion);
    this.pupil = damp(this.pupil, this.pupilTo, 4, dt); this.m.uniforms.uPupil.value = this.pupil;
    this.mewT = Math.max(0, this.mewT - dt);
    const mew = this.mewT > 0 ? Math.sin(Math.PI * (1 - this.mewT / this.mewL)) * 22 : 0;
    b[5].rotation.set((o.jaw + mew + this.jawAdd) * D2R, 0, 0);
    this.earT -= dt; if (this.earT < 0) { this.earT = 1.5 + Math.random() * 6; this.earF[Math.random() < 0.5 ? 0 : 1] = 1; }
    for (const [k, s, i] of [[6, 1, 0], [7, -1, 1]]) {
      this.earF[i] = Math.max(0, this.earF[i] - dt * 4.5);
      const f = Math.sin(this.earF[i] * Math.PI * 2) * this.earF[i] * 13, a = o.ear;
      b[k].rotation.set((-a * 24 + f * 0.4) * D2R, s * (o.eary + a * 34 + f) * D2R, -s * (a * 34) * D2R, 'YXZ');
    }
  }
}
export { angDiff };
