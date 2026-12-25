// Hearth flames: three layered sheets of scrolling noise, plus sparks. Brightness follows the time of day.
import * as THREE from 'three';
import { U } from './lighting.js';

const VERT = 'attribute float aL; varying vec2 vU; varying float vL; void main(){ vU = uv; vL = aL; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = `uniform float uTime, uGain; varying vec2 vU; varying float vL;
float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ return n(p) * 0.55 + n(p * 2.1 + 7.3) * 0.3 + n(p * 4.3 + 1.7) * 0.15; }
void main(){
  vec2 u = vU; float x = (u.x - 0.5) * 2.0, t = uTime * (1.15 + vL * 0.13) + vL * 9.0;
  x += (fb(vec2(u.x * 2.4 + vL * 4.0, u.y * 1.6 - t * 1.1)) - 0.5) * 0.75 * u.y;
  float tongues = 0.55 + 0.45 * sin(x * 7.0 + vL * 2.4 + sin(t * 0.9) * 0.8), body = 1.0 - abs(x) * 1.12;
  float top = body * (0.42 + 0.42 * tongues) * (0.8 + 0.35 * n(vec2(x * 1.5 + vL, t * 1.4)));
  float lick = fb(vec2(x * 3.2 + vL * 3.0, u.y * 2.6 - t * 1.9));
  float f = (top - u.y) * 2.6 + (lick - 0.5) * 1.5 * smoothstep(0.0, 0.35, u.y);
  float a = smoothstep(0.0, 0.42, f) * smoothstep(0.0, 0.05, u.y + 0.02) * smoothstep(1.0, 0.8, abs(u.x - 0.5) * 2.0);
  float core = smoothstep(0.35, 1.5, f);
  vec3 c = mix(vec3(0.95, 0.13, 0.015), vec3(1.0, 0.42, 0.05), smoothstep(0.1, 0.7, f)); c = mix(c, vec3(1.0, 0.8, 0.34), core);
  gl_FragColor = vec4(c * (0.85 + core * 0.75) * uGain * a, a * 0.55);
}`;
const SV = `uniform float uTime, uSize; attribute float aS; varying float vA;
void main(){ float k = fract(uTime * (0.28 + aS * 0.3) + aS * 17.0); vec3 p = position; p.y += k * (0.35 + aS * 0.4); p.x += sin(uTime * 2.3 + aS * 40.0) * 0.05 * k; p.z += cos(uTime * 1.9 + aS * 31.0) * 0.04 * k; vA = smoothstep(0.0, 0.1, k) * (1.0 - k); vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = uSize * (0.5 + aS) / -m.z; }`;
const SF = 'uniform float uGain; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.42, 0.08) * vA * uGain * smoothstep(1.0, 0.2, d), 0.0); }';

export function makeFire(x, y, z) {
  const g = new THREE.Group(), gain = { value: 1 }, P = [], T = [], L = [], I = []; g.name = 'fire';
  [[0.98, 0.72, 0.05, -0.1], [0.82, 0.62, -0.03, 0.02], [0.6, 0.44, 0.04, 0.13]].forEach(([w, h, dx, dz], l) => {
    const o = P.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push(dx + (u - 0.5) * w, v * h, dz); T.push(u, v); L.push(l); } I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); geo.setAttribute('aL', new THREE.Float32BufferAttribute(L, 1)); geo.setIndex(I);
  const blend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  g.add(new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uGain: gain }, vertexShader: VERT, fragmentShader: FRAG, ...blend })));
  const sp = new THREE.BufferGeometry(), S = [], A = []; for (let i = 0; i < 14; i++) { S.push((Math.random() - 0.5) * 0.6, 0.12, (Math.random() - 0.5) * 0.2); A.push(Math.random()); } sp.setAttribute('position', new THREE.Float32BufferAttribute(S, 3)); sp.setAttribute('aS', new THREE.Float32BufferAttribute(A, 1));
  g.add(new THREE.Points(sp, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uGain: gain, uSize: { value: 11 } }, vertexShader: SV, fragmentShader: SF, ...blend })));
  g.children.forEach((c) => { c.frustumCulled = false; c.renderOrder = 3; }); g.position.set(x, y, z); g.userData.gain = gain; return g;
}
