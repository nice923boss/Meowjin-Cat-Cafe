// Sculpts every breed off the main thread; falls back to the main thread where workers are blocked.
import Worker from './sculptWorker.js?worker&inline';
import { sculpt } from './sculpt.js';
import { BREEDS } from './breeds.js';
export async function sculptAll(ids, quality, onOne = () => {}) {
  const queue = [...ids], out = {}, n = Math.min(ids.length, Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 2)));
  const here = async (id) => { await new Promise((r) => setTimeout(r)); return sculpt(BREEDS.find((b) => b.id === id), quality); };
  const lane = async () => {
    let w = null; try { w = new Worker(); } catch { /* blocked: sculpt here instead */ }
    const ask = (id) => new Promise((res, rej) => { w.onmessage = (e) => res(e.data); w.onerror = (e) => { e.preventDefault?.(); rej(new Error(e.message || 'worker failed')); }; w.postMessage({ id, quality }); });
    while (queue.length) { const id = queue.shift(); let d; if (w) try { d = await ask(id); } catch { w.terminate(); w = null; } d ||= await here(id); out[id] = d; onOne(id, d); }
    w?.terminate();
  };
  await Promise.all(Array.from({ length: n }, lane)); return out;
}
