// Close-up petting: frames a cat, follows the finger over its body, and turns strokes into feelings.
import * as THREE from 'three';
import { touchCat, boneWorld, toRest } from './touch.js';
import { URGE } from '../cat/brain.js';
import { BLOCK } from '../world/nav.js';
import { clamp, damp, lerp, angDiff } from '../core/math.js';

const V = () => new THREE.Vector3(), a = V(), b = V(), c = V(), dir = V(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), mat = new THREE.Matrix4(), q = new THREE.Quaternion();
export const ZONES = { back: '背', belly: '肚子', chin: '下巴', cheek: '臉頰', head: '頭頂', neck: '脖子', chest: '胸口', leg: '腿', paw: '腳掌', tail: '尾巴' };
const near = (x, y, z) => BLOCK.some((s) => y < s.h && ('r' in s ? Math.hypot(x - s.x, z - s.z) < s.r + 0.08 : x > s.x0 - 0.08 && x < s.x1 + 0.08 && z > s.z0 - 0.08 && z < s.z1 + 0.08)) || (z < 5 && (Math.abs(x) > 6.85 || y > 3.5 || z < -5.35));

export class Petting {
  constructor(cafe, player, glove) { this.cafe = cafe; this.player = player; this.glove = glove; this.cat = null; this.on = {}; this.heatS = 0; this.lapse = 0; this.press = 0; this.handK = 0; this.known = new Set(); this.xp = 0; }
  fire(n, ...x) { return this.on[n]?.(...x); }
  start(cat) {
    this.cat = cat; this.cafe.petting = cat; this.player.stop(); Object.assign(cat.pet, { on: true, zone: null, heat: 0, joy: 0, anger: 0, trick: null, side: 1 }); this.ask = 0; this.prev = null; this.t = 0; this.idle = 0; this.calmed = false; this.drags = 0; this.known.clear(); this.joyMark = 0; this.strokeFx = 0; this.xp = 0;
    const s = 1.35 * (cat.b.scale || 1); boneWorld(cat, 2, a); boneWorld(cat, 4, b); this.tgt = a.clone().lerp(b, 0.5); this.lift = 0; const portrait = innerWidth / innerHeight < 0.8; this.portrait = portrait; this.fov = portrait ? 47 : 40; this.dist = this.dist0 = (portrait ? 1.34 : 1.06) * lerp(1, s / 1.35, 0.8);
    const p = this.player.cam.position, toMe = Math.atan2(p.x - this.tgt.x, p.z - this.tgt.z), el0 = clamp(Math.atan2(p.y - this.tgt.y, Math.hypot(p.x - this.tgt.x, p.z - this.tgt.z)), 0.16, 0.5); let best = null;
    for (let i = 0; i < 24; i++) for (const el of [el0, 0.3, 0.55]) { const az = i / 24 * Math.PI * 2, f = Math.abs(angDiff(cat.yaw, az)), m = Math.abs(angDiff(toMe, az)), hit = this.blocked(az, el); const w = Math.abs(f - 0.6) * 0.8 + m * 0.75 + hit * 6 + Math.abs(el - 0.3) * 0.7; if (!best || w < best.w) best = { w, az, el }; }
    this.az = best.az; this.el = best.el; this.daz = this.del = 0; this.player.setFocus({ frame: (dt, pos, t) => this.frame(dt, pos, t) }); cat.watch?.(null, 0); this.fire('start', cat);
  }
  blocked(az, el) { // furniture (and what stands on it) or another cat between the eye and the cat
    const h = Math.cos(el), dx = Math.sin(az) * h, dy = Math.sin(el), dz = Math.cos(az) * h; let n = 0; for (const k of [0.45, 0.6, 0.75, 0.9, 1.05]) if (near(this.tgt.x + dx * this.dist0 * k, this.tgt.y + dy * this.dist0 * k, this.tgt.z + dz * this.dist0 * k)) n += k > 0.8 ? 0.4 : 0.25; const T = this.tgt, D = this.dist0;
    for (const y of [-0.13, 0.1]) for (let k = 0.32; k < 1; k += 0.11) { const m = k * D, px = T.x + dx * m, py = T.y + y * (1 - k) + dy * m, pz = T.z + dz * m; if (m > 0.3 && near(px, py - 0.14, pz)) n += 0.12; }
    for (const o of this.cafe.cats) if (o !== this.cat && Math.abs(o.y - T.y) < 0.6) { const u = (o.x - T.x) * dx + (o.z - T.z) * dz; if (u > 0.2 && u < D + 0.3 && Math.hypot(o.x - T.x - dx * u, o.z - T.z - dz * u) < 0.36) n += 0.5; }
    return n; }
  stop() {
    const k = this.cat; if (!k) return; k.pet.on = false; k.pet.heat = 0; k.purrTo = 0; k.squint = 0; k.rig.leanTo.set(0, 0, 0); k.rig.press = 0; k.rig.squint = 0; k.model.uniforms.uPet.value.w = 0; this.cat = null; this.cafe.petting = null; this.cafe.lane = null; this.player.setFocus(null); this.fire('stop', k, this.xp);
  }
  orbit(dx, dy) { const w = this.az + this.daz, e = this.el + this.del; this.daz -= dx * 0.006; this.del += dy * 0.005; this.del = clamp(e + dy * 0.005, 0.03, 1.15) - this.el; if (this.blocked(this.az + this.daz, this.el + this.del) > 1) { this.daz = w - this.az; this.del = e - this.el; } }
  zoom(d) { this.dist0 = clamp(this.dist0 * (1 + d * 0.12), 0.62, 1.7); }
  frame(dt, pos, t) {
    const k = this.cat; if (k) { boneWorld(k, 2, a); boneWorld(k, 4, b); a.lerp(b, 0.48); this.tgt.lerp(a, 1 - Math.exp(-3.2 * dt)); } this.dist = damp(this.dist, this.dist0, 6, dt); const az = this.az + this.daz, el = this.el + this.del, h = Math.cos(el) * this.dist;
    this.lift = damp(this.lift || 0, this.liftTo || 0, 5, dt); t.copy(this.tgt); t.y -= 0.02 + this.lift * 1.5 * this.dist * Math.tan(this.fov * Math.PI / 360); pos.set(this.tgt.x + Math.sin(az) * h, Math.max(0.12, this.tgt.y + Math.sin(el) * this.dist), this.tgt.z + Math.cos(az) * h); this.cafe.lane = k ? { ax: pos.x, ay: pos.y, az: pos.z, bx: this.tgt.x, bz: this.tgt.z } : null; return this.fov;
  }
  cast(x, y, grow) { const cam = this.player.cam; ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, cam); return touchCat(this.cat, ray.ray.origin, ray.ray.direction, grow); }
  // pointer: {x, y, down} or null
  update(dt, ptr) {
    const k = this.cat, G = this.glove.root; if (!k) { this.handK = damp(this.handK, 0, 12, dt); G.visible = false; return; }
    this.t += dt; const P = k.pet, bond = k.bond || 0, love = k.b.love, hate = k.b.hate;
    if (k.busy !== 'pet' && (this.ask -= dt) <= 0) { this.ask = 0.25; P.on = true; k.urge(() => k.petted(), URGE.pet, 'pet'); }
    if (this.t > 1.2 && Math.hypot(k.x - this.player.x, k.z - this.player.z) > 14) return this.stop();
    let hit = null; if (ptr && this.player.fw > 0.55) hit = this.cast(ptr.x, ptr.y, ptr.down && ptr.type !== 'mouse' ? 0.05 : 0.022); const stroke = hit && ptr.down && !ptr.orbit; let sp = 0;
    if (stroke) {
      if (this.prev && this.prev.bone !== undefined && dt > 0) { c.copy(hit.point).sub(this.prev.point); sp = c.length() / dt; if (sp > 2.5) sp = 0.4; if (c.lengthSq() > 1e-7) { dir.lerp(c.normalize(), clamp(sp * dt * 28)); } }
      this.prev = { point: hit.point.clone(), bone: hit.bone }; P.zone = hit.zone; c.copy(hit.local); P.side = c.x > 0.004 ? 1 : c.x < -0.004 ? -1 : P.side || 1; this.idle = 0;
    } else { this.prev = null; this.idle += dt; }
    const want = stroke ? clamp(sp / 0.16) : 0; this.heatS = damp(this.heatS, want, want > this.heatS ? 7 : stroke ? 1.6 : 3, dt); P.heat = this.heatS;
    if (stroke && this.heatS > 0.12) {
      const z = hit.zone, near = z === 'head' || z === 'neck' ? 'cheek' : z === 'chest' ? 'chin' : z, loved = love.includes(z), hated = hate.includes(z) && bond < 4, h = this.heatS; hit.loved = loved;
      if (hated) { P.anger = Math.min(1.02, P.anger + dt * h * 0.62 * (1 - bond * 0.13)); P.joy = Math.max(0, P.joy - dt * 0.3 * h); } else { P.anger = Math.max(0, P.anger - dt * 0.5); const r = loved ? 0.3 : love.includes(near) ? 0.17 : 0.11; P.joy = Math.min(1.25, P.joy + dt * h * r); this.gain(dt * h * (loved ? 1.9 : 0.8)); }
      if ((loved || hated) && !this.known.has(z) && (this.seenT = (this.seenZ === z ? this.seenT || 0 : 0) + dt * h) > 0.55) { this.known.add(z); this.fire('learn', k, z, loved); } this.seenZ = z;
      if (loved && (this.strokeFx -= dt * h) < 0) { this.strokeFx = 0.42 - Math.min(0.2, P.joy * 0.16); this.fire('heart', k, hit.point); }
    } else { P.anger = Math.max(0, P.anger - dt * 0.16); P.joy = Math.max(0, P.joy - dt * (this.idle > 3 ? 0.05 : 0.012)); }
    if (P.joy >= 1 && this.joyMark < 1) { this.joyMark = 1; this.gain(4); this.fire('bliss', k); } if (P.joy < 0.5) this.joyMark = 0;
    const ok = P.anger < 0.45; k.purrTo = ok ? clamp(P.joy * 1.5 + this.heatS * 0.25) : 0; k.happy = Math.max(k.happy || 0, P.joy * 0.8); const headish = ['head', 'cheek', 'chin', 'neck'].includes(P.zone), h = this.heatS;
    if (stroke) { const s = P.side; k.rig.leanTo.set(ok ? (headish ? s * 1.1 : s * 0.5) * h : -s * h, ok ? (P.zone === 'chin' ? -1.1 : P.zone === 'head' ? 0.45 : 0) * h : 0, ok && P.zone === 'cheek' ? -s * 0.9 * h : 0); k.rig.press = P.zone === 'back' || P.zone === 'head' ? h : 0; } else { k.rig.leanTo.multiplyScalar(Math.exp(-4 * dt)); k.rig.press *= Math.exp(-6 * dt); }
    k.rig.squint = damp(k.rig.squint || 0, ok ? clamp((headish ? h * 0.85 : h * 0.4) + P.joy * 0.3, 0, 0.95) : 0, 6, dt);
    const u = k.model.uniforms, uw = u.uPet.value; if (stroke) { uw.set(hit.rest.x, hit.rest.y, hit.rest.z, damp(uw.w, 1, 14, dt)); a.copy(dir).addScaledVector(hit.normal, -dir.dot(hit.normal)); if (a.lengthSq() > 1e-4) u.uPetDir.value.lerp(toRest(k, hit.bone, a.normalize()), 1 - Math.exp(-14 * dt)); } else uw.w = damp(uw.w, 0, 3.5, dt);
    this.hit = hit; this.stroking = !!stroke; this.pose(dt, hit, stroke, ptr);
  }
  gain(v) { this.xp += v; this.fire('xp', this.cat, v); }
  pose(dt, hit, stroke, ptr) { // hand on the coat, fingers along the stroke, arm toward the visitor
    const { root, arm } = this.glove, k = this.cat, cam = this.player.cam, clapping = this.clap > 0; if (clapping) return this.highFive(dt);
    this.away = Math.max(0, (this.away || 0) - dt); const show = !!hit && !this.away && (ptr.type === 'mouse' || ptr.down); this.handK = damp(this.handK, show ? 1 : 0, show ? 16 : 9, dt); if (!show && this.handK < 0.03) { root.visible = false; this.placed = false; return; } root.visible = true; if (!hit) { root.scale.setScalar(0.9 * this.handK); return; }
    this.press = damp(this.press, stroke ? 1 : 0, 14, dt); const fur = (k.b.fur?.len ?? 0.01) * 1.35 * (k.b.scale || 1), lift = fur * lerp(0.95, 0.42, this.press) + lerp(0.034, 0.003, this.press); a.copy(hit.point).addScaledVector(hit.normal, lift);
    b.set(0, 1, 0).applyQuaternion(cam.quaternion); c.copy(hit.normal); const fwd = V().copy(b).multiplyScalar(0.75).addScaledVector(dir, stroke ? 0.35 : 0); q.copy(cam.quaternion); const right = V().set(1, 0, 0).applyQuaternion(q); fwd.addScaledVector(right, -0.45).addScaledVector(c, -fwd.dot(c)); if (fwd.lengthSq() < 1e-3) fwd.copy(right).negate(); fwd.normalize();
    const x = V().crossVectors(c, fwd).normalize(); mat.makeBasis(x, c, fwd); q.setFromRotationMatrix(mat); const kk = this.placed ? 1 - Math.exp(-(stroke ? 22 : 16) * dt) : 1; this.placed = true; root.position.lerp(a, kk); root.quaternion.slerp(q, kk); root.scale.setScalar(lerp(0.7, 0.95, this.handK));
    this.aim(arm, root);
  }
  aim(arm, root, side = 1) { const cam = this.player.cam; b.set(0.34 * side, -0.62, 0.1).applyQuaternion(cam.quaternion).add(cam.position); root.updateMatrixWorld(); root.worldToLocal(b).sub(arm.position).normalize(); b.lerp(c.set(0, 0.25, -1), 0.45).normalize(); arm.quaternion.setFromUnitVectors(c.set(0, 0, -1), b); }
  trick(name) { const k = this.cat; if (!k) return; k.pet.trick = name; this.away = 4; if (name === 'highFive') this.clapWait = 0.4; }
  clapNow() { this.clap = 0.9; this.placed = false; }
  trickDone() { this.away = 0.35; }
  highFive(dt) { // meet the raised paw
    const { root, arm } = this.glove, k = this.cat, cam = this.player.cam; this.clap -= dt; boneWorld(k, k.rig.P[10].y > k.rig.P[13].y ? 10 : 13, a); b.copy(cam.position).sub(a).normalize(); const e = this.clap, gap = e > 0.62 ? (e - 0.62) * 0.5 : e < 0.3 ? (0.3 - e) * 0.4 : 0; const right = V().set(1, 0, 0).applyQuaternion(cam.quaternion), side = c.copy(a).sub(this.tgt).dot(right) > 0 ? 1 : -1; a.addScaledVector(b, 0.026 + gap).addScaledVector(right, side * 0.012); a.y -= 0.035; c.copy(b); const up = V().set(0, 1, 0).addScaledVector(c, -c.y).normalize(), x = V().crossVectors(c, up).normalize(); mat.makeBasis(x, c, up); root.quaternion.setFromRotationMatrix(mat); root.position.copy(a); root.scale.setScalar(0.74); root.visible = true; this.aim(arm, root, side);
  }
}
