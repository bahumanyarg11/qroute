/* Use case 05 — hospital shift rostering with leave, preferences and fairness. */
(function () {
  const { h, $, $$, svg, esc, nf, ms, C } = QK;
  const SH = ['Off', 'Morning', 'Evening', 'Night'], SC = ['#EEF1EC', '#9ED9B5', '#F3B37A', '#0B5E39'], ST = ['', 'M', 'E', 'N'], DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const S = { all: [], n: 6, days: 7, need: { 1: 2, 2: 1, 3: 1 }, max: 5, fair: 0, seniors: new Set(), nn: new Set(), req: {} };
  const names = () => S.all.slice(0, S.n);
  const dl = d => DAYS[d % 7] + (d >= 7 ? ' ²' : '');
  const key = (n, d) => `${n}|${d}`;

  /* ---------- roster grid with rule-break highlights ---------- */
  function grid(box, r, sol, o = {}) {
    box.innerHTML = ''; const N = r.nurses.length, D = r.days.length, W = Math.max(280, box.clientWidth || 420), nameW = o.mini ? 0 : (W < 420 ? 56 : 70);
    const cw = (W - nameW - 4) / D, ch = o.mini ? Math.min(18, cw * .8) : Math.min(30, Math.max(20, cw * .9)), covH = o.mini ? 0 : 3 * 18 + 10, H = 18 + N * ch + covH + 4;
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'rg' }, box), X = d => nameW + d * cw, Y = i => 18 + i * ch;
    r.days.forEach((d, j) => svg('text', { x: X(j) + cw / 2, y: 12, 'text-anchor': 'middle', class: 'tk2' }, s).textContent = o.mini ? d[0] : d.replace(' ²', '²'));
    const fl = {}; (o.mini ? [] : sol.flags || []).forEach(f => { (fl[f.kind] = fl[f.kind] || []).push(f); });
    const want = new Set(r.want_cells.map(([i, d]) => `${i},${d}`)), leave = new Set(r.leave_cells.map(([i, d]) => `${i},${d}`));
    const bad = {}; (fl.rest || []).forEach(f => { bad[`${f.i},${f.d}`] = bad[`${f.i},${f.d + 1}`] = 'rest'; }); (fl.leave || []).forEach(f => bad[`${f.i},${f.d}`] = 'leave'); (fl.pref || []).forEach(f => { if (!bad[`${f.i},${f.d}`]) bad[`${f.i},${f.d}`] = 'pref'; });
    const overN = new Set((fl.over || []).map(f => f.i));
    sol.grid.forEach((row, i) => { const nm = r.nurses[i];
      if (!o.mini) { const t = svg('text', { x: 0, y: Y(i) + ch / 2 + 4, class: 'rn' + (overN.has(i) ? ' over' : '') }, s); t.textContent = (r.seniors.includes(nm) ? '★' : '') + nm;
        if (overN.has(i)) t.addEventListener('pointermove', e => QK.tip(`<b>${esc(nm)}</b> works more than ${r.max_days} days in a week`, e)), t.addEventListener('pointerleave', () => QK.tip(null)); }
      row.forEach((sv, d) => { const x = X(d), y = Y(i), k = `${i},${d}`, b = bad[k];
        const rc = svg('rect', { x: x + 1, y: y + 1, width: cw - 2, height: ch - 2, rx: o.mini ? 2 : 4, fill: leave.has(k) && !sv ? 'url(#hatch)' : SC[sv] }, s);
        if (!o.mini && ST[sv] && cw > 15) svg('text', { x: x + cw / 2, y: y + ch / 2 + 4, 'text-anchor': 'middle', class: 'rc', fill: sv === 3 ? '#fff' : '#111A15' }, s).textContent = ST[sv];
        if (!o.mini && want.has(k)) svg('circle', { cx: x + cw - 5, cy: y + 5, r: 2.4, fill: '#B07D12' }, s);
        if (b) svg('rect', { x: x + 1.5, y: y + 1.5, width: cw - 3, height: ch - 3, rx: 4, fill: 'none', stroke: b === 'pref' ? '#E0A33A' : '#D9480F', 'stroke-width': 2.2, class: b === 'pref' ? '' : 'blink' }, s);
        if (!o.mini) rc.addEventListener('pointermove', e => QK.tip(`<b>${esc(nm)} · ${esc(r.days[d])}</b>: ${SH[sv]}${want.has(k) ? '<br>asked for this day off' : ''}${leave.has(k) ? '<br>on leave' : ''}${b === 'rest' ? '<br><b style="color:#FF9B73">night → morning, no rest</b>' : b === 'leave' ? '<br><b style="color:#FF9B73">rostered on leave</b>' : b === 'pref' ? '<br><b style="color:#F3C36B">preference missed</b>' : ''}`, e));
        if (!o.mini) rc.addEventListener('pointerleave', () => QK.tip(null)); }); });
    if (!o.mini) { const d0 = svg('defs', {}, s), p = svg('pattern', { id: 'hatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, d0); svg('rect', { width: 6, height: 6, fill: '#F6E3DA' }, p); svg('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: '#D9480F', 'stroke-width': 1.4 }, p);
      const gap = new Set((fl.gap || []).map(f => `${f.d},${f.s}`)), sen = new Set((fl.senior || []).map(f => `${f.d},${f.s}`)), y0 = 18 + N * ch + 8;
      [1, 2, 3].forEach((sh, k) => { const y = y0 + k * 18; svg('text', { x: 0, y: y + 12, class: 'tk2' }, s).textContent = `${ST[sh]} ${r.need[sh] ?? r.need[String(sh)]}`;
        r.days.forEach((_, d) => { const c = sol.coverage[k][d], need = r.need[sh] ?? r.need[String(sh)], g = gap.has(`${d},${sh}`), sn = sen.has(`${d},${sh}`), x = X(d);
          svg('rect', { x: x + 1, y, width: cw - 2, height: 15, rx: 3, fill: g || sn ? '#FBE1D6' : '#F3F5F1' }, s);
          const t = svg('text', { x: x + cw / 2, y: y + 11.5, 'text-anchor': 'middle', class: 'rcv', fill: g || sn ? '#D9480F' : '#4A564F' }, s); t.textContent = (sn ? '★' : '') + c;
          if (g || sn) { const rr = svg('rect', { x: x + 1, y, width: cw - 2, height: 15, fill: 'transparent' }, s); rr.addEventListener('pointermove', e => QK.tip(`<b>${esc(r.days[d])} ${SH[sh].toLowerCase()}</b>: ${c} of ${need}${sn ? '<br>no senior on this shift' : ''}`, e)); rr.addEventListener('pointerleave', () => QK.tip(null)); } }); }); }
    if (!o.mini) gsap.from($$('rect', s).slice(0, N * D), { opacity: 0, duration: .5, stagger: { each: .004, from: 'start' } });
  }

  function fairness(box, r) { box.innerHTML = ''; const sols = [['Classical', r.classical, C.classical], ['Random', r.random, C.random], ['Q-Route', r.qiea, C.qiea]].filter(x => x[1]);
    const gauge = (v, c) => { const s = svg('svg', { viewBox: '0 0 120 70', class: 'gauge' }), a = Math.PI * (1 - v), R = 48;
      svg('path', { d: `M12 62A${R} ${R} 0 0 1 108 62`, fill: 'none', stroke: '#E4E7E1', 'stroke-width': 10, 'stroke-linecap': 'round' }, s);
      const p = svg('path', { d: `M12 62A${R} ${R} 0 0 1 ${60 + Math.cos(a) * R} ${62 - Math.sin(a) * R}`, fill: 'none', stroke: c, 'stroke-width': 10, 'stroke-linecap': 'round' }, s);
      const L = p.getTotalLength(); p.style.strokeDasharray = `${L} ${L}`; gsap.fromTo(p, { strokeDashoffset: L }, { strokeDashoffset: 0, duration: 1.1, ease: 'expo.out' });
      svg('text', { x: 60, y: 58, 'text-anchor': 'middle', class: 'gv' }, s).textContent = v.toFixed(2); return s; };
    const tbl = h('div', { class: 'fair' }); [['workload', 'Shifts per nurse'], ['nights', 'Nights per nurse']].forEach(([k, t]) => tbl.append(h('div', { class: 'frow' }, [h('div', { class: 'fk', html: `<b>${t}</b><span>Jain fairness index · 1 = perfectly even</span>` }),
      ...sols.map(([n, sol, c]) => h('div', { class: 'fg' }, [gauge(sol.fairness[k], c), h('span', { text: n })]))])));
    const mx = Math.max(1, ...sols.flatMap(([, s]) => s.fairness.night_counts));
    tbl.append(h('div', { class: 'nights' }, [h('div', { class: 'fk', html: '<b>Nights each</b><span>classical · Q-Route</span>' }), h('div', { class: 'nb' }, r.nurses.map((nm, i) => h('div', { class: 'nbc', title: `${nm}: ${r.classical.fairness.night_counts[i]} vs ${r.qiea.fairness.night_counts[i]} nights` }, [
      h('div', { class: 'nbb' }, [h('i', { style: `height:${r.classical.fairness.night_counts[i] / mx * 100}%;background:${C.classical}` }), h('i', { style: `height:${r.qiea.fairness.night_counts[i] / mx * 100}%;background:${C.qiea}` })]), h('span', { text: nm.slice(0, 3) })])))]));
    box.append(tbl); }

  function issues(box, r) { const L = (t, sol, c) => h('div', { class: 'iss' }, [h('b', { html: `<i style="background:${c}"></i>${t} · ${sol.issues.length ? sol.issues.length + ' hard break' + (sol.issues.length > 1 ? 's' : '') : 'no hard breaks'} · ${sol.pref} preference miss${sol.pref === 1 ? '' : 'es'}` }),
      h('ul', {}, sol.issues.length ? sol.issues.slice(0, 8).map(t => h('li', { text: t })).concat(sol.issues.length > 8 ? [h('li', { class: 'mut', text: `+ ${sol.issues.length - 8} more` })] : []) : [h('li', { class: 'ok', text: '✓ every coverage, seniority, rest, workload and leave rule holds' })])]);
    box.innerHTML = ''; box.append(L('Classical', r.classical, C.classical), L('Q-Route', r.qiea, C.qiea)); }

  /* ---------- requests editor: available → prefers off → on leave ---------- */
  function reqUI(ctx) { const box = $('#roReq'); if (!box) return; box.innerHTML = ''; const N = names(), D = S.days, t = h('table', { class: 'req' });
    t.append(h('tr', {}, [h('th', { text: '' }), h('th', { text: 'senior' }), h('th', { text: 'nights' }), ...Array.from({ length: D }, (_, d) => h('th', { text: dl(d).replace(' ²', '²') }))]));
    N.forEach(nm => { const tr = h('tr'); tr.append(h('td', { class: 'nm', text: nm }),
      h('td', {}, [h('button', { type: 'button', class: 'tg' + (S.seniors.has(nm) ? ' on' : ''), text: '★', title: `${nm} is ${S.seniors.has(nm) ? '' : 'not '}a senior`, onclick: () => { S.seniors.has(nm) ? S.seniors.delete(nm) : S.seniors.add(nm); reqUI(ctx); ctx.run(); } })]),
      h('td', {}, [h('button', { type: 'button', class: 'tg' + (S.nn.has(nm) ? ' on no' : ''), text: S.nn.has(nm) ? '☾✕' : '☾', title: S.nn.has(nm) ? `${nm} prefers no nights` : `${nm} can work nights`, onclick: () => { S.nn.has(nm) ? S.nn.delete(nm) : S.nn.add(nm); reqUI(ctx); ctx.run(); } })]));
      for (let d = 0; d < D; d++) { const v = S.req[key(nm, d)] || 0; tr.append(h('td', {}, [h('button', { type: 'button', class: 'rq r' + v, 'aria-label': `${nm} ${dl(d)}: ${['available', 'prefers off', 'on leave'][v]}`, text: ['', '·', 'L'][v],
        onclick: () => { const nv = (v + 1) % 3; if (nv) S.req[key(nm, d)] = nv; else delete S.req[key(nm, d)]; reqUI(ctx); ctx.run(); } })])); }
      t.append(tr); });
    box.append(h('div', { class: 'reqw' }, [t]), h('div', { class: 'lgd', html: '<span><i class="rq r0"></i>available</span><span><i class="rq r1"></i>prefers off (soft)</span><span><i class="rq r2"></i>on leave (hard)</span><span>★ senior · ☾✕ prefers no nights · click to change</span>' })); }

  function needSeg(sh, opts, ctx) { return QK.seg(opts.map(v => [v, String(v)]), S.need[sh], v => { S.need[sh] = +v; ctx.run(); }); }

  QK.cases.roster = {
    n: 5, key: 'roster', tag: 'Healthcare', title: 'Shift rostering', sub: 'Nurses, shifts, leave and fairness: a week that breaks no rules.',
    icon: '<svg viewBox="0 0 48 48"><rect x="7" y="9" width="34" height="31" rx="4" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M7 17h34M15 5v8M33 5v8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><rect x="12" y="22" width="7" height="6" rx="1.5" fill="#9ED9B5"/><rect x="21" y="22" width="7" height="6" rx="1.5" fill="#F3B37A"/><rect x="30" y="22" width="7" height="6" rx="1.5" fill="#0B5E39"/><rect x="12" y="30" width="7" height="6" rx="1.5" fill="#E8641B"/></svg>',
    fmtSum: v => Number.isInteger(+v) ? String(v) : (+v).toFixed(1), baseShort: 'greedy fill', endpoint: '/api/domain/roster', explain: '/api/domain/roster/explain',
    headline: 'A week that <span class="grad">breaks no rules.</span>',
    lead: 'Six nurses, seven days, three shifts a day. Every shift needs enough people and a senior, nobody works a morning after a night, nobody works more than five days, and requests for time off are honoured where possible.',
    problemTitle: 'Every rule is easy. All of them at once is not.', problemMut: 'One swap fixes a gap and opens another.',
    problem: ['A ward needs 2 nurses in the morning, 1 in the evening and 1 at night, every day. Mornings and nights need a senior nurse. A night shift must not be followed by a morning shift, and nobody works more than five days a week.',
      'On top of the hard rules are soft ones: some nurses asked for particular days off, some prefer not to work nights, and the work should be shared fairly.',
      'The usual quick method fills the roster day by day, taking whoever is free. It works early in the week and runs out of options by Sunday. Q-Route chooses all 42 nurse-days together, so a choice on Monday can protect Saturday.'],
    impact: [['Patient safety', 'An uncovered shift or a tired nurse after a night-to-morning turnaround is a real clinical risk.'], ['Burn-out and retention', 'Ignored requests and unfair night loads are a common reason nurses leave.'], ['Hours of admin', 'Rosters are often still built by hand, and every sick call means starting again.']],
    facts: (m, r) => [['Nurses', r ? `${r.nurses.length} (${r.seniors.length} senior)` : `${m.nurses.length} (${m.seniors.length} senior)`], ['Days', r ? r.days.length : m.days.length], ['Need per day', r ? `${r.need['1']} morning · ${r.need['2']} evening · ${r.need['3']} night` : '2 morning · 1 evening · 1 night'],
      ['Max days per week', r ? r.max_days : 5], ['Q-bits', r ? `${r.n_items} nurse-days × 2 = ${r.n_items * 2}` : '42 × 2 = 84'], ['Search space', r ? r.space : '1.9e+25'], ['Population × generations', `${m.pop} × ${m.gens}`], ['Baseline', 'greedy day-by-day fill']],
    enc: { title: 'One nurse-day, two Q-bits.', mut: 'Four possible shifts.', bits: 2, bitLabels: ['b₁', 'b₀'],
      lead: 'Each nurse on each day gets two Q-bits: 00 is a day off, 01 morning, 10 evening, 11 night. A week for six nurses is 42 small registers, 84 Q-bits, and every sample is a complete roster.',
      rows: m => [['Asha', 0], ['Bhavna', 1], ['Chetan', 5]].map(([n, d]) => ({ label: `${n} · ${m.days[d]}`, sub: m.seniors.includes(n) ? 'senior' : (m.no_nights.includes(n) ? 'prefers no nights' : '') })),
      decode: v => { const n = v[0] * 2 + v[1]; return { text: `${v.join('')} → ${SH[n]}`, sub: ['day off', '07:00–15:00', '15:00–23:00', '23:00–07:00'][n] }; },
      note: `<b>Hard and soft rules</b> both live in the cost: hard ones carry large weights so the search fixes them first, then spends the remaining effort on preferences and fairness.` },
    cost: { lead: 'One roster, one number. Hard rules weigh far more than preferences.',
      formula: 'J = 10·gaps + 8·rest + 6·over-work + 1.5·preferences + 10·leave + w<sub>fair</sub>·spread',
      terms: [{ key: 'coverage', label: 'Coverage gaps × 10', kind: 'penalty', color: '#D9480F', text: 'A missing nurse on a shift, or a morning or night team with no senior.' },
        { key: 'rest', label: 'No rest × 8', kind: 'penalty', color: '#8E44AD', text: 'A night shift followed by a morning shift the next day.' },
        { key: 'overwork', label: 'Over-work × 6', kind: 'penalty', color: '#2F6FD6', text: 'Each day worked beyond the weekly maximum.' },
        { key: 'leave', label: 'Leave × 10', kind: 'penalty', color: '#56615B', text: 'Rostering someone on a day they are on leave.' },
        { key: 'preference', label: 'Preferences × 1.5', kind: 'penalty', color: '#E0A33A', text: 'A requested day off that is worked, or a night for someone who prefers none.' },
        { key: 'fairness', label: 'Unfair spread', kind: 'penalty', color: '#B07D12', text: 'Optional: difference between the most and fewest shifts worked, times the fairness weight.' }] },
    labLead: 'Change the team, the needs and the rules, or click the requests grid to give someone a day off or put them on leave. Rule breaks light up in red; the fairness meters compare how evenly the work is shared.',
    labTitle: 'Edit the ward. Re-plan the week.',
    honest: 'A ward of up to ten nurses over one or two weeks, with the rules most rosters share. Real hospital rostering adds skills, contracts, weekends, handovers and labour law, but the shape of the search is the same.',
    popText: '24 rosters', ylabel: 'cost J (lower is better)', convFmt: v => nf(v, 1),
    request: () => { const N = names(), wants = [], leave = []; Object.entries(S.req).forEach(([k, v]) => { const [n, d] = k.split('|'); if (!N.includes(n) || +d >= S.days) return; (v === 2 ? leave : wants).push([n, +d]); });
      return { nurses: N, seniors: N.filter(n => S.seniors.has(n)), no_nights: N.filter(n => S.nn.has(n)), days: S.days, need: { ...S.need }, max_days: S.max, w_fair: S.fair, wants_off: wants, leave }; },
    async init(ctx) {
      const m = ctx.meta; S.all = [...m.nurses, ...m.extra]; S.n = m.nurses.length; S.days = 7; S.need = { 1: m.need['1'], 2: m.need['2'], 3: m.need['3'] }; S.max = 5; S.fair = 0;
      S.seniors = new Set(m.seniors); S.nn = new Set(m.no_nights); S.req = {}; m.wants_off.forEach(([n, d]) => { S.req[key(n, DAYS.indexOf(d))] = 1; });
      const nS = QK.slider({ label: 'Nurses', min: 4, max: 10, value: S.n, fmt: v => `${v}`, onChange: v => { S.n = v; reqUI(ctx); ctx.run(); } });
      ctx.ctl.append(
        QK.group('Team & horizon', [nS, h('div', { class: 'lab', html: '<span>Days</span>' }), QK.seg([[7, '1 week'], [14, '2 weeks']], 7, v => { S.days = +v; if (S.days === 14) Object.keys(S.req).forEach(k => { const [n, d] = k.split('|'); if (+d < 7 && S.req[k] === 1) S.req[key(n, +d + 7)] = 1; }); reqUI(ctx); ctx.run(); })]),
        QK.group('Rules', [h('div', { class: 'lab', html: '<span>Morning nurses per day</span>' }), needSeg(1, [1, 2, 3], ctx), h('div', { class: 'lab', html: '<span>Evening</span>' }), needSeg(2, [0, 1, 2], ctx), h('div', { class: 'lab', html: '<span>Night</span>' }), needSeg(3, [1, 2], ctx),
          QK.slider({ label: 'Max days per week', min: 3, max: 7, value: 5, onChange: v => { S.max = v; ctx.run(); } }),
          QK.slider({ label: 'Fairness weight', min: 0, max: 5, step: .5, value: 0, fmt: v => v ? v.toFixed(1) : 'off', onChange: v => { S.fair = v; ctx.run(); }, hint: 'Adds w × (most − fewest shifts worked) to J.' })]),
        QK.group('Say it in plain English', [QK.nlBox({ placeholder: 'Asha is on leave Wednesday, Bhavna prefers no nights, keep it fair', examples: ['Asha is on leave Wednesday, Bhavna prefers no nights, keep it fair', 'add a nurse called Kiran, 2 nights a day', 'Divya would like Friday off, max 4 days'],
          note: 'rules: LEAVE, WANT_OFF, NO_NIGHTS, SENIOR, NEED, MAX_DAYS, FAIR, DAYS, ADD_NURSE', onParse: async t => { const r = await QK.api('/api/domain/roster/intent', { text: t, ctx: { nurses: names(), days: S.days } }); this.apply(r.changes || {}, ctx); return r; } })], false),
        h('div', { class: 'runrow' }, [h('button', { class: 'btn pri runbtn', id: 'csRun', type: 'button', onclick: () => ctx.run() }), h('div', { class: 'help', id: 'csStat' })]));
      ctx.nS = nS;
      ctx.vis.innerHTML = ''; ctx.vis.className = 'cs-vis two';
      ctx.vis.append(h('div', { class: 'vp' }, [h('div', { class: 'vph', html: `<span class="sw" style="background:${C.classical}"></span><b>Classical</b><span class="mut">greedy day-by-day</span><span class="vm mono" id="roMc"></span>` }), h('div', { class: 'vb rgb', id: 'roC' })]),
        h('div', { class: 'vp q' }, [h('div', { class: 'vph', html: `<span class="sw" style="background:${C.qiea}"></span><b>Q-Route</b><span class="mut">quantum-inspired</span><span class="vm mono" id="roMq"></span>` }), h('div', { class: 'vb rgb', id: 'roQ' })]),
        h('div', { class: 'lgd span2', html: `${[1, 2, 3, 0].map(s => `<span><i style="background:${SC[s]};border:1px solid #D2D7CF"></i>${SH[s]}</span>`).join('')}<span><i style="border:2px solid #D9480F"></i>hard rule broken</span><span><i style="border:2px solid #E0A33A"></i>preference missed</span><span><i style="background:#B07D12;border-radius:50%;width:6px;height:6px"></i>asked for day off</span><span>★ senior</span>` }));
      ctx.extra.innerHTML = ''; ctx.extra.className = 'cs-extra two';
      ctx.extra.append(h('div', { class: 'card xp span2' }, [h('div', { class: 'lab', html: '<span>Requests · click a cell</span>' }), h('div', { id: 'roReq' })]),
        h('div', { class: 'card xp' }, [h('div', { class: 'lab', html: '<span>Fairness meter</span>' }), h('div', { id: 'roFair' })]),
        h('div', { class: 'card xp' }, [h('div', { class: 'lab', html: '<span>Rule breaks</span>' }), h('div', { id: 'roIss' })]));
      reqUI(ctx);
    },
    apply(ch, ctx) { let n = 0;
      (ch.add_nurse || []).forEach(nm => { const N = names(); if (N.includes(nm) || S.n >= 10) return; S.all = [...N, nm, ...S.all.slice(S.n).filter(x => x !== nm)]; S.n += 1; n++; });
      if (ch.add_nurse) ctx.nS.set(S.n);
      if (ch.days) { S.days = ch.days; $$('#csCtl .seg').forEach(sg => sg.set && sg.querySelector('[data-v="14"]') && sg.set(S.days)); n++; }
      (ch.leave || []).forEach(([nm, d]) => { S.req[key(nm, d)] = 2; n++; }); (ch.wants_off || []).forEach(([nm, d]) => { S.req[key(nm, d)] = 1; n++; });
      (ch.no_nights || []).forEach(nm => { S.nn.add(nm); n++; }); (ch.seniors || []).forEach(nm => { S.seniors.add(nm); n++; });
      Object.entries(ch.need || {}).forEach(([s, v]) => { S.need[+s] = v; n++; });
      if (ch.max_days) { S.max = ch.max_days; n++; } if (ch.w_fair != null) { S.fair = ch.w_fair; n++; }
      if (n) { const sl = $$('#csCtl input[type=range]'); if (sl[1]) { sl[1].value = S.max; sl[1].dispatchEvent(new Event('input')); } if (sl[2]) { sl[2].value = S.fair; sl[2].dispatchEvent(new Event('input')); }
        $$('#csCtl .cgroup')[1].querySelectorAll('.seg').forEach((sg, k) => sg.set && sg.set(S.need[k + 1])); reqUI(ctx); ctx.run(); } },
    render(r, ctx) {
      const hd = sol => `${sol.issues.length ? `<span class="no">${sol.issues.length} hard</span>` : '<span class="ok">0 hard</span>'} · ${sol.pref} pref`;
      $('#roMc').innerHTML = hd(r.classical); $('#roMq').innerHTML = hd(r.qiea);
      grid($('#roC'), r, r.classical); grid($('#roQ'), r, r.qiea); fairness($('#roFair'), r); issues($('#roIss'), r);
      S.req = {}; r.want_cells.forEach(([i, d]) => S.req[key(r.nurses[i], d)] = 1); r.leave_cells.forEach(([i, d]) => S.req[key(r.nurses[i], d)] = 2); reqUI(ctx);
    },
    verdict(r) { const c = r.classical, q = r.qiea, x = r.random, hard = s => s.gaps + s.rest + s.over + s.leave;
      return `Q-Route: <b class="${hard(q) ? 'no' : 'ok'}">${hard(q)} hard rule breaks</b>, ${q.pref} preference miss${q.pref === 1 ? '' : 'es'}. Greedy day-by-day: ${hard(c)} hard, ${c.pref} preferences.${x ? ` Random search, same budget: ${hard(x)} hard.` : ''}`; },
    metrics(r) { const c = r.classical, q = r.qiea, x = r.random || {}, hard = s => s.gaps + s.rest + s.over + s.leave;
      return { rows: [{ label: 'Hard rule breaks', c: hard(c), q: hard(q), r: x.gaps != null ? hard(x) : null }, { label: 'Preference misses', c: c.pref, q: q.pref, r: x.pref },
        { label: 'Workload fairness', c: c.fairness.workload, q: q.fairness.workload, r: x.fairness && x.fairness.workload, d: 2, better: 'high' }, { label: 'Night fairness', c: c.fairness.nights, q: q.fairness.nights, r: x.fairness && x.fairness.nights, d: 2, better: 'high' },
        { label: 'Shift spread', c: c.fairness.spread, q: q.fairness.spread, r: x.fairness && x.fairness.spread, unit: '' }, { label: 'Cost J', c: c.cost, q: q.cost, r: x.cost, d: 1 }],
        foot: [['Q-Route time', ms(q.time_s)], ['Greedy time', ms(c.time_s)], ['Evaluations', nf(r.evals)], ['Search space', r.space], ['Q-bits', `${r.n_items} × 2`], ['Fairness weight', r.w_fair || 'off']] }; },
    total: s => s.cost,
    breakNote: r => `classical J ${nf(r.classical.cost, 1)} · Q-Route J ${nf(r.qiea.cost, 1)}`,
    heat: { bitLabels: ['b₁', 'b₀'], itemLabel: (r, i) => `${r.nurses[Math.floor(i / r.days.length)]} · ${r.days[i % r.days.length]}` },
    frameView(box, r) { box.innerHTML = ''; const b = h('div', { class: 'fmini rgm' }), cap = h('div', { class: 'fcap mono' }); box.append(b, cap);
      return { set(f) { grid(b, r, { grid: f.grid }, { mini: true }); cap.textContent = `J ${nf(f.cost, 1)}`; } }; },
    csv(r) { const rows = [['solution', 'nurse', ...r.days]]; [['classical', r.classical], ['random', r.random], ['qroute', r.qiea]].forEach(([n, s]) => s && s.grid.forEach((row, i) => rows.push([n, r.nurses[i], ...row.map(v => SH[v])])));
      rows.push([]); rows.push(['solution', 'issue']); [['classical', r.classical], ['qroute', r.qiea]].forEach(([n, s]) => s.issues.forEach(t => rows.push([n, t]))); return rows; },
  };
})();
