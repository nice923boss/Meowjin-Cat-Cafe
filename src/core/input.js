// Keyboard, mouse and touch folded into one small vocabulary: a walk vector, turn keys, pointers and taps.
import { clamp } from './math.js';

const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', KeyQ: 'tl', KeyE: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
const TAP_MS = 420, TAP_PX = 10;

export class Input {
  constructor(el) {
    this.el = el; this.held = new Set(); this.stick = { x: 0, y: 0 }; this.ptr = new Map(); this.hover = null; this.on = {}; this.enabled = true; this.pinch = 0;
    const o = { passive: false };
    el.addEventListener('pointerdown', (e) => this.down(e), o); addEventListener('pointermove', (e) => this.move(e), o); addEventListener('pointerup', (e) => this.up(e)); addEventListener('pointercancel', (e) => this.up(e, true));
    el.addEventListener('touchend', (e) => e.preventDefault(), o); // no late click: it would land on a card that the tap has just opened
    el.addEventListener('pointerleave', () => { this.hover = null; }); el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.fire('wheel', clamp(e.deltaY / 100, -2, 2)); }, o);
    for (const t of ['gesturestart', 'touchmove']) el.addEventListener(t, (e) => e.preventDefault(), o);
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (!e.repeat) this.fire('key', e.code, e); const k = KEYS[e.code]; if (k && this.enabled) { this.held.add(k); if (e.code.startsWith('Arrow') && !e.target.closest?.('[data-panel]')) e.preventDefault(); }
    });
    addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) this.held.delete(k); }); addEventListener('blur', () => this.release());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
  }
  release() { this.held.clear(); this.ptr.clear(); this.stick.x = this.stick.y = 0; this.fire('release'); }
  fire(n, ...a) { return this.on[n]?.(...a); }
  down(e) {
    if (!this.enabled) return; this.el.focus?.({ preventScroll: true }); e.preventDefault(); try { this.el.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), travel: 0, type: e.pointerType, button: e.button }; this.ptr.set(p.id, p); this.hover = p;
    if (this.ptr.size === 2) { this.pinch = this.spread(); for (const q of this.ptr.values()) q.travel = 99; } this.fire('down', p);
  }
  move(e) {
    const p = this.ptr.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && e.target === this.el) { this.hover = { x: e.clientX, y: e.clientY, type: 'mouse', free: true }; } else if (e.pointerType === 'mouse') this.hover = null; return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.travel += Math.hypot(dx, dy); this.hover = p;
    if (this.ptr.size === 2) { const s = this.spread(); if (this.pinch > 0) this.fire('wheel', clamp((this.pinch - s) / 60, -1, 1)); this.pinch = s; return; }
    this.fire('drag', p, dx, dy);
  }
  up(e, cancelled) {
    const p = this.ptr.get(e.pointerId); if (!p) return; this.ptr.delete(p.id); this.fire('up', p);
    if (!cancelled && p.travel < TAP_PX && performance.now() - p.t < TAP_MS && p.button === 0) this.fire('tap', p);
    if (p.type !== 'mouse') this.hover = null; else this.hover = { x: p.x, y: p.y, type: 'mouse', free: true };
  }
  spread() { const [a, b] = [...this.ptr.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }
  axis() {
    if (!this.enabled) return { x: 0, y: 0, turn: 0, run: false }; const h = this.held, x = (h.has('r') ? 1 : 0) - (h.has('l') ? 1 : 0) + this.stick.x, y = (h.has('f') ? 1 : 0) - (h.has('b') ? 1 : 0) + this.stick.y, l = Math.hypot(x, y);
    return { x: l > 1 ? x / l : x, y: l > 1 ? y / l : y, turn: (h.has('tl') ? 1 : 0) - (h.has('tr') ? 1 : 0), run: h.has('run') };
  }
}

// thumb stick: a soft paw pad the visitor drags; full tilt walks briskly
export function bindStick(input, base, knob) {
  let id = null, cx = 0, cy = 0; const R = 46;
  const set = (x, y) => { const l = Math.hypot(x, y), k = l > R ? R / l : 1; knob.style.transform = `translate(${x * k}px, ${y * k}px)`; const m = clamp((l - 6) / (R - 6)); input.stick.x = l ? x / l * m : 0; input.stick.y = l ? -y / l * m : 0; };
  const end = (e) => { if (e && e.pointerId !== id) return; id = null; base.classList.remove('is-held'); set(0, 0); };
  base.addEventListener('pointerdown', (e) => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { base.setPointerCapture(id); } catch { /* synthetic pointer */ } const r = base.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; base.classList.add('is-held'); set(e.clientX - cx, e.clientY - cy); });
  base.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e.clientX - cx, e.clientY - cy); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) base.addEventListener(n, end); base.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false }); base.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('blur', () => end());
}
