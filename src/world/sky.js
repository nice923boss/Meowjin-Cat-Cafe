// Sky dome and window glass.
import * as THREE from 'three';
import { U, ROOM } from './lighting.js';

export function makeSky() {
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `#include <common>
      varying vec3 vD; uniform vec3 uSkyTop, uSkyMid, uSkyLow, uDisc, uSunDir; uniform float uStars, uTime, uRain, uCity;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float fb(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(vD); float y = max(d.y, 0.0);
        vec3 c = mix(uSkyLow, uSkyMid, smoothstep(0.0, 0.28, y)); c = mix(c, uSkyTop, smoothstep(0.15, 0.8, y));
        float s = max(dot(d, uSunDir), 0.0); c += uDisc * (smoothstep(0.9994, 0.9998, s) * (1.0 - uRain) + 0.05 * pow(s, 40.0) + 0.018 * pow(s, 6.0));
        vec2 q = d.xz / (y + 0.16); float n = fb(q * 0.75 + uTime * 0.006), lit = fb(q * 0.75 + uSunDir.xz * 0.18 + uTime * 0.006);
        float cl = smoothstep(0.50 - 0.2 * uRain, 0.78, n) * smoothstep(0.0, 0.12, y); vec3 cc = mix(uSkyMid * 0.75 + uSkyLow * 0.35, uSkyLow * 0.75 + uDisc * 0.07, clamp((n - lit) * 3.0 + 0.5, 0.0, 1.0)); c = mix(c, cc, cl * 0.8);
        if (uStars > 0.0) { vec2 g = q * 34.0, i = floor(g); float r = h2(i); if (r > 0.985) c += uStars * smoothstep(0.09, 0.0, length(fract(g) - 0.5)) * (0.6 + 0.4 * sin(uTime * 2.0 + r * 900.0)) * (1.0 - cl) * smoothstep(0.1, 0.4, y); }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

// One mesh for all panes. Shows the env of whichever side the camera is on, plus running rain drops at night.
export function makeGlass(envIn, envOut) {
  const P = [], N = [], I = [], F = [];
  const quad = (x, y, z, u, v, f = 1) => { const b = P.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + i * u, y + j * v, z); N.push(0, 0, 1); F.push(f); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  quad(-3.8, 1.65, 5.12, 2.35, 1.05); quad(3.8, 1.65, 5.12, 2.35, 1.05);
  const n = 32, m = 8, R = 1.68, base = P.length / 3; for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const a = i / m * Math.PI / 2, t = j / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); P.push(Math.cos(t) * R * c, 4.16 + s * 0.75, -0.6 + Math.sin(t) * R * c); const nn = new THREE.Vector3(Math.cos(t) * c / R, s / 0.75, Math.sin(t) * c / R).normalize(); N.push(nn.x, nn.y, nn.z); F.push(0.35); } for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = base + i * (n + 1) + j; I.push(a, a + n + 1, a + n + 2, a, a + n + 2, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(F, 1)); g.setIndex(I);
  const mat = new THREE.ShaderMaterial({ uniforms: { ...U, uIn: envIn, uOut: envOut, uInside: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute float aK; varying vec3 vW, vN; varying float vK; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normal; vK = aK; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `#include <common>
      varying vec3 vW, vN; varying float vK; uniform samplerCube uIn, uOut; uniform float uInside, uTime, uRain; uniform vec3 uSkyMid;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 4758.5453); }
      vec3 drops(vec2 p, float sc){ p *= sc; float col = floor(p.x), sp = 0.25 + h(vec2(col, 3.0)) * 0.7; p.y += uTime * sp * 0.35 * step(0.55, h(vec2(col, 9.0))); vec2 i = floor(p), f = fract(p) - 0.5; float r = h(i), k = step(0.66, r); vec2 o = (vec2(h(i + 5.0), h(i + 9.0)) - 0.5) * 0.55; vec2 q = f - o; q.y *= 0.75; float R = 0.08 + 0.17 * r, d = length(q); return vec3(q / R, k * smoothstep(R, R * 0.7, d)); }
      void main(){
        vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, V) < 0.0) N = -N; float nv = max(dot(N, V), 0.0), fr = 0.035 + 0.965 * pow(1.0 - nv, 5.0); vec3 R = reflect(-V, N);
        vec3 e = uInside > 0.5 ? textureLod(uIn, R, 1.0).rgb : textureLod(uOut, R, 0.6).rgb; float a = 0.04; vec3 c = min(e, vec3(3.0)) * fr * 1.3;
        if (uRain > 0.01 && abs(vN.z) > 0.9) { float vd = distance(cameraPosition, vW), near = smoothstep(5.0, 1.2, vd); vec3 d = drops(vW.xy, 13.0), d2 = drops(vW.xy + 3.7, 31.0); d.z *= smoothstep(9.0, 3.0, vd); d2.z *= near * 0.8; vec3 q = d.z > 0.0 ? d : d2; float w = q.z * uRain; vec2 sp = vec2(vW.x * 9.0 + sin(vW.y * 5.0 + floor(vW.x * 9.0)) * 0.12, vW.y * 0.55 + uTime * (0.10 + 0.16 * h(vec2(floor(vW.x * 9.0), 1.0)))); float sr = h(floor(sp)), st = step(0.62, sr) * smoothstep(0.09, 0.0, abs(fract(sp.x) - 0.5)) * smoothstep(0.0, 0.15, fract(sp.y)) * smoothstep(0.9, 0.2, fract(sp.y)); c += st * uRain * (uSkyMid * 0.8 + vec3(0.10, 0.075, 0.06)); a += st * uRain * 0.10; vec3 n2 = normalize(vec3(q.xy * 0.9, 0.6)); float hi = pow(max(dot(n2, normalize(vec3(-0.35, 0.65, 0.6))), 0.0), 24.0); c += w * (uSkyMid * 0.5 + vec3(1.0, 0.74, 0.5) * (hi * 0.42 + 0.10 * max(-q.y, 0.0))); a += w * 0.22; }
        gl_FragColor = vec4(c * mix(1.0, vK, 0.6), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = 6; mesh.onBeforeRender = (r, s, cam) => { mat.uniforms.uInside.value = cam.position.z < ROOM.z1 + 0.1 ? 1 : 0; }; return mesh;
}
