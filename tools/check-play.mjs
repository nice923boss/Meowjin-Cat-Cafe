// Plays the café on a simulated clock and fails if anything stops making sense.
// node tools/play.mjs ? tools/check-play.mjs --mobile 375x812   (GAP=slow|zero|fast picks the frame times)
export default async ({ ev, wait, log }) => {
  const gap = process.env.GAP || 'slow'; await wait(1200);
  const r = await ev(async (mode) => {
    const A = window.__app, { cafe, S, player, petting, treats, ui, progress, gov } = A, bad = [], fail = (t) => { if (bad.length < 12) bad.push(t); }, stat = { frames: 0, rounds: 0, reached: 0, called: 0, busy: 0, eaten: 0 };
    ui.on.enter(); let q = []; window.requestAnimationFrame = (f) => q.push(f); await new Promise((ok) => setTimeout(ok, 200));
    cafe.r.render = (s, c) => { s.updateMatrixWorld(); c.updateMatrixWorld(); }; const tick = gov.tick.bind(gov); gov.tick = () => {}; let now = performance.now() + 1000;
    const broken = () => { const p = player.cam; if (![player.x, player.z, player.yaw, player.pitch, p.position.x, p.position.y, p.quaternion.w].every(Number.isFinite)) return 'visitor'; const c = cafe.cats.find((k) => ![k.x, k.y, k.z, k.yaw, k.v, k.look.x, k.look.y, k.look.z, k.rig.ly, k.rig.lp].every(Number.isFinite)); return c && `cat ${c.id} (${c.busy || 'idle'})`; };
    const step = (ms) => { now += ms; const f = q; q = []; if (!f.length) throw new Error('the frame loop stopped'); f.forEach((k) => k(now)); stat.frames++; const b = broken(); if (b) throw new Error(`not a number after ${stat.frames} frames: ${b}`); };
    const ms = () => (mode === 'slow' ? 120 + Math.random() * 200 : mode === 'zero' ? (Math.random() < 0.3 ? 0 : Math.random() < 0.1 ? -30 : 16) : 16.7), run = (sec) => { for (let t = 0; t < sec;) { const g = ms(); step(g); t += Math.min(0.05, Math.max(g, 0) / 1000) || 0.001; } };
    try {
      run(8); progress.set({ unlocked: true }); cafe.live = true; ui.setUnlocked(true); run(1);
      // everyone looks at everyone, and at the visitor
      for (const a of cafe.cats) for (const b of [...cafe.cats, cafe.player]) if (a !== b) { a.watch(b, 1); step(16.7); step(16.7); }
      const T = ui.toast.bind(ui); let said = []; ui.toast = (t, ...a) => { said.push(t); T(t, ...a); };
      for (const t0 = performance.now(); stat.rounds < 60 && performance.now() - t0 < 40000; stat.rounds++) {
        const c = cafe.cats[stat.rounds % cafe.cats.length]; A.approach(c); for (let t = 0; !petting.cat && S.goal && t < 20; t += 0.5) run(0.5);
        if (petting.cat) { stat.reached++; run(2); if (!c.g.visible) fail(`${c.id} is petted but not in view`); petting.stop(); run(1); } else fail(`${c.id} could not be reached`);
        cafe.call = null; said = []; ui.on.tool('call'); if (said.some((t) => t.includes('聽到了'))) stat.called++; else stat.busy++;
        if (stat.rounds % 5 === 0) { treats.re = 1; treats.toss(player.x, player.z - 1.5); const t = cafe.treats.at(-1); for (let k = 0; t && !t.gone && k < 25; k += 0.5) run(0.5); if (t?.gone) stat.eaten++; } run(2);
      }
      if (stat.busy > stat.rounds * 0.1) fail(`nobody came to ${stat.busy} of ${stat.rounds} calls`);
      // quality: slow frames must lower it however slow they are, one hitch must not
      const feed = (level, list) => { Object.assign(gov, { level, hold: 0, rest: 0, sum: 0, n: 0, top: 0, late: 0 }); list.forEach(tick); return gov.level; }, many = (n, v) => Array(n).fill(v);
      for (const v of [28, 45, 150, 400]) if (!(feed(0.8, many(60, v)) < 0.8)) fail(`quality stays up at ${v} ms a frame`); if (feed(0.5, [...many(12, 16), 900, 180, ...many(17, 16)]) < 0.5) fail('one hitch lowers the quality'); if (!(feed(0.5, many(60, 16)) > 0.5)) fail('quality never recovers');
    } catch (e) { fail((e.stack || e.message).slice(0, 400)); }
    return { stat, bad };
  }, gap);
  log(gap, JSON.stringify(r.stat), r.bad.length ? 'BAD\n' + r.bad.join('\n') : 'ok'); if (r.bad.length) throw new Error(`${r.bad.length} problem(s)`);
};
