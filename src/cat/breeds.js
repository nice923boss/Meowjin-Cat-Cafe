// Ten pedigree cats: body proportions, coat painting functions and personality data.
import { fbm, noise3, worley, smooth, clamp, lerp } from '../core/math.js';

const hex = (h) => { // sRGB hex to linear rgb
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return [f((h >> 16) & 255), f((h >> 8) & 255), f(h & 255)];
};
const mix = (a, b, t) => { t = clamp(t); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// v: { x,y,z rest position, nx,ny,nz, head,legF,legH,tail,torso weights, legT,tailT 0..1, hx,hy,hz head space, ear, earIn, eye }
const under = (v) => smooth(0.1, -0.75, v.ny) * v.torso; // belly mask
const face = (v, r, cx = 0, cy = -0.25, cz = 0.95) => Math.hypot(v.hx - cx, (v.hy - cy) * 0.9, (v.hz - cz) * 0.8) / r;
const paw = (v, a = 0.72, b = 0.88) => Math.max(v.legF, v.legH) * smooth(a, b, v.legT);

const stripes = (v, freq, warp = 0.5) => {
  const n = fbm(v.x * 22 + 5, v.y * 16, v.z * 18, 3);
  return Math.sin(v.z * freq + n * warp * 9 + Math.abs(v.x) * 24 + v.y * 9);
};
const forehead = (v) => { // the tabby "M"
  const up = smooth(0.15, 0.4, v.hy) * v.head * (1 - v.ear);
  const s = Math.sin(v.hx * 15 + Math.sign(v.hx) * smooth(0.2, 1, v.hy) * 1.2);
  return up * smooth(0.25, 0.75, s);
};
const cheekBars = (v) => v.head * (1 - v.ear) * smooth(0.45, 0.75, Math.abs(v.hx)) * smooth(0.35, 0.8, Math.sin((v.hy + Math.abs(v.hz) * 0.5) * 11 + 0.8)) * smooth(0.5, 0.1, v.hy);
const legBars = (v, f = 24) => Math.max(v.legF, v.legH) * smooth(0.2, 0.7, Math.sin(v.legT * f + noise3(v.x * 60, v.y * 40, v.z * 40)));
const tailRings = (v, f = 34) => v.tail * smooth(-0.1, 0.5, Math.sin(v.tailT * f));

export const BREEDS = [
  {
    id: 'ragdoll', name: '奶泡', breed: '布偶貓', en: 'Ragdoll', origin: '美國加州', sex: '女生', tag: '一抱就融化',
    bio: '被摸到舒服會整隻軟掉，像剛打好的綿密奶泡。走路很慢，因為覺得沒有什麼事值得趕。',
    love: ['chin', 'belly'], hate: ['tail'], treat: 1.1, lazy: 0.8, play: 0.4, social: 1, pitch: 1.05, voice: 'meow_b',
    body: { len: 1.12, girth: 1.12, chest: 1.12, belly: 1.1, leg: 1.02, legR: 1.12 },
    head: { size: 1.06, wide: 1.02, cheek: 1.05, muzzle: 0.98 }, ear: { h: 0.92, w: 1, out: 24 },
    eye: { size: 1.02, slant: 9, up: 43, low: 41, a: hex(0x9fd4ff), b: hex(0x2f6fce) },
    tail: { len: 1.12, r: 1.35 }, fur: { len: 0.026, ruff: 1.45, tail: 1.6, clump: 0.55, density: 1, tuft: 0.7 },
    nose: hex(0xd98f8f), collar: 0x8fc7e8,
    coat(v) {
      const cream = hex(0xf8efe2), white = hex(0xf0e9e0), seal = hex(0x5b4236), beige = hex(0xdcc6a8);
      let c = mix(cream, beige, v.torso * smooth(-0.1, 0.9, v.ny) * (0.55 + 0.3 * fbm(v.x * 14, v.y * 14, v.z * 14)));
      const vee = smooth(0.10, 0.2, Math.abs(v.hx) - Math.max(0, 0.42 - v.hy) * 0.55); // white blaze
      const mask = v.head * smooth(1.25, 0.65, face(v, 1, 0, 0.12, 0.8)) * vee;
      c = mix(c, seal, mask * 0.92);
      c = mix(c, seal, v.ear); c = mix(c, seal, v.tail * smooth(0, 0.12, v.tailT) * 0.95);
      c = mix(c, white, v.torso * smooth(0.02, 0.1, v.z) * smooth(0.5, -0.1, v.ny));
      c = mix(c, white, Math.max(v.legF, v.legH) * smooth(0.25, 0.5, v.legT)); c = mix(c, white, under(v));
      return [c, mix(c, white, 0.14)];
    },
  },
  {
    id: 'golden', name: '焦糖', breed: '金漸層英國短毛貓', en: 'Golden British Shorthair', origin: '英國', sex: '男生', tag: '圓滾滾的吃貨',
    bio: '聽到罐頭聲會從任何地方出現。臉是圓的、肚子是圓的，連走路聲都是圓的。',
    love: ['cheek', 'chin'], hate: ['belly'], treat: 1.6, lazy: 0.7, play: 0.4, social: 0.9, pitch: 0.92, voice: 'meow_a',
    body: { len: 0.96, girth: 1.22, chest: 1.18, belly: 1.2, leg: 0.88, legR: 1.2 },
    head: { size: 1.12, wide: 1.1, cheek: 1.24, muzzle: 0.86 }, ear: { h: 0.72, w: 0.95, out: 30 },
    eye: { size: 1.1, slant: 5, up: 49, low: 51, a: hex(0xd4e58a), b: hex(0x4f9a4a) },
    tail: { len: 0.86, r: 1.4 }, fur: { len: 0.0125, ruff: 1.25, tail: 1.2, clump: 0.2, density: 1.15, tuft: 0.3 },
    nose: hex(0xb8604f), collar: 0xb8322a,
    coat(v) {
      const gold = hex(0xdb9a4e), apricot = hex(0xf6d3a0), dark = hex(0x5e3a1c), cream = hex(0xfbe8cb);
      const n = fbm(v.x * 20, v.y * 20, v.z * 20);
      let c = mix(apricot, gold, clamp(0.55 + 0.45 * v.ny + n * 0.3));
      c = mix(c, dark, v.torso * smooth(0.55, 1, v.ny) * (0.55 + n * 0.4));
      c = mix(c, dark, v.head * smooth(0.55, 1, v.hy) * 0.4 + forehead(v) * 0.35);
      c = mix(c, cream, v.head * smooth(0.75, 0.3, face(v, 1, 0, -0.45, 0.8))); c = mix(c, cream, under(v) * 0.9);
      c = mix(c, dark, v.tail * smooth(0.72, 0.9, v.tailT)); c = mix(c, dark, tailRings(v, 26) * 0.35);
      return [c, mix(c, cream, 0.6)];
    },
  },
  {
    id: 'mainecoon', name: '摩卡', breed: '緬因貓', en: 'Maine Coon', origin: '美國緬因州', sex: '男生', tag: '溫柔的大塊頭',
    bio: '全店體型最大，膽子卻不大。見到喜歡的人不是喵，而是像小鳥一樣啾啾叫。',
    love: ['back', 'cheek'], hate: ['paw'], treat: 1, lazy: 0.5, play: 0.8, social: 0.8, pitch: 0.8, voice: 'meow_a',
    scale: 1.2,
    body: { len: 1.18, girth: 1.12, chest: 1.2, belly: 1.05, leg: 1.08, legR: 1.2 },
    head: { size: 1, wide: 0.98, cheek: 1, muzzle: 1.16, jaw: 1.2 }, ear: { h: 1.18, w: 1, out: 14, lynx: 1 },
    eye: { size: 0.95, slant: 12, up: 37, low: 39, a: hex(0xf0cf6a), b: hex(0x8f8a2c) },
    tail: { len: 1.25, r: 1.5 }, fur: { len: 0.027, ruff: 1.4, tail: 1.355, clump: 0.7, density: 0.95, tuft: 1.3 },
    nose: hex(0xb5695c), collar: 0x3e6b4f,
    coat(v) {
      const base = hex(0xb58a5c), dark = hex(0x2c1d15), pale = hex(0xefe2cd), warm = hex(0xcda06d);
      const n = fbm(v.x * 18, v.y * 18, v.z * 18);
      let c = mix(base, warm, 0.5 + n);
      const st = smooth(-0.05, 0.55, stripes(v, 62, 0.55)) * v.torso * smooth(-0.55, 0.15, v.ny);
      c = mix(c, dark, Math.max(st, v.torso * smooth(0.82, 0.97, v.ny)) * 0.9);
      c = mix(c, dark, forehead(v) * 0.9); c = mix(c, dark, cheekBars(v) * 0.75);
      c = mix(c, dark, legBars(v) * 0.7); c = mix(c, dark, Math.max(tailRings(v, 32), v.tail * smooth(0.85, 0.95, v.tailT)) * 0.85);
      c = mix(c, pale, v.head * smooth(0.62, 0.3, face(v, 1, 0, -0.5, 0.85)));
      c = mix(c, pale, v.torso * smooth(0.06, 0.13, v.z) * smooth(0.35, -0.3, v.ny) * 0.8); c = mix(c, pale, paw(v) * 0.75);
      c = mix(c, dark, v.ear * 0.55);
      return [c, mix(c, pale, 0.3)];
    },
  },
  {
    id: 'persian', name: '舒芙蕾', breed: '波斯貓', en: 'Persian', origin: '伊朗高原', sex: '女生', tag: '優雅的女王',
    bio: '每天要花三小時梳毛，另外三小時欣賞自己梳好的毛。請從臉頰開始摸，並且心懷敬意。',
    love: ['cheek', 'back'], hate: ['belly', 'paw'], treat: 0.8, lazy: 1, play: 0.2, social: 0.6, pitch: 1.12, voice: 'meow_c',
    body: { len: 0.95, girth: 1.18, chest: 1.18, belly: 1.15, leg: 0.8, legR: 1.2 },
    head: { size: 1.12, wide: 1.12, cheek: 1.3, muzzle: 0.5, noseUp: 0.12 }, ear: { h: 0.58, w: 0.8, out: 36 },
    eye: { size: 1.12, slant: 2, up: 47, low: 51, a: hex(0xffd36a), b: hex(0xc9701a) },
    tail: { len: 0.82, r: 1.6 }, fur: { len: 0.034, ruff: 1.4, tail: 1.35, clump: 0.6, density: 1.05, tuft: 0.8 },
    nose: hex(0xc97f78), collar: 0xd9a441,
    coat(v) {
      const white = hex(0xf1ece6), silver = hex(0x9b9ca6);
      const c = mix(white, silver, (v.torso * smooth(0.2, 1, v.ny) + v.tail * 0.6 + v.ear * 0.5 + v.head * smooth(0.5, 1, v.hy) * 0.5) * (0.42 + 0.4 * fbm(v.x * 16, v.y * 16, v.z * 16)));
      return [c, mix(c, white, 0.5)];
    },
  },
  {
    id: 'siamese', name: '拿鐵', breed: '暹羅貓', en: 'Siamese', origin: '泰國', sex: '女生', tag: '店裡的廣播電台',
    bio: '有問必答，沒問也答。你說一句，牠回三句，而且句句都有意見。',
    love: ['chin', 'back'], hate: ['tail'], treat: 1, lazy: 0.3, play: 0.8, social: 1.2, pitch: 1.18, voice: 'meow_e', chatty: 1,
    body: { len: 1.06, girth: 0.84, chest: 0.86, belly: 0.84, leg: 1.1, legR: 0.88 },
    head: { size: 0.95, wide: 0.88, cheek: 0.72, muzzle: 1.22 }, ear: { h: 1.32, w: 1.12, out: 28 },
    eye: { size: 0.95, slant: 20, up: 35, low: 35, a: hex(0x9ccbff), b: hex(0x2457c5) },
    tail: { len: 1.15, r: 0.8 }, fur: { len: 0.0062, ruff: 1, tail: 1, clump: 0.1, density: 1.2, tuft: 0.25 },
    nose: hex(0x3b2a27), collar: 0xe0703a,
    coat(v) {
      const body = hex(0xf1e3cd), fawn = hex(0xd9bf9d), point = hex(0x37251f);
      let c = mix(body, fawn, v.torso * smooth(0, 1, v.ny) * 0.7);
      c = mix(c, point, v.head * smooth(1.15, 0.6, face(v, 1, 0, -0.05, 0.9)) * 0.97);
      c = mix(c, point, v.ear); c = mix(c, point, v.tail * smooth(-0.05, 0.15, v.tailT));
      c = mix(c, point, Math.max(v.legF, v.legH) * smooth(0.45, 0.85, v.legT) * 0.95);
      return [c, mix(c, body, 0.2)];
    },
  },
  {
    id: 'bengal', name: '可頌', breed: '孟加拉貓', en: 'Bengal', origin: '美國', sex: '男生', tag: '客廳裡的小豹',
    bio: '身上的花紋是豹，腦袋裡的電池是核能。逗貓棒拿出來之前，請先做好暖身。',
    love: ['back', 'cheek'], hate: ['belly', 'paw'], treat: 1, lazy: 0.15, play: 1.5, social: 0.8, pitch: 0.95, voice: 'meow_d',
    body: { len: 1.1, girth: 0.96, chest: 0.98, belly: 0.92, leg: 1.08, legR: 1.02 },
    head: { size: 0.95, wide: 0.93, cheek: 0.88, muzzle: 1.08 }, ear: { h: 0.92, w: 0.95, out: 20 },
    eye: { size: 0.98, slant: 13, up: 39, low: 39, a: hex(0xe6e27a), b: hex(0x5f9a3c) },
    tail: { len: 1.02, r: 0.98 }, fur: { len: 0.0058, ruff: 1, tail: 1, clump: 0.05, density: 1.25, tuft: 0.25 },
    nose: hex(0xb8574a), collar: 0x2e8b8b,
    coat(v) {
      const gold = hex(0xe2a255), inner = hex(0xb06f35), dark = hex(0x2d170c), pale = hex(0xf8e6c8);
      let c = mix(gold, pale, smooth(0.2, -0.7, v.ny) * 0.75);
      const [d1, d2, id] = worley(v.x * 24 + 3, v.y * 24, v.z * 17);
      const wob = noise3(v.x * 70, v.y * 70, v.z * 70) * 0.09;
      const r = 0.36 + id * 0.12, ring = smooth(r + 0.1, r + 0.02, d1 + wob) * smooth(r - 0.2, r - 0.12, d1 + wob);
      const gap = smooth(-0.55, -0.2, noise3(v.x * 48 + id * 50, v.y * 48, v.z * 48));
      const on = Math.max(v.torso, Math.max(v.legF, v.legH) * smooth(0.5, 0.2, v.legT));
      c = mix(c, inner, on * smooth(r, r - 0.1, d1 + wob) * 0.8);
      c = mix(c, dark, on * ring * gap * 0.95 * smooth(0.02, 0.1, d2 - d1 + 0.08));
      c = mix(c, dark, v.torso * smooth(0.9, 0.985, v.ny) * 0.75);
      c = mix(c, dark, forehead(v) * 0.92); c = mix(c, dark, cheekBars(v) * 0.85);
      c = mix(c, dark, legBars(v, 22) * smooth(0.3, 0.5, v.legT) * 0.8); c = mix(c, dark, Math.max(tailRings(v, 40), v.tail * smooth(0.86, 0.93, v.tailT)) * 0.92);
      c = mix(c, pale, v.head * smooth(0.6, 0.35, face(v, 1, 0, -0.5, 0.85)));
      c = mix(c, dark, v.ear * 0.45);
      return [c, mix(c, gold, 0.25)];
    },
  },
  {
    id: 'sphynx', name: '布蕾', breed: '斯芬克斯貓', en: 'Sphynx', origin: '加拿大', sex: '男生', tag: '自帶暖氣',
    bio: '沒有毛，所以比誰都暖，也比誰都怕冷。身上的毛衣是店長織的，今天也堅持不肯脫。',
    love: ['belly', 'back'], hate: ['tail'], treat: 1.3, lazy: 0.4, play: 0.9, social: 1.4, pitch: 1, voice: 'meow_d',
    body: { len: 1.02, girth: 0.92, chest: 0.94, belly: 1.1, leg: 1.06, legR: 0.86 },
    head: { size: 0.96, wide: 0.92, cheek: 0.86, muzzle: 1.02 }, ear: { h: 1.45, w: 1.3, out: 26 },
    eye: { size: 1.12, slant: 14, up: 45, low: 43, a: hex(0xbfe9e4), b: hex(0x5aa9b5) },
    tail: { len: 1.08, r: 0.62 }, fur: { len: 0.0012, ruff: 1, tail: 1, clump: 0, density: 1.4, tuft: 0 }, wrinkle: 1, sweater: 0xe9a93b,
    nose: hex(0xc98f80), collar: 0,
    coat(v) {
      const skin = hex(0xefc4b0), deep = hex(0xc98d7d), patch = hex(0x9a7f7c);
      let c = mix(skin, deep, 0.35 + fbm(v.x * 26, v.y * 26, v.z * 26) * 0.5);
      c = mix(c, patch, smooth(0.12, 0.3, fbm(v.x * 9 + 4, v.y * 9, v.z * 9, 2)) * 0.55 * (1 - v.head * 0.5));
      c = mix(c, deep, v.ear * 0.25);
      return [c, c];
    },
  },
  {
    id: 'russian', name: '伯爵', breed: '俄羅斯藍貓', en: 'Russian Blue', origin: '俄羅斯', sex: '男生', tag: '害羞的紳士',
    bio: '會先在三公尺外觀察你。別急著伸手，慢慢眨眼給牠看，等牠也眨回來就是同意了。',
    love: ['cheek', 'chin'], hate: ['belly', 'tail'], treat: 1, lazy: 0.5, play: 0.6, social: 0.45, pitch: 1.05, voice: 'meow_g',
    body: { len: 1.05, girth: 0.92, chest: 0.95, belly: 0.9, leg: 1.08, legR: 0.92 },
    head: { size: 0.98, wide: 0.95, cheek: 0.92, muzzle: 1.02 }, ear: { h: 1.1, w: 1.05, out: 24 },
    eye: { size: 1.04, slant: 12, up: 43, low: 41, a: hex(0xa8e58c), b: hex(0x2f8f52) },
    tail: { len: 1.05, r: 0.9 }, fur: { len: 0.0085, ruff: 1.05, tail: 1, clump: 0.08, density: 1.3, tuft: 0.3 },
    nose: hex(0x6c6f7d), collar: 0xe9e4da,
    coat(v) {
      const blue = hex(0x7e8ba0), tip = hex(0xaab6c6);
      const c = mix(blue, tip, 0.28 + 0.3 * v.ny + fbm(v.x * 20, v.y * 20, v.z * 20) * 0.4);
      return [c, mul(c, 0.72)];
    },
  },
  {
    id: 'abyssinian', name: '肉桂', breed: '阿比西尼亞貓', en: 'Abyssinian', origin: '衣索比亞', sex: '女生', tag: '高處偵察員',
    bio: '店裡最高的位置永遠是牠的。想找牠，先抬頭；想跟牠玩，先拿羽毛。',
    love: ['back', 'chin'], hate: ['belly'], treat: 0.9, lazy: 0.15, play: 1.3, social: 0.8, pitch: 1.14, voice: 'meow_f', climber: 1,
    body: { len: 1.04, girth: 0.9, chest: 0.92, belly: 0.86, leg: 1.12, legR: 0.9 },
    head: { size: 0.95, wide: 0.9, cheek: 0.82, muzzle: 1.1 }, ear: { h: 1.28, w: 1.12, out: 22 },
    eye: { size: 1.04, slant: 14, up: 41, low: 41, a: hex(0xf2d469), b: hex(0xa8862a) },
    tail: { len: 1.12, r: 0.92 }, fur: { len: 0.0072, ruff: 1, tail: 1.1, clump: 0.08, density: 1.2, tuft: 0.35, tick: 0.55 },
    nose: hex(0xb05b48), collar: 0x7b4fa0,
    coat(v) {
      const ruddy = hex(0xa8653c), dark = hex(0x46281a), apricot = hex(0xdca878);
      let c = mix(ruddy, apricot, smooth(0.1, -0.6, v.ny) * 0.85);
      c = mix(c, dark, v.torso * smooth(0.6, 1, v.ny) * 0.55); c = mix(c, dark, v.tail * (smooth(0.8, 0.92, v.tailT) + 0.2));
      c = mix(c, dark, forehead(v) * 0.5); c = mix(c, apricot, v.head * smooth(0.6, 0.3, face(v, 1, 0, -0.5, 0.85)));
      c = mix(c, dark, v.ear * 0.35);
      return [c, mix(apricot, c, 0.35)];
    },
  },
  {
    id: 'bombay', name: '喵魔人', breed: '孟買貓', en: 'Bombay', origin: '魔界（戶籍在美國肯塔基）', sex: '店長', tag: '本店店長',
    bio: '傳說中的貓魔人，為了一杯熱牛奶留在人間開店。角是真的，威嚴也是真的，愛撒嬌是商業機密。',
    love: ['chin', 'cheek', 'back'], hate: ['tail'], treat: 1.2, lazy: 0.6, play: 0.7, social: 0.7, pitch: 0.72, voice: 'meow_a', boss: 1,
    body: { len: 1, girth: 1.02, chest: 1.06, belly: 1, leg: 1, legR: 1.02 },
    head: { size: 1.05, wide: 1.03, cheek: 1.05, muzzle: 0.9 }, ear: { h: 0.92, w: 0.98, out: 24 },
    eye: { size: 1.14, slant: 13, up: 45, low: 43, a: hex(0xffc24a), b: hex(0xe0661a), glow: 0.35 },
    tail: { len: 1.06, r: 0.92 }, fur: { len: 0.0065, ruff: 1, tail: 1, clump: 0.05, density: 1.25, tuft: 0.2, sheen: 1.6 },
    nose: hex(0x1a1416), collar: 0, horns: 1, cape: 0xf0642f,
    coat(v) {
      const c = mix(hex(0x1c181c), hex(0x34292f), 0.35 + 0.35 * v.ny);
      return [c, mul(c, 0.7)];
    },
  },
];
