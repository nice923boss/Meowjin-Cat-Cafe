// Picks a starting quality from the device, then keeps frame time in check by trading resolution and fur density.
import { clamp } from './math.js';
export function detect() {
  const q = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900, small = Math.min(screen.width, screen.height) < 600;
  const mem = navigator.deviceMemory || (touch ? 4 : 8), weak = touch && (mem < 4 || (navigator.hardwareConcurrency || 4) < 6), low = q.has('low') || weak;
  return touch ? { touch, small, low, tex: 512, dirs: low ? 28 : 40, ao: 512, env: 128, shadow: 1024, sculpt: low ? 0.5 : 0.6, shells: low ? 9 : 13, dprMax: Math.min(devicePixelRatio, low ? 1.5 : 2), dprMin: 0.8, aa: true, catShadow: false }
    : { touch, small, low, tex: 512, dirs: 72, ao: 1024, env: 256, shadow: 2048, sculpt: 0.8, shells: 18, dprMax: Math.min(devicePixelRatio, 1.75), dprMin: 0.7, aa: true, catShadow: true };
}
export class Governor { // level 1 is full quality, 0 the floor
  constructor(q, apply) { this.q = q; this.apply = apply; this.level = q.touch ? 0.6 : 0.8; this.sum = 0; this.n = 0; this.hold = 1.5; this.ms = 16; apply(this.level); }
  tick(ms) {
    if (ms > 220) return; this.hold -= ms / 1000; this.sum += ms; if (++this.n < 30) return; const a = this.sum / this.n; this.ms = a; this.sum = this.n = 0; if (this.hold > 0) return;
    const l = clamp(this.level + (a > 30 ? -0.22 : a > 22 ? -0.1 : a < 17.4 && a > 0 ? 0.05 : 0)); if (Math.abs(l - this.level) > 0.01) { this.hold = l > this.level ? 4 : 1; this.level = l; this.apply(l); }
  }
}
