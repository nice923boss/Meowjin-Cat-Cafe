// Shell fur: the body mesh is drawn N times as instances, each pushed further along the combed hair direction.
import * as THREE from 'three';
import { rng } from '../core/math.js';

let strandTex = null;
// R: hair height, G: per-strand tint, BA: direction toward the clump centre
export function strandTexture() {
  if (strandTex) return strandTex;
  const S = 256, d = new Uint8Array(S * S * 4), r = rng(7), H = new Float32Array(S * S), T = new Float32Array(S * S);
  const cells = 52, st = S / cells;
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    const cx = (i + 0.5 + (r() - 0.5) * 0.95) * st, cy = (j + 0.5 + (r() - 0.5) * 0.95) * st;
    const hgt = 0.5 + 0.5 * Math.pow(r(), 0.7), rad = st * (0.62 + 0.28 * r()), tint = r();
    const R = Math.ceil(rad);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const px = Math.floor(cx) + x, py = Math.floor(cy) + y, q = Math.hypot(px + 0.5 - cx, py + 0.5 - cy) / rad;
      if (q >= 1) continue;
      const k = ((py + S) % S) * S + ((px + S) % S), v = hgt * (1 - q * q);
      if (v > H[k]) { H[k] = v; T[k] = tint; }
    }
  }
  const G = 9, pts = [];
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pts.push([(i + 0.15 + 0.7 * r()) * (S / G), (j + 0.15 + 0.7 * r()) * (S / G)]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let bd = 1e9, bx = 0, by = 0;
    for (const p of pts) {
      let dx = p[0] - x, dy = p[1] - y; dx -= Math.round(dx / S) * S; dy -= Math.round(dy / S) * S;
      const q = dx * dx + dy * dy; if (q < bd) { bd = q; bx = dx; by = dy; }
    }
    const k = (y * S + x) * 4;
    d[k] = H[y * S + x] * 255; d[k + 1] = T[y * S + x] * 255; d[k + 2] = 128 + bx * 4; d[k + 3] = 128 + by * 4;
  }
  strandTex = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  strandTex.wrapS = strandTex.wrapT = THREE.RepeatWrapping;
  strandTex.magFilter = THREE.LinearFilter; strandTex.minFilter = THREE.LinearMipmapLinearFilter;
  strandTex.generateMipmaps = true; strandTex.anisotropy = 4; strandTex.needsUpdate = true;
  return strandTex;
}

export const furShared = { uTime: { value: 0 }, uRim: { value: new THREE.Color(0.5, 0.42, 0.38) } };

const wrapLambert = (src) => src.replace('#include <lights_lambert_pars_fragment>',
  THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float dotNL = saturate( ( dot( geometryNormal, directLight.direction ) + 0.2 ) / 1.2 );'));

export function makeFurMaterial(breed, uniforms) {
  const f = breed.fur, m = new THREE.MeshLambertMaterial({ side: THREE.FrontSide });
  m.alphaToCoverage = true;
  m.customProgramCacheKey = () => 'fur2';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, furShared, {
      uStrand: { value: strandTexture() }, uClump: { value: f.clump }, uScale: { value: 19 / (f.len > 0.015 ? 1.5 : 1) * f.density ** 0.5 },
      uSheen: { value: f.sheen || 1 }, uTick: { value: f.tick || 0 }, uLong: { value: Math.min(1, f.len / 0.03) },
    });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aFur; attribute vec3 aTip; attribute vec3 aRoot;
      uniform float uShells, uTime; uniform vec4 uPet; uniform vec3 uPetDir;
      varying vec3 vRest, vRestN, vTip, vRoot; varying float vH, vLen;`)
      .replace('#include <begin_vertex>', `
      float h = (float(gl_InstanceID) + 1.0) / uShells;
      vec3 comb = aFur.xyz;
      float len = aFur.w;
      vec3 toPet = position - uPet.xyz;
      float pet = uPet.w * exp(-dot(toPet, toPet) / 0.0011);
      comb = normalize(comb + uPetDir * pet * 2.5 + 1e-4);
      float sway = sin(uTime * 1.7 + position.z * 22.0 + position.y * 15.0) * 0.06 * smoothstep(0.01, 0.03, len);
      float flat_ = 1.0 - 0.55 * pet;
      vec3 transformed = position + normal * (len * (h - 0.42 * h * h) * 0.84 * flat_) + (comb + vec3(sway, 0.0, 0.0)) * (len * h * sqrt(h) * 0.86);
      transformed.y -= len * h * h * 0.12;
      vRest = position; vRestN = normal; vTip = aTip; vRoot = aRoot; vH = h; vLen = len;`);
    s.fragmentShader = wrapLambert(s.fragmentShader).replace('#include <common>', `#include <common>
      uniform sampler2D uStrand; uniform float uClump, uScale, uSheen, uTick, uLong; uniform vec3 uRim;
      varying vec3 vRest, vRestN, vTip, vRoot; varying float vH, vLen;
      float furAlpha; float furTint;`)
      .replace('#include <map_fragment>', `
      if (vLen < 0.0007) discard;
      vec3 an = abs(vRestN);
      vec3 p3 = vRest * uScale, dx3 = dFdx(p3), dy3 = dFdy(p3);
      vec2 uv, gx, gy;
      if (an.x > an.y && an.x > an.z) { uv = p3.zy; gx = dx3.zy; gy = dy3.zy; }
      else if (an.y > an.z) { uv = p3.xz + 0.37; gx = dx3.xz; gy = dy3.xz; }
      else { uv = p3.xy + 0.71; gx = dx3.xy; gy = dy3.xy; }
      vec4 c0 = textureGrad(uStrand, uv, gx, gy);
      vec2 cl = (c0.ba * 255.0 - 128.0) / 4.0 / 256.0;
      vec4 st = textureGrad(uStrand, uv - cl * vH * vH * uClump * 0.75, gx, gy);
      float foot = max(length(gx), length(gy)) * 256.0;
      float blurry = smoothstep(1.5, 6.0, foot);
      float cut = vH * 0.97;
      float edge = max(fwidth(st.r), 0.08);
      float sharp = clamp((st.r - cut) / edge + 0.5, 0.0, 1.0);
      float soft = clamp(1.25 * (1.0 - vH * vH) , 0.0, 1.0);
      furAlpha = mix(sharp, soft, blurry);
      furAlpha *= smoothstep(0.0006, 0.0018, vLen);
      if (furAlpha < 0.12) discard;
      furTint = mix(st.g, 0.5, blurry);
      vec3 furCol = mix(vRoot, vTip, smoothstep(0.0, 0.75, vH));
      furCol *= mix(1.0, 0.62 + 0.38 * step(0.5, fract(vH * 2.2 + furTint)), uTick);
      furCol *= mix(0.76, 1.08, furTint);
      float occl = mix(1.0, mix(mix(0.6, 0.36, uLong), 1.0, pow(vH, 0.85)), smoothstep(0.0008, 0.005, vLen));
      diffuseColor.rgb = furCol * occl;
      diffuseColor.a = furAlpha;`)
      .replace('#include <opaque_fragment>', `
      float fres = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
      outgoingLight += uRim * uSheen * fres * vH * (0.05 + 0.5 * vTip) * (0.35 + reflectedLight.directDiffuse + reflectedLight.indirectDiffuse);
      #include <opaque_fragment>
      gl_FragColor.a = furAlpha;`);
  };
  return m;
}

export function makeSkinMaterial(breed) {
  const bare = !!breed.wrinkle;
  const m = bare ? new THREE.MeshStandardMaterial({ roughness: 0.62 }) : new THREE.MeshLambertMaterial();
  m.customProgramCacheKey = () => 'skin' + bare;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec4 aFur; attribute vec3 aTip; attribute vec3 aRoot; varying vec3 vBase;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vBase = mix(aTip, aRoot * ${bare ? '1.0' : '0.6'}, smoothstep(0.0003, 0.004, aFur.w));`);
    s.fragmentShader = (bare ? s.fragmentShader : wrapLambert(s.fragmentShader)).replace('#include <common>', '#include <common>\n varying vec3 vBase;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = vBase;')
      .replace('#include <opaque_fragment>', `${bare ? 'float fr = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.5); outgoingLight += vec3(0.75, 0.28, 0.2) * fr * 0.35 * diffuseColor.rgb;' : ''}\n#include <opaque_fragment>`);
  };
  return m;
}

export function makePartsMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'parts';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec3 aMat; varying vec3 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vMat = aMat;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vMat;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * vMat.z;');
  };
  return m;
}

export function makeEyeMaterial(breed, uniforms) {
  const e = breed.eye, m = new THREE.MeshStandardMaterial({ roughness: 0.08, metalness: 0, envMapIntensity: 0.45 });
  m.customProgramCacheKey = () => 'eyes';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { uIrisA: { value: new THREE.Color(...e.a) }, uIrisB: { value: new THREE.Color(...e.b) }, uGlow: { value: e.glow || 0 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec4 aDir; varying vec4 vDir; varying vec3 vEyeV;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vDir = aDir;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uIrisA, uIrisB; uniform float uPupil, uGlow; varying vec4 vDir;
      float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float irisNoise(float a, float r) { float k = a * 26.0; float i = floor(k), f = fract(k); f = f * f * (3.0 - 2.0 * f); return mix(hsh(vec2(mod(i, 163.0), floor(r * 3.0))), hsh(vec2(mod(i + 1.0, 163.0), floor(r * 3.0))), f); }`)
      .replace('#include <map_fragment>', `
      vec3 d = normalize(vDir.xyz);
      // refraction: iris disc sits behind the cornea
      vec3 vv = normalize(vViewPosition);
      vec3 nn = normalize(vNormal);
      vec2 q = d.xy / (0.35 + 0.65 * d.z);
      vec2 par = (vv - nn * dot(vv, nn)).xy * 0.16;
      q -= par;
      float r = length(q) / 1.08, ang = atan(q.y, q.x) + 3.14159;
      float fib = irisNoise(ang, r) * 0.6 + irisNoise(ang * 2.3, r * 1.7) * 0.4;
      vec3 iris = mix(uIrisB, uIrisA, smoothstep(0.95, 0.25, r + (fib - 0.5) * 0.28));
      iris *= 0.72 + 0.5 * fib;
      iris += uIrisA * 0.35 * smoothstep(0.35, -0.75, q.y) * smoothstep(1.0, 0.55, r);
      float w = mix(0.07, 0.62, uPupil), hgt = mix(0.74, 0.70, uPupil);
      vec2 pq = q / vec2(w, hgt);
      float pp = pow(abs(pq.x), mix(1.35, 2.0, uPupil)) + pow(abs(pq.y), 2.0);
      float fw = fwidth(pp) + 0.03;
      float pupil = 1.0 - smoothstep(1.0 - fw, 1.0 + fw, pp);
      iris = mix(iris, uIrisA * 1.1, (1.0 - smoothstep(0.0, 0.55, pp - 1.0)) * (1.0 - pupil) * 0.35);
      iris = mix(iris, vec3(0.004), pupil);
      float limb = smoothstep(0.86, 1.02, r);
      iris = mix(iris, vec3(0.012, 0.008, 0.008), limb);
      iris *= mix(1.0, 0.45, smoothstep(0.15, 0.95, q.y)); // lid shadow
      diffuseColor.rgb = iris;`)
      .replace('#include <opaque_fragment>', `
      outgoingLight += iris * (0.18 + uGlow) * (1.0 - pupil);
      // window shaped catch lights keep the gaze alive in any lighting
      vec3 rf = reflect(-vv, nn);
      vec2 c1 = rf.xy / max(0.2, 1.0 + rf.z) - vec2(-0.30, 0.42);
      float win = smoothstep(0.17, 0.14, max(abs(c1.x) * 1.15, abs(c1.y)));
      win *= 1.0 - 0.55 * smoothstep(0.022, 0.012, min(abs(c1.x), abs(c1.y)));
      float dotl = smoothstep(0.085, 0.055, length(rf.xy / max(0.2, 1.0 + rf.z) - vec2(0.34, -0.36)));
      outgoingLight += vec3(1.0, 0.97, 0.92) * (win * 1.15 + dotl * 0.4);
      #include <opaque_fragment>`);
  };
  return m;
}
