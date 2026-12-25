// The living café: world, cats, visitor and the shared state that cats sense.
import * as THREE from 'three';
import { buildWorld } from './world/world.js';
import { makeProbe, fillProbe, probeLit } from './world/lighting.js';
import { BREEDS } from './cat/breeds.js';
import { sculptAll } from './cat/sculptPool.js';
import { Cat, SCALE } from './cat/brain.js';
import { perch, groundY } from './world/nav.js';
import { clamp } from './core/math.js';

// opening tableau: where everybody is when the visitor arrives
const START = { siamese: ['mat', 'sit', 40], golden: ['benchR0', 'sit', 40], ragdoll: ['cush1', 'loaf', 40], persian: ['sofa1', 'loaf', 45], mainecoon: ['benchL2', 'sit', 40], bengal: ['plate1', 'perch', 25], sphynx: ['hearth', 'sphinx', 40], russian: ['nook1', 'peek', 45], abyssinian: ['plate5', 'perch', 30], bombay: ['bar1', 'boss', 45] };
const sphere = new THREE.Sphere(), frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

function blobShadows(n) {
  const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv);
  const k = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aK', k);
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: 'attribute float aK; varying vec2 vU; varying float vK; void main(){ vU = uv * 2.0 - 1.0; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vU; varying float vK; void main(){ float d = dot(vU, vU); float a = exp(-d * 3.4) * smoothstep(1.0, 0.55, d); gl_FragColor = vec4(0.07, 0.035, 0.08, a * vK); }' }), n);
  m.frustumCulled = false; m.renderOrder = 1; return { m, k };
}

export class Cafe {
  constructor(r, q) {
    this.r = r; this.q = q; this.scene = null; this.cam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.05, 120); this.t = 0; this.frame = 0; this.level = 1;
    this.player = { x: 0, y: 1.55, z: 12, speed: 0, seat: null, yaw: 0, pitch: 0 };
    this.cats = []; this.byId = {}; this.toy = { on: false, x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, speed: 0, held: null }; this.treats = []; this.holding = null; this.call = null; this.live = false; this.petting = null; this.lane = null; this.lapWanted = null; this.time = 'day';
    this.probe = makeProbe(); this.hooks = {};
  }
  // cats call these; the play modules subscribe
  on(name, fn) { (this.hooks[name] ||= []).push(fn); }
  emit(name, ...a) { let out; for (const f of this.hooks[name] || []) out = f(...a) ?? out; return out; }
  voice(c, kind) { this.emit('voice', c, kind); }
  sfx(n, c) { this.emit('sfx', n, c); }
  onLap(c) { this.emit('lap', c); } onEaten(c, t) { this.emit('eaten', c, t); } onCatch(c) { return this.emit('catch', c); } onSwat(c) { this.emit('swat', c); } onHiss(c) { this.emit('hiss', c); } onTrick(c, t) { this.emit('trick', c, t); }

  async build(progress = () => {}) {
    let a = 0, b = 0; const up = () => progress(a * 0.5 + b * 0.5), ids = BREEDS.map((x) => x.id);
    const sculpted = sculptAll(ids, this.q.sculpt, () => { b += 1 / ids.length; up(); });
    this.world = await buildWorld(this.r, this.q, (k) => { a = k; up(); }); this.scene = this.world.scene; const data = await sculpted;
    for (const br of BREEDS) { const c = new Cat(br, data[br.id], this); this.addCat(c); await new Promise((r) => setTimeout(r)); }
    this.blob = blobShadows(this.cats.length); this.scene.add(this.blob.m); this.world.hideForEnv.push(this.blob.m); a = b = 1; up();
  }
  addCat(c) {
    c.probe = makeProbe(); for (const k of ['skin', 'fur', 'parts', 'eyes']) if (c.model[k]) { probeLit(c.model[k].material, c.probe); if (!this.q.catShadow) c.model[k].castShadow = false; }
    const [pid, pose, t] = START[c.id], p = perch(pid); c.occupy(p); c.x = p.x; c.y = p.flat ? groundY(p.x, p.z) : p.y; c.z = p.z; c.yaw = p.yaw; c.first = { pose, t: t + Math.random() * 12 }; c.rig.set(pose, 0); fillProbe(c.probe, c.x, c.y + 0.25, c.z, 1);
    this.scene.add(c.g); this.world.hideForEnv.push(c.g); this.cats.push(c); this.byId[c.id] = c;
  }
  setTime(n) { this.time = n; this.world.setTime(n); for (const c of this.cats) fillProbe(c.probe, c.x, c.y + 0.25, c.z, 1); fillProbe(this.probe, this.player.x, 1.3, this.player.z, 1); }
  atLens(c) { // a cat that still slips past the close-up camera must not fill the whole picture
    const L = this.lane; if (!L || c === this.petting || L.ay - c.y > 0.75 || L.ay - c.y < -0.1) return false;
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), u = Math.max(-0.28, Math.min(0.32, (L.ax - c.x) * s + (L.az - c.z) * k)); return Math.hypot(L.ax - c.x - s * u, L.az - c.z - k * u) < 0.3;
  }
  think(dt) { // cat minds only: also used to fast-forward in tests
    for (const c of this.cats) c.update(dt);
    if (this.call && (this.call.t -= dt) < 0) this.call = null;
  }
  update(dt) {
    this.t += dt; this.frame++; const { cam, cats } = this; this.think(dt); cam.updateMatrixWorld(); pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(pv);
    let moving = false; const base = this.q.shells * (0.45 + 0.55 * this.level), zoom = Math.tan(31 * Math.PI / 180) / Math.tan(cam.fov * Math.PI / 360);
    cats.forEach((c, i) => {
      sphere.center.set(c.x, c.y + 0.25, c.z); sphere.radius = 0.75; const d = cam.position.distanceTo(sphere.center) / zoom, vis = frustum.intersectsSphere(sphere) && !this.atLens(c), far = d > 9; c.g.visible = vis; c.dist = d;
      if (vis) { if (!far || (this.frame + i) % 2 === 0) c.animate(far ? dt * 2 : dt); const n = d < 1.7 ? (this.q.touch ? Math.min(base, 7) : base) : d < 3.4 ? base * 0.66 : d < 6 ? base * 0.4 : base * 0.24; if (c.model.fur) { const s = Math.max(3, Math.round(n)); if (Math.abs(s - (c.shells || 0)) > 0) { c.shells = s; c.model.setShells(s); } } if (c.v > 0.05 || c.air) moving = true; }
      if ((this.frame + i * 3) % 12 === 0) fillProbe(c.probe, c.x, c.y + 0.28, c.z, 0.55);
      const lie = ['side', 'sleep', 'belly', 'loaf', 'loafSleep', 'sphinx'].includes(c.rig.name), k = c.air ? 0.25 : 0.78, w = (lie ? 0.52 : 0.36) * (c.b.scale || 1), l = (c.rig.name === 'sphinx' ? 0.98 : lie ? 0.72 : 0.74) * (c.b.scale || 1), s = Math.sin(c.yaw), q = Math.cos(c.yaw), fw = c.rig.name === 'sphinx' ? 0.09 : -0.02, gy = c.air ? (c.y > 0.5 ? c.y - 0.25 : 0) : c.y;
      m4.compose(v3.set(c.x + s * fw, gy + 0.006, c.z + q * fw), qt.setFromAxisAngle(up, c.yaw), sc.set(w, 1, l)); this.blob.m.setMatrixAt(i, m4); this.blob.k.array[i] = vis ? k : 0;
    });
    this.blob.m.instanceMatrix.needsUpdate = true; this.blob.k.needsUpdate = true;
    if (moving && this.q.catShadow && this.frame % 3 === 0) this.r.shadowMap.needsUpdate = true;
    if (this.frame % 6 === 0) fillProbe(this.probe, this.player.x, 1.3, this.player.z, 0.3);
    this.world.update(this.t, cam);
  }
  render() { this.r.render(this.scene, this.cam); }
}
export { SCALE, clamp };
