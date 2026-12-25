// The single surface shader for all static geometry: texture-array detail, baked irradiance, one sun, one env cube.
import * as THREE from 'three';
import { U } from './lighting.js';

const VS = /* glsl */`
#include <common>
#include <shadowmap_pars_vertex>
attribute vec4 aMat; attribute vec4 aLight; attribute vec3 color;
varying vec3 vW, vN, vC; varying vec2 vUv; varying vec4 vL; flat varying vec4 vM; varying float vDist;
#ifdef SWAY
uniform float uTime;
#endif
void main(){
  vec3 objectNormal = normal, transformedNormal = normalMatrix * objectNormal;
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  #ifdef SWAY
  { float k = smoothstep(0.02, 0.14, uv.y); vec3 q = worldPosition.xyz * 2.1; worldPosition.xyz += k * 0.012 * vec3(sin(uTime * 1.1 + q.x + q.y), 0.7 * sin(uTime * 1.6 + q.z * 1.7), cos(uTime * 0.9 + q.z)); }
  #endif
  vec4 mvPosition = viewMatrix * worldPosition;
  vW = worldPosition.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = color; vUv = uv; vL = aLight; vM = aMat; vDist = -mvPosition.z;
  gl_Position = projectionMatrix * mvPosition;
  #include <shadowmap_vertex>
}`;
const FS = /* glsl */`
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
precision highp sampler2DArray;
uniform sampler2DArray uA, uB; uniform samplerCube uEnv; uniform float uEnvLod, uEnvK;
uniform vec3 uAmb, uAmbDn, uCh1, uCh2, uCh3, uSunDir, uSunCol, uFog, uBoxMin, uBoxMax, uBoxC; uniform float uFlick, uTime, uWet, uEmi[6];
#ifdef DECALS
uniform sampler2D uDecal;
#endif
#ifdef FLOORMAP
uniform sampler2D uFloor; uniform vec4 uFloorBox;
#endif
varying vec3 vW, vN, vC; varying vec2 vUv; varying vec4 vL; flat varying vec4 vM; varying float vDist;
vec3 envAt(vec3 R, float rough){
  #ifdef BOXED
  vec3 a = (uBoxMax - vW) / R, b = (uBoxMin - vW) / R, t = max(a, b); R = vW + R * max(0.0, min(min(t.x, t.y), t.z)) - uBoxC;
  #endif
  return textureLod(uEnv, vec3(R.x * uEnvFlip, R.yz), rough * uEnvLod).rgb; }
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vW);
  vec3 nx = dFdx(vN), ny = dFdy(vN); float nk = min(max(dot(nx, nx), dot(ny, ny)) * 1.6, 0.55); // thin curved metal: widen the lobe instead of aliasing
  float layer = vM.x, rough = vM.y / 255.0, metal = vM.z / 255.0; vec3 alb = vC; float hgt = 0.5;
  #ifdef DECALS
  alb *= texture(uDecal, vUv).rgb;
  #endif
  if (layer > 0.5) {
    vec4 t = texture(uA, vec3(vUv, layer)); alb *= t.rgb * t.rgb * 1.25; hgt = t.a;
    #ifndef LOWFI
    float fade = 1.0 - smoothstep(4.0, 11.0, vDist);
    if (fade > 0.01) {
      vec3 nt = texture(uB, vec3(vUv, layer)).xyz * 2.0 - 1.0; nt.xy *= fade;
      vec3 dp1 = dFdx(vW), dp2 = dFdy(vW); vec2 du1 = dFdx(vUv), du2 = dFdy(vUv);
      vec3 p2 = cross(dp2, N), p1 = cross(N, dp1), T = p2 * du1.x + p1 * du2.x, B = p2 * du1.y + p1 * du2.y; float im = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
      N = normalize(T * im * nt.x + B * im * nt.y + N * nt.z);
    }
    #endif
    rough = clamp(rough + (0.5 - hgt) * 0.22, 0.06, 1.0);
  }
  alb = mix(vec3(dot(alb, vec3(0.3, 0.55, 0.15))), alb, 0.88) * 0.985 + 0.012; // painted surfaces are never fully pure
  vec4 lt = vL; lt.yzw = lt.yzw * lt.yzw * 4.0;
  #ifdef FLOORMAP
  float fao = texture(uFloor, (vW.xz - uFloorBox.xy) / uFloorBox.zw).r; lt.x = fao;
  #endif
  float ao = lt.x, soft = mix(1.0, ao, 0.75);
  #ifdef OUTSIDE
  float wet = uWet * smoothstep(0.55, 0.95, N.y); alb *= 1.0 - 0.45 * wet; rough = mix(rough, 0.13 + 0.25 * (1.0 - hgt), wet);
  #endif
  vec3 E = mix(uAmbDn, uAmb, N.y * 0.5 + 0.5) * ao * ao + (uCh1 * lt.y + uCh2 * lt.z) * soft + uCh3 * lt.w * uFlick * soft;
  E += E * alb * (1.0 - ao) * 0.6; // bounced colour keeps creases from going grey
  float ndl = dot(N, uSunDir); vec3 sun = vec3(0.0);
  if (ndl > 0.0) {
    float sh = 1.0;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    sh = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, 1.0, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);
    #endif
    sun = uSunCol * ndl * sh;
  }
  rough = sqrt(min(1.0, rough * rough + nk));
  vec3 F0 = mix(vec3(0.04), alb, metal), R = reflect(-V, N); float nv = max(dot(N, V), 1e-3);
  vec4 rr = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04); float a4 = min(rr.x * rr.x, exp2(-9.28 * nv)) * rr.x + rr.y; vec2 AB = vec2(-1.04, 1.04) * a4 + rr.zw; vec3 Fe = F0 * AB.x + AB.y;
  vec3 spec = vec3(0.0); if (vM.y < 209.0 || metal > 0.1) spec = envAt(R, rough) * Fe * (0.25 + 0.75 * ao) * uEnvK;
  vec3 H = normalize(uSunDir + V); float nh = max(dot(N, H), 0.0), a2 = max(rough * rough * rough * rough, 0.002), dd = nh * nh * (a2 - 1.0) + 1.0; spec += sun * Fe * min(a2 / (dd * dd) * 0.25, 12.0);
  vec3 col = alb * (1.0 - metal) * (E + sun) + spec;
  float em = floor(vM.w / 32.0); if (em > 0.5) col += vC * uEmi[int(em + 0.5)] * ((vM.w - em * 32.0) / 31.0) * (em == 3.0 ? uFlick : 1.0);
  #ifdef OUTSIDE
  col = mix(col, uFog, 1.0 - exp(-max(0.0, vDist - 14.0) * 0.022));
  #endif
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`.replace('uniform float uFlick,', 'const float uEnvFlip = 1.0; uniform float uFlick,');

export function makeStaticMaterial(tex, zone, o = {}) {
  const u = THREE.UniformsUtils.clone(THREE.UniformsLib.lights);
  Object.assign(u, U, zone, { uA: { value: tex.A }, uB: { value: tex.B }, uEnv: o.env.tex, uEnvLod: { value: 6 }, uEnvK: o.env.k, uBoxMin: { value: o.env.min }, uBoxMax: { value: o.env.max }, uBoxC: { value: o.env.c }, uFloor: { value: o.floor || null }, uFloorBox: { value: o.floorBox || new THREE.Vector4() }, uDecal: { value: o.decals || null } });
  const d = {}; if (o.floor) d.FLOORMAP = ''; if (o.outside) d.OUTSIDE = ''; else d.BOXED = ''; if (o.low) d.LOWFI = ''; if (o.decals) d.DECALS = ''; if (o.sway) d.SWAY = '';
  return new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, defines: d, lights: true, side: o.side ?? THREE.FrontSide });
}
