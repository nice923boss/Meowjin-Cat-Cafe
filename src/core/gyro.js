// The phone as a window: its orientation in the room turns the visitor's head, the way a VR video does.
import * as THREE from 'three';
import { angDiff, D2R } from './math.js';

const eul = new THREE.Euler(), f = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), roll = new THREE.Quaternion(), flat = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2); // flat: the camera looks out of the back of the phone
// compass heading of a view; close to straight up or down the top edge of the phone decides
const heading = (q) => { const y = f.set(0, 0, -1).applyQuaternion(q).y; if (Math.hypot(f.x, f.z) < 0.25) f.set(0, 1, 0).applyQuaternion(q).multiplyScalar(y > 0 ? -1 : 1); return Math.atan2(-f.x, -f.z); };

export class Gyro {
  constructor(change) { this.change = change; this.on = false; this.jump = true; this.raw = new THREE.Quaternion(); this.q = new THREE.Quaternion(); this.yaw = this.pitch = this.angle = 0; this.read = (e) => this.event(e); }
  event(e) {
    if (e.alpha === null || e.beta === null) return; const angle = screen.orientation?.angle ?? window.orientation ?? 0; if (angle !== this.angle) { this.angle = angle; this.jump = true; }
    this.raw.setFromEuler(eul.set(e.beta * D2R, e.alpha * D2R, -e.gamma * D2R, 'YXZ')).multiply(flat).multiply(roll.setFromAxisAngle(Z, -angle * D2R));
    if (this.jump) { this.jump = false; this.q.copy(this.raw); this.yaw = heading(this.q); } if (!this.on) { this.on = true; this.change(true); }
  }
  // iOS only answers when this runs inside a tap; resolves to 'on', 'denied' or 'none'
  async start() {
    const D = window.DeviceOrientationEvent; if (!D) return 'none'; if (D.requestPermission) { try { if (await D.requestPermission() !== 'granted') return 'denied'; } catch { return 'denied'; } }
    this.jump = true; addEventListener('deviceorientation', this.read); await new Promise((ok) => setTimeout(ok, 700)); return this.on ? 'on' : 'none';
  }
  stop() { removeEventListener('deviceorientation', this.read); if (this.on) { this.on = false; this.change(false); } }
  // returns how far the phone has turned since the last frame, so dragging and scripted turns simply add to it
  update(dt) { if (!this.on) return 0; this.q.slerp(this.raw, 1 - Math.exp(-18 * dt)); this.pitch = Math.asin(Math.max(-1, Math.min(1, f.set(0, 0, -1).applyQuaternion(this.q).y))); const y = heading(this.q), d = angDiff(this.yaw, y); this.yaw = y; return d; }
}
