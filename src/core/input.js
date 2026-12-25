// Keyboard, mouse and touch folded into one small vocabulary: a walk vector, turn keys, pointers and taps.
// On a phone a thumb put down in `zone` becomes a stick right there; every other finger looks around.
import { clamp } from './math.js';

const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', KeyQ: 'tl', KeyE: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
const TAP_MS = 420, TAP_PX = 10, REACH = 46;

export class Input {
  constructor(el) {
    this.el = el; this.held = new Set(); this.stick = { x: 0, y: 0 }; this.ptr = new Map(); this.hover = null; this.on = {}; this.enabled = true; this.pinch = 0; this.thumb = null; this.zone = () => false; this.touches = 0;
    const o = { passive: false };
    el.addEventListener('pointerdown', (e) => this.down(e), o); addEventListener('pointermove', (e) => this.move(e), o); addEventListener('pointerup', (e) => this.up(e)); addEventListener('pointercancel', (e) => this.up(e, true));
    el.addEventListener('touchend', (e) => e.preventDefault(), o); // no late click: it would land on a card that the tap has just opened
    el.addEventListener('pointerleave', () => { this.hover = null; }); el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.fire('wheel', clamp(e.deltaY / 100, -2, 2)); }, o);
    el.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, o);
    // thumb on the stick plus a finger on the view looks like a pinch: the page itself must never zoom
    for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, (e) => e.preventDefault(), o); document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, o);
    // a phone may swallow a pointerup; once no finger is left on the glass nothing may stay held
    for (const t of ['touchstart', 'touchend', 'touchcancel']) addEventListener(t, (e) => { this.touches = e.touches.length; if (!this.touches) setTimeout(() => { if (!this.touches) this.lift(); }); }, { capture: true, passive: true });
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (!e.repeat) this.fire('key', e.code, e); const k = KEYS[e.code]; if (k && this.enabled) { this.held.add(k); if (e.code.startsWith('Arrow') && !e.target.closest?.('[data-panel]')) e.preventDefault(); }
    });
    addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) this.held.delete(k); }); addEventListener('blur', () => this.release());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
  }
  release() { this.held.clear(); this.ptr.clear(); this.tilt(null); this.fire('release'); }
  lift() { for (const p of [...this.ptr.values()]) if (p.type !== 'mouse') this.up({ pointerId: p.id }, true); if (this.thumb) this.tilt(null); }
  tilt(p) { // full tilt walks briskly
    this.thumb = p; const x = p ? p.x - p.x0 : 0, y = p ? p.y - p.y0 : 0, l = Math.hypot(x, y) || 1, m = clamp((l - 6) / (REACH - 6)), k = Math.min(1, REACH / l); this.stick.x = x / l * m; this.stick.y = -y / l * m; this.fire('thumb', p, x * k, y * k);
  }
  fire(n, ...a) { return this.on[n]?.(...a); }
  down(e) {
    if (e.isPrimary && e.pointerType !== 'mouse') this.lift(); // the first finger down: whatever is still held is a leftover
    if (!this.enabled) return; this.el.focus?.({ preventScroll: true }); e.preventDefault(); try { this.el.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), travel: 0, type: e.pointerType, button: e.button }; if (p.type !== 'mouse' && this.zone(p.x, p.y)) return this.tilt(p); this.ptr.set(p.id, p); this.hover = p;
    if (this.ptr.size === 2) { this.pinch = this.spread(); for (const q of this.ptr.values()) q.travel = 99; } this.fire('down', p);
  }
  move(e) {
    const s = this.thumb; if (s && s.id === e.pointerId) { s.travel += Math.hypot(e.clientX - s.x, e.clientY - s.y); s.x = e.clientX; s.y = e.clientY; return this.tilt(s); }
    const p = this.ptr.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && e.target === this.el) { this.hover = { x: e.clientX, y: e.clientY, type: 'mouse', free: true }; } else if (e.pointerType === 'mouse') this.hover = null; return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.travel += Math.hypot(dx, dy); this.hover = p;
    if (this.ptr.size === 2) { const s = this.spread(); if (this.pinch > 0) this.fire('wheel', clamp((this.pinch - s) / 60, -1, 1)); this.pinch = s; return; }
    this.fire('drag', p, dx, dy);
  }
  up(e, cancelled) {
    const s = this.thumb; if (s && s.id === e.pointerId) { this.tilt(null); if (!cancelled && s.travel < TAP_PX && performance.now() - s.t < TAP_MS) this.fire('tap', s); return; }
    const p = this.ptr.get(e.pointerId); if (!p) return; this.ptr.delete(p.id); this.fire('up', p);
    if (!cancelled && p.travel < TAP_PX && performance.now() - p.t < TAP_MS && p.button === 0) this.fire('tap', p);
    if (p.type !== 'mouse') this.hover = null; else this.hover = { x: p.x, y: p.y, type: 'mouse', free: true };
  }
  spread() { const [a, b] = [...this.ptr.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }
  axis() {
    if (this.thumb && !this.zone(this.thumb.x0, this.thumb.y0)) this.tilt(null); // the stick has been put away under the thumb
    if (!this.enabled) return { x: 0, y: 0, turn: 0, run: false }; const h = this.held, x = (h.has('r') ? 1 : 0) - (h.has('l') ? 1 : 0) + this.stick.x, y = (h.has('f') ? 1 : 0) - (h.has('b') ? 1 : 0) + this.stick.y, l = Math.hypot(x, y);
    return { x: l > 1 ? x / l : x, y: l > 1 ? y / l : y, turn: (h.has('tl') ? 1 : 0) - (h.has('tr') ? 1 : 0), run: h.has('run') };
  }
}
