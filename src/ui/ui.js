// All 2D interface: loader, title, tools, cat panel, sheets. Holds no game rules; it reports through `on`.
import { ICON } from './icons.js';
import { ZONES } from '../play/petting.js';

// LINE's own in-app browser has no tabs and would replace this page; the parameter sends the link to the phone's browser
export const LINE_URL = 'https://lin.ee/6hhIzxw' + (/\bLine\//i.test(navigator.userAgent) ? '?openExternalBrowser=1' : '');
export const TRICKS = [[1, 'highFive', '擊掌'], [2, 'spin', '轉圈'], [3, 'beg', '拜託'], [4, 'belly', '躺好']];
export const RANK = ['初次見面', '認得你了', '是朋友了', '很黏你', '完全信任你', '一輩子的貓奴'];
export const TIMES = { day: '午後', dusk: '黃昏', night: '雨夜' };

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v === undefined || v === null || v === false) continue; if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return e;
};
const icon = (n) => h('span', { html: ICON[n] });
const hearts = (n) => h('span', { class: 'hearts', role: 'img', 'aria-label': `好感 ${n} 顆心，滿分 5 顆` }, h('span', { html: Array.from({ length: 5 }, (_, i) => ICON.heart.replace('<svg', `<svg class="${i < n ? 'on' : ''}"`)).join('') }).childNodes.length ? [...h('span', { html: Array.from({ length: 5 }, (_, i) => ICON.heart.replace('<svg', `<svg class="${i < n ? 'on' : ''}"`)).join('') }).childNodes] : []);
const eye = (cx, open, side) => { const w = 92, u = 74 * open, l = 58 * open, t = side * 12; return `M${cx - w} ${t} Q${cx - side * 12} ${-u - 8 * open} ${cx + w} ${-t} Q${cx + side * 16} ${l + 10 * open} ${cx - w} ${t}Z`; };

export class UI {
  constructor(root, touch) {
    this.root = root; this.touch = touch; this.on = {}; document.documentElement.classList.toggle('touch', touch); const f = (n, ...a) => () => this.fire(n, ...a);
    this.load = h('div', { id: 'load' }, h('div', { class: 'face', html: this.faceSVG() }), this.loadText = h('p', { role: 'status' }, h('span', {}, '開店準備中'), '貓咪們還在睡'));
    this.titleEl = h('div', { id: 'title', hidden: true }, h('p', {}, '十隻名貴貓在裡面等你'), h('button', { class: 'enter', type: 'button', onclick: f('enter') }, h('i'), '推門進來'));
    const tool = (id, ic, label, press) => h('button', { class: 'tool', type: 'button', 'data-tool': id, 'aria-pressed': press ? 'false' : null, onclick: f('tool', id) }, h('i'), icon(ic), label);
    this.dock = h('nav', { id: 'dock', 'aria-label': '互動道具', hidden: true }, tool('hand', 'hand', '摸摸', 1), tool('wand', 'wand', '逗貓棒', 1), tool('treat', 'treat', '小魚乾', 1), tool('call', 'call', '呼喚'), tool('photo', 'camera', '拍照'));
    const ib = (id, ic, label) => h('button', { class: 'icon', type: 'button', id: `b-${id}`, 'aria-label': label, title: label, onclick: f(id) }, icon(ic));
    this.top = h('div', { id: 'top', hidden: true }, ib('book', 'book', '貓咪圖鑑'), ib('time', 'day', '換個時段'), ib('sound', 'on', '關掉聲音'), touch ? ib('gyro', 'gyro', '轉動手機看四周') : null, ib('help', 'help', '操作說明'));
    this.line = h('a', { id: 'line', class: 'line', href: LINE_URL, target: '_blank', rel: 'noopener', hidden: true, onclick: f('line') }, icon('line'), this.lineText = h('span', {}, '加入我 LINE@，就能摸貓'));
    this.tag = h('div', { id: 'tag', 'aria-hidden': 'true' }, this.tagIn = h('div')); this.chip = h('button', { class: 'chip', type: 'button', hidden: true, onclick: f('sit') }, '坐下'); this.standB = h('button', { class: 'pill solid', id: 'stand', type: 'button', hidden: true, style: 'position:absolute', onclick: f('stand') }, '起身');
    this.stick = h('div', { id: 'stick', hidden: true, 'aria-hidden': 'true' }, this.knob = h('span', { html: ICON.hand }));
    this.toastEl = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); this.credit = h('div', { id: 'credit' }, '製作者：黃政文');
    this.keys = h('div', { id: 'keys', hidden: true }, h('div', {}, h('kbd', {}, 'W'), h('kbd', {}, 'A'), h('kbd', {}, 'S'), h('kbd', {}, 'D'), '走動'), h('div', {}, '拖曳畫面轉頭，點地板走過去'));
    this.pet = h('section', { id: 'pet', 'aria-label': '撫摸', hidden: true }, h('div', {}, this.petName = h('h2'), this.petMood = h('p', { class: 'mood', role: 'status' })), h('div', { class: 'acts2' }, h('button', { class: 'pill solid', type: 'button', onclick: f('leave') }, '放開手')), this.bar = h('div', { class: 'bar' }, h('i')), this.acts = h('div', { class: 'acts' }));
    this.photo = h('div', { id: 'photo', hidden: true }, h('div', { class: 'frame' }, this.who = h('div', { class: 'who' })), h('div', { class: 'row' }, h('button', { class: 'pill solid', type: 'button', onclick: f('photoOff') }, '收起相機'), h('button', { id: 'shoot', type: 'button', 'aria-label': '按下快門', html: ICON.camera, onclick: f('shoot') }), h('span', { style: 'width:104px' })));
    this.flashEl = h('div', { id: 'flash' }); this.lids = [h('div', { class: 'lid a' }), h('div', { class: 'lid b' })];
    root.append(h('h1', { class: 'sr' }, '喵魔人咖啡館'), this.tag, this.chip, this.stick, this.keys, this.line, this.top, this.toastEl, this.credit, this.dock, this.standB, this.pet, this.photo, this.titleEl, this.flashEl, ...this.lids, this.load);
  }
  fire(n, ...a) { return this.on[n]?.(...a); }

  // ---- loader and opening ----
  faceSVG() { const one = (cx, s) => `<g><clipPath id="c${s > 0 ? 1 : 0}"><path class="lidp" data-cx="${cx}" data-s="${s}" d="${eye(cx, 0.03, s)}"/></clipPath><g clip-path="url(#c${s > 0 ? 1 : 0})"><circle cx="${cx}" cy="-4" r="108" fill="#ff9a2e"/><circle cx="${cx}" cy="6" r="72" fill="#ffc94d"/><ellipse class="pup" cx="${cx}" cy="0" rx="16" ry="58" fill="#1c0f24"/><circle cx="${cx - 24}" cy="-30" r="13" fill="#fff6ea"/></g></g>`; return `<svg viewBox="-260 -100 520 200" aria-hidden="true">${one(-134, 1)}${one(134, -1)}</svg>`; }
  progress(k, name) {
    this.open = Math.max(this.open || 0, k); for (const p of this.load.querySelectorAll('.lidp')) p.setAttribute('d', eye(+p.dataset.cx, 0.03 + 0.97 * this.open ** 1.4, +p.dataset.s)); for (const p of this.load.querySelectorAll('.pup')) p.setAttribute('rx', 14 + 22 * this.open);
    if (name && name !== this.lastName) { this.lastName = name; this.loadText.replaceChildren(h('span', {}, name), '伸懶腰中'); }
  }
  async reveal() { // through the pupil of the right eye
    const p = this.load.querySelectorAll('.pup')[1].getBoundingClientRect(), x = p.left + p.width / 2, y = p.top + p.height / 2, R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 20, el = this.load; this.loadText.style.opacity = 0; el.style.setProperty('--x', `${x}px`); el.style.setProperty('--y', `${y}px`);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) await new Promise((ok) => { const t0 = performance.now(); const f = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 1150)), e = k ** 3; el.style.setProperty('--r', `${e * R}px`); if (k < 1) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); }); el.remove();
  }
  fail(text) { this.loadText.replaceChildren(h('span', {}, '今天開不了門'), text); this.loadText.style.bottom = '22%'; }
  title(on) { this.titleEl.hidden = !on; this.top.hidden = on; this.dock.hidden = on; this.line.hidden = false; this.stick.hidden = on || !this.touch; }
  hint(on) { if (this.touch) return; if (on) this.keys.hidden = false; else this.keys.classList.add('gone'); }
  async blink(fn) { const c = this.root.classList; if (c.contains('shut')) return; c.add('shut'); await new Promise((r) => setTimeout(r, 290)); try { await fn(); } finally { requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => c.remove('shut'), 60))); } }

  // ---- in the room ----
  setTool(id) { for (const b of this.dock.querySelectorAll('[aria-pressed]')) b.setAttribute('aria-pressed', String(b.dataset.tool === id)); }
  setTime(t) { const b = this.top.querySelector('#b-time'); b.innerHTML = ''; b.append(icon(t)); b.title = `現在是${TIMES[t]}，換個時段`; b.setAttribute('aria-label', b.title); return TIMES[t]; }
  setSound(on) { const b = this.top.querySelector('#b-sound'); b.innerHTML = ''; b.append(icon(on ? 'on' : 'off')); b.title = on ? '關掉聲音' : '打開聲音'; b.setAttribute('aria-label', b.title); }
  setGyro(on) { this.top.querySelector('#b-gyro')?.setAttribute('aria-pressed', String(on)); }
  thumb(p, x, y) { const s = this.stick; s.classList.toggle('held', !!p); s.style.transform = p ? `translate(${p.x0 - s.offsetLeft - s.offsetWidth / 2}px,${p.y0 - s.offsetTop - s.offsetHeight / 2}px)` : ''; this.knob.style.transform = `translate(${x}px,${y}px)`; } // the ring comes to the thumb
  setFriends(n) { const b = this.top.querySelector('#b-book'); b.querySelector('b')?.remove(); if (n) b.append(h('b', {}, String(n))); }
  setUnlocked(on) { this.line.classList.toggle('small', on); this.lineText.textContent = on ? 'LINE@' : '加入我 LINE@，就能摸貓'; this.line.setAttribute('aria-label', on ? '開啟 LINE@' : '加入我 LINE@，就能摸貓'); }
  hush() { this.toastEl.replaceChildren(); }
  toast(text, kind = '', ms = 2800) { const p = h('p', { class: kind }, text); while (this.toastEl.children.length > 1) this.toastEl.firstChild.remove(); this.toastEl.append(p); setTimeout(() => { p.classList.add('out'); setTimeout(() => p.remove(), 320); }, ms); }
  nameTag(cat, level, x, y) { const t = this.tag; if (!cat) { if (this.tagCat) { this.tagCat = null; t.classList.remove('show'); } return; } const key = cat.id + level; if (this.tagCat !== key) { this.tagCat = key; this.tagIn.replaceChildren(h('strong', {}, cat.b.name), h('small', {}, cat.b.breed, ' ', hearts(level))); t.classList.add('show'); this.tagW = 0; } const w = (this.tagW ||= this.tagIn.offsetWidth) / 2 + 8; t.style.transform = `translate(${Math.min(innerWidth - w - (this.touch && !this.dock.hidden ? 72 : 0), Math.max(w, x)).toFixed(1)}px,${Math.max(84, y).toFixed(1)}px)`; }
  seat(s, x, y) { const on = !!s; if (this.chip.hidden === on) this.chip.hidden = !on; if (on) { if (this.chipId !== s.id) { this.chipId = s.id; this.chip.textContent = `坐${s.name}`; } this.chip.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; } }
  seated(on) { this.standB.hidden = !on; }

  // ---- petting ----
  covered() { return this.pet.hidden || this.pet.offsetWidth < innerWidth / 2 ? 0 : Math.min(0.42, 1 - this.pet.getBoundingClientRect().top / innerHeight); } // share of the screen under the petting panel
  petOpen(cat, level, part, extra) { this.pet.hidden = false; this.dock.hidden = true; this.standB.hidden = true; this.stick.hidden = true; this.credit.hidden = true; this.petUpdate(cat, level, part, extra); }
  petUpdate(cat, level, part, { lap } = {}) {
    this.petName.replaceChildren(cat.b.name, hearts(level)); this.petName.title = level < 5 ? `再 ${Math.ceil((1 - part) * 100)}% 到下一顆心` : '好感全滿'; const next = TRICKS.find((t) => t[0] > level); const go = (n) => () => this.fire('trick', n);
    this.acts.replaceChildren(...TRICKS.filter((t) => t[0] <= level).map((t) => h('button', { class: 'pill', type: 'button', onclick: go(t[1]) }, t[2])), ...(lap ? [h('button', { class: 'pill', type: 'button', onclick: () => this.fire('lap') }, '抱到腿上')] : []), h('button', { class: 'pill', type: 'button', onclick: () => this.fire('photo') }, '拍照'), ...(next ? [h('button', { class: 'pill', type: 'button', disabled: true }, `${next[0]} 顆心學會${next[2]}`)] : []));
  }
  petMeter(joy, bad, text) { this.bar.firstChild.style.transform = `scaleX(${(bad > 0.25 ? bad : Math.min(1, joy)).toFixed(3)})`; this.bar.classList.toggle('bad', bad > 0.25); if (this.moodText !== text) { this.moodText = text; this.petMood.textContent = text; } }
  petClose() { this.pet.hidden = true; this.dock.hidden = false; this.stick.hidden = !this.touch; this.credit.hidden = false; }

  // ---- camera ----
  photoMode(on, petting) { this.photo.hidden = !on; for (const e of [this.top, this.line, this.credit]) e.hidden = on; this.dock.hidden = on || petting; this.stick.hidden = on || petting || !this.touch; this.pet.hidden = on || !petting; if (on) this.nameTag(null); }
  frameRect() { return this.photo.querySelector('.frame').getBoundingClientRect(); }
  inFrame(names) { const t = names.length ? names.join('、') : '把貓放進框裡'; if (this.who.textContent !== t) this.who.textContent = t; }
  flash() { this.flashEl.classList.remove('go'); void this.flashEl.offsetWidth; this.flashEl.classList.add('go'); }

  // ---- sheets ----
  get busy() { return !!this.dlg; }
  sheet(cls, label, kids, onclose) {
    this.close(); const x = h('button', { class: 'x', type: 'button', 'aria-label': '關閉', html: ICON.close, onclick: () => this.close() }), box = h('div', { class: `sheet ${cls}` }, x, kids), d = h('dialog', { class: 'veil', 'aria-label': label, onclick: (e) => { if (e.target === d) this.close(); }, oncancel: (e) => { e.preventDefault(); this.close(); } }, box);
    d.closeFn = onclose; this.dlg = d; this.root.append(d); d.showModal(); this.fire('sheet', true); return box;
  }
  close() { const d = this.dlg; if (!d) return; this.dlg = null; d.close(); d.remove(); d.closeFn?.(); this.fire('sheet', false); }
  gate(cat) {
    const who = cat ? cat.b.name : null, ask = cat ? `想摸摸${who}嗎？` : '想和貓咪一起玩嗎？';
    this.sheet('gate', ask, [h('div', { class: 'peek', html: this.peekSVG() }), h('h2', {}, ask), h('p', {}, '加入我 LINE@，店裡每一隻貓都能陪你玩：摸摸、逗貓棒、小魚乾、抱到腿上。'), h('div', { class: 'go' }, h('a', { class: 'line', href: LINE_URL, target: '_blank', rel: 'noopener', onclick: () => this.fire('line', cat) }, icon('line'), '加入我 LINE@，開始一起玩'), h('button', { class: 'pill', type: 'button', onclick: () => this.close() }, '先逛逛'))]);
  }
  peekSVG() { return '<svg viewBox="0 0 190 100" aria-hidden="true"><path d="M24 6c4-7 10-6 14-1l30 29a90 90 0 0 1 54 0l30-29c4-5 10-6 14 1 9 22 14 55 14 114H10C10 61 15 28 24 6z" fill="#2b1a33"/><path d="M31 22l22 24-18 18zM159 22l-22 24 18 18z" fill="#ff9ab0"/><g class="blink"><ellipse cx="62" cy="82" rx="24" ry="22" fill="#ffc94d"/><ellipse cx="128" cy="82" rx="24" ry="22" fill="#ffc94d"/><ellipse cx="62" cy="82" rx="8" ry="18" fill="#1c0f24"/><ellipse cx="128" cy="82" rx="8" ry="18" fill="#1c0f24"/><circle cx="55" cy="73" r="5" fill="#fff6ea"/><circle cx="121" cy="73" r="5" fill="#fff6ea"/></g><g fill="#2b1a33" stroke="#fff6ea" stroke-width="3" stroke-linecap="round"><path d="M24 116c-13 0-15-26 2-26s15 26 2 26zM162 116c-13 0-15-26 2-26s15 26 2 26z" stroke="none"/><path d="M21 105v8M31 105v8M159 105v8M169 105v8"/></g></svg>'; }
  help() {
    const rows = this.touch ? [['左下角拖曳', '走動'], ['轉動手機', '環顧四周，右上角的手機圖示可以開關'], ['拖曳畫面', '用手指轉頭'], ['點地板', '走到那裡'], ['點貓咪', '靠近並伸手摸'], ['點椅子', '坐下，貓會跳上你的腿'], ['雙指開合', '拉近、拉遠']] : [['W A S D', '走動，按住 Shift 走快一點'], ['拖曳畫面', '轉頭看四周'], ['點地板', '走到那裡'], ['點貓咪', '靠近並伸手摸，按住拖曳就是順毛'], ['點椅子', '坐下，貓會跳上你的腿'], ['滾輪', '拉近、拉遠'], ['1 2 3', '摸摸、逗貓棒、小魚乾'], ['C', '呼喚附近的貓'], ['P', '拍照'], ['B', '貓咪圖鑑'], ['Esc', '離開目前的動作']];
    this.sheet('help', '操作說明', [h('h2', {}, '在店裡怎麼玩'), h('dl', {}, rows.flatMap(([a, b]) => [h('dt', {}, a.split(' ').length > 1 ? a.split(' ').map((k) => h('kbd', {}, k)).flatMap((k, i) => i ? [' ', k] : [k]) : h('kbd', {}, a)), h('dd', {}, b)])), h('p', { class: 'foot' }, '每隻貓喜歡和討厭被摸的地方不一樣。看耳朵和尾巴：耳朵往後貼、尾巴甩來甩去，就換個地方摸。好感和照片只存在這台裝置。')]);
  }
  book(cats, info, first) { // info(cat) -> { level, part, learned, thumb, portrait, fed, lap, shots }
    let cur = first || cats[0]; const page = h('div', { class: 'page', 'data-panel': '', tabindex: '0', 'aria-live': 'polite' }), list = h('ul'), pic = (c) => { const i = info(c); if (i.thumb) return h('img', { src: i.thumb, alt: `你拍的${c.b.name}` }); const k = document.createElement('canvas'); k.width = k.height = 260; k.getContext('2d').drawImage(i.portrait, 0, 0, 260, 260); return k; };
    const show = (c) => {
      cur = c; for (const b of list.querySelectorAll('button')) b.setAttribute('aria-current', String(b.dataset.id === c.id)); const i = info(c), b = c.b, zone = (l) => { const k = l.filter((z) => i.learned.includes(z)), n = l.length - k.length; return [k.map((z) => ZONES[z]).join('、'), n ? `還有 ${n} 處等你發現` : ''].filter(Boolean).join('，'); };
      page.replaceChildren(h('div', { class: 'pic' }, pic(c), h('small', {}, i.thumb ? '你拍的照片' : '幫牠拍一張，換成你的照片')), h('h3', {}, b.name), h('p', {}, b.breed), h('p', {}, b.bio), h('dl', {}, ...[['好感', [hearts(i.level), ' ', RANK[i.level]]], ['原產地', b.origin], ['性別', b.sex], ['個性', b.tag], ['愛被摸', zone(b.love)], ['別碰', zone(b.hate)], i.fed || i.lap || i.shots ? ['回憶', [i.shots && `合照 ${i.shots} 張`, i.fed && `餵過 ${i.fed} 次小魚乾`, i.lap && `在你腿上睡過 ${i.lap} 次`].filter(Boolean).join('，')] : null].filter(Boolean).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])), h('button', { class: 'pill hot find', type: 'button', onclick: () => { this.close(); this.fire('find', c); } }, `去找${b.name}`)); page.scrollTop = 0;
    };
    list.append(...cats.map((c) => { const i = info(c); return h('li', {}, h('button', { type: 'button', 'data-id': c.id, onclick: () => { this.fire('click'); show(c); } }, pic(c), h('span', {}, h('strong', {}, c.b.name), hearts(i.level)))); })); const n = cats.filter((c) => info(c).level >= 2).length;
    this.sheet('book', '貓咪圖鑑', [h('header', {}, h('h2', {}, '貓咪圖鑑'), h('p', {}, n === cats.length ? '全店的貓都是你的朋友' : `十隻貓裡，${n ? `有 ${n} 隻是你的朋友` : '還沒有一隻是你的朋友'}`), n === cats.length ? h('button', { class: 'pill hot', type: 'button', onclick: () => this.fire('cert') }, '看榮譽貓奴證') : null), list, page]); show(cur);
  }
  print(canvas, name, { again, title = '照片' } = {}) {
    const url = canvas.toDataURL('image/jpeg', 0.92), blob = new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.92)), share = !!navigator.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] });
    const save = async (e) => { const b = e.currentTarget, a = h('a', { href: URL.createObjectURL(await blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); b.textContent = '已儲存'; };
    this.sheet('print', title, [h('img', { src: url, alt: title }), h('div', { class: 'row' }, h('button', { class: 'pill hot', type: 'button', onclick: save }, `儲存${title}`), share ? h('button', { class: 'pill', type: 'button', onclick: async () => { try { await navigator.share({ files: [new File([await blob], name, { type: 'image/jpeg' })] }); } catch { /* the visitor closed the share menu */ } } }, '分享') : null, h('button', { class: 'pill', type: 'button', onclick: () => { this.close(); again?.(); } }, again ? '再拍一張' : '收好'))]).querySelector('.x').remove();
  }
}
