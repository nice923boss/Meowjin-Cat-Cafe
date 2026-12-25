// The striped wool blanket over the visitor's knees: something for a cat to land on.
import * as THREE from 'three';
import { paint, solid } from './props.js';
import { damp } from '../core/math.js';
import { CHAIRS } from '../world/layout.js';

const BASE = '#1f7566', PALE = '#f6e4c6', WARM = '#f58a3c', NU = 34, NV = 72;
const band = (v) => { const q = (v * 4.2) % 1; return q < 0.1 || (q > 0.2 && q < 0.3) ? PALE : q > 0.1 && q < 0.2 ? WARM : BASE; };

function cloth(lap) {
  const low = lap < 0.3, half = low ? 0.37 : 0.3, long = low ? 0.74 : 0.62, hem = low ? 0.012 : lap - 0.34, P = [], C = [], c = new THREE.Color(), rgb = [];
  const at = (i, j) => {
    const u = i / NU * 2 - 1, v = j / NV, a = u * Math.PI / 2, b = Math.max(0, (v - 0.55) / 0.45) * Math.PI / 2, side = Math.pow(Math.max(0, Math.cos(a)), 0.32), front = Math.pow(Math.max(0, Math.cos(b)), 0.38), up = Math.min(side, front) * (0.75 + 0.25 * Math.max(side, front));
    const x = half * Math.sign(u) * Math.pow(Math.abs(Math.sin(a)), 0.72), z = v < 0.55 ? -0.14 + (long * 0.72 + 0.14) * v / 0.55 : long * (0.72 + 0.28 * Math.pow(Math.sin(b), 0.7)), hang = 1 - up;
    const knees = 0.02 * Math.cos(u * Math.PI * 2) * up - 0.02 * up, fold = hang * 0.014 * (Math.sin(v * 31 + u * 2) + Math.sin(u * 23 + v * 5));
    return [x + Math.sign(u) * fold, hem + (lap - 0.004 - hem) * up + knees * -1 * 0.6 - 0.012, z + fold * (v > 0.6 ? 1 : 0)];
  };
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]; c.set(band((j + 0.5) / NV)); rgb.length = 0; for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...q[k]); C.push(c.r, c.g, c.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); smoothNormals(g); const out = paint(g, BASE, 0.95); out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return out;
}
// Hard colour edges need split vertices, soft folds need shared normals.
function smoothNormals(g) {
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = (i) => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), s = sum.get(k) || [0, 0, 0]; sum.set(k, [s[0] + n.getX(i), s[1] + n.getY(i), s[2] + n.getZ(i)]); }
  for (let i = 0; i < p.count; i++) { const s = sum.get(key(i)), l = Math.hypot(...s) || 1; n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l); }
}

// The back rest of the visitor's own chair would stand between them and the cat on their lap,
// and the pad would show through the blanket, so both fold into the seat while somebody sits there.
function backRest(cafe) {
  const c = CHAIRS[1], p = cafe.world.G.props.attributes.position, hit = [];
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0.4505 && y < 0.95 && Math.hypot(p.getX(i) - c.x, p.getZ(i) - c.z) < 0.3) hit.push([i, p.getX(i), y, p.getZ(i)]); }
  return (away) => { for (const [i, x, y, z] of hit) away ? p.setXYZ(i, c.x, 0.435, c.z) : p.setXYZ(i, x, y, z); if (hit.length) { p.clearUpdateRanges(); p.addUpdateRange(hit[0][0] * 3, (hit.at(-1)[0] - hit[0][0] + 1) * 3); p.needsUpdate = true; } };
}

export class Blanket {
  constructor(cafe) { this.cafe = cafe; this.meshes = {}; this.now = null; this.k = 0; this.fold = backRest(cafe); this.folded = false; }
  update(dt, seat) {
    const chair = seat?.id === 'chair'; if (chair !== this.folded) { this.folded = chair; this.fold(chair); }
    if (seat) { const id = seat.lap < 0.3 ? 'low' : 'high'; if (!this.meshes[id]) { const m = solid([cloth(seat.lap)], this.cafe.probe, true); m.castShadow = m.receiveShadow = true; this.cafe.scene.add(m); this.cafe.world.hideForEnv.push(m); this.meshes[id] = m; } if (this.now !== this.meshes[id]) { if (this.now) this.now.visible = false; this.now = this.meshes[id]; } this.now.position.set(seat.x, 0, seat.z); this.now.rotation.y = seat.yaw + Math.PI; }
    if (!this.now) return; this.k = damp(this.k, seat ? 1 : 0, seat ? 5 : 12, dt); this.now.visible = this.k > 0.02; this.now.scale.set(0.6 + 0.4 * this.k, this.k, 0.5 + 0.5 * this.k);
  }
}
