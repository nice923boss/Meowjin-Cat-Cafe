// Assembles the café: geometry, baked light, materials, sun, reflections and time of day.
import * as THREE from 'three';
import { bakeSurfaces } from './textures.js';
import { paintDecals } from './decals.js';
import { Batch } from './kit.js';
import { buildInterior } from './interior.js';
import { buildTree } from './tree.js';
import { buildExterior, makeShopEyes } from './exterior.js';
import { ROOM, LAMPS, TIMES, U, ZONE, applyTime, bakeChannels, makeBaker, cornerAO } from './lighting.js';
import { makeStaticMaterial } from './staticMaterial.js';
import { makeSky, makeGlass } from './sky.js';
import { makeFire } from './fire.js';
import { clamp } from '../core/math.js';

const V3 = (...a) => new THREE.Vector3(...a), tick = () => new Promise((r) => setTimeout(r, 0));
const IN = { min: V3(-7, 0, -5.5), max: V3(7, 3.6, 5), c: V3(0.6, 1.55, 1.7) };
export const FLOOR_BOX = new THREE.Vector4(-7, -5.5, 14, 10.5), STREET_BOX = new THREE.Vector4(-10, 5, 20, 10);

function gridAO(baker, box, w, h, dirs, up, extra) {
  const P = new Float32Array(w * h * 3), N = new Float32Array(w * h * 3); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 3; P[k] = box.x + box.z * (i + 0.5) / w; P[k + 1] = 0.002; P[k + 2] = box.y + box.w * (j + 0.5) / h; N[k + 1] = 1; }
  const ao = baker.run(P, N, dirs, up), px = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { const v = ao[i] * (extra ? extra(P[i * 3], P[i * 3 + 2]) : 1); px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const vertexAO = (baker, g, dirs, up, extra) => { const P = g.attributes.position.array, N = g.attributes.normal.array, ao = baker.run(P, N, dirs, up), A = g.attributes.aLight.array; for (let i = 0; i < ao.length; i++) A[i * 4] = ao[i] * (extra ? extra(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) : 1); };

// Meshes are merged by material and three culls whole meshes, so cut the big ones into floor tiles that share the same vertices: what lies behind the visitor is then skipped.
function tiles(g, size = 4) {
  const I = g.index.array; if (I.length < 120000) return [g]; const P = g.attributes.position.array, by = new Map(), v = V3(), cell = (i, k) => Math.floor((P[I[i] * 3 + k] + P[I[i + 1] * 3 + k] + P[I[i + 2] * 3 + k]) / 3 / size);
  for (let i = 0; i < I.length; i += 3) { const k = cell(i, 0) * 1000 + cell(i, 2); if (!by.has(k)) by.set(k, []); by.get(k).push(I[i], I[i + 1], I[i + 2]); }
  return [...by.values()].map((idx) => { const t = new THREE.BufferGeometry(), box = new THREE.Box3(); for (const [n, a] of Object.entries(g.attributes)) t.setAttribute(n, a); for (const i of idx) box.expandByPoint(v.fromArray(P, i * 3)); t.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); t.boundingBox = box; t.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); return t; });
}

export async function buildWorld(r, q = {}, progress = () => {}) {
  const t0 = performance.now(), log = [], mark = (n) => log.push(`${n} ${Math.round(performance.now() - t0)}`);
  const scene = new THREE.Scene(), tex = bakeSurfaces(r, q.tex || 512); mark('surfaces'); progress(0.12); await tick();
  const decals = await paintDecals(r); mark('decals'); await tick();
  LAMPS.length = 0; const inn = buildInterior(), foliage = new Batch('foliage'); buildTree(inn.props, inn.art, foliage); mark('interior'); progress(0.3); await tick();
  const out = buildExterior(); mark('exterior'); progress(0.42); await tick();
  const G = {}; for (const b of [inn.ground, inn.shell, inn.props, inn.art, foliage, out.facade, out.street, out.outside, out.sign, out.green]) { G[b.name] = b.build(); await tick(); } mark('build');
  // baked occlusion
  const canFloat = !!r.getContext().getExtension('EXT_color_buffer_float') || !!r.getContext().getExtension('EXT_color_buffer_half_float'), dirs = q.dirs || 72; let floorAO = null, streetAO = null;
  if (canFloat) {
    const bi = makeBaker(r, [G.props, G.foliage], new THREE.Box3(V3(-7, -0.05, -5.5), V3(7, 4.6, 5)), q.ao || 1024);
    for (const k of ['props', 'art']) vertexAO(bi, G[k], dirs, false, k === 'props' ? (x, y, z) => 0.78 + 0.22 * Math.min(1, y / 0.35) : null); vertexAO(bi, G.foliage, 48, false); vertexAO(bi, G.shell, dirs, false, cornerAO);
    floorAO = gridAO(bi, FLOOR_BOX, 512, 384, dirs, true, (x, z) => cornerAO(x, 1.8, z, 0, 1, 0)); bi.dispose(); mark('ao-in'); progress(0.55); await tick();
    const bo = makeBaker(r, [G.facade, G.outside, G.green], new THREE.Box3(V3(-10, -0.05, 4), V3(10, 8, 15)), q.ao || 1024); for (const k of ['facade', 'outside', 'sign', 'green']) vertexAO(bo, G[k], 56, false); streetAO = gridAO(bo, STREET_BOX, 512, 256, dirs, true); bo.dispose(); mark('ao-out'); progress(0.68); await tick();
  }
  for (const k of ['ground', 'shell', 'props', 'art', 'foliage']) { bakeChannels(G[k], true); await tick(); } for (const k of ['facade', 'street', 'outside', 'sign', 'green']) { bakeChannels(G[k], false); await tick(); } mark('channels'); progress(0.85);
  // reflections
  const cubeOpt = { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }, mk = (n) => new THREE.WebGLCubeRenderTarget(n, cubeOpt);
  const cubeIn = mk(q.env || 256), cubeOut = mk(q.env || 256), envIn = { tex: { value: cubeIn.texture }, k: { value: 0 }, ...IN }, envOut = { tex: { value: cubeOut.texture }, k: { value: 0 }, min: V3(-30, 0, 4), max: V3(30, 20, 40), c: V3(0, 1.8, 9.5) };
  const low = !!q.low, M = {
    ground: makeStaticMaterial(tex, ZONE.in, { env: envIn, floor: floorAO, floorBox: FLOOR_BOX, low }), shell: makeStaticMaterial(tex, ZONE.in, { env: envIn, low }), art: makeStaticMaterial(tex, ZONE.in, { env: envIn, decals, low }), foliage: makeStaticMaterial(tex, ZONE.in, { env: envIn, side: THREE.DoubleSide, sway: true, low: true }),
    facade: makeStaticMaterial(tex, ZONE.out, { env: envOut, outside: true, low }), street: makeStaticMaterial(tex, ZONE.out, { env: envOut, outside: true, floor: streetAO, floorBox: STREET_BOX, low }), sign: makeStaticMaterial(tex, ZONE.out, { env: envOut, outside: true, decals, low }), green: makeStaticMaterial(tex, ZONE.out, { env: envOut, outside: true, side: THREE.DoubleSide, sway: true, low: true }),
  }; M.props = M.shell; M.outside = M.facade;
  const mesh = {}; for (const [k, g] of Object.entries(G)) { mesh[k] = new THREE.Group(); scene.add(mesh[k]); for (const t of tiles(g, k === 'outside' ? 10 : 4)) { const m = new THREE.Mesh(t, M[k]); m.name = k; m.castShadow = !['ground', 'street', 'art', 'sign'].includes(k); m.receiveShadow = true; m.matrixAutoUpdate = false; mesh[k].add(m); } }
  const sky = makeSky(), glass = makeGlass(envIn.tex, envOut.tex), eyes = makeShopEyes(), fire = makeFire(4.2, 0.1, -5.12); scene.add(sky, glass, eyes, fire);
  const sun = new THREE.DirectionalLight(0xffffff, 1), sc = sun.shadow.camera; sun.castShadow = true; sun.shadow.mapSize.set(q.shadow || 2048, q.shadow || 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.012; sun.shadow.radius = 1.6; Object.assign(sc, { left: -9.6, right: 9.6, top: 8, bottom: -7.5, near: 1, far: 40 }); scene.add(sun, sun.target);
  const cIn = new THREE.CubeCamera(0.05, 60, cubeIn), cOut = new THREE.CubeCamera(0.05, 80, cubeOut); cIn.position.copy(IN.c); cOut.position.copy(envOut.c); scene.add(cIn, cOut);
  const pm = new THREE.PMREMGenerator(r), blank = new THREE.WebGLCubeRenderTarget(4).texture; let pmT = null;
  const W = {
    scene, mesh, G, sun, sky, glass, eyes, tex, decals, envIn, envOut, log, time: null, hideForEnv: [], fire,
    placeSun() { // fit the shadow box around the room, the façade and the terrace as the sun sees them
      const d = U.uSunDir.value, c = V3(0, 2, 2.5); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(d, 22); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
      const right = V3(0, 1, 0).cross(d).normalize(), up = d.clone().cross(right), q = V3(), m = [1e9, -1e9, 1e9, -1e9]; for (const x of [-7.6, 7.6]) for (const y of [0, 5]) for (const z of [-5.7, 9.5]) { q.set(x, y, z).sub(c); const u = q.dot(right), v = q.dot(up); m[0] = Math.min(m[0], u); m[1] = Math.max(m[1], u); m[2] = Math.min(m[2], v); m[3] = Math.max(m[3], v); }
      Object.assign(sc, { left: m[0], right: m[1], bottom: m[2], top: m[3], near: 1, far: 44 }); sc.updateProjectionMatrix();
      const s = U.uSunCol.value, k = Math.max(s.x, s.y, s.z, 1e-4); sun.color.setRGB(s.x / k, s.y / k, s.z / k); sun.intensity = k * Math.PI * 0.55; },
    captureEnv() { const vis = W.hideForEnv.map((o) => [o, o.visible]); vis.forEach(([o]) => { o.visible = false; }); glass.visible = false; const sh = r.shadowMap.needsUpdate; for (const [e, c] of [[envIn, cIn], [envOut, cOut]]) { const own = e.tex.value; e.tex.value = blank; e.k.value = 0; c.update(r, scene); e.tex.value = own; e.k.value = 1; } r.shadowMap.needsUpdate = sh; glass.visible = true; vis.forEach(([o, v]) => { o.visible = v; }); const old = pmT; pmT = pm.fromCubemap(cubeIn.texture); scene.environment = pmT.texture; old?.dispose(); },
    setTime(name) { W.time = name; applyTime(TIMES[name]); r.toneMappingExposure = TIMES[name].exposure[W.inside ?? 1]; fire.userData.gain.value = { day: 0.9, dusk: 0.95, night: 1.05 }[name]; eyes.userData.uGlow.value = TIMES[name].emi[2] * 0.62; eyes.userData.uSlit.value = { day: 0.12, dusk: 0.24, night: 0.42 }[name]; W.placeSun(); r.shadowMap.needsUpdate = true; W.captureEnv(); },
    update(t, cam) {
      if (cam) { const e = eyes.userData, k = e.uLook.value, x = clamp(cam.position.x / 5, -1, 1), y = clamp((cam.position.y - 5.4) / Math.max(3, cam.position.z - 5), -1, 0.4); k.x += (x - k.x) * 0.06; k.y += (y - k.y) * 0.06; const b = t % 6.3; e.uLid.value = b < 0.36 ? Math.sin(b / 0.36 * Math.PI) : 0; }
      if (cam) { W.inside = cam.position.z > 5.1 ? 1 : 0; const e = TIMES[W.time || 'day'].exposure[W.inside]; r.toneMappingExposure += (e - r.toneMappingExposure) * 0.035; } // eyes adapting at the door
      U.uTime.value = t; U.uFlick.value = 0.86 + 0.1 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + 0.08 * Math.sin(t * 23.7) * Math.sin(t * 3.1); },
  };
  mark('scene'); progress(0.95); return W;
}
