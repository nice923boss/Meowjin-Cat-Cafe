// Every perch must be reachable from every other one, and every floor point must be able to reach every perch.
globalThis.document = { createElement: () => ({ getContext: () => null }) };
const { PERCHES, route, free, perch, findPath } = await import('../src/world/nav.js');
let n = 0, bad = []; const t0 = performance.now();
for (const a of PERCHES) for (const b of PERCHES) { if (a === b) continue; n++; const r = route({ perch: a, x: a.x, z: a.z }, { perch: b }); if (!r || !r.length) bad.push(a.id + '>' + b.id); }
const spots = [[0, 3.5], [-5.8, 3.6], [5.8, 3.6], [-2.2, -2.9], [5.2, -2.6], [2, 1], [-2, 1], [0, 6.5], [-6.2, -2.4]];
for (const [x, z] of spots) { if (!free(x, z)) bad.push('blocked ' + x + ',' + z); for (const p of PERCHES) { n++; if (!route({ x, z }, { perch: p })) bad.push(`${x},${z}>${p.id}`); if (!route({ perch: p, x: p.x, z: p.z }, { x, z })) bad.push(`${p.id}>${x},${z}`); } }
// crowded: with random cats occupying perches a route may fail, but it must never throw or pass through an occupied one
let crowd = 0; for (let i = 0; i < 1500; i++) { for (const p of PERCHES) p.cat = Math.random() < 0.2 ? {} : null; const a = PERCHES[i % PERCHES.length], b = PERCHES[(i * 7 + 3) % PERCHES.length]; if (a === b) continue; b.cat = null; const r = route({ perch: a, x: a.x, z: a.z }, { perch: b }); if (!r) { crowd++; continue; } for (const s of r) if (s.perch && s.perch !== a && s.perch !== b && s.perch.cat && s.type === 'settle') bad.push('through ' + s.perch.id); }
console.log(n, 'routes', bad.length, 'bad', bad.slice(0, 12).join(' '), '| crowded no-route', crowd, '/1500 |', Math.round(performance.now() - t0) + 'ms'); process.exit(bad.length ? 1 : 0);
