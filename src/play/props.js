// Shared helpers for things in the visitor's hand: painted primitives and live tubes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makePartsMaterial } from '../cat/furMaterial.js';
import { probeLit } from '../world/lighting.js';

export function paint(g, color, rough = 0.8, metal = 0, emis = 0) {
  if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const n = g.attributes.position.count, C = new Float32Array(n * 3), M = new Float32Array(n * 3), c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { C.set([c.r, c.g, c.b], i * 3); M.set([rough, metal, emis], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(M, 3)); return g;
}
export const ball = (color, x, y, z, rx, ry = rx, rz = rx, rough, metal, seg = 14) => paint(new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.7)).scale(rx, ry, rz).translate(x, y, z), color, rough, metal);
export const solid = (parts, probe, dbl) => { const m = probeLit(makePartsMaterial(), probe); if (dbl) m.side = THREE.DoubleSide; const o = new THREE.Mesh(mergeGeometries(parts), m); o.frustumCulled = false; return o; };

// A tube rebuilt every frame through a list of points. colors: per-ring css colors.
export class Tube {
  constructor(n, radial, radius, colors, probe, rough = 0.6) {
    this.n = n; this.k = radial; this.r = radius; const V = n * radial, idx = [], C = new Float32Array(V * 3), M = new Float32Array(V * 3), c = new THREE.Color(); this.P = new Float32Array(V * 3); this.N = new Float32Array(V * 3);
    for (let i = 0; i < n; i++) { c.set(typeof colors === 'function' ? colors(i / (n - 1)) : colors); for (let j = 0; j < radial; j++) { const v = i * radial + j; C.set([c.r, c.g, c.b], v * 3); M[v * 3] = rough; if (i < n - 1) { const a = v, b = i * radial + (j + 1) % radial; idx.push(a, b, a + radial, b, b + radial, a + radial); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.N, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(M, 3)); g.setIndex(idx);
    const m = probeLit(makePartsMaterial(), probe); m.side = THREE.DoubleSide; this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.g = g; this.t = new THREE.Vector3(); this.u = new THREE.Vector3(); this.v = new THREE.Vector3();
  }
  set(pts) {
    const { t, u, v, n, k } = this; for (let i = 0; i < n; i++) {
      t.copy(pts[Math.min(n - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); u.set(0, 1, 0); if (Math.abs(t.y) > 0.9) u.set(1, 0, 0); v.crossVectors(t, u).normalize(); u.crossVectors(v, t); const r = typeof this.r === 'function' ? this.r(i / (n - 1)) : this.r;
      for (let j = 0; j < k; j++) { const a = j / k * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), o = (i * k + j) * 3, x = u.x * c + v.x * s, y = u.y * c + v.y * s, z = u.z * c + v.z * s; this.N[o] = x; this.N[o + 1] = y; this.N[o + 2] = z; this.P[o] = pts[i].x + x * r; this.P[o + 1] = pts[i].y + y * r; this.P[o + 2] = pts[i].z + z * r; }
    } this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  }
}
// A resting place for the hand, bottom right of the picture, in world space.
export function handSpot(cam, out, depth = 0.5, kx = 0.74, ky = 0.86) { const h = Math.tan(cam.fov * Math.PI / 360) * depth; return out.set(Math.min(0.32, h * cam.aspect * kx), -h * ky, -depth).applyQuaternion(cam.quaternion).add(cam.position); }
