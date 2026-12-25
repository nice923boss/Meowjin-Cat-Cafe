// Sanity check for sculpted cats: finite numbers, sane bounds, vertex budget. node tools/check-cats.mjs [quality]
import { BREEDS } from '../src/cat/breeds.js';
import { sculpt } from '../src/cat/sculpt.js';
const ql = +(process.argv[2] || 0.7);
for (const b of BREEDS) {
  const t = performance.now(), d = sculpt(b, ql), ms = performance.now() - t, bad = [];
  for (const k of ['body', 'parts', 'eyes']) {
    const g = d[k]; for (const [n, a] of Object.entries(g)) for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) { bad.push(`${k}.${n}[${i}]`); break; }
    let lo = 1e9; for (let i = 1; i < g.position.length; i += 3) lo = Math.min(lo, g.position[i]);
    if (lo < -0.01) bad.push(`${k} below floor ${lo.toFixed(3)}`);
  }
  console.log(b.id.padEnd(11), 'body', d.body.position.length / 3, 'tri', d.body.index.length / 3, 'parts', d.parts.position.length / 3, 'tri', d.parts.index.length / 3, ms.toFixed(0) + 'ms', 'h', d.height.toFixed(3), bad.length ? 'BAD ' + bad.join(', ') : 'ok');
}
