/* Simulations of the first half of the page: brachistochrone, multipliers, variations, sphere, excess function, needle. */
(() => {
  'use strict';
  const { theme, paint, tint, fit, View, axes, line, dot, handle, arrow, tex, Chart, loop, drag, range, choice, act, reader, press, player, sim } = UI;
  const { PI, sin, cos, sqrt, abs, min, max, hypot } = Math, { clamp, linspace, interp } = OC;
  const fx = (v, d = 2) => (abs(v) < .5 * 10 ** -d ? 0 : v).toFixed(d);

  /* ================================================================ brachistochrone race */
  sim('s-race', el => {
    const cv = el.querySelector('canvas'), S = [['cycloid', 'Cycloid', 'blue'], ['arc', 'Circular arc', 'green'], ['line', 'Straight line', 'gray'], ['own', 'Your wire', 'red']];
    const box = el.querySelector('.oc-bars'), P0 = [[.14, .3], [.36, .55], [.6, .7], [.82, .85]];
    let B = [2.5, 1], P = P0, W, T, end, cy, t = .5, h = 0, circle = true, v;
    box.innerHTML = S.map(s => `<div class="oc-bar"><span><i style="background:var(--${s[2]})"></i>${s[1]}</span><div><u style="background:var(--${s[2]})"></u></div><b></b></div>`).join('');
    const rows = [...box.children].map(r => ({ track: r.children[1], fill: r.querySelector('u'), out: r.querySelector('b') }));
    const pts = () => [[0, 0], ...P.map(p => [p[0] * B[0], p[1] * B[1]]), B];
    function build() {
      W = OC.wires(B[0], B[1]); W.own = OC.wire(pts()); T = {}; S.forEach(([k]) => { T[k] = OC.slide(W[k]); }); cy = OC.cycloid(B[0], B[1]);
      const tf = k => T[k][T[k].length - 1], m = max(...S.map(s => tf(s[0]))), best = tf('cycloid'); end = min(m, 4);
      S.forEach(([k], i) => { rows[i].track.style.width = 100 * tf(k) / m + '%'; rows[i].out.textContent = tf(k).toFixed(3) + ' s' + (k === 'cycloid' ? '' : `  (+${(100 * (tf(k) / best - 1)).toFixed(1)} %)`); });
    }
    function draw() {
      const th = theme(), { c, w, h: H } = fit(cv); v = new View(w, H, -.1, 3.25, 1.75, -.22, { l: 12, r: 12, t: 10, b: 10, equal: true });
      c.fillStyle = th.plot; c.fillRect(0, 0, w, H); c.strokeStyle = th.grid; c.lineWidth = 1;
      for (let x = Math.ceil(v.x0 * 4) / 4; x < v.x1; x += .25) { c.beginPath(); c.moveTo(v.X(x), 0); c.lineTo(v.X(x), H); c.stroke(); }
      for (let y = Math.ceil(v.y1 * 4) / 4; y < v.y0; y += .25) { c.beginPath(); c.moveTo(0, v.Y(y)); c.lineTo(w, v.Y(y)); c.stroke(); }
      if (circle) {
        const ph = min(t * sqrt(OC.G / cy.R), cy.phi), X = v.X(cy.R * ph), Y = v.Y(cy.R), r = cy.R * v.sx;
        c.strokeStyle = th.axis; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(v.X(0), v.Y(0)); c.lineTo(v.X(max(cy.R * cy.phi, B[0])), v.Y(0)); c.stroke(); c.setLineDash([]);
        c.fillStyle = tint(th.blue, .07); c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); c.strokeStyle = tint(th.blue, .55); c.lineWidth = 1.5; c.stroke();
        c.beginPath(); c.moveTo(X, Y); c.lineTo(v.X(cy.R * (ph - sin(ph))), v.Y(cy.R * (1 - cos(ph)))); c.stroke();
      }
      ['line', 'arc', 'own', 'cycloid'].forEach(k => line(c, v, W[k].x, W[k].y, th[S.find(s => s[0] === k)[2]], k === 'cycloid' ? 3.5 : 2.5));
      pts().slice(1, -1).forEach(p => handle(c, v.X(p[0]), v.Y(p[1]), th.red, 4));
      dot(c, v.X(0), v.Y(0), th.ink, 5); handle(c, v.X(B[0]), v.Y(B[1]), th.ink, 6);
      tex(c, 'A', v.X(0) - 8, v.Y(0) - 15, { align: 'right', size: 17 }); tex(c, 'B', v.X(B[0]) + 15, v.Y(B[1]) + 4, { size: 17 });
      S.slice().reverse().forEach(([k, , q], i) => {
        dot(c, v.X(interp(T[k], W[k].x, t)), v.Y(interp(T[k], W[k].y, t)), th[q], 8);
        rows[3 - i].fill.style.width = 100 * min(t / T[k][T[k].length - 1], 1) + '%';
      });
      const X = w - 18, m = v.sx / 2; c.strokeStyle = th.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X - m, H - 26); c.lineTo(X - m, H - 18); c.lineTo(X, H - 18); c.lineTo(X, H - 26); c.stroke(); tex(c, '"0.5 m"', X - m / 2, H - 30, { align: 'center', size: 13, color: th.muted });
    }
    function improve() { const r = OC.relax(pts(), h); if (r.moved) P = r.P.slice(1, -1).map(p => [p[0] / B[0], p[1] / B[1]]); else if ((h /= 2) < 1e-3) h = 0; }
    const lp = loop(el, dt => { if (h) { improve(); build(); t = 0; } else if ((t += dt / 2) > end + .8) t = 0; draw(); }), go = player(el, lp);
    act(el, 'relax', () => { h = .1; if (UI.still) { for (let i = 0; h && i < 500; i++) improve(); h = 0; build(); draw(); } else go(true); });
    act(el, 'reset', () => { P = P0; B = [2.5, 1]; h = 0; t = 0; build(); draw(); });
    act(el, 'circle', b => { circle = !circle; press(b, circle); draw(); });
    drag(cv, {
      get: () => pts().slice(1).map((p, i) => ({ x: v.X(p[0]), y: v.Y(p[1]), id: i })),
      start: () => { h = 0; },
      move: ({ id }, p) => {
        const [x, y] = v.inv(...p);
        if (id === 4) B = [clamp(x, .5, 3.1), clamp(y, .2, 1.6)]; else { P = P.slice(); P[id] = [clamp(x, 0, 3.2) / B[0], clamp(y, .02, 1.7) / B[1]]; }
        t = 0; build(); draw();
      }
    });
    build(); paint(cv, draw);
  });

  /* ================================================================ Lagrange multiplier */
  sim('s-lagrange', el => {
    const cv = el.querySelector('.pf-main'), put = reader(el), R = Math.SQRT2;
    const F = { sum: { f: (x, y) => x + y, g: () => [1, 1], lv: linspace(-6, 6, 13) }, prod: { f: (x, y) => x * y, g: (x, y) => [y, x], lv: [-6, -4, -2.5, -1.6, -1, -.5, 0, .5, 1, 1.6, 2.5, 4, 6] } };
    const TH = linspace(0, 360, 181), ch = new Chart(el.querySelector('.oc-c1'), { title: 'f along the circle', xl: '"angle (deg)"', fx: q => q.toFixed(0) + '°', x: [0, 360] });
    let k = 'sum', a = 2.75, roll = false, v, key = '', L;
    const at = q => [R * cos(q), R * sin(q)];
    function parts() {
      const x = at(a), g = F[k].g(...x), n = [2 * x[0], 2 * x[1]], la = -(g[0] * n[0] + g[1] * n[1]) / 8;
      return { x, g, n: [-la * n[0], -la * n[1]], la, v: [g[0] + la * n[0], g[1] + la * n[1]] };
    }
    function draw() {
      const th = theme(), { c, w, h } = fit(cv), q = parts(); v = new View(w, h, -3, 3, -2.5, 2.5, { l: 0, r: 0, t: 0, b: 0, equal: true }); c.fillStyle = th.plot; c.fillRect(0, 0, w, h);
      if (key !== k + w + h) { key = k + w + h; L = OC.contour(F[k].f, v.x0, v.x1, v.y0, v.y1, F[k].lv, 70); }
      L.forEach((s, i) => { c.strokeStyle = tint(th.blue, .22); c.lineWidth = 1.3; c.beginPath(); s.forEach(e => { c.moveTo(v.X(e[0]), v.Y(e[1])); c.lineTo(v.X(e[2]), v.Y(e[3])); }); c.stroke(); });
      const cur = OC.contour(F[k].f, v.x0, v.x1, v.y0, v.y1, [F[k].f(...q.x) + 1e-6], 90)[0]; c.strokeStyle = th.blue; c.lineWidth = 2; c.beginPath(); cur.forEach(e => { c.moveTo(v.X(e[0]), v.Y(e[1])); c.lineTo(v.X(e[2]), v.Y(e[3])); }); c.stroke();
      c.strokeStyle = th.ink; c.lineWidth = 2.5; c.beginPath(); c.arc(v.X(0), v.Y(0), R * v.sx, 0, 7); c.stroke();
      const X = v.X(q.x[0]), Y = v.Y(q.x[1]), s = v.sx * .85, tip = d => [X + s * d[0], Y - s * d[1]], put_ = (d, col, lab, wd) => { const p = tip(d), l = hypot(...d); if (l < .03) return; arrow(c, X, Y, ...p, col, wd, 11); tex(c, lab, p[0] + 14 * d[0] / l + (d[0] < 0 ? -4 : 4), p[1] - 14 * d[1] / l, { align: d[0] < -.05 ? 'right' : 'left', size: 16 }); };
      put_(q.n, th.green, '−λ∇h', 2.5); put_(q.v, th.red, 'v', 3); put_(q.g, th.purple, '∇f', 2.5); handle(c, X, Y, th.ink, 7);
      tex(c, 'h(x)=0', v.X(R * cos(-1.2)), v.Y(R * sin(-1.2)) + 18, { size: 15 });
    }
    function show(all) {
      const q = parts(), deg = ((a * 180 / PI) % 360 + 360) % 360, nv = hypot(...q.v), f = F[k].f(...q.x);
      if (all) ch.set([{ x: TH, y: TH.map(d => F[k].f(...at(d * PI / 180))), color: 'blue', name: 'f' }]); ch.o.dots = [{ x: deg, y: f, color: 'ink', r: 6 }]; ch.draw(); draw();
      const e = 1e-3, cv2 = F[k].f(...at(a + e)) + F[k].f(...at(a - e)) - 2 * f;
      put('f', fx(f, 3)); put('v', fx(nv, 3)); put('la', fx(q.la, 3)); put('st', nv > .03 ? 'not stationary' : cv2 > 0 ? 'constrained minimum' : 'constrained maximum');
    }
    const lp = loop(el, dt => { if (!roll) return; const x = at(a), g = F[k].g(...x), d = -g[0] * x[1] + g[1] * x[0]; a -= 1.6 * d * dt; if (abs(d) < 2e-3) roll = false; show(); }); lp.on = true;
    act(el, 'roll', () => { a += .02; roll = true; lp.set(true); });
    choice(el, 'f', x => { k = x; roll = false; show(true); });
    drag(cv, { get: () => { const x = at(a); return [{ x: v.X(x[0]), y: v.Y(x[1]) }]; }, start: () => { roll = false; }, move: (_, p) => { const x = v.inv(...p); a = Math.atan2(x[1], x[0]); show(); }, tap: p => { const x = v.inv(...p); a = Math.atan2(x[1], x[0]); roll = false; show(); }, radius: 34 });
    paint(cv, draw); show(true);
  });

  /* ================================================================ first variation */
  sim('s-variation', el => {
    const cv = el.querySelector('.pf-main'), put = reader(el), X = linspace(0, 1, 201), A = linspace(-.6, .6, 61);
    const cJ = new Chart(el.querySelector('.oc-c1'), { title: 'Cost J(y + αg)', xl: 'α', xn: 'α' }), cE = new Chart(el.querySelector('.oc-c2'), { title: 'Residual of the Euler–Lagrange equation', xl: 'x', zero: true, min: 1 });
    let kind = 'length', shape = 'one', D, ph = .7, v;
    const al = range('va-alpha', q => q.toFixed(2), () => { go(false); show(); }), c0 = range('va-c', q => q.toFixed(2), () => build());
    const ext = x => OC.FUNCTIONALS[kind].y(x)[0], base = x => ext(x) + c0.v * 4 * x * (1 - x), pert = x => base(x) + al.v * OC.SHAPES[shape](x)[0];
    function build() {
      D = OC.variation(kind, shape, c0.v); const J0 = D.J(0);
      cJ.set([{ x: A, y: A.map(D.J), color: 'blue', name: 'J(y + αg)' }, { x: A, y: A.map(a => J0 + a * D.slope), color: 'gray', dash: [6, 4], name: 'tangent, slope δJ' }]);
      cE.o.under = (c, w, th) => { c.fillStyle = tint(th.purple, .16); c.beginPath(); c.moveTo(w.X(0), w.Y(0)); D.X.forEach((x, i) => c.lineTo(w.X(x), w.Y(D.E[i] * D.g[i]))); c.lineTo(w.X(1), w.Y(0)); c.fill(); };
      cE.set([{ x: D.X, y: D.E, color: 'purple', name: 'residual' }, { x: D.X, y: D.g, color: 'gray', name: 'g' }]); show();
    }
    function show() {
      const J0 = D.J(0), J1 = D.J(al.v); cJ.o.dots = [{ x: al.v, y: J1, color: 'red', r: 6 }]; cJ.draw(); draw();
      put('J0', fx(J0, 4)); put('J1', fx(J1, 4)); put('dJ', fx(D.slope, 4)); put('st', abs(D.slope) < 5e-4 ? (c0.v ? 'zero for this g only' : 'zero for every g') : 'not zero: y can be improved');
    }
    function draw() {
      const th = theme(), { c, w, h } = fit(cv); v = new View(w, h, -.03, 1.03, -.75, 1.75, { l: 40, r: 14, t: 14, b: 34 }); c.fillStyle = th.plot; c.fillRect(0, 0, w, h); axes(c, v, { xl: 'x', yl: '' });
      const y = X.map(base), q = X.map(pert); c.fillStyle = tint(th.red, .1); c.beginPath(); X.forEach((x, i) => c[i ? 'lineTo' : 'moveTo'](v.X(x), v.Y(y[i]))); X.slice().reverse().forEach((x, i) => c.lineTo(v.X(x), v.Y(q[200 - i]))); c.fill();
      if (abs(c0.v) > .004) line(c, v, X, X.map(ext), th.gray, 1.5, [6, 5]); line(c, v, X, y, th.blue, 3); line(c, v, X, q, th.red, 2.5); [[0, ext(0)], [1, ext(1)]].forEach(p => dot(c, v.X(p[0]), v.Y(p[1]), th.ink, 5));
    }
    const lp = loop(el, dt => { ph += dt * 1.1; al.set((.5 * sin(ph)).toFixed(2)); show(); }), go = player(el, lp);
    choice(el, 'fn', x => { kind = x; build(); }); choice(el, 'g', x => { shape = x; build(); }); paint(cv, () => D && draw()); build();
  });

  /* ================================================================ geodesics on the sphere */
  sim('s-sphere', el => {
    const cv = el.querySelector('.pf-main'), put = reader(el), A = linspace(-.9, .9, 61), XS = linspace(0, 6, 200);
    const cL = new Chart(el.querySelector('.oc-c1'), { title: 'Length compared with the equator', xl: 'α', xn: 'α', min: .1 }), cV = new Chart(el.querySelector('.oc-c2'), { title: 'Solution v = sin x of the Jacobi equation', xl: 'x', x: [0, 6], y: [-1.2, 1.3], lines: [{ x: PI, label: 'x=π' }] });
    let yaw = null, pitch = .42, from, v0;
    const pi = q => (q / PI).toFixed(2) + ' π', b = range('sp-b', pi, show), al = range('sp-a', q => q.toFixed(2), show);
    const path = e => linspace(0, 1, 160).map(s => [b.v * s, e * sin(PI * s)]);
    function draw() {
      const th = theme(), { c, w, h } = fit(cv), R = min(w - 84, h - 40) / 2, cx = w / 2, cy = h / 2, y0 = yaw === null ? min(b.v / 2, 1.35) : yaw, sp = sin(pitch), cp = cos(pitch); v0 = y0;
      const pr = ([l, f]) => { const d = l - y0, q = cos(f); return [cx + R * q * sin(d), cy - R * (cp * sin(f) - sp * q * cos(d)), sp * sin(f) + cp * q * cos(d)]; };
      const curve = (P, col, wd, back) => { let z = null; for (let i = 0; i < P.length; i++) { const p = pr(P[i]), f = p[2] >= -.002; if (f !== z) { if (z !== null) { c.lineTo(p[0], p[1]); c.stroke(); } z = f; c.strokeStyle = f ? col : tint(col.startsWith('#') ? col : '#888888', back); c.lineWidth = wd; c.setLineDash(f || !back ? [] : [4, 5]); c.beginPath(); c.moveTo(p[0], p[1]); } else c.lineTo(p[0], p[1]); } c.stroke(); c.setLineDash([]); };
      c.fillStyle = th.plot; c.fillRect(0, 0, w, h); const g = c.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R); g.addColorStop(0, tint(th.blue, .04)); g.addColorStop(1, tint(th.blue, .2)); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill(); c.strokeStyle = th.axis; c.lineWidth = 1.2; c.stroke();
      const gc = th.axis; for (let l = 0; l < 12; l++) curve(linspace(-PI / 2, PI / 2, 40).map(f => [l * PI / 6, f]), tint(gc, .38), .8, 0); for (const f of [-PI / 3, -PI / 6, 0, PI / 6, PI / 3]) curve(linspace(0, 2 * PI, 90).map(l => [l, f]), tint(gc, .38), .8, 0);
      curve(path(0), th.blue, 4, .45); curve(path(al.v), th.red, 3, .45);
      [[[0, 0], 'A', th.ink], [[PI, 0], 'A′', th.muted], [[b.v, 0], 'B', th.ink]].forEach(([q, n, col]) => { const p = pr(q), f = p[2] >= 0; if (n === 'A′' && abs(b.v - PI) < .15) return; c.globalAlpha = f ? 1 : .45; dot(c, p[0], p[1], col, n === 'A′' ? 4 : 6); tex(c, n, p[0] + (n === 'A' ? -12 : 12), p[1] + 16, { align: n === 'A' ? 'right' : 'left', size: 17 }); c.globalAlpha = 1; });
    }
    function show() {
      const l = OC.sphereLength(b.v, al.v), s = b.v / 4 * ((PI / b.v) ** 2 - 1); cL.o.dots = [{ x: al.v, y: l - b.v, color: 'red', r: 6 }]; cL.set([{ x: A, y: A.map(e => OC.sphereLength(b.v, e, 160) - b.v), color: 'blue', name: 'length − b' }], { lines: [{ y: 0 }] });
      cV.o.under = (c, w, th) => { c.fillStyle = tint(th.blue, .1); c.fillRect(w.X(0), w.t, w.X(b.v) - w.X(0), w.h - w.t - w.b); }; cV.o.dots = [{ x: b.v, y: sin(b.v), color: 'blue', r: 6, label: 'x=b', dy: -13, dx: 7 }]; cV.set([{ x: XS, y: XS.map(sin), color: 'purple', name: 'v' }]);
      put('L0', fx(b.v, 3)); put('L1', fx(l, 3)); put('s', fx(s, 3)); put('st', b.v < PI ? 'no conjugate point: a minimum' : 'conjugate point passed: not a minimum'); draw();
    }
    drag(cv, { free: { block: () => false, start: p => { from = [p, v0, pitch]; }, move: p => { yaw = from[1] - (p[0] - from[0][0]) / 170; pitch = clamp(from[2] + (p[1] - from[0][1]) / 200, -1.3, 1.3); draw(); } } });
    act(el, 'short', () => { b.set(.7 * PI); yaw = null; show(); }); act(el, 'long', () => { b.set(1.35 * PI); yaw = null; show(); });
    paint(cv, draw); show();
  });

  /* ================================================================ Weierstrass excess function */
  sim('s-excess', el => {
    const cv = el.querySelector('.pf-main'), put = reader(el), M = 2.2, W = linspace(-M, M, 353);
    const F = {
      quad: { f: w => w * w, d: w => 2 * w, dd: () => 2, y: [-1.2, 4.8], z: .8, w: -.9 }, well: { f: w => (w * w - 1) ** 2, d: w => 4 * w * (w * w - 1), dd: w => 12 * w * w - 4, y: [-1.6, 3.4], z: .8, w: -1 },
      weak: { f: w => w * w * (1 - w * w), d: w => 2 * w - 4 * w ** 3, dd: w => 2 - 12 * w * w, y: [-3.6, 1.6], z: 0, w: 1.3 }, len: { f: w => sqrt(1 + w * w), d: w => w / sqrt(1 + w * w), dd: w => (1 + w * w) ** -1.5, y: [-.6, 2.8], z: .8, w: -1.2 }
    };
    const Z = linspace(-2, 2, 161), ch = new Chart(el.querySelector('.oc-c1'), { title: 'Least excess over the slopes w shown', xl: 'z', xn: 'z', zero: true, min: .5 });
    let k = 'well', z = .8, w = -1, v;
    const E = (a, b) => F[k].f(b) - F[k].f(a) - (b - a) * F[k].d(a), least = a => min(...W.map(b => E(a, b)));
    function draw() {
      const th = theme(), { c, w: cw, h } = fit(cv), f = F[k].f, y = b => f(z) + (b - z) * F[k].d(z); v = new View(cw, h, -M, M, ...F[k].y, { l: 40, r: 14, t: 14, b: 34 }); c.fillStyle = th.plot; c.fillRect(0, 0, cw, h); axes(c, v, { xl: 'w' });
      v.clip(c, () => {
        for (let i = 1, s = 0; i < W.length; i++) {                // one polygon for every run of slopes with the same sign of E
          const bad = E(z, (W[i] + W[i - 1]) / 2) < -1e-9, end = i === W.length - 1 || E(z, (W[i + 1] + W[i]) / 2) < -1e-9 !== bad; if (!end) continue;
          c.fillStyle = bad ? tint(th.red, .26) : tint(th.blue, .1); c.beginPath(); c.moveTo(v.X(W[s]), v.Y(y(W[s]))); c.lineTo(v.X(W[i]), v.Y(y(W[i]))); for (let j = i; j >= s; j--) c.lineTo(v.X(W[j]), v.Y(f(W[j]))); c.fill(); s = i;
        }
        line(c, v, [-M, M], [y(-M), y(M)], th.gray, 2, [7, 5]); line(c, v, W, W.map(f), th.blue, 3);
        arrow(c, v.X(w), v.Y(y(w)), v.X(w), v.Y(f(w)), th.red, 2.5, 10);
      });
      const iw = W.findLastIndex(q => f(q) < F[k].y[1] * .86), edge = W[iw] > 1.95; tex(c, 'L(w)', v.X(W[iw]) + (edge ? -4 : 12), v.Y(f(W[iw])) + (edge ? -16 : 4), { size: 16, align: edge ? 'right' : 'left' });
      handle(c, v.X(z), v.Y(f(z)), th.ink, 7); handle(c, v.X(w), v.Y(clamp(f(w), ...F[k].y)), th.red, 6); tex(c, 'z', v.X(z) + 14, v.Y(f(z)) + 16, { size: 17 }); tex(c, 'w', v.X(w) + 14, v.Y(clamp(f(w), ...F[k].y)) + (E(z, w) < 0 ? 16 : -14), { size: 17 });
      if (abs(v.Y(y(w)) - v.Y(f(w))) > 30) tex(c, 'E(z,w)', v.X(w) - 9, (v.Y(y(w)) + v.Y(clamp(f(w), ...F[k].y))) / 2, { align: 'right', size: 16 });
    }
    function show(all) {
      if (all) { ch.o.under = (c, q, th) => { c.fillStyle = tint(th.amber, .16); for (let i = 0, j; i < Z.length; i = j + 1) { for (j = i; j < Z.length && F[k].dd(Z[j]) < 0 === F[k].dd(Z[i]) < 0; j++); if (F[k].dd(Z[i]) < 0) c.fillRect(q.X(Z[i]), q.t, q.X(Z[j - 1]) - q.X(Z[i]), q.h - q.t - q.b); j--; } }; ch.set([{ x: Z, y: Z.map(least), color: 'red', name: 'min E(z, w)' }]); }
      const m = least(z); ch.o.dots = [{ x: z, y: m, color: 'ink', r: 6 }]; ch.draw(); draw(); put('E', fx(E(z, w), 3)); put('m', fx(m, 3)); put('dd', fx(F[k].dd(z), 2)); put('st', m < -5e-4 ? 'violated: not a strong minimum' : 'satisfied for all w shown');
    }
    choice(el, 'fn', x => { k = x; z = F[k].z; w = F[k].w; show(true); });
    drag(cv, { get: () => [{ x: v.X(z), y: v.Y(F[k].f(z)), id: 'z' }, { x: v.X(w), y: v.Y(clamp(F[k].f(w), ...F[k].y)), id: 'w' }], move: ({ id }, p) => { const q = clamp(v.inv(...p)[0], -2, 2); if (id === 'z') z = q; else w = q; show(); }, radius: 32 });
    paint(cv, draw); show(true);
  });

  /* ================================================================ needle perturbation: double integrator from (-2,0) */
  sim('s-needle', el => {
    const cv = el.querySelector('.pf-main'), cn = el.querySelector('.oc-cone'), put = reader(el), S = Math.SQRT2, TS = 2 * S;
    const cu = new Chart(el.querySelector('.oc-c1'), { title: 'Control u(t)', xl: 't', xn: 't', x: [0, TS], y: [-1.35, 1.35] }), us = t => (t < S ? 1 : -1);
    const b = range('ne-b', q => q.toFixed(2), show), w = range('ne-w', q => q.toFixed(2), show), a = range('ne-a', q => q.toFixed(2), show); let cloud = [], v, q;
    function run(ctrl, cuts) {
      const T = [0], X = [-2], V = [0]; let x = -2, y = 0; cuts = [...new Set([0, ...cuts, S, TS])].sort((m, n) => m - n);
      for (let i = 1; i < cuts.length; i++) { const u = ctrl((cuts[i] + cuts[i - 1]) / 2), h = cuts[i] - cuts[i - 1], n = 40; for (let j = 1; j <= n; j++) { const s = h * j / n; T.push(cuts[i - 1] + s); X.push(x + y * s + u * s * s / 2); V.push(y + u * s); } x += y * h + u * h * h / 2; y += u * h; }
      return { T, X, V, end: [x, y] };
    }
    const O = run(us, []), dev = (B, w_) => [(w_ - us(B)) * (TS - B), w_ - us(B)];
    function draw() {
      const th = theme(), { c, w: cw, h } = fit(cv); v = new View(cw, h, -2.6, 1.5, -.9, 1.75, { l: 40, r: 14, t: 14, b: 34 }); c.fillStyle = th.plot; c.fillRect(0, 0, cw, h); axes(c, v, { xl: 'x_1', yl: 'x_2' });
      line(c, v, O.X, O.V, th.blue, 3); line(c, v, q.X, q.V, th.red, 2.5);
      const i0 = q.T.findIndex(t => t >= b.v - a.v - 1e-9), i1 = q.T.findIndex(t => t >= b.v - 1e-9); c.globalAlpha = .28; line(c, v, q.X.slice(i0, i1 + 1), q.V.slice(i0, i1 + 1), th.red, 11); c.globalAlpha = 1;
      const d = dev(b.v, w.v), P = [a.v * d[0], a.v * d[1]]; c.strokeStyle = th.muted; c.lineWidth = 1.5; c.beginPath(); c.arc(v.X(P[0]), v.Y(P[1]), 9, 0, 7); c.stroke();
      arrow(c, v.X(0), v.Y(0), v.X(q.end[0]), v.Y(q.end[1]), th.red, 2.5, 10); dot(c, v.X(-2), v.Y(0), th.ink, 6); dot(c, v.X(0), v.Y(0), th.ink, 6); tex(c, 'x_0', v.X(-2) - 10, v.Y(0) + 17, { align: 'right', size: 16 }); tex(c, 'x_1', v.X(0) + 11, v.Y(0) + 17, { size: 16 });
    }
    function cone() {
      const th = theme(), { c, w: cw, h } = fit(cn), u = new View(cw, h, -6, 6, -3, 3, { l: 0, r: 0, t: 26, b: 0, equal: true }), n = [1, -S], far = 14, l = [S, 1]; c.fillStyle = th.plot; c.fillRect(0, 0, cw, h);
      c.fillStyle = tint(th.blue, .1); c.beginPath(); [[-far * l[0], -far * l[1]], [far * l[0], far * l[1]], [far * l[0] - far * n[0], far * l[1] - far * n[1]], [-far * l[0] - far * n[0], -far * l[1] - far * n[1]]].forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](u.X(p[0]), u.Y(p[1]))); c.fill();
      line(c, u, [-far * l[0], far * l[0]], [-far * l[1], far * l[1]], th.blue, 2); cloud.forEach(p => { c.fillStyle = tint(th.red, .5); c.beginPath(); c.arc(u.X(p[0]), u.Y(p[1]), 3, 0, 7); c.fill(); });
      const d = dev(b.v, w.v); arrow(c, u.X(0), u.Y(0), u.X(1.25 * n[0]), u.Y(1.25 * n[1]), th.purple, 3, 10); arrow(c, u.X(0), u.Y(0), u.X(d[0]), u.Y(d[1]), th.red, 3, 10); dot(c, u.X(0), u.Y(0), th.ink, 5); tex(c, 'p^{*}(t^{*})', u.X(1.25 * n[0]) + 10, u.Y(1.25 * n[1]) + 2, { size: 16 }); if (hypot(...d) > .5) tex(c, 'δ', u.X(d[0]) + (d[0] < 0 ? -9 : 9), u.Y(d[1]) - 9, { size: 17, align: d[0] < 0 ? 'right' : 'left' });
      c.fillStyle = th.plot; c.fillRect(0, 0, cw, 26); c.font = '600 12px Inter, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = th.text; c.fillText('Displacement of the endpoint per unit width', 8, 13);
    }
    function show() {
      q = run(t => (t > b.v - a.v && t <= b.v ? w.v : us(t)), [max(b.v - a.v, 0), b.v]); const d = dev(b.v, w.v), st = f => { const T = [], Y = []; f.forEach(([t0, t1, u]) => { T.push(t0, t1); Y.push(u, u); }); return [T, Y]; }, p0 = max(b.v - a.v, 0);
      const [t1, y1] = st([[0, S, 1], [S, TS, -1]]), seg = [[0, p0, us(0)], [p0, b.v, w.v], [b.v, TS, us(b.v)]]; const cut = seg.flatMap(([m, n, u], i) => (i !== 1 && m < S && n > S ? [[m, S, 1], [S, n, -1]] : [[m, n, i === 1 ? u : us((m + n) / 2)]])), [t2, y2] = st(cut);
      cu.set([{ x: t1, y: y1, color: 'blue', name: 'u*' }, { x: t2, y: y2, color: 'red', name: 'with needle' }]); draw(); cone();
      put('ip', fx(d[0] - S * d[1], 3)); put('act', `(${fx(q.end[0], 3)}, ${fx(q.end[1], 3)})`); put('lin', `(${fx(a.v * d[0], 3)}, ${fx(a.v * d[1], 3)})`);
    }
    const one = () => { const B = .05 + Math.random() * (TS - .1), d = dev(B, 2 * Math.random() - 1); return d; };
    act(el, 'rnd', () => { for (let i = 0; i < 80; i++) { const m = 1 + (Math.random() * 3 | 0), p = [0, 0]; for (let j = 0; j < m; j++) { const d = one(), s = Math.random(); p[0] += s * d[0]; p[1] += s * d[1]; } cloud.push(p); } cone(); }); act(el, 'clear', () => { cloud = []; cone(); });
    paint(cv, () => q && draw()); paint(cn, () => q && cone()); show();
  });
})();
