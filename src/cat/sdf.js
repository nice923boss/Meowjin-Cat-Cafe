// Signed distance primitives and a narrow-band surface-nets mesher.
// Every cat body is sculpted from these, no model files involved.
const { sqrt, abs, max, min, hypot } = Math;

export function ellipsoid(c, r, rx = 0, rz = 0) {
  const [cx, cy, cz] = c, [a, b, d] = r;
  const s1 = Math.sin(-rx), c1 = Math.cos(-rx), s2 = Math.sin(-rz), c2 = Math.cos(-rz);
  const rot = rx || rz;
  return (x, y, z) => {
    let px = x - cx, py = y - cy, pz = z - cz;
    if (rot) {
      const ny = py * c1 - pz * s1, nz = py * s1 + pz * c1; py = ny; pz = nz;
      const nx = px * c2 - py * s2; py = px * s2 + py * c2; px = nx;
    }
    const ax = px / a, ay = py / b, az = pz / d;
    const k0 = sqrt(ax * ax + ay * ay + az * az);
    if (k0 < 1e-5) return -min(a, b, d);
    const k1 = hypot(ax / a, ay / b, az / d);
    return (k0 * (k0 - 1)) / k1;
  };
}

export function cone(a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const t = max(0, min(1, (px * bx + py * by + pz * bz) / l2));
    return hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
  };
}
export function along(a, b, x, y, z) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  return max(0, min(1, ((x - a[0]) * bx + (y - a[1]) * by + (z - a[2]) * bz) / (bx * bx + by * by + bz * bz)));
}

export function evalField(prims, x, y, z) {
  let d = 1e3;
  for (let i = 0; i < prims.length; i++) {
    const p = prims[i], e = p.f(x, y, z), k = p.k;
    if (p.neg) {
      const h = max(k - abs(-e - d), 0) / k;
      d = max(d, -e) + (h * h * h * k) / 6;
    } else {
      const h = max(k - abs(d - e), 0) / k;
      d = min(d, e) - (h * h * h * k) / 6;
    }
  }
  return d;
}

// Rectilinear grid with finer spacing inside [f0, f1].
export function axis(lo, hi, step, f0, f1, fine) {
  const out = [];
  let v = lo;
  while (v < hi + step) {
    out.push(v);
    v += v >= f0 && v <= f1 ? fine : step;
  }
  return Float32Array.from(out);
}

export function mesh(prims, X, Y, Z) {
  const nx = X.length, ny = Y.length, nz = Z.length, B = 6;
  const F = new Float32Array(nx * ny * nz).fill(1);
  const id = (i, j, k) => i + nx * (j + ny * k);
  for (let bk = 0; bk < nz; bk += B) for (let bj = 0; bj < ny; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const i1 = min(bi + B, nx) - 1, j1 = min(bj + B, ny) - 1, k1 = min(bk + B, nz) - 1;
    const cx = (X[bi] + X[i1]) / 2, cy = (Y[bj] + Y[j1]) / 2, cz = (Z[bk] + Z[k1]) / 2;
    const hd = hypot(X[i1] - cx, Y[j1] - cy, Z[k1] - cz) * 1.25 + 0.002;
    let dm = 1e3;
    const ds = prims.map((p) => { const d = p.f(cx, cy, cz); if (!p.neg) dm = min(dm, d); return d; });
    if (dm - hd > 0.03) continue;
    const act = prims.filter((p, i) => (p.neg ? ds[i] - hd < p.k + 0.01 : ds[i] - hd < max(dm, 0) + hd + p.k + 0.012));
    for (let k = bk; k <= k1; k++) for (let j = bj; j <= j1; j++) for (let i = bi; i <= i1; i++)
      F[id(i, j, k)] = evalField(act, X[i], Y[j], Z[k]);
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const f8 = new Float32Array(8);
  const E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0;
    for (let c = 0; c < 8; c++) {
      f8[c] = F[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))];
      if (f8[c] < 0) m |= 1 << c;
    }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let e = 0; e < 24; e += 2) {
      const a = E[e], b = E[e + 1], fa = f8[a], fb = f8[b];
      if (fa < 0 === fb < 0) continue;
      const t = fa / (fa - fb);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t;
      sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
      sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      n++;
    }
    vid[id(i, j, k)] = pos.length / 3;
    pos.push(X[i] + (X[i + 1] - X[i]) * (sx / n), Y[j] + (Y[j + 1] - Y[j]) * (sy / n), Z[k] + (Z[k + 1] - Z[k]) * (sz / n));
  }
  const quad = (a, b, c, d, flip) => (flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d));
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const f0 = F[id(i, j, k)] < 0;
    if (f0 !== F[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !f0);
    if (f0 !== F[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !f0);
    if (f0 !== F[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !f0);
  }
  // Pull vertices onto the exact surface and read normals from the gradient.
  const P = Float32Array.from(pos), N = new Float32Array(P.length), e = 0.0012;
  const near = [];
  for (let v = 0; v < P.length; v += 3) {
    let x = P[v], y = P[v + 1], z = P[v + 2], gx = 0, gy = 1, gz = 0;
    near.length = 0;
    for (const p of prims) if (p.f(x, y, z) < p.k + 0.02) near.push(p);
    for (let it = 0; it < 3; it++) {
      const d = evalField(near, x, y, z);
      gx = evalField(near, x + e, y, z) - evalField(near, x - e, y, z);
      gy = evalField(near, x, y + e, z) - evalField(near, x, y - e, z);
      gz = evalField(near, x, y, z + e) - evalField(near, x, y, z - e);
      const l = hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      if (it < 2) { const s = max(-0.004, min(0.004, d)) * 0.9; x -= gx * s; y -= gy * s; z -= gz * s; }
    }
    P[v] = x; P[v + 1] = y; P[v + 2] = z; N[v] = gx; N[v + 1] = gy; N[v + 2] = gz;
  }
  return { P, N, I: idx };
}
