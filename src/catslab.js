// Development page: the café with its cats, driven from tools/play.mjs through window.__cafe
import { createRenderer } from './core/renderer.js';
import { detect } from './core/quality.js';
import { Cafe } from './cafe.js';
const r = createRenderer(); r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); r.shadowMap.autoUpdate = false;
const t0 = performance.now(), c = window.__cafe = new Cafe(r, detect()); await c.build(); c.setTime(new URLSearchParams(location.search).get('time') || 'day'); console.warn('BUILT', Math.round(performance.now() - t0), 'ms');
c.player.z = 3.5; c.cam.position.set(0, 1.55, 4.3); c.cam.lookAt(0, 1, -2);
c.view = (p, t, fov = 62) => { c.cam.position.set(...p); c.cam.fov = fov; c.cam.updateProjectionMatrix(); c.cam.lookAt(...t); };
let last = performance.now(), n = 0; r.setAnimationLoop((t) => { const dt = Math.min(0.05, (t - last) / 1000); last = t; c.update(Math.max(0, dt)); c.render(); if (++n === 20) window.__ready = true; });
