// Everything painted flat (menu, portrait, posters, notices) lives in one canvas atlas.
import * as THREE from 'three';

const DISP = '"WDXL Lubrifont TC", "Noto Sans TC", sans-serif', BODY = '"Huninn", "Noto Sans TC", sans-serif';
export const ATLAS = 2048;
// name: [x, y, w, h] in atlas pixels
export const DECAL = {
  menu: [0, 0, 1280, 512], boss: [1280, 0, 512, 640], open: [1792, 0, 256, 160], push: [1792, 160, 256, 160], rules: [1792, 320, 256, 384],
  p1: [0, 512, 300, 400], p2: [300, 512, 300, 400], p3: [600, 512, 300, 400], p4: [900, 512, 300, 400], line: [0, 912, 420, 600], tree: [420, 912, 420, 220], moon: [840, 912, 340, 340], treat: [1200, 640, 420, 260], staff: [1620, 704, 380, 200],
};
const INK = '#2b1a33', PLUM = '#56315f', ORANGE = '#f0642f', MILK = '#fff1dc', MATCHA = '#8fd3b6', YOLK = '#ffc94d', PINK = '#f5a99b';

export function catHead(g, x, y, s, fill, o = {}) {
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = fill; g.beginPath(); g.moveTo(-0.98, 0.05); g.bezierCurveTo(-1.02, -0.3, -0.95, -0.6, -0.9, -1.1); g.quadraticCurveTo(-0.86, -1.22, -0.74, -1.12); g.lineTo(-0.36, -0.77); g.quadraticCurveTo(0, -0.84, 0.36, -0.77); g.lineTo(0.74, -1.12); g.quadraticCurveTo(0.86, -1.22, 0.9, -1.1); g.bezierCurveTo(0.95, -0.6, 1.02, -0.3, 0.98, 0.05); g.bezierCurveTo(0.9, 0.6, 0.5, 0.82, 0, 0.82); g.bezierCurveTo(-0.5, 0.82, -0.9, 0.6, -0.98, 0.05); g.fill();
  if (o.inner) { g.fillStyle = o.inner; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 0.8, -0.95); g.lineTo(k * 0.82, -0.52); g.lineTo(k * 0.5, -0.74); g.fill(); } }
  if (o.eye) { for (const k of [-1, 1]) { g.fillStyle = o.eye; g.beginPath(); g.ellipse(k * 0.42, -0.02, 0.23, o.sleep ? 0.03 : 0.2, 0, 0, 7); g.fill(); if (!o.sleep) { g.fillStyle = o.pupil || INK; g.beginPath(); g.ellipse(k * 0.42, -0.02, o.slit || 0.06, 0.18, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(k * 0.42 - 0.07, -0.09, 0.045, 0, 7); g.fill(); } } }
  if (o.nose) { g.fillStyle = o.nose; g.beginPath(); g.moveTo(-0.08, 0.22); g.lineTo(0.08, 0.22); g.quadraticCurveTo(0.03, 0.32, 0, 0.32); g.quadraticCurveTo(-0.03, 0.32, -0.08, 0.22); g.fill(); g.strokeStyle = o.line || o.nose; g.lineWidth = 0.035; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0.32); g.quadraticCurveTo(-0.02, 0.45, -0.17, 0.43); g.moveTo(0, 0.32); g.quadraticCurveTo(0.02, 0.45, 0.17, 0.43); g.stroke(); }
  if (o.whisker) { g.strokeStyle = o.whisker; g.lineWidth = 0.022; for (const k of [-1, 1]) for (const d of [-0.1, 0.02, 0.14]) { g.beginPath(); g.moveTo(k * 0.55, 0.28 + d * 0.5); g.quadraticCurveTo(k * 0.95, 0.2 + d, k * 1.3, 0.22 + d * 1.6); g.stroke(); } }
  if (o.horns) { g.fillStyle = o.horns; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 0.12, -0.76); g.quadraticCurveTo(k * 0.12, -1.25, k * 0.42, -1.42); g.quadraticCurveTo(k * 0.36, -1.1, k * 0.36, -0.76); g.fill(); } }
  g.restore();
}
export function paw(g, x, y, s, fill, r = 0) { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = fill; for (const [a, b, c, d, e] of [[0, 0.25, 0.5, 0.4, 0], [-0.62, -0.22, 0.2, 0.27, -0.35], [-0.23, -0.58, 0.21, 0.29, -0.1], [0.23, -0.58, 0.21, 0.29, 0.1], [0.62, -0.22, 0.2, 0.27, 0.35]]) { g.beginPath(); g.ellipse(a * s, b * s, c * s, d * s, e, 0, 7); g.fill(); } g.restore(); }
const text = (g, t, x, y, px, fill, font = DISP, align = 'center') => { g.font = `${px}px ${font}`; g.fillStyle = fill; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); };
const star = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };

const DRAW = {
  menu(g, w, h) {
    g.fillStyle = '#2f2733'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,240,220,${Math.random() * 0.035})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 60 * Math.random() + 10, 8, Math.random() - 0.5, 0, 7); g.fill(); }
    catHead(g, w / 2, 92, 46, MILK, { eye: '#2f2733', slit: 0.001, pupil: MILK, nose: ORANGE, horns: ORANGE }); text(g, '今日特調', 300, 78, 66, YOLK); text(g, '今日點心', w - 300, 78, 66, YOLK);
    const L = [['貓掌拿鐵', '奶泡是肉球形狀'], ['呼嚕可可', '喝完會想瞇眼睛'], ['魔人特濃', '老闆本人每天三杯'], ['抹茶貓草歐蕾', '人喝不會怎樣']], R = [['貓耳布丁', '戳一下會晃'], ['草莓蛋糕', '耳朵先吃'], ['肉球馬卡龍', '一盒五指'], ['小魚乾可頌', '小心被搶']];
    L.forEach(([a, b], i) => { text(g, a, 70, 172 + i * 82, 46, MILK, DISP, 'left'); text(g, b, 356, 176 + i * 82, 27, MATCHA, BODY, 'left'); }); R.forEach(([a, b], i) => { text(g, a, 720, 172 + i * 82, 46, MILK, DISP, 'left'); text(g, b, 966, 176 + i * 82, 27, PINK, BODY, 'left'); });
    g.strokeStyle = 'rgba(255,241,220,.45)'; g.lineWidth = 3; g.setLineDash([4, 10]); g.beginPath(); g.moveTo(w / 2, 160); g.lineTo(w / 2, h - 40); g.stroke(); g.setLineDash([]);
  },
  boss(g, w, h) { // portrait of the owner above the fireplace
    const k = g.createRadialGradient(w / 2, h * 0.42, 30, w / 2, h * 0.45, h * 0.7); k.addColorStop(0, '#b8502c'); k.addColorStop(0.5, '#6d2b3f'); k.addColorStop(1, '#2a1430'); g.fillStyle = k; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,190,120' : '20,5,25'},.045)`; g.fillRect(Math.random() * w, Math.random() * h, 40, 3); }
    g.fillStyle = '#8f1f2e'; g.beginPath(); g.moveTo(w * 0.02, h); g.bezierCurveTo(w * 0.02, h * 0.7, w * 0.25, h * 0.6, w * 0.5, h * 0.6); g.bezierCurveTo(w * 0.75, h * 0.6, w * 0.98, h * 0.7, w * 0.98, h); g.fill(); g.fillStyle = '#171019'; g.beginPath(); g.moveTo(w * 0.24, h); g.bezierCurveTo(w * 0.26, h * 0.68, w * 0.4, h * 0.6, w * 0.5, h * 0.6); g.bezierCurveTo(w * 0.6, h * 0.6, w * 0.74, h * 0.68, w * 0.76, h); g.fill();
    catHead(g, w / 2, h * 0.42, 132, '#171019', { inner: '#5b3340', eye: '#ffb52e', nose: '#4a2f3c', line: '#6d4a58', whisker: 'rgba(255,240,225,.55)', horns: '#e0a552' }); g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(w / 2, h * 0.645, 20, 0, 7); g.fill(); g.fillStyle = '#5a2b12'; g.fillRect(w / 2 - 12, h * 0.647, 24, 4);
    g.fillStyle = 'rgba(255,220,150,.12)'; g.beginPath(); g.ellipse(w * 0.4, h * 0.33, 70, 30, -0.5, 0, 7); g.fill(); text(g, '本店店主', w / 2, h * 0.93, 46, '#ffd994');
  },
  open(g, w, h) { g.fillStyle = MILK; g.fillRect(0, 0, w, h); g.strokeStyle = ORANGE; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); text(g, '營業中', w / 2, h / 2 + 4, 72, ORANGE); },
  push(g, w, h) { g.fillStyle = PLUM; g.fillRect(0, 0, w, h); paw(g, 60, h / 2, 36, YOLK); text(g, '推', 158, h / 2 + 2, 98, MILK); },
  rules(g, w, h) { g.fillStyle = MILK; g.fillRect(0, 0, w, h); text(g, '店規', w / 2, 50, 58, PLUM); ['貓永遠是對的', '先給聞手再摸', '肚子是陷阱', '睡著的別吵', '小魚乾要排隊', '老闆摸頭加分'].forEach((t, i) => { paw(g, 30, 116 + i * 46, 10, ORANGE); text(g, t, 50, 118 + i * 46, 29, INK, BODY, 'left'); }); },
  p1(g, w, h) { g.fillStyle = '#e9583a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(w / 2, h * 0.42, 108, 0, 7); g.fill(); catHead(g, w / 2, h * 0.62, 92, INK, { eye: '#ffd36b', nose: '#e9583a' }); text(g, '夜行', w / 2, h * 0.92, 50, MILK); },
  p2(g, w, h) { g.fillStyle = '#8cc7a9'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) paw(g, 30 + i * 60 + (j % 2) * 30, 30 + j * 58, 17, (i * 3 + j) % 4 ? '#6faf8e' : MILK, (i + j) * 0.4); text(g, '肉球', w / 2, h / 2, 90, INK); },
  p3(g, w, h) { g.fillStyle = '#f4d3a6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#5a3464'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(50, h - 70); g.bezierCurveTo(260, h - 40, 270, h - 220, 160, h - 210); g.bezierCurveTo(60, h - 200, 60, h - 330, 220, h - 320); g.stroke(); text(g, '尾巴', w - 60, 70, 46, '#e9583a'); },
  p4(g, w, h) { g.fillStyle = '#4a3a78'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) star(g, (i * 73) % w, (i * 131) % (h * 0.62), 4 + i % 4 * 2, YOLK); g.fillStyle = '#ffe2a8'; g.beginPath(); g.arc(210, 100, 48, 0, 7); g.fill(); g.fillStyle = '#4a3a78'; g.beginPath(); g.arc(190, 88, 44, 0, 7); g.fill(); g.fillStyle = '#e08a4c'; g.beginPath(); g.ellipse(w / 2, h * 0.76, 105, 58, 0, 0, 7); g.fill(); catHead(g, w / 2 - 62, h * 0.70, 50, '#e08a4c', { eye: INK, sleep: 1, nose: '#7a3a2a' }); text(g, '打盹', w / 2, h * 0.94, 42, MILK); },
  line(g, w, h) { const bold = (t, y, px, fill, lw, font) => { g.strokeStyle = fill; g.lineWidth = lw; g.lineJoin = 'round'; g.font = `${px}px ${font || DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(t, w / 2, y); text(g, t, w / 2, y, px, fill, font); }; g.fillStyle = '#04863c'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8d8bd'; g.beginPath(); g.roundRect(26, 26, w - 52, h - 52, 34); g.fill(); catHead(g, w / 2, 190, 92, '#171019', { inner: '#5b3340', eye: '#ffb52e', nose: '#a86a72', horns: '#e0a552', whisker: '#171019' }); bold('想摸貓？', 334, 82, '#1a0d20', 4); bold('加入 LINE@', 424, 66, '#035c29', 4); bold('全店貓咪陪你玩', 498, 42, '#3b1d45', 1.5, BODY); },
  tree(g, w, h) { g.fillStyle = '#6b4128'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3f2415'; g.lineWidth = 3; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(0, i * 27 + 8); g.bezierCurveTo(w * 0.3, i * 27 - 8, w * 0.6, i * 27 + 20, w, i * 27 + 6); g.stroke(); } text(g, '貓薄荷神木', w / 2, 88, 68, '#ffe7bd'); text(g, '樹齡九條命', w / 2, 164, 36, '#bfe6c4', BODY); },
  moon(g, w, h) { g.fillStyle = '#f4d9be'; g.fillRect(0, 0, w, h); catHead(g, w / 2, h * 0.56, 110, ORANGE, { eye: MILK, nose: MILK, whisker: MILK }); },
  treat(g, w, h) { g.fillStyle = YOLK; g.fillRect(0, 0, w, h); g.fillStyle = '#e0912c'; for (let i = 0; i < 6; i++) { const x = 60 + i * 60, y = 190 + (i % 2) * 22; g.beginPath(); g.ellipse(x, y, 25, 10, 0.2, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + 20, y); g.lineTo(x + 38, y - 12); g.lineTo(x + 38, y + 14); g.fill(); } text(g, '小魚乾', w / 2, 92, 104, INK); },
  staff(g, w, h) { g.fillStyle = PLUM; g.fillRect(0, 0, w, h); text(g, '貓咪專用門', w / 2, 74, 60, YOLK); text(g, '人類請走前面', w / 2, 140, 32, MILK, BODY); },
};
export async function paintDecals(renderer) {
  try { await Promise.all([document.fonts.load(`40px ${DISP}`, '喵魔人'), document.fonts.load(`40px ${BODY}`, '喵魔人')]); } catch { /* system font fallback */ }
  const c = document.createElement('canvas'); c.width = ATLAS; c.height = ATLAS / 2 + 512; const g = c.getContext('2d');
  for (const [k, [x, y, w, h]] of Object.entries(DECAL)) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); DRAW[k](g, w, h); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.flipY = false; t.userData = { w: c.width, h: c.height }; return t;
}
// Adds a decal quad (facing +z, centred) to a batch whose uv are atlas coordinates.
export function decal(b, name, w, h) {
  const [x, y, dw, dh] = DECAL[name], W = ATLAS, H = ATLAS / 2 + 512, p = 2, n = Math.max(1, Math.ceil(w / 0.5)), m = Math.max(1, Math.ceil(h / 0.5)), base = b.P.length / 3; b.paint(0xffffff, 0, 0.75);
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) b.vert((i / n - 0.5) * w, (j / m - 0.5) * h, 0, 0, 0, 1, (x + p + (dw - 2 * p) * i / n) / W, (y + p + (dh - 2 * p) * (1 - j / m)) / H);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i; b.quad(a, a + 1, a + n + 2, a + n + 1); }
}
