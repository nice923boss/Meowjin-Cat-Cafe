// Where does a ray meet a posed cat? Sphere tracing against the same shapes the cat was sculpted from.
import * as THREE from 'three';
import { touchField } from '../cat/sculpt.js';
import { BLOCK } from '../world/nav.js';

const o = new THREE.Vector3(), d = new THREE.Vector3(), p = new THREE.Vector3(), l = new THREE.Vector3(), n = new THREE.Vector3(), inv = new THREE.Matrix4(), q = new THREE.Quaternion(), nm = new THREE.Matrix3();
const cache = new Map();
function field(cat) {
  let f = cache.get(cat.id); if (f) return f; const t = touchField(cat.b), by = new Map(); for (const pr of t.prims) { if (!by.has(pr.bone)) by.set(pr.bone, []); by.get(pr.bone).push(pr); }
  f = { J: t.sk.J, by: [...by] }; cache.set(cat.id, f); return f;
}
const best = { d: 0, prim: null, bone: 0, x: 0, y: 0, z: 0 };
function sample(cat, f, x, y, z) {
  const { P, W } = cat.rig; best.d = 1e3;
  for (const [b, prims] of f.by) {
    const j = f.J[b]; l.set(x - P[b].x, y - P[b].y, z - P[b].z).applyQuaternion(q.copy(W[b]).invert()); const lx = l.x + j[0], ly = l.y + j[1], lz = l.z + j[2];
    for (const pr of prims) { const v = pr.f(lx, ly, lz); if (v < best.d) { best.d = v; best.prim = pr; best.bone = b; best.x = lx; best.y = ly; best.z = lz; } }
  }
  return best.d;
}
// ray: world origin and direction. grow: finger tolerance in metres. Returns null or the contact.
export function touchCat(cat, ro, rd, grow = 0) {
  const g = cat.model.group; inv.copy(g.matrixWorld).invert(); o.copy(ro).applyMatrix4(inv); d.copy(rd).transformDirection(inv); const k = g.getWorldScale(p).x, f = field(cat); grow /= k;
  const c = cat.rig.P[2], oc = (o.x - c.x) * d.x + (o.y - c.y) * d.y + (o.z - c.z) * d.z, m2 = o.distanceToSquared(c) - oc * oc, R = 0.62; if (m2 > R * R) return null; let t = Math.max(0, -oc - Math.sqrt(R * R - m2)); const end = -oc + R; let near = 1e3, nt = t;
  for (let i = 0; i < 70 && t < end; i++) { const s = sample(cat, f, o.x + d.x * t, o.y + d.y * t, o.z + d.z * t); if (s < near) { near = s; nt = t; } if (s < 0.0015) break; t += Math.max(0.0015, s * 0.9); }
  if (near > Math.max(0.0015, grow)) return null; p.copy(o).addScaledVector(d, nt); const x = p.x, y = p.y, z = p.z; sample(cat, f, x, y, z); const hit = { cat, zone: best.prim.zone, bone: best.bone, rest: new THREE.Vector3(best.x, best.y, best.z), miss: near }, e = 0.003;
  n.set(sample(cat, f, x + e, y, z) - sample(cat, f, x - e, y, z), sample(cat, f, x, y + e, z) - sample(cat, f, x, y - e, z), sample(cat, f, x, y, z + e) - sample(cat, f, x, y, z - e)).normalize();
  hit.local = p.clone(); hit.normal = n.clone().transformDirection(g.matrixWorld); hit.point = p.clone().applyMatrix4(g.matrixWorld);
  l.copy(n).applyQuaternion(q.copy(cat.rig.W[hit.bone]).invert()); hit.restN = l.clone(); if (['back', 'chest'].includes(hit.zone) && l.y < -0.3) hit.zone = hit.rest.z > 0.09 && l.z > 0.35 ? 'chest' : 'belly'; hit.t = hit.point.distanceTo(ro); return hit;
}
export const boneWorld = (cat, i, out) => out.copy(cat.rig.P[i]).applyMatrix4(cat.model.group.matrixWorld);
// rest direction to world direction for a bone
export const toRest = (cat, bone, v) => { nm.setFromMatrix4(inv.copy(cat.model.group.matrixWorld).invert()); return v.applyMatrix3(nm).normalize().applyQuaternion(q.copy(cat.rig.W[bone]).invert()); };

// distance along a ray to the furniture boxes, for occlusion
export function rayFurniture(ro, rd) {
  let bestT = 1e3;
  for (const s of BLOCK) {
    if (s.h > 5) continue; const x0 = 'r' in s ? s.x - s.r * 0.8 : s.x0, x1 = 'r' in s ? s.x + s.r * 0.8 : s.x1, z0 = 'r' in s ? s.z - s.r * 0.8 : s.z0, z1 = 'r' in s ? s.z + s.r * 0.8 : s.z1; let a = 0, b = 1e3;
    for (const [oo, dd, lo, hi] of [[ro.x, rd.x, x0, x1], [ro.y, rd.y, 0, s.h], [ro.z, rd.z, z0, z1]]) { const i = 1 / (dd || 1e-9), t0 = (lo - oo) * i, t1 = (hi - oo) * i; a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1)); }
    if (a < b && a > 0 && a < bestT) bestT = a;
  }
  if (Math.abs(rd.z) > 1e-6) { const t = (5.2 - ro.z) / rd.z; if (t > 0 && t < bestT) { const x = ro.x + rd.x * t, y = ro.y + rd.y * t, door = Math.abs(x) < 0.85 && y < 2.5, win = Math.abs(x) > 1.4 && Math.abs(x) < 6.2 && y > 0.55 && y < 2.75; if (!door && !win) bestT = t; } }
  return bestT;
}
// The boxes are coarser than what is drawn (open table legs, gaps in the cat tree), so when they say no, ask the real meshes.
const sight = new THREE.Raycaster();
export function sees(cafe, from, to, slack = 0.45) {
  d.copy(to).sub(from); const dist = d.length(); d.divideScalar(dist); if (rayFurniture(from, d) > dist - slack) return true;
  sight.set(from, d); sight.far = dist - 0.12; const { shell, props, facade } = cafe.world.mesh; return !sight.intersectObjects([shell, props, facade], true).length;
}
