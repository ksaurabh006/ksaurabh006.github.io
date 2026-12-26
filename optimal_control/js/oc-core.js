/* Numerical routines of the interactive page. No DOM access.
   Most of them are ports of scripts/oclib.py; scripts/verify_web.js checks them in Node. */
(function (root, make) {
  if (typeof module !== 'undefined' && module.exports) module.exports = make();
  else root.OC = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const G = 9.81, PI = Math.PI, { sin, cos, sqrt, abs, hypot, min, max, exp } = Math;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sgn = v => (v > 0 ? 1 : v < 0 ? -1 : 0);
  const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));

  function bisect(f, a, b, n = 70) {
    let fa = f(a);
    while (n--) { const m = (a + b) / 2, fm = f(m); if (fa * fm <= 0) b = m; else { a = m; fa = fm; } }
    return (a + b) / 2;
  }
  /* value at x of the piecewise linear function through (xs, ys), xs increasing */
  function interp(xs, ys, x) {
    let a = 0, b = xs.length - 1;
    if (x <= xs[0]) return ys[0];
    if (x >= xs[b]) return ys[b];
    while (b - a > 1) { const m = (a + b) >> 1; if (xs[m] <= x) a = m; else b = m; }
    return ys[a] + (ys[b] - ys[a]) * (x - xs[a]) / (xs[b] - xs[a]);
  }
  function rk4(f, x, h) {
    const n = x.length, add = (k, s) => x.map((v, i) => v + s * k[i]);
    const a = f(x), b = f(add(a, h / 2)), c = f(add(b, h / 2)), d = f(add(c, h)), y = new Array(n);
    for (let i = 0; i < n; i++) y[i] = x[i] + h / 6 * (a[i] + 2 * b[i] + 2 * c[i] + d[i]);
    return y;
  }

  /* ---------------------------------------------------------------- brachistochrone (y downwards) */
  function cycloid(xb, yb) {
    const phi = bisect(p => (p - sin(p)) / (1 - cos(p)) - xb / yb, 1e-4, 2 * PI - 1e-6);
    return { R: yb / (1 - cos(phi)), phi };
  }
  function wires(xb, yb, n = 700) {
    const { R, phi } = cycloid(xb, yb), r = (xb * xb + yb * yb) / (2 * xb), th = Math.atan2(yb, r - xb);
    const make = f => { const x = [], y = []; for (let i = 0; i < n; i++) { const p = f(i / (n - 1)); x.push(p[0]); y.push(p[1]); } return { x, y }; };
    return {
      line: make(s => [xb * s * s, yb * s * s]),
      parabola: make(s => [xb * s ** 4, yb * s * s]),
      arc: make(s => [r - r * cos(th * s * s), r * sin(th * s * s)]),
      cycloid: make(s => [R * (phi * s - sin(phi * s)), R * (1 - cos(phi * s))])
    };
  }
  /* Arrival time at each vertex of a frictionless polyline, bead released from rest at the first vertex.
     Exact on every straight piece, where the acceleration is constant. */
  function slide({ x, y }) {
    const t = [0]; let v = 0;
    for (let i = 1; i < x.length; i++) {
      const w = sqrt(2 * G * max(y[i], 0)); t.push(t[i - 1] + 2 * hypot(x[i] - x[i - 1], y[i] - y[i - 1]) / max(v + w, 1e-9)); v = w;
    }
    return t;
  }
  /* smooth wire through the points P = [[x,y],...] (centripetal Catmull-Rom), kept below the start */
  function wire(P, m = 48) {
    const n = P.length, x = [], y = [];
    const Q = [[2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]], ...P, [2 * P[n - 1][0] - P[n - 2][0], 2 * P[n - 1][1] - P[n - 2][1]]];
    for (let i = 1; i < n; i++) {
      const [a, b, c, d] = [Q[i - 1], Q[i], Q[i + 1], Q[i + 2]], k = (p, q) => max(sqrt(hypot(p[0] - q[0], p[1] - q[1])), 1e-6);
      const t1 = k(a, b), t2 = t1 + k(b, c), t3 = t2 + k(c, d);
      for (let j = i === 1 ? 0 : 1; j <= m; j++) {
        const s = i === 1 ? (j / m) ** 2 : j / m, t = t1 + (t2 - t1) * s, p = [0, 0];
        for (let q = 0; q < 2; q++) {
          const A1 = (t1 - t) / t1 * a[q] + t / t1 * b[q], A2 = (t2 - t) / (t2 - t1) * b[q] + (t - t1) / (t2 - t1) * c[q], A3 = (t3 - t) / (t3 - t2) * c[q] + (t - t2) / (t3 - t2) * d[q];
          const B1 = (t2 - t) / t2 * A1 + t / t2 * A2, B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3;
          p[q] = (t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2;
        }
        x.push(p[0]); y.push(max(p[1], x.length > 1 ? 1e-4 : 0));
      }
    }
    return { x, y };
  }
  const wireTime = P => { const t = slide(wire(P)); return t[t.length - 1]; };
  /* One sweep of a pattern search over the inner points: try a step in every direction, keep what helps. */
  function relax(P, h) {
    let best = wireTime(P), moved = false; P = P.map(p => p.slice());
    for (let i = 1; i < P.length - 1; i++) for (let q = 0; q < 2; q++) for (const s of [h, -h]) {
      const old = P[i][q]; P[i][q] = old + s;
      const ok = P[i][1] > .01 && P[i][0] > P[i - 1][0] - .02 && P[i][0] < P[i + 1][0] + .02, T = ok ? wireTime(P) : Infinity;
      if (T < best - 1e-9) { best = T; moved = true; break; } P[i][q] = old;
    }
    return { P, T: best, moved };
  }

  /* ---------------------------------------------------------------- first variation on [0,1] */
  const FUNCTIONALS = {
    length: { L: (x, y, p) => sqrt(1 + p * p), Ly: () => 0, ddLp: (y, p, q) => q / (1 + p * p) ** 1.5, y: x => [x, 1, 0] },
    spring: { L: (x, y, p) => p * p + 9 * y * y, Ly: (y) => 18 * y, ddLp: (y, p, q) => 2 * q, y: x => { const s = Math.sinh(3); return [Math.sinh(3 * x) / s, 3 * Math.cosh(3 * x) / s, 9 * Math.sinh(3 * x) / s]; } }
  };
  const SHAPES = {
    one: x => [sin(PI * x), PI * cos(PI * x)],
    two: x => [sin(2 * PI * x), 2 * PI * cos(2 * PI * x)],
    bump: x => { const z = (x - .3) / .2; return abs(z) < 1 ? [cos(PI * z / 2) ** 2, -PI / 2 / .2 * sin(PI * z)] : [0, 0]; }
  };
  /* base curve y = extremal + c 4x(1-x); returns J(alpha), the slope at 0 and the Euler-Lagrange residual */
  function variation(kind, shape, c, n = 400) {
    const F = FUNCTIONALS[kind], g = SHAPES[shape], X = Array.from({ length: n }, (_, i) => (i + .5) / n);
    const D = X.map(x => { const [y, p, q] = F.y(x), [a, b] = g(x); return [x, y + c * 4 * x * (1 - x), p + c * 4 * (1 - 2 * x), q - 8 * c, a, b]; });
    const E = D.map(d => F.Ly(d[1]) - F.ddLp(d[1], d[2], d[3]));
    return { X, y: D.map(d => d[1]), g: D.map(d => d[4]), E, slope: D.reduce((s, d, i) => s + E[i] * d[4], 0) / n,
      J: a => D.reduce((s, d) => s + F.L(d[0], d[1] + a * d[4], d[2] + a * d[5]), 0) / n };
  }

  /* length of the path lat = e sin(pi s/b), 0 <= lon s <= b, on the unit sphere */
  function sphereLength(b, e, n = 400) {
    let L = 0;
    for (let i = 0; i < n; i++) { const s = b * (i + .5) / n, y = e * sin(PI * s / b), p = e * PI / b * cos(PI * s / b); L += hypot(p, cos(y)); }
    return L * b / n;
  }

  /* Least time to bring (x, v) into the disc |(x, v)| <= r. The optimal control changes sign at most once for the double
     integrator and every pi for the oscillator, so its first sign and first switching time are all that has to be searched. */
  function discTime(osc, x, v, r = .12, dt = .01) {
    if (hypot(x, v) <= r) return 0;
    let best = osc ? oscTraj(x, v).tf : diTime(x, v), arg = [1, 0]; const S = osc ? PI : best, C = cos(dt), D = sin(dt);
    const run = (u, s) => {
      let a = x, b = v, t = 0, q = hypot(a, b);
      while (t < best) {
        const k = t < s ? u : osc && Math.floor((t - s) / PI) % 2 ? u : -u, p = q;
        if (osc) { const z = a - k; a = k + C * z + D * b; b = -D * z + C * b; } else { a += b * dt + k * dt * dt / 2; b += k * dt; }
        q = hypot(a, b); if (q <= r) return t + dt * (p - r) / (p - q); t += dt;
      }
      return Infinity;
    };
    const scan = (u, s) => { const t = run(u, s); if (t < best) { best = t; arg = [u, s]; } }, n = 200;
    for (const u of [1, -1]) for (let i = 0; i <= n; i++) scan(u, S * i / n);
    const [u, s] = arg; for (let i = -20; i <= 20; i++) scan(u, max(s + S * i / (20 * n), 0)); return best;
  }

  /* ---------------------------------------------------------------- time-optimal control */
  const diSide = (x, v) => x + .5 * v * abs(v);
  function diTime(x, v) {
    const s = diSide(x, v), g = s > 0 || (s === 0 && v > 0) ? 1 : -1;
    return g * v + 2 * sqrt(max(g * x + .5 * v * v, 0));
  }
  /* time-optimal trajectory of the double integrator to the origin */
  function diTraj(x, v, n = 400) {
    const s = diSide(x, v), u0 = s > 0 || (s === 0 && v > 0) ? -1 : 1, tf = diTime(x, v), ts = tf - sqrt(max(-u0 * x + .5 * v * v, 0));
    const t = [], X = [], V = [], U = [];
    for (let i = 0; i < n; i++) {
      const T = tf * i / (n - 1), a = min(T, ts), b = max(T - ts, 0), vs = v + u0 * a, xs = x + v * a + .5 * u0 * a * a;
      t.push(T); X.push(xs + vs * b - .5 * u0 * b * b); V.push(vs - u0 * b); U.push(T < ts ? u0 : -u0);
    }
    return { t, x: X, v: V, u: U, tf, sw: ts > 1e-9 && ts < tf - 1e-9 ? [ts] : [] };
  }
  /* point of the boundary of the reachable set: u = g on [0,s], -g on [s,t] */
  const diReachPoint = (x0, v0, t, s, g) => [x0 + v0 * t + g * (s * (t - s) + .5 * s * s - .5 * (t - s) ** 2), v0 + g * (2 * s - t)];
  function diReach(x0, v0, t, n = 120) {
    const P = [];
    for (const g of [1, -1]) for (let i = 0; i <= n; i++) P.push({ p: diReachPoint(x0, v0, t, t * i / n, g), s: t * i / n, g });
    return P;
  }
  /* switching curve x2 = f(x1) of the oscillator */
  const oscCurve = x => { const m = (abs(x) % 2) - 1; return -sgn(x) * sqrt(max(1 - m * m, 0)); };
  function oscTraj(x, v, dt = 1e-3, tmax = 60) {
    const c = cos(dt), s = sin(dt), t = [0], X = [x], V = [v], U = [], sw = []; let last = 0;
    for (let k = 0; k < tmax / dt && hypot(x, v) >= 3e-3; k++) {
      const d = v - oscCurve(x); let u;
      if (last || (abs(d) < 1.5e-3 && abs(x) < 2)) u = last = last || sgn(x) || 1; else u = d > 0 ? -1 : 1;
      if (U.length && u !== U[U.length - 1]) sw.push(k * dt);
      const z = x - u; x = u + c * z + s * v; v = -s * z + c * v; U.push(u); t.push((k + 1) * dt); X.push(x); V.push(v);
    }
    U.push(U.length ? U[U.length - 1] : 0);
    return { t, x: X, v: V, u: U, tf: t[t.length - 1], sw };
  }
  const ZETA = sqrt((sqrt(33) - 1) / 24);
  /* double integrator switched on x1 = -zeta x2|x2|, cost = integral of x1^2 */
  function fullerTraj(x, v, zeta = ZETA, tmin = 1e-4) {
    let u = x + zeta * v * abs(v) > 0 ? -1 : 1, T = 0, J = 0; const t = [0], X = [x], V = [v], U = [u], sw = [];
    for (let k = 0; k < 40; k++) {
      const a = u * (.5 + zeta), b = v * (1 + 2 * zeta), c = x + zeta * u * v * v, d = sqrt(max(b * b - 4 * a * c, 0)), h = max((-b + d) / (2 * a), (-b - d) / (2 * a));
      if (!(h > tmin)) break;
      const m = max(6, Math.ceil(60 * min(h, 1)));
      for (let i = 1; i <= m; i++) { const s = h * i / m; t.push(T + s); X.push(x + v * s + u * s * s / 2); V.push(v + u * s); U.push(u); }
      J += x * x * h + x * v * h * h + (v * v + x * u) * h ** 3 / 3 + v * u * h ** 4 / 4 + h ** 5 / 20;
      x += v * h + u * h * h / 2; v += u * h; T += h; u = -u; sw.push(T); U[U.length - 1] = u;
    }
    return { t, x: X, v: V, u: U, tf: T, sw, J };
  }

  /* ---------------------------------------------------------------- dynamic programming on the stage graph */
  const EDGES = { AB: 2, AC: 4, AD: 3, BE: 7, BF: 4, BG: 6, CE: 3, CF: 2, CG: 4, DE: 4, DF: 1, DG: 5, EH: 1, EI: 4, FH: 6, FI: 3, GH: 3, GI: 3, HJ: 3, IJ: 4 };
  const STAGES = ['A', 'BCD', 'EFG', 'HI', 'J'];
  function dp(E = EDGES) {
    const V = { J: 0 }, best = {}, order = [];
    for (let s = STAGES.length - 2; s >= 0; s--) for (const n of STAGES[s]) {
      const q = Object.keys(E).filter(e => e[0] === n).map(e => [e[1], E[e] + V[e[1]]]);
      V[n] = min(...q.map(p => p[1])); best[n] = q.filter(p => p[1] === V[n]).map(p => p[0]); order.push(n);
    }
    const paths = n => n === 'J' ? ['J'] : best[n].flatMap(m => paths(m).map(p => n + p));
    let g = 'A', cost = 0;                                   // cheapest edge at every node
    while (g[g.length - 1] !== 'J') { const e = Object.keys(E).filter(k => k[0] === g[g.length - 1]).sort((a, b) => E[a] - E[b])[0]; cost += E[e]; g += e[1]; }
    return { V, best, order, paths: paths('A'), greedy: { path: g, cost } };
  }

  /* Minimum-time navigation x' = w(x) + u, |u| <= 1, |w| < 1, on a grid with obstacles.
     The travel time V to the target solves min_u <V_x, w + u> = -1. Every node is updated over the
     triangles formed with its eight neighbours; sweeps in alternating directions are repeated to convergence. */
  const travel = (dx, dy, wx, wy) => { const k = 1 - wx * wx - wy * wy, p = dx * wx + dy * wy; return (-p + sqrt(p * p + k * (dx * dx + dy * dy))) / k; };
  const WINDS = {
    none: () => [0, 0], uniform: () => [.55, 0],
    shear: (x, y) => [.75 * (2 * y - 1), 0],
    vortex: (x, y) => { const a = (x - 1.15), b = (y - .5), r = hypot(a, b), s = .7 * (r / .22) * exp(.5 - r * r / (2 * .22 * .22)); return r ? [-s * b / r, s * a / r] : [0, 0]; }
  };
  class Navigator {
    constructor(nx = 140, ny = 62) {
      const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], m = 8;
      this.nx = nx; this.ny = ny; this.h = 1 / (ny - 1); this.big = 1e4; this.wall = new Uint8Array(nx * ny); this.V = new Float32Array(nx * ny); this.C = [];
      for (let e = 0; e < 8; e++) for (let k = 0; k < m; k++) { const a = D[e], b = D[(e + 1) % 8], s = k / m; this.C.push({ dx: a[0] + s * (b[0] - a[0]), dy: a[1] + s * (b[1] - a[1]), i: a[1] * nx + a[0], j: b[1] * nx + b[0], s }); }
      this.setWind('none');
    }
    setWind(kind) {
      const { nx, ny, h, C } = this, K = C.length; this.wind = WINDS[kind]; this.tau = new Float32Array(nx * ny * K);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const w = this.wind(i * h, j * h); C.forEach((c, k) => { this.tau[(j * nx + i) * K + k] = travel(c.dx * h, c.dy * h, w[0], w[1]); }); }
    }
    border() { const { nx, ny, wall } = this; for (let i = 0; i < nx; i++) wall[i] = wall[(ny - 1) * nx + i] = 1; for (let j = 0; j < ny; j++) wall[j * nx] = wall[j * nx + nx - 1] = 1; }
    solve(tx, ty) {
      const { nx, ny, h, C, tau, V, wall, big } = this, K = C.length, I = C.map(c => c.i), J = C.map(c => c.j), S = C.map(c => c.s), hold = new Uint8Array(V.length);
      this.border(); V.fill(big); this.target = [tx, ty];
      for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const dx = tx - i * h, dy = ty - j * h, n = j * nx + i; if (!wall[n] && hypot(dx, dy) < .09 && this.sees(i * h, j * h, tx, ty)) { const w = this.wind(i * h + dx / 2, j * h + dy / 2); V[n] = travel(dx, dy, w[0], w[1]); hold[n] = 1; } }
      let r = 0;
      for (; r < 60; r++) {
        let d = 0;
        for (let o = 0; o < 4; o++) for (let jj = 1; jj < ny - 1; jj++) {
          const j = o & 2 ? ny - 1 - jj : jj;
          for (let ii = 1; ii < nx - 1; ii++) {
            const n = j * nx + (o & 1 ? nx - 1 - ii : ii); if (wall[n] || hold[n]) continue;
            let q = V[n]; const t = n * K;
            for (let k = 0; k < K; k++) { const w = tau[t + k] + V[n + I[k]] * (1 - S[k]) + V[n + J[k]] * S[k]; if (w < q) q = w; }
            const e = V[n] - q; if (e > d) d = e; V[n] = q;
          }
        }
        if (d < 1e-5) break;
      }
      return r + 1;
    }
    /* V with the walls filled from their neighbours, for drawing; NaN where the target cannot be reached */
    filled() {
      const { nx, big } = this, F = Float32Array.from(this.V, q => (q < big / 2 ? q : NaN));
      for (let k = 0; k < 4; k++) { const O = F.slice(); for (let n = 0; n < F.length; n++) if (O[n] !== O[n]) { let s = 0, m = 0; for (const o of [1, -1, nx, -nx, nx + 1, nx - 1, 1 - nx, -nx - 1]) { const q = O[n + o]; if (q === q && q !== undefined && abs((n + o) % nx - n % nx) < 2) { s += q; m++; } } if (m) F[n] = s / m; } }
      return F;
    }
    sees(x, y, a, b) { for (let k = 1; k < 12; k++) if (this.blocked(x + (a - x) * k / 12, y + (b - y) * k / 12)) return false; return true; }
    blocked(x, y) { const i = Math.round(x / this.h), j = Math.round(y / this.h); return i < 1 || j < 1 || i > this.nx - 2 || j > this.ny - 2 || !!this.wall[j * this.nx + i]; }
    at(x, y) {                                               // bilinear, ignoring blocked corners
      const a = clamp(x / this.h, 0, this.nx - 1.001), b = clamp(y / this.h, 0, this.ny - 1.001), i = Math.floor(a), j = Math.floor(b), s = a - i, r = b - j, n = j * this.nx + i, V = this.V, W = [(1 - r) * (1 - s), (1 - r) * s, r * (1 - s), r * s];
      let q = 0, w = 0; [n, n + 1, n + this.nx, n + this.nx + 1].forEach((m, k) => { if (V[m] < this.big / 2) { q += W[k] * V[m]; w += W[k]; } }); return w > .02 ? q / w : this.big;
    }
    /* fastest path from (x,y): at every step the heading that minimizes travel time + V */
    path(x, y, max_ = 900) {
      const P = [[x, y, 0, 0]], [tx, ty] = this.target, L = 1.6 * this.h, M = 72; let t = 0;
      if (this.at(x, y) > this.big / 2) return P;
      for (let k = 0; k < max_; k++) {
        const w = this.wind(x, y), dx = tx - x, dy = ty - y, d = hypot(dx, dy);
        if (d < 2 * L) { const s = travel(dx, dy, w[0], w[1]); P[P.length - 1][3] = Math.atan2(dy / s - w[1], dx / s - w[0]); P.push([tx, ty, t + s, P[P.length - 1][3]]); break; }
        const q = 2 * PI / M, cost = a => { const ex = L * cos(a), ey = L * sin(a); if (this.blocked(x + ex, y + ey)) return [Infinity]; const s = travel(ex, ey, w[0], w[1]); return [s + this.at(x + ex, y + ey), ex, ey, s]; };
        let b = Infinity, a = 0;
        for (let m = 0; m < M; m++) { const e = cost(q * m)[0]; if (e < b) { b = e; a = q * m; } }
        if (b === Infinity) break;
        const l = cost(a - q)[0], r = cost(a + q)[0], e = l - 2 * b + r;   // parabola through three neighbouring headings
        let c = e > 1e-12 && isFinite(e) ? cost(a + clamp((l - r) / (2 * e), -.5, .5) * q) : cost(a); if (!isFinite(c[0])) c = cost(a); c = c.slice(1);
        P[P.length - 1][3] = Math.atan2(c[1] / c[2] - w[1], c[0] / c[2] - w[0]); x += c[0]; y += c[1]; t += c[2]; P.push([x, y, t, P[P.length - 1][3]]);
      }
      return P;
    }
  }

  /* ---------------------------------------------------------------- matrices (arrays of rows) */
  const mul = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
  const tr = A => A[0].map((_, j) => A.map(r => r[j]));
  const lin = (a, A, b, B) => A.map((r, i) => r.map((v, j) => a * v + b * B[i][j]));
  const eye = n => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => +(i === j)));
  function solve(A, B) {                                     // Gaussian elimination, returns X and |det A|
    const n = A.length, M = A.map((r, i) => [...r, ...B[i]]); let det = 1;
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (abs(M[r][c]) > abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]]; const d = M[c][c]; det *= abs(d);
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / d; if (f) for (let k = c; k < M[r].length; k++) M[r][k] -= f * M[c][k]; }
    }
    return { X: M.map((r, i) => r.slice(n).map(v => v / r[i])), det };
  }
  /* stabilizing solution of PA + A'P + Q - PSP = 0 from the matrix sign function of the Hamiltonian */
  function care(A, S, Q) {
    const n = A.length, N = 2 * n; let W = [...A.map((r, i) => [...r, ...S[i].map(v => -v)]), ...Q.map((r, i) => [...r.map(v => -v), ...A.map(a => -a[i])])];
    for (let k = 0; k < 60; k++) {
      const { X, det } = solve(W, eye(N)), c = det ** (-1 / N), Y = lin(c / 2, W, 1 / (2 * c), X);
      let d = 0; Y.forEach((r, i) => r.forEach((v, j) => { d = max(d, abs(v - W[i][j])); })); W = Y; if (d < 1e-11) break;
    }
    const M = W.map((r, i) => r.slice(n).map((v, j) => v + +(i - n === j))), F = W.map((r, i) => r.slice(0, n).map((v, j) => -(v + +(i === j)))), Mt = tr(M);
    const P = solve(mul(Mt, M), mul(Mt, F)).X; return lin(.5, P, .5, tr(P));
  }
  function eig(A) {                                          // characteristic polynomial, then Durand-Kerner
    const n = A.length, c = [1]; let M = eye(n);
    for (let k = 1; k <= n; k++) { const AM = mul(A, M), t = -AM.reduce((s, r, i) => s + r[i], 0) / k; c.push(t); M = AM.map((r, i) => r.map((v, j) => v + (i === j ? t : 0))); }
    const m = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], q = (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
    const rad = 1 + max(...c.slice(1).map((v, i) => abs(v) ** (1 / (i + 1)))); let z = Array.from({ length: n }, (_, i) => [rad * cos(.4 + 2 * PI * i / n), rad * sin(.4 + 2 * PI * i / n)]);
    for (let k = 0; k < 200; k++) z = z.map((w, i) => { let p = [1, 0], d = [1, 0]; for (let j = 1; j <= n; j++) { p = m(p, w); p[0] += c[j]; } z.forEach((o, j) => { if (j !== i) d = m(d, [w[0] - o[0] || 1e-12, w[1] - o[1]]); }); const s = q(p, d); return [w[0] - s[0], w[1] - s[1]]; });
    return z.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  }

  /* ---------------------------------------------------------------- LQR */
  /* scalar problem x' = ax + bu, cost int(q x^2 + r u^2) + M x(T)^2: P(t) backward, x(t) forward */
  function scalarLQR({ a, b = 1, q, r, M, T, x0 = 1 }, n = 401) {
    const h = T / (n - 1), t = linspace(0, T, n), P = new Array(n); P[n - 1] = M;
    const f = p => [2 * a * p[0] + q - b * b * p[0] * p[0] / r];          // in reversed time
    for (let i = n - 1; i > 0; i--) P[i - 1] = rk4(f, [P[i]], h)[0];
    const pinf = r * (a + sqrt(a * a + b * b * q / r)) / (b * b), x = [x0], xi = t.map(s => x0 * exp(-sqrt(a * a + b * b * q / r) * s));
    for (let i = 1; i < n; i++) { const k = (P[i - 1] + P[i]) / 2; x.push(x[i - 1] * exp((a - b * b * k / r) * h)); }
    return { t, P, pinf, x, xi, u: x.map((v, i) => -b * P[i] * v / r) };
  }
  const MC = 1, MP = .2, LP = .5;                            // cart, bob [kg], rod [m]
  function cartpole([, v, th, w], u) {                       // position, speed, angle from upright, rate
    const s = sin(th), c = cos(th), a = (u + MP * s * (LP * w * w - G * c)) / (MC + MP * s * s);
    return [v, a, w, (G * s - a * c) / LP];
  }
  const CP_A = [[0, 1, 0, 0], [0, 0, -MP * G / MC, 0], [0, 0, 0, 1], [0, 0, (MC + MP) * G / (MC * LP), 0]], CP_B = [[0], [1 / MC], [0], [-1 / (MC * LP)]];
  function cartpoleLQR(q, r) {
    const Q = eye(4).map((e, i) => e.map(v => v * q[i])), P = care(CP_A, mul(CP_B, tr(CP_B)).map(e => e.map(v => v / r)), Q), K = mul(tr(CP_B), P)[0].map(v => v / r);
    return { K, P, poles: eig(CP_A.map((e, i) => e.map((v, j) => v - CP_B[i][0] * K[j]))) };
  }

  /* ---------------------------------------------------------------- guidance */
  function nprime(T) { const e = exp(-T); return 6 * T * T * (e + T - 1) / (2 * T ** 3 + 3 + 6 * T - 6 * T * T - 12 * T * e - 3 * e * e); }
  /* Planar engagement with (augmented) proportional navigation, acceleration normal to the missile velocity.
     he: heading error off the collision course [deg], aT: target lateral acceleration [m/s^2] */
  function engage({ N = 3, he = 20, Vm = 500, Vt = 300, r0 = 6000, beta = 135, aT = 0, aug = false, amax = Infinity, dt = 2e-3 }) {
    let mx = 0, my = 0, tx = r0, ty = 0, bt = beta * PI / 180, gm = Math.asin(Vt * sin(bt) / Vm) + he * PI / 180, t = 0, effort = 0, peak = 0, near = Infinity;
    const H = { t: [], mx: [], my: [], tx: [], ty: [], a: [], R: [], gm: [], bt: [] };
    while (t < 60) {
      const dx = tx - mx, dy = ty - my, R = hypot(dx, dy), lam = Math.atan2(dy, dx), vx = Vt * cos(bt) - Vm * cos(gm), vy = Vt * sin(bt) - Vm * sin(gm);
      const Rd = (dx * vx + dy * vy) / R, ld = (dx * vy - dy * vx) / (R * R), aTn = aT * cos(bt - lam);
      const a = clamp(N * (-Rd * ld + (aug ? .5 * aTn : 0)) / max(cos(gm - lam), .2), -amax, amax);
      H.t.push(t); H.mx.push(mx); H.my.push(my); H.tx.push(tx); H.ty.push(ty); H.a.push(a); H.R.push(R); H.gm.push(gm); H.bt.push(bt); near = min(near, R);
      if (R > 50) { effort += a * a * dt; peak = max(peak, abs(a)); }
      if (Rd >= 0 || R < 1) break;
      mx += dt * Vm * cos(gm); my += dt * Vm * sin(gm); tx += dt * Vt * cos(bt); ty += dt * Vt * sin(bt); gm += dt * a / Vm; bt += dt * aT / Vt; t += dt;
    }
    return Object.assign(H, { tf: t, miss: near, effort, peak });
  }

  /* level curves of a function on a rectangle as line segments [x0,y0,x1,y1] (marching squares) */
  function contour(f, x0, x1, y0, y1, levels, n = 60, ny = n) {
    const hx = (x1 - x0) / n, hy = (y1 - y0) / ny, F = [], out = levels.map(() => []);
    for (let j = 0; j <= ny; j++) F.push(Array.from({ length: n + 1 }, (_, i) => f(x0 + i * hx, y0 + j * hy)));
    for (let j = 0; j < ny; j++) for (let i = 0; i < n; i++) {
      const c = [F[j][i], F[j][i + 1], F[j + 1][i + 1], F[j + 1][i]], P = [[0, 0], [1, 0], [1, 1], [0, 1]], lo = min(...c), hi = max(...c);
      levels.forEach((L, k) => {
        if (!(L > lo && L <= hi)) return; const q = [];
        for (let e = 0; e < 4; e++) { const a = c[e], b = c[(e + 1) % 4]; if ((a < L) !== (b < L)) { const s = (L - a) / (b - a), p = P[e], r = P[(e + 1) % 4]; q.push([x0 + (i + p[0] + s * (r[0] - p[0])) * hx, y0 + (j + p[1] + s * (r[1] - p[1])) * hy]); } }
        for (let m = 0; m + 1 < q.length; m += 2) out[k].push([...q[m], ...q[m + 1]]);
      });
    }
    return out;
  }

  return { G, clamp, sgn, linspace, bisect, interp, rk4, cycloid, wires, slide, wire, wireTime, relax, FUNCTIONALS, SHAPES, variation, sphereLength,
    diSide, diTime, diTraj, diReach, diReachPoint, oscCurve, oscTraj, discTime, ZETA, fullerTraj, EDGES, STAGES, dp, travel, WINDS, Navigator, mul, tr, solve, care, eig,
    scalarLQR, cartpole, cartpoleLQR, CP_A, CP_B, LP, nprime, engage, contour };
});
