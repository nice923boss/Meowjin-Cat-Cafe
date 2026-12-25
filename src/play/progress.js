// Friendship, discoveries and settings, kept in this browser only.
const KEY = 'meowjin-cafe-v1', STEP = [0, 12, 32, 62, 104, 160];
const fresh = () => ({ unlocked: false, xp: {}, learned: {}, seen: {}, photos: {}, shots: {}, fed: {}, lap: {}, time: null, sound: true, tips: {}, finale: false });
export class Progress {
  constructor() { let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private mode */ } this.s = { ...fresh(), ...s }; }
  save() { clearTimeout(this.t); this.t = setTimeout(() => this.flush(), 400); }
  flush() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* storage full or blocked */ } }
  set(o) { this.s = { ...this.s, ...o }; this.save(); }
  level(id) { const x = this.s.xp[id] || 0; let l = 0; while (l < 5 && x >= STEP[l + 1]) l++; return l; }
  part(id) { const x = this.s.xp[id] || 0, l = this.level(id); return l >= 5 ? 1 : (x - STEP[l]) / (STEP[l + 1] - STEP[l]); }
  add(id, v) { const a = this.level(id); this.s.xp = { ...this.s.xp, [id]: Math.min(200, (this.s.xp[id] || 0) + v) }; this.save(); const b = this.level(id); return b > a ? b : 0; }
  learn(id, zone) { const l = this.s.learned[id] || []; if (l.includes(zone)) return false; this.s.learned = { ...this.s.learned, [id]: [...l, zone] }; this.save(); return true; }
  knows(id, zone) { return (this.s.learned[id] || []).includes(zone); }
  count(k, id) { this.s[k] = { ...this.s[k], [id]: (this.s[k][id] || 0) + 1 }; this.save(); return this.s[k][id]; }
  tip(k) { if (this.s.tips[k]) return false; this.s.tips = { ...this.s.tips, [k]: 1 }; this.save(); return true; }
}
