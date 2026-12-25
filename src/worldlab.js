// Development page for the café itself: ?p=x,y,z&t=x,y,z&fov=62&time=day|dusk|night
import * as THREE from 'three';
import { createRenderer } from './core/renderer.js';
import { buildWorld } from './world/world.js';
const q = new URLSearchParams(location.search), v = (k, d) => (q.get(k) || d).split(',').map(Number);
const r = createRenderer(); r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); r.shadowMap.autoUpdate = false;
const cam = new THREE.PerspectiveCamera(+(q.get('fov') || 62), innerWidth / innerHeight, 0.05, 120); cam.position.set(...v('p', '0,1.55,4.2')); cam.lookAt(...v('t', '0,1.4,-5'));
const w = await buildWorld(r, { low: q.has('low') }); w.update(3, cam); for (let i = 0; i < 90; i++) w.update(3, cam); w.setTime(q.get('time') || 'day'); for (let i = 0; i < 200; i++) w.update(3, cam); window.__w = w;
const tr = Object.entries(w.G).map(([k, g]) => `${k}:${(g.index.count / 3000).toFixed(1)}k/${(g.attributes.position.count / 1000).toFixed(1)}kv`).join(' '); console.warn('WORLD', w.log.join(' | '), '||', tr);
let f = 0, t0 = performance.now(); r.setAnimationLoop(() => { r.render(w.scene, cam); if (++f === 4) { r.getContext().finish(); t0 = performance.now(); } if (f === 14) { const px = new Uint8Array(4); r.getContext().readPixels(0, 0, 1, 1, 6408, 5121, px); console.warn('FRAME', ((performance.now() - t0) / 10).toFixed(1) + 'ms', r.info.render.calls, 'calls'); window.__ready = true; } });
