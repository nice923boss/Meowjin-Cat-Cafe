// Development page: ?cat=id,id&view=face|side|front|q&pose=...  Not part of the shipped build.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BREEDS } from './cat/breeds.js';
import { sculpt } from './cat/sculpt.js';
import { createRenderer } from './core/renderer.js';
import { CatModel } from './cat/catModel.js';
import { Rig } from './cat/rig.js';

const q = new URLSearchParams(location.search), ids = (q.get('cat') || 'ragdoll').split(',');
const list = ids[0] === 'all' ? BREEDS : ids.map((i) => BREEDS.find((b) => b.id === i));
const r = createRenderer(); r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcdb9a6);
const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = +(q.get('env') || 0.6);
scene.add(new THREE.HemisphereLight(0xfff1e0, 0x7d6c68, 0.95));
const sun = new THREE.DirectionalLight(0xffe8cc, 1.75); sun.position.set(1.4, 2.4, 1.8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 1.5, bottom: -1.5, near: 0.1, far: 8 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.01; scene.add(sun);
const rim = new THREE.DirectionalLight(0xbfd8ff, 0.5); rim.position.set(-2, 1.4, -2); scene.add(rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: 0x8a6a4f, roughness: 0.8 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.01, 50);
const cats = list.map((b, i) => {
  const m = new CatModel(sculpt(b, +(q.get('ql') || 1)), b), cols = Math.min(5, list.length), row = Math.floor(i / 5);
  m.group.position.set(((i % 5) - (cols - 1) / 2) * 0.42, 0, -row * 0.75); m.group.rotation.y = +(q.get('ry') || 0) * Math.PI / 180;
  m.setShells(+(q.get('sh') || 24)); m.uniforms.uPupil.value = +(q.get('pu') || 0.5);
  const o = +(q.get('lid') || 1), e = b.eye; // rest: lids are modelled closed
  for (const [k, s] of [[31, 1], [32, -1]]) m.bones[k].quaternion.setFromAxisAngle(new THREE.Vector3(Math.cos(e.slant * s * 0.01745), Math.sin(e.slant * s * 0.01745), 0), -(o * (e.up + 22) - 22) * 0.01745);
  for (const [k, s] of [[33, 1], [34, -1]]) m.bones[k].quaternion.setFromAxisAngle(new THREE.Vector3(Math.cos(e.slant * s * 0.01745), Math.sin(e.slant * s * 0.01745), 0), (o * (e.low - 22) + 22) * 0.01745);
  if (q.get('jaw')) m.bones[5].rotation.x = +q.get('jaw') * 0.01745;
  scene.add(m.group); return m;
});
// ?poses=a,b:time,c : one cat per pose, evaluated at the given second
const pl = q.get('poses');
if (pl) {
  cats.forEach((c) => scene.remove(c.group)); const names = pl.split(','), cols = +(q.get('cols') || 5), data = cats[0].data, br = list[0], ang = +(q.get('ry') || 35) * Math.PI / 180;
  cats.length = 0;
  names.forEach((nm, i) => {
    const [nn, tt = '1.2', sp = '0', ph = ''] = nm.split(':'), m = new CatModel(data, br); m.setShells(+(q.get('sh') || 8)); scene.add(m.group); cats.push(m);
    m.group.position.set(((i % cols) - (cols - 1) / 2) * 0.62, 0, -Math.floor(i / cols) * 0.85); m.group.rotation.y = ang;
    const rg = new Rig(m); rg.time = 1; rg.blinkT = 99; rg.set(nn, 0, { speed: +sp, k: +tt }); rg.ctx.t = +tt; if (ph !== '') rg.ctx.phase = +ph; rg.update(0.0001); rg.update(0.0001);
  });
}
const v = q.get('view') || (pl ? 'poses' : 'q'), n = list.length, C = cats[0].data.C;
if (v === 'face') { cam.position.set(0.12, C[1] + 0.03, 1.0); cam.lookAt(0, C[1] - 0.01, C[2]); cam.fov = 17; }
else if (v === 'side') { cam.position.set(1.6, 0.3, 0.02); cam.lookAt(0, 0.2, 0.0); }
else if (v === 'poses') { const cols = +(q.get('cols') || 5), rows = Math.ceil(cats.length / cols); cam.position.set(0, 1.5 + rows * 0.3, 4.2); cam.lookAt(0, 0.1, -(rows - 1) * 0.42); cam.fov = +(q.get('fov') || 38); }
else if (v === 'all') { cam.position.set(0.5, 0.75, 3.2); cam.lookAt(0, 0.2, 0); cam.fov = 17; }
else { cam.position.set(0.75, 0.45, 1.15); cam.lookAt(0, 0.2, 0.0); }
cam.updateProjectionMatrix();
let f = 0; r.setAnimationLoop(() => { r.render(scene, cam); if (++f === 3) window.__ready = true; });

