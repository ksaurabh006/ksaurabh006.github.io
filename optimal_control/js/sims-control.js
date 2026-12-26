/* Simulations of the second half of the page: time-optimal control, dynamic programming, LQR, guidance. */
(() => {
  'use strict';
  const { theme, paint, tint, mix, fit, View, axes, line, dot, handle, arrow, tex, Chart, loop, drag, range, choice, act, reader, press, player, sim, $ } = UI;
  const { PI, sin, cos, sqrt, abs, min, max, hypot } = Math, { clamp, linspace, interp } = OC;
  const fx = (v, d = 2) => (abs(v) < .5 * 10 ** -d ? 0 : v).toFixed(d), last = a => a[a.length - 1];

  /* ================================================================ time-optimal control in the phase plane */
  sim('s-phase', el => {
    const cv = el.querySelector('.pf-main'), st = el.querySelector('.oc-strip'), put = reader(el), msg = el.querySelector('.oc-msg'), pad = el.querySelector('.oc-pad'), bFly = el.querySelector('[data-act="fly"]');
    const cx = new Chart(el.querySelector('.oc-c1'), { title: 'State', xl: 't', xn: 't' }), cu = new Chart(el.querySelector('.oc-c2'), { title: 'Control', xl: 't', xn: 't', y: [-1.35, 1.35] });
    const V = linspace(-9, 9, 361), OX = linspace(-12, 12, 961);
    const M = {
      di: { box: [-4, 4, -2.4, 2.4], x0: [-3, 1], tr: OC.diTraj, G: [V.map(q => -.5 * q * abs(q)), V], rate: 1, lab: [.6, 1.7, -2.6, -1.7] },
      osc: { box: [-6.6, 6.6, -3.9, 3.9], x0: [3, 2], tr: OC.oscTraj, G: [OX, OX.map(OC.oscCurve)], rate: 1.3, lab: [2, 3.1, -5.2, -2.9] },
      ful: { box: [-1.7, 1.7, -1.15, 1.15], x0: [1, 0], tr: OC.fullerTraj, G: [V.map(q => -OC.ZETA * q * abs(q)), V], rate: .7, lab: [.6, .8, -1.2, -.8] }
    };
    const DISC = .12;                                           // target of "Steer it yourself"
    let k = 'di', x0 = M.di.x0, tr, t = 0, v, fly = null, push = 0;
    const osc = () => k === 'osc';
    function solve() {
      tr = M[k].tr(...x0); t = 0; cx.set([{ x: tr.t, y: tr.x, color: 'blue', name: 'x₁' }, { x: tr.t, y: tr.v, color: 'green', name: 'x₂' }]);
      const T = [], U = []; let u = tr.u[0], a = 0; for (const s of [...tr.sw, tr.tf]) { T.push(a, s); U.push(u, u); a = s; u = -u; } cu.set([{ x: T, y: U, color: 'amber', name: 'u' }], { x: [0, max(tr.tf, .1)] }); info();
    }
    function info() {
      put('t', tr.tf.toFixed(3) + (osc() ? ' ' : '')); put('n', k === 'ful' ? 'infinitely many' : tr.sw.length); put('s', k === 'ful' ? tr.J.toFixed(4) : tr.sw.length ? tr.sw.slice(0, 3).map(s => s.toFixed(2)).join(', ') + (tr.sw.length > 3 ? ' …' : '') : 'none');
      el.querySelector('[data-l="s"]').textContent = k === 'ful' ? 'Cost ∫x₁² dt' : 'Switching times'; el.querySelector('[data-l="t"]').textContent = k === 'ful' ? 'Arrival time' : 'Minimum time t*';
    }
    function draw() {
      const th = theme(), m = M[k], { c, w, h } = fit(cv); v = new View(w, h, ...m.box, { l: 0, r: 0, t: 0, b: 0, equal: true }); c.fillStyle = th.plot; c.fillRect(0, 0, w, h);
      const P = m.G[0].map((x, i) => [v.X(x), v.Y(m.G[1][i])]).sort((a, b) => a[1] - b[1]);
      if (osc()) { const Q = OX.map((x, i) => [v.X(x), v.Y(m.G[1][i])]); c.fillStyle = tint(th.amber, .1); c.beginPath(); c.moveTo(Q[0][0], 0); Q.forEach(p => c.lineTo(...p)); c.lineTo(last(Q)[0], 0); c.fill(); }
      else { c.fillStyle = tint(th.amber, .1); c.beginPath(); c.moveTo(w, P[0][1]); P.forEach(p => c.lineTo(...p)); c.lineTo(w, last(P)[1]); c.fill(); }
      c.strokeStyle = th.axis; c.lineWidth = 1; c.beginPath(); c.moveTo(0, v.Y(0)); c.lineTo(w, v.Y(0)); c.moveTo(v.X(0), 0); c.lineTo(v.X(0), h); c.stroke();
      c.strokeStyle = th.ink; c.lineWidth = 2.5; c.beginPath(); (osc() ? OX.map((x, i) => [v.X(x), v.Y(m.G[1][i])]) : P).forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); c.stroke();
      tex(c, 'u=−1', v.X(m.lab[0]), v.Y(m.lab[1]), { size: 17, color: th.muted }); tex(c, 'u=+1', v.X(m.lab[2]), v.Y(m.lab[3]), { size: 17, color: th.muted }); tex(c, 'x_1', w - 10, v.Y(0) - 14, { align: 'right', size: 16 }); tex(c, 'x_2', v.X(0) + 9, 15, { size: 16 });
      if (!fly || fly.done) { line(c, v, tr.x, tr.v, th.blue, 3); tr.sw.slice(0, 12).forEach(s => dot(c, v.X(interp(tr.t, tr.x, s)), v.Y(interp(tr.t, tr.v, s)), th.amber, 4)); }
      if (fly) { line(c, v, fly.X, fly.V, th.red, 2.5); c.fillStyle = tint(th.green, .3); c.strokeStyle = th.green; c.lineWidth = 1.5; c.beginPath(); c.arc(v.X(0), v.Y(0), DISC * v.sx, 0, 7); c.fill(); c.stroke(); }
      dot(c, v.X(0), v.Y(0), th.ink, fly ? 2 : 6); handle(c, v.X(x0[0]), v.Y(x0[1]), th.ink, 6); tex(c, 'x_0', v.X(x0[0]) - 13, v.Y(x0[1]) - 15, { align: 'right', size: 17 });
      const x = fly && !fly.done ? fly.x : interp(tr.t, tr.x, t), y = fly && !fly.done ? fly.v : interp(tr.t, tr.v, t), i = tr.t.findIndex(s => s >= t), u = fly && !fly.done ? push : t >= tr.tf ? 0 : tr.u[max(i - 1, 0)];
      dot(c, v.X(x), v.Y(y), fly && !fly.done ? th.red : th.blue, 8); strip(x, u, th);
    }
    function strip(x, u, th) {                                  // the same motion seen as a cart on a rail
      const { c, w, h } = fit(st), s = (w - 90) / 2 / max(M[k].box[1], 1), X = clamp(w / 2 + x * s, 24, w - 24), y = h - 16; c.fillStyle = th.plot; c.fillRect(0, 0, w, h);
      c.strokeStyle = th.axis; c.lineWidth = 2; c.beginPath(); c.moveTo(10, y); c.lineTo(w - 10, y); c.stroke(); c.strokeStyle = th.ink; c.setLineDash([4, 4]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(w / 2, 6); c.lineTo(w / 2, y); c.stroke(); c.setLineDash([]);
      if (osc()) { c.strokeStyle = th.muted; c.lineWidth = 2; c.beginPath(); c.moveTo(10, y - 13); const n = 22, L = X - 32; for (let i = 0; i <= n; i++) c.lineTo(16 + L * i / n * .98, y - 13 + (i === 0 || i === n ? 0 : i % 2 ? -7 : 7)); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(10, y - 30); c.lineTo(10, y); c.stroke(); }
      c.fillStyle = th.blue; c.beginPath(); c.roundRect(X - 18, y - 24, 36, 18, 4); c.fill(); c.fillStyle = th.ink; [-10, 10].forEach(d => { c.beginPath(); c.arc(X + d, y - 4, 4, 0, 7); c.fill(); }); if (u) arrow(c, X + 20 * u, y - 15, X + 52 * u, y - 15, th.amber, 4, 12);
      c.font = '12px Inter, sans-serif'; c.fillStyle = th.muted; c.textAlign = 'left'; c.textBaseline = 'middle'; if (w > 420) c.fillText(osc() ? 'mass on a spring' : 'cart on a rail', osc() ? 22 : 10, 10);
    }
    const lp = loop(el, dt => {
      if (fly && !fly.done) {
        for (let n = 0; n < 4; n++) { const s = dt / 4; if (osc()) { const z = fly.x - push, a = cos(s), b = sin(s); fly.x = push + a * z + b * fly.v; fly.v = -b * z + a * fly.v; } else { fly.x += fly.v * s + push * s * s / 2; fly.v += push * s; } }
        fly.t += dt; fly.X.push(fly.x); fly.V.push(fly.v); msg.textContent = `Your time: ${fly.t.toFixed(2)}. Bring the point into the disc at the origin with the ← and → keys or the buttons.`;
        if (hypot(fly.x, fly.v) < DISC) {
          const p = max(100 * (fly.t / fly.best - 1), 0); fly.done = true; push = 0; pad.hidden = true; press(bFly, false); t = 0;
          msg.textContent = `You reached the disc in ${fly.t.toFixed(2)}. The least time to the disc is ${fly.best.toFixed(2)}, so you were ${p < .5 ? 'as fast as the optimal control' : p.toFixed(0) + ' % slower'}. Red is your path, blue the optimal path to the origin.`;
        } else if (fly.t > 60) stop();
      } else if ((t += dt * M[k].rate) > tr.tf + .8) t = 0;
      draw();
    }), go = player(el, lp);
    function stop() { fly = null; push = 0; pad.hidden = true; press(bFly, false); msg.textContent = msg.dataset.t; }
    const keys = e => { if (!fly || fly.done || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); const d = e.key === 'ArrowLeft' ? -1 : 1; if (e.type === 'keydown') push = d; else if (push === d) push = 0; };
    addEventListener('keydown', keys); addEventListener('keyup', keys);
    pad.querySelectorAll('button').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); push = +b.dataset.push; }); ['pointerup', 'pointercancel'].forEach(n => b.addEventListener(n, () => { push = 0; })); });
    act(el, 'fly', () => { if (fly && !fly.done) { stop(); draw(); return; } fly = { x: x0[0], v: x0[1], t: 0, X: [x0[0]], V: [x0[1]], done: false, best: OC.discTime(osc(), ...x0, DISC) }; push = 0; pad.hidden = false; press(bFly, true); go(true); });
    const move = p => { const q = v.inv(...p), m = M[k].box; x0 = [clamp(q[0], m[0] * 1.6, m[1] * 1.6), clamp(q[1], m[2] * .97, m[3] * .97)]; if (hypot(...x0) < .05) x0 = [.1, 0]; stop(); solve(); draw(); };
    choice(el, 'sys', s => { k = s; x0 = M[k].x0; stop(); bFly.disabled = k === 'ful'; solve(); draw(); });
    drag(cv, { get: () => [{ x: v.X(x0[0]), y: v.Y(x0[1]) }], move: (_, p) => move(p), tap: move }); stop(); solve(); paint(cv, draw); paint(st, draw);
  });

  /* ================================================================ reachable sets of the double integrator */
  sim('s-reach', el => {
    const cv = el.querySelector('.pf-main'), put = reader(el); let x0 = [-2, 0], ts, T, v, wait = 0;
    const tm = range('re-t', q => q.toFixed(2), () => { go(false); show(); });
    function set() { ts = OC.diTime(...x0); T = OC.diTraj(...x0); tm.el.max = (1.45 * ts).toFixed(2); }
    function draw() {
      const th = theme(), { c, w, h } = fit(cv), t = tm.v, on = abs(t - ts) < .012 * ts; v = new View(w, h, -6.4, 4.4, -3.15, 3.15, { l: 0, r: 0, t: 0, b: 0, equal: true }); c.fillStyle = th.plot; c.fillRect(0, 0, w, h);
      c.strokeStyle = th.axis; c.lineWidth = 1; c.beginPath(); c.moveTo(0, v.Y(0)); c.lineTo(w, v.Y(0)); c.moveTo(v.X(0), 0); c.lineTo(v.X(0), h); c.stroke(); tex(c, 'x_1', w - 10, v.Y(0) - 14, { align: 'right', size: 16 }); tex(c, 'x_2', v.X(0) + 9, 15, { size: 16 });
      for (const s of [.25, .5, .75]) { const P = OC.diReach(...x0, t * s, 60).map(q => q.p); c.strokeStyle = tint(th.blue, .3); c.lineWidth = 1.2; c.beginPath(); P.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](v.X(p[0]), v.Y(p[1]))); c.closePath(); c.stroke(); }
      const P = OC.diReach(...x0, t).map(q => q.p); c.fillStyle = tint(th.blue, .14); c.strokeStyle = th.blue; c.lineWidth = 2.5; c.beginPath(); P.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](v.X(p[0]), v.Y(p[1]))); c.closePath(); c.fill(); c.stroke();
      if (on) {
        line(c, v, T.x, T.v, th.amber, 2.5); const g = T.u[0], s = T.sw.length ? T.sw[0] : ts, n = [g, g * (s - ts)], l = hypot(...n), p = [n[0] / l, n[1] / l];
        line(c, v, [-9 * p[1], 9 * p[1]], [9 * p[0], -9 * p[0]], th.purple, 1.8, [7, 5]); arrow(c, v.X(0), v.Y(0), v.X(1.1 * p[0]), v.Y(1.1 * p[1]), th.purple, 3, 12); tex(c, 'p^{*}(t^{*})', v.X(1.1 * p[0]) + (p[0] < 0 ? -10 : 10), v.Y(1.1 * p[1]) + (p[1] < 0 ? 10 : -10), { size: 17, align: p[0] < 0 ? 'right' : 'left' });
      }
      dot(c, v.X(0), v.Y(0), th.ink, 7); handle(c, v.X(x0[0]), v.Y(x0[1]), th.ink, 6); tex(c, 'x_0', v.X(x0[0]) - 13, v.Y(x0[1]) - 14, { align: 'right', size: 17 }); tex(c, '"target"', v.X(0) - 12, v.Y(0) + 18, { size: 15, align: 'right', color: th.muted });
      put('t', t.toFixed(2)); put('ts', ts.toFixed(3)); put('st', on ? 'on the boundary of the set' : t < ts ? 'outside the reachable set' : 'inside the reachable set');
    }
    const show = draw, lp = loop(el, dt => { const p = tm.v; if (wait > 0) { wait -= dt; return; } let t = p + dt * ts / 4; if (p < ts && t >= ts) { t = ts; wait = 1.6; } if (t > 1.44 * ts) t = .05; tm.el.step = 'any'; tm.set(t); draw(); }), go = player(el, lp);
    act(el, 'touch', () => { go(false); tm.el.step = 'any'; tm.set(ts); draw(); });
    const move = p => { const q = v.inv(...p); x0 = [clamp(q[0], v.x0 * .95, v.x1 * .95), clamp(q[1], -2.4, 2.4)]; if (hypot(...x0) < .1) x0 = [.15, 0]; const r = tm.v / ts; set(); tm.set(min(r, 1.44) * ts); wait = 0; draw(); };
    drag(cv, { get: () => [{ x: v.X(x0[0]), y: v.Y(x0[1]) }], move: (_, p) => move(p), tap: move }); set(); tm.el.step = 'any'; tm.set(ts); paint(cv, draw);
  });

  /* ================================================================ stage graph */
  sim('s-graph', el => {
    const svg = el.querySelector('svg'), list = el.querySelector('.oc-list'), put = reader(el), NS = 'http://www.w3.org/2000/svg';
    const pos = {}; OC.STAGES.forEach((s, i) => [...s].forEach((n, j) => { pos[n] = [44 + 118 * i, 180 + (j - (s.length - 1) / 2) * 118]; }));
    const at = { AB: .5, AC: .5, AD: .5, BE: .24, BF: .32, BG: .17, CE: .34, CF: .24, CG: .34, DE: .17, DF: .32, DG: .24, EH: .3, EI: .22, FH: .36, FI: .36, GH: .22, GI: .3, HJ: .5, IJ: .5 };
    let E = { ...OC.EDGES }, k = 9, D, timer = 0, greedy = false;
    const mk = (n, a, p, txt) => { const e = document.createElementNS(NS, n); for (const q in a) e.setAttribute(q, a[q]); if (txt !== undefined) e.textContent = txt; p.append(e); return e; };
    const ed = {}, nd = {}, g1 = mk('g', {}, svg), g2 = mk('g', {}, svg), g3 = mk('g', {}, svg);
    for (const e in E) {
      const [p, q] = [pos[e[0]], pos[e[1]]], L = hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], s = at[e], x = p[0] + s * (q[0] - p[0]), y = p[1] + s * (q[1] - p[1]);
      const l = mk('line', { x1: p[0] + 20 * d[0], y1: p[1] + 20 * d[1], x2: q[0] - 20 * d[0], y2: q[1] - 20 * d[1], class: 'e' }, g1), g = mk('g', { class: 'c', role: 'button', tabindex: 0 }, g3); mk('circle', { cx: x, cy: y, r: 13 }, g); const t = mk('text', { x, y: y + 5 }, g);
      const inc = () => { E[e] = E[e] % 9 + 1; render(); }; g.addEventListener('click', inc); g.addEventListener('keydown', v => { if (v.key === 'Enter' || v.key === ' ') { v.preventDefault(); inc(); } }); ed[e] = { l, t, g };
    }
    for (const n in pos) { const g = mk('g', { class: 'n' }, g2); mk('circle', { cx: pos[n][0], cy: pos[n][1], r: 20 }, g); mk('text', { x: pos[n][0], y: pos[n][1] + 6 }, g, n); nd[n] = { g, v: mk('text', { x: pos[n][0], y: pos[n][1] - 27, class: 'v' }, g) }; }
    function render() {
      D = OC.dp(E); const done = D.order.slice(0, k), cur = k && k < 9 ? done[k - 1] : null, full = k === 9, onPath = new Set(full ? D.paths.flatMap(p => [...p].slice(0, -1).map((n, i) => n + p[i + 1])) : []), gp = new Set([...D.greedy.path].slice(0, -1).map((n, i) => n + D.greedy.path[i + 1]));
      for (const n in nd) { const on = n === 'J' || done.includes(n); nd[n].v.textContent = on ? D.V[n] : ''; nd[n].g.setAttribute('class', 'n' + (on ? ' on' : '') + (n === cur ? ' cur' : '')); }
      for (const e in ed) { const b = done.includes(e[0]) && D.best[e[0]].includes(e[1]), o = ed[e]; o.t.textContent = E[e]; o.g.setAttribute('aria-label', `Cost of edge ${e[0]} to ${e[1]}: ${E[e]}. Activate to change.`); o.l.setAttribute('class', 'e' + (full ? (onPath.has(e) ? ' path' : '') : b ? ' best' : '') + (greedy && gp.has(e) ? ' greedy' : '')); }
      const row = n => { const c = Object.keys(E).filter(e => e[0] === n), q = c.map(e => E[e] + D.V[e[1]]); return `<li class="${n === (cur || (full ? 'A' : '')) ? 'cur' : ''}"><b>V(${n})</b> = min{${c.map(e => `${E[e]}+V(${e[1]})`).join(', ')}} = min{${q.join(', ')}} = <b>${D.V[n]}</b></li>`; };
      list.innerHTML = '<li><b>V(J)</b> = 0</li>' + done.map(row).join(''); put('V', full ? D.V.A : '–'); put('p', full ? (D.paths.length > 3 ? D.paths.length + ' paths' : D.paths.join(', ')) : '–'); put('g', `${D.greedy.path}, cost ${D.greedy.cost}`);
      list.scrollTop = 9999;
    }
    const stop = () => { clearInterval(timer); timer = 0; bRun.textContent = '▶ Run the sweep'; }, step = () => { k = k >= 9 ? 0 : k + 1; render(); if (k === 9) stop(); };
    const bRun = act(el, 'run', () => { if (timer) return stop(); if (k === 9) k = 0; render(); bRun.textContent = '❚❚ Pause'; timer = setInterval(step, 900); });
    act(el, 'step', () => { stop(); step(); }); act(el, 'rnd', () => { for (const e in E) E[e] = 1 + (Math.random() * 9 | 0); render(); }); act(el, 'reset', () => { stop(); E = { ...OC.EDGES }; k = 9; render(); }); act(el, 'greedy', b => { greedy = !greedy; press(b, greedy); render(); }); render();
  });

  /* ================================================================ minimum-time navigation */
  sim('s-nav', el => {
    const cv = el.querySelector('.pf-main'), put = reader(el), nav = new OC.Navigator(), { nx, ny, h: H } = nav, LX = (nx - 1) * H;
    const cV = new Chart(el.querySelector('.oc-c1'), { title: 'Value V along the path', xl: 't', xn: 't', zero: true }), cH = new Chart(el.querySelector('.oc-c2'), { title: 'Heading (deg)', xl: 't', xn: 't', min: 40 });
    const wall = (x0, x1, y0, y1) => { for (let j = Math.round(y0 / H); j <= Math.round(y1 / H); j++) for (let i = Math.round(x0 / H); i <= Math.round(x1 / H); i++) if (i >= 0 && j >= 0 && i < nx && j < ny) nav.wall[j * nx + i] = 1; };
    const SETS = { open: () => {}, slalom: () => { wall(.62, .67, 0, .66); wall(1.12, 1.17, .34, 1); wall(1.62, 1.67, 0, .66); }, rooms: () => { wall(.74, .78, 0, .2); wall(.74, .78, .38, 1); wall(1.5, 1.54, 0, .62); wall(1.5, 1.54, .8, 1); wall(.74, 1.12, .5, .54); wall(1.28, 1.54, .5, .54); } };
    let S = [.22, .3], G = [2.05, .62], P, F, t = 0, v, erase = false, dirty = false, C, img = document.createElement('canvas'), vmax = 1, prev, ms = 0; img.width = nx; img.height = ny;
    function heat() {                                           // value function as a one-hue map
      const th = theme(), g = img.getContext('2d'), d = g.createImageData(nx, ny), no = UI.rgb(th.grid); vmax = nav.V.reduce((a, q) => (q < nav.big / 2 ? max(a, q) : a), .1);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const s = clamp(F[j * nx + i] / vmax, 0, 1), c = s !== s ? no : s < .5 ? mix(th.seq0, th.seq1, 2 * s) : mix(th.seq1, th.seq2, 2 * s - 1), m = 4 * ((ny - 1 - j) * nx + i); d.data[m] = c[0]; d.data[m + 1] = c[1]; d.data[m + 2] = c[2]; d.data[m + 3] = 255; }
      g.putImageData(d, 0, 0);
    }
    function solve() {
      const t0 = performance.now(); nav.solve(...G); ms = performance.now() - t0; P = nav.path(...S); F = nav.filled(); heat(); const st = vmax > 3.2 ? .4 : vmax > 1.6 ? .2 : .1, lv = []; for (let q = st; q < vmax; q += st) lv.push(q);
      C = OC.contour((x, y) => F[Math.round(y / H) * nx + Math.round(x / H)], 0, LX, 0, 1, lv, nx - 1, ny - 1); put('dt', st.toFixed(1));
      const T = P.map(p => p[2]), ok = P.length > 1 && hypot(last(P)[0] - G[0], last(P)[1] - G[1]) < 1e-6; let str = 0, free = true, len = 0; P.forEach((p, i) => { if (i) len += hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); });
      for (let i = 0; i < 200; i++) { const q = (i + .5) / 200, x = S[0] + q * (G[0] - S[0]), y = S[1] + q * (G[1] - S[1]); if (nav.blocked(x, y)) free = false; str += OC.travel((G[0] - S[0]) / 200, (G[1] - S[1]) / 200, ...nav.wind(x, y)); }
      put('T', ok ? last(T).toFixed(2) : 'unreachable'); put('L', ok ? len.toFixed(2) : '–'); put('S', free ? str.toFixed(2) : 'blocked');
      if (ok) { let o = 0, a = P.map(p => p[3] * 180 / PI); a = a.map((q, i) => { if (i) { while (q + o - prev > 180) o -= 360; while (q + o - prev < -180) o += 360; } prev = q + o; return prev; }); a = a.map((_, i) => { const s = a.slice(max(i - 2, 0), i + 3); return s.reduce((m, q) => m + q, 0) / s.length; }); cV.set([{ x: T, y: P.map((p, i) => (i === P.length - 1 ? 0 : nav.at(p[0], p[1]))), color: 'blue', name: 'V(x(t))' }]); cH.set([{ x: T, y: a, color: 'amber', name: 'heading' }], { fmt: q => q.toFixed(0) + '°' }); } else { cV.set([]); cH.set([]); }
      t = min(t, last(T));
    }
    function draw() {
      const th = theme(), { c, w, h } = fit(cv), s = min(w / LX, h), ox = (w - s * LX) / 2, oy = (h - s) / 2; v = { X: x => ox + s * x, Y: y => oy + s * (1 - y), inv: (a, b) => [(a - ox) / s, 1 - (b - oy) / s] }; c.fillStyle = th.plot; c.fillRect(0, 0, w, h);
      c.imageSmoothingEnabled = true; c.drawImage(img, .5, .5, nx - 1, ny - 1, ox, oy, s * LX, s); c.save(); c.beginPath(); c.rect(ox, oy, s * LX, s); c.clip();
      c.strokeStyle = tint(th.plot, .75); c.lineWidth = 1.2; C.forEach(q => { c.beginPath(); q.forEach(e => { c.moveTo(v.X(e[0]), v.Y(e[1])); c.lineTo(v.X(e[2]), v.Y(e[3])); }); c.stroke(); });
      if (nav.kind !== 'none') for (let y = .1; y < 1; y += .16) for (let x = .1; x < LX; x += .16) { const q = nav.wind(x, y), m = hypot(...q); if (m > .12 && !nav.blocked(x, y)) arrow(c, v.X(x - q[0] * .075), v.Y(y - q[1] * .075), v.X(x + q[0] * .075), v.Y(y + q[1] * .075), tint(th.ink, .6), 1.6, 7); }
      c.fillStyle = th.ink; const e = s * H; for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) if (nav.wall[j * nx + i]) c.fillRect(v.X((i - .5) * H), v.Y((j + .5) * H), e + .7, e + .7);
      c.strokeStyle = th.plot; c.lineWidth = 7; const path = () => { c.beginPath(); P.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](v.X(p[0]), v.Y(p[1]))); c.stroke(); }; path(); c.strokeStyle = th.amber; c.lineWidth = 4; path(); c.restore(); c.strokeStyle = th.ink; c.lineWidth = 2; c.strokeRect(ox + 1, oy + 1, s * LX - 2, s - 2);
      const T = P.map(p => p[2]), x = interp(T, P.map(p => p[0]), t), y = interp(T, P.map(p => p[1]), t), a = P[min(max(T.findIndex(q => q >= t), 0), P.length - 1)][3];
      handle(c, v.X(G[0]), v.Y(G[1]), th.red, 8); handle(c, v.X(S[0]), v.Y(S[1]), th.ink, 7); tex(c, '"target"', v.X(G[0]), v.Y(G[1]) - 24, { align: 'center', size: 15 }); tex(c, '"start"', v.X(S[0]), v.Y(S[1]) + 25, { align: 'center', size: 15 });
      if (P.length > 1) { c.save(); c.translate(v.X(x), v.Y(y)); c.rotate(-a); c.beginPath(); c.moveTo(15, 0); c.lineTo(-10, -9); c.lineTo(-5, 0); c.lineTo(-10, 9); c.closePath(); c.fillStyle = th.amber; c.strokeStyle = th.plot; c.lineWidth = 2.5; c.stroke(); c.fill(); c.restore(); }
    }
    const lp = loop(el, dt => { if (dirty) { dirty = false; solve(); } t += dt * .45; if (P.length < 2 || t > last(P)[2] + .5) t = 0; draw(); }), go = player(el, lp), upd = () => { if (lp.on) dirty = true; else { solve(); draw(); } };
    let bl = null;                                              // last position of the brush, so that fast strokes leave no gaps
    function brush(p) { const q = v.inv(...p), a = bl || q, n = max(1, Math.ceil(hypot(q[0] - a[0], q[1] - a[1]) / H)); for (let i = 0; i <= n; i++) stamp(a[0] + (q[0] - a[0]) * i / n, a[1] + (q[1] - a[1]) * i / n); bl = q; upd(); }
    function stamp(x, y) { const I = Math.round(x / H), J = Math.round(y / H), r = erase ? 3 : 2; for (let j = J - r; j <= J + r; j++) for (let i = I - r; i <= I + r; i++) { if (i < 1 || j < 1 || i > nx - 2 || j > ny - 2 || hypot(i - I, j - J) > r + .3) continue; const near = b => hypot(i * H - b[0], j * H - b[1]) < 4.5 * H; if (!erase && (near(S) || near(G))) continue; nav.wall[j * nx + i] = erase ? 0 : 1; } }
    const inside = p => { const q = v.inv(...p); return [clamp(q[0], .05, LX - .05), clamp(q[1], .05, .95)]; };
    drag(cv, { get: () => [{ x: v.X(S[0]), y: v.Y(S[1]), id: 's' }, { x: v.X(G[0]), y: v.Y(G[1]), id: 'g' }], move: ({ id }, p) => { const q = inside(p); if (nav.blocked(...q)) return; if (id === 's') S = q; else G = q; upd(); }, end: () => { solve(); draw(); }, free: { block: () => true, start: p => { bl = null; map(''); brush(p); }, move: brush, end: () => { solve(); draw(); } }, radius: 26 }); cv.style.touchAction = 'none';
    const clear = ps => { nav.wall.fill(0); SETS[ps](); [S, G].forEach(b => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (hypot(i * H - b[0], j * H - b[1]) < 3 * H) nav.wall[j * nx + i] = 0; }); };
    choice(el, 'wind', q => { nav.setWind(nav.kind = q); t = 0; solve(); draw(); }); const map = choice(el, 'map', q => { clear(q); t = 0; solve(); draw(); }); act(el, 'erase', b => { erase = !erase; press(b, erase); });
    nav.setWind(nav.kind = 'vortex'); clear('slalom'); solve(); let th0 = theme(); paint(cv, () => { if (theme() !== th0) { th0 = theme(); heat(); } draw(); });
  });

  /* ================================================================ scalar Riccati equation */
  sim('s-riccati', el => {
    const put = reader(el), cP = new Chart(el.querySelector('.oc-c1'), { title: 'Solution P(t) of the Riccati equation', xl: 't', xn: 't', zero: true, min: .4 }), cX = new Chart(el.querySelector('.oc-c2'), { title: 'State from x(0) = 1', xl: 't', xn: 't', zero: true });
    const f = q => q.toFixed(2), a = range('ri-a', f, show), q = range('ri-q', f, show), r = range('ri-r', f, show), M = range('ri-M', f, show), T = range('ri-T', f, show);
    function show() {
      const s = OC.scalarLQR({ a: a.v, q: q.v, r: r.v, M: M.v, T: T.v }), po = -sqrt(a.v ** 2 + q.v / r.v);
      cP.set([{ x: s.t, y: s.P, color: 'blue', name: 'P(t)' }], { lines: [{ y: s.pinf, label: 'P_{∞}' }] }); cX.set([{ x: s.t, y: s.xi, color: 'gray', dash: [6, 4], name: 'infinite-horizon gain' }, { x: s.t, y: s.x, color: 'blue', name: 'x(t)' }, { x: s.t, y: s.u, color: 'amber', name: 'u(t)' }]);
      put('P0', fx(s.P[0], 3)); put('Pi', fx(s.pinf, 3)); put('ol', fx(a.v, 2)); put('cl', fx(po, 2));
    }
    show();
  });

  /* ================================================================ cart-pole */
  sim('s-cart', el => {
    const cv = el.querySelector('.pf-main'), cp = el.querySelector('.oc-poles'), put = reader(el), OL = sqrt(1.2 * OC.G / OC.LP);
    const cT = new Chart(el.querySelector('.oc-c1'), { title: 'Rod angle (deg)', xl: 't', xn: 't', min: 10 }), cU = new Chart(el.querySelector('.oc-c2'), { title: 'Force (N)', xl: 't', xn: 't', min: 6 });
    let x = [0, 0, .35, 0], ref = 0, on = true, held = false, K, poles, t = 0, H = { t: [], a: [], u: [] }, u = 0, peak = 0, J = 0, down = 0, v, n = 0;
    const p10 = q => { const r = 10 ** q; return r < 1 ? r.toPrecision(2) : r.toFixed(r < 10 ? 1 : 0); }, R = range('cp-r', p10, gain), Qs = range('cp-s', p10, gain), Qt = range('cp-t', p10, gain);
    function gain() { const s = OC.cartpoleLQR([10 ** Qs.v, .1, 10 ** Qt.v, .1], 10 ** R.v); K = s.K; poles = s.poles; put('K', K.map(k => fx(k, 1)).join(', ')); pp(); }
    const ctl = z => (on ? -(K[0] * (z[0] - ref) + K[1] * z[1] + K[2] * z[2] + K[3] * z[3]) : 0), note = () => { peak = 0; J = 0; };
    function step(dt) {
      if (down) { down -= dt; if (down <= 0) { down = 0; x = [clamp(x[0], -1.8, 1.8), 0, .3, 0]; note(); } return; }
      for (let i = 0; i < 4 && !held; i++) { u = ctl(x); peak = max(peak, abs(u)); J += (10 ** Qs.v * (x[0] - ref) ** 2 + .1 * x[1] ** 2 + 10 ** Qt.v * x[2] ** 2 + .1 * x[3] ** 2 + 10 ** R.v * u * u) * dt / 4; x = OC.rk4(z => OC.cartpole(z, ctl(z)), x, dt / 4); }
      if (held) u = 0; t += dt; H.t.push(t); H.a.push(x[2] * 180 / PI); H.u.push(u); while (H.t[0] < t - 8) { H.t.shift(); H.a.shift(); H.u.shift(); }
      if (abs(x[2]) > 1.5 || abs(x[0]) > 6) { down = 1.4; x[2] = clamp(x[2], -1.62, 1.62); u = 0; }
    }
    function draw() {
      const th = theme(), { c, w, h } = fit(cv), s = clamp(w / 4.4, 125, 250), side = max(2.2 - w / 2 / s, 0), cam = clamp(x[0], -side, side), X = q => w / 2 + s * (q - cam), y0 = h - 64;   // on a narrow canvas the view follows the cart
      v = { X, s, y0 }; c.fillStyle = th.plot; c.fillRect(0, 0, w, h); c.strokeStyle = th.axis; c.lineWidth = 2; c.beginPath(); c.moveTo(0, y0 + 9); c.lineTo(w, y0 + 9); c.stroke();
      c.font = '12px Inter, sans-serif'; c.fillStyle = th.muted; c.textAlign = 'center'; c.textBaseline = 'top'; for (let q = -6; q <= 6; q += .5) { const m = q % 1 === 0; c.beginPath(); c.lineWidth = 1; c.moveTo(X(q), y0 + 9); c.lineTo(X(q), y0 + (m ? 23 : 16)); c.stroke(); if (m) c.fillText((q + ' m').replace('-', '−'), X(q), y0 + 28); }
      c.fillStyle = th.green; c.beginPath(); c.moveTo(X(ref), y0 + 10); c.lineTo(X(ref) - 8, y0 + 23); c.lineTo(X(ref) + 8, y0 + 23); c.fill();
      const cx = X(x[0]), L = OC.LP * s, bw = .32 * s, bh = .13 * s, top = y0 - bh, bx = cx + L * sin(x[2]), by = top - L * cos(x[2]); c.fillStyle = th.ink; c.beginPath(); c.roundRect(cx - bw / 2, top, bw, bh, 5); c.fill(); [-.3, .3].forEach(q => { c.beginPath(); c.arc(cx + q * bw, y0 + 2, clamp(.034 * s, 4.5, 7), 0, 7); c.fillStyle = th.plot; c.fill(); c.strokeStyle = th.ink; c.lineWidth = 3; c.stroke(); });
      c.strokeStyle = tint(th.muted, .5); c.setLineDash([4, 5]); c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx, top); c.lineTo(cx, top - L * 1.15); c.stroke(); c.setLineDash([]); c.strokeStyle = th.blue; c.lineWidth = 7; c.beginPath(); c.moveTo(cx, top); c.lineTo(bx, by); c.stroke(); handle(c, bx, by, th.blue, clamp(.058 * s, 8, 12)); dot(c, cx, top, th.ink, 4);
      const f = clamp(u, -40, 40) * .03 * s / 2; if (abs(f) > 2) arrow(c, cx + Math.sign(f) * bw / 2, top + bh / 2, cx + Math.sign(f) * bw / 2 + f, top + bh / 2, th.amber, 5, 13); if (down) { c.font = '600 15px Inter, sans-serif'; c.fillStyle = th.text; c.fillText('The rod fell. It is set up again.', w / 2, 16); }
      if (n++ % 3 === 0) { cT.set([{ x: H.t, y: H.a, color: 'blue', name: 'angle' }], { x: [max(t - 8, 0), max(t, 8)], fmt: q => q.toFixed(1) + '°' }); cU.set([{ x: H.t, y: H.u, color: 'amber', name: 'force' }], { x: [max(t - 8, 0), max(t, 8)], fmt: q => q.toFixed(1) + ' N' }); put('pk', fx(peak, 1) + ' N'); put('J', fx(J, 2)); }
    }
    function pp() {                                             // open-loop and closed-loop poles
      if (!poles) return; const th = theme(), { c, w, h } = fit(cp), l = min(-6.5, 1.15 * min(...poles.map(p => p[0]))), im = max(2.4, 1.3 * max(...poles.map(p => p[1]))), q = new View(w, h, l, 6, -im, im, { l: 34, r: 10, t: 27, b: 32 }); c.fillStyle = th.plot; c.fillRect(0, 0, w, h); c.fillStyle = tint(th.green, .07); c.fillRect(q.l, q.t, q.X(0) - q.l, h - q.t - q.b); axes(c, q, { xl: '"Re"', nx: 5, ny: 4 });
      c.font = '600 12px Inter, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = th.text; c.fillText('Poles: open loop ×, closed loop ●', 8, 13); c.strokeStyle = th.muted; c.lineWidth = 2; [-OL, 0, OL].forEach(p => { const a = q.X(p), b = q.Y(0); c.beginPath(); c.moveTo(a - 5, b - 5); c.lineTo(a + 5, b + 5); c.moveTo(a + 5, b - 5); c.lineTo(a - 5, b + 5); c.stroke(); }); poles.forEach(p => dot(c, q.X(p[0]), q.Y(p[1]), th.blue, 5));
    }
    const lp = loop(el, dt => { step(dt); draw(); }), go = player(el, lp), kick = d => () => { x = x.slice(); x[3] += 1.8 * d; note(); go(true); }; act(el, 'left', kick(-1)); act(el, 'right', kick(1)); act(el, 'ctl', b => { on = !on; press(b, on); b.textContent = on ? 'Controller on' : 'Controller off'; note(); });
    const tip = () => { const L = OC.LP * v.s, top = v.y0 - .13 * v.s; return [v.X(x[0]) + L * sin(x[2]), top - L * cos(x[2]), top]; };
    drag(cv, { get: () => { const q = tip(); return [{ x: q[0], y: q[1] }]; }, start: () => { held = true; down = 0; go(true); }, move: (_, p) => { x = [x[0], 0, clamp(Math.atan2(p[0] - v.X(x[0]), tip()[2] - p[1]), -1.3, 1.3), 0]; }, end: () => { held = false; note(); }, tap: p => { ref = clamp((p[0] - v.X(0)) / v.s, -2, 2); note(); go(true); }, radius: 34 });
    if (UI.still) for (let i = 0; i < 300; i++) step(1 / 60); paint(cv, draw); paint(cp, pp); gain();
  });

  /* ================================================================ proportional navigation */
  sim('s-pn', el => {
    const cv = el.querySelector('.pf-main'), put = reader(el), NS = linspace(1.8, 6, 22);
    const cA = new Chart(el.querySelector('.oc-c1'), { title: 'Lateral acceleration (m/s²)', xl: 't "(s)"', xn: 't', zero: true, min: 10 }), cE = new Chart(el.querySelector('.oc-c2'), { title: 'Control effort against N′ (10³ m²/s³)', xl: 'N′', xn: 'N′', x: [1.7, 6.1] });
    let aug = false, g, pin = null, t = 3.2, box, v; const own = f => () => { pre(''); run(f); }, N = range('pn-n', q => q.toFixed(1), own()), he = range('pn-h', q => q.toFixed(0) + '°', own(true)), aT = range('pn-a', q => q.toFixed(0) + ' m/s²', own(true));
    const opt = n => ({ N: n, he: he.v, aT: aT.v, aug });
    function run(all) {
      g = OC.engage(opt(N.v)); const cut = g.R.findIndex(r => r < 50), m = cut < 0 ? g.t.length : cut; cA.set([...(pin ? [{ x: pin.t.slice(0, pin.m), y: pin.a.slice(0, pin.m), color: 'gray', name: 'pinned' }] : []), { x: g.t.slice(0, m), y: g.a.slice(0, m), color: 'blue', name: 'this run' }]); g.m = m;
      if (all !== false) { const y = NS.map(n => { const r = OC.engage({ ...opt(n), dt: .01 }); return r.miss < 25 ? r.effort / 1e3 : NaN; });   // no effort is shown for a miss
         cE.set([{ x: NS, y, color: 'blue', name: 'effort' }], { zero: true, lines: [{ x: 3, label: 'N′=3' }] }); } cE.o.dots = g.miss < 25 ? [{ x: N.v, y: g.effort / 1e3, color: 'ink', r: 6 }] : []; cE.draw();
      put('t', g.tf.toFixed(2) + ' s'); put('m', g.miss < 1.5 ? 'intercept' : g.miss.toFixed(0) + ' m'); put('e', (g.effort / 1e3).toFixed(2) + ' × 10³'); put('p', g.peak.toFixed(0) + ' m/s²'); t = min(t, g.tf); draw();
    }
    function draw() {
      const th = theme(), { c, w, h } = fit(cv), X = [...g.mx, ...g.tx, ...(pin ? pin.mx : [])], Y = [...g.my, ...g.ty, ...(pin ? pin.my : [])], mm = A => A.reduce(([a, b], q) => [min(a, q), max(b, q)], [Infinity, -Infinity]), [a, b] = mm(X), [p, q] = mm(Y); box = [a - 350, b + 350, p - 350, q + 450]; v = new View(w, h, ...box, { l: 0, r: 0, t: 0, b: 0, equal: true }); c.fillStyle = th.plot; c.fillRect(0, 0, w, h);
      c.strokeStyle = th.grid; c.lineWidth = 1; for (let x = Math.ceil(v.x0 / 1e3) * 1e3; x < v.x1; x += 1e3) { c.beginPath(); c.moveTo(v.X(x), 0); c.lineTo(v.X(x), h); c.stroke(); } for (let y = Math.ceil(v.y0 / 1e3) * 1e3; y < v.y1; y += 1e3) { c.beginPath(); c.moveTo(0, v.Y(y)); c.lineTo(w, v.Y(y)); c.stroke(); }
      const i = min(max(g.t.findIndex(s => s >= t), 0), g.t.length - 1), J = g.t.length - 1, n = 10; for (let j = 0; j <= n; j++) { const m = Math.round(J * j / n * .97); if (m > i) break; c.strokeStyle = tint(th.muted, .45); c.lineWidth = 1.1; c.beginPath(); c.moveTo(v.X(g.mx[m]), v.Y(g.my[m])); c.lineTo(v.X(g.tx[m]), v.Y(g.ty[m])); c.stroke(); }
      if (pin) line(c, v, pin.mx, pin.my, th.gray, 2); c.globalAlpha = .28; line(c, v, g.mx, g.my, th.blue, 3); line(c, v, g.tx, g.ty, th.red, 3); c.globalAlpha = 1; line(c, v, g.mx.slice(0, i + 1), g.my.slice(0, i + 1), th.blue, 3); line(c, v, g.tx.slice(0, i + 1), g.ty.slice(0, i + 1), th.red, 3);
      c.strokeStyle = th.purple; c.lineWidth = 1.6; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(v.X(g.mx[i]), v.Y(g.my[i])); c.lineTo(v.X(g.tx[i]), v.Y(g.ty[i])); c.stroke(); c.setLineDash([]);
      const s = min(.055 * w, 46), am = g.a[i]; if (abs(am) > .5 && i < g.m) { const l = clamp(am * 1.1, -70, 70); arrow(c, v.X(g.mx[i]), v.Y(g.my[i]), v.X(g.mx[i]) - l * sin(g.gm[i]), v.Y(g.my[i]) - l * cos(g.gm[i]), th.amber, 3, 9); }
      const craft = (x, y, a, col) => { c.save(); c.translate(v.X(x), v.Y(y)); c.rotate(-a); c.beginPath(); c.moveTo(17, 0); c.lineTo(-10, -8); c.lineTo(-5, 0); c.lineTo(-10, 8); c.closePath(); c.fillStyle = col; c.strokeStyle = th.plot; c.lineWidth = 3; c.stroke(); c.fill(); c.restore(); }; craft(g.tx[i], g.ty[i], g.bt[i], th.red); craft(g.mx[i], g.my[i], g.gm[i], th.blue);
      [['"missile"', 0], ['"target"', 6000]].forEach(([n, q]) => { const p = v.X(q); tex(c, n, p < 34 ? 6 : p > w - 34 ? w - 6 : p, v.Y(0) + 20, { align: p < 34 ? 'left' : p > w - 34 ? 'right' : 'center', size: 15 }); }); const m = v.sx * 1e3, x = w - 16; c.strokeStyle = th.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - m, h - 24); c.lineTo(x - m, h - 16); c.lineTo(x, h - 16); c.lineTo(x, h - 24); c.stroke(); tex(c, '"1 km"', x - m / 2, h - 28, { align: 'center', size: 13, color: th.muted });
    }
    const lp = loop(el, dt => { if ((t += 1.6 * dt) > g.tf + 1.2) t = 0; draw(); }); player(el, lp);
    act(el, 'aug', b => { aug = !aug; press(b, aug); pre(''); run(true); }); act(el, 'pin', b => { pin = pin ? null : g; press(b, !!pin); b.textContent = pin ? 'Clear pinned' : 'Pin this run'; run(false); });
    const pre = choice(el, 'pre', q => { const [n, h_, a, on] = { he: [3, 20, 0, 0], lag: [2, 20, 0, 0], man: [3, 0, 60, 0], apn: [3, 0, 60, 1] }[q]; N.set(n); he.set(h_); aT.set(a); aug = !!on; press(el.querySelector('[data-act="aug"]'), aug); t = 0; run(true); }); run(true); paint(cv, draw);
  });
})();
