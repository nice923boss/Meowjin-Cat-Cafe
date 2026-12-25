// Feather wand: a springy rod, a verlet string, and a felt fish the cats cannot ignore.
import * as THREE from 'three';
import { Tube, ball, handSpot, paint, solid } from './props.js';
import { boneWorld } from './touch.js';
import { groundY } from '../world/nav.js';
import { clamp, damp, lerp } from '../core/math.js';

const V = () => new THREE.Vector3(), a = V(), b = V(), c = V(), hand = V(), aim = V(), q = new THREE.Quaternion(), mat = new THREE.Matrix4(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), N = 13, LEN = 0.78, UP = V().set(0, 1, 0);

export class Wand {
  constructor(cafe, player, glove) {
    this.cafe = cafe; this.player = player; this.glove = glove; this.active = false; this.k = 0; this.root = new THREE.Group(); this.root.visible = false; this.on = {}; const pr = cafe.probe;
    this.rod = new Tube(14, 8, (t) => lerp(0.0058, 0.0017, t), (t) => t < 0.12 ? '#ff7a3d' : t < 0.16 ? '#fff1dc' : '#8a5a34', pr, 0.45); this.cord = new Tube(N, 5, 0.0013, '#fff1dc', pr, 0.9);
    const feather = (x, col, tilt, len) => { const g = new THREE.SphereGeometry(1, 10, 8).scale(0.013, 0.0022, len).translate(0, 0, -len); g.rotateX(tilt).rotateY(x); return paint(g.translate(0, 0, -0.028), col, 0.7); };
    this.lure = solid([ball('#ff7a3d', 0, 0, 0.004, 0.017, 0.022, 0.036, 0.95), paint(new THREE.ConeGeometry(0.021, 0.032, 4).scale(0.35, 1, 1.2).rotateX(Math.PI / 2).translate(0, 0, -0.038), '#ffc94d', 0.95), ball('#fff6ea', 0.0135, 0.006, 0.021, 0.0055), ball('#fff6ea', -0.0135, 0.006, 0.021, 0.0055), ball('#2b1a33', 0.0172, 0.006, 0.0225, 0.0032), ball('#2b1a33', -0.0172, 0.006, 0.0225, 0.0032), ball('#ffd873', 0, 0.002, 0.046, 0.0085, 0.0085, 0.0085, 0.25, 0.9), feather(0.42, '#8fd3b6', 0.28, 0.052), feather(-0.42, '#ffc94d', -0.1, 0.05), feather(0, '#ff9ab0', 0.05, 0.062)], pr);
    this.root.add(this.rod.mesh, this.cord.mesh, this.lure); this.lure.castShadow = true; cafe.scene.add(this.root); cafe.world.hideForEnv.push(this.root); this.p = Array.from({ length: N }, V); this.o = Array.from({ length: N }, V); this.rp = Array.from({ length: 14 }, V); this.tip = V(); this.tv = V(); this.ptr = { x: innerWidth * 0.5, y: innerHeight * 0.62 }; this.last = V(); this.acc = 0; this.sw = 0;
  }
  equip(on) { if (on === this.active) return; this.active = on; if (on) { this.fresh = true; this.ptr = { x: innerWidth * 0.5, y: innerHeight * 0.62 }; } this.cafe.toy.on = false; this.cafe.toy.held = null; }
  target(out) { // point on the floor under the pointer, or in the air in front of the visitor
    const cam = this.player.cam; ndc.set(this.ptr.x / innerWidth * 2 - 1, 1 - this.ptr.y / innerHeight * 2); ray.setFromCamera(ndc, cam); const { origin: o, direction: d } = ray.ray; let t = d.y < -0.05 ? (0.03 - o.y) / d.y : 9; t = clamp(t, 0.9, 2.6); out.copy(o).addScaledVector(d, t); out.x = clamp(out.x, -6.7, 6.7); out.z = Math.max(-5.2, out.z); out.y = Math.max(0.03, out.y); return out;
  }
  update(dt) {
    this.k = damp(this.k, this.active ? 1 : 0, this.active ? 7 : 10, dt); const T = this.cafe.toy; if (!this.active && this.k < 0.02) { this.root.visible = false; return false; } this.root.visible = true; const cam = this.player.cam; handSpot(cam, hand); hand.addScaledVector(b.set(0, -1, 0).applyQuaternion(cam.quaternion), (1 - this.k) * 0.5); this.target(aim); if (!this.active) aim.copy(hand).addScaledVector(b.set(0, 0, -1).applyQuaternion(cam.quaternion), 0.5);
    b.copy(aim); b.y += 0.52; a.copy(b).sub(hand); const L = clamp(a.length(), 0.6, 1.75); a.normalize().multiplyScalar(L).add(hand); if (this.fresh) { this.tip.copy(a); this.tv.set(0, 0, 0); this.p.forEach((p, i) => { p.copy(a); p.y -= i / (N - 1) * LEN * 0.6; this.o[i].copy(p); }); this.fresh = false; }
    const st = 150, dm = 17; this.tv.addScaledVector(b.copy(a).sub(this.tip), st * dt).multiplyScalar(Math.exp(-dm * dt)); this.tip.addScaledVector(this.tv, dt); const held = T.held; if (held) { boneWorld(held, 5, c); const fwd = b.set(0, 0, 1).applyQuaternion(q.copy(held.model.group.quaternion)); c.addScaledVector(fwd, 0.03); if (!held.mouth && held.rig.P[10]) { boneWorld(held, held.rig.P[10].z > held.rig.P[13].z ? 10 : 13, c); c.y = Math.max(0.03, c.y); } }
    this.acc = Math.min(0.05, this.acc + dt); const h = 1 / 200, seg = LEN / (N - 1); while (this.acc >= h) {
      this.acc -= h; for (let i = 1; i < N; i++) { const p = this.p[i], o = this.o[i], dr = i === N - 1 ? 0.9965 : 0.985; b.copy(p); p.x += (p.x - o.x) * dr; p.y += (p.y - o.y) * dr - 9.8 * h * h; p.z += (p.z - o.z) * dr; o.copy(b); }
      for (let it = 0; it < 7; it++) { this.p[0].copy(this.tip); if (held) this.p[N - 1].copy(c); for (let i = 0; i < N - 1; i++) { const p = this.p[i], r = this.p[i + 1]; b.copy(r).sub(p); const d = b.length() || 1e-6; if (d <= seg && i < N - 2) continue; b.multiplyScalar((d - seg) / d); const wa = i ? (i === N - 2 ? 0.85 : 0.5) : 0, wb = 1 - wa; p.addScaledVector(b, wa); r.addScaledVector(b, -wb); } }
      for (let i = 1; i < N; i++) { const p = this.p[i], y = groundY(p.x, p.z) + (i === N - 1 ? 0.022 : 0.004); if (p.y < y) { p.y = y; this.o[i].x += (p.x - this.o[i].x) * 0.12; this.o[i].z += (p.z - this.o[i].z) * 0.12; this.o[i].y = y; } }
    }
    const e = this.p[N - 1], vx = (e.x - this.last.x) / Math.max(dt, 1e-3), vy = (e.y - this.last.y) / Math.max(dt, 1e-3), vz = (e.z - this.last.z) / Math.max(dt, 1e-3); this.last.copy(e); Object.assign(T, { on: this.active, x: e.x, y: e.y, z: e.z, vx: damp(T.vx || 0, vx, 12, dt), vy: damp(T.vy || 0, vy, 12, dt), vz: damp(T.vz || 0, vz, 12, dt) }); T.speed = Math.hypot(T.vx, T.vy, T.vz);
    if (held && this.held !== held) { this.held = held; this.heldT = 0; } if (held) { this.heldT += dt; if (this.heldT > 1.1 && Math.hypot(this.tv.x, this.tv.y, this.tv.z) > 1.1 || this.heldT > 2.1) { T.held = null; this.held = null; } } else this.held = null;
    this.sw = Math.max(0, this.sw - dt); if (this.active && T.speed > 3.2 && this.sw <= 0) { this.sw = 0.5; this.on.swish?.(T.speed); }
    const s = a.copy(this.tip).sub(hand), bend = clamp(this.tv.length() * 0.03, 0, 0.12); this.rp.forEach((p, i) => { const t = i / 13; p.copy(hand).addScaledVector(s, t); p.addScaledVector(b.copy(this.tv).multiplyScalar(-0.018), Math.sin(t * Math.PI) * (1 + bend)); p.y -= t * t * 0.03 - Math.sin(t * Math.PI) * 0.05; }); this.rod.set(this.rp); this.p[0].copy(this.rp[13]); this.cord.set(this.p);
    b.copy(this.p[N - 1]).sub(this.p[N - 3]).normalize(); q.setFromUnitVectors(c.set(0, 0, -1), b); this.lure.position.copy(e); this.lure.quaternion.slerp(q, 1 - Math.exp(-14 * dt));
    const g = this.glove; g.root.visible = this.k > 0.05; b.copy(this.rp[2]).sub(this.rp[0]).normalize(); c.copy(cam.position).sub(hand).addScaledVector(UP, 0.5).normalize(); c.addScaledVector(b, -c.dot(b)).normalize(); a.crossVectors(c, b).normalize(); mat.makeBasis(a, c, b); g.root.quaternion.setFromRotationMatrix(mat); g.root.position.copy(hand).addScaledVector(b, 0.03).addScaledVector(c, 0.004); g.root.scale.setScalar(1.0); g.arm.quaternion.identity(); return true;
  }
}
