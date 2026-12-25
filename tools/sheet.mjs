// Contact sheet: node tools/sheet.mjs out.png cols W H "url1+++url2+++..."  (renders 3 at a time, tiles with PIL)
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const [out, cols, W, H, list, ...rest] = process.argv.slice(2), urls = list.split('+++'), dir = mkdtempSync(join(tmpdir(), 'sheet-')), files = urls.map((_, i) => join(dir, `${i}.png`)), queue = urls.map((_, i) => i);
const one = (i) => new Promise((ok) => { const p = spawn('node', ['tools/shot.mjs', files[i], urls[i], W, H, ...rest], { stdio: ['ignore', 'pipe', 'pipe'] }); let t = ''; p.stdout.on('data', (d) => { t += d; }); p.stderr.on('data', (d) => { t += d; }); p.on('close', () => { const l = t.split('\n').filter((x) => x && !/404|WORLD|\.png \d+ms/.test(x)); if (l.length) console.log(`#${i}`, [...new Set(l)].slice(0, 6).join('\n').slice(0, 1500)); ok(); }); });
await Promise.all([0, 1, 2].map(async () => { while (queue.length) await one(queue.shift()); }));
const py = `import sys\nfrom PIL import Image\no,c,*f=sys.argv[1:];c=int(c);im=[]\nfor p in f:\n  try: im.append(Image.open(p).convert('RGB'))\n  except Exception as e: im.append(None)\nw,h=next(i for i in im if i).size;s=Image.new('RGB',(w*c,h*((len(im)+c-1)//c)))\nfor k,i in enumerate(im):\n  if i: s.paste(i,(k%c*w,k//c*h))\ns.save(o)`;
const r = spawnSync('python', ['-c', py, out, cols, ...files], { encoding: 'utf8' }); if (r.status) console.log(r.stderr); rmSync(dir, { recursive: true, force: true });
