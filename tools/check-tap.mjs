// Stands in random spots and fails if a cat that can be seen on screen cannot be picked with a tap.
// node tools/play.mjs ?low tools/check-tap.mjs --mobile 375x812
export default async ({ ev, wait, log }) => {
  await wait(800); await ev(() => window.__app.ui.on.enter()); await wait(6500); const all = { views: 0, seen: 0, hit: 0, other: 0, miss: [] };
  for (let part = 0; part < 4; part++) {
    const r = await ev(async (seed) => {
      const { cafe, player } = window.__app, r = cafe.r, gl = r.getContext(), cam = cafe.cam, { pickCat } = await import('/src/play/pick.js'), { nearestOpen } = await import('/src/play/player.js'); r.setAnimationLoop(null); r.setPixelRatio(0.6); r.shadowMap.autoUpdate = false;
      const W = r.domElement.width, H = r.domElement.height, grab = () => { r.render(cafe.scene, cam); const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; }, out = { views: 0, seen: 0, hit: 0, other: 0, miss: [] }; let s = 7 + seed * 7919; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (const t0 = performance.now(); performance.now() - t0 < 6000;) {
        const n = nearestOpen(rnd() * 12 - 6, rnd() * 9 - 4.5), c = cafe.cats[Math.floor(rnd() * cafe.cats.length)], far = n ? Math.hypot(c.x - n[0], c.z - n[1]) : 0; if (far < 1.5 || far > 7) continue; out.views++;
        cam.position.set(n[0], 1.5, n[1]); cam.rotation.set(-0.12, Math.atan2(n[0] - c.x, n[1] - c.z) + (rnd() - 0.5) * 0.4, 0, 'YXZ'); cam.fov = player.cam.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); cafe.scene.updateMatrixWorld();
        const full = grab(), was = c.g.visible; c.g.visible = false; const gone = grab(); c.g.visible = was; const px = []; for (let i = 0; i < W * H; i++) if ([0, 1, 2].reduce((v, k) => v + Math.abs(full[i * 4 + k] - gone[i * 4 + k]), 0) > 40) px.push([i % W, Math.floor(i / W)]); // what changes without the cat is the cat
        if (px.length < 90) continue; const mx = px.reduce((v, p) => v + p[0], 0) / px.length, my = px.reduce((v, p) => v + p[1], 0) / px.length, [tx, ty] = px.reduce((a, p) => ((p[0] - mx) ** 2 + (p[1] - my) ** 2 < (a[0] - mx) ** 2 + (a[1] - my) ** 2 ? p : a));
        const x = (tx + 0.5) / W * innerWidth, y = (1 - (ty + 0.5) / H) * innerHeight; if (x < 5 || x > innerWidth - 5) continue; out.seen++; const h = pickCat(cafe, cam, x, y, 22); if (h?.cat === c) out.hit++; else if (h) out.other++; else out.miss.push(`${c.id} height ${c.y.toFixed(2)} from ${far.toFixed(1)} m`);
      }
      return out;
    }, part);
    for (const k in all) all[k] = k === 'miss' ? [...all.miss, ...r.miss] : all[k] + r[k];
  }
  log(JSON.stringify({ ...all, miss: all.miss.length })); if (all.seen < 100) throw new Error('too few cats in view to judge'); if (all.miss.length > all.seen * 0.01) throw new Error(`cats in view cannot be tapped: ${all.miss.slice(0, 5).join(', ')}`);
};
