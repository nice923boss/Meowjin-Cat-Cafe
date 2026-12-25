// Dried fish: held up in the hand, tossed in an arc, eaten where it lands.
import * as THREE from 'three';
import { ball, handSpot, paint, solid } from './props.js';
import { groundY, nearestFree } from '../world/nav.js';
import { clamp, damp } from '../core/math.js';

const V = () => new THREE.Vector3(), a = V(), b = V(), c = V(), hand = V(), mat = new THREE.Matrix4(), G = 9.8, MAX = 6;
export class Treats {
  constructor(cafe, player, glove, fx) {
    this.cafe = cafe; this.player = player; this.glove = glove; this.fx = fx; this.on = {}; this.active = false; this.k = 0; this.re = 1; const parts = () => [ball('#c9a27a', 0, 0, 0, 0.0085, 0.013, 0.036, 0.5, 0.25), ball('#e8d3b0', 0, -0.005, 0.004, 0.0072, 0.009, 0.027, 0.45, 0.3), paint(new THREE.ConeGeometry(0.014, 0.02, 4).scale(0.3, 1, 1.1).rotateX(Math.PI / 2).translate(0, 0, -0.04), '#a97c55', 0.6), ball('#2b1a33', 0.0068, 0.003, 0.026, 0.0024), ball('#2b1a33', -0.0068, 0.003, 0.026, 0.0024)];
    this.hold = solid(parts(), cafe.probe); this.hold.visible = false; this.pool = Array.from({ length: MAX }, () => { const m = solid(parts(), cafe.probe); m.visible = false; m.castShadow = true; return m; }); for (const m of [this.hold, ...this.pool]) { cafe.scene.add(m); cafe.world.hideForEnv.push(m); }
  }
  equip(on) { this.active = on; this.cafe.holding = on ? 'treat' : null; }
  get flying() { return this.cafe.treats.filter((t) => !t.gone).length; }
  toss(x, z) {
    if (this.flying >= MAX || this.re < 0.5) return false; const m = this.pool.find((p) => !p.visible); if (!m) return false; let [fx, fz] = [x, z]; const f = nearestFree(x, z); if (f) { const [nx, nz] = Array.isArray(f) ? f : [f.x, f.z]; fx = nx; fz = nz; }
    handSpot(this.player.cam, hand); const d = Math.hypot(fx - hand.x, fz - hand.z), T = 0.42 + d * 0.09, gy = groundY(fx, fz) + 0.013; const t = { x: hand.x, y: hand.y, z: hand.z, vx: (fx - hand.x) / T, vz: (fz - hand.z) / T, vy: (gy - hand.y) / T + G * T / 2, rest: false, eater: null, gone: false, sniffers: 0, left: 1, m, spin: 9, rx: 0, ry: Math.random() * 6, age: 0, hops: 0 };
    m.visible = true; m.scale.setScalar(1); this.cafe.treats.push(t); this.re = 0; this.on.toss?.(t); return true;
  }
  update(dt) {
    const T = this.cafe.treats; this.re = Math.min(1, this.re + dt * 1.6);
    for (const t of T) {
      if (!t.rest && !t.gone) { t.vy -= G * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; t.rx += t.spin * dt; const y = groundY(t.x, t.z) + 0.013; if (t.y < y && t.vy < 0) { t.y = y; if (t.hops++ < 1 && t.vy < -1.4) { t.vy *= -0.25; t.vx *= 0.3; t.vz *= 0.3; t.spin *= 0.4; this.on.land?.(t); } else { t.rest = true; t.rx = Math.PI * Math.round(t.rx / Math.PI); } } }
      if (t.rest) t.age += dt; if (t.eater && t.left < 1 && (t.cr = (t.cr || 0) - dt) < 0) { t.cr = 0.28; this.on.crumb?.(t); } if (t.age > 90 && !t.eater) t.gone = true; t.m.position.set(t.x, t.y, t.z); t.m.rotation.set(t.rx, t.ry, t.rest ? 1.35 : 0, 'YXZ'); t.m.scale.setScalar(clamp(0.35 + t.left * 0.65)); if (t.gone) t.m.visible = false;
    }
    if (T.some((t) => t.gone)) this.cafe.treats = T.filter((t) => !t.gone);
    this.k = damp(this.k, this.active ? 1 : 0, 8, dt); if (this.k < 0.03) { this.hold.visible = false; return false; } const cam = this.player.cam, g = this.glove; handSpot(cam, hand, 0.46, 0.6, 0.62); const lift = Math.sin(performance.now() * 0.0022) * 0.006 - (1 - this.k) * 0.4 - (1 - this.re) * 0.08; b.set(0, 1, 0).applyQuaternion(cam.quaternion); hand.addScaledVector(b, lift);
    c.set(0.12, 0.2, 1).applyQuaternion(cam.quaternion).normalize(); a.set(-0.42, 1, 0).applyQuaternion(cam.quaternion); a.addScaledVector(c, -a.dot(c)).normalize(); b.crossVectors(c, a).normalize(); mat.makeBasis(b, c.clone().negate(), a); mat.makeBasis(b.negate(), c.clone().negate(), a); g.root.visible = true; g.root.quaternion.setFromRotationMatrix(mat); g.root.position.copy(hand); g.root.scale.setScalar(1); g.arm.quaternion.identity();
    this.hold.visible = this.re > 0.55; this.hold.scale.setScalar(clamp((this.re - 0.55) / 0.3)); this.hold.position.copy(hand).addScaledVector(a, 0.055).addScaledVector(c, 0.016); mat.makeBasis(c, a, b.crossVectors(c, a).normalize()); this.hold.quaternion.setFromRotationMatrix(mat); return true;
  }
}
