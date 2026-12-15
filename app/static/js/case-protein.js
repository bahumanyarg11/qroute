/* Use case 03 — protein folding on a 3D HP lattice. */
(function () {
  const { h, $, $$, svg, esc, nf, ms, C } = QK;
  const DIRS = ['+x', '−x', '+y', '−y', '+z', '−z'];
  const S = { key: 'S1-20', seq: '', sc: {}, play: null };
  const q3d = () => new Promise(r => window.Q3D ? r() : addEventListener('q3d-ready', r, { once: true }));
  const scene = (key, box, o) => { if (S.sc[key] && S.sc[key].canvas.isConnected) return S.sc[key]; const c = h('canvas'); box.append(c, h('div', { class: 'hint', text: 'drag to rotate · scroll to zoom' })); return (S.sc[key] = new Q3D.ProteinScene(c, o)); };
  const hcount = s => [...s].filter(c => c === 'H').length;

  function seqUI(ctx) { const box = $('#prChips'); if (!box) return; box.innerHTML = '';
    [...S.seq].forEach((c, i) => box.append(h('button', { type: 'button', class: 'res ' + c, text: c, title: `residue ${i + 1}: ${c === 'H' ? 'hydrophobic' : 'polar'} · click to flip`,
      onclick: () => { S.seq = S.seq.slice(0, i) + (c === 'H' ? 'P' : 'H') + S.seq.slice(i + 1); S.key = 'custom'; sync(ctx); } })));
    $('#prLen').textContent = `${S.seq.length} residues · ${hcount(S.seq)} H`; $('#prTxt').value = S.seq; }
  function sync(ctx, run = false) { seqUI(ctx); ctx.presets && ctx.presets.set(S.key); if (run) ctx.run(); else { const b = $('#csRun'); if (b) b.classList.add('pulse'); } }
  function rndSeq(n) { let s = ''; for (let i = 0; i < n; i++) s += Math.random() < .5 ? 'H' : 'P'; if (hcount(s) < 3) return rndSeq(n); return s; }

  function contactMap(box, r) { box.innerHTML = ''; const L = r.seq.length, W = Math.min(box.clientWidth || 300, 340), cs = (W - 30) / L, s = svg('svg', { viewBox: `0 0 ${W} ${W}`, class: 'cmap' }, box);
    const set = (con, up) => new Set(con.map(([i, j]) => up ? `${i},${j}` : `${j},${i}`)), A = set(r.classical.contacts, true), B = set(r.qiea.contacts, false);
    for (let i = 0; i < L; i++) { svg('rect', { x: 26 + i * cs, y: 4 + i * cs, width: cs - 1, height: cs - 1, fill: r.seq[i] === 'H' ? '#E8641B' : '#D6DCD7', rx: 1 }, s);
      if (L <= 24 || i % 5 === 0) svg('text', { x: 22, y: 4 + i * cs + cs * .75, 'text-anchor': 'end', class: 'tk2' }, s).textContent = i + 1; }
    for (let i = 0; i < L; i++) for (let j = 0; j < L; j++) { const k = `${i},${j}`, a = A.has(k), b = B.has(k); if (!a && !b) continue;
      const c = svg('circle', { cx: 26 + j * cs + cs / 2 - .5, cy: 4 + i * cs + cs / 2 - .5, r: Math.max(2, cs * .38), fill: a ? C.classical : C.qieaL }, s);
      c.addEventListener('pointermove', e => QK.tip(`H–H contact <b>${Math.min(i, j) + 1}–${Math.max(i, j) + 1}</b> · ${a ? 'classical (upper)' : 'Q-Route (lower)'}`, e)); c.addEventListener('pointerleave', () => QK.tip(null)); }
    box.append(h('div', { class: 'help', html: `Upper triangle: classical contacts (<b>${r.classical.contacts.length}</b>). Lower triangle: Q-Route (<b>${r.qiea.contacts.length}</b>). Diagonal: the chain, <span style="color:#E8641B">H</span> in orange.` })); }

  function overlay(box, sol, extra = '') { let o = box.querySelector('.ov'); if (!o) { o = h('div', { class: 'ov mono' }); box.append(o); }
    o.innerHTML = `energy <b>${sol.energy}</b> · <b>${sol.contacts.length}</b> H–H contacts${sol.clashes ? ` · <span class="no">${sol.clashes} clash${sol.clashes > 1 ? 'es' : ''}</span>` : ''}<br><span class="mut">radius of gyration ${sol.rg} · ${extra}</span>`; }

  async function watch(ctx) { const r = ctx.r; if (!r || !r.search.improvements) return; const sc = S.sc.Q, imp = r.search.improvements, b = $('#prWatch'), box = $('#prQ');
    if (S.play) { S.play.kill(); S.play = null; b.textContent = 'Watch it fold'; sc.morph(r.qiea.xyz, r.qiea.contacts, .4); setTimeout(() => sc.refit(), 450); overlay(box, r.qiea, 'final fold'); return; }
    b.textContent = 'Stop'; sc.setFold(r.seq, imp[0].xyz, imp[0].contacts, 'qiea', { instant: true });
    const tl = S.play = gsap.timeline({ onComplete: () => { S.play = null; b.textContent = 'Watch it fold'; overlay(box, r.qiea, 'final fold'); setTimeout(() => sc.refit(), 400); } });
    imp.forEach((f, k) => tl.add(() => { sc.morph(f.xyz, f.contacts, .32); overlay(box, { energy: f.energy, contacts: f.contacts, clashes: f.clashes, rg: '…' }, `generation ${f.gen} of ${r.search.gens}`); }, k * .42)); }

  QK.cases.protein = {
    n: 3, key: 'protein', tag: 'Biology', title: 'Protein folding', sub: 'Fold an HP chain on a 3D lattice: bury the hydrophobic residues.',
    icon: '<svg viewBox="0 0 48 48"><path d="M8 34c6 0 6-10 12-10s6 10 12 10 6-12 8-20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="8" cy="34" r="3.5" fill="#E8641B"/><circle cx="20" cy="24" r="3.5" fill="currentColor"/><circle cx="32" cy="34" r="3.5" fill="#E8641B"/><circle cx="40" cy="14" r="3.5" fill="currentColor"/></svg>',
    fmtSum: v => Number.isInteger(+v) ? String(v) : (+v).toFixed(1), baseShort: 'greedy', endpoint: '/api/domain/protein', explain: '/api/domain/protein/explain',
    headline: 'Fold the chain. <span class="grad">Hide the oil.</span>',
    lead: 'A protein folds so that its water-hating (hydrophobic, H) residues pack together inside. Find the 3D shape of an H/P chain on a cubic lattice with the most H–H contacts.',
    problemTitle: 'A shape decided by water.', problemMut: 'Every turn changes every contact after it.',
    problem: ['In the <b>HP model</b> each residue is either hydrophobic (H) or polar (P). The chain lives on a 3D cubic lattice: each residue sits one step from the last, and no two residues may share a site.',
      'The fold’s energy is minus the number of H–H pairs that touch without being neighbours in the chain. More contacts means a more compact, more stable core. Finding the best fold is NP-hard even in this toy model.',
      'The usual quick method grows the chain one residue at a time and takes whichever step looks best right now. It cannot look ahead, so early turns block good contacts later. Q-Route chooses every turn of the chain at once.'],
    impact: [['Why folding matters', 'A protein’s shape decides what it does; misfolding is involved in many diseases.'], ['Why it is hard', 'The number of folds grows exponentially with chain length: 3.8 × 10¹² for 20 residues here.'], ['Why a toy model', 'HP folding is the standard benchmark for testing search methods before real force fields.']],
    facts: (m, r) => [['Sequence', r ? (r.seq_key === 'custom' ? 'custom' : r.seq_key) : 'S1-20'], ['Length', r ? `${r.length} residues · ${r.h_count} H` : '20 residues · 10 H'], ['Lattice', '3D cubic, 6 directions per step'],
      ['Q-bits', r ? `${r.n_items} bonds × 3 = ${r.n_items * 3}` : '19 bonds × 3 = 57'], ['Search space', r ? r.space : '3.8e+12'], ['Q-populations', `${m.runs} independent, best kept`],
      ['Population × generations', r && r.search ? `${r.search.pop} × ${r.search.gens}` : `${m.pop} × ${m.gens}`], ['Baseline', 'greedy chain growth']],
    enc: { title: 'One bond, three Q-bits.', mut: 'Which way the chain turns.', bits: 3, bitLabels: ['b₂', 'b₁', 'b₀'],
      lead: 'Each bond between two residues gets three Q-bits. Their value, 0 to 7, picks one of the six lattice directions (codes 6 and 7 wrap round to +x and −x). The whole fold is read off bond by bond from the first residue.',
      rows: m => [0, 1, 2].map(k => ({ label: `bond ${k + 1}`, sub: `${m.presets['S1-20'][k]} → ${m.presets['S1-20'][k + 1]}` })),
      decode: v => { const n = v[0] * 4 + v[1] * 2 + v[2]; return { text: `${n} → step ${DIRS[n % 6]}`, sub: n >= 6 ? 'code wraps round' : 'next residue, one site away' }; },
      note: `<b>Clashes</b> (two residues on one site) are allowed while searching but cost +2 each, so the search can pass through them; the final fold is scored strictly with +10 per clash. Three independent Q-populations run and the best valid fold is kept.` },
    cost: { lead: 'Contacts are rewarded, clashes are punished. The fold’s energy is the number to minimise.',
      formula: 'J = −(H–H contacts) + 10 · clashes',
      terms: [{ key: 'contacts', label: 'H–H contacts', kind: 'reward', color: C.qieaL, text: 'Each pair of H residues on neighbouring lattice sites that are not next to each other in the chain lowers J by 1.' },
        { key: 'clash', label: 'Clashes × 10', kind: 'penalty', color: '#D9480F', text: 'Two residues on the same site are physically impossible. During the search they cost +2 each; the final answer is scored at +10.' }] },
    labLead: 'Pick a benchmark chain, type your own H/P sequence (6–40 residues), or click residues to flip them. Then race greedy growth against Q-Route and watch the fold settle.',
    honest: 'The HP lattice model is a classic toy for testing search methods, not a structure predictor. Real folding needs all-atom force fields and is what tools like AlphaFold address. The numbers here are exact for the model.',
    popText: '30 folds (three populations)', ylabel: 'energy J (lower is better)', convFmt: v => nf(v, 0), runsText: r => `× ${r.runs.length} populations`,
    request: () => ({ seq: S.key === 'custom' ? S.seq : S.key }),
    async init(ctx) {
      const m = ctx.meta; S.key = 'S1-20'; S.seq = m.presets['S1-20'];
      ctx.presets = QK.seg([['S1-20', 'S1-20', '20'], ['S2-24', 'S2-24', '24'], ['S3-36', 'S3-36', '36'], ['custom', 'Custom', 'your own']], S.key, k => { if (k === 'custom') { S.key = 'custom'; sync(ctx); $('#prTxt').focus(); return; } S.key = k; S.seq = m.presets[k]; sync(ctx, true); }, 'four');
      const txt = h('input', { type: 'text', id: 'prTxt', spellcheck: 'false', 'aria-label': 'HP sequence', maxlength: m.max_len + 10, class: 'mono' });
      txt.addEventListener('input', () => { const v = txt.value.toUpperCase().replace(/[^HP]/g, ''); txt.classList.toggle('bad', v.length < m.min_len || v.length > m.max_len); });
      txt.addEventListener('change', () => { const v = txt.value.toUpperCase().replace(/[^HP]/g, ''); if (v.length < m.min_len || v.length > m.max_len) { QK.toast(`Use ${m.min_len}–${m.max_len} letters of H and P`, 'var(--wa)'); txt.value = S.seq; return; }
        S.seq = v; S.key = Object.keys(m.presets).find(k => m.presets[k] === v) || 'custom'; sync(ctx, true); });
      ctx.ctl.append(
        QK.group('Sequence', [ctx.presets, h('div', { class: 'lab', style: 'margin-top:12px', html: '<span>Residues · click to flip H ↔ P</span><b id="prLen"></b>' }), h('div', { class: 'chips', id: 'prChips' }), txt,
          h('div', { class: 'brow' }, [h('button', { class: 'btn sm', type: 'button', text: 'Random', onclick: () => { S.seq = rndSeq(S.seq.length); S.key = 'custom'; sync(ctx, true); } }),
            h('button', { class: 'btn sm', type: 'button', text: '+ residue', onclick: () => { if (S.seq.length >= m.max_len) return; S.seq += 'H'; S.key = 'custom'; sync(ctx); } }),
            h('button', { class: 'btn sm', type: 'button', text: '− residue', onclick: () => { if (S.seq.length <= m.min_len) return; S.seq = S.seq.slice(0, -1); S.key = 'custom'; sync(ctx); } })]),
          h('div', { class: 'help', text: `H = hydrophobic, P = polar. ${m.min_len}–${m.max_len} residues; chains over 24 use a smaller search budget to stay fast.` })]),
        h('div', { class: 'runrow' }, [h('button', { class: 'btn pri runbtn', id: 'csRun', type: 'button', onclick: () => { $('#csRun').classList.remove('pulse'); ctx.run(); } }), h('div', { class: 'help', id: 'csStat' })]));
      seqUI(ctx);
      ctx.vis.innerHTML = ''; ctx.vis.className = 'cs-vis two';
      ctx.vis.append(h('div', { class: 'vp' }, [h('div', { class: 'vph', html: `<span class="sw" style="background:${C.classical}"></span><b>Classical</b><span class="mut">greedy chain growth</span><span class="vm mono" id="prMc"></span>` }), h('div', { class: 'vb v3d', id: 'prC' })]),
        h('div', { class: 'vp q' }, [h('div', { class: 'vph' }, [h('span', { class: 'sw', style: `background:${C.qiea}` }), h('b', { text: 'Q-Route' }), h('span', { class: 'vm mono', id: 'prMq' }), h('button', { class: 'btn sm ac', id: 'prWatch', type: 'button', text: 'Watch it fold', onclick: () => watch(ctx) })]), h('div', { class: 'vb v3d', id: 'prQ' })]));
      ctx.extra.innerHTML = ''; ctx.extra.className = 'cs-extra two';
      ctx.extra.append(h('div', { class: 'card xp' }, [h('div', { class: 'lab', html: '<span>Contact map · who touches whom</span>' }), h('div', { id: 'prMap' })]),
        h('div', { class: 'card xp' }, [h('div', { class: 'lab', html: '<span>Three independent Q-populations</span>' }), h('div', { id: 'prRuns' }),
          h('div', { class: 'lgd', html: `<span><i style="background:#E8641B"></i>H residue</span><span><i style="background:#E9EEE9;border:1px solid #CCD3CD"></i>P residue</span><span><i style="background:#D4A000"></i>H–H contact</span><span><i style="background:#D9480F"></i>clash</span>` })]));
      await q3d();
    },
    async render(r, ctx) {
      if (S.play) { S.play.kill(); S.play = null; $('#prWatch').textContent = 'Watch it fold'; }
      await q3d(); const c = scene('C', $('#prC')), q = scene('Q', $('#prQ'));
      c.setFold(r.seq, r.classical.xyz, r.classical.contacts, 'classical'); q.setFold(r.seq, r.qiea.xyz, r.qiea.contacts, 'qiea');
      overlay($('#prC'), r.classical, `${ms(r.classical.time_s)}`); overlay($('#prQ'), r.qiea, `${ms(r.qiea.time_s)}`);
      $('#prMc').innerHTML = `${r.classical.contacts.length} contacts`; $('#prMq').innerHTML = `${r.qiea.contacts.length} contacts`;
      contactMap($('#prMap'), r);
      const best = Math.min(...r.runs.map(x => x.energy + 10 * x.clashes));
      $('#prRuns').innerHTML = `<table class="mt"><tr><th>Population</th><th>Seed</th><th>Energy</th><th>Clashes</th><th></th></tr>${r.runs.map((x, i) => `<tr class="${x.energy + 10 * x.clashes === best ? 'on' : ''}"><td>#${i + 1}</td><td class="mono">${x.seed}</td><td class="mono">${x.energy}</td><td class="mono">${x.clashes}</td><td>${x.energy + 10 * x.clashes === best ? '✓ kept' : ''}</td></tr>`).join('')}</table>`
        + (r.random ? `<div class="help">Random search with the same ${nf(r.evals)} evaluations: energy ${r.random.energy}, ${r.random.contacts.length} contacts${r.random.clashes ? `, <b class="no">${r.random.clashes} clash${r.random.clashes > 1 ? 'es' : ''} — not a valid fold</b>` : ''}.</div>` : '');
      S.seq = r.seq; seqUI(ctx); $('#csRun').classList.remove('pulse');
    },
    verdict(r) { const c = r.classical, q = r.qiea, x = r.random;
      return `Q-Route: <b class="ok">${q.contacts.length} H–H contacts</b> (energy ${q.energy})${q.clashes ? `, <b class="no">${q.clashes} clash</b>` : ', no clashes'}. Greedy growth: ${c.contacts.length} contacts.${x ? ` Random search, same budget: ${x.contacts.length} contacts${x.clashes ? ` but ${x.clashes} clash${x.clashes > 1 ? 'es' : ''} (invalid)` : ''}.` : ''}`; },
    metrics(r) { const c = r.classical, q = r.qiea, x = r.random || {}, rn = x.clashes ? `${x.clashes} clash · invalid` : '';
      return { rows: [{ label: 'H–H contacts', c: c.contacts.length, q: q.contacts.length, r: x.contacts && x.contacts.length, better: 'high', rnote: rn }, { label: 'Energy', c: c.energy, q: q.energy, r: x.energy, rnote: rn },
        { label: 'Clashes', c: c.clashes, q: q.clashes, r: x.clashes }, { label: 'Radius of gyration', c: c.rg, q: q.rg, r: x.rg, d: 2 }],
        foot: [['Q-Route time', ms(q.time_s)], ['Greedy time', ms(c.time_s)], ['Evaluations', nf(r.evals)], ['Search space', r.space], ['Q-bits', `${r.n_items} × 3`], ['Populations', `${r.runs.length} × ${r.search.pop}`]] }; },
    total: s => s.energy + 10 * s.clashes,
    breakNote: r => `classical J ${r.classical.energy + 10 * r.classical.clashes} · Q-Route J ${r.qiea.energy + 10 * r.qiea.clashes}`,
    heat: { bitLabels: ['b₂', 'b₁', 'b₀'], itemLabel: (r, i) => `bond ${i + 1} (${r.seq[i]}→${r.seq[i + 1]})` },
    frameView(box, r) { box.innerHTML = ''; const b = h('div', { class: 'fmini v3d' }), cap = h('div', { class: 'fcap mono' }); box.append(b, cap); let sc = null;
      q3d().then(() => { if (!b.isConnected) return; if (S.sc.F) S.sc.F.dispose(); const c = h('canvas'); b.append(c); sc = S.sc.F = new Q3D.ProteinScene(c, { autoRotate: true }); sc.setFold(r.seq, r.qiea.xyz, r.qiea.contacts, 'qiea', { instant: true }); });
      return { set(f) { if (sc) sc.morph(f.xyz, f.contacts, .16); cap.innerHTML = `energy ${f.energy} · ${f.contacts.length} contacts${f.clashes ? ` · <span class="no">${f.clashes} clash${f.clashes > 1 ? 'es' : ''}</span>` : ''}`; } }; },
    csv(r) { const rows = [['solution', 'residue', 'type', 'x', 'y', 'z']];
      [['classical', r.classical], ['random', r.random], ['qroute', r.qiea]].forEach(([n, sol]) => sol && sol.xyz.forEach((p, i) => rows.push([n, i + 1, r.seq[i], ...p])));
      rows.push([]); rows.push(['solution', 'energy', 'contacts', 'clashes', 'rg']); [['classical', r.classical], ['random', r.random], ['qroute', r.qiea]].forEach(([n, s]) => s && rows.push([n, s.energy, s.contacts.length, s.clashes, s.rg])); return rows; },
    leave() { if (S.play) S.play.kill(); S.play = null; Object.values(S.sc).forEach(s => { try { s.dispose(); } catch (e) {} }); S.sc = {}; },
  };
})();
