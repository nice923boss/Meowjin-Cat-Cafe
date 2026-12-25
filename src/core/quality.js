// Picks a starting quality from the device, then keeps frame time in check by trading resolution and fur density.
import { clamp } from './math.js';
export function detect() {
  const q = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900, small = Math.min(screen.width, screen.height) < 600;
  const mem = navigator.deviceMemory || (touch ? 4 : 8), weak = touch && (mem < 4 || (navigator.hardwareConcurrency || 4) < 6), low = q.has('low') || weak;
  return touch ? { touch, small, low, tex: 512, dirs: low ? 28 : 40, ao: 512, env: 128, shadow: 1024, sculpt: low ? 0.5 : 0.6, shells: low ? 9 : 13, dprMax: Math.min(devicePixelRatio, low ? 1.5 : 2), dprMin: 0.8, aa: true, catShadow: false }
    : { touch, small, low, tex: 512, dirs: 72, ao: 1024, env: 256, shadow: 2048, sculpt: 0.8, shells: 18, dprMax: Math.min(devicePixelRatio, 1.75), dprMin: 0.7, aa: true, catShadow: true };
}
export class Governor { // level 1 is full quality, 0 the floor
  constructor(q, apply) { this.q = q; this.apply = apply; this.level = q.touch ? 0.6 : 0.8; this.sum = this.n = this.top = this.late = this.rest = 0; this.hold = 1.5; this.ms = 16; apply(this.level); }
  tick(ms) {
    if (ms <= 220) this.late = 0; else if (++this.late < 3) return; // one long gap is a hitch, three in a row is a device that cannot keep up
    this.hold -= ms / 1000; this.rest -= ms / 1000; this.sum += ms; this.top = Math.max(this.top, ms); if (++this.n < 30 && (this.sum < 900 || this.n < 3)) return;
    const a = (this.sum - this.top) / (this.n - 1); this.ms = a; this.sum = this.n = this.top = 0; if (this.hold > 0) return; // the single worst frame does not count
    const l = clamp(this.level + (a > 30 ? -0.22 : a > 22 ? -0.1 : a < 17.4 && a > 0 && this.rest <= 0 ? 0.1 : 0)); if (Math.abs(l - this.level) < 0.01) return;
    if (l > this.level) this.hold = 4; else { this.hold = 1; this.rest = 12; } this.level = l; this.apply(l); // every step reallocates the canvas, so do not bounce up and down
  }
}
