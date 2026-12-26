/* Drawing and interaction helpers shared by the simulations. */
const UI = (() => {
  'use strict';
  const root = document.documentElement;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NAMES = ['plot', 'text', 'muted', 'grid', 'axis', 'ink', 'blue', 'red', 'green', 'amber', 'purple', 'gray', 'seq0', 'seq1', 'seq2'];
  let T = null; const painters = new Set();

  /* colours come from the CSS variables, so canvases follow the light and dark themes */
  function theme() {
    if (T) return T;
    const s = getComputedStyle(root); T = {}; NAMES.forEach(n => { T[n] = s.getPropertyValue('--' + n).trim(); }); return T;
  }
  const repaint = () => { T = null; painters.forEach(f => f()); };
  const themeWatch = new MutationObserver(repaint); themeWatch.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
  if (document.fonts) { document.fonts.ready.then(repaint); document.fonts.addEventListener('loadingdone', repaint); }

  /* call draw now, on every change of theme or fonts, and whenever el changes size */
  function paint(el, draw) { painters.add(draw); const ro = new ResizeObserver(draw); ro.observe(el); draw(); }

  const rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const tint = (h, a) => `rgba(${rgb(h).join(',')},${a})`;
  const mix = (a, b, s) => { const p = rgb(a), q = rgb(b); return p.map((v, i) => v + (q[i] - v) * s); };

  function fit(cv) {
    const r = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight, W = Math.round(w * r), H = Math.round(h * r);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const c = cv.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); c.lineJoin = c.lineCap = 'round'; return { c, w, h };
  }

  /* world coordinates to pixels. y0 is at the bottom of the plot, so y0 > y1 gives a downward axis */
  class View {
    constructor(w, h, x0, x1, y0, y1, { l = 40, r = 14, t = 14, b = 34, equal = false } = {}) {
      let sx = (w - l - r) / (x1 - x0), sy = (h - t - b) / (y1 - y0);
      if (equal) {
        const s = Math.min(Math.abs(sx), Math.abs(sy)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, d = Math.sign(sy), a = (w - l - r) / 2 / s, e = (h - t - b) / 2 / s;
        x0 = cx - a; x1 = cx + a; y0 = cy - d * e; y1 = cy + d * e; sx = s; sy = d * s;
      }
      Object.assign(this, { w, h, x0, x1, y0, y1, l, r, t, b, sx, sy });
    }
    X(x) { return this.l + (x - this.x0) * this.sx; }
    Y(y) { return this.h - this.b - (y - this.y0) * this.sy; }
    inv(px, py) { return [this.x0 + (px - this.l) / this.sx, this.y0 + (this.h - this.b - py) / this.sy]; }
    clip(c, f) { c.save(); c.beginPath(); c.rect(this.l, this.t, this.w - this.l - this.r, this.h - this.t - this.b); c.clip(); f(); c.restore(); }
  }

  const niceStep = (span, n) => { const r = Math.abs(span) / n, p = 10 ** Math.floor(Math.log10(r)), m = r / p; return p * (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10); };
  const num = (v, s) => { const d = Math.max(0, -Math.floor(Math.log10(s) + 1e-9)); return (Math.abs(v) < s / 1e6 ? 0 : v).toFixed(d).replace('-', '−'); };
  function axes(c, v, { xl = '', yl = '', nx = 6, ny = 5, zero = true } = {}) {
    const th = theme(), R = v.w - v.r, B = v.h - v.b; c.font = '12px Inter, sans-serif'; c.lineWidth = 1;
    const sx = niceStep(v.x1 - v.x0, Math.max(2, Math.min(nx, (R - v.l) / 55))), sy = niceStep(v.y1 - v.y0, Math.max(2, Math.min(ny, (B - v.t) / 28)));
    const lo = (a, b) => Math.min(a, b), hi = (a, b) => Math.max(a, b);
    c.textAlign = 'center'; c.textBaseline = 'top';
    for (let x = Math.ceil(v.x0 / sx - 1e-9) * sx; x <= v.x1 + 1e-9; x += sx) { const p = v.X(x); c.strokeStyle = zero && Math.abs(x) < sx / 1e6 ? th.axis : th.grid; c.beginPath(); c.moveTo(p, v.t); c.lineTo(p, B); c.stroke(); c.fillStyle = th.muted; c.fillText(num(x, sx), p, B + 5); }
    c.textAlign = 'right'; c.textBaseline = 'middle';
    for (let y = Math.ceil(lo(v.y0, v.y1) / sy - 1e-9) * sy; y <= hi(v.y0, v.y1) + 1e-9; y += sy) { const p = v.Y(y); c.strokeStyle = zero && Math.abs(y) < sy / 1e6 ? th.axis : th.grid; c.beginPath(); c.moveTo(v.l, p); c.lineTo(R, p); c.stroke(); c.fillStyle = th.muted; c.fillText(num(y, sy), v.l - 6, p); }
    if (xl) tex(c, xl, R, v.h - 8, { align: 'right', color: th.muted, size: 13, halo: 0 });
    if (yl) tex(c, yl, v.l + 6, v.t + 9, { color: th.muted, size: 13 });
  }

  function line(c, v, xs, ys, color, width = 2, dash) {
    if (xs.length < 2) return;
    const k = Math.max(1, Math.floor(xs.length / 1600)); c.strokeStyle = color; c.lineWidth = width; if (dash) c.setLineDash(dash); c.beginPath();
    let pen = false;                                            // a NaN lifts the pen
    const to = i => { if (ys[i] === ys[i]) { c[pen ? 'lineTo' : 'moveTo'](v.X(xs[i]), v.Y(ys[i])); pen = true; } else pen = false; };
    for (let i = 0; i < xs.length; i += k) to(i); to(xs.length - 1); c.stroke(); if (dash) c.setLineDash([]);
  }
  function dot(c, x, y, color, r = 5) { c.beginPath(); c.arc(x, y, r + 2, 0, 7); c.fillStyle = theme().plot; c.fill(); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill(); }
  /* draggable point: a ring around the dot */
  function handle(c, x, y, color, r = 6) { c.beginPath(); c.arc(x, y, r + 6, 0, 7); c.fillStyle = tint(color, .16); c.fill(); dot(c, x, y, color, r); }
  function arrow(c, x0, y0, x1, y1, color, width = 2, head = 9) {
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < 1.5) return; head = Math.min(head, L);
    const a = Math.atan2(y1 - y0, x1 - x0), q = .42; c.strokeStyle = c.fillStyle = color; c.lineWidth = width;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - head * .7 * Math.cos(a), y1 - head * .7 * Math.sin(a)); c.stroke();
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - head * Math.cos(a - q), y1 - head * Math.sin(a - q)); c.lineTo(x1 - head * Math.cos(a + q), y1 - head * Math.sin(a + q)); c.fill();
  }

  /* small typesetter for canvas labels: letters italic, _ and ^ for sub- and superscripts, "quoted" words upright */
  function tex(c, s, x, y, { size = 15, color, align = 'left', halo = 3 } = {}) {
    const out = []; let w = 0, i = 0, up = false;
    const put = (ch, k, dy) => {
      const it = !up && /[a-zA-Zα-ωΓΔΦ]/.test(ch), f = ch === '′' ? `${size * k}px "Times New Roman", serif` : up ? `${size * k * .86}px Inter, sans-serif` : `${it ? 'italic ' : ''}${size * k}px ${it ? 'KaTeX_Math, ' : ''}KaTeX_Main, "Times New Roman", serif`;
      c.font = f; out.push([ch, f, w, dy * size]); w += c.measureText(ch).width + (/[=+−<>≤≥]/.test(ch) ? .2 * size : 0);
    };
    while (i < s.length) {
      const ch = s[i];
      if (ch === '"') { up = !up; i++; }
      else if (ch === '_' || ch === '^') { let g = s[i + 1], n = 2; if (g === '{') { const e = s.indexOf('}', i); g = s.slice(i + 2, e); n = e - i + 1; } [...g].forEach(q => put(q, .7, ch === '_' ? .2 : -.36)); i += n; }
      else { if (/[=+−<>≤≥]/.test(ch)) w += .2 * size; put(ch, 1, 0); i++; }
    }
    const x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x; c.textAlign = 'left'; c.textBaseline = 'middle';
    if (halo) { c.strokeStyle = tint(theme().plot, .85); c.lineWidth = halo * 2; out.forEach(o => { c.font = o[1]; c.strokeText(o[0], x0 + o[2], y + o[3]); }); }
    c.fillStyle = color || theme().text; out.forEach(o => { c.font = o[1]; c.fillText(o[0], x0 + o[2], y + o[3]); }); return w;
  }

  /* line chart with a crosshair that reads out every series */
  class Chart {
    constructor(cv, o = {}) {
      this.cv = cv; this.o = o; this.s = []; this.hx = null;
      const at = e => { this.hx = e.clientX - cv.getBoundingClientRect().left; this.draw(); };
      cv.addEventListener('pointermove', at); cv.addEventListener('pointerdown', at); cv.addEventListener('pointerleave', () => { this.hx = null; this.draw(); });
      paint(cv, () => this.draw());
    }
    set(s, o) { this.s = s; if (o) Object.assign(this.o, o); this.draw(); }
    draw() {
      const { c, w, h } = fit(this.cv), th = theme(), o = this.o; if (w < 60) return;
      c.fillStyle = th.plot; c.fillRect(0, 0, w, h);
      let [x0, x1] = o.x || [Infinity, -Infinity], [y0, y1] = o.y || [Infinity, -Infinity];
      this.s.forEach(s => { if (!o.x) { x0 = Math.min(x0, s.x[0]); x1 = Math.max(x1, s.x[s.x.length - 1]); } if (!o.y) for (const q of s.y) { if (q < y0) y0 = q; if (q > y1) y1 = q; } });
      if (!isFinite(y0)) { y0 = 0; y1 = 1; } if (!isFinite(x0)) { x0 = 0; x1 = 1; }
      if (!o.y) { if (o.zero) { y0 = Math.min(y0, 0); y1 = Math.max(y1, 0); } const p = (y1 - y0) * .08 || Math.max(Math.abs(y1) * .1, .5); y0 -= p; y1 += p; if (o.min && y1 - y0 < o.min) { const m = (y0 + y1) / 2; y0 = m - o.min / 2; y1 = m + o.min / 2; } }
      if (x1 - x0 < 1e-9) x1 = x0 + 1;
      c.font = '600 12px Inter, sans-serif'; const tw = c.measureText(o.title || '').width, lw = this.s.filter(s => s.name).reduce((a, s, i, q) => (q.length > 1 ? a + c.measureText(s.name).width + 34 : 0), 0), two = lw && tw + lw + 20 > w, legendY = two ? 30 : 13;
      const v = this.v = new View(w, h, x0, x1, y0, y1, { l: 44, r: 12, t: two ? 42 : 27, b: 32 }); axes(c, v, { xl: o.xl, nx: 6, ny: 4 });
      c.font = '600 12px Inter, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = th.text; c.fillText(o.title || '', 8, 13);
      const names = this.s.filter(s => s.name); c.font = '12px Inter, sans-serif';
      if (names.length > 1) { let x = w - 12; names.slice().reverse().forEach(s => { x -= c.measureText(s.name).width; c.fillStyle = th.muted; c.fillText(s.name, x, legendY); x -= 20; c.strokeStyle = th[s.color]; c.lineWidth = 2.5; if (s.dash) c.setLineDash([5, 3]); c.beginPath(); c.moveTo(x, legendY); c.lineTo(x + 15, legendY); c.stroke(); c.setLineDash([]); x -= 12; }); }
      v.clip(c, () => {
        if (o.under) o.under(c, v, th);
        (o.lines || []).forEach(q => { c.strokeStyle = th.muted; c.lineWidth = 1.5; c.setLineDash([6, 4]); c.beginPath(); if ('y' in q) { c.moveTo(v.l, v.Y(q.y)); c.lineTo(w - v.r, v.Y(q.y)); } else { c.moveTo(v.X(q.x), v.t); c.lineTo(v.X(q.x), h - v.b); } c.stroke(); c.setLineDash([]); });
        this.s.forEach(s => line(c, v, s.x, s.y, th[s.color], s.width || 2, s.dash));
      });
      (o.lines || []).forEach(q => { if (q.label) 'y' in q ? tex(c, q.label, w - v.r - 4, v.Y(q.y) + (q.below ? 10 : -10), { align: 'right', size: 13, color: th.muted }) : tex(c, q.label, v.X(q.x) + (q.left ? -6 : 6), v.t + 9, { align: q.left ? 'right' : 'left', size: 13, color: th.muted }); });
      (o.dots || []).forEach(d => { dot(c, v.X(d.x), v.Y(Math.max(Math.min(d.y, y1), y0)), th[d.color], d.r || 5); if (d.label) tex(c, d.label, v.X(d.x) + (d.dx || 9), v.Y(d.y) + (d.dy || -11), { size: 13, align: d.align }); });
      if (this.hx !== null && this.hx > v.l && this.hx < w - v.r && this.s.length) this.tip(c, v, th, w);
    }
    tip(c, v, th, w) {
      const x = v.inv(this.hx, 0)[0], o = this.o, rows = this.s.filter(s => s.name && x >= s.x[0] - 1e-9 && x <= s.x[s.x.length - 1] + 1e-9).map(s => [s, OC.interp(s.x, s.y, x)]).filter(q => isFinite(q[1])); if (!rows.length) return;
      c.strokeStyle = th.axis; c.lineWidth = 1; c.beginPath(); c.moveTo(this.hx, v.t); c.lineTo(this.hx, v.h - v.b); c.stroke();
      rows.forEach(([s, y]) => { if (y <= Math.max(v.y0, v.y1) && y >= Math.min(v.y0, v.y1)) dot(c, this.hx, v.Y(y), th[s.color], 4); });
      const f = o.fmt || (q => +q.toPrecision(3) + ''), g = o.fx || (q => (o.xn || 'x') + ' = ' + (+q.toPrecision(3))), txt = rows.map(([s, y]) => [th[s.color], f(y).replace('-', '−'), s.name]);
      c.font = '600 12px Inter, sans-serif'; const a = txt.map(t => c.measureText(t[1]).width); c.font = '12px Inter, sans-serif'; const W = 30 + Math.max(c.measureText(g(x)).width - 14, ...txt.map((t, i) => a[i] + 7 + c.measureText(t[2]).width)), H = 24 + 17 * txt.length;
      const X = this.hx + W + 14 > w ? this.hx - W - 10 : this.hx + 10, Y = v.t + 3; c.fillStyle = th.plot; c.strokeStyle = th.axis; c.beginPath(); c.roundRect(X, Y, W, H, 6); c.fill(); c.stroke();
      c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = th.muted; c.fillText(g(x).replace('-', '−'), X + 8, Y + 12);
      txt.forEach((t, i) => { const y = Y + 29 + 17 * i; c.strokeStyle = t[0]; c.lineWidth = 2.5; c.beginPath(); c.moveTo(X + 8, y); c.lineTo(X + 18, y); c.stroke(); c.fillStyle = th.text; c.font = '600 12px Inter, sans-serif'; c.fillText(t[1], X + 23, y); c.fillStyle = th.muted; c.font = '12px Inter, sans-serif'; c.fillText(t[2], X + 30 + a[i], y); });
    }
  }

  /* run step(dt) on every frame while el is on screen; reduced motion starts paused */
  function loop(el, step) {
    let seen = false, id = 0, last = 0;
    const api = { on: !still, set(v) { api.on = v; kick(); }, kick };
    function tick(t) { id = 0; if (!seen || !api.on) { last = 0; return; } const dt = last ? Math.min((t - last) / 1000, .05) : 1 / 60; last = t; step(dt); id = requestAnimationFrame(tick); }
    function kick() { if (!id && seen && api.on) id = requestAnimationFrame(tick); }
    const io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; kick(); }, { threshold: .02 }); io.observe(el); return api;
  }

  /* pointer handling on a canvas. get() lists the draggable points {x, y, id} in pixels; free catches drags elsewhere */
  function drag(cv, { get = () => [], move, start, end, tap, free, radius = 24 }) {
    const at = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const hit = p => { let k = null, d = radius; for (const h of get()) { const q = Math.hypot(h.x - p[0], h.y - p[1]); if (q < d) { d = q; k = h; } } return k; };
    let cur = null, from = null, far = false; const base = tap ? 'crosshair' : free ? 'grab' : '';
    cv.style.cursor = base;
    cv.addEventListener('pointerdown', e => { if (e.button) return; from = at(e); far = false; cur = hit(from); if (cur || free) { cv.setPointerCapture(e.pointerId); if (cur && start) start(cur, from); else if (!cur) free.start && free.start(from); } });
    cv.addEventListener('pointermove', e => { const p = at(e); if (from && Math.hypot(p[0] - from[0], p[1] - from[1]) > 5) far = true; if (cur) move(cur, p); else if (from && free) free.move(p); else cv.style.cursor = hit(p) ? 'grab' : base; });
    const up = e => { if (!from) return; const p = at(e); if (e.type === 'pointerup' && !cur && !far && tap) tap(p); if (cur && end) end(cur); if (!cur && free && free.end) free.end(); cur = from = null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('touchstart', e => { if (hit(at(e.touches[0])) || (free && free.block && free.block())) e.preventDefault(); }, { passive: false });
  }

  const $ = id => document.getElementById(id);
  /* slider with an <output> next to it */
  function range(id, show, on) {
    const el = $(id), out = el.parentElement.querySelector('output'), f = () => { out.textContent = show(+el.value).replace('-', '−'); };
    el.addEventListener('input', () => { f(); on && on(+el.value); }); f();
    return { el, get v() { return +el.value; }, set(v) { el.value = v; f(); } };
  }
  /* group of buttons of which one is pressed */
  function choice(root_, name, on) {
    const bs = [...root_.querySelectorAll(`button[data-${name}]`)], show = v => bs.forEach(b => { const k = b.dataset[name] === v; b.classList.toggle('on', k); b.setAttribute('aria-pressed', k); });
    bs.forEach(b => b.addEventListener('click', () => { show(b.dataset[name]); on(b.dataset[name]); })); const f = bs.find(b => b.classList.contains('on')); if (f) show(f.dataset[name]); return show;
  }
  const act = (root_, name, f) => { const b = root_.querySelector(`[data-act="${name}"]`); b.addEventListener('click', () => f(b)); return b; };
  /* named read-outs: <b data-r="name"> */
  function reader(root_) { const m = {}; root_.querySelectorAll('[data-r]').forEach(e => { m[e.dataset.r] = e; }); return (k, v) => { v = String(v).replace(/-(?=[\d.])/g, '−'); if (m[k].textContent !== v) m[k].textContent = v; }; }

  const press = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
  /* the pause button of a loop; the returned function starts or stops both */
  function player(root_, lp) {
    const b = root_.querySelector('[data-act="play"]'), show = () => { b.textContent = lp.on ? '❚❚ Pause' : '▶ Play'; };
    const go = v => { lp.set(v); show(); }; b.addEventListener('click', () => go(!lp.on)); show(); return go;
  }
  /* run one simulation; an error in it leaves the others working */
  const sim = (id, f) => { const el = $(id); if (el) try { f(el); } catch (e) { console.error(id, e); } };

  return { theme, paint, repaint, tint, mix, rgb, fit, View, axes, line, dot, handle, arrow, tex, Chart, loop, drag, range, choice, act, reader, press, player, sim, $, still };
})();
