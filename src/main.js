// Entry point: wires the café, the visitor and the interface together.
import './generated/fonts.css';
import './ui/styles.css';
import * as THREE from 'three';
import { createRenderer } from './core/renderer.js';
import { detect, Governor } from './core/quality.js';
import { Input } from './core/input.js';
import { Gyro } from './core/gyro.js';
import { Sound } from './core/audio.js';
import { clamp, lerp, damp } from './core/math.js';
import { Cafe } from './cafe.js';
import { BREEDS } from './cat/breeds.js';
import { URGE } from './cat/brain.js';
import { SEATS } from './world/layout.js';
import { paw } from './world/decals.js';
import { Player, nearestOpen } from './play/player.js';
import { Petting, ZONES } from './play/petting.js';
import { makeGlove } from './play/glove.js';
import { Wand } from './play/toys.js';
import { Treats } from './play/treats.js';
import { Blanket } from './play/blanket.js';
import { Fx } from './play/fx.js';
import { Progress } from './play/progress.js';
import { pickCat, pickSeat, pickFloor } from './play/pick.js';
import { boneWorld, rayFurniture, sees } from './play/touch.js';
import { snap, thumb, polaroid, certificate, portraits } from './play/photo.js';
import { UI, RANK, TRICKS, TIMES } from './ui/ui.js';

const q = detect(), stage = document.getElementById('stage'), progress = new Progress(), sound = new Sound(), ui = new UI(document.getElementById('ui'), q.touch), NEXT = { day: 'dusk', dusk: 'night', night: 'day' };
const localTime = () => { const h = new Date().getHours(); return h >= 6 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'dusk' : 'night'; };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, debug = new URLSearchParams(location.search);

boot().catch((e) => { console.error(e); ui.fail('載入時出了狀況，請重新整理再試一次。'); });

async function boot() {
  const r = createRenderer({ antialias: q.aa }); if (!r) return ui.fail('這個瀏覽器不支援 WebGL 2，請更新瀏覽器，或改用新版 Chrome、Edge、Safari。');
  const el = r.domElement; el.tabIndex = 0; el.setAttribute('aria-label', '喵魔人咖啡館店內，拖曳可以轉頭'); r.shadowMap.autoUpdate = false; r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); stage.append(el);
  el.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
  const cafe = new Cafe(r, q); ui.progress(0.02);
  await cafe.build((k) => ui.progress(k * 0.94, `正在叫醒${BREEDS[Math.min(9, Math.floor(k * 10))].name}`)); cafe.setTime(debug.get('time') || localTime());
  const faces = portraits(cafe); ui.progress(0.97); play(r, cafe, faces);
}

function play(r, cafe, faces) {
  const el = r.domElement, gyro = new Gyro((on) => ui.setGyro(on)), player = new Player(cafe, gyro), glove = makeGlove(cafe.probe); cafe.scene.add(glove.root); cafe.world.hideForEnv.push(glove.root); glove.root.visible = false;
  const fx = new Fx(cafe.scene), petting = new Petting(cafe, player, glove), wand = new Wand(cafe, player, glove), treats = new Treats(cafe, player, glove, fx), blanket = new Blanket(cafe), input = new Input(el), mark = pawMark(cafe);
  const S = { mode: 'title', tool: 'hand', camera: false, goal: null, hover: null, frame: 0, walked: 0, told: 0, shotAt: {}, blinkAt: 0 };
  input.zone = (x, y) => q.touch && S.mode === 'walk' && !S.camera && !petting.cat && x < innerWidth * 0.45 && y > innerHeight * 0.45; input.enabled = false; cafe.live = progress.s.unlocked; for (const c of cafe.cats) c.bond = progress.level(c.id);
  const at = (c, y = 0.3) => [c.x, c.y + y, c.z], V = new THREE.Vector3();
  const project = (x, y, z) => { V.set(x, y, z).project(cafe.cam); return V.z < 1 && V.z > -1 ? { x: (V.x + 1) / 2 * innerWidth, y: (1 - V.y) / 2 * innerHeight } : null; };
  const headOf = (c) => { const p = boneWorld(c, 5, new THREE.Vector3()); return p; };
  const near = (n = 9, f = () => true) => cafe.cats.filter(f).map((c) => ({ c, d: Math.hypot(c.x - player.x, c.z - player.z) })).filter((o) => o.d < n).sort((a, b) => a.d - b.d).map((o) => o.c);

  // ---- friendship ----
  const extra = (c) => ({ lap: progress.level(c.id) >= 2 && !player.seat });
  const panel = () => { const c = petting.cat; if (c) ui.petUpdate(c, progress.level(c.id), progress.part(c.id), extra(c)); };
  function earn(c, v) {
    const up = progress.add(c.id, v); if (!up) return; c.bond = up; c.happy = 1; panel(); friends(); sound.play('confirm'); const p = headOf(c); fx.burst('heart', p.x, p.y + 0.12, p.z, 9); const t = TRICKS.find((x) => x[0] === up);
    ui.toast(up === 5 ? `${c.b.name}把你當成一輩子的貓奴了` : `${c.b.name}：${RANK[up]}${t ? `，學會${t[2]}` : ''}`, 'level', 3600);
    if (!progress.s.finale && cafe.cats.every((k) => progress.level(k.id) >= 2)) { progress.set({ finale: true }); setTimeout(diploma, 2600); }
  }
  const friends = () => ui.setFriends(cafe.cats.filter((c) => progress.level(c.id) >= 2).length);
  const tip = (k, text, ms = 5200) => { if (progress.tip(k)) ui.toast(text, '', ms); };
  const picture = (c) => new Promise((ok) => { const u = progress.s.photos[c.id]; if (!u) return ok(faces[c.id]); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(faces[c.id]); i.src = u; });
  async function diploma() { const heads = await Promise.all(cafe.cats.map(picture)); sound.play('star'); ui.print(await certificate(cafe.cats.map((c) => c.b.name), heads), '榮譽貓奴證.jpg', { title: '榮譽貓奴證' }); }

  // ---- LINE@ opens every interaction ----
  let waiting = null;
  const allowed = (c = null) => { if (progress.s.unlocked) return true; waiting = c; sound.play('ui'); ui.gate(c); return false; };
  function unlock(c) {
    if (progress.s.unlocked) return; progress.set({ unlocked: true }); progress.flush(); cafe.live = true; ui.setUnlocked(true); waiting = c || waiting; setTimeout(() => ui.close());
    const welcome = () => { sound.play('confirm'); ui.toast('全店貓咪互動已開啟', 'level', 3800); for (const k of near(12)) { k.watch(player.s, 4); const p = headOf(k); fx.burst('heart', p.x, p.y + 0.1, p.z, 4); } const w = waiting; waiting = null; if (w && S.mode === 'walk') approach(w); };
    setTimeout(() => { if (!document.hidden) return welcome(); const back = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', back); setTimeout(welcome, 350); }; document.addEventListener('visibilitychange', back); }, 700);
  }

  // ---- walking up to a cat ----
  const drop = () => { const g = S.goal; if (!g) return; S.goal = null; if (petting.cat !== g.cat) g.cat.pet.on = false; };
  function approach(c) {
    drop(); if (petting.cat) petting.stop(); S.goal = { cat: c, x: c.x, z: c.z, t: 0 }; c.pet.on = true; c.urge(() => c.petted(), URGE.pet, 'pet'); if (reach(c)) return; route(c);
  }
  const reach = (c) => { const d = Math.hypot(c.x - player.x, c.z - player.z); if (d < 1.9 || (!player.path && S.goal.t > 0.3 && d < 3.4)) { drop(); petting.start(c); return true; } return false; };
  function route(c) { const dx = player.x - c.x, dz = player.z - c.z, d = Math.hypot(dx, dz) || 1, n = nearestOpen(c.x + dx / d * 1.1, c.z + dz / d * 1.1); player.walkTo(n[0], n[1]); player.face(c.x, c.z, null); Object.assign(S.goal, { x: c.x, z: c.z }); }
  function chase(dt) {
    const g = S.goal; if (!g) return; g.t += dt; const c = g.cat; if (reach(c)) return; if (g.t > 14) { drop(); return ui.toast(`${c.b.name}跑遠了，再點牠一次`); }
    c.pet.on = true; if (c.busy !== 'pet') c.urge(() => c.petted(), URGE.pet, 'pet'); if (!player.path || Math.hypot(c.x - g.x, c.z - g.z) > 0.9) route(c);
  }

  // ---- tools ----
  function setTool(id) {
    if (S.tool === id) id = 'hand'; if (id !== 'hand' && !allowed()) return; S.tool = id; wand.equip(id === 'wand'); treats.equip(id === 'treat'); ui.setTool(id); sound.play(id === 'hand' ? 'ui' : 'pop'); drop(); player.stop(); if (petting.cat) petting.stop();
    if (id === 'wand') { player.face(player.x - Math.sin(player.yaw), player.z - Math.cos(player.yaw), -0.42); tip('wand', q.touch ? '拖曳畫面揮逗貓棒，貓會過來撲' : '移動滑鼠揮逗貓棒，貓會過來撲'); }
    if (id === 'treat') { player.face(player.x - Math.sin(player.yaw), player.z - Math.cos(player.yaw), -0.42); tip('treat', '點地板丟小魚乾，聞到的貓會跑過來'); }
  }
  function call() {
    if (!allowed()) return; if (cafe.call && cafe.call.t > 2.5) return; cafe.call = { x: player.x, y: 1.2, z: player.z, t: 5 }; sound.play('pop', { rate: 1.25 }); fx.burst('note', player.x - Math.sin(player.yaw) * 0.9, player.y - 0.25, player.z - Math.cos(player.yaw) * 0.9, 4);
    const come = near(10, (c) => c.prio < URGE.social + 1 && !c.asleep).sort((a, b) => b.b.social + b.bond * 0.3 - a.b.social - a.bond * 0.3).slice(0, 3); come.forEach((c, i) => setTimeout(() => { c.say(i ? 'meow' : 'chirp'); c.urge(() => c.greet(i), URGE.social, 'called'); }, 500 + i * 450)); if (come.length) player.face(player.x - Math.sin(player.yaw), player.z - Math.cos(player.yaw), Math.min(player.pitch, -0.34));
    ui.toast(come.length ? `${come.map((c) => c.b.name).join('、')}聽到了` : '大家都在忙，等一下再叫');
  }
  const seatOf = () => { let best = null; for (const s of SEATS) { const d = Math.hypot(s.x - player.x, s.z - player.z); if (d < 2.4 && (!best || d < best.d)) best = { s, d }; } return best?.s; };
  const sit = (s) => { if (!s || player.seat) return; drop(); player.sit(s.id); };
  player.on.sit = () => { ui.seated(true); sound.play('step_a', { gain: 0.7, rate: 0.7 }); if (progress.s.unlocked) tip('sit', '坐著等一下，會有貓跳到你腿上'); }; player.on.stand = () => { ui.seated(false); };
  function toLap() {
    const c = petting.cat; if (!c) return; const s = SEATS.map((o) => ({ o, d: Math.hypot(o.x - player.x, o.z - player.z) })).sort((a, b) => a.d - b.d)[0].o; petting.stop(); ui.toast(`帶${c.b.name}去坐${s.name}`);
    const go = () => { sit(s); c.cool.lap = 0; cafe.lapWanted = c; const hop = (n) => { if (player.seat && c.urge(() => c.lap(player.s.seat), URGE.lap, 'lap')) return; if (player.seat && n) setTimeout(hop, 200, n - 1); else if (cafe.lapWanted === c) cafe.lapWanted = null; }; hop(15); }; if (Math.hypot(s.x - player.x, s.z - player.z) < 1.3) go(); else if (!player.walkTo(s.x - Math.sin(s.yaw) * 0.7, s.z - Math.cos(s.yaw) * 0.7, go)) go();
  }

  // ---- petting ----
  petting.on = {
    start: (c) => { S.mode = 'pet'; if (S.tool !== 'hand') { S.tool = 'hand'; wand.equip(false); treats.equip(false); ui.setTool('hand'); } ui.petOpen(c, progress.level(c.id), progress.part(c.id), extra(c)); ui.nameTag(null); ui.seat(null); sound.play('pop'); tip('pet', q.touch ? '手指按住貓咪慢慢滑，就是順毛' : '在貓咪身上按住滑鼠慢慢滑，就是順毛'); },
    stop: () => { S.mode = 'walk'; ui.petClose(); ui.seated(!!player.seat); player.zoomTo = 1; if (S.camera) camera(false); },
    learn: (c, z, loved) => { if (!progress.learn(c.id, z)) return; sound.play(loved ? 'star' : 'ui'); earn(c, loved ? 5 : 1); ui.toast(loved ? `發現：${c.b.name}最愛被摸${ZONES[z]}` : `記住：${c.b.name}不喜歡被摸${ZONES[z]}`); },
    heart: (c, p) => fx.emit('heart', p.x, p.y + 0.02, p.z), xp: (c, v) => earn(c, v), bliss: (c) => { const p = headOf(c); fx.burst('heart', p.x, p.y + 0.1, p.z, 7); sound.play('trill', { at: at(c), rate: c.b.pitch }); },
  };
  const mood = (c) => { const p = c.pet; return p.anger > 0.6 ? '尾巴甩起來了，快換個地方' : p.anger > 0.25 ? '耳朵往後貼，不喜歡這裡' : p.joy >= 1 ? '整隻融化了' : p.joy > 0.6 ? '呼嚕呼嚕響個不停' : p.joy > 0.25 ? '瞇起眼睛，很舒服' : petting.stroking ? '正在認識你的手' : '等你伸手'; };
  const petPtr = () => { const p = input.hover; return !petting.cat || S.camera || !p || ui.busy ? null : { x: p.x, y: p.y, down: !p.free, type: p.type, orbit: p.orbit }; };

  // ---- camera ----
  function camera(on) {
    if (S.camera === on) return; S.camera = on; ui.hush(); if (on) { drop(); player.stop(); ui.seat(null); } else player.zoomTo = 1; ui.photoMode(on, !!petting.cat); ui.standB.hidden = on || !player.seat || !!petting.cat; sound.play('ui'); if (on) tip('photo', gyro.on ? '轉動手機取景，雙指拉近' : q.touch ? '拖曳取景，雙指拉近' : '拖曳取景，滾輪拉近，空白鍵拍照');
  }
  const inFrame = (f, exact) => cafe.cats.map((c) => { if (!c.g.visible) return null; const h = headOf(c), p = project(h.x, h.y + 0.03, h.z); if (!p || p.x < f.left + 4 || p.x > f.right - 4 || p.y < f.top + 4 || p.y > f.bottom - 4) return null; const d = V.copy(h).sub(cafe.cam.position).length(); if (d > 8 || (c !== petting.cat && [0.12, 0, -0.14].every((y) => { V.copy(h); V.y += y; if (exact) return !sees(cafe, cafe.cam.position, V, 0.35); V.sub(cafe.cam.position); const l = V.length(); return rayFurniture(cafe.cam.position, V.normalize()) < l - 0.35; }))) return null; return { c, d, p }; }).filter(Boolean).sort((a, b) => a.d - b.d);
  async function shoot() {
    if (!S.camera || ui.busy) return; const f = ui.frameRect(), got = inFrame(f, true); sound.play('shutter'); ui.flash(); mark.visible = false; const shot = snap(cafe, 1080, 1350, f), k = shot.width / f.width, names = got.map((o) => o.c.b.name), now = performance.now();
    got.forEach(({ c, d, p }, i) => { const size = clamp(0.42 / d * innerHeight / Math.tan(cafe.cam.fov * Math.PI / 360) / 2 * k * 1.15, 150, shot.width); if (d < 4.5 && (i === 0 || d < 2.5)) progress.set({ photos: { ...progress.s.photos, [c.id]: thumb(shot, (p.x - f.left) * k, (p.y - f.top) * k, size) } }); progress.count('shots', c.id); if (now - (S.shotAt[c.id] || -1e6) > 45000) { S.shotAt[c.id] = now; if (progress.s.unlocked) earn(c, 3); } });
    const card = await polaroid(shot, names.length ? names.slice(0, 4).join('、') + (names.length > 4 ? `等 ${names.length} 隻` : '') : '喵魔人咖啡館', TIMES[cafe.time]); setTimeout(() => { if (S.camera) ui.print(card, `喵魔人咖啡館_${names[0] || '店內'}.jpg`, { again: () => {} }); }, 260);
  }

  // ---- what cats and toys report ----
  cafe.on('voice', (c, kind) => { if (S.mode !== 'title') sound.play(kind === 'chirp' ? 'trill' : c.b.voice, { rate: c.b.pitch || 1, at: at(c), gap: 220 }); });
  cafe.on('sfx', (n, c) => { if (S.mode === 'title') return; if (n === 'crunch') sound.play('crunch', { at: at(c), rate: 1.05 }); else if (n === 'hop') sound.play('bell', { at: at(c), gain: 0.7, gap: 300 }); else sound.play('step_b', { at: at(c), gain: 0.35, rate: 1.7 }); });
  cafe.on('hiss', (c) => { sound.play('hiss', { at: at(c), rate: c.b.pitch || 1 }); const p = headOf(c); fx.burst('anger', p.x, p.y + 0.12, p.z, 3); ui.toast(`${c.b.name}生氣了，讓牠靜一靜`); });
  cafe.on('lap', (c) => { player.look(-0.74); sound.play('trill', { at: at(c), rate: c.b.pitch }); progress.count('lap', c.id); earn(c, 8); ui.toast(`${c.b.name}跳到你腿上了，點牠就能摸`); });
  cafe.on('eaten', (c) => { progress.count('fed', c.id); const p = headOf(c); fx.burst('heart', p.x, p.y + 0.1, p.z, 3); earn(c, 6); });
  cafe.on('catch', (c) => { if (!wand.active || cafe.toy.held) return false; cafe.toy.held = c; sound.play('bell', { at: at(c) }); const p = headOf(c); fx.burst('star', p.x, p.y + 0.1, p.z, 5); earn(c, 4); return true; });
  cafe.on('swat', (c) => { sound.play('bell', { at: at(c), gain: 0.6, rate: 1.2 }); earn(c, 1); });
  cafe.on('trick', (c, t) => { petting.trickDone(); earn(c, 2); const p = headOf(c); fx.burst(t === 'highFive' ? 'star' : 'note', p.x, p.y + 0.12, p.z, 4); if (t === 'highFive') { petting.clapNow(); sound.play('pop', { rate: 0.8 }); } else sound.play('trill', { at: at(c), rate: c.b.pitch }); });
  wand.on.swish = (s) => sound.play('swish', { gain: clamp(s / 9, 0.25, 0.8), rate: 1.15 }); treats.on.toss = () => sound.play('swish', { gain: 0.4, rate: 1.4 }); treats.on.land = (t) => sound.play('step_c', { at: [t.x, t.y, t.z], gain: 0.5, rate: 2 }); treats.on.crumb = (t) => fx.emit('spark', t.x, t.y + 0.02, t.z, { size: 0.02 });
  let foot = 0; player.on.step = (out) => sound.play(out ? ['step_e', 'step_f'][foot++ % 2] : ['step_a', 'step_b', 'step_c', 'step_d'][foot++ % 4], { gain: 0.8, vary: 0.12 }); player.on.door = () => sound.play('doorbell', { gap: 1500 });

  // ---- pointer and keys ----
  input.on = {
    down: (p) => { if (petting.cat && !S.camera) p.orbit = input.ptr.size > 1 || !petting.cast(p.x, p.y, 0.04); if (S.tool === 'wand') wand.ptr = { x: p.x, y: p.y }; },
    drag: (p, dx, dy) => { if (petting.cat) { if (S.camera || p.orbit) petting.orbit(dx, dy); } else if (S.tool === 'wand' && !S.camera && p.type !== 'mouse') wand.ptr = { x: p.x, y: p.y }; else { player.drag(dx, dy, p.type !== 'mouse' && !S.camera); if (p.travel > 12) S.dragged = true; } },
    wheel: (d) => { if (petting.cat) petting.zoom(d); else player.zoomTo = clamp(player.zoomTo * (1 - d * 0.12), 1, 3.2); }, thumb: (p, x, y) => ui.thumb(p, x, y), tap, key,
  };
  function tap(p) {
    if (S.mode !== 'walk' || S.camera || petting.cat) return; const hit = pickCat(cafe, cafe.cam, p.x, p.y, p.type === 'mouse' ? 8 : 22);
    if (S.tool === 'treat') { const f = hit ? { x: hit.cat.x + (player.x - hit.cat.x) * 0.25, z: hit.cat.z + (player.z - hit.cat.z) * 0.25 } : pickFloor(cafe.cam, p.x, p.y) || { x: player.x - Math.sin(player.yaw) * 2, z: player.z - Math.cos(player.yaw) * 2 }; treats.toss(f.x, f.z); return; }
    if (S.tool === 'wand') { if (p.type !== 'mouse') wand.ptr = { x: p.x, y: p.y }; return; }
    if (hit) { if (allowed(hit.cat)) approach(hit.cat); return; } const s = !player.seat && pickSeat(cafe.cam, p.x, p.y); if (s) { const o = s.seat; drop(); sound.play('ui'); if (Math.hypot(o.x - player.x, o.z - player.z) < 1.4) sit(o); else player.walkTo(o.x - Math.sin(o.yaw) * 0.7, o.z - Math.cos(o.yaw) * 0.7, () => sit(o)); return; }
    const f = pickFloor(cafe.cam, p.x, p.y); if (f) { drop(); const g = player.walkTo(f.x, f.z); if (g) { mark.position.set(g[0], 0.012 + (Math.abs(g[1] - 5) < 1 ? 0.02 : 0), g[1]); mark.rotation.y = Math.atan2(g[0] - player.x, g[1] - player.z) + Math.PI; mark.life = 1; sound.play('ui', { gain: 0.5 }); } }
  }
  function key(code, e) {
    if (ui.busy || S.mode === 'title') return; const btn = e.target.closest?.('button,a');
    if (code === 'Escape') { if (S.camera) camera(false); else if (petting.cat) petting.stop(); else if (S.goal) { drop(); player.stop(); } else if (player.seat) player.stand(); else if (S.tool !== 'hand') setTool('hand'); return; }
    if ((code === 'Space' || code === 'Enter') && !btn && S.camera) { e.preventDefault(); return void shoot(); }
    const tool = { Digit1: 'hand', Digit2: 'wand', Digit3: 'treat' }[code]; if (tool && !S.camera) { if (tool !== S.tool) setTool(tool); return; }
    if (code === 'KeyC') call(); else if (code === 'KeyP') camera(!S.camera); else if (code === 'KeyB') book(); else if (code === 'KeyH') ui.help(); else if (code === 'KeyM') ui.on.sound();
    else if (code === 'KeyF' && !petting.cat && !S.camera) { const c = near(3)[0], s = seatOf(); if (c) { if (allowed(c)) approach(c); } else if (s) sit(s); }
  }

  // ---- interface events ----
  const info = (c) => ({ level: progress.level(c.id), part: progress.part(c.id), learned: progress.s.learned[c.id] || [], thumb: progress.s.photos[c.id], portrait: faces[c.id], fed: progress.s.fed[c.id], lap: progress.s.lap[c.id], shots: progress.s.shots[c.id] });
  const book = (c) => { if (S.camera) camera(false); sound.play('ui'); ui.book(cafe.cats, info, c || petting.cat || S.hover); };
  Object.assign(ui.on, {
    enter: () => { if (S.mode !== 'title') return; const asked = q.touch ? gyro.start() : null; sound.start(); sound.setNight(cafe.time === 'night'); sound.mute(!progress.s.sound); S.mode = 'enter'; ui.titleEl.classList.add('out'); player.yaw = player.yaw % (Math.PI * 2); player.enter(() => { S.mode = 'walk'; ui.title(false); input.enabled = true; ui.hint(true); el.focus({ preventScroll: true }); if (progress.s.unlocked) ui.toast('歡迎回來，大家都在等你'); asked?.then((how) => tip('move', `左下角拖曳往前走，${how === 'on' ? '轉動手機' : '拖曳畫面'}環顧四周`)); }); },
    gyro: async () => { sound.play('ui'); if (gyro.on) { gyro.stop(); return ui.toast('改用手指拖曳畫面轉頭'); } const how = await gyro.start(); ui.toast({ on: '轉動手機就能環顧四周', denied: '沒有取得動作感測的權限，請用手指拖曳畫面轉頭', none: '這台裝置沒有動作感測，請用手指拖曳畫面轉頭' }[how]); },
    tool: (id) => id === 'call' ? call() : id === 'photo' ? camera(true) : setTool(id), photo: () => camera(true), photoOff: () => camera(false), shoot, leave: () => petting.stop(), trick: (n) => { petting.trick(n); sound.play('ui'); }, lap: toLap, line: (c) => unlock(c), sit: () => sit(S.seat), stand: () => player.stand(), book: () => book(), help: () => { sound.play('ui'); ui.help(); }, cert: diploma, click: () => sound.play('ui'),
    find: (c) => { if (petting.cat) petting.stop(); if (allowed(c)) approach(c); },
    sound: () => { const on = !progress.s.sound; progress.set({ sound: on }); sound.mute(!on); ui.setSound(on); if (on) sound.play('ui'); },
    time: () => ui.blink(() => { cafe.setTime(NEXT[cafe.time]); sound.setNight(cafe.time === 'night'); ui.toast(`現在是${ui.setTime(cafe.time)}`); }),
    sheet: (open) => { input.release(); input.enabled = !open && S.mode !== 'title' && S.mode !== 'enter'; if (!open) el.focus({ preventScroll: true }); },
  });

  // ---- overlay that follows the scene ----
  function overlay(dt) {
    const f = ++S.frame, free = S.mode === 'walk' && !S.camera && !ui.busy;
    if (free && f % 5 === 0) {
      const h = input.hover; if (!q.touch) { S.hover = h?.free && S.tool !== 'wand' ? pickCat(cafe, cafe.cam, h.x, h.y, 8)?.cat || null : S.hover && !h?.free && h ? null : S.goal?.cat || null; el.style.cursor = S.tool === 'wand' ? 'none' : S.hover || (h?.free && !player.seat && S.tool === 'hand' && pickSeat(cafe.cam, h.x, h.y)) ? 'pointer' : S.tool === 'treat' ? 'crosshair' : 'grab'; }
      else { let best = null; for (const c of near(5.5)) { const p = project(c.x, c.y + 0.25, c.z); if (!p) continue; const m = Math.hypot((p.x / innerWidth - 0.5) * 1.6, p.y / innerHeight - 0.5); if (m < 0.42 && (!best || m < best.m)) best = { c, m }; } S.hover = S.goal?.cat || best?.c || null; }
      S.seat = !player.seat && !S.goal && !player.walking && S.tool === 'hand' ? seatOf() : null;
    }
    if (!free) { ui.nameTag(null); ui.seat(null); } else {
      const c = S.hover, h = c && headOf(c), p = h && project(h.x, h.y + 0.2 * (c.b.scale || 1), h.z); if (p) ui.nameTag(c, progress.level(c.id), p.x, p.y); else ui.nameTag(null);
      const s = S.seat, k = s && project(s.x, s.y - 0.5, s.z); if (k && k.x > 60 && k.x < innerWidth - 60 && k.y > 90 && k.y < innerHeight - 40) ui.seat(s, k.x, Math.min(k.y, innerHeight - 150)); else ui.seat(null);
      if (player.walking && (S.walked += dt) > 1.6) ui.hint(false);
    }
    if (f % 10 === 0) petting.liftTo = petting.cat && !S.camera ? ui.covered() / 2 : 0;
    if (S.camera && f % 8 === 0) ui.inFrame(inFrame(ui.frameRect()).slice(0, 5).map((o) => o.c.b.name)); if (petting.cat && !S.camera) { const c = petting.cat; if (f % 4 === 0) ui.petMeter(c.pet.joy, c.pet.anger, mood(c)); el.style.cursor = petting.hit && input.hover ? 'none' : 'grab'; }
    if (S.tool === 'wand' && free) { const h = input.hover; if (h && h.type === 'mouse') wand.ptr = { x: h.x, y: h.y }; if (h) { const e = 0.16, x = h.x / innerWidth, v = x < e ? (e - x) / e : x > 1 - e ? (1 - e - x) / e : 0; player.yaw += v * 1.5 * dt; } }
    mark.life = Math.max(0, (mark.life || 0) - dt * (player.path ? 0.25 : 2.2)); mark.visible = mark.life > 0; mark.material.opacity = Math.min(1, mark.life * 1.6) * 0.8; mark.scale.setScalar(1 + (1 - mark.life) * 0.12);
    if (cafe.live && f % 40 === 0) for (const c of cafe.cats) if (c.asleep && c.dist < 5 && c.g.visible) { const p = headOf(c); fx.emit('zzz', p.x, p.y + 0.12, p.z, { size: 0.05 }); }
  }

  let last = performance.now(), n = 0, purr = 0, rate = 1; const gov = new Governor(q, (level) => { cafe.level = level; r.setPixelRatio(lerp(q.dprMin, q.dprMax, level)); });
  const resize = () => { r.setSize(innerWidth, innerHeight); cafe.cam.aspect = innerWidth / innerHeight; cafe.cam.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();
  function frame(now) { // the governor may resize the canvas, which empties it, so it has to run before the picture is drawn
    const ms = now - last, dt = clamp(ms / 1000, 0, 0.05); last = now; if (S.mode === 'title' && !still) { player.yaw = Math.sin(now * 0.00022) * 0.045; player.pitch = 0.115 + Math.sin(now * 0.00031) * 0.008; }
    player.update(dt, input.axis()); chase(dt); cafe.update(dt); petting.update(dt, petPtr()); wand.update(dt); treats.update(dt); blanket.update(dt, player.seat); overlay(dt); fx.update(dt);
    let g = 0; for (const c of cafe.cats) { const v = (c.purr || 0) * clamp(1.25 - (petting.cat === c ? 0 : c.dist || 9) / 3); if (v > g) { g = v; rate = 0.8 + (c.b.pitch || 1) * 0.2; } } purr = damp(purr, g, 4, dt); sound.update(dt, { x: player.x, z: player.z, yaw: player.yaw, outside: player.z > 5.1 ? 1 : 0, purr, purrRate: rate, rain: cafe.time === 'night' ? 1 : 0, duck: petting.cat ? 1 : 0 });
    gov.tick(ms); cafe.render(); if (++n === 3) open(); if (n === 24) window.__ready = true;
  }
  async function open() { ui.progress(1, '開門了'); await new Promise((ok) => setTimeout(ok, still ? 0 : 450)); ui.title(true); await ui.reveal(); }
  ui.setTime(cafe.time); ui.setSound(progress.s.sound); ui.setUnlocked(progress.s.unlocked); ui.setTool('hand'); friends(); r.compile(cafe.scene, cafe.cam); r.setAnimationLoop(frame); // toys and effects are still hidden: build their shaders now, not on first use
  document.addEventListener('visibilitychange', () => { sound.hidden(document.hidden); if (document.hidden) progress.flush(); last = performance.now(); }); addEventListener('pagehide', () => progress.flush());
  window.__app = { cafe, S, player, gyro, petting, wand, treats, fx, ui, input, sound, progress, gov, approach, headOf, project };
}

function pawMark(cafe) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); paw(g, 64, 66, 46, '#ff7a3d', 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.visible = false; m.renderOrder = 3; cafe.scene.add(m); cafe.world.hideForEnv.push(m); return m;
}
