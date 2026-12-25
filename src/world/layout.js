// Pure data shared by the modellers, collision and cat behaviour. Metres; +z is the street side.
export const BENCH = { h: 0.46, z0: 4.42 };
export const NOOKS = [[0.55, -0.3], [0.55, 0.6], [0.55, 1.5], [0.55, 2.4], [1.32, 0.15], [1.32, 1.05], [1.32, 1.95]]; // [centre y, z], right wall
export const SHELVES = [[3.55, 0.62], [2.75, 1.08], [1.95, 1.5], [1.1, 1.92], [0.1, 2.22], [-1.5, 2.22], [-2.35, 1.78], [-3.0, 1.3]]; // [z, y], left wall
export const TREE = { x: 0, z: -0.6, r: 0.46, plates: [[0.42, 60], [0.85, 130], [1.3, 205], [1.75, 285], [2.2, 370], [2.62, 455]].map(([y, d], i) => ({ y, a: d * Math.PI / 180, R: 1.0, r: 0.36, house: i === 2 })) };
export const TABLES = [{ x: 3.3, z: 2.75, r: 0.42, h: 0.72 }, { x: 4.85, z: 0.75, r: 0.42, h: 0.72 }];
export const CHAIRS = [{ x: 2.62, z: 2.55, ry: 1.27 }, { x: 3.95, z: 3.05, ry: -2.0 }, { x: 4.2, z: 0.55, ry: 1.27 }, { x: 5.5, z: 1.05, ry: -2.0 }];
export const LOW = { x: -4.2, z: 1.9, r: 0.55, h: 0.34 };
export const CUSHIONS = [[-4.2, 3.0, 0], [-5.3, 1.9, 1], [-4.2, 0.8, 2], [-3.1, 1.95, 3]];

// colliders: boxes {x0,x1,z0,z1,h} or discs {x,z,r,h}
export const SOLIDS = [
  { x0: -7, x1: -1.62, z0: -5.5, z1: -3.5, h: 1.08 }, { x0: -0.95, x1: 0.95, z0: -5.5, z1: -5.02, h: 0.82 },
  { x0: 1.6, x1: 6.8, z0: -5.5, z1: -4.92, h: 2.4 }, { x0: 3.45, x1: 4.95, z0: -5.5, z1: -4.6, h: 0.1 },
  { x0: 5.85, x1: 7, z0: -4.2, z1: -2.2, h: 0.45 }, { x0: 2.05, x1: 3.0, z0: -3.9, z1: -2.95, h: 0.45 }, { x: 4.4, z: -3.1, r: 0.5, h: 0.38 }, { x: 4.4, z: -1.9, r: 0.27, h: 0.34 }, { x: 6.55, z: -1.75, r: 0.18, h: 1.6 },
  { x0: 6.4, x1: 7, z0: -0.82, z1: 2.92, h: 1.78 },
  { x0: -6.35, x1: -1.3, z0: 4.4, z1: 5, h: BENCH.h }, { x0: 1.3, x1: 6.35, z0: 4.4, z1: 5, h: BENCH.h },
  { x: LOW.x, z: LOW.z, r: LOW.r, h: LOW.h }, { x: TREE.x, z: TREE.z, r: 0.62, h: 3 }, { x: 0.866, z: -0.1, r: 0.38, h: 0.45 },
  ...TABLES.map((t) => ({ x: t.x, z: t.z, r: t.r * 0.92, h: t.h })), ...CHAIRS.map((c) => ({ x: c.x, z: c.z, r: 0.2, h: 0.45 })),
  { x: -6.65, z: -2.9, r: 0.3, h: 1.2 }, { x: 6.6, z: 3.9, r: 0.3, h: 1.4 }, { x: -6.65, z: 4.1, r: 0.25, h: 1 }, { x: 1.35, z: -4.95, r: 0.2, h: 1 },
];
// where the visitor may sit: position, eye height and facing (yaw 0 looks toward -z)
export const SEATS = [
  { id: 'sofa', x: 6.2, z: -3.6, y: 1.02, yaw: 1.45, lap: 0.5, name: '沙發' }, { id: 'arm', x: 2.62, z: -3.42, y: 1.02, yaw: -1.6, lap: 0.5, name: '單人沙發' },
  { id: 'benchL', x: -3.8, z: 4.62, y: 1.05, yaw: 0, lap: 0.5, name: '窗邊長椅' }, { id: 'benchR', x: 5.6, z: 4.62, y: 1.05, yaw: 0.45, lap: 0.5, name: '窗邊長椅' },
  { id: 'floor', x: -4.2, z: 3.02, y: 0.82, yaw: 0, lap: 0.16, name: '地墊' }, { id: 'chair', x: 4.12, z: 3.13, y: 1.12, yaw: 1.15, lap: 0.5, table: true, name: '椅子' },
];
