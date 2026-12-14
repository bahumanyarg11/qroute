/* Q-Route case kit — shared building blocks for the five use-case labs. window.QK
   Everything drawn here comes from a real solver response: no numbers are made up in the browser. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const C = { classical: '#56615B', qiea: '#12804F', qieaL: '#2BB673', random: '#C9821A', bad: '#D9480F', or: '#E8641B', ink: '#111A15', mu: '#7D8882' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function svg(t, a = {}, p) { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function h(tag, a = {}, kids) {
    const e = document.createElement(tag);
    for (const k in a) { const v = a[k]; if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
    (Array.isArray(kids) ? kids : [kids]).forEach(k => { if (k == null || k === false) return; e.append(k instanceof Node ? k : document.createTextNode(String(k))); });
    return e;
  }
  async function api(path, body) {
    const r = await fetch(path, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!r.ok) throw new Error(`${r.status} on ${path}`); return r.json();
  }
  const META = { p: null, get() { return this.p || (this.p = api('/api/cases')); } };
  const SUMMARY = { p: null, get() { return this.p || (this.p = api('/api/cases/summary').catch(() => null)); } };
  function mix(a, b, t) { const p = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)); const x = p(a), y = p(b); t = Math.max(0, Math.min(1, t));
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
  function utilColor(u) { const st = [[0, '#C9D1CB'], [.45, '#2BB673'], [.75, '#E0A33A'], [.95, '#E8641B'], [1.05, '#D9480F']]; u = Math.max(0, Math.min(u, 1.05));
    for (let i = 1; i < st.length; i++) if (u <= st[i][0]) return mix(st[i - 1][1], st[i][1], (u - st[i - 1][0]) / (st[i][0] - st[i - 1][0])); return st[4][1]; }
  const nf = (x, d = 0) => (x == null || isNaN(x)) ? '—' : (+x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const sgn = (x, d = 0) => (x > 0 ? '+' : x < 0 ? '−' : '±') + nf(Math.abs(x), d);
  const ms = s => s < 0.01 ? (s * 1000).toFixed(2) + ' ms' : s < 1 ? (s * 1000).toFixed(0) + ' ms' : s.toFixed(2) + ' s';

  function download(name, text, mime = 'application/json') { const b = new Blob([text], { type: mime }), a = h('a', { href: URL.createObjectURL(b), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400); }
  function csv(rows) { return rows.map(r => r.map(v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n') + '\n'; }
  async function stream(node, text, delay = 12) { const id = node._sid = (node._sid || 0) + 1; node.textContent = ''; const tok = String(text || '').split(/(\s+)/);
    for (const w of tok) { if (!node.isConnected || node._sid !== id) return; if (/^\s+$/.test(w)) { node.append(w); continue; } node.append(h('span', { class: 'w', text: w })); await sleep(delay); } }
  function tip(html, e) { const t = $('#tip'); if (!t) return; if (!html) { t.style.opacity = 0; return; } t.innerHTML = html;
    const x = Math.min(e.clientX + 14, innerWidth - t.offsetWidth - 8), y = Math.min(e.clientY + 14, innerHeight - t.offsetHeight - 8); t.style.left = x + 'px'; t.style.top = y + 'px'; t.style.opacity = 1; }
  function toast(t, c) { const box = $('#toasts'); if (!box) return; const e = h('div', { class: 'toast' }, [h('i', { style: `background:${c || 'var(--ac)'}` }), t]); box.append(e);
    gsap.from(e, { y: -10, opacity: 0, duration: .35, ease: 'power3.out' }); gsap.to(e, { opacity: 0, y: -8, delay: 2.6, duration: .3, onComplete: () => e.remove() }); }

  /* ---------------------------------------------------------------- small controls */
  function seg(opts, value, onChange, cls = '') {
    const box = h('div', { class: 'seg ' + cls, role: 'radiogroup' });
    const set = v => { value = v; $$('button', box).forEach(b => { const on = b.dataset.v === String(v); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); };
    opts.forEach(([v, label, sub]) => box.append(h('button', { type: 'button', role: 'radio', 'data-v': v, html: esc(label) + (sub ? `<small>${esc(sub)}</small>` : ''), onclick: () => { if (String(v) !== String(value)) { set(v); onChange(v); } } })));
    set(value); box.set = set; return box;
  }
  function slider({ label, min, max, step = 1, value, fmt = v => v, onInput, onChange, hint }) {
    const id = 'r' + Math.random().toString(36).slice(2, 8), out = h('b', { text: fmt(value) });
    const inp = h('input', { type: 'range', id, min, max, step, value, 'aria-label': label });
    const paint = () => inp.style.setProperty('--p', ((inp.value - min) / (max - min) * 100) + '%'); paint();
    inp.addEventListener('input', () => { out.textContent = fmt(+inp.value); paint(); onInput && onInput(+inp.value); });
    inp.addEventListener('change', () => onChange && onChange(+inp.value));
    const box = h('div', { class: 'ctl' }, [h('label', { class: 'lab', for: id }, [h('span', { text: label }), out]), inp, hint ? h('div', { class: 'help', text: hint }) : null]);
    box.set = v => { inp.value = v; out.textContent = fmt(+v); paint(); }; box.input = inp; return box;
  }
  function toggle(label, checked, onChange) { const i = h('input', { type: 'checkbox' }); i.checked = !!checked; i.onchange = () => onChange(i.checked);
    const l = h('label', { class: 'switch' }, [i, h('i'), h('span', { text: label })]); l.input = i; return l; }
  function group(title, kids, open = true) { return h('div', { class: 'cgroup' + (open ? '' : ' closed') }, [h('button', { class: 'cg-h', type: 'button', onclick: e => e.currentTarget.parentElement.classList.toggle('closed'), html: `<span>${esc(title)}</span><svg class="i"><use href="#i-chev"/></svg>` }), h('div', { class: 'cg-b' }, kids)]); }

  /* ---------------------------------------------------------------- convergence chart: QIEA vs random control vs classical baseline */
  function convergence(box, S, opt = {}) {
    box.innerHTML = ''; const W = Math.max(300, box.clientWidth || 640), H = opt.height || (W < 520 ? 230 : 290), fmt = opt.fmt || (v => nf(v, Math.abs(v) < 20 ? 1 : 0));
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'conv', role: 'img', 'aria-label': 'Convergence of the cost over generations' }, box);
    const q = S.qiea, r = S.random, m = S.mean, x = S.x, base = S.baseline, gens = S.gens;
    const at = (arr, k) => arr ? arr[Math.min(arr.length - 1, Math.floor(arr.length * k))] : -Infinity;
    let lo = Math.min(...q, ...(r || []), base), hi = Math.max(base, at(q, .03), at(r, .03), q[q.length - 1]);
    if (!(hi - lo > 1e-9)) hi = lo + 1; const pad = (hi - lo) * .12, lo0 = lo; lo -= pad; hi += pad; if (lo0 >= 0 && lo < 0) lo = 0;
    const L = W < 520 ? 42 : 54, R = W - 12, T = 26, B = H - 30;
    const X = g => L + (R - L) * g / Math.max(1, gens - 1), Y = v => B - (B - T) * (Math.min(Math.max(v, lo), hi) - lo) / (hi - lo);
    const grid = svg('g', {}, s);
    for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4, y = Y(v); svg('line', { x1: L, x2: R, y1: y, y2: y, class: 'gl' }, grid); svg('text', { x: L - 8, y: y + 4, 'text-anchor': 'end', class: 'tk' }, grid).textContent = fmt(v); }
    [0, Math.round(gens / 2), gens].forEach((g, i) => svg('text', { x: X(Math.min(g, gens - 1)), y: H - 9, 'text-anchor': ['start', 'middle', 'end'][i], class: 'tk' }, grid).textContent = i === 2 ? `${g} generations` : g);
    svg('text', { x: 4, y: 12, class: 'tk' }, grid).textContent = opt.ylabel || 'cost J (lower is better)';
    (S.tunnels || []).forEach(g => svg('line', { x1: X(g), x2: X(g), y1: B, y2: B + 5, class: 'tun' }, grid));
    const step = (arr) => arr.map((v, i) => `${i ? 'H' + X(x[i]).toFixed(1) + 'V' : 'M' + X(x[i]).toFixed(1) + ','}${Y(v).toFixed(1)}`).join('');
    svg('line', { x1: L, x2: R, y1: Y(base), y2: Y(base), class: 'base' }, s);
    svg('text', { x: R - 4, y: Y(base) - 6, 'text-anchor': 'end', class: 'lb', fill: '#9AA59F' }, s).textContent = `${opt.baseName || 'classical'} ${fmt(base)}`;
    if (m) svg('path', { d: m.map((v, i) => `${i ? 'L' : 'M'}${X(x[i]).toFixed(1)},${Y(v).toFixed(1)}`).join(''), class: 'mean' }, s);
    let rp = null; if (r) rp = svg('path', { d: step(r), class: 'rnd' }, s);
    const area = svg('path', { d: step(q) + `V${B}H${X(x[0])}Z`, class: 'qa' }, s);
    const qp = svg('path', { d: step(q), class: 'ql' }, s);
    svg('text', { x: R - 4, y: Math.min(B - 4, Y(q[q.length - 1]) + 16), 'text-anchor': 'end', class: 'lb', fill: C.qieaL, 'font-weight': 700 }, s).textContent = `Q-Route ${fmt(q[q.length - 1])}`;
    if (r) { const by = Y(base) - 6; let ry = Math.max(T + 10, Y(r[r.length - 1]) - 8);
      if (Math.abs(ry - by) < 14) ry = Math.min(ry, by) - 14 >= T + 10 ? Math.min(ry, by) - 14 : Math.max(ry, by) + 14;
      svg('text', { x: R - 4, y: ry, 'text-anchor': 'end', class: 'lb', fill: '#E3A447' }, s).textContent = `random search ${fmt(r[r.length - 1])}`; }
    [qp, rp].forEach(p => { if (!p) return; const len = p.getTotalLength(); p.style.strokeDasharray = `${len} ${len}`; gsap.fromTo(p, { strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.out' }); });
    gsap.from(area, { opacity: 0, duration: 1, delay: .4 });
    const cur = svg('g', { class: 'cur', opacity: 0 }, s), cl = svg('line', { y1: T, y2: B }, cur), cq = svg('circle', { r: 4.5, fill: C.qieaL }, cur), cr = svg('circle', { r: 4, fill: '#E3A447' }, cur);
    const lab = svg('g', {}, cur), lr = svg('rect', { rx: 6, height: r ? 40 : 24, width: 150, fill: '#0B110E', stroke: '#2A3631' }, lab), lt = svg('text', { class: 'tk', fill: '#E7ECE9' }, lab), lt2 = svg('text', { class: 'tk', fill: '#E3A447' }, lab);
    const idxAt = g => { let i = 0; while (i < x.length - 1 && x[i + 1] <= g) i++; return i; };
    function setCursor(g) { if (g == null) { cur.setAttribute('opacity', 0); return; } const i = idxAt(g), px = X(Math.min(g, gens - 1)); cur.setAttribute('opacity', 1);
      cl.setAttribute('x1', px); cl.setAttribute('x2', px); cq.setAttribute('cx', px); cq.setAttribute('cy', Y(q[i]));
      if (r) { cr.setAttribute('cx', px); cr.setAttribute('cy', Y(r[i])); } else cr.setAttribute('opacity', 0);
      lt.textContent = `gen ${g} · Q-Route ${fmt(q[i])}`; lt2.textContent = r ? `random ${fmt(r[i])}` : '';
      const lw = Math.max(lt.getComputedTextLength(), r ? lt2.getComputedTextLength() : 0) + 18, lx = px + lw + 10 > R ? px - lw - 8 : px + 8;
      lr.setAttribute('width', lw); lr.setAttribute('x', lx); lr.setAttribute('y', T + 2); lt.setAttribute('x', lx + 9); lt.setAttribute('y', T + 18); lt2.setAttribute('x', lx + 9); lt2.setAttribute('y', T + 33); }
    const hit = svg('rect', { x: L, y: T, width: R - L, height: B - T, fill: 'transparent', style: 'cursor:crosshair' }, s);
    const gAt = e => { const b = s.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * W; return Math.round(Math.max(0, Math.min(gens, (px - L) / (R - L) * (gens - 1)))); };
    hit.addEventListener('pointermove', e => { const g = gAt(e); setCursor(g); opt.onHover && opt.onHover(g); });
    hit.addEventListener('pointerleave', () => { opt.onLeave && opt.onLeave(); });
    hit.addEventListener('click', e => opt.onPick && opt.onPick(gAt(e)));
    return { setCursor, el: s };
  }

  /* ---------------------------------------------------------------- Q-bit register heatmap (P(1) per item × Q-bit) */
  const HEAT = { zero: '#E8641B', mid: '#4E5B58', one: '#2BB673' };
  const pColor = p => p < .5 ? mix(HEAT.mid, HEAT.zero, (0.5 - p) * 2) : mix(HEAT.mid, HEAT.one, (p - 0.5) * 2);
  const certainty = snap => { let s = 0, n = 0; snap.forEach(it => it.forEach(p => { const q = Math.min(Math.max(p, 1e-6), 1 - 1e-6); s += -(q * Math.log2(q) + (1 - q) * Math.log2(1 - q)); n++; })); return 1 - s / n; };
  function heatmap(box, snaps, opt = {}) {
    box.innerHTML = ''; const nI = snaps[0].length, nB = snaps[0][0].length;
    const W = Math.max(260, box.clientWidth || 400), padL = 30, minCw = W < 500 ? 9 : 11;
    const per = Math.min(nI, Math.max(1, Math.floor((W - padL) / minCw))), cw = Math.min(46, (W - padL) / per), ch = Math.max(9, Math.min(24, cw * (nB > 3 ? .7 : .95)));
    const bands = Math.ceil(nI / per), bandH = nB * ch + 16, H = bands * bandH + 4;
    const cv = h('canvas', { class: 'heat', role: 'img', 'aria-label': 'Q-bit probabilities' }); box.append(cv);
    const dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const g = cv.getContext('2d'); g.scale(dpr, dpr); let cur = 0;
    function draw(k) { cur = k; const snap = snaps[k]; g.clearRect(0, 0, W, H); g.font = '10px MonoV, monospace'; g.textBaseline = 'middle';
      for (let b = 0; b < bands; b++) { const y0 = b * bandH + 2;
        for (let j = 0; j < nB; j++) { g.fillStyle = '#7F8C86'; g.textAlign = 'right'; g.fillText((opt.bitLabels || [])[j] || 'q' + j, padL - 6, y0 + j * ch + ch / 2); }
        for (let i = b * per; i < Math.min(nI, (b + 1) * per); i++) { const x = padL + (i - b * per) * cw;
          for (let j = 0; j < nB; j++) { g.fillStyle = pColor(snap[i][j]); g.fillRect(x + .5, y0 + j * ch + .5, Math.max(1, cw - 1.5), ch - 1.5); } } } }
    cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width, py = (e.clientY - r.top) * H / r.height;
      const b = Math.floor((py - 2) / bandH), j = Math.floor((py - 2 - b * bandH) / ch), i = b * per + Math.floor((px - padL) / cw);
      if (px < padL || i < 0 || i >= nI || j < 0 || j >= nB || b >= bands) return tip(null); const p = snaps[cur][i][j];
      tip(`<b>${esc(opt.itemLabel ? opt.itemLabel(i) : 'item ' + (i + 1))}</b> · ${esc((opt.bitLabels || [])[j] || 'Q-bit ' + j)}<br>P(1) = ${p.toFixed(3)} · ${p > .85 ? 'collapsed to 1' : p < .15 ? 'collapsed to 0' : 'still superposed'}`, e); });
    cv.addEventListener('pointerleave', () => tip(null));
    draw(0); return { set: draw, cert: k => certainty(snaps[k]) };
  }

  /* ---------------------------------------------------------------- replay controller (scrub generations) */
  function replay(box, S, { onFrame, onEnd }) {
    box.innerHTML = ''; const n = S.snaps.length; let i = n - 1, timer = null;
    const btn = h('button', { class: 'ib play', type: 'button', 'aria-label': 'Play the search', html: '<svg class="i"><use href="#i-play"/></svg>' });
    const rng = h('input', { type: 'range', min: 0, max: n - 1, step: 1, value: n - 1, 'aria-label': 'Generation' });
    const gl = h('span', { class: 'mono rgen' }), ce = h('span', { class: 'mono rcert' });
    box.append(btn, h('div', { class: 'rtrack' }, [rng]), gl, ce);
    const paint = () => rng.style.setProperty('--p', (i / Math.max(1, n - 1) * 100) + '%');
    function set(k, silent) { i = Math.max(0, Math.min(n - 1, k)); rng.value = i; paint(); const g = S.snap_gens[i];
      gl.textContent = `gen ${g} / ${S.gens}`; ce.textContent = `register certainty ${Math.round(certainty(S.snaps[i]) * 100)}%`; if (!silent) onFrame(i, g); }
    function stop() { clearInterval(timer); timer = null; btn.innerHTML = '<svg class="i"><use href="#i-play"/></svg>'; btn.classList.remove('on'); }
    function play() { if (timer) { stop(); return; } if (i >= n - 1) set(0); btn.innerHTML = '<svg class="i" style="fill:currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>'; btn.classList.add('on');
      timer = setInterval(() => { if (!box.isConnected) return stop(); if (i >= n - 1) { stop(); onEnd && onEnd(); return; } set(i + 1); }, 170); }
    btn.onclick = play; rng.oninput = () => { stop(); set(+rng.value); };
    set(n - 1, true); return { set, play, stop, playing: () => !!timer, gen: () => S.snap_gens[i], idx: () => i, n };
  }
  /* best improvement found by generation g */
  const frameAt = (imps, g) => { let f = null; for (const x of imps || []) { if (x.gen <= g) f = x; else break; } return f || (imps || [])[0]; };

  /* ---------------------------------------------------------------- metrics panel */
  function metrics(box, rows, foot) {
    box.innerHTML = '';
    rows.forEach(rw => { const f = rw.fmt || (v => nf(v, rw.d || 0)), d = rw.q - rw.c, better = rw.better === 'high' ? d > 1e-9 : d < -1e-9, same = Math.abs(d) <= 1e-9;
      const card = h('div', { class: 'met' + (same ? '' : better ? ' win' : ' lose') }, [
        h('div', { class: 'mk', text: rw.label }),
        h('div', { class: 'mv' }, [h('b', { text: f(rw.q) + (rw.unit || '') }), h('span', { class: 'md', text: same ? 'same as classical' : `${sgn(d, rw.d || 0)}${rw.dunit != null ? rw.dunit : (rw.unit || '')} vs classical` })]),
        h('div', { class: 'mc' }, [h('span', { html: `<i style="background:${C.classical}"></i>classical <b>${esc(f(rw.c) + (rw.unit || ''))}</b>` }),
          rw.r != null ? h('span', { html: `<i style="background:${C.random}"></i>random <b>${esc(f(rw.r) + (rw.unit || ''))}</b>${rw.rnote ? ` <em>${esc(rw.rnote)}</em>` : ''}` }) : null])]);
      box.append(card); });
    if (foot) box.append(h('div', { class: 'met foot' }, foot.map(([k, v]) => h('div', { class: 'mf', html: `<span>${esc(k)}</span><b>${esc(v)}</b>` }))));
    gsap.from($$('.met', box), { y: 12, opacity: 0, duration: .5, stagger: .05, ease: 'power3.out' });
  }

  /* ---------------------------------------------------------------- cost breakdown: each term of J, per solution */
  function costBars(box, sols, defs) {
    box.innerHTML = ''; const sum = (t, neg) => defs.reduce((a, d) => { const v = +t[d.key] || 0; return a + (neg ? Math.min(0, v) : Math.max(0, v)); }, 0);
    const pos = Math.max(1e-9, ...sols.map(s => sum(s.terms))), neg = Math.max(0, ...sols.map(s => -sum(s.terms, true))), span = pos + neg, z = neg / span * 100;
    sols.forEach(sol => { const tr = h('div', { class: 'cb-tr' }); if (neg) tr.append(h('i', { class: 'cb-z', style: `left:${z}%` }));
      let lp = z, ln = z;
      defs.forEach(d => { const v = +sol.terms[d.key] || 0; if (Math.abs(v) < 1e-9) return; const w = Math.abs(v) / span * 100, left = v > 0 ? lp : ln - w;
        if (v > 0) lp += w; else ln -= w;
        const seg = h('span', { class: 'cb-s', style: `left:${left}%;width:0;background:${d.color}` }); seg.dataset.w = w;
        seg.addEventListener('pointermove', e => tip(`<b>${esc(d.label)}</b> · ${esc(sol.name)}<br>${v > 0 ? 'adds' : 'subtracts'} ${nf(Math.abs(v), 2)} ${v > 0 ? 'to' : 'from'} J`, e)); seg.addEventListener('pointerleave', () => tip(null));
        tr.append(seg); });
      box.append(h('div', { class: 'cb-row' }, [h('span', { class: 'cb-n', html: `<i style="background:${sol.color}"></i>${esc(sol.name)}` }), tr, h('b', { class: 'cb-v mono', text: 'J ' + nf(sol.total, Math.abs(sol.total) < 100 ? 2 : 1) })])); });
    box.append(h('div', { class: 'cb-leg' }, defs.map(d => h('span', { html: `<i style="background:${d.color}"></i>${esc(d.label)}` }))));
    $$('.cb-s', box).forEach((s, k) => gsap.to(s, { width: s.dataset.w + '%', duration: .9, delay: k * .03, ease: 'expo.out' }));
  }

  /* ---------------------------------------------------------------- encoding animation: superpose → measure → decode → rotate */
  function encoding(box, spec) {
    box.innerHTML = ''; const W = Math.max(300, box.clientWidth || 640), rows = spec.rows.length, nb = spec.bits, narrow = W < 560;
    // wide: label | Q-bits | measured | meaning on one line. narrow: label on its own line, the rest below it.
    const labW = narrow ? 0 : 150, bw = narrow ? 18 : 20, gap = narrow ? 6 : 8, regX = narrow ? 8 : labW + 10, regW = nb * (bw + gap), boxX = regX + regW + (narrow ? 20 : 46);
    const below = narrow && W - (boxX + regW + 14) < 160, outX = below ? regX : boxX + regW + (narrow ? 14 : 40);   // no room on the right: meaning goes under the bits
    const rh = narrow ? (below ? 130 : 90) : 64, top = narrow ? 30 : 46, H = rows * rh + top, s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'enc', role: 'img', 'aria-label': 'How one item is encoded in Q-bits' }, box);
    const phases = narrow ? ['superpose', 'measure', 'decode', 'rotate'] : ['1 · superpose', '2 · measure', '3 · decode', '4 · rotate toward the best'];
    const ph = phases.map((t, i) => { const e = svg('text', { x: 8 + i * (narrow ? (W - 16) / 4 : 170), y: 16, class: narrow ? 'ph n' : 'ph' }, s); e.textContent = t; return e; });
    if (!narrow) { svg('text', { x: regX, y: 38, class: 'cap' }, s).textContent = 'P(1) = sin²θ'; svg('text', { x: boxX, y: 38, class: 'cap' }, s).textContent = 'measured'; svg('text', { x: outX, y: 38, class: 'cap' }, s).textContent = 'meaning'; }
    const R = spec.rows.map((row, k) => { const y0 = top + k * rh, y = narrow ? y0 + 24 : y0 + 8;
      if (narrow) { const t = svg('text', { x: 8, y: y0 + 14, class: 'il' }, s); t.textContent = row.label; if (row.sub) { const u = svg('tspan', { class: 'cap', dx: 8 }, t); u.textContent = row.sub; } }
      else { svg('text', { x: 8, y: y + 18, class: 'il' }, s).textContent = row.label; if (row.sub) svg('text', { x: 8, y: y + 33, class: 'cap' }, s).textContent = row.sub; }
      const bars = [], bits = [];
      for (let j = 0; j < nb; j++) { const x = regX + j * (bw + gap);
        svg('rect', { x, y, width: bw, height: 36, rx: 4, class: 'qb0' }, s); const f = svg('rect', { x, y: y + 18, width: bw, height: 18, rx: 4, class: 'qb1' }, s); bars.push({ f, y, p: .5 });
        svg('text', { x: x + bw / 2, y: y + 49, 'text-anchor': 'middle', class: 'cap' }, s).textContent = (spec.bitLabels || [])[j] || 'q' + j;
        const bx = boxX + j * (bw + gap), b = svg('rect', { x: bx, y: y + 6, width: bw, height: 24, rx: 5, class: 'mb' }, s), t = svg('text', { x: bx + bw / 2, y: y + 22.5, 'text-anchor': 'middle', class: 'mt' }, s); t.textContent = '?'; bits.push({ b, t }); }
      svg('path', { d: `M${regX + regW + 4} ${y + 18}h${boxX - regX - regW - 12}`, class: 'arr' }, s); if (!below) svg('path', { d: `M${boxX + nb * (bw + gap) + 2} ${y + 18}h${outX - boxX - nb * (bw + gap) - 10}`, class: 'arr' }, s);
      const oy = below ? y + 74 : y + 16, out = svg('text', { x: outX, y: oy, class: 'out' }, s), out2 = svg('text', { x: outX, y: oy + 16, class: 'cap' }, s);
      return { bars, bits, out, out2, best: Array.from({ length: nb }, () => Math.random() < .5 ? 1 : 0) }; });
    const setBar = (b, p) => { b.p = p; const hh = 36 * p; b.f.setAttribute('y', b.y + 36 - hh); b.f.setAttribute('height', Math.max(1, hh)); };
    const hi = i => ph.forEach((p, k) => p.classList.toggle('on', k === i));
    const tl = gsap.timeline({ repeat: -1, repeatDelay: .4 });
    tl.add(() => { hi(0); R.forEach(r => { r.bits.forEach(({ b, t }) => { t.textContent = '?'; b.classList.remove('one'); }); r.out.textContent = '…'; r.out2.textContent = ''; }); })
      .to({}, { duration: 1.5, onUpdate() { const tt = this.progress() * Math.PI * 3; R.forEach((r, k) => r.bars.forEach((b, j) => setBar(b, Math.min(.97, Math.max(.03, b.base == null ? .5 + .38 * Math.sin(tt + j * 1.3 + k) : b.base + .12 * Math.sin(tt + j + k)))))); } })
      .add(() => { hi(1); R.forEach(r => { r.val = r.bars.map(b => Math.random() < b.p ? 1 : 0);
        r.bits.forEach(({ b, t }, j) => { t.textContent = r.val[j]; b.classList.toggle('one', !!r.val[j]); gsap.from(b, { scale: .6, transformOrigin: 'center', svgOrigin: `${+b.getAttribute('x') + bw / 2} ${+b.getAttribute('y') + 12}`, duration: .35, ease: 'back.out(3)', delay: j * .06 }); }); }); })
      .to({}, { duration: .9 })
      .add(() => { hi(2); R.forEach((r, k) => { const d = spec.decode(r.val, k); r.out.textContent = d.text; r.out2.textContent = d.sub || ''; gsap.from([r.out, r.out2], { opacity: 0, x: -6, duration: .35 }); }); })
      .to({}, { duration: 1.4 })
      .add(() => { hi(3); R.forEach(r => r.bars.forEach((b, j) => { const tgt = r.best[j] ? Math.min(.95, b.p + .25) : Math.max(.05, b.p - .25); b.base = tgt; gsap.to(b, { p: tgt, duration: .8, ease: 'power2.inOut', onUpdate: () => setBar(b, b.p) }); })); })
      .to({}, { duration: 1.1 });
    return { kill: () => tl.kill() };
  }

  /* ---------------------------------------------------------------- natural-language box (routed through the guarded parsers) */
  function nlBox({ placeholder, examples = [], onParse, note }) {
    const ta = h('textarea', { placeholder, rows: 2, 'aria-label': 'Describe a change in plain English' });
    const out = h('div', { class: 'nlout' });
    const go = async () => { const t = ta.value.trim() || placeholder; ta.value = t; out.innerHTML = '<div class="help">Parsing…</div>';
      try { const r = await onParse(t); const lines = (r.rules && r.rules.length ? r.rules.join('\n') : r.raw || JSON.stringify(r.constraints || r.changes || {}, null, 1));
        const ok = !(r.errors || []).length, has = Object.keys(r.changes || r.constraints || {}).length;
        out.innerHTML = `<pre class="codeo">${esc(lines || '(no rules)')}</pre>` + (ok ? `<div class="vd ok">✓ Validated by the guard</div>` : `<div class="vd ${has ? 'wa' : 'no'}">${has ? '⚠' : '✕'} ${esc(r.errors.join('; '))}</div>`)
          + `<div class="help">Parsed by ${esc(r.source === 'offline' ? 'the offline rule parser' : r.source)}${note ? ' · ' + esc(note) : ''}</div>`;
        gsap.from(out.children, { opacity: 0, y: 5, stagger: .05, duration: .3 }); } catch (e) { out.innerHTML = `<div class="vd no">✕ ${esc(e.message)}</div>`; } };
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } });
    const ex = h('div', { class: 'ex' });
    const setExamples = (list, ph) => { ex.innerHTML = ''; list.forEach(t => ex.append(h('button', { type: 'button', text: t, onclick: () => { ta.value = t; go(); } }))); if (ph) { placeholder = ph; ta.placeholder = ph; } out.innerHTML = ''; };
    setExamples(examples);
    const el = h('div', { class: 'nl' }, [ta, h('div', { class: 'nlrow' }, [h('button', { class: 'btn ac sm', type: 'button', onclick: go, html: '<svg class="i" style="width:15px;height:15px"><use href="#i-enter"/></svg>Apply with the guard' }),
      h('span', { class: 'help', style: 'margin:0', text: 'LLM → typed rules → guard → optimizer' })]), ex, out]);
    el.setExamples = setExamples; return el;
  }

  window.QK = { $, $$, css, sleep, svg, h, api, esc, mix, utilColor, nf, sgn, ms, C, META, SUMMARY, download, csv, stream, tip, toast, seg, slider, toggle, group,
    convergence, heatmap, replay, frameAt, metrics, costBars, encoding, nlBox, certainty, pColor, cases: {} };
})();
