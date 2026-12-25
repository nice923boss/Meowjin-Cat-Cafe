// Small billboards that float up from cats: hearts, stars, notes, crumbs, sleepy Zs.
import * as THREE from 'three';
const N = 96, KIND = { heart: 0, star: 1, note: 2, zzz: 3, puff: 4, anger: 5, paw: 6, spark: 7 };

function atlas() {
  const c = document.createElement('canvas'), S = 128; c.width = S * 4; c.height = S * 2; const g = c.getContext('2d'); g.lineJoin = g.lineCap = 'round';
  const at = (k, f) => { g.save(); g.translate((k % 4 + 0.5) * S, ((k >> 2) + 0.5) * S); f(); g.restore(); }, fill = (a, b) => { g.lineWidth = 9; g.strokeStyle = b; g.stroke(); g.fillStyle = a; g.fill(); };
  at(0, () => { g.beginPath(); g.moveTo(0, 38); g.bezierCurveTo(-58, 0, -42, -44, -16, -36); g.bezierCurveTo(-6, -33, 0, -24, 0, -18); g.bezierCurveTo(0, -24, 6, -33, 16, -36); g.bezierCurveTo(42, -44, 58, 0, 0, 38); fill('#ff6f7d', '#fff6ea'); });
  at(1, () => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 19 : 42; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); fill('#ffc94d', '#fff6ea'); });
  at(2, () => { g.beginPath(); g.ellipse(-12, 26, 15, 11, -0.4, 0, 7); g.fillStyle = '#fff6ea'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#fff6ea'; g.beginPath(); g.moveTo(2, 22); g.lineTo(2, -34); g.quadraticCurveTo(24, -24, 24, -4); g.stroke(); });
  at(3, () => { g.lineWidth = 9; g.strokeStyle = '#fff6ea'; g.beginPath(); g.moveTo(-22, -24); g.lineTo(20, -24); g.lineTo(-22, 24); g.lineTo(22, 24); g.stroke(); });
  at(4, () => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 52); r.addColorStop(0, 'rgba(255,240,220,.7)'); r.addColorStop(1, 'rgba(255,240,220,0)'); g.fillStyle = r; g.fillRect(-60, -60, 120, 120); });
  at(5, () => { g.lineWidth = 10; g.strokeStyle = '#e0483c'; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(9, 34); g.quadraticCurveTo(9, 9, 34, 9); g.stroke(); } });
  at(6, () => { g.fillStyle = '#ff7a3d'; for (const [x, y, a, b] of [[0, 16, 24, 19], [-30, -8, 9, 13], [-11, -27, 10, 14], [11, -27, 10, 14], [30, -8, 9, 13]]) { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); } });
  at(7, () => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 9 : 44; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = '#fff3cf'; g.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export class Fx {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aA', this.a); g.setAttribute('aB', this.b); g.instanceCount = N;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { tA: { value: atlas() } },
      vertexShader: 'attribute vec4 aA, aB; varying vec2 vU; varying float vA; void main(){ float k = aB.y; vU = (vec2(mod(k, 4.0), 1.0 - floor(k / 4.0 + 0.01)) + uv) / vec2(4.0, 2.0); vA = aB.x; vec4 p = viewMatrix * vec4(aA.xyz, 1.0); float s = sin(aB.z), c = cos(aB.z); p.xy += mat2(c, s, -s, c) * position.xy * aA.w; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform sampler2D tA; varying vec2 vU; varying float vA; void main(){ vec4 t = texture2D(tA, vU); if (t.a * vA < 0.01) discard; gl_FragColor = vec4(t.rgb, t.a * vA); \n#include <colorspace_fragment>\n }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; scene.add(this.mesh); this.list = [];
  }
  emit(kind, x, y, z, o = {}) { if (this.list.length >= N) this.list.shift(); const r = Math.random; this.list.push({ k: KIND[kind], x, y, z, vx: (r() - 0.5) * (o.spread ?? 0.12), vy: o.vy ?? 0.22 + r() * 0.12, vz: (r() - 0.5) * (o.spread ?? 0.12), s: (o.size ?? 0.05) * (0.8 + r() * 0.4), t: 0, life: o.life ?? 1.3 + r() * 0.5, g: o.g ?? 0, rot: (r() - 0.5) * 0.5, w: r() * 6 }); }
  burst(kind, x, y, z, n, o = {}) { for (let i = 0; i < n; i++) this.emit(kind, x + (Math.random() - 0.5) * 0.1, y, z + (Math.random() - 0.5) * 0.1, { spread: 0.5, vy: 0.3 + Math.random() * 0.35, ...o }); }
  update(dt) {
    const A = this.a.array, B = this.b.array; this.list = this.list.filter((p) => (p.t += dt) < p.life);
    for (let i = 0; i < N; i++) { const p = this.list[i]; if (!p) { B[i * 4] = 0; A[i * 4 + 3] = 0; continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(0.01, p.y + p.vy * dt); p.z += p.vz * dt; p.vx *= 1 - dt * 1.4; p.vz *= 1 - dt * 1.4; const e = p.t / p.life, pop = Math.min(1, p.t / 0.14); A[i * 4] = p.x + Math.sin(p.t * 3 + p.w) * 0.008; A[i * 4 + 1] = p.y; A[i * 4 + 2] = p.z; A[i * 4 + 3] = p.s * pop * (1.15 - 0.15 * pop); B[i * 4] = e > 0.6 ? 1 - (e - 0.6) / 0.4 : 1; B[i * 4 + 1] = p.k; B[i * 4 + 2] = p.rot + Math.sin(p.t * 2 + p.w) * 0.12; }
    this.a.needsUpdate = this.b.needsUpdate = true; this.mesh.visible = this.list.length > 0;
  }
}
