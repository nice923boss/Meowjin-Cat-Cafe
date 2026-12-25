// Every pose writes flat numeric parameters. Angles are degrees in the cat's own frame (faces +z, left is +x).
// Trunk pitch is positive nose-down. Paw targets are offsets from the standing rest position, paw height is absolute.
import { lerp, smooth, clamp } from '../core/math.js';

export const KEYS = [
  'px', 'ph', 'pz', 'roll', 'drop',
  'pP', 'sP', 'cP', 'nP', 'hP', 'pY', 'sY', 'cY', 'nY', 'hY', 'pR', 'cR', 'hR',
  'flx', 'fly', 'flz', 'flp', 'flo', 'frx', 'fry', 'frz', 'frp', 'fro',
  'hlx', 'hly', 'hlz', 'hlm', 'hlt', 'hlo', 'hrx', 'hry', 'hrz', 'hrm', 'hrt', 'hro',
  'tP', 'tC', 'tY', 'tW', 'twA', 'twF', 'ear', 'eary', 'lid', 'low', 'jaw', 'look', 'br',
];
export const K = Object.fromEntries(KEYS.map((k, i) => [k, i]));
export const REST = { ph: 1, tP: -28, tC: 13, twA: 7, twF: 1.1, lid: 1, low: 1, look: 1, br: 1.5 };

const S = Math.sin, TAU = Math.PI * 2;
const front = (p, o) => { for (const k in o) { p['fl' + k] = o[k]; p['fr' + k] = k === 'x' ? -o[k] : o[k]; } };
const hind = (p, o) => { for (const k in o) { p['hl' + k] = o[k]; p['hr' + k] = k === 'x' ? -o[k] : o[k]; } };
const set = Object.assign;

const sit = (p) => {
  set(p, { ph: 0.335, pz: 0.0, pP: -48, sP: -40, cP: -16, nP: -8, tP: -40, tC: 9, tY: 52, tW: 24, twA: 5, twF: 0.8 });
  front(p, { x: -0.012, z: 0.06 });
  hind(p, { x: 0.022, y: 0.016, z: 0.095, m: -66, o: 24 });
};
const loaf = (p) => {
  set(p, { ph: 0.36, pP: -4, sP: -3, cP: -6, nP: -20, hP: 4, tP: -40, tC: 6, tY: 62, tW: 21, twA: 3, twF: 0.5, br: 1.1 });
  front(p, { x: -0.014, y: 0.022, z: -0.035, p: 60, o: 14 });
  hind(p, { x: 0.02, y: 0.016, z: 0.07, m: -68, o: 20 });
};
const sphinx = (p) => {
  set(p, { ph: 0.36, pP: -6, sP: -8, cP: -10, nP: -10, tP: -40, tC: 6, tY: 24, tW: 12, twA: 9, twF: 0.8 });
  front(p, { x: -0.004, y: 0.022, z: 0.13, o: 10 });
  hind(p, { x: 0.022, y: 0.016, z: 0.07, m: -68, o: 22 });
};

// c: rig context { t seconds in pose, speed, phase, seed, vy }
export const POSES = {
  stand(p) { p.tP = 34; p.tC = 9; },
  tailUp(p) { p.tP = 74; p.tC = 5; p.twA = 5; }, // friendly greeting
  sit,
  loaf,
  sphinx,
  perch(p, c) { sit(p); p.tP = -70; p.tC = 4; p.tY = 0; p.tW = 0; p.twA = 14; void c; },
  sleep(p) { // curled up like a croissant
    set(p, { ph: 0.33, pz: -0.0, pP: 0, sP: 2, cP: 12, nP: 74, hP: 22, pY: -46, sY: 8, cY: 58, nY: 116, hY: 158, pR: 10, cR: 14, hR: 20, tP: -40, tC: 5, tY: -78, tW: -28, twA: 1.5, twF: 0.3, lid: 0, low: 0, look: 0, ear: 0.12, br: 0.75 });
    set(p, { flx: 0.085, fly: 0.02, flz: -0.02, flp: 30, frx: 0.1, fry: 0.022, frz: -0.045, frp: 30, flo: 10, fro: 10 });
    set(p, { hlx: 0.075, hly: 0.016, hlz: 0.095, hlm: -66, hlo: 20, hrx: 0.11, hry: 0.016, hrz: 0.05, hrm: -66, hro: 10 });
  },
  loafSleep(p) { loaf(p); set(p, { nP: 4, hP: 26, lid: 0, low: 0, look: 0, br: 0.8, twA: 1 }); },
  side(p, c) { // flopped on the right side, legs out
    set(p, { ph: 1, roll: 74, drop: 0.158, pR: 6, cR: -6, nP: -4, hP: -2, hR: -26, hY: 6, tP: -6, tC: 2, tY: 26, tW: -9, twA: 16, twF: 0.9, look: 0.75, br: 1 });
    const w = S(c.t * 1.3) * 0.006;
    set(p, { flx: -0.03, fly: 0.075 + w, flz: 0.1, flp: 34, frx: 0.046, fry: 0.07, frz: 0.115, frp: 20 });
    set(p, { hlx: -0.04, hly: 0.06, hlz: 0.09 - w, hlm: 10, hlt: 40, hrx: 0.05, hry: 0.05, hrz: 0.05, hrm: 14, hrt: 40 });
  },
  belly(p, c) { // rolled over, paws curled on the chest, wiggling
    const w = S(c.t * 2.1);
    set(p, { roll: 176 + w * 5, drop: 0.142, ph: 1, pP: 4, sP: -2, cP: 4, nP: 50, hP: 6, pY: 9 + w * 4, cY: -9 - w * 4, nY: -14, hY: -18, hR: 14 * w, tP: -4, tC: 0, tY: 10, tW: 8, twA: 14, look: 0.45, lid: 0.72, br: 1.3 });
    set(p, { flx: 0.012, fly: 0.118 + 0.012 * w, flz: 0.052, flp: 70, frx: -0.012, fry: 0.104 - 0.012 * w, frz: 0.062, frp: 74, flo: 26, fro: 26 });
    set(p, { hlx: 0.035, hly: 0.12 + 0.01 * w, hlz: 0.055, hlm: -34, hlt: 30, hrx: -0.035, hry: 0.108 - 0.01 * w, hrz: 0.07, hrm: -34, hrt: 30, hlo: 30, hro: 30 });
  },
  crouch(p, c) { // pounce prep with the classic wiggle
    const w = S(c.t * 17) * smooth(0.25, 0.6, c.t);
    set(p, { ph: 0.56, pz: -0.03, pP: 13, sP: 6, cP: 2, nP: 8, hP: -6, pY: w * 6, pR: w * 5, px: w * 0.006, tP: -16, tC: 6, twA: 20, twF: 2.6, ear: -0.1 });
    front(p, { z: 0.02, o: 14 }); hind(p, { z: 0.035, m: -18 });
  },
  leap(p, c) { // airborne: k 0 launch .. 1 landing
    const k = clamp(c.k || 0), a = smooth(0, 0.4, k), z = smooth(0.55, 1, k);
    set(p, { ph: 1.02, pP: lerp(-28, 12, k), sP: lerp(-24, 14, k), cP: lerp(-20, 16, k), nP: lerp(-14, 6, k), hP: lerp(-14, 10, k), tP: lerp(-34, 30, k), tC: 3, twA: 2, ear: 0.15 });
    front(p, { y: lerp(0.13, 0.055, z), z: lerp(0.05, 0.085, a), p: lerp(50, 8, z) });
    hind(p, { y: lerp(0.0, 0.09, a), z: lerp(-0.11, 0.03, z), m: lerp(38, -6, z), t: lerp(60, 14, z) });
  },
  land(p) { set(p, { ph: 0.74, pP: 6, sP: 3, cP: 0, tP: 18 }); front(p, { z: 0.03 }); hind(p, { z: 0.02, m: -16 }); },
  stretch(p, c) { // play bow, claws forward
    const k = smooth(0, 0.5, c.t);
    set(p, { ph: 1.02, pz: -0.02, pP: 24, sP: 20, cP: 13, nP: -30, hP: -22, tP: 58, tC: 7, lid: 0.35, ear: 0.3, jaw: 26 * smooth(0.8, 1.3, c.t) * smooth(2.6, 1.9, c.t), look: 0 });
    front(p, { y: 0.03, z: 0.115 * k, x: 0.006 }); hind(p, { z: 0.0 });
  },
  yawn(p, c) { sit(p); const k = smooth(0.1, 0.6, c.t) * smooth(2, 1.4, c.t); set(p, { jaw: 38 * k, hP: -20 * k, nP: -14, lid: 1 - 0.95 * k, low: 1 - 0.4 * k, ear: 0.35 * k, look: 1 - k }); },
  groomPaw(p, c) { // licks a paw then wipes the face
    sit(p); const cyc = (c.t * 0.32) % 1, wipe = smooth(0.42, 0.5, cyc) * smooth(1, 0.92, cyc), l = S(c.t * 13);
    set(p, { flx: -0.018, fly: lerp(0.2, 0.232 + 0.02 * S(c.t * 7), wipe), flz: lerp(0.112, 0.1 + 0.012 * S(c.t * 7 + 1), wipe), flp: lerp(62, 100, wipe), flo: 8, frx: 0.012, cR: -4,
      nP: 12, hP: lerp(20 + 4 * l, 30, wipe), hY: lerp(6, 12 + 8 * S(c.t * 7), wipe), hR: lerp(4, 18, wipe), jaw: lerp(7 + 5 * l, 0, wipe), lid: lerp(0.42, 0.05, wipe), low: lerp(0.8, 0.3, wipe), look: 0 });
  },
  scratch(p, c) { // hind foot behind the ear
    sit(p); const l = S(c.t * 30);
    set(p, { pR: 10, cR: 6, sY: 8, cY: 14, nY: 26, hY: 30, nP: 12, hP: 14, hR: 34, hlx: 0.05, hly: 0.2 + 0.014 * l, hlz: 0.2 + 0.014 * l, hlm: -86 + 10 * l, hlt: -50, hlo: 34, lid: 0.25, look: 0, ear: 0.4 });
  },
  eat(p, c) {
    const n = S(c.t * 9);
    set(p, { ph: 0.62, pz: -0.02, pP: 12, sP: 10, cP: 14, nP: 58, hP: 50 + 3 * n, tP: -30, tC: 6, tY: 20, tW: 8, jaw: 6 + 6 * n, lid: 0.55, look: 0, ear: 0.08 });
    front(p, { z: 0.0, x: 0.012, o: 20 }); hind(p, { z: 0.045, m: -24 });
  },
  beg(p, c) { // sits up on the haunches with paws tucked, waiting for a treat
    const w = S(c.t * 5);
    set(p, { ph: 0.36, pz: -0.03, pP: -74, sP: -74, cP: -62, nP: -26, hP: -10, tP: -40, tC: 4, tY: 10, tW: 8, twA: 10 });
    front(p, { x: -0.014, z: 0.075 }); p.fly = 0.235 + 0.012 * w; p.fry = 0.235 - 0.012 * w; p.flp = p.frp = 76;
    hind(p, { x: 0.03, y: 0.016, z: 0.09, m: -68, o: 26 });
  },
  reach(p, c) { // standing tall against something, batting at a toy above
    const w = S(c.t * 9);
    set(p, { ph: 0.98, pz: -0.03, pP: -66, sP: -70, cP: -66, nP: -40, hP: -34, tP: -34, tC: 8, twA: 14 });
    set(p, { flx: -0.004, fly: 0.44 + 0.05 * w, flz: 0.075, flp: 10, frx: 0.004, fry: 0.42 - 0.05 * w, frz: 0.07, frp: 10 }); hind(p, { x: 0.012, z: 0.055, m: -26 });
  },
  swat(p, c) { // quick paw strike, side from context
    sit(p); const k = (c.t * 1.9) % 1, hit = smooth(0, 0.22, k) * smooth(0.7, 0.35, k), o = c.side > 0 ? 'fl' : 'fr', q = c.side > 0 ? 1 : -1;
    p[o + 'y'] = lerp(0.036, 0.175, hit); p[o + 'z'] = lerp(0.06, 0.19, hit); p[o + 'x'] = q * lerp(-0.012, -0.03, hit); p[o + 'p'] = lerp(0, -28, hit); p.cR = q * 6 * hit; p.twA = 18; p.twF = 1.9;
  },
  annoyed(p) { sit(p); set(p, { ear: 1, lid: 0.7, low: 0.75, twA: 30, twF: 2.4, tY: 30, tW: 10, hP: 4 }); },
  knead(p, c) { // making biscuits
    const w = S(c.t * 4.6);
    set(p, { ph: 0.42, pP: -12, sP: -8, cP: -2, nP: 0, hP: 10, tP: -30, tY: 40, tW: 16, twA: 6, lid: 0.18, low: 0.5, look: 0.35 });
    front(p, { z: 0.055, x: 0.004 }); p.fly = 0.036 + 0.026 * Math.max(0, w); p.fry = 0.036 + 0.026 * Math.max(0, -w); p.flp = 22 * Math.max(0, w); p.frp = 22 * Math.max(0, -w); p.cR = 3 * w;
    hind(p, { x: 0.02, y: 0.016, z: 0.075, m: -66, o: 22 });
  },
  peek(p) { loaf(p); set(p, { nP: 6, hP: 0, ear: -0.1 }); },
  boss(p, c) { // the owner's signature stance: upright, chest out, slow tail
    sit(p); set(p, { pP: -54, sP: -47, cP: -24, nP: -16, hP: -4, twA: 16, twF: 0.55, lid: 0.78 }); front(p, { x: -0.018, z: 0.05 }); void c;
  },
  spin(p, c) { POSES.tailUp(p); set(p, { sY: 16, cY: 34, nY: 46, hY: 54 }); void c; },
  highFive(p, c) { sit(p); const k = smooth(0, 0.35, c.t); set(p, { fry: lerp(0.036, 0.3, k), frz: lerp(0.06, 0.17, k), frx: lerp(0.004, -0.045, k), frp: -84 * k, hP: -8, cR: 4 * k }); },
  walk(p, c) { gait(p, c); },
};

// Procedural gait: walk is a four-beat lateral sequence, trot uses diagonal pairs, gallop bounds front and hind.
const PH = { walk: [0.25, 0.75, 0, 0.5], trot: [0.5, 0, 0, 0.5], run: [0.56, 0.48, 0.08, 0] };
function gait(p, c) {
  const v = c.speed, tr = smooth(0.55, 0.95, v), ru = smooth(1.5, 2.2, v), w = clamp(v / 0.22);
  const duty = lerp(lerp(0.66, 0.5, tr), 0.34, ru), str = c.stride * w, lift = lerp(lerp(0.024, 0.036, tr), 0.05, ru) * w, ph = c.phase;
  const foot = (i) => {
    const off = lerp(lerp(PH.walk[i], PH.trot[i], tr), PH.run[i], ru), u = (((ph + off) % 1) + 1) % 1;
    if (u < duty) { const s = u / duty; return [str * (0.5 - s), 0, i > 1 ? 26 * smooth(0.7, 1, s) : 16 * smooth(0.8, 1, s)]; }
    const s = (u - duty) / (1 - duty), e = s * s * (3 - 2 * s);
    return [str * (e - 0.5), lift * S(Math.PI * Math.pow(s, 0.8)), lerp(i > 1 ? 34 : 48, -8, smooth(0.15, 0.85, s))];
  };
  const bend = clamp(c.turn, -1.2, 1.2);
  const a = foot(0), b = foot(1), d = foot(2), e = foot(3), gal = S(ph * TAU), gc = Math.cos(ph * TAU);
  set(p, { flz: a[0] + 0.006, fly: 0.036 + a[1], flp: a[2], frz: b[0] + 0.006, fry: 0.036 + b[1], frp: b[2] });
  set(p, { hlz: d[0], hly: 0.016 + d[1], hlm: d[2] * 0.8, hlt: d[2] * 0.7, hrz: e[0], hry: 0.016 + e[1], hrm: e[2] * 0.8, hrt: e[2] * 0.7 });
  const nar = 0.014 * w; p.flx = -nar; p.frx = nar; p.hlx = -nar * 0.8; p.hrx = nar * 0.8;
  const bob = S(ph * TAU * 2 + 0.6);
  p.ph = 0.985 + bob * 0.012 * w * (1 - ru) + gal * 0.07 * ru - 0.03 * ru;
  p.pP = ru * 13 * gc + 1.5 * bob * w; p.sP = ru * 4 * gc; p.cP = -ru * 12 * gc - 1.2 * bob * w; p.nP = lerp(2, 10, ru); p.hP = lerp(2, 2, ru);
  p.pR = 3.4 * S(ph * TAU) * w * (1 - ru); p.cR = -3 * S(ph * TAU + 0.5) * w * (1 - ru);
  p.pY = 4 * gc * w * (1 - ru) - bend * 12; p.sY = 0; p.cY = -4 * gc * w * (1 - ru) + bend * 16; p.nY = bend * 26; p.hY = bend * 34;
  p.tP = lerp(lerp(24, 40, clamp(c.mood || 0)), 6, ru); p.tC = lerp(9, 3, ru); p.twA = lerp(7, 3, ru); p.tY = -bend * 12;
}
