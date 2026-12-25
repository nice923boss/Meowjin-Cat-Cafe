// Screenshot helper: node tools/shot.mjs out.png "lab.html?cat=ragdoll" [w] [h] [--mobile] ; several "out url" pairs may be joined with +++
import puppeteer from 'puppeteer-core';
const args = process.argv.slice(2), mobile = args.includes('--mobile'), a = args.filter((x) => !x.startsWith('--'));
const W = +(a[2] || 1280), H = +(a[3] || 800);
const kids = [];
setTimeout(() => { console.log('hard timeout, closing browsers'); kids.forEach((b) => b.process()?.kill()); process.exit(1); }, 45000).unref();
const outs = a[0].split('+++'), urls = a[1].split('+++');
const launch = () => puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 9000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
async function shoot(o, url) {
  const br = await launch(); kids.push(br); const p = (await br.pages())[0]; // one browser per shot: hidden tabs do not animate
  await p.setViewport({ width: W, height: H, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  p.on('console', (m) => { if (['error', 'warn'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
  p.on('pageerror', (e) => console.log('[pageerror]', e.message, (e.stack || '').slice(0, 600)));
  const t0 = Date.now();
  await p.goto('http://localhost:5391/' + url, { waitUntil: 'load', timeout: 15000 });
  await p.waitForFunction('window.__ready === true', { timeout: 14000, polling: 100 });
  await p.screenshot({ path: o });
  console.log(o.split('/').pop(), Date.now() - t0 + 'ms');
  await br.close();
}
await Promise.all(outs.map(async (o, i) => {
  try { await shoot(o, urls[i]); } catch (e) { console.log('retry', urls[i], e.message); await shoot(o, urls[i]).catch((e2) => console.log('FAILED', urls[i], e2.message)); }
}));
kids.forEach((b) => b.process()?.kill()); process.exit(0);
