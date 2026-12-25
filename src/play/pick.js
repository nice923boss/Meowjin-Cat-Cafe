// What is under the finger: a cat, a seat, or a patch of floor.
import * as THREE from 'three';
import { touchCat, rayFurniture } from './touch.js';
import { nearestOpen } from './player.js';
import { SEATS } from '../world/layout.js';

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
export function rayAt(cam, x, y) { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, cam); return ray.ray; }
export function pickCat(cafe, cam, x, y, px = 14) {
  const { origin: o, direction: d } = rayAt(cam, x, y), wall = rayFurniture(o, d), k = 2 * Math.tan(cam.fov * Math.PI / 360) / innerHeight; let best = null;
  for (const c of cafe.cats) { const dist = Math.hypot(c.x - o.x, c.y + 0.2 - o.y, c.z - o.z); if (dist > 16) continue; const h = touchCat(c, o, d, Math.min(0.16, px * k * dist)); if (!h || h.t > wall + 0.45) continue; const s = h.t + h.miss * 6; if (!best || s < best.s) best = { ...h, s }; }
  return best;
}
export function pickSeat(cam, x, y) {
  const { origin: o, direction: d } = rayAt(cam, x, y); let best = null; for (const s of SEATS) { const sx = s.x - o.x, sy = s.y - 0.72 - o.y, sz = s.z - o.z, t = sx * d.x + sy * d.y + sz * d.z, m = Math.sqrt(Math.max(0, sx * sx + sy * sy + sz * sz - t * t)); if (t > 0.4 && t < 6 && m < 0.36 && (!best || t < best.t)) best = { t, seat: s }; } return best;
}
export function pickFloor(cam, x, y) {
  const { origin: o, direction: d } = rayAt(cam, x, y); if (d.y > -0.02) return null; const t = -o.y / d.y; if (t > 14 || t > rayFurniture(o, d) + 0.6) return null; const fx = o.x + d.x * t, fz = o.z + d.z * t, n = nearestOpen(fx, fz); if (!n || Math.hypot(n[0] - fx, n[1] - fz) > 0.9) return null; return { x: fx, z: fz, open: n };
}
