/* Use case 02 — fleet delivery routing on real Bengaluru roads. */
(function () {
  const { h, $, $$, svg, esc, nf, ms, C } = QK;
  const VAN = ['#12804F', '#2F6FD6', '#8E44AD', '#B07D12'], LATE = '#D9480F';
  const hm = x => `${String(Math.floor(x)).padStart(2, '0')}:${String(Math.round((x % 1) * 60)).padStart(2, '0')}`;
  const toMin = t => { if (!t) return null; const [a, b] = t.split(':').map(Number); return a * 60 + b; };
  const short = n => n.split(',')[0];
  const S = { vans: 2, peak: true, cap: 0, stops: [], add: false, pins: 0, maps: {}, tw: [] };

  /* ---------- road geometry (OSRM in the browser, cached; straight lines if unreachable) ---------- */
  const RC = {};
  async function road(coords) { const key = coords.map(c => c.map(v => v.toFixed(5)).join(',')).join(';'); if (RC[key]) return RC[key];
    try { const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 5000);
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${key}?overview=full&geometries=geojson`, { signal: ctl.signal }).then(r => r.json()); clearTimeout(t);
      RC[key] = { c: r.routes[0].geometry.coordinates, real: true }; }
    catch (e) { RC[key] = { c: coords, real: false }; } return RC[key]; }

  /* ---------- SVG map (always works; also used for the replay frame) ---------- */
  function proj(P, W, H, pad = 30) { const lat0 = P.reduce((a, p) => a + p.lat, 0) / P.length, k = Math.cos(lat0 * Math.PI / 180);
    const xs = P.map(p => p.lon * k), ys = P.map(p => -p.lat), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const s = Math.min((W - 2 * pad) / Math.max(1e-6, x1 - x0), (H - 2 * pad - 14) / Math.max(1e-6, y1 - y0)), ox = (W - (x1 - x0) * s) / 2, oy = (H - 14 - (y1 - y0) * s) / 2;
    return { X: lon => ox + (lon * k - x0) * s, Y: lat => oy + (-lat - y0) * s, inv: (px, py) => [-((py - oy) / s + y0), ((px - ox) / s + x0) / k] }; }
  function svgMap(box, r, which, o = {}) {
    box.innerHTML = ''; const W = box.clientWidth || 520, H = box.clientHeight || 380, s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fmap' }, box);
    const P = r.places, pr = proj(P, W, H, o.mini ? 16 : 30), res = o.routes ? { routes: o.routes, late: o.late || [] } : r[which], late = new Set(res.late);
    const defs = svg('defs', {}, s), pat = svg('pattern', { id: 'fg' + which + (o.mini ? 'm' : ''), width: 24, height: 24, patternUnits: 'userSpaceOnUse' }, defs); svg('path', { d: 'M24 0H0V24', fill: 'none', stroke: '#E6E9E3', 'stroke-width': 1 }, pat);
    svg('rect', { width: W, height: H, fill: `url(#fg${which}${o.mini ? 'm' : ''})` }, s);
    if (r.peak) P.forEach(p => { if (p.orr) svg('circle', { cx: pr.X(p.lon), cy: pr.Y(p.lat), r: o.mini ? 9 : 17, fill: 'rgba(224,163,58,.12)', stroke: 'rgba(201,130,26,.45)', 'stroke-dasharray': '3 3' }, s); });
    const paths = [];
    res.routes.forEach((rt, v) => { const pts = [0, ...rt, 0].map(i => [P[i].lon, P[i].lat]), key = pts.map(c => c.map(x => x.toFixed(5)).join(',')).join(';'), geo = RC[key] ? RC[key].c : pts;
      const d = geo.map((c, j) => `${j ? 'L' : 'M'}${pr.X(c[0]).toFixed(1)},${pr.Y(c[1]).toFixed(1)}`).join('');
      svg('path', { d, fill: 'none', stroke: '#fff', 'stroke-width': o.mini ? 4 : 6.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, s);
      const pl = svg('path', { d, fill: 'none', stroke: VAN[v], 'stroke-width': o.mini ? 2.2 : 3.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, s); paths.push(pl);
      if (!o.mini && !o.still) { const len = pl.getTotalLength(); pl.style.strokeDasharray = `${len} ${len}`; gsap.fromTo(pl, { strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.3, delay: v * .2, ease: 'power2.inOut' }); } });
    res.routes.forEach((rt, v) => rt.forEach((i, k) => { const p = P[i], x = pr.X(p.lon), y = pr.Y(p.lat), bad = late.has(p.name), g = svg('g', { class: 'fst' }, s);
      svg('circle', { cx: x, cy: y, r: o.mini ? 5.5 : 10.5, fill: bad ? LATE : '#fff', stroke: bad ? LATE : VAN[v], 'stroke-width': o.mini ? 1.6 : 2.2 }, g);
      if (!o.mini) { svg('text', { x, y: y + 3.6, 'text-anchor': 'middle', class: 'fn', fill: bad ? '#fff' : '#111A15' }, g).textContent = k + 1;
        svg('text', { x: x + 14, y: y + 4, class: 'fl', fill: bad ? LATE : '#4A564F' }, g).textContent = short(p.name) + (bad ? ' · late' : '') + (p.custom ? ' ★' : ''); }
      g.addEventListener('pointermove', e => QK.tip(`<b>${esc(p.name)}</b><br>van ${v + 1} · stop ${k + 1}${p.due ? ' · due ' + p.due : ''} · ${p.parcels} parcel${p.parcels > 1 ? 's' : ''}${bad ? '<br><b style="color:#FF9B73">late</b>' : ''}`, e)); g.addEventListener('pointerleave', () => QK.tip(null));
      if (!o.mini && !o.still) gsap.from(g, { opacity: 0, scale: .3, svgOrigin: `${x} ${y}`, duration: .4, delay: .25 + k * .05 + v * .15, ease: 'back.out(2)' }); }));
    const d0 = P[0], dx = pr.X(d0.lon), dy = pr.Y(d0.lat); svg('rect', { x: dx - (o.mini ? 5 : 9), y: dy - (o.mini ? 5 : 9), width: o.mini ? 10 : 18, height: o.mini ? 10 : 18, rx: 4, fill: '#111A15' }, s);
    if (!o.mini) svg('text', { x: dx + 14, y: dy + 4, class: 'fl', 'font-weight': 650, fill: '#111A15' }, s).textContent = 'Infosys depot';
    if (!o.mini) { svg('text', { x: 10, y: H - 8, class: 'fl', fill: '#7D8882' }, s).textContent = (r.peak ? 'amber ring = Outer Ring Road stop (peak traffic ×1.8) · ' : '') + (S.add ? 'click to drop a new stop' : 'hover a stop for details');
      if (!o.still) { const vans = paths.map((p, v) => svg('circle', { r: 6, fill: VAN[v], stroke: '#fff', 'stroke-width': 2, opacity: 0 }, s));
        vans.forEach((c, v) => { const p = paths[v], L = p.getTotalLength(); if (L < 2) return; const o2 = { t: 0 };
          S.tw.push(gsap.to(o2, { t: 1, duration: Math.max(3, L / 90), delay: 1.4 + v * .25, repeat: -1, repeatDelay: 1.2, ease: 'none', onStart: () => c.setAttribute('opacity', 1),
            onUpdate: () => { const q = p.getPointAtLength(o2.t * L); c.setAttribute('cx', q.x); c.setAttribute('cy', q.y); } })); }); } }
    if (o.onPick) s.addEventListener('click', e => { if (!S.add) return; const b = s.getBoundingClientRect(), [lat, lon] = pr.inv((e.clientX - b.left) * W / b.width, (e.clientY - b.top) * H / b.height); o.onPick(lat, lon); });
    s.style.cursor = S.add && o.onPick ? 'crosshair' : 'default';
    return s;
  }

  /* ---------- MapLibre map (real tiles + OSRM road geometry); falls back to SVG if tiles are unreachable ---------- */
  function mlMap(box) { const d = h('div', { class: 'mlbox' }); box.append(d);
    const map = new maplibregl.Map({ container: d, style: 'https://tiles.openfreemap.org/styles/positron', center: [77.62, 12.96], zoom: 10, pitch: 40, bearing: -12, attributionControl: { compact: true } });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map._ready = new Promise((res, rej) => { map.once('load', res); map.once('error', e => rej(e.error || e)); setTimeout(() => rej(new Error('map timeout')), 6500); }); map._mk = []; map._v = 0; return map; }
  async function drawML(map, r, which) {
    const P = r.places, res = r[which], late = new Set(res.late), gen = ++map._v;
    map._mk.forEach(m => m.remove()); map._mk = []; (map._ids || []).forEach(id => { [id + 'v', id, id + 'c'].forEach(l => map.getLayer(l) && map.removeLayer(l)); [id, id + 'v'].forEach(x => map.getSource(x) && map.removeSource(x)); }); map._ids = [];
    const dep = h('div', { class: 'mdepot', text: 'Infosys depot' }); map._mk.push(new maplibregl.Marker({ element: dep }).setLngLat([P[0].lon, P[0].lat]).addTo(map));
    for (let v = 0; v < res.routes.length; v++) { const rt = res.routes[v], id = `${which}van${v}`, g = await road([0, ...rt, 0].map(i => [P[i].lon, P[i].lat])); if (gen !== map._v) return;
      const coords = g.c, line = n => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords.slice(0, Math.max(2, n)) } });
      map.addSource(id, { type: 'geojson', data: line(2) }); map.addSource(id + 'v', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'Point', coordinates: coords[0] } } });
      map.addLayer({ id: id + 'c', type: 'line', source: id, paint: { 'line-color': '#fff', 'line-width': 7.5 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
      map.addLayer({ id, type: 'line', source: id, paint: { 'line-color': VAN[v], 'line-width': 4 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
      map.addLayer({ id: id + 'v', type: 'circle', source: id + 'v', paint: { 'circle-radius': 6.5, 'circle-color': VAN[v], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } }); map._ids.push(id);
      const o = { k: 0 }; S.tw.push(gsap.to(o, { k: 1, duration: 1.5, delay: v * .25, ease: 'power2.inOut', onUpdate: () => map.getSource(id) && map.getSource(id).setData(line(Math.floor(coords.length * o.k))) }));
      const o2 = { t: 0 }; S.tw.push(gsap.to(o2, { t: 1, duration: 6, delay: 1.8 + v * .3, repeat: -1, repeatDelay: 1, ease: 'none', onUpdate: () => { const src = map.getSource(id + 'v'); if (src) src.setData({ type: 'Feature', geometry: { type: 'Point', coordinates: coords[Math.min(coords.length - 1, Math.floor(o2.t * (coords.length - 1)))] } }); } }));
      rt.forEach((i, k) => { const p = P[i], bad = late.has(p.name), e = h('div', { class: 'mstop' + (bad ? ' late' : ''), text: k + 1, style: bad ? '' : `background:${VAN[v]}` });
        const t = `${p.name} · van ${v + 1} · stop ${k + 1}${p.due ? ' · due ' + p.due : ''}${bad ? ' · LATE' : ''}`; e.title = t;
        map._mk.push(new maplibregl.Marker({ element: e }).setLngLat([p.lon, p.lat]).setPopup(new maplibregl.Popup({ offset: 14, closeButton: false }).setText(t)).addTo(map)); }); }
    const b = new maplibregl.LngLatBounds(); P.forEach(p => b.extend([p.lon, p.lat])); map.fitBounds(b, { padding: { top: 50, bottom: 30, left: 30, right: 50 }, duration: 800 }); }
  async function drawMap(key, box, r, which, ctx) {
    const onPick = (lat, lon) => addStop(lat, lon, ctx);
    if (window.maplibregl && S.mode !== 'svg') {
      let m = S.maps[key]; if (!m) { box.innerHTML = ''; m = S.maps[key] = mlMap(box); m.on('click', e => { if (S.add) onPick(e.lngLat.lat, e.lngLat.lng); }); }
      try { await m._ready; m.getCanvas().style.cursor = S.add ? 'crosshair' : ''; await drawML(m, r, which); return; }
      catch (e) { S.mode = 'svg'; Object.values(S.maps).forEach(x => { try { x.remove(); } catch (_) {} }); S.maps = {}; } }
    await Promise.all(r[which].routes.map(rt => road([0, ...rt, 0].map(i => [r.places[i].lon, r.places[i].lat]))));
    svgMap(box, r, which, { onPick });
  }

  /* ---------- per-van timeline ---------- */
  function timeline(box, r) {
    box.innerHTML = ''; const rows = [['Classical', r.classical], ['Q-Route', r.qiea]], vans = r.vans, W = Math.max(320, box.clientWidth || 700), rh = 26, gap = 18;
    const H = rows.length * (vans * rh + gap) + 34, s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'tl' }, box), L = W < 520 ? 74 : 104, R = W - 12;
    const end = Math.max(...rows.flatMap(([, x]) => x.schedule.map(v => v[v.length - 1].arrive_min)), 15 * 60), t0 = 540, X = t => L + (R - L) * (t - t0) / (end - t0);
    for (let t = t0; t <= end; t += 60) { svg('line', { x1: X(t), x2: X(t), y1: 14, y2: H - 4, class: 'gl2' }, s); svg('text', { x: X(t), y: 10, 'text-anchor': 'middle', class: 'tk2' }, s).textContent = hm(t / 60); }
    let y = 22;
    rows.forEach(([name, sol]) => { svg('text', { x: 0, y: y + 12, class: 'tn', fill: name === 'Q-Route' ? C.qiea : C.classical }, s).textContent = name;
      sol.schedule.forEach((sch, v) => { const yy = y + v * rh, back = sch[sch.length - 1].arrive_min;
        svg('text', { x: L - 8, y: yy + 13, 'text-anchor': 'end', class: 'tk2' }, s).textContent = `van ${v + 1}`;
        const bar = svg('rect', { x: X(t0), y: yy + 4, width: Math.max(1, X(back) - X(t0)), height: 12, rx: 6, fill: VAN[v], opacity: .18 }, s);
        gsap.from(bar, { attr: { width: 0 }, duration: .9, ease: 'expo.out' });
        sch.slice(0, -1).forEach(st => { const late = st.late_min > 0, x = X(st.arrive_min), dx = X(toMin(st.due));
          if (late) svg('line', { x1: dx, x2: x, y1: yy + 10, y2: yy + 10, stroke: LATE, 'stroke-width': 3, 'stroke-linecap': 'round' }, s);
          svg('line', { x1: dx, x2: dx, y1: yy + 2, y2: yy + 18, stroke: late ? LATE : '#9AA59F', 'stroke-width': 1.4 }, s);
          const c = svg('circle', { cx: x, cy: yy + 10, r: 5, fill: late ? LATE : VAN[v], stroke: '#fff', 'stroke-width': 1.5 }, s);
          c.addEventListener('pointermove', e => QK.tip(`<b>${esc(st.stop)}</b> · ${name} van ${v + 1}<br>arrives ${st.arrive} · due ${st.due}${late ? ` · <b style="color:#FF9B73">${Math.round(st.late_min)} min late</b>` : ' · on time'}`, e)); c.addEventListener('pointerleave', () => QK.tip(null)); });
        svg('text', { x: Math.min(R - 2, X(back) + 6), y: yy + 13, class: 'tk2', 'text-anchor': X(back) + 40 > R ? 'end' : 'start' }, s).textContent = sch[sch.length - 1].arrive; });
      y += vans * rh + gap; });
    box.append(h('div', { class: 'help', html: `Dots = arrival, thin tick = deadline, <b style="color:${LATE}">red bar</b> = how late. Bar ends when the van is back at the depot. 8 min service per stop.` }));
  }

  /* ---------- stops editor ---------- */
  const DUE = []; for (let t = 570; t <= 1200; t += 15) DUE.push(hm(t / 60));
  function stopsUI(ctx) { const box = $('#flStops'); if (!box) return; box.innerHTML = '';
    S.stops.forEach((st, i) => { const sel = h('select', { 'aria-label': `Deadline for ${st.name}` }, [...new Set([...DUE, st.due])].sort().map(t => h('option', { value: t, text: t, selected: t === st.due })));
      sel.onchange = () => { st.due = sel.value; ctx.run(); };
      const pc = h('span', { class: 'pc' }, [h('button', { type: 'button', text: '−', 'aria-label': 'fewer parcels', onclick: () => { st.parcels = Math.max(1, st.parcels - 1); stopsUI(ctx); ctx.run(); } }), h('b', { text: st.parcels }),
        h('button', { type: 'button', text: '+', 'aria-label': 'more parcels', onclick: () => { st.parcels = Math.min(9, st.parcels + 1); stopsUI(ctx); ctx.run(); } })]);
      const cb = h('input', { type: 'checkbox', 'aria-label': `Visit ${st.name}` }); cb.checked = st.active; cb.onchange = () => { if (!cb.checked && S.stops.filter(x => x.active).length <= 2) { cb.checked = true; QK.toast('Keep at least 2 stops', 'var(--wa)'); return; } st.active = cb.checked; row.classList.toggle('off', !st.active); ctx.run(); };
      const row = h('div', { class: 'srow' + (st.active ? '' : ' off') }, [cb, h('span', { class: 'sn', text: (st.custom ? '★ ' : '') + st.name, title: st.name }), sel, pc,
        st.custom ? h('button', { class: 'sx', type: 'button', 'aria-label': 'remove stop', html: '<svg class="i"><use href="#i-x"/></svg>', onclick: () => { S.stops.splice(i, 1); stopsUI(ctx); ctx.run(); } }) : h('span')]);
      box.append(row); });
    const n = S.stops.filter(s => s.active).length, p = S.stops.filter(s => s.active).reduce((a, s) => a + s.parcels, 0); $('#flCount').textContent = `${n} stops · ${p} parcels`; }
  function addStop(lat, lon, ctx) { const b = ctx.meta.bbox; if (!(lat >= b[0] && lat <= b[1] && lon >= b[2] && lon <= b[3])) { QK.toast('That point is outside Bengaluru', 'var(--wa)'); return; }
    if (S.stops.length >= 20) { QK.toast('At most 20 stops', 'var(--wa)'); return; }
    S.pins++; S.stops.push({ name: `Pin ${S.pins}`, lat: +lat.toFixed(5), lon: +lon.toFixed(5), due: '13:00', parcels: 1, active: true, custom: true });
    QK.toast(`Pin ${S.pins} added · deadline 13:00 · travel times estimated`, 'var(--ac)'); stopsUI(ctx); ctx.run(); }

  /* ---------- the case ---------- */
  QK.cases.fleet = {
    n: 2, key: 'fleet', tag: 'Logistics', title: 'Fleet delivery', sub: 'Vans, deadlines and peak-hour traffic on real Bengaluru roads.',
    icon: '<svg viewBox="0 0 48 48"><path d="M6 30h22V14H6zM28 20h7l5 6v4H28z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><circle cx="13" cy="33" r="3.5" fill="currentColor"/><circle cx="34" cy="33" r="3.5" fill="currentColor"/></svg>',
    fmtSum: v => Number.isInteger(+v) ? String(v) : (+v).toFixed(1), baseShort: 'sweep + NN', endpoint: '/api/domain/fleet', explain: '/api/domain/fleet/explain',
    headline: 'Every parcel, <span class="grad">on time.</span>',
    lead: 'Two vans leave Infosys, Electronic City at 09:00 with parcels for twelve stops across Bengaluru, each with its own deadline. Which van takes which stop, and in what order?',
    problemTitle: 'Late deliveries are decided at 9 a.m.', problemMut: 'Long before the van is stuck on the Outer Ring Road.',
    problem: ['A dispatcher splits the day’s stops between the vans and puts each van’s stops in order. The usual quick plan is a <b>sweep</b>: cut the city into slices around the depot, one per van, then drive to the nearest unvisited stop each time.',
      'That plan is short on a map, but it ignores deadlines and traffic. At peak hour the Outer Ring Road is far slower, so a stop that looks close can be the one that makes everything after it late.',
      'Q-Route chooses the van <i>and</i> the visiting order of every stop together, scoring the full day: driving time, minutes late, a balanced split and van capacity.'],
    impact: [['Missed deadlines', 'A late stop costs a re-delivery or an unhappy customer, and every stop after it inherits the delay.'], ['Fuel and driver hours', 'Extra kilometres are paid for every day, by every van in the fleet.'], ['Peak-hour traffic', 'Plans that ignore traffic look fine on paper and fail on the road.']],
    facts: (m, r) => [['Depot', m.depot.name], ['Stops', r ? `${r.n_items} (${r.places.filter(p => p.custom).length} custom)` : `${m.stops.length}`], ['Vans', r ? r.vans : 2], ['Start', `${m.start} · ${m.service_min} min service per stop`],
      ['Travel times', r && r.estimated ? 'OSRM road matrix + estimates for new pins' : 'cached OSRM road matrix (OpenStreetMap)'], ['Peak hour', 'Outer Ring Road legs ×1.8'], ['Q-bits', r ? `${r.n_items} stops × ${r.bits} = ${r.n_items * r.bits}` : `${m.stops.length} × 4 = ${m.stops.length * 4}`],
      ['Search space', r ? r.space : '2.8e+14'], ['Baseline', 'sweep + nearest-neighbour']],
    enc: { title: 'One stop, four Q-bits.', mut: 'Which van, and when.', bits: 4, bitLabels: ['van', 'k₂', 'k₁', 'k₀'],
      lead: 'Each stop gets a small register. With two vans the top Q-bit picks the van; the other three give an order key from 0 to 7. Each van visits its stops in key order. With 3–4 vans a second van bit is added; with one van it is dropped.',
      rows: m => m.stops.slice(0, 3).map(s => ({ label: s.name, sub: `due ${hm(s.due)}` })),
      decode: v => ({ text: `van ${((v[0] ? 1 : 0)) + 1} · key ${v[1] * 4 + v[2] * 2 + v[3]}`, sub: 'lower key = visited earlier' }),
      note: `<b>Decoding</b> keeps every sample valid: any bit string is a complete plan, so the search never wastes an evaluation on an impossible answer. Ties in the key keep the list order.` },
    cost: { lead: 'Every sampled plan is driven in simulation, minute by minute from 09:00, and scored with one number.',
      formula: 'J = drive<sub>min</sub> + 4 · late<sub>min</sub> + 2 · (max − min stops per van) + 30 · overload<sub>parcels</sub>',
      terms: [{ key: 'drive', label: 'Driving time', kind: 'penalty', color: '#7E8C85', text: 'Total minutes on the road for all vans, back to the depot, including peak-hour slow-downs.' },
        { key: 'lateness', label: 'Minutes late × 4', kind: 'penalty', color: LATE, text: 'Every minute past a stop’s deadline costs four minutes of driving: lateness matters most.' },
        { key: 'balance', label: 'Unbalanced split × 2', kind: 'penalty', color: '#E0A33A', text: 'Difference between the busiest and the lightest van, in stops, so one driver is not overloaded.' },
        { key: 'overload', label: 'Over capacity × 30', kind: 'penalty', color: '#8E44AD', text: 'Parcels beyond a van’s capacity (when a capacity is set).' }] },
    labLead: 'Change the fleet, the deadlines or the stops, or drop a new stop on the map. Every change re-runs sweep + nearest-neighbour, Q-Route and the random-search control on the server.',
    honest: 'Twelve stops and up to four vans is a small, city-scale instance. Travel times come from a cached OSRM matrix of real Bengaluru roads, with a simple peak-hour factor; new pins use a calibrated straight-line estimate. A production planner would add live traffic and time windows with earliest times.',
    request: () => ({ peak: S.peak, vans: S.vans, capacity: S.cap || null, stops: S.stops.filter(s => s.active).map(s => ({ name: s.name, lat: s.lat, lon: s.lon, due: s.due, parcels: s.parcels })) }),
    async init(ctx) {
      const m = ctx.meta; S.stops = m.stops.map(s => ({ name: s.name, lat: s.lat, lon: s.lon, due: hm(s.due), parcels: s.parcels, active: true, custom: false })); S.vans = 2; S.peak = true; S.cap = 0; S.add = false; S.pins = 0; S.mode = null;
      const capS = QK.slider({ label: 'Van capacity', min: 0, max: 12, value: 0, fmt: v => v ? `${v} parcels` : 'no limit', onChange: v => { S.cap = v; ctx.run(); }, hint: 'Parcels each van can carry. Extra parcels cost 30 each.' });
      const addB = h('button', { class: 'btn sm', type: 'button', id: 'flAdd', html: '<svg class="i" style="width:15px;height:15px"><use href="#i-pin"/></svg>Add a stop on the map', onclick: () => { S.add = !S.add; addB.classList.toggle('on', S.add); addB.innerHTML = S.add ? 'Click the map… (tap to stop)' : '<svg class="i" style="width:15px;height:15px"><use href="#i-pin"/></svg>Add a stop on the map'; if (ctx.r) this.render(ctx.r, ctx, true); } });
      ctx.ctl.append(
        QK.group('Fleet', [h('div', { class: 'lab', html: '<span>Vans</span>' }), QK.seg([[1, '1'], [2, '2'], [3, '3'], [4, '4']], 2, v => { S.vans = +v; ctx.run(); }), QK.toggle('Peak-hour traffic on the Outer Ring Road', true, v => { S.peak = v; ctx.run(); }), capS]),
        QK.group('Stops & deadlines', [h('div', { class: 'lab', html: '<span>Visit · deadline · parcels</span><b id="flCount"></b>' }), h('div', { class: 'stops', id: 'flStops' }), addB]),
        QK.group('Say it in plain English', [QK.nlBox({ placeholder: '3 vans, skip Whitefield, Hebbal by 11:30', examples: ['3 vans, skip Whitefield, Hebbal by 11:30', 'no peak traffic, capacity 5', 'MG Road has 3 parcels'],
          note: 'rules: VANS, PEAK, SKIP, ADD, DUE, CAPACITY, PARCELS', onParse: async t => { const r = await QK.api('/api/domain/fleet/intent', { text: t, ctx: { stops: S.stops.map(s => s.name) } }); this.apply(r.changes || {}, ctx); return r; } })], false),
        h('div', { class: 'runrow' }, [h('button', { class: 'btn pri runbtn', id: 'csRun', type: 'button', onclick: () => ctx.run() }), h('div', { class: 'help', id: 'csStat' })]));
      stopsUI(ctx);
      ctx.vis.innerHTML = ''; ctx.vis.className = 'cs-vis two';
      ctx.vis.append(h('div', { class: 'vp' }, [h('div', { class: 'vph', html: `<span class="sw" style="background:${C.classical}"></span><b>Classical</b><span class="mut">sweep + nearest-neighbour</span><span class="vm mono" id="flMc"></span>` }), h('div', { class: 'vb map', id: 'flMapC' })]),
        h('div', { class: 'vp q' }, [h('div', { class: 'vph', html: `<span class="sw" style="background:${C.qiea}"></span><b>Q-Route</b><span class="mut">quantum-inspired</span><span class="vm mono" id="flMq"></span>` }), h('div', { class: 'vb map', id: 'flMapQ' })]));
      ctx.extra.innerHTML = ''; ctx.extra.append(h('div', { class: 'card xp' }, [h('div', { class: 'lab', html: '<span>Day plan per van · deadlines</span><span class="vleg" id="flLeg"></span>' }), h('div', { id: 'flTl' })]));
    },
    apply(ch, ctx) { let n = 0;
      if (ch.vans) { S.vans = ch.vans; $$('#csCtl .seg button').forEach(b => b.classList.toggle('on', +b.dataset.v === ch.vans)); n++; }
      if (ch.peak != null) { S.peak = ch.peak; const t = $('#csCtl .switch input'); if (t) t.checked = ch.peak; n++; }
      if (ch.capacity) { S.cap = Math.min(12, ch.capacity); n++; }
      (ch.skip || []).forEach(nm => { const s = S.stops.find(x => x.name === nm); if (s) { s.active = false; n++; } });
      (ch.add || []).forEach(nm => { const s = S.stops.find(x => x.name === nm); if (s) { s.active = true; n++; } });
      Object.entries(ch.due || {}).forEach(([nm, t]) => { const s = S.stops.find(x => x.name === nm); if (s) { s.due = t; n++; } });
      Object.entries(ch.parcels || {}).forEach(([nm, p]) => { const s = S.stops.find(x => x.name === nm); if (s) { s.parcels = p; n++; } });
      if (S.stops.filter(s => s.active).length < 2) { QK.toast('Kept at least 2 stops', 'var(--wa)'); S.stops.slice(0, 2).forEach(s => s.active = true); }
      if (n) { stopsUI(ctx); const cs = $$('#csCtl input[type=range]')[0]; if (cs) { cs.value = S.cap; cs.dispatchEvent(new Event('input')); } ctx.run(); } },
    async render(r, ctx, still) {
      S.tw.forEach(t => t.kill()); S.tw = [];
      const hd = (sol) => `${sol.km} km · ${sol.late.length ? `<span class="no">${sol.late.length} late</span>` : '<span class="ok">on time</span>'} · back ${sol.finish}`;
      $('#flMc').innerHTML = hd(r.classical); $('#flMq').innerHTML = hd(r.qiea);
      $('#flLeg').innerHTML = r.qiea.routes.map((_, v) => `<span><i style="background:${VAN[v]}"></i>van ${v + 1}</span>`).join('');
      if (!still) timeline($('#flTl'), r);
      await Promise.all([drawMap('C', $('#flMapC'), r, 'classical', ctx), drawMap('Q', $('#flMapQ'), r, 'qiea', ctx)]);
    },
    verdict(r) { const c = r.classical, q = r.qiea, x = r.random;
      return `Q-Route: <b class="ok">${q.late.length ? q.late.length + ' late stop' + (q.late.length > 1 ? 's' : '') : 'every deadline met'}</b>, ${q.km} km, back at ${q.finish}. Sweep + nearest-neighbour: <b class="${c.late.length ? 'no' : ''}">${c.late.length} late</b> (${c.late_min} min), ${c.km} km.${x ? ` Random search, same budget: ${x.late.length} late, ${x.km} km.` : ''}`; },
    metrics(r) { const c = r.classical, q = r.qiea, x = r.random || {};
      return { rows: [{ label: 'Late stops', c: c.late.length, q: q.late.length, r: x.late && x.late.length }, { label: 'Minutes late', c: c.late_min, q: q.late_min, r: x.late_min, unit: ' min' },
        { label: 'Distance', c: c.km, q: q.km, r: x.km, d: 1, unit: ' km' }, { label: 'Driving time', c: c.drive_min, q: q.drive_min, r: x.drive_min, unit: ' min' },
        { label: 'Last van back', c: toMin(c.finish), q: toMin(q.finish), r: x.finish && toMin(x.finish), fmt: v => hm(v / 60), dunit: ' min' }, { label: 'Cost J', c: c.cost, q: q.cost, r: x.cost, d: 1 }],
        foot: [['Q-Route time', ms(q.time_s)], ['Classical time', ms(c.time_s)], ['Evaluations', nf(r.evals)], ['Search space', r.space], ['Q-bits', `${r.n_items} × ${r.bits}`], ['Travel times', r.estimated ? 'partly estimated' : 'road matrix']] }; },
    breakNote: r => `classical J ${nf(r.classical.cost, 1)} · Q-Route J ${nf(r.qiea.cost, 1)}`,
    popText: '16 plans', ylabel: 'cost J (driving + 4 × late minutes …)', convFmt: v => nf(v, 0),
    heat: { get bitLabels() { const c = QCases.cur(), b = (c && c.r && c.r.bits) || 4; return b === 3 ? ['k₂', 'k₁', 'k₀'] : b === 4 ? ['van', 'k₂', 'k₁', 'k₀'] : ['van₁', 'van₀', 'k₂', 'k₁', 'k₀']; }, itemLabel: (r, i) => r.places[i + 1].name },
    frameView(box, r) { box.innerHTML = ''; const m = h('div', { class: 'fmini' }), cap = h('div', { class: 'fcap mono' }); box.append(m, cap);
      return { set(f) { svgMap(m, r, 'qiea', { routes: f.routes, mini: true, late: [] }); cap.innerHTML = `${f.km} km · ${f.late ? `<span class="no">${f.late} late</span>` : '<span class="ok">all on time</span>'}`; } }; },
    csv(r) { const rows = [['solution', 'van', 'order', 'stop', 'arrive', 'due', 'late_min', 'parcels']];
      [['classical', r.classical], ['random', r.random], ['qroute', r.qiea]].forEach(([n, sol]) => sol && sol.schedule.forEach((sch, v) => sch.forEach((st, k) => rows.push([n, v + 1, k + 1, st.stop, st.arrive, st.due || '', st.late_min == null ? '' : st.late_min, st.parcels || ''])))); return rows; },
    leave() { S.tw.forEach(t => t.kill()); S.tw = []; Object.values(S.maps).forEach(m => { try { m.remove(); } catch (e) {} }); S.maps = {}; },
  };
})();
