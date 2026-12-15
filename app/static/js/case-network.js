/* Use case 01 — network routing (ET-08): Dijkstra vs Q-Route on a live backbone. */
(function () {
  const { h, $, $$, svg, esc, nf, ms, C, utilColor } = QK;
  const S = { topo: 'nsfnet', surge: .5, failed: null, flows: 30, cons: {}, hl: null, T: null };
  const pct = u => Math.round(u * 100) + '%';
  const NLEX = { nsfnet: ['Avoid IL-PA and keep CA1 to PA under 50 ms', 'Keep every link under 85%', 'Avoid NE, keep WA to NY under 45 ms'],
    india: ['Avoid Nagpur, keep Bengaluru to Delhi under 20 ms', 'Keep every link under 85%', 'Avoid Mumbai to Pune'],
    abilene: ['Keep Seattle to New York under 40 ms and avoid Denver to Kansas City', 'Keep every link under 85%', 'Avoid Chicago'] };
  const TOPOS = [['nsfnet', 'NSFNET-14', 'US research'], ['india', 'India-13', 'metro'], ['abilene', 'Abilene-11', 'Internet2']];

  /* ---------- 2D backbone map: click a link to cut it ---------- */
  function netMap(box, T, util, o = {}) {
    box.innerHTML = ''; const W = box.clientWidth || 520, H = box.clientHeight || 330, pad = o.mini ? 16 : 30, s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'nmap' }, box);
    const xs = T.nodes.map(n => n.x), ys = T.nodes.map(n => n.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const k = Math.min((W - 2 * pad) / (x1 - x0 || 1), (H - 2 * pad - (o.mini ? 0 : 12)) / (y1 - y0 || 1)), ox = (W - (x1 - x0) * k) / 2, oy = (H - (o.mini ? 0 : 12) - (y1 - y0) * k) / 2;
    const P = {}; T.nodes.forEach(n => P[n.id] = [ox + (n.x - x0) * k, oy + (n.y - y0) * k]);
    const failed = new Set(T.failed || []), gl = svg('g', {}, s), gf = svg('g', {}, s), gh = svg('g', {}, s), gn = svg('g', {}, s), gx = svg('g', {}, s);
    T.links.forEach(L => { const [ax, ay] = P[L.a], [bx, by] = P[L.b], f = failed.has(L.id), u = util ? (util[L.id] || 0) : 0, mx = (ax + bx) / 2, my = (ay + by) / 2;
      const ln = svg('line', { x1: ax, y1: ay, x2: bx, y2: by, class: 'nl' + (f ? ' cut' : ''), stroke: f ? '#C5CCC7' : util ? utilColor(u) : '#C9D1CB', 'stroke-width': f ? 2 : (o.mini ? 1.5 + 3 * Math.min(u, 1.1) : 2.4 + 6 * Math.min(u, 1.1)) }, gl);
      if (!f && util && u > .02 && !o.mini) { const fl = svg('line', { x1: ax, y1: ay, x2: bx, y2: by, class: 'nflow', style: `animation-duration:${(2.4 - 1.6 * Math.min(u, 1)).toFixed(2)}s;opacity:${(.25 + .55 * Math.min(u, 1)).toFixed(2)}` }, gf); }
      if (f) { const g = svg('g', {}, gx); svg('circle', { cx: mx, cy: my, r: o.mini ? 5 : 8.5, fill: '#D9480F' }, g); if (!o.mini) svg('path', { d: `M${mx - 3.2},${my - 3.2}L${mx + 3.2},${my + 3.2}M${mx + 3.2},${my - 3.2}L${mx - 3.2},${my + 3.2}`, stroke: '#fff', 'stroke-width': 2, 'stroke-linecap': 'round' }, g); }
      else if (u > 1 && !o.mini) { const g = svg('g', { class: 'over' }, gx); svg('rect', { x: mx - 20, y: my - 19, width: 40, height: 18, rx: 5, fill: '#D9480F' }, g); svg('text', { x: mx, y: my - 6, 'text-anchor': 'middle', class: 'pill' }, g).textContent = pct(u); }
      if (!o.mini) { const hit = svg('line', { x1: ax, y1: ay, x2: bx, y2: by, class: 'nhit' }, s);
        hit.addEventListener('pointermove', e => QK.tip(o.tip ? o.tip(L, f) : `<b>${L.a} – ${L.b}</b>`, e)); hit.addEventListener('pointerleave', () => QK.tip(null));
        hit.addEventListener('click', () => o.onCut && o.onCut(L.id)); } });
    if (o.path) { const pts = o.path.map(n => P[n].join(',')).join(' '); svg('polyline', { points: pts, fill: 'none', stroke: o.pathColor || C.qiea, 'stroke-width': 7, 'stroke-opacity': .28, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, gh);
      svg('polyline', { points: pts, fill: 'none', stroke: o.pathColor || C.qiea, 'stroke-width': 2.4, 'stroke-dasharray': o.dashed ? '6 5' : '', 'stroke-linejoin': 'round' }, gh); }
    T.nodes.forEach(n => { const [x, y] = P[n.id], on = o.path && o.path.includes(n.id); svg('circle', { cx: x, cy: y, r: o.mini ? 4 : (n.id.length > 3 ? 15 : 13), fill: on ? '#E7F4EC' : '#fff', stroke: on ? C.qiea : '#9AA59F', 'stroke-width': 1.5 }, gn);
      if (!o.mini) svg('text', { x, y: y + 3.6, 'text-anchor': 'middle', class: 'nn' + (n.id.length > 3 ? ' sm' : '') }, gn).textContent = n.id; });
    if (!o.mini) svg('text', { x: 10, y: H - 8, class: 'fl', fill: '#7D8882' }, s).textContent = 'click any link to cut or restore it · width and colour = load';
    return s;
  }
  const linkTip = (r, L, f) => { const c = r ? r.classical.util[L.id] || 0 : 0, q = r ? r.qiea.util[L.id] || 0 : 0;
    return `<b>${L.a} – ${L.b}</b> · ${nf(L.km)} km<br>${f ? 'fibre cut · click to restore' : r ? `Dijkstra ${pct(c)} · Q-Route ${pct(q)}<br>click to cut` : 'click to cut'}`; };

  function linkBars(box, r) { box.innerHTML = ''; const T = r.topo, failed = new Set(T.failed), rows = T.links.map(L => ({ id: L.id, c: r.classical.util[L.id] || 0, q: r.qiea.util[L.id] || 0, f: failed.has(L.id) })).sort((a, b) => (b.c - a.c) || (b.q - a.q));
    const mx = Math.max(1.2, ...rows.map(x => Math.max(x.c, x.q))), wrap = h('div', { class: 'lbars' });
    rows.forEach(x => wrap.append(h('div', { class: 'lb' + (x.f ? ' cut' : ''), title: x.f ? `${x.id} cut` : `${x.id}: Dijkstra ${pct(x.c)}, Q-Route ${pct(x.q)}`, onclick: () => cut(x.id) }, [h('span', { class: 'mono', text: x.id.replace('-', '–') }),
      h('div', { class: 'lbt' }, x.f ? [h('em', { text: 'cut' })] : [h('i', { class: 'c', style: `width:0;background:${x.c > 1 ? '#D9480F' : C.classical}`, 'data-w': x.c / mx * 100 }), h('i', { class: 'q', style: `width:0;background:${C.qiea}`, 'data-w': x.q / mx * 100 }), h('b', { style: `left:${100 / mx}%` })]),
      h('span', { class: 'mono v', html: x.f ? '—' : `<span style="color:${x.c > 1 ? '#D9480F' : 'inherit'}">${pct(x.c)}</span> → ${pct(x.q)}` })])));
    box.append(wrap, h('div', { class: 'help', html: `Every link, busiest first under Dijkstra. Top bar Dijkstra, bottom bar Q-Route; the tick is 100% of the 10 Gbps capacity. Click a row to cut that link.` }));
    $$('.lbt i', wrap).forEach((e, k) => gsap.to(e, { width: e.dataset.w + '%', duration: .9, delay: k * .015, ease: 'expo.out' })); }

  function movedTable(box, r) { box.innerHTML = ''; if (!r.moved.length) { box.innerHTML = '<div class="help">No flow had to move: Dijkstra’s routes were already good.</div>'; return; }
    const t = h('table', { class: 'mt clk' }, [h('tr', {}, ['Flow', 'Gbps', 'Dijkstra path', 'Q-Route path', 'Latency'].map(x => h('th', { text: x })))]);
    r.moved.slice(0, 12).forEach(m => { const tr = h('tr', { class: S.hl === m.i ? 'on' : '', onclick: () => { S.hl = S.hl === m.i ? null : m.i; draw(r); movedTable(box, r); } }, [
      h('td', { class: 'f', text: `${m.src} → ${m.dst}` }), h('td', { class: 'mono', text: m.gbps.toFixed(2) }), h('td', { class: 'mono mut', text: m.old.join('–') + (m.hot_util > 1 ? ` (${m.hot_link} ${pct(m.hot_util)})` : '') }),
      h('td', { class: 'mono', text: m.new.join('–') }), h('td', { class: 'mono ' + (m.lat_new <= m.lat_old ? 'ok' : ''), text: `${m.lat_old} → ${m.lat_new} ms` })]); t.append(tr); });
    box.append(h('div', { class: 'tw' }, [t]), h('div', { class: 'help', text: `${r.moved.length} of ${r.flows.length} flows moved. Click a flow to trace it on both maps: dashed grey = Dijkstra, green = Q-Route.` })); }

  function draw(r) { const T = r.topo, path = S.hl == null ? null : S.hl;
    netMap($('#nwC'), T, r.classical.util, { tip: (L, f) => linkTip(r, L, f), onCut: cut, path: path != null ? r.classical.paths[path] : null, pathColor: '#26302B', dashed: true });
    netMap($('#nwQ'), T, r.qiea.util, { tip: (L, f) => linkTip(r, L, f), onCut: cut, path: path != null ? r.qiea.paths[path] : null }); }
  let CTX = null;
  function cut(id) { if (!CTX || !S.T) return; const f = new Set(S.failed || S.T.failed || []), was = f.has(id); was ? f.delete(id) : f.add(id); S.failed = [...f]; S.T.failed = S.failed;
    QK.toast(was ? `Link ${id.replace('-', '–')} restored` : `Fibre ${id.replace('-', '–')} cut`, was ? 'var(--ok)' : 'var(--bad)'); cutsUI(); if (CTX.r) draw(Object.assign({}, CTX.r, { topo: S.T })); CTX.run(); }
  function cutsUI() { const box = $('#nwCuts'); if (!box) return; box.innerHTML = ''; const f = S.failed || (S.T && S.T.failed) || [];
    box.append(...(f.length ? f.map(id => h('button', { class: 'cut on', type: 'button', text: id.replace('-', '–') + ' ✕', title: 'restore', onclick: () => cut(id) })) : [h('span', { class: 'help', style: 'margin:0', text: 'No links cut. Click any link on a map.' })])); }
  function rulesUI() { const box = $('#nwRules'); if (!box) return; box.innerHTML = ''; const c = S.cons, add = (t, rm) => box.append(h('span', { class: 'rule' }, [t, h('button', { type: 'button', 'aria-label': 'remove rule', text: '×', onclick: () => { rm(); rulesUI(); CTX.run(); } })]));
    (c.pair_latency || []).forEach((x, i) => add(`${x.src}–${x.dst} ≤ ${x.max_ms} ms`, () => c.pair_latency.splice(i, 1)));
    (c.avoid_links || []).forEach((x, i) => add(`avoid ${x[0]}–${x[1]}`, () => c.avoid_links.splice(i, 1))); (c.avoid_nodes || []).forEach((x, i) => add(`avoid ${x}`, () => c.avoid_nodes.splice(i, 1)));
    if (!box.children.length) box.append(h('span', { class: 'help', style: 'margin:0', text: 'No operator rules yet.' })); }
  function slaUI(ctx) { const box = $('#nwSla'); if (!box) return; box.innerHTML = ''; const ids = S.T.nodes.map(n => n.id), mk = (v) => h('select', { 'aria-label': 'node' }, ids.map(i => h('option', { value: i, text: i, selected: i === v })));
    const a = mk(ids[1] || ids[0]), b = mk(ids[ids.length - 3] || ids[0]), lim = QK.slider({ label: 'Max latency', min: 5, max: 80, value: 40, fmt: v => v + ' ms' });
    box.append(h('div', { class: 'sla' }, [a, h('span', { text: '→' }), b]), lim, h('button', { class: 'btn sm', type: 'button', text: 'Add latency SLA', onclick: () => { if (a.value === b.value) return QK.toast('Pick two different nodes', 'var(--wa)');
      (S.cons.pair_latency = S.cons.pair_latency || []).push({ src: a.value, dst: b.value, max_ms: +lim.input.value }); rulesUI(); ctx.run(); } })); }

  QK.cases.network = {
    n: 1, key: 'network', tag: 'ET-08 · Networks', title: 'Network routing', sub: 'Re-route a backbone through a traffic surge and a fibre cut.',
    icon: '<svg viewBox="0 0 48 48"><circle cx="10" cy="14" r="4" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="38" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="24" cy="36" r="4" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M14 14h20M12 18l9 15M36 16l-9 17" stroke="currentColor" stroke-width="2.4"/><path d="M21 9l6 10M27 9l-6 10" stroke="#D9480F" stroke-width="2.4" stroke-linecap="round" transform="translate(0 -4) scale(1 .9)"/></svg>',
    fmtSum: v => Math.round(+v) + '%', baseShort: 'Dijkstra', endpoint: '/api/solve', explain: '/api/explain',
    headline: 'Routing that survives <span class="grad">rush hour.</span>',
    lead: 'Thirty traffic flows share a 14-city fibre backbone. Traffic surges by half and a fibre is cut. Shortest-path routing piles the traffic onto the same links and drops packets. Q-Route re-plans every flow together.',
    problemTitle: 'Shortest is not the same as best.', problemMut: 'Not when the network is busy.',
    problem: ['Today’s networks route each flow on its own shortest path (OSPF and IS-IS use Dijkstra). The weights are static, so routing never looks at how full a link is.',
      'On a quiet day that is fine. Under a surge, the same few links carry everyone’s traffic; when a fibre is cut, re-convergence pushes it all onto the next-shortest link, which overflows and drops packets while longer detours sit idle.',
      'Q-Route treats routing as one joint choice: for every flow, which of its 8 shortest candidate paths (Yen’s algorithm) to use, so that the whole network has low delay, no overloaded links and no lost traffic.'],
    impact: [['Dropped traffic', 'Over-full links drop packets: video stalls, calls break up, transactions time out.'], ['SLA penalties', 'Operators promise latency per customer; breaking it costs money and trust.'], ['Idle capacity', 'Shortest-path routing leaves expensive detour capacity unused exactly when it is needed.']],
    facts: (m, r) => { const T = r ? r.topo : m.topologies.nsfnet.topo; return [['Topology', T.title], ['Nodes · links', `${T.nodes.length} · ${T.links.length} × ${m.capacity_gbps} Gbps`], ['Flows', r ? `${r.flows.length} routable · ${nf(r.total_gbps, 1)} Gbps` : '30'],
      ['Candidate paths', `${m.K} per flow (Yen)`], ['Q-bits', r ? `${r.flows.length} × 3 = ${r.flows.length * 3}` : '30 × 3 = 90'], ['Search space', r ? `10^${r.space_log10}` : '10^27'], ['Population × generations', `${m.pop} × ${m.gens}`], ['Baseline', 'Dijkstra (OSPF-style)']]; },
    enc: { title: 'One flow, three Q-bits.', mut: 'Eight candidate paths.', bits: 3, bitLabels: ['b₂', 'b₁', 'b₀'],
      lead: 'For each flow Yen’s algorithm lists its 8 shortest loop-free paths. Three Q-bits, each starting at θ = π/4 (P(1) = ½), hold all 8 choices in superposition; measuring them picks one path.',
      rows: m => m.topologies.nsfnet.flows.slice(0, 3).map(f => ({ label: `${f.src} → ${f.dst}`, sub: `${f.gbps} Gbps` })),
      decode: v => { const n = v[0] * 4 + v[1] * 2 + v[2]; return { text: `${v.join('')} → path ${n + 1} of 8`, sub: n === 0 ? 'the shortest path' : `${n + 1}${['st', 'nd', 'rd'][n] || 'th'} shortest (Yen)` }; },
      note: `<b>Fail-safe.</b> If a solve misses its time budget or scores worse than Dijkstra, the network keeps the Dijkstra routes. The LLM never writes routes: it only turns operator text into typed, guarded rules.` },
    cost: { lead: 'Every sampled route set is loaded onto the network and scored. The weights make lost traffic and overload far more expensive than a few extra milliseconds.',
      formula: 'J = latency<sub>avg</sub> + 100 · max(0, MLU − 0.8) + 50 · dropped<sub>Gbps</sub> + 20 · SLA overshoot<sub>ms</sub>',
      terms: [{ key: 'latency', label: 'Average latency', kind: 'penalty', color: '#7E8C85', text: 'Mean propagation delay over all flows, in ms. Longer detours cost a little here.' },
        { key: 'congestion', label: 'Congestion × 100', kind: 'penalty', color: '#E0A33A', text: 'Max link utilisation (MLU) above the 80% target. The target can be changed by the operator.' },
        { key: 'loss', label: 'Dropped traffic × 50', kind: 'penalty', color: '#D9480F', text: 'Gbps that cannot fit on over-full links and are dropped.' },
        { key: 'sla', label: 'SLA overshoot × 20', kind: 'penalty', color: '#8E44AD', text: 'Milliseconds above each operator latency rule (e.g. “keep CA1 to PA under 50 ms”).' }] },
    labLead: 'Choose a backbone, set the surge, cut any link by clicking it, add latency SLAs or type a rule in plain English. Each change races Dijkstra, Q-Route and the random-search control on the server.',
    labTitle: 'Break the network. Watch both routers answer.',
    honest: 'Real topologies (NSFNET, Abilene, an India metro backbone) with seeded, synthetic traffic matrices and unsplittable flows. A production controller would read live telemetry and push routes through SDN, which is our next step.',
    ylabel: 'cost J (latency + congestion + loss)', convFmt: v => nf(v, 0),
    request: () => ({ topo: S.topo, surge: S.surge, failed: S.failed, n_flows: S.flows, constraints: S.cons }),
    async init(ctx) {
      CTX = ctx; const m = ctx.meta; S.topo = 'nsfnet'; S.surge = .5; S.failed = null; S.flows = 30; S.cons = {}; S.hl = null; S.T = JSON.parse(JSON.stringify(m.topologies.nsfnet.topo));
      const topoSeg = QK.seg(TOPOS.map(([k, a, b]) => [k, a, b]), 'nsfnet', k => { S.topo = k; S.failed = null; S.cons = {}; S.hl = null; S.T = JSON.parse(JSON.stringify(m.topologies[k].topo)); cutsUI(); rulesUI(); slaUI(ctx); nl.setExamples(NLEX[k], NLEX[k][0]); mu.set(80); ctx.run(); }, 'three');
      const mu = QK.slider({ label: 'Target peak load', min: 50, max: 100, step: 5, value: 80, fmt: v => v + '%', onChange: v => { if (v === 80) delete S.cons.max_util; else S.cons.max_util = v / 100; ctx.run(); }, hint: 'Congestion is charged above this utilisation (default 80%).' });
      const nl = QK.nlBox({ placeholder: NLEX.nsfnet[0], examples: NLEX.nsfnet,
          note: 'the LLM writes rules; the guard checks every node and link', onParse: async t => { const r = await QK.api('/api/intent', { text: t, topo: S.topo });
            const c = r.constraints || {}, lines = [...(c.pair_latency || []).map(x => `LATENCY ${x.src} ${x.dst} ${x.max_ms}`), ...(c.avoid_links || []).map(x => `AVOID_LINK ${x[0]} ${x[1]}`), ...(c.avoid_nodes || []).map(x => `AVOID_NODE ${x}`), ...(c.max_util ? [`MAX_UTIL ${c.max_util}`] : [])];
            if (Object.keys(c).length) { S.cons = c; rulesUI(); mu.set(c.max_util ? Math.round(c.max_util * 100) : 80); ctx.run(); } return { rules: lines, errors: r.errors || [], source: r.source, changes: c }; } });
      ctx.ctl.append(
        QK.group('Stress the network', [topoSeg, QK.slider({ label: 'Traffic surge', min: 0, max: 100, step: 5, value: 50, fmt: v => '+' + v + '%', onChange: v => { S.surge = v / 100; ctx.run(); } }),
          QK.slider({ label: 'Traffic flows', min: 10, max: 60, step: 5, value: 30, fmt: v => v, onChange: v => { S.flows = v; S.hl = null; ctx.run(); }, hint: 'Same seeded traffic matrix, split into more or fewer flows.' }),
          h('div', { class: 'lab', html: '<span>Cut fibres</span>' }), h('div', { class: 'cuts', id: 'nwCuts' })]),
        QK.group('Operator rules', [h('div', { class: 'rules', id: 'nwRules' }), h('div', { id: 'nwSla' }), mu]),
        QK.group('Say it in plain English', [nl], false),
        h('div', { class: 'runrow' }, [h('button', { class: 'btn pri runbtn', id: 'csRun', type: 'button', onclick: () => ctx.run() }), h('div', { class: 'help', id: 'csStat' })]));
      cutsUI(); rulesUI(); slaUI(ctx);
      ctx.vis.innerHTML = ''; ctx.vis.className = 'cs-vis two';
      ctx.vis.append(h('div', { class: 'vp' }, [h('div', { class: 'vph', html: `<span class="sw" style="background:${C.classical}"></span><b>Dijkstra</b><span class="mut">classical</span><span class="vm mono" id="nwMc"></span>` }), h('div', { class: 'vb nm', id: 'nwC' })]),
        h('div', { class: 'vp q' }, [h('div', { class: 'vph', html: `<span class="sw" style="background:${C.qiea}"></span><b>Q-Route</b><span class="mut">quantum-inspired</span><span class="vm mono" id="nwMq"></span>` }), h('div', { class: 'vb nm', id: 'nwQ' })]),
        h('div', { class: 'lgd span2', html: '<span class="ugrad"><i></i>link load 0% → 100%+</span><span><i style="background:#D9480F;border-radius:50%"></i>fibre cut</span><span><i style="background:#D9480F"></i>over capacity: packets dropped</span>' }));
      ctx.extra.innerHTML = ''; ctx.extra.className = 'cs-extra two';
      ctx.extra.append(h('div', { class: 'card xp' }, [h('div', { class: 'lab', html: '<span>Every link · Dijkstra vs Q-Route</span>' }), h('div', { id: 'nwBars' })]),
        h('div', { class: 'card xp' }, [h('div', { class: 'lab', html: '<span>Rerouted flows</span>' }), h('div', { id: 'nwMoved' })]));
      netMap($('#nwC'), S.T, null, { tip: (L, f) => linkTip(null, L, f), onCut: cut }); netMap($('#nwQ'), S.T, null, { tip: (L, f) => linkTip(null, L, f), onCut: cut });
    },
    render(r, ctx) {
      S.T = JSON.parse(JSON.stringify(r.topo)); S.failed = [...r.topo.failed]; if (S.hl != null && !r.moved.find(m => m.i === S.hl)) S.hl = null; cutsUI();
      const hd = s => `<span class="${s.dropped_gbps > .005 ? 'no' : 'ok'}">${s.dropped_gbps.toFixed(2)} Gbps lost</span> · peak ${pct(s.mlu)}`;
      $('#nwMc').innerHTML = hd(r.classical); $('#nwMq').innerHTML = hd(r.qiea);
      draw(r); linkBars($('#nwBars'), r); movedTable($('#nwMoved'), r);
    },
    verdict(r) { const c = r.classical, q = r.qiea, x = r.random;
      let s = c.dropped_gbps > .005 && q.dropped_gbps < .005 ? `Q-Route keeps <b class="ok">every packet flowing</b> (peak ${pct(q.mlu)}). Dijkstra drops <b class="no">${c.dropped_gbps.toFixed(2)} Gbps</b> with its busiest link at ${pct(c.mlu)}.`
        : c.dropped_gbps > .005 ? `Both routers are under pressure: Q-Route cuts loss from <b class="no">${c.dropped_gbps.toFixed(2)}</b> to <b>${q.dropped_gbps.toFixed(2)} Gbps</b>.`
        : c.mlu > q.mlu + .03 ? `No loss for either, but Q-Route keeps the busiest link at <b class="ok">${pct(q.mlu)}</b> instead of ${pct(c.mlu)}, leaving headroom.` : `The network is calm: both routers fit every flow. Try a bigger surge or cut a fibre.`;
      if (x) s += ` Random search, same ${nf(r.evals)} evaluations: ${x.dropped_gbps.toFixed(2)} Gbps lost.`;
      if ((r.constraints && Object.keys(r.constraints).length)) s += ` Rules: Q-Route ${q.sla_violations.length ? q.sla_violations.length + ' broken' : 'all met'}, Dijkstra ${c.sla_violations.length} broken.`;
      return s; },
    metrics(r) { const c = r.classical, q = r.qiea, x = r.random || {};
      return { rows: [{ label: 'Traffic lost', c: c.dropped_gbps, q: q.dropped_gbps, r: x.dropped_gbps, d: 2, unit: ' Gbps' }, { label: 'Busiest link', c: c.mlu * 100, q: q.mlu * 100, r: x.mlu != null ? x.mlu * 100 : null, unit: '%' },
        { label: 'Average latency', c: c.avg_latency_ms, q: q.avg_latency_ms, r: x.avg_latency_ms, d: 1, unit: ' ms' }, { label: 'Overloaded links', c: c.overloaded, q: q.overloaded, r: x.overloaded },
        { label: 'SLA violations', c: c.sla_violations.length, q: q.sla_violations.length, r: x.sla_violations && x.sla_violations.length }, { label: 'Cost J', c: c.cost, q: q.cost, r: x.cost, d: 1 }],
        foot: [['Q-Route time', ms(q.time_s)], ['Dijkstra time', ms(c.time_s)], ['Evaluations', nf(r.evals)], ['Search space', `10^${r.space_log10}`], ['Flows moved', `${r.moved.length} of ${r.flows.length}`], ['Fallback used', r.fallback ? 'yes' : 'no']] }; },
    total: s => s.cost,
    breakNote: r => `Dijkstra J ${nf(r.classical.cost, 1)} · Q-Route J ${nf(r.qiea.cost, 1)}`,
    heat: { bitLabels: ['b₂', 'b₁', 'b₀'], itemLabel: (r, i) => `${r.flows[i].src} → ${r.flows[i].dst} (${r.flows[i].gbps} Gbps)` },
    frameView(box, r) { box.innerHTML = ''; const b = h('div', { class: 'fmini nm' }), cap = h('div', { class: 'fcap mono' }); box.append(b, cap);
      return { set(f) { netMap(b, r.topo, f.util, { mini: true }); cap.innerHTML = `${f.dropped_gbps > .005 ? `<span class="no">${f.dropped_gbps.toFixed(2)} Gbps lost</span>` : '<span class="ok">0 lost</span>'} · peak ${pct(f.mlu)} · ${f.avg_latency_ms} ms`; } }; },
    csv(r) { const rows = [['flow', 'src', 'dst', 'gbps', 'dijkstra_path', 'dijkstra_ms', 'qroute_path', 'qroute_ms']];
      r.flows.forEach((f, i) => rows.push([i + 1, f.src, f.dst, f.gbps, r.classical.paths[i].join('-'), r.classical.flow_latency[i].toFixed(2), r.qiea.paths[i].join('-'), r.qiea.flow_latency[i].toFixed(2)]));
      rows.push([]); rows.push(['link', 'dijkstra_util', 'qroute_util', 'random_util', 'cut']); r.topo.links.forEach(L => rows.push([L.id, (r.classical.util[L.id] || 0).toFixed(3), (r.qiea.util[L.id] || 0).toFixed(3), r.random ? (r.random.util[L.id] || 0).toFixed(3) : '', r.topo.failed.includes(L.id) ? 'yes' : '']));
      return rows; },
    leave() { CTX = null; },
  };
})();
