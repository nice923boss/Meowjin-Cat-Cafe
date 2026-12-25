// Surface detail is painted by shaders at start-up into two texture arrays: colour+height and normal+height.
import * as THREE from 'three';

export const L = { plain: 0, wood: 1, floor: 2, fabric: 3, rope: 4, plaster: 5, brick: 6, scallop: 7, terrazzo: 8, carpet: 9, bark: 10, paving: 11, knit: 12 };
// metres covered by one repeat of each layer
export const TILE = [1, 1, 1.1, 0.16, 0.25, 1.6, 1, 0.56, 0.7, 0.2, 0.8, 2.4, 0.18];
export const BUMP = [0, 0.5, 0.7, 0.9, 1.3, 0.5, 1.2, 0.9, 0.12, 1.4, 1.6, 1.0, 1.3];
const N = TILE.length;

const VS = 'in vec3 position; out vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const PATTERN = /* glsl */`
precision highp float; precision highp int;
in vec2 vUv; out vec4 o; uniform int uL;
float h1(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 1.7 + p.y); }
vec2 h2(vec2 p){ return vec2(h1(p + 3.1), h1(p + 17.7)); }
float vn(vec2 p, vec2 per){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  float a = h1(mod(i, per)), b = h1(mod(i+vec2(1,0), per)), c = h1(mod(i+vec2(0,1), per)), d = h1(mod(i+vec2(1,1), per));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
float fb(vec2 uv, vec2 per){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vn(uv * per + float(i) * 7.0 * 0.0, per); per *= 2.0; a *= 0.5; } return s; }
vec3 vor(vec2 uv, float per){ vec2 p = uv * per, i = floor(p); float d1 = 9.0, d2 = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 c = i + vec2(x, y), m = mod(c, per); float d = length(c + 0.12 + 0.76 * h2(m) - p); if (d < d1){ d2 = d1; d1 = d; id = h1(m + 5.0); } else d2 = min(d2, d); }
  return vec3(d1, d2, id); }
float grain(vec2 uv, float seed){ // u runs along the fibres
  float w = fb(uv + seed, vec2(2.0, 5.0)), r = fb(vec2(uv.x, uv.y + w * 0.035) + seed, vec2(2.0, 18.0)), f = fb(uv + seed, vec2(6.0, 90.0));
  float ring = 0.5 + 0.5 * sin((uv.y * 9.0 + w * 5.0) * 6.2831); return clamp(0.30 * ring + 0.45 * r + 0.42 * f, 0.0, 1.0); }
void main(){
  vec2 uv = vUv; vec3 c = vec3(1.0); float h = 0.5;
  if (uL == 1) { float g = grain(uv, 0.0); c = mix(vec3(0.60,0.54,0.50), vec3(1.06,1.03,1.0), g); h = 0.35 + 0.4 * g; }
  else if (uL == 2) { // herringbone parquet
    const float n = 5.0; vec2 p = uv * 2.0 * n, i = floor(p), f = p - i; float k = mod(i.x - i.y, 2.0*n); vec2 q, id;
    if (k < n) { q = vec2(k + f.x, f.y); id = vec2(i.x - k, i.y); } else { float j = 2.0*n - 1.0 - k; q = vec2(j + f.y, f.x); id = vec2(i.x, i.y - j) + 0.5; }
    id = mod(id, 2.0*n); float r = h1(id * 3.7 + 1.0); float e = min(min(q.x, n - q.x), min(q.y, 1.0 - q.y));
    float g = grain(vec2(q.x / n * 0.7, q.y * 0.16) + vec2(r, floor(r * 13.0) / 13.0), 0.0);
    c = mix(vec3(0.66,0.58,0.52), vec3(1.04,1.0,0.96), g) * mix(0.80, 1.10, r); float s = smoothstep(0.0, 0.05, e); c *= mix(0.42, 1.0, s); h = (0.5 + 0.12 * g) * s; }
  else if (uL == 3) { vec2 p = uv * 32.0, i = floor(p), f = fract(p) - 0.5; float w = mod(i.x + i.y, 2.0); vec2 t = w < 0.5 ? f : f.yx; float r = h1(i);
    float a = (1.0 - 3.2 * t.y * t.y) * (0.75 + 0.25 * cos(t.x * 3.14)); h = clamp(a, 0.0, 1.0); c = vec3(0.70 + 0.34 * h) * (0.92 + 0.14 * r); }
  else if (uL == 4) { float row = uv.y * 16.0, j = floor(row), f = fract(row) - 0.5; float round_ = sqrt(max(0.0, 1.0 - 4.0 * f * f)); float tw = 0.5 + 0.5 * sin((uv.x * 26.0 + f * 1.6 + j * 0.37) * 6.2831);
    float hair = fb(vec2(uv.x, uv.y), vec2(40.0, 60.0)); h = round_ * (0.62 + 0.38 * tw); c = vec3(0.45 + 0.62 * h) * (0.8 + 0.4 * hair); }
  else if (uL == 5) { float a = fb(uv, vec2(5.0)), b = fb(uv + a * 0.06, vec2(14.0, 9.0)); c = vec3(0.90 + 0.16 * (a * 0.6 + b * 0.4)); h = 0.6 * b + 0.4 * a; }
  else if (uL == 6) { vec2 p = uv * vec2(4.0, 12.0); float row = floor(p.y); p.x += 0.5 * mod(row, 2.0); vec2 i = vec2(mod(floor(p.x), 4.0), row), f = fract(p); float r = h1(i + 2.0), nz = fb(uv, vec2(24.0));
    vec2 e2 = min(f, 1.0 - f) * vec2(0.25, 0.0833); float e = min(e2.x, e2.y) + (nz - 0.5) * 0.004; float s = smoothstep(0.004, 0.011, e); vec3 b = mix(vec3(0.78,0.70,0.66), vec3(1.10,1.02,0.98), r) * (0.72 + 0.5 * nz); c = mix(vec3(0.95,0.90,0.86) * 0.62, b, s); h = s * (0.7 + 0.3 * nz); }
  else if (uL == 7) { // fish-scale tiles
    vec2 p = uv * vec2(6.0, 12.0); float best = -1.0, r = 0.0, e = 0.0; vec2 q = vec2(0.0);
    for (int j = 1; j >= -1; j--) { float row = floor(p.y) + float(j); float ox = 0.5 * mod(row, 2.0); float cx = floor(p.x + ox) + 0.5 - ox; vec2 d = (p - vec2(cx, row + 1.0)) * vec2(1.0, 0.5); float l = length(d);
      if (best < 0.0 && l < 0.5 && d.y <= 0.02) { best = l; r = h1(vec2(mod(cx + 0.5, 6.0), mod(row, 12.0)) + 1.0); e = 0.5 - l; q = d; } }
    if (best < 0.0) { float row = floor(p.y) + 1.0; r = h1(vec2(floor(p.x), mod(row, 12.0))); e = 0.25; }
    float s = smoothstep(0.0, 0.05, e); c = vec3(mix(0.74, 1.16, r)) * mix(0.55, 1.0, s) * (0.9 + 0.35 * (0.5 - best)); h = s * (0.45 + 0.5 * smoothstep(0.5, 0.0, best)); }
  else if (uL == 8) { vec3 v = vor(uv, 14.0), w = vor(uv + 0.37, 34.0); float s = smoothstep(0.30, 0.26, v.x) * step(0.35, v.z), t = smoothstep(0.28, 0.24, w.x) * step(0.6, w.z); vec3 pal = v.z < 0.55 ? vec3(0.93,0.60,0.42) : v.z < 0.72 ? vec3(0.55,0.40,0.58) : v.z < 0.87 ? vec3(0.62,0.80,0.68) : vec3(1.0,0.84,0.5);
    c = vec3(0.95 + 0.06 * fb(uv, vec2(9.0))); c = mix(c, vec3(0.62,0.52,0.5), t * 0.6); c = mix(c, pal, s * 0.85); h = 0.5; }
  else if (uL == 9) { vec3 v = vor(uv, 26.0); h = smoothstep(0.75, 0.0, v.x); c = vec3(0.66 + 0.4 * h) * (0.88 + 0.2 * v.z); }
  else if (uL == 10) { float w = fb(uv, vec2(4.0)); float a = fb(vec2(uv.x + w * 0.07, uv.y), vec2(9.0, 2.0)); float rd = 1.0 - abs(2.0 * a - 1.0) * 1.8; float f = fb(uv, vec2(40.0, 10.0)); h = clamp(1.0 - pow(max(rd, 0.0), 2.0), 0.0, 1.0) * 0.8 + 0.2 * f; c = vec3(0.50 + 0.55 * h) * (0.85 + 0.3 * f); }
  else if (uL == 11) { vec2 p = uv * vec2(4.0, 6.0); float row = floor(p.y); p.x += 0.5 * mod(row, 2.0) ; vec2 i = vec2(mod(floor(p.x), 4.0), row), f = fract(p); float r = h1(i + 9.0), nz = fb(uv, vec2(18.0)); vec2 e2 = min(f, 1.0 - f) * vec2(0.6, 0.4); float e = min(e2.x, e2.y) + (nz - 0.5) * 0.012; float s = smoothstep(0.006, 0.022, e);
    c = vec3(mix(0.80, 1.08, r)) * (0.78 + 0.36 * nz) * mix(0.55, 1.0, s); h = s * (0.75 + 0.25 * nz); }
  else if (uL == 12) { vec2 p = uv * vec2(12.0, 14.0); float side = step(0.5, fract(p.x)), x = fract(p.x * 2.0) - 0.5; float y = fract(p.y + (side > 0.5 ? x : -x) * 0.9) - 0.5; float d = length(vec2(x * 1.7, y * 1.25)); h = clamp(1.0 - d * d * 2.2, 0.0, 1.0); c = vec3(0.6 + 0.46 * h) * (0.94 + 0.1 * fb(uv, vec2(60.0))); }
  o = vec4(sqrt(clamp(c * 0.8, 0.0, 1.0)), clamp(h, 0.0, 1.0));
}`;
const NORMAL = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray;
in vec2 vUv; out vec4 o; uniform int uL; uniform sampler2DArray uSrc; uniform float uPx, uBump;
float H(vec2 d){ return texture(uSrc, vec3(vUv + d * uPx, float(uL))).a; }
void main(){ float k = uBump * 2.2; vec3 n = normalize(vec3((H(vec2(-1,0)) - H(vec2(1,0))) * k, (H(vec2(0,-1)) - H(vec2(0,1))) * k, 1.0)); o = vec4(n * 0.5 + 0.5, H(vec2(0.0))); }`;

export function bakeSurfaces(r, size = 512) {
  const opt = { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, depthBuffer: false, anisotropy: Math.min(8, r.capabilities.getMaxAnisotropy()) };
  const A = new THREE.WebGLArrayRenderTarget(size, size, N, opt), B = new THREE.WebGLArrayRenderTarget(size, size, N, opt);
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const cam = new THREE.Camera(), sc = new THREE.Scene(), mk = (fs, u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  const m1 = mk(PATTERN, { uL: { value: 0 } }), m2 = mk(NORMAL, { uL: { value: 0 }, uSrc: { value: A.texture }, uPx: { value: 1 / size }, uBump: { value: 1 } });
  const mesh = new THREE.Mesh(tri, m1); mesh.frustumCulled = false; sc.add(mesh);
  const old = r.getRenderTarget(), tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
  for (let i = 0; i < N; i++) { A.texture.generateMipmaps = i === N - 1; m1.uniforms.uL.value = i; r.setRenderTarget(A, i); r.render(sc, cam); }
  mesh.material = m2;
  for (let i = 0; i < N; i++) { B.texture.generateMipmaps = i === N - 1; m2.uniforms.uL.value = i; m2.uniforms.uBump.value = BUMP[i]; r.setRenderTarget(B, i); r.render(sc, cam); }
  r.setRenderTarget(old); r.toneMapping = tm; m1.dispose(); m2.dispose(); tri.dispose();
  return { A: A.texture, B: B.texture };
}
