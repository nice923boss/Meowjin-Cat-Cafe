// The visitor's hand: a knitted cat-paw mitten, aubergine with persimmon pads.
import * as THREE from 'three';
import { ellipsoid, cone, mesh, axis } from '../cat/sdf.js';
import { makePartsMaterial } from '../cat/furMaterial.js';
import { probeLit } from '../world/lighting.js';

export function makeGlove(probe) {
  const P = (f, k, tag) => ({ f, k, tag }), toes = [[-0.033, 0.017, 0.045, 0.0165], [-0.0125, 0.0205, 0.06, 0.0185], [0.0125, 0.0205, 0.06, 0.0185], [0.033, 0.017, 0.045, 0.0165]];
  const prims = [P(ellipsoid([0, 0.02, 0.006], [0.046, 0.023, 0.05]), 0.02, 'fur'), ...toes.map(([x, y, z, r]) => P(ellipsoid([x, y, z], [r, r * 0.98, r * 1.35]), 0.009, 'fur')), P(cone([0, 0.021, -0.02], [0, 0.026, -0.075], 0.029, 0.024), 0.022, 'fur'), P(cone([0, 0.026, -0.072], [0, 0.028, -0.098], 0.031, 0.031), 0.004, 'cuff'),
    P(ellipsoid([0, 0.0015, 0.004], [0.021, 0.0055, 0.017]), 0.003, 'pad'), ...toes.map(([x, y, z, r]) => P(ellipsoid([x, y - r * 0.8, z + 0.006], [r * 0.52, 0.0055, r * 0.7]), 0.002, 'pad'))];
  const m = mesh(prims, axis(-0.062, 0.062, 0.0036, 1, 0, 1), axis(-0.012, 0.068, 0.0034, 1, 0, 1), axis(-0.115, 0.096, 0.0038, 1, 0, 1)), n = m.P.length / 3, C = new Float32Array(n * 3), M = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = m.P[i * 3], y = m.P[i * 3 + 1], z = m.P[i * 3 + 2]; let bd = 1, tag = 'fur'; for (const p of prims) { const v = p.f(x, y, z); if (v < bd) { bd = v; tag = p.tag; } }
    const rib = 0.9 + 0.1 * Math.sin(Math.atan2(y - 0.027, x) * 22); if (tag === 'pad') c.set('#ff8a5c'); else if (tag === 'cuff') { c.set(z < -0.082 && z > -0.091 ? '#ff7a3d' : '#fff1dc'); c.multiplyScalar(rib); } else c.set('#5b3a72').lerp(new THREE.Color('#7d579a'), Math.max(0, Math.min(1, (z - 0.03) / 0.05)));
    C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; M[i * 3] = tag === 'pad' ? 0.42 : 0.86;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(M, 3)); g.setIndex(m.I);
  const mat = probeLit(makePartsMaterial(), probe), hand = new THREE.Mesh(g, mat), root = new THREE.Group(); hand.frustumCulled = false; root.add(hand);
  // forearm, swung toward the visitor's shoulder
  const ag = new THREE.CylinderGeometry(0.0285, 0.05, 0.8, 20, 6, true).translate(0, 0.4, 0).rotateX(-Math.PI / 2), an = ag.attributes.position.count, ac = new Float32Array(an * 3), am = new Float32Array(an * 3); for (let i = 0; i < an; i++) { c.set('#2b1a33'); ac[i * 3] = c.r; ac[i * 3 + 1] = c.g; ac[i * 3 + 2] = c.b; am[i * 3] = 0.92; } ag.setAttribute('color', new THREE.BufferAttribute(ac, 3)); ag.setAttribute('aMat', new THREE.BufferAttribute(am, 3));
  const arm = new THREE.Mesh(ag, mat); arm.frustumCulled = false; arm.position.set(0, 0.028, -0.094); root.add(arm); root.visible = false; return { root, hand, arm };
}
