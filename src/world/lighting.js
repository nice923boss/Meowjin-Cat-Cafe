// One light model for everything: baked per-vertex irradiance channels for the static café, the same
// analytic lamps summed into small directional probes for cats and toys, and a single shadowed sun.
import * as THREE from 'three';
import { clamp } from '../core/math.js';

export const ROOM = { x: 7, z0: -5.5, z1: 5, h: 3.6 };
const EMAX = 4; // irradiance stored as sqrt(e / EMAX) in 8 bits

// Light sources are registered by the modellers while they build. ch: lamp | glow | street | neon
export const LAMPS = [];
export const lamp = (x, y, z, i, ch = 'lamp', o = {}) => { LAMPS.push({ x, y, z, i, ch, down: o.down ?? 0, r: o.r ?? 0.12 }); };
// Daylight openings (centre, half sizes, axis). They light the room by day and spill onto the terrace at night.
export const OPENINGS = [
  { x: -3.8, y: 1.65, z: 5, u: 2.4, v: 1.1 }, { x: 3.8, y: 1.65, z: 5, u: 2.4, v: 1.1 }, { x: 0, y: 1.3, z: 5, u: 0.8, v: 1.25 },
  { x: 0, y: 3.95, z: -0.6, u: 1.5, v: 1.5, top: true },
];

const c = (r, g, b, k = 1) => new THREE.Vector3(r * k, g * k, b * k);
export const TIMES = {
  day: { name: '午後', sunDir: c(-0.42, 0.66, 0.72), sun: c(1, 0.92, 0.78, 3.4), sky: c(0.80, 0.90, 1.0, 2.0), amb: c(0.60, 0.56, 0.53, 1.12), ambDn: c(0.62, 0.52, 0.44, 0.95), lamp: c(1, 0.76, 0.52, 0.5), glow: c(1, 0.5, 0.2, 0.5), oUp: c(0.62, 0.80, 1.05, 0.95), oDn: c(0.52, 0.45, 0.38, 0.55), street: c(1, 0.7, 0.4, 0.12), spill: c(1, 0.7, 0.42, 0.05), neon: c(1, 0.45, 0.25, 0.12), top: c(0.20, 0.45, 0.86), mid: c(0.56, 0.76, 0.96), low: c(0.98, 0.92, 0.82), disc: c(1, 0.95, 0.85, 6), stars: 0, city: 0.0, exposure: [1.32, 0.94], emi: [0, 1.3, 1.1, 1.6, 0.3, 1.2], wet: 0, fog: c(0.86, 0.88, 0.9) },
  dusk: { name: '黃昏', sunDir: c(0.50, 0.30, 0.82), sun: c(1, 0.52, 0.24, 3.0), sky: c(1.0, 0.56, 0.52, 0.8), amb: c(0.62, 0.45, 0.45, 0.78), ambDn: c(0.66, 0.42, 0.34, 0.66), lamp: c(1, 0.68, 0.41, 1.05), glow: c(1, 0.42, 0.14, 0.9), oUp: c(0.62, 0.42, 0.70, 0.62), oDn: c(0.55, 0.30, 0.30, 0.42), street: c(1, 0.62, 0.32, 0.8), spill: c(1, 0.60, 0.30, 0.55), neon: c(1, 0.36, 0.18, 0.6), top: c(0.17, 0.11, 0.36), mid: c(0.72, 0.27, 0.42), low: c(1.35, 0.62, 0.24), disc: c(1.6, 0.75, 0.3, 5), stars: 0.35, city: 0.7, exposure: [1.2, 1.02], emi: [0, 2.4, 2.1, 2.2, 0.9, 2.4], wet: 0, fog: c(0.80, 0.40, 0.40) },
  night: { name: '雨夜', sunDir: c(-0.45, 0.62, 0.66), sun: c(0.36, 0.5, 0.95, 0.34), sky: c(0.16, 0.24, 0.5, 0.5), amb: c(0.50, 0.38, 0.42, 0.58), ambDn: c(0.52, 0.34, 0.29, 0.5), lamp: c(1, 0.67, 0.40, 1.2), glow: c(1, 0.40, 0.13, 1.25), oUp: c(0.15, 0.17, 0.36, 0.55), oDn: c(0.12, 0.10, 0.18, 0.4), street: c(1, 0.62, 0.32, 1.15), spill: c(1, 0.58, 0.28, 0.85), neon: c(1, 0.36, 0.18, 0.9), top: c(0.012, 0.018, 0.055), mid: c(0.04, 0.045, 0.12), low: c(0.15, 0.10, 0.18), disc: c(0.8, 0.9, 1.1, 1.2), stars: 0, city: 1, exposure: [1.25, 1.22], emi: [0, 2.6, 2.4, 2.4, 1.1, 2.8], wet: 1, fog: c(0.10, 0.09, 0.17) },
};

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// uniforms shared by every material in the scene
export const U = {
  uTime: { value: 0 }, uFlick: { value: 1 }, uSunDir: { value: V3(0, 1, 0) }, uSunCol: { value: V3() }, uWet: { value: 0 }, uRain: { value: 0 },
  uEmi: { value: [0, 1, 1, 1, 1, 1] }, uFog: { value: V3() }, uSkyTop: { value: V3() }, uSkyMid: { value: V3() }, uSkyLow: { value: V3() }, uDisc: { value: V3() }, uStars: { value: 0 }, uCity: { value: 0 },
};
const zoneU = () => ({ uAmb: { value: V3() }, uAmbDn: { value: V3() }, uCh1: { value: V3() }, uCh2: { value: V3() }, uCh3: { value: V3() } });
export const ZONE = { in: zoneU(), out: zoneU() };
export let now = null;

// k blends from the current values so a time-of-day change can ease over a second
const from = {};
export function applyTime(T, k = 1) {
  now = T; const key = (o, name, to) => { const id = name; if (!from[id]) from[id] = to.clone(); if (k >= 1) { from[id].copy(to); o.value.copy(to); } else o.value.lerpVectors(from[id], to, k); };
  const num = (o, name, to) => { from[name] ??= to; if (k >= 1) { from[name] = to; o.value = to; } else o.value = from[name] + (to - from[name]) * k; };
  key(U.uSunDir, 'sd', T.sunDir.clone().normalize()); U.uSunDir.value.normalize(); key(U.uSunCol, 'sc', T.sun); key(U.uFog, 'fg', T.fog); key(U.uSkyTop, 'st', T.top); key(U.uSkyMid, 'sm', T.mid); key(U.uSkyLow, 'sl', T.low); key(U.uDisc, 'di', T.disc);
  num(U.uStars, 'ss', T.stars); num(U.uCity, 'cy', T.city); num(U.uWet, 'wt', T.wet); num(U.uRain, 'rn', T.wet);
  from.emi ||= [...T.emi]; U.uEmi.value = T.emi.map((e, i) => from.emi[i] + (e - from.emi[i]) * Math.min(1, k)); if (k >= 1) from.emi = [...T.emi];
  key(ZONE.in.uAmb, 'ia', T.amb); key(ZONE.in.uAmbDn, 'ib', T.ambDn); key(ZONE.in.uCh1, 'i1', T.lamp); key(ZONE.in.uCh2, 'i2', T.sky); key(ZONE.in.uCh3, 'i3', T.glow);
  key(ZONE.out.uAmb, 'oa', T.oUp); key(ZONE.out.uAmbDn, 'ob', T.oDn); key(ZONE.out.uCh1, 'o1', T.street); key(ZONE.out.uCh2, 'o2', T.spill); key(ZONE.out.uCh3, 'o3', T.neon);
}

const isIn = (z) => z < ROOM.z1 + 0.1;
// opening patches: [x, y, z, nx, ny, nz (into the room), area]
const PATCH = OPENINGS.flatMap((o) => { const r = [], nu = o.u > 2 ? 3 : 2, nv = 2; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = ((i + 0.5) / nu * 2 - 1) * o.u, b = ((j + 0.5) / nv * 2 - 1) * o.v; r.push(o.top ? [o.x + a, o.y, o.z + b, 0, -1, 0, 4 * o.u * o.v / (nu * nv) * 1.5] : [o.x + a, o.y + b, o.z, 0, 0, -1, 4 * o.u * o.v / (nu * nv)]); } return r; });

// Irradiance channels at a surface point; res = [ch1, ch2, ch3]
function channels(x, y, z, nx, ny, nz, inside, res) {
  let a = 0, b = 0, g = 0;
  for (const l of LAMPS) {
    const out = l.ch === 'street' || l.ch === 'neon'; if (out === inside) continue;
    const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 60) continue;
    const d = Math.sqrt(d2) + 1e-5, nl = Math.max(0, ((nx * dx + ny * dy + nz * dz) / d + 0.18) / 1.18); if (!nl) continue;
    const cone = l.down ? (1 - l.down) + l.down * clamp(dy / d * 1.7 - 0.35) : 1, e = l.i * nl * cone / (d2 + l.r);
    if (l.ch === 'lamp' || l.ch === 'street') a += e; else g += e;
  }
  for (const p of PATCH) {
    const s = inside ? 1 : -1; if (!inside && p[4]) continue;
    const dx = p[0] - x, dy = p[1] - y, dz = p[2] - z, d2 = dx * dx + dy * dy + dz * dz + 0.12, d = Math.sqrt(d2);
    const nl = Math.max(0, ((nx * dx + ny * dy + nz * dz) / d + 0.1) / 1.1), ne = Math.max(0, -(p[3] * dx + p[4] * dy + p[5] * dz) / d * s);
    b += nl * ne * p[6] / (3.1416 * d2) * 1.25;
  }
  res[0] = a; res[1] = b; res[2] = g; return res;
}
const enc = (e) => Math.min(255, Math.sqrt(Math.max(0, e) / EMAX) * 255);
export function bakeChannels(geo, inside) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, A = geo.attributes.aLight.array, r = [0, 0, 0];
  for (let i = 0, n = P.length / 3; i < n; i++) { channels(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], inside, r); A[i * 4 + 1] = enc(r[0]); A[i * 4 + 2] = enc(r[1]); A[i * 4 + 3] = enc(r[2]); }
  geo.attributes.aLight.needsUpdate = true;
}

// ---- probes for moving things: irradiance = P0 + Px*n.x + Py*n.y + Pz*n.z
export const makeProbe = () => ({ uP0: { value: V3(0.5, 0.5, 0.5) }, uPx: { value: V3() }, uPy: { value: V3() }, uPz: { value: V3() }, uFlickP: { value: V3() }, uFlick: U.uFlick });
export function fillProbe(pr, x, y, z, k = 1) {
  const inside = isIn(z), Z = inside ? ZONE.in : ZONE.out, p0 = [0, 0, 0], px = [0, 0, 0], py = [0, 0, 0], pz = [0, 0, 0];
  const up = Z.uAmb.value.toArray(), dn = Z.uAmbDn.value.toArray(), c1 = Z.uCh1.value.toArray(), c2 = Z.uCh2.value.toArray(), c3 = Z.uCh3.value.toArray(); let fl = 0;
  for (let i = 0; i < 3; i++) { p0[i] = (up[i] + dn[i]) / 2; py[i] = (up[i] - dn[i]) / 2; }
  const add = (dx, dy, dz, d, e, col) => { for (let i = 0; i < 3; i++) { const q = e * col[i] * 0.5; p0[i] += q; px[i] += q * dx / d; py[i] += q * dy / d; pz[i] += q * dz / d; } };
  for (const l of LAMPS) {
    if ((l.ch === 'street' || l.ch === 'neon') === inside) continue;
    const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 60) continue; const d = Math.sqrt(d2) + 1e-5;
    const cone = l.down ? (1 - l.down) + l.down * clamp(dy / d * 1.7 - 0.35) : 1, e = Math.min(3, l.i * cone / (d2 + l.r)), warm = l.ch === 'lamp' || l.ch === 'street'; add(dx, dy, dz, d, e, warm ? c1 : c3); if (!warm) fl += e;
  }
  for (const p of PATCH) { if (!inside && p[4]) continue; const dx = p[0] - x, dy = p[1] - y, dz = p[2] - z, d2 = dx * dx + dy * dy + dz * dz + 0.12, d = Math.sqrt(d2), ne = Math.max(0, -(p[3] * dx + p[4] * dy + p[5] * dz) / d * (inside ? 1 : -1)); add(dx, dy, dz, d, ne * p[6] / (3.1416 * d2) * 1.25, c2); }
  const set = (u, a) => { const v = u.value; v.x += (a[0] - v.x) * k; v.y += (a[1] - v.y) * k; v.z += (a[2] - v.z) * k; };
  set(pr.uP0, p0); set(pr.uPx, px); set(pr.uPy, py); set(pr.uPz, pz); return pr;
}
const LB = THREE.ShaderChunk.lights_fragment_begin.replace('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', 'vec3 wnP = ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz; vec3 irradiance = PI * max( vec3( 0.02 ), uP0 + uPx * wnP.x + uPy * wnP.y + uPz * wnP.z );');
const LM = THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', '');
// Light a built-in three.js material from a probe instead of scene ambient lights.
export function probeLit(mat, probe) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey?.() || '';
  mat.onBeforeCompile = (s, r) => { prev?.call(mat, s, r); Object.assign(s.uniforms, probe); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uP0, uPx, uPy, uPz;').replace('#include <lights_fragment_begin>', LB).replace('#include <lights_fragment_maps>', LM); };
  mat.customProgramCacheKey = () => key + 'P'; return mat;
}

// ---- ambient occlusion: many orthographic depth maps averaged on the GPU
export function makeBaker(r, occluders, box, size = 1024) {
  const depth = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true }); depth.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); depth.depthTexture.minFilter = depth.depthTexture.magFilter = THREE.NearestFilter;
  const flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }), sc = new THREE.Scene(); for (const g of occluders) { const m = new THREE.Mesh(g, flat); m.frustumCulled = false; sc.add(m); }
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), c0 = box.getCenter(V3()), R = box.getSize(V3()).length() / 2;
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const acc = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { uP: { value: null }, uN: { value: null }, uD: { value: depth.depthTexture }, uM: { value: new THREE.Matrix4() }, uDir: { value: V3() }, uBias: { value: 0.03 / (2 * R) } },
    vertexShader: 'in vec3 position; void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float; precision highp sampler2D; uniform sampler2D uP, uN, uD; uniform mat4 uM; uniform vec3 uDir; uniform float uBias; out vec4 o;
      void main(){ ivec2 q = ivec2(gl_FragCoord.xy); vec3 n = texelFetch(uN, q, 0).xyz; float w = max(0.0, dot(n, uDir)); if (w <= 0.0) discard; vec3 p = texelFetch(uP, q, 0).xyz + n * 0.022; vec4 s = uM * vec4(p, 1.0); s.xyz = s.xyz * 0.5 + 0.5; float d = texture(uD, s.xy).r; float v = d + uBias >= s.z ? 1.0 : 0.0; o = vec4(v * w, w, 0.0, 1.0); }` });
  const fin = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uS: { value: null } }, vertexShader: acc.vertexShader, fragmentShader: 'precision highp float; uniform sampler2D uS; out vec4 o; void main(){ vec4 s = texelFetch(uS, ivec2(gl_FragCoord.xy), 0); o = vec4(vec3(s.g > 0.0 ? s.r / s.g : 0.5), 1.0); }' });
  const q = new THREE.Mesh(tri, acc); q.frustumCulled = false; const qs = new THREE.Scene(); qs.add(q);
  return {
    // P, N: packed xyz arrays. up: only sample directions from the sky half
    run(P, N, dirs = 64, up = false) {
      const n = P.length / 3, W = 1024, H = Math.ceil(n / W), tp = new Float32Array(W * H * 4), tn = new Float32Array(W * H * 4);
      for (let i = 0; i < n; i++) { tp[i * 4] = P[i * 3]; tp[i * 4 + 1] = P[i * 3 + 1]; tp[i * 4 + 2] = P[i * 3 + 2]; tn[i * 4] = N[i * 3]; tn[i * 4 + 1] = N[i * 3 + 1]; tn[i * 4 + 2] = N[i * 3 + 2]; }
      const T = (d) => { const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }; const a = T(tp), b = T(tn);
      const sum = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
      const oldT = r.getRenderTarget(), ac = r.autoClear, tm = r.toneMapping, se = r.shadowMap.autoUpdate; r.toneMapping = THREE.NoToneMapping; r.shadowMap.autoUpdate = false; r.setClearColor(0, 0);
      r.setRenderTarget(sum); r.clear(); r.autoClear = false; acc.uniforms.uP.value = a; acc.uniforms.uN.value = b; q.material = acc;
      for (let i = 0; i < dirs; i++) {
        const y = up ? 0.06 + 0.92 * (i + 0.5) / dirs : 1 - 2 * (i + 0.5) / dirs, s = Math.sqrt(1 - y * y), t = i * 2.399963, d = V3(Math.cos(t) * s, y, Math.sin(t) * s);
        cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = 0; cam.far = 2 * R; cam.position.copy(c0).addScaledVector(d, R); cam.up.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0); cam.lookAt(c0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
        r.setRenderTarget(depth); r.clear(); r.render(sc, cam);
        acc.uniforms.uM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); acc.uniforms.uDir.value.copy(d); r.setRenderTarget(sum); r.render(qs, cam);
      }
      q.material = fin; fin.uniforms.uS.value = sum.texture; r.setRenderTarget(out); r.render(qs, cam);
      const px = new Uint8Array(W * H * 4); r.readRenderTargetPixels(out, 0, 0, W, H, px); r.setRenderTarget(oldT); r.autoClear = ac; r.toneMapping = tm; r.shadowMap.autoUpdate = se;
      a.dispose(); b.dispose(); sum.dispose(); out.dispose(); const res = new Uint8Array(n); for (let i = 0; i < n; i++) res[i] = px[i * 4]; return res;
    },
    dispose() { depth.dispose(); flat.dispose(); acc.dispose(); fin.dispose(); tri.dispose(); },
  };
}
// darkening where walls, floor and ceiling meet
export function cornerAO(x, y, z, nx, ny, nz) {
  const f = (d) => 1 - 0.42 * Math.exp(-Math.max(0, d) / 0.32); let a = 1;
  if (Math.abs(nx) < 0.7) a *= f(ROOM.x - Math.abs(x)); if (Math.abs(nz) < 0.7) a *= f(z - ROOM.z0) * f(ROOM.z1 - z); if (Math.abs(ny) < 0.7) a *= f(y) * f(ROOM.h - y); return a;
}
