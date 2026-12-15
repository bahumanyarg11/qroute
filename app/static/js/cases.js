/* Q-Route live demo: one deep, deep-linkable page per problem (#/demo/<name>[/<section>]); #/console keeps the guided network console.
   window.QCases = { hub(page), build(page, name), mount(page, name, sec), leave(), title(name), scrollTo(sec) } */
(function () {
  const { h, $, $$, api, esc, nf, ms, C } = QK;
  const ORDER = ['network', 'fleet', 'protein', 'drug', 'roster'];
  const SEC = [['problem', 'Problem'], ['encoding', 'Encoding'], ['cost', 'Cost'], ['lab', 'Live lab'], ['search', 'Inside the search'], ['explain', 'Explain']];
  let CUR = null;
  const D = n => QK.cases[n];

  /* ------------------------------------------------------------------ hub (#/cases) */
  function hub(page) {
    const grid = $('#hubGrid', page), tb = $('#cmpTable', page);
    if (!grid || grid.dataset.built) return; grid.dataset.built = 1;
    ORDER.forEach(n => { const d = D(n);
      grid.append(h('a', { class: 'card spot hubc', href: `#/demo/${n}`, 'data-r': true, 'data-case': n }, [
        h('div', { class: 'hk', html: `<span>0${d.n} · ${esc(d.tag)}</span><svg class="i"><use href="#i-arrow"/></svg>` }),
        h('div', { class: 'hico', html: d.icon || '' }),
        h('h3', { class: 'h3', text: d.title }), h('p', { text: d.sub }),
        h('div', { class: 'hv', 'data-sum': n, html: '<span class="mut">loading result…</span>' })])); });
    QK.SUMMARY.get().then(S => { if (!S) return; fillSummaries(document, S); table(tb, S); });
  }
  function fillSummaries(root, S) {
    $$('[data-sum]', root).forEach(e => { const s = S[e.dataset.sum]; if (!s) return; const d = D(e.dataset.sum);
      e.innerHTML = `<b>${esc(d.fmtSum(s.qiea))}</b><span>${esc(s.metric.replace(/ \(.*\)/, ''))}</span><em>vs ${esc(d.fmtSum(s.classical))} classical · ${esc(d.fmtSum(s.random))} random search</em>`; }); }
  function table(tb, S) {
    if (!tb) return; tb.innerHTML = '';
    const space = v => { v = String(v); let m = v.match(/^10\^([\d.]+)$/); if (m) return `10<sup>${m[1]}</sup>`; m = v.match(/^([\d.]+)e\+?(\d+)$/); return m ? `${m[1]} × 10<sup>${+m[2]}</sup>` : esc(v); };
    tb.append(h('tr', {}, ['Use case', 'Encoding', 'Search space', 'Metric', 'Classical', 'Random search', 'Q-Route', 'Time · evaluations'].map(t => h('th', { text: t }))));
    ORDER.forEach(n => { const s = S[n], d = D(n); if (!s) return;
      tb.append(h('tr', {}, [h('td', { html: `<a href="#/demo/${n}" class="tlink">${esc(s.title)}</a><small>vs ${esc(s.baseline)}</small>` }), h('td', { html: `${esc(s.items)}<small>${s.qbits} Q-bits (${s.bits} each)</small>` }),
        h('td', { class: 'mono', html: space(s.space) }), h('td', { text: s.metric }),
        h('td', { class: 'mono', text: d.fmtSum(s.classical) }), h('td', { class: 'mono wa', text: d.fmtSum(s.random) + (s.random_note ? ' *' : '') }),
        h('td', { class: 'mono q', text: d.fmtSum(s.qiea) }), h('td', { class: 'mono', html: `${s.time_s.toFixed(2)} s<small>${nf(s.evals)} evals</small>` })])); });
    const note = S.protein && S.protein.random_note ? `* Protein random search: ${S.protein.random_note}. ` : '';
    const tn = (tb.closest('.tcard') || tb.parentElement).querySelector('.tnote'); if (tn) tn.textContent = `${note}${S._meta.note}`;
  }

  /* ------------------------------------------------------------------ deep page skeleton (built before reveals are registered) */
  function build(page, name) {
    leave(); const d = D(name); if (!d) return; page.innerHTML = ''; page.dataset.case = name;
    const idx = ORDER.indexOf(name), prev = ORDER[(idx + 4) % 5], next = ORDER[(idx + 1) % 5];
    const sec = (id, kids, cls = '') => h('section', { class: 'csec ' + cls, id: 'cs-' + id, 'data-sec': id }, kids);
    const head = (eyebrow, title, mut, lead) => h('div', { class: 'sec-head' }, [h('span', { class: 'eyebrow', 'data-r': true, html: `<i></i>${esc(eyebrow)}` }),
      h('h2', { class: 'h2', 'data-split': true, html: esc(title) + (mut ? ` <span class="mut">${esc(mut)}</span>` : '') }), lead ? h('p', { class: 'lead', 'data-r': true, html: lead }) : null]);
    const hero = h('div', { class: 'cs-hero' }, [h('div', { class: 'wrap cs-hw' }, [
      h('div', {}, [h('span', { class: 'eyebrow', 'data-h': true, html: `<i></i>Live demo · problem 0${d.n} of 05 · ${esc(d.tag)}` }),
        h('h1', { class: 'h1 cs-title', 'data-split': true, html: d.headline }),
        h('p', { class: 'lead', 'data-h': true, text: d.lead }),
        h('div', { class: 'ctas', 'data-h': true }, [h('button', { class: 'btn pri lg mag', type: 'button', onclick: () => scrollTo('lab'), html: 'Open the live lab <svg class="i arr"><use href="#i-arrow"/></svg>' }),
          h('button', { class: 'btn lg mag', type: 'button', onclick: () => scrollTo('encoding'), text: 'How it is encoded' }),
          name === 'network' ? h('a', { class: 'btn lg mag', href: '#/console', title: 'The guided, full-screen network console with Present mode', html: '<svg class="i" style="fill:currentColor;stroke:none"><use href="#i-play"/></svg>Present mode' }) : null])]),
      h('div', { class: 'cs-res', 'data-h': true, id: 'csRes' }, [h('div', { class: 'mut', text: 'Loading the measured result…' })])])]);
    const nav = h('nav', { class: 'cs-nav', id: 'csNav', 'aria-label': 'Sections' }, [h('div', { class: 'wrap' }, [h('b', { text: d.title }),
      h('div', { class: 'cs-nl' }, SEC.map(([id, t], i) => h('button', { type: 'button', 'data-go': id, onclick: () => scrollTo(id), html: `<span class="sn">${i + 1}</span>${esc(t)}` })))])]);
    const problem = sec('problem', [h('div', { class: 'wrap' }, [head('The problem', d.problemTitle, d.problemMut),
      h('div', { class: 'cs-prob' }, [h('div', { class: 'cs-ptext', 'data-r': true }, d.problem.map(p => h('p', { html: p }))),
        h('div', { class: 'card cs-facts', 'data-r': true }, [h('div', { class: 'lab', html: '<span>This instance</span>' }), h('dl', { id: 'csFacts' })])]),
      h('div', { class: 'cs-impact' }, d.impact.map(([k, v]) => h('div', { class: 'card spot', 'data-r': true }, [h('b', { text: k }), h('span', { text: v })])))])]);
    const enc = sec('encoding', [h('div', { class: 'wrap' }, [head('Encoding', d.enc.title, d.enc.mut, d.enc.lead),
      h('div', { class: 'card cs-enc', 'data-r': true }, [h('div', { id: 'csEnc' }), h('div', { class: 'cs-encn', html: d.enc.note })])])]);
    const cost = sec('cost', [h('div', { class: 'wrap' }, [head('Cost function', 'One number per candidate.', 'Lower is better.', d.cost.lead),
      h('div', { class: 'card cs-form', 'data-r': true, html: `<span class="lab"><span>Cost J</span></span><div class="eqn">${d.cost.formula}</div>` }),
      h('div', { class: 'cs-terms' }, d.cost.terms.map(t => h('div', { class: 'card cs-term ' + t.kind, 'data-r': true }, [
        h('div', { class: 'tk', html: `<i style="background:${t.color}"></i>${t.kind === 'reward' ? 'rewards' : 'penalises'}` }), h('b', { text: t.label }), h('p', { html: t.text })]))),
      h('div', { class: 'card cs-break', 'data-r': true }, [h('div', { class: 'lab', html: '<span>Where the cost comes from, in the current lab run</span><b id="csBreakT"></b>' }), h('div', { id: 'csBreak', html: '<div class="help">Runs with the live lab below.</div>' })])])]);
    const lab = sec('lab', [h('div', { class: 'wrap' }, [head('Live lab', d.labTitle || 'Change the problem. Re-run both.', null, d.labLead),
      h('div', { class: 'cs-verdict', id: 'csVerdict', 'data-r': true, html: '<span class="mut">Running the first race…</span>' }),
      h('div', { class: 'cs-lab', 'data-r': true }, [h('div', { class: 'cs-ctl', id: 'csCtl' }),
        h('div', { class: 'cs-main' }, [h('div', { class: 'cs-vis', id: 'csVis' }), h('div', { class: 'cs-extra', id: 'csExtra' })])]),
      h('div', { class: 'cs-mets', id: 'csMets', 'data-r': true }),
      h('div', { class: 'cs-warn', id: 'csWarn' })])]);
    const search = sec('search', [h('div', { class: 'wrap' }, [head('Inside the search', 'Watch the Q-bits make up their mind.', null,
      `Every generation the population of ${d.popText || '16'} measures the register, scores each sample with J and rotates every Q-bit by 0.025π toward the best so far. The amber line is the control: the same sampler and the same number of evaluations, with the rotation gate switched off.`),
      h('div', { class: 'cs-sg' }, [h('div', { class: 'cs-panel', 'data-r': true }, [h('div', { class: 'cs-ph', html: '<b>Convergence</b><span class="lg"><span><i class="q"></i>Q-Route best</span><span><i class="m"></i>population mean</span><span><i class="r"></i>random search</span><span><i class="b"></i>classical</span></span>' }), h('div', { id: 'csConv', class: 'cs-conv' })]),
        h('div', { class: 'cs-panel light', 'data-r': true }, [h('div', { class: 'cs-ph', html: '<b>Best solution at this generation</b><span id="csFrameT" class="mono"></span>' }), h('div', { id: 'csFrame', class: 'cs-frame' })])]),
      h('div', { class: 'cs-panel', 'data-r': true }, [h('div', { class: 'cs-ph', html: `<b>Q-bit register · P(1) per Q-bit</b><span class="lg"><span><i style="background:${QK.pColor(0)}"></i>0</span><span><i style="background:${QK.pColor(.5)}"></i>superposed</span><span><i style="background:${QK.pColor(1)}"></i>1</span></span>` }),
        h('div', { id: 'csHeat', class: 'cs-heat' }), h('div', { id: 'csReplay', class: 'replay' })]),
      h('div', { class: 'cs-sfoot', id: 'csSFoot' })])], 'dark');
    const explain = sec('explain', [h('div', { class: 'wrap' }, [head('Explain', 'Why did it win?', 'In plain English.',
      'The summary is written by the code from the measured numbers. The button asks the LLM to explain the same facts; with no API key the offline explainer answers instead. The LLM never chooses the answer.'),
      h('div', { class: 'cs-exg' }, [h('div', { class: 'card cs-ex', 'data-r': true }, [h('div', { class: 'lab', html: '<span>Explanation</span><span class="src" id="csSrc">summary</span>' }), h('div', { id: 'csExp', class: 'cs-ext mut', text: 'Run the lab to get a result.' }),
        h('div', { class: 'cs-exb' }, [h('button', { class: 'btn ac', id: 'csExpBtn', type: 'button', html: '<svg class="i" style="width:16px;height:16px"><use href="#i-enter"/></svg>Explain this result' }),
          h('button', { class: 'btn', id: 'csJson', type: 'button', text: 'Export JSON' }), h('button', { class: 'btn', id: 'csCsv', type: 'button', text: 'Export CSV' })])]),
        h('div', { class: 'card cs-honest', 'data-r': true }, [h('b', { text: 'Honest scale' }), h('p', { html: d.honest })])])])]);
    const foot = h('div', { class: 'wrap cs-pn' }, [h('a', { class: 'card spot', href: `#/demo/${prev}`, html: `<span>← Previous problem</span><b>${esc(D(prev).title)}</b>` }),
      h('a', { class: 'card spot', href: `#/demo/${next}`, html: `<span>Next problem →</span><b>${esc(D(next).title)}</b>` })]);
    page.append(hero, nav, problem, enc, cost, lab, search, explain, foot,
      h('footer', {}, [h('div', { class: 'wrap' }, [h('span', { text: `Q-Route Engine · ${d.title}` }), h('a', { href: '#/results', class: 'mut', text: 'Results for all five →' })])]));
  }

  /* ------------------------------------------------------------------ mount: wire the lab, first run */
  async function mount(page, name, sec) {
    const d = D(name); if (!d) return;
    const ctx = CUR = { name, d, page, r: null, busy: false, alive: true, ctl: $('#csCtl'), vis: $('#csVis'), extra: $('#csExtra'), run, toast: QK.toast, meta: null };
    navSpy();
    QK.SUMMARY.get().then(S => { if (S && S[name] && CUR === ctx) heroCard(d, S[name]); });
    const meta = ctx.meta = (await QK.META.get())[name];
    if (CUR !== ctx) return;
    facts(d.facts(meta, null));
    const encBox = $('#csEnc'); ctx.enc = QK.encoding(encBox, { bits: d.enc.bits, bitLabels: d.enc.bitLabels, rows: d.enc.rows(meta), decode: (v, k) => d.enc.decode(v, k, meta) });
    $('#csExpBtn').onclick = () => explainLLM(ctx); $('#csJson').onclick = () => exportJSON(ctx); $('#csCsv').onclick = () => exportCSV(ctx);
    await d.init(ctx);
    if (sec) setTimeout(() => scrollTo(sec, true), 380);
    run();
  }
  async function run(extra) {
    const ctx = CUR; if (!ctx || ctx.busy) { if (ctx) ctx.queued = true; return; }
    ctx.busy = true; ctx.queued = false; const d = ctx.d, body = Object.assign(d.request(ctx), { control: true, trace: true }, extra || {});
    ctx.vis.classList.add('busy'); setStatus(ctx, 'racing');
    try {
      const r = await api(d.endpoint, body); if (CUR !== ctx) return;
      if (r.error) { setStatus(ctx, 'error', r.error); QK.toast(r.error, 'var(--bad)'); return; }
      ctx.r = r; ctx.body = body; ctx.vis.classList.remove('busy');
      await d.render(r, ctx);
      verdict(ctx); QK.metrics($('#csMets'), ...(() => { const m = d.metrics(r, ctx); return [m.rows, m.foot]; })());
      breakdown(ctx); search(ctx); facts(d.facts(ctx.meta, r)); summary(ctx);
      const w = (r.warnings || []).concat(r.unroutable && r.unroutable.length ? [`${r.unroutable.length} flow(s) have no path left after the cuts and are left out.`] : []);
      $('#csWarn').innerHTML = w.map(t => `<div class="vd wa">⚠ ${esc(t)}</div>`).join('');
      setStatus(ctx, 'done');
    } catch (e) { if (CUR === ctx) { setStatus(ctx, 'error', e.message); QK.toast('Request failed: ' + e.message, 'var(--bad)'); } }
    finally { if (CUR === ctx) { ctx.busy = false; ctx.vis.classList.remove('busy'); if (ctx.queued) run(); } }
  }
  function setStatus(ctx, st, msg) { const b = $('#csRun'); if (!b) return; b.disabled = st === 'racing';
    b.innerHTML = st === 'racing' ? '<span class="spin"></span>Racing…' : '<svg class="i" style="fill:currentColor;stroke:none"><use href="#i-play"/></svg>Run both';
    const s = $('#csStat'); if (s) s.innerHTML = st === 'error' ? `<span class="no">✕ ${esc(msg)}</span>` : st === 'done' && ctx.r ? `last race: Q-Route ${ms(ctx.r.qiea.time_s)} · ${nf(ctx.r.evals)} candidates scored` : st === 'racing' ? 'running Q-Route, the classical baseline and the random-search control…' : ''; }

  function heroCard(d, s) { const box = $('#csRes'); if (!box) return; const f = d.fmtSum, hi = /higher/.test(s.metric);
    const vals = [['Classical', s.classical, C.classical, s.baseline], ['Random search', s.random, C.random, s.random_note || 'same budget, rotation off'], ['Q-Route', s.qiea, C.qiea, `${s.time_s.toFixed(2)} s · ${nf(s.evals)} evaluations`]];
    const mx = Math.max(...vals.map(v => Math.abs(v[1])), 1e-9);
    box.innerHTML = ''; box.append(h('div', { class: 'lab', html: `<span>${esc(s.metric)}</span><span class="mut">${hi ? 'higher is better' : 'lower is better'}</span>` }),
      ...vals.map(([k, v, c, sub]) => h('div', { class: 'rr2' }, [h('div', { class: 'rk', html: `<i style="background:${c}"></i>${esc(k)}` }), h('div', { class: 'rb' }, [h('i', { style: `background:${c};width:0`, 'data-w': Math.max(2, Math.abs(v) / mx * 100) })]),
        h('b', { class: 'mono', text: f(v) }), h('small', { text: sub })])),
      h('div', { class: 'help', text: `Default instance: ${s.scenario}. The classical method always gives the same answer; Q-Route and random search are the average of 10 runs${s.qiea_range && s.qiea_range[0] !== s.qiea_range[1] ? ` (Q-Route ranged ${f(s.qiea_range[0])} to ${f(s.qiea_range[1])})` : ''}.` }));
    $$('.rb i', box).forEach((e, i) => gsap.to(e, { width: e.dataset.w + '%', duration: 1.2, delay: .5 + i * .12, ease: 'expo.out' })); }
  function facts(rows) { const dl = $('#csFacts'); if (!dl) return; dl.innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join(''); }
  function verdict(ctx) { const v = ctx.d.verdict(ctx.r, ctx), box = $('#csVerdict');
    box.innerHTML = `<span class="vt">${v}</span><span class="vs"><span><i style="background:${C.classical}"></i>classical</span><span><i style="background:${C.random}"></i>random search</span><span><i style="background:${C.qiea}"></i>Q-Route</span></span>`;
    gsap.from(box.firstChild, { opacity: 0, y: 6, duration: .4 }); }
  function breakdown(ctx) { const r = ctx.r, d = ctx.d, tot = x => d.total ? d.total(x) : Object.values(x.terms).reduce((a, b) => a + (+b || 0), 0), sols = [{ name: 'Classical', color: C.classical, terms: r.classical.terms, total: tot(r.classical) }];
    if (r.random) sols.push({ name: 'Random search', color: C.random, terms: r.random.terms, total: tot(r.random) });
    sols.push({ name: 'Q-Route', color: C.qiea, terms: r.qiea.terms, total: tot(r.qiea) });
    QK.costBars($('#csBreak'), sols, d.cost.terms.map(t => ({ key: t.key, label: t.label, color: t.color })));
    $('#csBreakT').textContent = d.breakNote ? d.breakNote(r) : ''; }
  function summary(ctx) { const e = $('#csExp'); e.className = 'cs-ext'; e.textContent = ctx.r.summary || ''; const s = $('#csSrc'); s.className = 'src'; s.textContent = 'summary from the code'; }

  /* ------------------------------------------------------------------ inside the search: convergence + heatmap + replay */
  function search(ctx) {
    const r = ctx.r, d = ctx.d, S = r.search; if (!S || !S.snaps) return;
    if (ctx.rep) ctx.rep.stop();
    const fv = ctx.frameV = d.frameView($('#csFrame'), r, ctx);
    const setF = g => { const f = QK.frameAt(S.improvements, g); if (f && fv) fv.set(f, g); $('#csFrameT').textContent = f ? `gen ${f.gen} · J ${nf(f.cost, Math.abs(f.cost) < 100 ? 2 : 1)}` : ''; };
    const conv = ctx.conv = QK.convergence($('#csConv'), S, { fmt: d.convFmt, ylabel: d.ylabel, baseName: d.baseShort,
      onHover: g => { conv.setCursor(g); }, onPick: g => { const i = S.snap_gens.findIndex(x => x >= g); ctx.rep.stop(); ctx.rep.set(i < 0 ? S.snaps.length - 1 : i); } });
    const heat = ctx.heat = QK.heatmap($('#csHeat'), S.snaps, { bitLabels: d.heat.bitLabels, itemLabel: i => d.heat.itemLabel(r, i, ctx) });
    ctx.rep = QK.replay($('#csReplay'), S, { onFrame: (i, g) => { heat.set(i); conv.setCursor(g); setF(g); } });
    heat.set(S.snaps.length - 1); setF(S.gens); conv.setCursor(null);
    $('#csConv').onpointerleave = () => conv.setCursor(ctx.rep.playing() || ctx.rep.idx() < S.snaps.length - 1 ? ctx.rep.gen() : null);
    const nT = (S.tunnels || []).length, first = S.improvements && S.improvements.length ? S.improvements[S.improvements.length - 1].gen : 0;
    $('#csSFoot').innerHTML = [['θ starts at', S.theta0 + ' (P = ½)'], ['rotation step', S.dtheta], ['θ clamped to', S.clamp], ['population × generations', `${S.pop} × ${S.gens}${d.runsText ? ' ' + d.runsText(r) : ''}`],
      ['evaluations', nf(S.evals)], ['last improvement', `gen ${first}`], ['tunnelling events', `${nT} (orange ticks)`], ['tunnelling rule', S.tunnel]]
      .map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
    if (!ctx.autoplayed) { ctx.autoplayed = true; ScrollTrigger.create({ trigger: '#csHeat', start: 'top 75%', once: true, onEnter: () => { if (CUR === ctx && ctx.rep && !ctx.rep.playing()) ctx.rep.play(); } }); }
  }

  /* ------------------------------------------------------------------ explain + export */
  async function explainLLM(ctx) { if (!ctx.r) return; const e = $('#csExp'), s = $('#csSrc'), b = $('#csExpBtn'); e.className = 'cs-ext mut'; e.textContent = 'Asking the explainer…'; b.disabled = true;
    try { const r = await api(ctx.d.explain, { facts: ctx.r.facts, summary: ctx.r.summary }); if (CUR !== ctx) return;
      s.className = 'src' + (r.source === 'offline' ? '' : ' llm'); s.textContent = r.source === 'offline' ? 'offline explainer · no API key' : r.source; e.className = 'cs-ext'; await QK.stream(e, r.text); }
    catch (err) { e.textContent = 'Explain failed: ' + err.message; } finally { b.disabled = false; } }
  function stamp() { return new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-'); }
  function exportJSON(ctx) { if (!ctx.r) return; QK.download(`qroute-${ctx.name}-${stamp()}.json`, JSON.stringify({ request: ctx.body, result: ctx.r }, null, 1)); QK.toast('Exported the full result as JSON'); }
  function exportCSV(ctx) { if (!ctx.r) return; QK.download(`qroute-${ctx.name}-${stamp()}.csv`, QK.csv(ctx.d.csv(ctx.r, ctx)), 'text/csv'); QK.toast('Exported the result table as CSV'); }

  /* ------------------------------------------------------------------ section nav */
  function scrollTo(id, instant) { const t = document.getElementById('cs-' + id); if (!t) return; const y = t.getBoundingClientRect().top + scrollY - 176;
    window.scrollTo({ top: y, behavior: instant ? 'auto' : 'smooth' }); const nm = CUR && CUR.name; if (nm) history.replaceState(null, '', `#/demo/${nm}/${id}`); }
  function navSpy() { SEC.forEach(([id]) => ScrollTrigger.create({ trigger: '#cs-' + id, start: 'top 55%', end: 'bottom 55%', onToggle: s => { if (s.isActive) $$('#csNav [data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === id)); } }));
    ScrollTrigger.create({ trigger: '#csNav', start: 'top top+=122', end: 99999, onToggle: s => $('#csNav').classList.toggle('stuck', s.isActive) }); }
  function leave() { if (!CUR) return; CUR.alive = false; if (CUR.rep) CUR.rep.stop(); if (CUR.enc) CUR.enc.kill(); try { CUR.d.leave && CUR.d.leave(CUR); } catch (e) {} QK.tip(null); CUR = null; }

  window.QCases = { hub, build, mount, leave, scrollTo, run, title: n => D(n) ? D(n).title : 'Use cases', ORDER, cur: () => CUR, fillSummaries, table };
})();
