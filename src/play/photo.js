// Turns the current view into a paper print with the café stamp and the names of the cats in it.
import * as THREE from 'three';
import { catHead, paw } from '../world/decals.js';
import { fillProbe } from '../world/lighting.js';
import { boneWorld } from './touch.js';
const DISP = "'WDXL Lubrifont TC', 'Huninn', sans-serif", BODY = "'Huninn', sans-serif";
const two = (n) => String(n).padStart(2, '0');
export const today = () => { const d = new Date(); return `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}`; };

// Renders exactly what the viewfinder frame shows, at print resolution, then restores the canvas.
export function snap(cafe, w, h, f) {
  const { r, cam } = cafe, pr = r.getPixelRatio(), lv = cafe.level, c = document.createElement('canvas'); c.width = w; c.height = h;
  r.setPixelRatio(1); r.setSize(w, h, false); cam.setViewOffset(innerWidth, innerHeight, f.left, f.top, f.width, f.height); cafe.level = 1; cafe.render(); c.getContext('2d', { alpha: false }).drawImage(r.domElement, 0, 0, w, h);
  cafe.level = lv; cam.clearViewOffset(); r.setPixelRatio(pr); r.setSize(innerWidth, innerHeight); cafe.render(); return c;
}
// House portraits for the album, taken once while the shop is still closed.
export function portraits(cafe, size = 220) {
  const { r, cam } = cafe, W = innerWidth, H = innerHeight, keep = { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov, a: cam.aspect }, out = {}, head = new THREE.Vector3(); r.setPixelRatio(1); r.setSize(size, size, false); cam.aspect = 1; cam.fov = 26; cam.updateProjectionMatrix(); for (const c of cafe.cats) c.g.visible = false;
  for (const c of cafe.cats) {
    const s = { x: c.x, y: c.y, z: c.z, yaw: c.yaw, pose: c.first?.pose || 'sit' }; Object.assign(c, { x: 0, y: 0, z: 1.2, yaw: 0.32 }); c.rig.set('sit', 0); fillProbe(c.probe, 0, 0.3, 1.2, 1); c.g.visible = true; c.animate(0.0001); c.animate(0.0001); c.g.updateMatrixWorld(true); boneWorld(c, 5, head); const k = c.b.scale || 1;
    cam.position.set(head.x + 0.04, head.y + 0.07, head.z + 0.74 * k); cam.lookAt(head.x, head.y - 0.012, head.z); cam.updateMatrixWorld(); c.model.fur && c.model.setShells(14); r.render(cafe.scene, cam); const o = out[c.id] = document.createElement('canvas'); o.width = o.height = size; o.getContext('2d', { alpha: false }).drawImage(r.domElement, 0, 0, size, size);
    c.g.visible = false; Object.assign(c, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, shells: 0 }); c.rig.set(s.pose, 0); fillProbe(c.probe, c.x, c.y + 0.25, c.z, 1);
  }
  for (const c of cafe.cats) { c.g.visible = true; c.animate(0.0001); } cam.position.copy(keep.p); cam.quaternion.copy(keep.q); cam.fov = keep.fov; cam.aspect = keep.a; cam.updateProjectionMatrix(); r.setSize(W, H, false); return out;
}
export async function polaroid(shot, names, place) {
  await Promise.all([document.fonts.load(`80px ${DISP}`, '喵魔人咖啡館'), document.fonts.load(`40px ${BODY}`, names + place)]).catch(() => {}); const m = 56, W = shot.width + m * 2, H = shot.height + m + 250, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#fff6ea'; g.fillRect(0, 0, W, H); g.drawImage(shot, m, m); g.strokeStyle = 'rgba(43,26,51,.16)'; g.lineWidth = 2; g.strokeRect(m, m, shot.width, shot.height); const y = m + shot.height; g.fillStyle = '#2b1a33'; g.textBaseline = 'alphabetic'; let s = 74; do { g.font = `${s}px ${BODY}`; s -= 3; } while (g.measureText(names).width > shot.width - 250 && s > 30); g.fillText(names, m + 4, y + 104); g.font = `34px ${BODY}`; g.fillStyle = '#7a6383'; g.fillText(`${today()}  ${place}`, m + 6, y + 168);
  g.save(); g.translate(W - m - 100, y + 118); g.rotate(-0.14); g.globalAlpha = 0.92; g.strokeStyle = '#e0562a'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 92, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 82, 0, 7); g.stroke(); catHead(g, 0, -20, 34, '#e0562a', { eye: '#fff6ea', pupil: '#e0562a', slit: 0.07 }); g.fillStyle = '#e0562a'; g.font = `27px ${DISP}`; g.textAlign = 'center'; g.fillText('喵魔人咖啡館', 0, 46); g.restore(); return c;
}
export function thumb(shot, x, y, s, size = 240) { const c = document.createElement('canvas'), l = Math.max(0, Math.min(shot.width - s, x - s / 2)), u = Math.max(0, Math.min(shot.height - s, y - s * 0.45)); c.width = c.height = size; c.getContext('2d').drawImage(shot, l, u, s, s, 0, 0, size, size); return c.toDataURL('image/jpeg', 0.8); }
export async function certificate(cats, heads) {
  await Promise.all([document.fonts.load(`120px ${DISP}`, '榮譽貓奴證'), document.fonts.load(`40px ${BODY}`, cats.join(''))]).catch(() => {}); const W = 1200, H = 1500, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#2b1a33'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff6ea'; g.beginPath(); g.roundRect(50, 50, W - 100, H - 100, 46); g.fill(); g.strokeStyle = '#ff7a3d'; g.lineWidth = 6; g.beginPath(); g.roundRect(78, 78, W - 156, H - 156, 30); g.stroke();
  catHead(g, W / 2, 318, 128, '#2b1a33', { eye: '#ffc94d', inner: '#ff9ab0', slit: 0.05 }); g.textAlign = 'center'; g.fillStyle = '#2b1a33'; g.font = `150px ${DISP}`; g.fillText('榮譽貓奴證', W / 2, 640); g.font = `42px ${BODY}`; g.fillStyle = '#56315f'; g.fillText('持證人已獲全店十隻貓認可', W / 2, 722); g.fillText('可隨時進店，被當成沙發使用', W / 2, 784);
  heads.forEach((h, i) => { const x = 210 + (i % 5) * 195, y = 930 + (i / 5 | 0) * 205; g.save(); g.beginPath(); g.arc(x, y, 70, 0, 7); g.clip(); g.drawImage(h, x - 70, y - 70, 140, 140); g.restore(); g.font = `32px ${BODY}`; g.fillStyle = '#2b1a33'; g.fillText(cats[i], x, y + 112); });
  g.font = `36px ${BODY}`; g.fillStyle = '#7a6383'; g.fillText(`喵魔人咖啡館  ${today()}`, W / 2, 1376); paw(g, W - 200, 1330, 44, '#ff7a3d', 0.3); paw(g, 200, 1330, 44, '#ff7a3d', -0.3); return c;
}
