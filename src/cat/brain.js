// A cat with a mind of its own. Behaviours are generators that yield once per frame; stronger urges interrupt weaker ones.
import * as THREE from 'three';
import { clamp, damp, angDiff } from '../core/math.js';
import { CatModel } from './catModel.js';
import { Rig } from './rig.js';
import { PERCHES, BOWLS, perch, route, findPath, nearestFree, clearLine, free, groundY } from '../world/nav.js';
import { TREE } from '../world/layout.js';

export const SCALE = 1.35;
const WALK = 0.52, TROT = 1.05, RUN = 2.7, G = 8.2;
const R = Math.random, rnd = (a, b) => a + R() * (b - a), pick = (a) => a[Math.floor(R() * a.length)], hyp = Math.hypot;
const LIE = ['loaf', 'sphinx'], POSES_AT = { nook: ['loaf', 'peek', 'sphinx'], house: ['peek', 'loaf'], roof: ['perch'], edge: ['loaf'], lap: ['loaf'] };
const NAP = { nook: ['loafSleep'], house: ['loafSleep'], roof: ['perch'], edge: ['loafSleep'], shelf: ['loafSleep', 'sleep'], lap: ['loafSleep'] };
// where a spot lies relative to the line of sight during a close-up: u runs 0..1 from the camera to the petted cat
const onLane = (L, x, z) => { const dx = L.bx - L.ax, dz = L.bz - L.az, u = clamp(((x - L.ax) * dx + (z - L.az) * dz) / (dx * dx + dz * dz), -0.15, 0.85), px = L.ax + dx * u, pz = L.az + dz * u; return { u, px, pz, gap: hyp(x - px, z - pz) }; };
export const URGE = { idle: 0, social: 1, toy: 2, lap: 2, treat: 3, pet: 4, trick: 5 };


export class Cat {
  constructor(breed, data, W) {
    this.W = W; this.b = breed; this.id = breed.id; this.model = new CatModel(data, breed); this.rig = new Rig(this.model); this.g = this.model.group; this.g.scale.setScalar(SCALE); this.g.name = breed.id;
    this.x = 0; this.y = 0; this.z = 2; this.yaw = 0; this.v = 0; this.w = 0; this.dt = 0; this.perch = null; this.air = false; this.high = false; this.lift = 0;
    this.energy = rnd(0.35, 0.95) * (1.15 - breed.lazy * 0.4); this.bond = 0; this.prio = 0; this.pending = null; this.busy = '';
    this.look = new THREE.Vector3(); this.gaze = null; this.gazeT = 0; this.senseT = R() * 0.3; this.cool = { greet: rnd(3, 12), toy: 0, treat: 0, lap: 0, mew: rnd(4, 20), shy: 0 };
    this.pet = { on: false, zone: null, heat: 0, joy: 0, anger: 0, lean: new THREE.Vector3() }; this.excite = 0; this.purr = 0; this.asleep = false; this.happy = 0;
    this.mouth = 0.235 * SCALE * (breed.scale || 1); this.gen = this.idle();
  }
  // ---- control ----
  start(gen, prio, name = '') { this.gen?.return?.(); this.gen = gen; this.prio = prio; this.busy = name; }
  urge(make, prio, name) { // ask for a behaviour; refused if something stronger is going on
    if (prio < this.prio || (prio === this.prio && prio > 0 && this.busy === name)) return false; if (this.pending && this.pending.prio > prio) return false;
    this.pending = { make, prio, name }; return true;
  }
  calm() { if (this.prio > 0) this.pending = { make: () => this.idle(), prio: 0, name: '' }; }
  update(dt) {
    this.dt = dt; for (const k in this.cool) this.cool[k] = Math.max(0, this.cool[k] - dt);
    if (this.pending && !this.air) { const p = this.pending; this.pending = null; this.start(p.make(), p.prio, p.name); }
    if (this.gen.next().done) this.start(this.idle(), 0);
    this.senseT -= dt; if (this.senseT < 0) { this.senseT = 0.22 + R() * 0.12; this.sense(); }
    if (!this.air && !this.high) this.y = damp(this.y, groundY(this.x, this.z), 14, dt);
    this.g.position.set(this.x, this.y, this.z); this.g.rotation.y = this.yaw;
    const c = this.rig.ctx; c.speed = this.v / SCALE / (this.b.scale || 1); c.turn = damp(c.turn, clamp(this.w / 3, -1, 1), 7, dt); c.mood = clamp(0.35 + this.bond * 0.13 + this.happy);
    this.happy = Math.max(0, this.happy - dt * 0.05); this.excite = Math.max(0, this.excite - dt * 0.25); this.energy = clamp(this.energy + dt * (this.asleep ? 0.012 : -0.003 - this.v * 0.004), 0.05, 1.2);
    this.purr = damp(this.purr, this.purrTo || 0, 1.5, dt); this.attend(dt);
  }
  animate(dt) { this.g.updateMatrixWorld(); this.rig.update(dt); }
  // ---- senses ----
  attend(dt) {
    this.gazeT -= dt; const p = this.W.player, d = hyp(p.x - this.x, p.z - this.z);
    if (this.gazeT < 0) {
      this.gazeT = rnd(1.2, 4.5); this.gaze = null; const T = this.W.toy, call = this.W.call; if (this.asleep) this.gaze = null;
      else if (call && call.t > 0 && d < 9) { this.gaze = call; this.gazeT = 1.5; } else if (T.on && hyp(T.x - this.x, T.z - this.z) < 5) { this.gaze = T; this.gazeT = 0.6; }
      else if (d < 5.5 && R() < 0.3 + 0.35 * this.b.social + this.bond * 0.08) { this.gaze = p; if (d < 3 && R() < 0.1 + this.bond * 0.06) this.rig.slowBlink(); }
      else if (R() < 0.45) { const o = this.W.cats.find((c) => c !== this && c.v > 0.3 && hyp(c.x - this.x, c.z - this.z) < 4.5); if (o) { this.gaze = o; this.gazeT = 1.6; } else if (R() < 0.6) { const a = this.yaw + rnd(-1, 1), l = rnd(1.5, 4); this.gaze = { x: this.x + Math.sin(a) * l, y: this.y + rnd(-0.1, 0.9), z: this.z + Math.cos(a) * l }; } }
    }
    const g = this.gaze; if (g) { this.look.set(g.x, g.look ?? (g instanceof Cat ? g.y + 0.3 : g.y), g.z); this.rig.lookAt = this.look; } else this.rig.lookAt = null;
    this.rig.pupilTo = clamp(({ day: 0.22, dusk: 0.42, night: 0.62 }[this.W.time] || 0.4) + this.excite * 0.45, 0.12, 0.95);
  }
  watch(o, t = 2) { this.gaze = o; this.gazeT = t; }
  sense() {
    const W = this.W, p = W.player, d = hyp(p.x - this.x, p.z - this.z), c = this.cool, near = Math.abs(p.z - this.z) < 9 && d < 7; if (!W.live) return;
    if (W.lane && this !== W.petting && !this.high && this.busy !== 'way' && onLane(W.lane, this.x, this.z).gap < 0.55) return void this.urge(() => this.giveWay(), URGE.treat, 'way');
    if (W.toy.on && this.prio < URGE.toy && !c.toy && d < 6.5) { const n = W.cats.filter((k) => k.busy === 'toy').length; if (n < 4 && R() < 0.16 * this.b.play * (0.5 + this.energy) * (n < 2 ? 2.2 : 1)) return void this.urge(() => this.hunt(), URGE.toy, 'toy'); }
    if (this.prio < URGE.treat && !c.treat) { const t = W.treats.find((q) => q.rest && !q.eater && (q.sniffers || 0) < 3 && hyp(q.x - this.x, q.z - this.z) < 5.5); if (t && R() < 0.22 * this.b.treat) return void this.urge(() => this.nibble(t), URGE.treat, 'treat'); if (W.holding === 'treat' && d < 3.4 && this.prio === 0 && R() < 0.1 * this.b.treat) return void this.urge(() => this.begFor(), URGE.social, 'beg'); }
    if (p.seat && !p.seat.cat && this.prio < URGE.lap && !c.lap && !W.lapWanted && near && R() < 0.03 + 0.07 * this.b.social + this.bond * 0.05) { W.lapWanted = this; if (!this.urge(() => this.lap(p.seat), URGE.lap, 'lap')) W.lapWanted = null; return; }
    if (this.prio > 0) return;
    if (this.b.social < 0.5 && this.bond < 1 && !c.shy && !this.high && d < 1.5 && p.speed > 0.5) { c.shy = 25; return void this.urge(() => this.slinkOff(), URGE.social, 'shy'); }
    if (!c.greet && !this.asleep && near && d < 4.5 && !W.petting && p.z < 6.5) { c.greet = rnd(35, 80) / (0.5 + this.b.social * 0.6 + this.bond * 0.2); if (R() < 0.35 + this.b.social * 0.35 + this.bond * 0.1) this.urge(() => this.greet(), URGE.social, 'greet'); }
    if (!c.mew && !this.asleep && d < 4) { c.mew = rnd(18, 60) / (this.b.id === 'siamese' ? 3 : 1); if (R() < 0.5) this.say(); }
  }
  say(kind = 'meow', len = 0.55) { this.rig.mew(len); this.W.voice?.(this, kind); }
  // ---- primitives ----
  pose(n, dur = 0.45, ctx) { this.rig.set(n, dur, ctx); }
  *wait(t) { while ((t -= this.dt) > 0) { this.halt(); yield; } }
  *until(fn, max = 9) { while (!fn() && (max -= this.dt) > 0) { this.halt(); yield; } }
  halt() { this.v = damp(this.v, 0, 12, this.dt); if (this.v < 0.02) this.v = 0; this.w = damp(this.w, 0, 10, this.dt); }
  occupy(p) { if (this.perch && this.perch !== p && this.perch.cat === this) this.perch.cat = null; this.perch = p; this.high = !!p && !p.flat; if (p) p.cat = this; }
  *turn(yaw, tol = 0.14, rate = 3.4) {
    let e = angDiff(this.yaw, yaw), t = 0; if (Math.abs(e) < tol) return; this.pose('walk', 0.22);
    while (Math.abs(e = angDiff(this.yaw, yaw)) > tol && t < 2.4) { t += this.dt; this.w = damp(this.w, clamp(e * 5, -rate, rate), 12, this.dt); this.yaw += this.w * this.dt; this.v = damp(this.v, 0.16, 8, this.dt); yield; }
    this.v = 0;
  }
  *face(o, tol = 0.35) { yield* this.turn(Math.atan2(o.x - this.x, o.z - this.z), tol); }
  steer(tx, tz, v) { // one frame of walking toward a point, leaning away from bodies in the way
    let dx = tx - this.x, dz = tz - this.z; const l = hyp(dx, dz) || 1; dx /= l; dz /= l;
    if (!this.high) { const push = (ox, oz, r, k) => { const ax = this.x - ox, az = this.z - oz, q = hyp(ax, az) || 1e-3; if (q < r) { const f = k * (1 - q / r) / q, side = ax * dz - az * dx > 0 ? 1 : -1; dx += ax * f + dz * f * q * side * 0.8; dz += az * f - dx * f * q * side * 0.8; } }; for (const c of this.W.cats) if (c !== this && !c.high && !c.air) push(c.x, c.z, 0.55, 1.1); const L = this.W.lane; if (L && this !== this.W.petting) { const o = onLane(L, this.x, this.z); push(o.px, o.pz, 0.75, 2.4); } if (!this.closeOk) push(this.W.player.x, this.W.player.z, 0.62, 1.5); }
    const e = angDiff(this.yaw, Math.atan2(dx, dz)), max = 3.2 + v * 1.6; this.w = damp(this.w, clamp(e * 6, -max, max), 12, this.dt); this.yaw += this.w * this.dt;
    const go = v * clamp(Math.cos(e) * 1.1 + 0.08, 0.14, 1) * (l < 0.5 && v > WALK ? 0.45 + l * 1.1 : 1); this.v = damp(this.v, go, v > 1.5 ? 5 : 6.5, this.dt);
    const s = this.v * this.dt, nx = this.x + Math.sin(this.yaw) * s, nz = this.z + Math.cos(this.yaw) * s;
    if (this.high || !free(this.x, this.z) || free(nx, nz)) { this.x = nx; this.z = nz; } else if (free(nx, this.z)) this.x = nx; else if (free(this.x, nz)) this.z = nz;
    return l;
  }
  *follow(path, v = WALK, near = 0.1) {
    this.pose('walk', 0.28); let i = path.length > 1 ? 1 : 0, best = 1e9, stuck = 0, tries = 0;
    while (i < path.length) {
      const last = i === path.length - 1, tight = !last && hyp(path[i][0] - this.x, path[i][1] - this.z) < 0.3, l = this.steer(path[i][0], path[i][1], tight ? Math.min(v, 0.9) : v); if (last ? l < near : l < 0.05 || (l < 0.24 + this.v * 0.07 && clearLine(this.x, this.z, ...path[i + 1]))) { i++; best = 1e9; stuck = 0; continue; }
      if (l < best - 0.03) { best = l; stuck = 0; } else if ((stuck += this.dt) > 1.3) { if (++tries > 2) return last && l < near + 0.3; const p = findPath(this.x, this.z, ...path[path.length - 1]); if (!p) return false; path = p; i = 1; best = 1e9; stuck = 0; }
      yield;
    } return true;
  }
  *straight(x, z, y1 = null, v = WALK) { // short unobstructed walk, height blended when crossing a walkway
    this.pose('walk', 0.25); const L = hyp(x - this.x, z - this.z) || 1, y0 = this.y; let t = 0; while (t < 6) { t += this.dt; const l = this.steer(x, z, v); if (y1 !== null) { const k = clamp(1 - l / L); this.y = y0 + (y1 - y0) * k - (L > 1.2 ? Math.sin(Math.PI * k) * 0.13 : 0); } if (l < 0.07 || (l < 0.2 && t > 3)) break; yield; }
  }
  *jump(x, y, z, p = null, quick = false) {
    if (p && p.cat && p.cat !== this) return false; const dx = x - this.x, dz = z - this.z, d = hyp(dx, dz); if (p) p.cat = this;
    try {
      yield* this.turn(Math.atan2(dx, dz), 0.16); this.v = 0; this.watch({ x, y, z }, 1.2); this.pose('crouch', quick ? 0.1 : 0.2); yield* this.wait(quick ? 0.16 : rnd(0.32, 0.55));
      const x0 = this.x, y0 = this.y, z0 = this.z, a0 = this.yaw, a1 = a0 + angDiff(a0, Math.atan2(dx, dz)), top = Math.max(y0, y) + 0.13 + d * 0.09, up = Math.sqrt(2 * (top - y0) / G), T = up + Math.sqrt(2 * (top - y) / G), v0 = Math.sqrt(2 * (top - y0) * G); let t = 0;
      if (this.perch && this.perch !== p && this.perch.cat === this) this.perch.cat = null; this.perch = null; this.air = true; this.pose('leap', 0.12, { k: 0 }); this.W.sfx?.('hop', this);
      while (t < T) { t = Math.min(T, t + this.dt); const k = t / T; this.x = x0 + (x - x0) * k; this.z = z0 + (z - z0) * k; this.y = y0 + v0 * t - G * t * t / 2; this.yaw = a0 + (a1 - a0) * clamp(k * 3); this.rig.ctx.k = k; this.v = 0; yield; }
      this.x = x; this.z = z; this.y = y; this.air = false; this.occupy(p); this.pose('land', 0.07); this.W.sfx?.('land', this); yield* this.wait(quick ? 0.1 : 0.2); return true;
    } finally { if (p && this.perch !== p && p.cat === this) p.cat = null; }
  }
  *leapOff() { const p = this.perch, a = p?.yaw ?? this.yaw, f = nearestFree(this.x + Math.sin(a) * 0.95, this.z + Math.cos(a) * 0.95); return yield* this.jump(f[0], groundY(...f), f[1]); }
  *go(target, v = WALK, near = 0.1) {
    const dest = target.perch; if (dest && dest === this.perch) return true; if (dest && dest.cat && dest.cat !== this) return false;
    let steps = route(this.perch ? { perch: this.perch } : this, target, this); if (!steps && this.high) { yield* this.leapOff(); steps = route(this, target, this); } if (!steps) return false;
    if (dest) dest.cat = this;
    try {
      for (let i = 0; i < steps.length; i++) {
        const s = steps[i], end = i === steps.length - 1;
        if (s.type === 'walk') { if (!(yield* this.follow(s.path, v, end ? near : 0.12))) return false; }
        else if (s.type === 'jump') { if (!(yield* this.jump(s.x, s.y, s.z, s.perch, v > 1.5))) return false; }
        else if (s.type === 'walkway') { if (s.perch.cat && s.perch.cat !== this) return false; yield* this.straight(s.x, s.z, s.y); this.occupy(s.perch); }
        else if (s.type === 'settle') { if (s.perch.cat && s.perch.cat !== this) return false; yield* this.straight(s.perch.x, s.perch.z); this.occupy(s.perch); }
        else { this.occupy(null); yield* this.straight(s.x, s.z); }
      } return true;
    } finally { if (dest && this.perch !== dest && dest.cat === this) dest.cat = null; }
  }
  *down(x, z, v = WALK, near = 0.1) { return yield* this.go({ x, z }, v, near); }
  lapTaken(p) { return p.seat?.cat && p.seat.cat !== this; } // somebody is already on the visitor's lap
  *approach(o, near, v = WALK) { // walk up to something that may keep moving
    if (this.high) { const f = nearestFree(o.x + rnd(-0.3, 0.3), o.z + rnd(-0.3, 0.3)); if (!(yield* this.go({ x: f[0], z: f[1] }, v, near))) return false; } if (this.perch) this.occupy(null);
    if (o === this.W.player && this.lapTaken(o)) near = Math.max(near, 1.8);
    let path = null, i = 1, plan = 0, t = 0; this.pose('walk', 0.25);
    while ((t += this.dt) < 14) {
      const d = hyp(o.x - this.x, o.z - this.z); if (d < near) return true; plan -= this.dt;
      if (clearLine(this.x, this.z, o.x, o.z)) { path = null; this.steer(o.x, o.z, v); } else { if (!path || plan < 0) { path = findPath(this.x, this.z, o.x, o.z); i = 1; plan = 0.7; if (!path) return false; } const q = path[Math.min(i, path.length - 1)], l = this.steer(q[0], q[1], v); if (l < 0.18) { if (i >= path.length - 1) return hyp(o.x - this.x, o.z - this.z) < near + 0.5; i++; } }
      yield;
    } return false;
  }
  // ---- everyday life ----
  *idle() {
    this.closeOk = false; this.purrTo = 0; this.asleep = false; this.rig.squint = 0;
    if (this.first) { const f = this.first; this.first = null; yield* this.settle(f.pose, f.t || rnd(12, 30)); }
    for (;;) { this.asleep = false; this.closeOk = false; this.rig.squint = 0; yield* this.choose(); yield* this.wait(rnd(0.2, 1.2)); }
  }
  *settle(pose, t, dur = 0.6) { this.pose(pose, dur); this.asleep = pose === 'sleep' || pose === 'loafSleep'; yield* this.wait(t); this.asleep = false; }
  choose() {
    const b = this.b, e = this.energy, night = this.W.time === 'night' ? 1.4 : 1, p = this.perch, w = [];
    const opt = (k, gen) => { if (k > 0) w.push([k, gen]); };
    opt((1.25 - e) * (0.6 + b.lazy) * 1.5 * night, () => this.nap()); opt(0.75, () => this.lounge()); opt(p ? 0.5 : 0.3, () => this.wash()); opt(0.5 + b.play * 0.25, () => this.wander());
    opt(0.16 + e * 0.12, () => this.scratchPost()); opt(0.14 * b.treat, () => this.drink()); opt((e - 0.35) * b.play * 0.55, () => this.chase()); opt(b.climber ? 0.9 : 0.16 * b.play, () => this.climb());
    opt(0.22, () => this.window()); opt(b.boss ? 0.8 : 0, () => this.patrol()); opt(b.id === 'sphynx' ? 0.7 : 0.1, () => this.warmUp()); opt(this.bond >= 3 && this.W.live ? 0.7 : 0, () => this.accompany());
    let s = w.reduce((a, q) => a + q[0], 0) * R(); for (const [k, g] of w) if ((s -= k) <= 0) return g(); return this.lounge();
  }
  freePerch(fn) { const l = PERCHES.filter((p) => !p.cat && p !== this.perch && !p.off && fn(p)).map((p) => [hyp(p.x - this.x, p.z - this.z) + p.y + R() * 5, p]).sort((a, b) => a[0] - b[0]); return l.length ? pick(l.slice(0, 4))[1] : null; }
  *to(p, v) { if (!p) return false; const ok = yield* this.go({ perch: p }, v); if (ok) yield* this.turn(p.yaw + (p.kind === 'nook' || p.kind === 'house' ? 0 : rnd(-0.35, 0.35)), 0.1); return ok; }
  *nap() {
    if (!this.perch || this.perch.kind === 'out' || R() < 0.4) yield* this.to(this.freePerch((p) => ['nook', 'house', 'soft', 'plate', 'bench', 'warm', 'shelf', 'round'].includes(p.kind) && p.kind !== 'out'));
    const k = this.perch?.kind, soft = !k || ['soft', 'warm', 'bench'].includes(k); if (soft && R() < 0.3) { yield* this.settle('knead', rnd(3, 6)); }
    yield* this.settle(k === 'nook' ? 'loaf' : pick(LIE), rnd(4, 9)); if (!k || k !== 'nook') if (R() < 0.35) yield* this.settle('yawn', 2.1);
    yield* this.settle(pick(NAP[k] || (soft ? ['sleep', 'sleep', 'side', 'loafSleep'] : ['sleep', 'loafSleep'])), rnd(25, 70), 1.2);
    if (k !== 'nook' && k !== 'house' && k !== 'edge') yield* this.settle('stretch', 2.9, 0.4);
  }
  *lounge() { if (!this.perch || R() < 0.6) yield* this.to(this.freePerch((p) => p.kind !== 'out')); const k = this.perch?.kind; yield* this.settle(pick(POSES_AT[k] || ['sit', 'sit', 'loaf', 'sphinx']), rnd(8, 20)); if (R() < 0.4 && !POSES_AT[k]) yield* this.settle(pick(['groomPaw', 'sphinx', 'loaf']), rnd(5, 9)); }
  *wash() { if (['nook', 'house', 'roof', 'edge'].includes(this.perch?.kind)) return yield* this.lounge(); this.pose('sit'); yield* this.wait(0.7); yield* this.settle('groomPaw', rnd(6, 13)); if (R() < 0.35 && !this.high) yield* this.settle('scratch', rnd(1.4, 2.6)); yield* this.settle('sit', rnd(1, 4)); }
  *wander() { for (let i = 0; i < 1 + R() * 2; i++) { const f = nearestFree(rnd(-5.8, 5.6), rnd(-2.6, 3.9)); if (!(yield* this.down(f[0], f[1], R() < 0.25 * this.b.play ? TROT : WALK))) break; if (R() < 0.5) { this.pose('stand'); this.watch({ x: this.x + Math.sin(this.yaw) * 0.4, y: 0.02, z: this.z + Math.cos(this.yaw) * 0.4 }, 1.3); yield* this.wait(1.4); } } yield* this.settle(pick(['sit', 'sit', 'stand', 'stretch']), rnd(2.4, 6)); }
  *scratchPost() { const a = rnd(-1.2, 2.6) + (R() < 0.5 ? 1.2 : 0), q = 0.82, f = nearestFree(TREE.x + Math.sin(a) * q, TREE.z + Math.cos(a) * q); if (!(yield* this.down(f[0], f[1]))) return; yield* this.turn(Math.atan2(TREE.x - this.x, TREE.z - this.z), 0.08); yield* this.straight(TREE.x + Math.sin(a) * 0.63, TREE.z + Math.cos(a) * 0.63); this.v = 0; yield* this.settle('reach', rnd(2.5, 4.5), 0.5); this.pose('stand', 0.4); yield* this.wait(0.5); yield* this.down(f[0], f[1]); yield* this.settle('stretch', 2.9); }
  *drink() { const i = R() < 0.5 ? 0 : 1, [bx, bz] = BOWLS[i]; if (this.W.cats.some((c) => c !== this && c.bowl === i)) return; this.bowl = i; try { if (!(yield* this.down(bx + 0.6, bz + 0.05))) return; yield* this.face({ x: bx, z: bz }, 0.07); yield* this.straight(bx + this.mouth + 0.02, bz); yield* this.settle('eat', rnd(5, 10), 0.5); yield* this.settle('sit', rnd(1.5, 4)); } finally { this.bowl = -1; } }
  *chase() {
    const o = this.W.cats.filter((c) => c !== this && c.prio === 0 && !c.asleep && !c.high && hyp(c.x - this.x, c.z - this.z) < 6).sort((a, b) => b.b.play - a.b.play)[0]; if (!o || this.high) return yield* this.wander();
    this.excite = 1; this.watch(o, 2); yield* this.face(o); yield* this.settle('crouch', rnd(0.9, 1.6), 0.25); if (o.prio > 0 || o.high) return; o.urge(() => o.flee(this), URGE.social, 'flee');
    for (let i = 0; i < 3; i++) { if (!(yield* this.approach(o, 0.42, i ? 1.9 : RUN)) || o.high) break; this.pose('swat', 0.12, { side: R() < 0.5 ? 1 : -1, restart: true }); this.watch(o, 1); yield* this.wait(0.7); if (R() < 0.4) break; } yield* this.settle('sit', rnd(1.5, 4)); if (R() < 0.6) yield* this.wash();
  }
  *flee(o) { this.excite = 1; this.watch(o, 1); if (R() < 0.35) { const p = this.freePerch((q) => q.floor && q.y > 0.3 && q.y < 1.4); if (p) { yield* this.go({ perch: p }, RUN); yield* this.face(o); yield* this.settle('perch', rnd(2, 5)); return; } } for (let i = 0; i < 3; i++) { const a = Math.atan2(this.x - o.x, this.z - o.z) + rnd(-0.9, 0.9), f = nearestFree(clamp(this.x + Math.sin(a) * 2.6, -5.8, 5.6), clamp(this.z + Math.cos(a) * 2.6, -2.8, 3.9)); yield* this.go({ x: f[0], z: f[1] }, RUN); } yield* this.face(o); yield* this.settle('sit', rnd(1, 3)); }
  *climb() { const p = this.freePerch((q) => q.kind === 'plate' || q.kind === 'shelf' || q.kind === 'roof' || q.top || (q.kind === 'top' && q.y > 1.6)); if (yield* this.to(p, TROT)) { yield* this.settle(p.kind === 'roof' ? 'perch' : pick(['perch', 'sit', 'sphinx']), rnd(10, 26)); if (R() < 0.4 && p.kind !== 'roof') yield* this.settle('groomPaw', rnd(5, 9)); } }
  *window() { if (yield* this.to(this.freePerch((p) => p.sill))) { yield* this.turn(rnd(-0.4, 0.4), 0.1); this.watch({ x: this.x + rnd(-2, 2), y: 0.9, z: 9 }, 6); yield* this.settle(pick(['perch', 'sit', 'loaf']), rnd(12, 28)); } }
  *warmUp() { if (yield* this.to(perch('hearth').cat ? this.freePerch((p) => p.kind === 'round' || p.id === 'sofa0') : perch('hearth'))) { yield* this.settle(pick(['sphinx', 'loaf']), rnd(6, 12)); yield* this.settle(pick(['side', 'sleep', 'belly']), rnd(14, 34), 1); } }
  *patrol() { for (const id of [pick(['mat', 'bar1', 'console']), pick(['hearth', 'cab1', 'sofaBack', 'plate0'])]) { const p = perch(id); if (p.cat && p.cat !== this) continue; if (yield* this.to(p)) yield* this.settle(p.kind === 'edge' ? 'loaf' : 'boss', rnd(8, 18)); } }
  *accompany() { let t = rnd(16, 34); const p = this.W.player; while (t > 0) { t -= this.dt; const d = hyp(p.x - this.x, p.z - this.z); if (p.z > 5.6 || this.W.petting) return; if (d > 1.5) { if (!(yield* this.approach(p, 1.0, d > 3 ? 1.6 : TROT))) return; } else { yield* this.face(p, 0.5); this.pose('sit'); this.watch(p, 2); const w = 1.2; t -= w; yield* this.wait(w); } } }
  // ---- company ----
  inView(p, slot) { // a free spot about a metre and a half ahead of the visitor, fanned out by slot
    for (const r of [1.6, 1.3, 2, 1]) for (const e of [0, 0.25, -0.25]) { const a = p.yaw + [0, 0.42, -0.42][slot % 3] + e, x = p.x - Math.sin(a) * r, z = p.z - Math.cos(a) * r; if (free(x, z) && clearLine(p.x, p.z, x, z)) return [x, z]; } return null;
  }
  *greet(slot = null) { // slot: a place in front of a visitor who called
    const p = this.W.player; this.happy = 0.6; this.watch(p, 5); if (this.high && this.y > 1.2 && R() < 0.6) { this.say(); this.rig.slowBlink(); yield* this.wait(2.5); return; }
    if (this.high) this.pose('stand'); this.say(this.b.id === 'mainecoon' ? 'chirp' : 'meow'); yield* this.wait(0.6); const spot = slot === null ? null : this.inView(p, slot); if (!(yield* (spot ? this.go({ x: spot[0], z: spot[1] }, TROT) : this.approach(p, 0.8, WALK * 1.25)))) return;
    if (slot === null && !this.lapTaken(p) && R() < 0.25 + this.b.social * 0.35 + this.bond * 0.08) { // rub around the visitor's ankles
      this.closeOk = true; let a = Math.atan2(this.x - p.x, this.z - p.z), k = R() < 0.5 ? 1 : -1, sum = 0; this.purrTo = 0.5; this.pose('walk', 0.3);
      while (sum < 5.2) { const da = this.dt * 1.05; a += da * k; sum += da; const f = [p.x + Math.sin(a + 0.35 * k) * 0.5, p.z + Math.cos(a + 0.35 * k) * 0.5]; if (!free(...f) || p.speed > 0.7) break; this.steer(f[0], f[1], WALK); yield; } this.closeOk = false;
    }
    yield* this.face(p, 0.3); this.watch(p, 6); if (this.bond >= 2 && R() < 0.35) yield* this.settle('belly', rnd(4, 8), 0.8); else { this.pose(R() < 0.3 ? 'tailUp' : this.b.boss ? 'boss' : 'sit'); yield* this.wait(rnd(1, 2)); if (R() < 0.5) this.say(); else this.rig.slowBlink(); yield* this.wait(rnd(2.5, 6)); } this.purrTo = 0;
  }
  *giveWay() { // step out of the picture while somebody else is being petted, then watch from the side
    const L = this.W.lane; if (!L) return; const o = onLane(L, this.x, this.z), dx = L.bx - L.ax, dz = L.bz - L.az, l = hyp(dx, dz) || 1, side = (this.x - L.ax) * dz - (this.z - L.az) * dx > 0 ? 1 : -1; let spot = null;
    for (const s of [side, -side]) for (const r of [0.95, 1.25, 1.6]) for (const u of [0, 0.35, -0.35]) { if (spot) break; const x = o.px + dz / l * r * s + dx * u, z = o.pz - dx / l * r * s + dz * u; if (free(x, z) && clearLine(this.x, this.z, x, z) && onLane(L, x, z).gap > 0.8) spot = { x, z }; }
    if (!spot) return; yield* this.go(spot, TROT); if (this.W.petting) { this.watch(this.W.petting, 4); yield* this.face(this.W.petting, 0.6); yield* this.settle('sit', rnd(3, 7)); }
  }
  *slinkOff() { this.watch(this.W.player, 1); const p = this.freePerch((q) => q.kind === 'nook' || q.kind === 'house'); if (yield* this.to(p, TROT)) { this.watch(this.W.player, 6); yield* this.settle('peek', rnd(12, 24)); } }
  *lap(seat) {
    const P = this.W.player, L = seat.perch; try {
      this.happy = 1; this.watch(P, 3); if (!(yield* this.go({ perch: L }, TROT)) || P.seat !== seat || (this.W.lapWanted && this.W.lapWanted !== this)) return; seat.cat = this; this.cool.lap = 90; this.purrTo = 0.8; this.watch(P, 3); yield* this.turn(L.yaw + Math.PI + 0.3, 0.2); this.say('chirp'); this.W.onLap?.(this); for (const c of this.W.cats) if (c !== this && !c.high && hyp(c.x - this.x, c.z - this.z) < 1.1) c.urge(() => c.wander(), URGE.social, 'move');
      yield* this.lapPart(P, seat, 'knead', rnd(4, 7)); yield* this.turn(L.yaw + (R() < 0.5 ? 1.5 : -1.5), 0.15); while (P.seat === seat) { yield* this.lapPart(P, seat, 'loaf', rnd(8, 16)); if (R() < 0.6) { this.asleep = true; yield* this.lapPart(P, seat, 'loafSleep', rnd(10, 25)); this.asleep = false; } }
    } finally { this.purrTo = 0; this.asleep = false; if (seat.cat === this) seat.cat = null; if (this.W.lapWanted === this) this.W.lapWanted = null; }
  }
  *lapPart(P, seat, pose, t) { this.pose(pose, 0.7); while (P.seat === seat && (t -= this.dt) > 0) { this.halt(); yield; } }
  // ---- treats ----
  *begFor() { const p = this.W.player; if (this.high && this.y > 1.3) { this.watch(p, 3); yield* this.wait(3); return; } if (!(yield* this.approach(p, 0.95, TROT))) return; yield* this.face(p, 0.2); let t = rnd(5, 10); this.pose(R() < 0.65 ? 'beg' : 'sit'); this.watch(p, t); if (R() < 0.6) this.say(); while (t > 0 && this.W.holding === 'treat') { t -= this.dt; this.halt(); yield; } }
  *nibble(t) {
    t.sniffers = (t.sniffers || 0) + 1; this.excite = 1; this.watch(t, 3); try {
      if (!(yield* this.approach(t, this.mouth + 0.22, 1.7)) || t.gone) { this.cool.treat = 3; return; } yield* this.face(t, 0.09);
      if (t.eater || t.gone) { this.pose('sit'); this.watch(this.W.player, 4); this.say(); yield* this.wait(rnd(2, 4)); this.cool.treat = 2; return; }
      t.eater = this; const d = hyp(t.x - this.x, t.z - this.z), k = (d - this.mouth) / d; if (Math.abs(d - this.mouth) > 0.03 && k > 0) yield* this.straight(this.x + (t.x - this.x) * k, this.z + (t.z - this.z) * k); this.v = 0; this.pose('eat', 0.35); let e = 2.4; this.W.sfx?.('crunch', this); while (e > 0) { e -= this.dt; t.left = clamp(e / 2.4); this.halt(); yield; }
      t.gone = true; this.W.onEaten?.(this, t); this.happy = 1; this.pose('sit', 0.4); this.watch(this.W.player, 3); this.rig.slowBlink(); yield* this.wait(1.8); this.cool.treat = 1.5;
    } finally { t.sniffers--; if (t.eater === this && !t.gone) t.eater = null; }
  }
  // ---- the feather wand ----
  *hunt() {
    const T = this.W.toy; let bored = 0, limit = 9 + this.b.play * 14; this.excite = 1.4; this.watch(T, 1);
    const hit = (r) => hyp(T.x - this.x, T.z - this.z) < r && T.on;
    while (T.on && (bored += this.dt) < limit) {
      this.watch(T, 0.6); this.excite = 1.3; const d = hyp(T.x - this.x, T.z - this.z), h = T.y - this.y;
      if (T.held && T.held !== this) { yield* this.face(T, 0.4); this.pose('sit'); yield* this.wait(0.4); bored += 0.6; continue; }
      if (this.high && (d > 0.85 || h < -0.35)) { const f = nearestFree(T.x, T.z); if (!(yield* this.go({ x: f[0], z: f[1] }, RUN, 0.9))) { yield* this.wait(1); bored += 2; } continue; }
      if (d > 2.4) { if (!(yield* this.approach(T, 1.7, T.speed > 1 ? RUN : 1.7))) { yield* this.wait(0.6); bored += 1.5; } continue; }
      yield* this.face(T, 0.22); const d2 = hyp(T.x - this.x, T.z - this.z), h2 = T.y - this.y;
      if (d2 > 0.72) { // stalk, wiggle, pounce
        this.pose('crouch', 0.2); let w = rnd(0.5, 1.1) + (T.speed < 0.25 ? 0.4 : 0); while (w > 0 && T.on) { w -= this.dt; const e = angDiff(this.yaw, Math.atan2(T.x - this.x, T.z - this.z)); this.yaw += clamp(e, -1, 1) * this.dt * 4; this.halt(); yield; } if (!T.on) break;
        const l = hyp(T.x - this.x, T.z - this.z); if (l > 2.6) continue; const k = clamp((l - 0.12) / l), f = [this.x + (T.x + T.vx * 0.25 - this.x) * k, this.z + (T.z + T.vz * 0.25 - this.z) * k]; if (!free(...f) || !clearLine(this.x, this.z, ...f)) { yield* this.approach(T, 0.6, TROT); continue; }
        yield* this.jump(f[0], groundY(...f), f[1], null, true); if (T.y - this.y < 0.75 && hit(0.5)) { this.pose('swat', 0.1, { side: R() < 0.5 ? 1 : -1, restart: true }); if (this.W.onCatch?.(this)) { this.pose('sphinx', 0.25); yield* this.until(() => T.held !== this, 2.2); bored += 1; } } continue;
      }
      if (h2 > 0.5 && h2 < 1.25) { this.pose('reach', 0.28); let w = rnd(0.9, 1.7); while (w > 0 && T.on && hyp(T.x - this.x, T.z - this.z) < 0.8) { w -= this.dt; const e = angDiff(this.yaw, Math.atan2(T.x - this.x, T.z - this.z)); this.yaw += clamp(e, -1, 1) * this.dt * 4; this.halt(); if (w < 0.6 && T.y - this.y < 0.95 && hit(0.42) && this.W.onCatch?.(this)) { this.pose('sphinx', 0.3); yield* this.until(() => T.held !== this, 2.2); break; } yield; } }
      else if (h2 <= 0.5) { this.pose('swat', 0.15, { side: angDiff(this.yaw, Math.atan2(T.x - this.x, T.z - this.z)) > 0 ? 1 : -1, restart: true }); yield* this.wait(0.55); if (hit(0.62)) this.W.onSwat?.(this); if (hit(0.5) && R() < 0.45 && this.W.onCatch?.(this)) { this.pose('sphinx', 0.25); yield* this.until(() => T.held !== this, 2.2); } }
      else { this.pose('sit', 0.3); yield* this.wait(0.5); }
    }
    this.cool.toy = rnd(5, 11); this.pose('sit'); yield* this.wait(rnd(1, 2)); if (R() < 0.5) yield* this.wash();
  }
  // ---- being petted: petting.js feeds this.pet ----
  *petted() {
    const q = this.pet, P = this.W.player, k = this.perch?.kind, tight = ['nook', 'house', 'shelf', 'edge', 'roof', 'lap'].includes(k); this.closeOk = true; this.asleep = false; this.v = 0; this.watch(P, 3);
    const poseNow = this.rig.name, lying = ['loaf', 'sphinx', 'loafSleep', 'sleep', 'side', 'peek', 'belly', 'knead'].includes(poseNow); try {
      if (!tight && !lying) yield* this.face(P, 0.5); let cur = lying ? (['sleep', 'loafSleep', 'peek'].includes(poseNow) ? 'loaf' : poseNow) : this.b.boss ? 'boss' : 'sit', hold = 0; this.pose(cur, 0.6);
      while (q.on) {
        hold -= this.dt; let want = cur; this.watch(P, 1); const roll = !tight && (this.b.love.includes('belly') || this.bond >= 3);
        if (q.anger > 1) { q.anger = 0.35; this.pose(tight ? 'annoyed' : 'swat', 0.12, { side: q.side || 1, restart: true }); this.W.onHiss?.(this); this.excite = 1; yield* this.wait(1); this.pose('annoyed', 0.3); cur = 'annoyed'; hold = 1.6; continue; }
        if (hold <= 0) {
          if (q.trick) { const t = q.trick; q.trick = null; yield* this.trick(t); cur = 'sit'; this.pose(cur); hold = 1; continue; }
          if (q.heat > 0.15) { if (q.zone === 'belly' && roll) want = 'belly'; else if (q.joy > 0.8 && roll && this.b.love.includes('belly')) want = 'belly'; else if (['back', 'tail'].includes(q.zone) && !tight && !['belly', 'side'].includes(cur)) want = q.joy > 0.3 ? 'tailUp' : cur; else if (q.joy > 0.9 && !tight && cur === 'sit' && R() < 0.01) want = 'loaf'; else if (cur === 'annoyed') want = 'sit'; } else if (cur === 'tailUp' || cur === 'annoyed') want = this.b.boss ? 'boss' : 'sit';
          if (want !== cur) { cur = want; hold = want === 'belly' ? 4 : 1.6; this.pose(cur, 0.7); }
        }
        this.halt(); yield;
      }
      this.happy = 1; this.watch(P, 3); this.rig.slowBlink(); yield* this.wait(1.6);
    } finally { this.closeOk = false; this.rig.leanTo.set(0, 0, 0); this.rig.press = 0; this.rig.squint = 0; this.purrTo = 0; }
  }
  *trick(t) {
    const P = this.W.player; this.excite = 0.8; if (t === 'spin') { for (let a = 0; a < Math.PI * 2; a += this.dt * 5) { this.pose('spin', 0.2); this.yaw += this.dt * 5; yield; } yield* this.face(P, 0.2); } else { yield* this.face(P, 0.15); this.watch(P, 4); if (t === 'highFive') { this.pose(t, 0.35); yield* this.wait(0.75); this.W.onTrick?.(this, t); yield* this.wait(1.2); return; } yield* this.settle(t, t === 'yawn' ? 2.2 : 2.8, 0.35); } this.W.onTrick?.(this, t);
  }
}

