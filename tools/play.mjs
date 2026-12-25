// Scripted session: node tools/play.mjs <page> <script.mjs> [--mobile] [WxH]
// BASE picks another server, OUT the folder handed to the script as S.
// The script exports default async ({ p, shot, ev, wait, log }) => {...}; shots are tiled into <scratch>/play.png unless named.
import puppeteer from 'puppeteer-core';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
const args = process.argv.slice(2), mobile = args.includes('--mobile'), [page, script, size] = args.filter((a) => !a.startsWith('--')), [W, H] = (size || (mobile ? '390x844' : '1280x800')).split('x').map(Number), t0 = Date.now();
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 30000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding'] });
const kill = setTimeout(() => { console.log('hard timeout'); b.process()?.kill(); process.exit(1); }, 100000);
const p = (await b.pages())[0]; await p.setViewport({ width: W, height: H, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
if (mobile) await p.setUserAgent({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
let errs = 0; const seen = new Map(), once = (k, t) => { const n = (seen.get(k) || 0) + 1; seen.set(k, n); if (n < 2) console.log(t); };
p.on('console', (m) => { if (['error', 'warn'].includes(m.type())) { if (/favicon|404/.test(m.text())) return; if (m.type() === 'error') errs++; once(m.text().slice(0, 80), `[${m.type()}] ` + m.text().slice(0, 900)); } }); p.on('pageerror', (e) => { errs++; once(e.message, '[pageerror] ' + (e.stack || e.message).slice(0, 500)); });
await p.goto((process.env.BASE || 'http://localhost:5391/') + page, { waitUntil: 'load', timeout: 20000 }); await p.waitForFunction('window.__ready === true', { timeout: 25000, polling: 100 }); console.log('ready', Date.now() - t0 + 'ms');
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), shot = async (f) => { await p.screenshot({ path: f }); console.log('shot', f.split('/').pop(), Date.now() - t0 + 'ms'); }, ev = (f, ...a) => p.evaluate(f, ...a);
try { await (await import(pathToFileURL(script).href)).default({ p, b, shot, ev, wait, log: console.log, S: process.env.OUT || tmpdir().replaceAll('\\', '/') }); } catch (e) { errs++; console.log('SCRIPT FAILED', e.message); }
console.log('errors', errs); clearTimeout(kill); await b.close(); process.exit(errs ? 2 : 0);
