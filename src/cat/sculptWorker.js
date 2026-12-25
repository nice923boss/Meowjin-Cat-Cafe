import { sculpt } from './sculpt.js';
import { BREEDS } from './breeds.js';
self.onmessage = ({ data: { id, quality } }) => {
  const d = sculpt(BREEDS.find((b) => b.id === id), quality), bufs = [];
  for (const k of ['body', 'parts', 'eyes']) for (const a of Object.values(d[k])) if (ArrayBuffer.isView(a)) bufs.push(a.buffer);
  self.postMessage(d, [...new Set(bufs)]);
};
