/* Use case 04 — drug fragment design: one group per site on a benzene core. */
(function () {
  const { h, $, $$, svg, esc, nf, ms, C } = QK;
  const W0 = { potency: 1, toxicity: 1, druglike: 1, solubility: 0 };
  const S = { w: { ...W0 }, fixed: {}, mine: null, sc: {}, deb: null, sliders: {} };
  const q3d = () => new Promise(r => window.Q3D ? r() : addEventListener('q3d-ready', r, { once: true }));
  const scene = (key, box) => { if (S.sc[key] && S.sc[key].canvas.isConnected) return S.sc[key]; const c = h('canvas'); box.append(c, h('div', { class: 'hint', text: 'drag to rotate' })); return (S.sc[key] = new Q3D.MoleculeScene(c)); };
  const f2 = v => (+v).toFixed(2);

  /* 2D ring with substituents (frame view + bench) */
  function ring(box, frags, o = {}) { box.innerHTML = ''; const W = o.w || 240, H = o.h || 200, s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ring' }, box), cx = W / 2, cy = H / 2, R = Math.min(W, H) * .2, R2 = Math.min(W, H) * .4;
    const pt = (k, r) => [cx + Math.cos(Math.PI / 3 * k - Math.PI / 2) * r, cy + Math.sin(Math.PI / 3 * k - Math.PI / 2) * r];
    svg('polygon', { points: [0, 1, 2, 3, 4, 5].map(k => pt(k, R).join(',')).join(' '), fill: 'none', stroke: '#26302B', 'stroke-width': 2 }, s);
    svg('circle', { cx, cy, r: R * .55, fill: 'none', stroke: '#9AA59F', 'stroke-width': 1.4 }, s);
    frags.forEach((f, k) => { const [x1, y1] = pt(k, R), [x2, y2] = pt(k, R2 * .78), [tx, ty] = pt(k, R2); const hl = o.diff && o.diff[k];
      svg('line', { x1, y1, x2, y2, stroke: '#26302B', 'stroke-width': 1.6 }, s);
      svg('rect', { x: tx - 23, y: ty - 11, width: 46, height: 22, rx: 6, fill: hl ? '#E7F4EC' : '#fff', stroke: hl ? C.qiea : '#CCD3CD' }, s);
      svg('text', { x: tx, y: ty + 4.5, 'text-anchor': 'middle', class: 'rf' }, s).textContent = f.replace('–', '');
      svg('text', { x: x2 + (x2 - cx) * .05, y: y2 + (y2 - cy) * .05 - 2, 'text-anchor': 'middle', class: 'tk2' }, s).textContent = ''; });
    return s; }

  function radar(box, r) { box.innerHTML = ''; const W = Math.min(box.clientWidth || 300, 330), H = 250, s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'radar' }, box), cx = W / 2, cy = H / 2 + 4, R = Math.min(H / 2 - 42, (W / 2 - 80) / 0.95);
    const ax = [['MW', 'MW', 500], ['logP', 'logP', 5], ['HBD', 'H-donors', 5], ['HBA', 'H-acceptors', 10], ['tPSA', 'tPSA', 140], ['tox', 'tox alert', 2]];
    const pt = (k, v) => [cx + Math.cos(Math.PI * 2 * k / ax.length - Math.PI / 2) * R * v, cy + Math.sin(Math.PI * 2 * k / ax.length - Math.PI / 2) * R * v];
    [.25, .5, .75, 1].forEach(t => svg('polygon', { points: ax.map((_, k) => pt(k, t).join(',')).join(' '), fill: 'none', stroke: t === 1 ? '#D9480F' : '#E4E7E1', 'stroke-dasharray': t === 1 ? '4 3' : '' }, s));
    ax.forEach(([, lab, lim], k) => { const [x, y] = pt(k, 1.1), side = x > cx + 5 ? 'start' : x < cx - 5 ? 'end' : 'middle'; svg('line', { x1: cx, y1: cy, x2: pt(k, 1)[0], y2: pt(k, 1)[1], stroke: '#E4E7E1' }, s);
      svg('text', { x, y: y + (side === 'middle' ? (y < cy ? -2 : 10) : 4), 'text-anchor': side, class: 'tk2' }, s).textContent = `${lab} ≤${lim}`; });
    [[r.classical, C.classical], [r.qiea, C.qieaL]].forEach(([sol, c], j) => { const P = ax.map(([k, , lim], i) => pt(i, Math.min(1.25, Math.max(0, sol[k]) / lim)).join(','));
      const p = svg('polygon', { points: P.join(' '), fill: c, 'fill-opacity': .14, stroke: c, 'stroke-width': 2.2 }, s); gsap.from(p, { scale: 0, svgOrigin: `${cx} ${cy}`, duration: .8, delay: j * .12, ease: 'expo.out' }); });
    box.append(h('div', { class: 'help', html: `Each axis is scaled to its drug-likeness limit (dashed red = Lipinski / safety limit). <b style="color:${C.classical}">Classical</b> vs <b style="color:${C.qiea}">Q-Route</b>.` })); }

  function fitMap(box, r, m) { box.innerHTML = ''; const W = Math.max(300, Math.min(box.clientWidth || 420, 460)), cw = (W - 44) / 8, ch = 24, H = 6 * ch + 34, s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fitm' }, box);
    const lo = Math.min(...m.fit.flat()); m.frags.forEach((f, j) => svg('text', { x: 44 + j * cw + cw / 2, y: 12, 'text-anchor': 'middle', class: 'tk2' }, s).textContent = f.replace('–', ''));
    m.fit.forEach((row, i) => { svg('text', { x: 34, y: 22 + i * ch + ch / 2 + 4, 'text-anchor': 'end', class: 'tk2' }, s).textContent = m.sites[i];
      row.forEach((v, j) => { const x = 44 + j * cw, y = 20 + i * ch, rc = svg('rect', { x: x + 1, y: y + 1, width: cw - 2, height: ch - 2, rx: 4, fill: QK.mix('#F3F5F1', '#12804F', v / lo * .85) }, s);
        rc.addEventListener('pointermove', e => QK.tip(`<b>${m.sites[i]} · ${esc(m.frags[j])}</b><br>pocket fit ${v.toFixed(1)} kcal/mol (more negative = better)`, e)); rc.addEventListener('pointerleave', () => QK.tip(null));
        if (r.classical.idx[i] === j) svg('rect', { x: x + 3, y: y + 3, width: cw - 6, height: ch - 6, rx: 3, fill: 'none', stroke: C.classical, 'stroke-width': 2.2 }, s);
        if (r.qiea.idx[i] === j) svg('circle', { cx: x + cw / 2, cy: y + ch / 2, r: 5, fill: C.qiea, stroke: '#fff', 'stroke-width': 1.5 }, s);
        if (r.exhaustive.idx[i] === j) svg('text', { x: x + cw - 7, y: y + 10, 'text-anchor': 'middle', fill: '#B07D12', 'font-size': 10 }, s).textContent = '★'; }); });
    box.append(h('div', { class: 'help', html: `Synthetic pocket fit per site × group (darker = better fit). <b style="color:${C.classical}">□</b> classical picks the darkest cell per row; <b style="color:${C.qiea}">●</b> Q-Route; <b style="color:#B07D12">★</b> true optimum. Neighbours interact, so the darkest cells are not always best together.` })); }

  function check(box, r) { const e = r.exhaustive, q = r.qiea, gap = q.score - e.score, ok = e.match;
    box.innerHTML = `<div class="bf ${ok ? 'ok' : 'wa'}"><div class="bfi">${ok ? '✓' : 'Δ'}</div><div><b>${ok ? 'Exact optimum' : `${f2(gap)} above the optimum`}</b><span>All ${nf(e.evals)} designs scored by brute force in ${ms(e.time_s)}. Best possible: <b class="mono">${f2(e.score)}</b> (${e.frags.map(f => f.replace('–', '')).join(' · ')}). Q-Route scored ${nf(r.evals)} designs (${(r.evals / e.evals * 100).toFixed(1)}%) and found <b class="mono">${f2(q.score)}</b>.</span></div></div>`; }

  function benchUI(ctx) { const box = $('#drBench'); if (!box || !ctx.r) return; const m = ctx.meta; if (!S.mine) S.mine = [...ctx.r.classical.idx];
    box.innerHTML = ''; const sels = S.mine.map((f, k) => { const sl = h('select', { 'aria-label': `Your group at ${m.sites[k]}` }, m.frags.map((t, j) => h('option', { value: j, text: `${m.sites[k]} ${t}`, selected: j === f }))); sl.onchange = () => { S.mine[k] = +sl.value; score(ctx); }; return sl; });
    box.append(h('div', { class: 'bsel' }, sels), h('div', { class: 'bres' }, [h('div', { id: 'drRing', class: 'bring' }), h('div', { id: 'drMine', class: 'bmine' })])); score(ctx); }
  async function score(ctx) { const m = ctx.meta, r = ctx.r; ring($('#drRing'), S.mine.map(i => m.frags[i]), { w: 220, h: 180, diff: S.mine.map((f, k) => f !== r.qiea.idx[k]) });
    const s = await QK.api('/api/domain/drug/score', { frags: S.mine, weights: S.w }), e = r.exhaustive, beat = s.score < r.qiea.score - 1e-9, tie = Math.abs(s.score - r.qiea.score) < 1e-9;
    $('#drMine').innerHTML = `<div class="big mono">${f2(s.score)}</div><div class="help">your score · Q-Route ${f2(r.qiea.score)} · optimum ${f2(e.score)}</div>
      <div class="vd ${beat ? 'ok' : tie ? 'ok' : 'no'}">${beat ? '✓ You beat Q-Route on this run!' : tie ? '= Same score as Q-Route' : `Q-Route is ${f2(s.score - r.qiea.score)} better`}</div>
      <div class="help mono">fit ${f2(s.dock)} · tox ${f2(s.tox)} · logP ${f2(s.logP)} · tPSA ${f2(s.tPSA)} · Lipinski ${s.violations}</div>`; }

  function pinsUI(ctx) { const box = $('#drPins'), m = ctx.meta; box.innerHTML = '';
    m.sites.forEach((st, k) => { const sl = h('select', { 'aria-label': `Pin ${st}` }, [h('option', { value: '', text: `${st} · free` }), ...m.frags.map((f, j) => h('option', { value: j, text: `${st} ${f}`, selected: S.fixed[k] === j }))]);
      sl.onchange = () => { if (sl.value === '') delete S.fixed[k]; else S.fixed[k] = +sl.value; sl.classList.toggle('on', sl.value !== ''); ctx.run(); }; sl.classList.toggle('on', S.fixed[k] != null); box.append(sl); }); }

  QK.cases.drug = {
    n: 4, key: 'drug', tag: 'Chemistry', title: 'Drug design', sub: 'Six sites, eight groups: trade potency against toxicity and solubility.',
    icon: '<svg viewBox="0 0 48 48"><polygon points="24,9 37,16.5 37,31.5 24,39 11,31.5 11,16.5" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="24" cy="24" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M24 9V3M37 16.5l5-3M37 31.5l5 3" stroke="#E8641B" stroke-width="2.4" stroke-linecap="round"/></svg>',
    fmtSum: v => (+v).toFixed(2), baseShort: 'best fit per site', endpoint: '/api/domain/drug', explain: '/api/domain/drug/explain',
    headline: 'Six choices. <span class="grad">One best molecule.</span>',
    lead: 'Pick one chemical group for each of six positions on a benzene ring. Fit the target pocket, stay drug-like, avoid toxic combinations. Then check the answer against every one of the 262,144 possible designs.',
    problemTitle: 'Good parts do not make a good whole.', problemMut: 'Neighbouring groups interact.',
    problem: ['Medicinal chemists decorate a core scaffold with small groups to improve how well a molecule binds its target. Each site has 8 options here, so six sites give 8⁶ = <b>262,144</b> molecules.',
      'Choosing the best-fitting group at each site independently is fast, but neighbours interact: two bulky halogens side by side clash, three or more raise a toxicity alert, and a donor next to a methoxy group forms a helpful hydrogen bond.',
      'Q-Route scores whole molecules, so it sees those interactions. Because the space is small enough to brute-force, every result on this page is checked against the true optimum.'],
    impact: [['Cost of a bad lead', 'Toxic or insoluble leads fail late in development, after most of the money is spent.'], ['Multi-objective', 'Potency, safety and drug-likeness pull in different directions; the weights decide the trade-off.'], ['A checkable test', '262,144 designs is small enough to verify every answer exactly, so the claim is testable.']],
    facts: (m, r) => [['Core', m.core.name], ['Sites', `${m.sites.length} (R1–R6)`], ['Groups per site', `${m.frags.length}: ${m.frags.map(f => f.replace('–', '')).join(', ')}`], ['Q-bits', `${m.sites.length} × 3 = ${m.sites.length * 3}`],
      ['Search space', '262,144 (checked exhaustively)'], ['Weights', r ? Object.entries(r.weights).map(([k, v]) => `${k} ${v}`).join(' · ') : 'potency 1 · toxicity 1 · druglike 1 · solubility 0'], ['Pinned sites', r ? (Object.keys(r.fixed).length || 'none') : 'none'], ['Baseline', 'best fit per site']],
    enc: { title: 'One site, three Q-bits.', mut: 'Eight groups.', bits: 3, bitLabels: ['b₂', 'b₁', 'b₀'],
      lead: 'Three Q-bits give a number from 0 to 7, and each number is one chemical group. Six sites need 18 Q-bits; measuring them writes down a complete molecule.',
      rows: m => m.sites.slice(0, 3).map((s, k) => ({ label: `site ${s}`, sub: `best fit alone: ${m.frags[m.fit[k].indexOf(Math.min(...m.fit[k]))]}` })),
      decode: (v, k, m) => { const n = v[0] * 4 + v[1] * 2 + v[2]; return { text: `${n} → ${m.frags[n]}`, sub: `fit ${m.fit[k][n].toFixed(1)} at ${m.sites[k]}` }; },
      note: `<b>Pinning</b> a site (in the lab) fixes its group: the search keeps sampling the other sites and the brute-force check covers only the designs that respect the pins.` },
    cost: { lead: 'Each design is scored with the same simple, transparent model. The weights let you decide what matters.',
      formula: 'J = w<sub>pot</sub>·fit + w<sub>tox</sub>·2·tox + 1.5·Lipinski − w<sub>dl</sub>·1.5·drug-likeness + w<sub>sol</sub>·0.5·(−logS)',
      terms: [{ key: 'fit', label: 'Pocket fit', kind: 'reward', color: C.qieaL, text: 'Sum of site fits (kcal/mol, negative is good), plus clashes between neighbouring bulky halogens and H-bond bonuses.' },
        { key: 'toxicity', label: 'Toxicity alert', kind: 'penalty', color: '#D9480F', text: 'Per-group alerts, plus a big alert when three or more halogen groups are present.' },
        { key: 'lipinski', label: 'Lipinski violations', kind: 'penalty', color: '#8E44AD', text: 'MW > 500, logP > 5, more than 5 donors or 10 acceptors: +1.5 each.' },
        { key: 'druglike', label: 'Drug-likeness', kind: 'reward', color: '#2F6FD6', text: 'A QED-like desirability from logP and polar surface area, between 0 and 1.' },
        { key: 'solubility', label: 'Poor solubility', kind: 'penalty', color: '#E0A33A', text: 'ESOL estimate of logS (Delaney 2004). Off by default; raise its weight to favour soluble designs.' }] },
    labLead: 'Move the weights and the molecule updates live: each change re-runs Q-Route, the greedy baseline, the random-search control and the full brute-force check. Pin groups, or build your own design and try to beat the optimizer.',
    labTitle: 'Steer the trade-off. Watch the ring change.',
    honest: 'This is a transparent toy scoring model with synthetic pocket fits, not docking or real ADMET prediction. Its value is that every answer can be checked against the exact optimum. Real fragment spaces are far too large to brute-force, which is where a search like this earns its keep.',
    ylabel: 'design score J (lower is better)', convFmt: v => nf(v, 2),
    request: () => ({ weights: { ...S.w }, fixed: Object.fromEntries(Object.entries(S.fixed).map(([k, v]) => [String(k), v])) }),
    async init(ctx) {
      S.w = { ...W0 }; S.fixed = {}; S.mine = null; const m = ctx.meta;
      const live = () => { clearTimeout(S.deb); S.deb = setTimeout(() => ctx.run(), 280); };
      const sl = (k, label, hint) => (S.sliders[k] = QK.slider({ label, min: 0, max: 3, step: .25, value: S.w[k], fmt: v => v.toFixed(2), onInput: v => { S.w[k] = v; live(); }, hint }));
      ctx.ctl.append(
        QK.group('Objective weights', [sl('potency', 'Potency (pocket fit)'), sl('toxicity', 'Avoid toxicity'), sl('druglike', 'Drug-likeness'), sl('solubility', 'Solubility', 'Weights 0–3. Each change re-runs everything, including the brute-force check.'),
          h('button', { class: 'btn sm', type: 'button', text: 'Reset weights', onclick: () => { S.w = { ...W0 }; Object.entries(S.sliders).forEach(([k, s]) => s.set(S.w[k])); ctx.run(); } })]),
        QK.group('Pin a group', [h('div', { class: 'pins', id: 'drPins' }), h('div', { class: 'help', text: 'Force a group at a site, e.g. a known anchor. The search fills in the rest.' })], false),
        QK.group('Say it in plain English', [QK.nlBox({ placeholder: 'make it more soluble and put OH at R2', examples: ['make it more soluble and put OH at R2', 'prioritise low toxicity', 'potency 2, solubility 0.5'],
          note: 'rules: WEIGHT, FIX', onParse: async t => { const r = await QK.api('/api/domain/drug/intent', { text: t, ctx: {} }); this.apply(r.changes || {}, ctx); return r; } })], false),
        h('div', { class: 'runrow' }, [h('button', { class: 'btn pri runbtn', id: 'csRun', type: 'button', onclick: () => ctx.run() }), h('div', { class: 'help', id: 'csStat' })]));
      pinsUI(ctx);
      ctx.vis.innerHTML = ''; ctx.vis.className = 'cs-vis two';
      ctx.vis.append(h('div', { class: 'vp' }, [h('div', { class: 'vph', html: `<span class="sw" style="background:${C.classical}"></span><b>Classical</b><span class="mut">best fit per site</span><span class="vm mono" id="drMc"></span>` }), h('div', { class: 'vb v3d', id: 'drC' })]),
        h('div', { class: 'vp q' }, [h('div', { class: 'vph', html: `<span class="sw" style="background:${C.qiea}"></span><b>Q-Route</b><span class="mut">quantum-inspired</span><span class="vm mono" id="drMq"></span>` }), h('div', { class: 'vb v3d', id: 'drQ' })]));
      ctx.extra.innerHTML = ''; ctx.extra.className = 'cs-extra three';
      ctx.extra.append(h('div', { class: 'card xp span3', id: 'drCheck' }),
        h('div', { class: 'card xp' }, [h('div', { class: 'lab', html: '<span>Properties vs limits</span>' }), h('div', { id: 'drRadar' })]),
        h('div', { class: 'card xp' }, [h('div', { class: 'lab', html: '<span>Pocket fit, site × group</span>' }), h('div', { id: 'drFit' })]),
        h('div', { class: 'card xp' }, [h('div', { class: 'lab', html: '<span>Beat the optimizer · your design</span>' }), h('div', { id: 'drBench' })]));
      await q3d();
    },
    apply(ch, ctx) { let n = 0;
      Object.entries(ch.weights || {}).forEach(([k, v]) => { S.w[k] = v; S.sliders[k] && S.sliders[k].set(v); n++; });
      Object.entries(ch.fixed || {}).forEach(([k, v]) => { S.fixed[+k] = v; n++; }); if (ch.fixed) pinsUI(ctx);
      if (n) ctx.run(); },
    async render(r, ctx) {
      await q3d(); const m = ctx.meta, c = scene('C', $('#drC')), q = scene('Q', $('#drQ'));
      c.setMolecule(Q3D.buildMolecule(r.classical.frags), r.sites.map((t, k) => [t, k])); q.setMolecule(Q3D.buildMolecule(r.qiea.frags), r.sites.map((t, k) => [t, k]));
      const ov = (box, s) => { let o = box.querySelector('.ov'); if (!o) { o = h('div', { class: 'ov mono' }); box.append(o); } o.innerHTML = `${s.frags.map((f, k) => `<b>R${k + 1}</b> ${f.replace('–', '')}`).join(' · ')}<br><span class="mut">MW ${s.MW} · logP ${s.logP} · tPSA ${s.tPSA} · tox ${s.tox} · logS ${s.logS}</span>`; };
      ov($('#drC'), r.classical); ov($('#drQ'), r.qiea);
      $('#drMc').textContent = `score ${f2(r.classical.score)}`; $('#drMq').innerHTML = `score ${f2(r.qiea.score)}${r.exhaustive.match ? ' <span class="ok">✓ optimum</span>' : ''}`;
      check($('#drCheck'), r); radar($('#drRadar'), r); fitMap($('#drFit'), r, m); benchUI(ctx);
    },
    verdict(r) { const c = r.classical, q = r.qiea, x = r.random, e = r.exhaustive;
      return `Q-Route: <b class="ok">score ${f2(q.score)}</b>${e.match ? ' — the exact optimum, confirmed against all ' + nf(e.evals) + ' designs' : `, ${f2(q.score - e.score)} above the true optimum (${f2(e.score)})`}. Best fit per site: ${f2(c.score)} (toxicity alert ${c.tox}).${x ? ` Random search, same budget: ${f2(x.score)}.` : ''}`; },
    metrics(r) { const c = r.classical, q = r.qiea, x = r.random || {};
      return { rows: [{ label: 'Design score J', c: c.score, q: q.score, r: x.score, d: 2 }, { label: 'Pocket fit', c: c.dock, q: q.dock, r: x.dock, d: 2, unit: '' }, { label: 'Toxicity alert', c: c.tox, q: q.tox, r: x.tox, d: 1 },
        { label: 'Drug-likeness', c: c.desirability, q: q.desirability, r: x.desirability, d: 2, better: 'high' }, { label: 'Lipinski violations', c: c.violations, q: q.violations, r: x.violations }, { label: 'Solubility logS', c: c.logS, q: q.logS, r: x.logS, d: 2, better: 'high' }],
        foot: [['Q-Route time', ms(q.time_s)], ['Brute force time', ms(r.exhaustive.time_s)], ['Q-Route evaluations', nf(r.evals)], ['Brute force evaluations', nf(r.exhaustive.evals)], ['Gap to optimum', f2(q.score - r.exhaustive.score)], ['Q-bits', '6 × 3']] }; },
    total: s => s.score,
    breakNote: r => `classical J ${f2(r.classical.score)} · Q-Route J ${f2(r.qiea.score)}`,
    heat: { bitLabels: ['b₂', 'b₁', 'b₀'], itemLabel: (r, i) => `site ${r.sites[i]}` },
    frameView(box, r, ctx) { box.innerHTML = ''; const b = h('div', { class: 'fmini' }), cap = h('div', { class: 'fcap mono' }); box.append(b, cap);
      return { set(f) { ring(b, f.frags, { w: 260, h: 210, diff: f.idx.map((x, k) => x === r.qiea.idx[k]) }); cap.innerHTML = `score ${f2(f.cost)}${Math.abs(f.cost - r.exhaustive.score) < 1e-9 ? ' · <span class="ok">optimum</span>' : ` · optimum ${f2(r.exhaustive.score)}`}`; } }; },
    csv(r) { const rows = [['solution', ...r.sites, 'score', 'fit', 'MW', 'logP', 'HBD', 'HBA', 'tPSA', 'tox', 'violations', 'desirability', 'logS']];
      [['classical', r.classical], ['random', r.random], ['qroute', r.qiea]].forEach(([n, s]) => s && rows.push([n, ...s.frags, s.score, s.dock, s.MW, s.logP, s.HBD, s.HBA, s.tPSA, s.tox, s.violations, s.desirability, s.logS]));
      rows.push(['optimum (brute force)', ...r.exhaustive.frags, r.exhaustive.score]); rows.push([]); rows.push(['weights', JSON.stringify(r.weights)]); return rows; },
    leave() { clearTimeout(S.deb); Object.values(S.sc).forEach(s => { try { s.dispose(); } catch (e) {} }); S.sc = {}; },
  };
})();
