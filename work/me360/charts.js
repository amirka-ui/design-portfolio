// Reaction-force charts drawn from the exported CSV data (see reactions.js).
(function () {
  const D = window.ME360_REACTIONS;
  if (!D) return;
  const NS = 'http://www.w3.org/2000/svg';
  const css = getComputedStyle(document.documentElement);
  const C = { front: css.getPropertyValue('--front').trim(), rear: css.getPropertyValue('--rear').trim() };
  const tip = document.getElementById('tip');
  const t = D.t;

  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  const fmt = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(4) + ' lbf';

  // series: [{ name, color, values }]
  function chart(host, { title, series, yMin, yMax, yTicks, W, H, tension }) {
    const m = { l: 46, r: 8, t: title ? 26 : 10, b: 26 };
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', tabindex: 0 }, host);
    svg.setAttribute('aria-label', (title ? title + ': ' : '') + series.map((s) => s.name).join(' and ') + ' reaction force versus time');
    const x = (v) => m.l + (v / 8) * (W - m.l - m.r);
    const y = (v) => m.t + ((yMax - v) / (yMax - yMin)) * (H - m.t - m.b);

    if (title) { const tt = el('text', { x: 0, y: 14, class: 'ttl' }, svg); tt.textContent = title; }
    if (tension) {
      el('rect', { x: m.l, y: y(0), width: W - m.l - m.r, height: y(yMin) - y(0), class: 'ten' }, svg);
      const l = el('text', { x: W - m.r - 4, y: y(yMin) - 6, 'text-anchor': 'end', class: 'ten-l' }, svg);
      l.textContent = 'tension: bar lifts';
    }
    const g = el('g', { class: 'grid' }, svg);
    yTicks.forEach((v) => {
      if (v !== 0) el('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }, g);
      const lab = el('text', { x: m.l - 6, y: y(v) + 3, 'text-anchor': 'end' }, svg);
      lab.textContent = v === 0 ? '0' : v.toFixed(Math.abs(v) < 0.01 ? 3 : 1);
    });
    for (let s = 0; s <= 8; s += 2) {
      const lab = el('text', { x: x(s), y: H - 8, 'text-anchor': 'middle' }, svg);
      lab.textContent = s + (s === 8 ? ' s' : '');
    }
    el('line', { x1: m.l, x2: W - m.r, y1: y(0), y2: y(0), class: 'zero' }, svg);

    const clip = 'c' + Math.random().toString(36).slice(2, 8);
    el('rect', { x: m.l, y: m.t - 2, width: W - m.l - m.r, height: H - m.t - m.b + 4 }, el('clipPath', { id: clip }, el('defs', {}, svg)));
    series.forEach((s) => {
      const d = s.values.map((v, i) => (i ? 'L' : 'M') + x(t[i]).toFixed(1) + ' ' + y(Math.max(yMin, Math.min(yMax, v))).toFixed(1)).join('');
      el('path', { d, class: 'ln', stroke: s.color, 'clip-path': `url(#${clip})` }, svg);
    });

    // crosshair + tooltip, snapping to the nearest sample
    const hair = el('line', { y1: m.t, y2: H - m.b, class: 'hair', visibility: 'hidden' }, svg);
    const dots = series.map((s) => el('circle', { r: 4, fill: s.color, class: 'dot', visibility: 'hidden' }, svg));
    let idx = -1;
    function show(i, cx, cy) {
      idx = Math.max(0, Math.min(t.length - 1, i));
      const X = x(t[idx]);
      hair.setAttribute('x1', X); hair.setAttribute('x2', X); hair.setAttribute('visibility', 'visible');
      series.forEach((s, k) => {
        const v = Math.max(yMin, Math.min(yMax, s.values[idx]));
        dots[k].setAttribute('cx', X); dots[k].setAttribute('cy', y(v)); dots[k].setAttribute('visibility', 'visible');
      });
      tip.replaceChildren();
      const head = document.createElement('div'); head.className = 't'; head.textContent = 't = ' + t[idx].toFixed(2) + ' s'; tip.appendChild(head);
      series.forEach((s) => {
        const r = document.createElement('div'); r.className = 'r';
        const i = document.createElement('i'); i.style.background = s.color;
        const b = document.createElement('b'); b.textContent = fmt(s.values[idx]);
        const n = document.createElement('span'); n.textContent = s.name;
        r.append(i, b, n); tip.appendChild(r);
      });
      tip.hidden = false;
      if (cx === undefined) {
        const box = svg.getBoundingClientRect();
        cx = box.left + (X / W) * box.width; cy = box.top + box.height / 2;
      }
      const w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = Math.min(innerWidth - w - 8, Math.max(8, cx + 14)) + 'px';
      tip.style.top = Math.min(innerHeight - h - 8, Math.max(8, cy - h - 12)) + 'px';
    }
    function hide() {
      hair.setAttribute('visibility', 'hidden');
      dots.forEach((d) => d.setAttribute('visibility', 'hidden'));
      tip.hidden = true;
    }
    svg.addEventListener('pointermove', (e) => {
      const box = svg.getBoundingClientRect();
      const sx = ((e.clientX - box.left) / box.width) * W;
      const sec = ((sx - m.l) / (W - m.l - m.r)) * 8;
      show(Math.round(sec / 0.04), e.clientX, e.clientY);
    });
    svg.addEventListener('pointerleave', hide);
    svg.addEventListener('blur', hide);
    svg.addEventListener('focus', () => show(idx < 0 ? 0 : idx));
    svg.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 10 : 1;
      if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + step); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx - step); }
      if (e.key === 'Escape') hide();
    });
  }

  document.querySelectorAll('#chartFull .cw').forEach((host) => {
    const run = D[host.dataset.run];
    chart(host, {
      title: host.dataset.title, W: 640, H: 210, yMin: -0.05, yMax: 0.5, yTicks: [0, 0.2, 0.4],
      series: [{ name: 'Front edge', color: C.front, values: run.front }, { name: 'Rear edge', color: C.rear, values: run.rear }],
    });
  });

  const lighter = (run) => run.front.map((f, i) => Math.min(f, run.rear[i]));
  chart(document.querySelector('#chartZoom [data-zoom]'), {
    W: 640, H: 250, yMin: -0.003, yMax: 0.005, yTicks: [-0.002, 0, 0.002, 0.004], tension: true,
    series: [{ name: 'Original', color: C.rear, values: lighter(D.original) }, { name: 'Revised', color: C.front, values: lighter(D.revised) }],
  });
})();
