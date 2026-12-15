"""Export every number the QRouteDemo film shows, straight from the Q-Route solvers.

    pip install -r ../requirements.txt     # from film/
    python3 scripts/demo_data.py            # run from film/, writes src/demo/demo_data.json

Nothing in the film is typed in by hand: the network race, the Q-bit trajectories, the 4,800 evaluations,
the LLM-constrained re-plan and the four use cases all come from app/engine.py, app/llm.py and app/domains.py.
The QIEA here is a line-for-line copy of engine.qiea with recording added; the script checks that it
reproduces engine.qiea exactly before writing anything.
"""
import json, pathlib, sys
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'app'))
import engine, llm, domains  # noqa: E402

OUT = pathlib.Path(__file__).resolve().parents[1] / 'src' / 'demo' / 'demo_data.json'
r2 = lambda x: round(float(x), 2)
r3 = lambda x: round(float(x), 3)


def qiea_recorded(G, flows, cands, cons=None, pop=16, gens=300, seed=0, dtheta=0.025 * np.pi):
    """engine.qiea, unchanged, plus a log of what happens inside every generation."""
    r = np.random.default_rng(seed)
    F = len(flows); sizes = np.array([len(c) for c in cands])
    theta = np.full((pop, F, engine.NQ), np.pi / 4)
    w = 2 ** np.arange(engine.NQ)[::-1]
    best_x, best_J, stall, hist = None, np.inf, 0, []
    log = dict(p1=[], pop_cost=[], tunnel=[], best_util=[], best_drop=[], best_mlu=[], theta0=[], bits0=[], best_bits=[], pop=[])
    for g in range(gens):
        bits = (r.random(theta.shape) < np.sin(theta) ** 2).astype(int)
        Js, evs, chs = [], [], []
        for i in range(pop):
            ch = (bits[i] @ w) % sizes
            ev_i = engine.evaluate(G, flows, [cands[f][k] for f, k in enumerate(ch)], cons)
            Js.append(ev_i['cost']); evs.append(ev_i); chs.append(ch)
        if g in POP_GENS:      # the 16 plans this generation actually sampled and scored (film: the population grid)
            log['pop'].append(dict(g=g, ch=[''.join(str(int(v)) for v in c_) for c_ in chs],
                                   util=[[r2(e['util'].get(k, 0.0)) for k in LINK_KEYS] for e in evs],
                                   drop=[r2(e['dropped_gbps']) for e in evs], mlu=[r3(e['mlu']) for e in evs]))
        i = int(np.argmin(Js))
        if Js[i] < best_J - 1e-9: best_J, best_x, stall = Js[i], bits[i].copy(), 0
        else: stall += 1
        log['theta0'].append([r3(t / np.pi) for t in theta[0, FEATURE]])     # one real register, before the gate
        log['bits0'].append([int(b) for b in bits[0, FEATURE]])
        diff = bits != best_x[None]
        theta += dtheta * np.where(best_x[None] == 1, 1, -1) * diff
        theta = np.clip(theta, 0.03 * np.pi, 0.47 * np.pi)
        tunnelled = False
        if stall >= 25:
            theta[r.random(theta.shape) < 0.15] = np.pi / 4; stall = 0; tunnelled = True
        hist.append(float(best_J))
        ch = (best_x @ w) % sizes
        ev = engine.evaluate(G, flows, [cands[f][k] for f, k in enumerate(ch)], cons)
        log['p1'].append([[r2(v) for v in row] for row in (np.sin(theta.mean(axis=0)) ** 2)])
        log['pop_cost'].append([r2(j) for j in Js])
        if tunnelled: log['tunnel'].append(g)
        log['best_util'].append([r3(ev['util'].get(k, 0.0)) for k in LINK_KEYS])
        log['best_drop'].append(r3(ev['dropped_gbps']))
        log['best_mlu'].append(r3(ev['mlu']))
        log['best_bits'].append(''.join(str(int(b)) for b in best_x.flatten()))
    ch = (best_x @ w) % sizes
    p1 = np.sin(theta.mean(axis=0)) ** 2
    return [cands[f][k] for f, k in enumerate(ch)], hist, p1.tolist(), pop * gens, log


POP_GENS = set(range(0, 20)) | set(range(20, 60, 3)) | set(range(60, 300, 8)) | {230, 231, 232, 299}

# ------------------------------------------------------------------ network: +50 % surge, then the NY–PA fibre cut
topo = engine.topology('nsfnet')
names = topo['names']
LINK_KEYS = sorted(engine.link_key(a, b) for a, b, _ in topo['edges'])

quiet = engine.make_scenario('nsfnet', surge=0.0, failed=[])
surge = engine.make_scenario('nsfnet', surge=0.5, failed=[])
cut = engine.make_scenario('nsfnet', surge=0.5)               # default failure: NY–PA
assert cut['failed'] == [('NY', 'PA')]


def classical_state(scn):
    G = engine.build_graph(scn['topo'], scn['failed'])
    paths = engine.dijkstra(G, scn['flows'])
    ev = engine.evaluate(G, scn['flows'], paths)
    return G, paths, ev


_, p_quiet, e_quiet = classical_state(quiet)
_, p_surge, e_surge = classical_state(surge)
G, p_cut, e_cut = classical_state(cut)
flows = cut['flows']
cands = engine.candidates(G, flows)

FEATURE = next(i for i, (s, t, _) in enumerate(flows) if (s, t) == ('NY', 'WA'))     # the Q-bit register the film follows
LLMF = next(i for i, (s, t, _) in enumerate(flows) if (s, t) == ('CA1', 'PA'))        # the flow the operator's intent names
qp, hist, p1, evals, log = qiea_recorded(G, flows, cands, seed=0)

# the copy must match the real engine bit for bit
ref = engine.solve(cut, seed=0)
assert [r2(h) for h in hist] == [r2(h) for h in ref['history']], 'recorded QIEA diverged from engine.qiea'
assert qp == ref['qiea']['paths']
q = ref['qiea']; c = ref['classical']
assert abs(c['cost'] - e_cut['cost']) < 1e-9

util = lambda ev: [r3(ev['util'].get(k, 0.0)) for k in LINK_KEYS]
feature_cands = [dict(path=p, ms=r2(sum(G[a][b]['ms'] for a, b in zip(p, p[1:])))) for p in cands[FEATURE]]

# random search with the same 4,800 evaluations (the control in benchmark.py / results.json)
res = json.loads((ROOT / 'results.json').read_text())
film_data = json.loads((ROOT / 'film' / 'src' / 'data.json').read_text())
scaling = json.loads((ROOT / 'scaling.json').read_text())

# ------------------------------------------------------------------ the LLM layer: plain English → guarded rules → solver
INTENT = 'Keep CA1 to PA under 50 ms and avoid IL–PA'
links = [(a, b) for a, b, _ in topo['edges']]
parsed = llm.rule_parse(INTENT, names)                         # offline parser = what the guard receives without the cloud
clean, errs = llm.guard(parsed, names, links)
assert not errs
lines = [f"LATENCY {c_['src']} {c_['dst']} {int(c_['max_ms'])}" for c_ in clean['pair_latency']] + \
        [f"AVOID_LINK {a} {b}" for a, b in clean['avoid_links']]
assert llm._lines_to_rules('\n'.join(lines)) == parsed      # the LLM's line format decodes to the same rules
rs = engine.solve(cut, cons=clean, seed=0)
bad_link = llm.guard({'avoid_links': [['XX', 'YY']]}, names, links)
bad_util = llm.guard({'max_util': 0.3}, names, links)
llm_block = dict(
    intent=INTENT, lines=lines, rules=clean,
    rejected=[dict(text='avoid link XX–YY', error=bad_link[1][0]), dict(text='keep every link under 30%', error=bad_util[1][0])],
    flow=dict(src='CA1', dst='PA', gbps=r2(flows[LLMF][2])),
    dijkstra=dict(path=rs['classical']['paths'][LLMF], ms=r2(rs['classical']['flow_latency'][LLMF])),
    qroute=dict(path=rs['qiea']['paths'][LLMF], ms=r2(rs['qiea']['flow_latency'][LLMF]), drop=r3(rs['qiea']['dropped_gbps']),
                mlu=r3(rs['qiea']['mlu']), il_pa=r3(rs['qiea']['util'].get('IL-PA', 0.0)), sla_violations=len(rs['qiea']['sla_violations'])),
)

# ------------------------------------------------------------------ the four other domains (same QIEA core)
def domain_qiea_recorded(n_items, n_bits, cost, pop=16, gens=300, seed=0, dtheta=0.025 * np.pi, n_opts=None):
    """domains.qiea, unchanged, plus a list of (generation, best choice vector) at every improvement."""
    r = np.random.default_rng(seed)
    theta = np.full((pop, n_items, n_bits), np.pi / 4)
    w = 2 ** np.arange(n_bits)[::-1]
    best_x, best_v, best_J, stall, hist, steps = None, None, np.inf, 0, [], []
    for g in range(gens):
        bits = (r.random(theta.shape) < np.sin(theta) ** 2).astype(int)
        vals = bits @ w
        if n_opts is not None: vals = vals % n_opts
        Js = [cost(vals[i]) for i in range(pop)]
        i = int(np.argmin(Js))
        if Js[i] < best_J - 1e-9:
            best_J, best_x, best_v, stall = Js[i], bits[i].copy(), vals[i].copy(), 0
            steps.append((g, [int(x) for x in best_v]))
        else: stall += 1
        diff = bits != best_x[None]
        theta += dtheta * np.where(best_x[None] == 1, 1, -1) * diff
        theta = np.clip(theta, 0.03 * np.pi, 0.47 * np.pi)
        if stall >= 25:
            theta[r.random(theta.shape) < 0.15] = np.pi / 4; stall = 0
        hist.append(float(best_J))
    return best_v, hist, steps


S = domains.fleet_setup(True)
fleet_cost = lambda v: domains.fleet_eval(S, domains.fleet_decode(v, S))['cost']
fv, _, fsteps = domain_qiea_recorded(len(domains.STOPS), 4, fleet_cost, seed=0)


def fleet_step(g, v):
    routes = domains.fleet_decode(v, S); ev = domains.fleet_eval(S, routes)
    return dict(gen=g, routes=routes, km=round(ev['km'], 1), late=len(ev['late_stops']))


seq = domains.SEQS['S1-20']
p_cost = lambda v: (lambda e: e[0] + 2 * e[1])(domains.fold_energy(seq, domains.fold_coords(list(v))))
p_strict = lambda v: (lambda e: e[0] + 10 * e[1])(domains.fold_energy(seq, domains.fold_coords(list(v))))
p_runs = [domain_qiea_recorded(len(seq) - 1, 3, p_cost, pop=30, gens=1800, seed=k, n_opts=6) for k in range(3)]
pv, _, psteps = min(p_runs, key=lambda r_: p_strict(r_[0]))


def fold_step(g, v):
    xyz = domains.fold_coords(v); e, cl, con = domains.fold_energy(seq, xyz)
    return dict(gen=g, xyz=[list(p) for p in xyz], energy=e, clashes=cl, contacts=con)


dv, _, dsteps = domain_qiea_recorded(len(domains.SITES), 3, lambda v: domains.drug_eval(v)['score'], seed=0)
rv, _, rsteps = domain_qiea_recorded(len(domains.NURSES) * len(domains.DAYS), 2, lambda v: domains.roster_eval(v)['cost'], pop=24, gens=1500, seed=0)


def roster_flags(v):
    """Where each broken hard rule sits on the board (same rules as domains.roster_eval)."""
    R = np.array(v).reshape(len(domains.NURSES), len(domains.DAYS)); cells, days, rows = set(), set(), set()
    for d in range(len(domains.DAYS)):
        for s_, k_ in domains.NEED.items():
            if int((R[:, d] == s_).sum()) < k_: days.add(d)
        for s_ in (1, 3):
            if not any(R[n, d] == s_ and domains.NURSES[n] in domains.SENIOR for n in range(len(domains.NURSES))):
                on = [n for n in range(len(domains.NURSES)) if R[n, d] == s_]
                cells.update((n, d) for n in on)
                if not on: days.add(d)
    for n in range(len(domains.NURSES)):
        if int((R[n] > 0).sum()) > 5: rows.add(n)
        for d in range(len(domains.DAYS) - 1):
            if R[n, d] == 3 and R[n, d + 1] == 1: cells.update({(n, d), (n, d + 1)})
    return dict(cells=sorted([list(c_) for c_ in cells]), days=sorted(days), rows=sorted(rows))


def roster_step(g, v):
    ev = domains.roster_eval(v)
    return dict(gen=g, grid=ev['grid'], breaks=ev['gaps'] + ev['rest'] + ev['over'], cost=round(ev['cost'], 1), flags=roster_flags(v))


dom = {}
for key, fn in domains.SOLVERS.items():
    out = fn()
    h = out['history']; step = max(1, len(h) // 150)
    dom[key] = dict(hist=[r2(x) for x in h[::step]] + [r2(h[-1])], evals=out['evals'], space=out['space'], baseline=out['baseline'])
    if key == 'fleet':
        dom[key].update(classical={k: out['classical'][k] for k in ('routes', 'km', 'late_min', 'late', 'finish', 'drive_min')},
                        qiea={k: out['qiea'][k] for k in ('routes', 'km', 'late_min', 'late', 'finish', 'drive_min')}, roads=out['roads'])
    if key == 'protein':
        dom[key].update(seq=out['seq'], classical=dict(energy=out['classical']['energy'], clashes=out['classical']['clashes'], contacts=len(out['classical']['contacts'])),
                        qiea=dict(energy=out['qiea']['energy'], clashes=out['qiea']['clashes'], contacts=len(out['qiea']['contacts'])))
    if key == 'drug':
        dom[key].update(groups=domains.FRAGS, classical=dict(frags=out['classical']['frags'], score=out['classical']['score'], tox=out['classical']['tox']),
                        qiea=dict(frags=out['qiea']['frags'], score=out['qiea']['score'], tox=out['qiea']['tox'], violations=out['qiea']['violations']),
                        exhaustive=dict(score=r2(out['exhaustive']['score']), evals=out['exhaustive']['evals'], match=bool(out['exhaustive']['match'])))
    if key == 'roster':
        dom[key].update(classical=dict(breaks=out['classical']['gaps'] + out['classical']['rest'] + out['classical']['over'], issues=out['classical']['issues']),
                        qiea=dict(breaks=out['qiea']['gaps'] + out['qiea']['rest'] + out['qiea']['over'], issues=out['qiea']['issues']),
                        wants_off=out['wants_off'], no_nights=out['no_nights'])

# replay the improvements of each run; the last one must be the solver's own answer
assert dom['fleet']['qiea']['routes'] == domains.fleet_decode(fv, S)
dom['fleet']['steps'] = [fleet_step(g, v) for g, v in fsteps]
dom['protein']['steps'] = [fold_step(g, v) for g, v in psteps]
assert dom['protein']['steps'][-1]['energy'] == dom['protein']['qiea']['energy']
dom['protein']['classical_xyz'] = [list(p) for p in domains.fold_coords(domains.fold_classical(seq))]
_ce, _cc, _ccon = domains.fold_energy(seq, domains.fold_coords(domains.fold_classical(seq)))
assert _ce == dom['protein']['classical']['energy']
dom['protein']['classical_contacts'] = [list(c_) for c_ in _ccon]
dom['drug']['steps'] = [dict(gen=g, frags=[domains.FRAGS[f] for f in v], score=round(domains.drug_eval(v)['score'], 2)) for g, v in dsteps]
assert dom['drug']['steps'][-1]['frags'] == dom['drug']['qiea']['frags']
dom['roster']['steps'] = [roster_step(g, v) for g, v in rsteps]
dom['roster'].update(nurses=domains.NURSES, days=domains.DAYS, shifts=domains.SHIFTS, seniors=sorted(domains.SENIOR))
dom['roster']['classical']['grid'] = domains.roster_eval(domains.roster_classical())['grid']
dom['roster']['classical']['flags'] = roster_flags(domains.roster_classical())
assert dom['roster']['steps'][-1]['breaks'] == dom['roster']['qiea']['breaks']

data = dict(
    net=dict(
        nodes=[dict(id=n, x=topo['pos'][n][0], y=topo['pos'][n][1]) for n in names],
        links=LINK_KEYS, km={engine.link_key(a, b): km for a, b, km in topo['edges']}, cut='NY-PA',
        flows=[dict(src=s, dst=t, gbps=r2(d)) for s, t, d in flows],
        paths=dict(quiet=p_quiet, surge=p_surge, cut=p_cut, qroute=qp), cands=cands,
        util=dict(quiet=util(e_quiet), surge=util(e_surge), cut=util(e_cut), qroute=util(q)),
        drop=dict(quiet=r3(e_quiet['dropped_gbps']), surge=r3(e_surge['dropped_gbps']), cut=r3(e_cut['dropped_gbps']), qroute=r3(q['dropped_gbps'])),
        mlu=dict(quiet=r3(e_quiet['mlu']), surge=r3(e_surge['mlu']), cut=r3(e_cut['mlu']), qroute=r3(q['mlu'])),
        cost=dict(dijkstra=r2(c['cost']), qroute=r2(q['cost'])),
        latency=dict(dijkstra=r2(c['avg_latency_ms']), qroute=r2(q['avg_latency_ms'])),
        total_gbps=r2(sum(d for _, _, d in flows)), moved=len(ref['moved']), fallback=ref['fallback'],
    ),
    qiea=dict(pop=16, gens=300, evals=evals, k=engine.K, nq=engine.NQ, dtheta_pi=0.025, clamp_pi=[0.03, 0.47], stall=25, reset=0.15,
              hist=[r2(h) for h in hist], tunnel=log['tunnel'], pop_cost=log['pop_cost'], p1=log['p1'], best_util=log['best_util'],
              best_drop=log['best_drop'], best_mlu=log['best_mlu'], best_bits=log['best_bits'], pop_plans=log['pop'],
              feature=dict(index=FEATURE, src='NY', dst='WA', gbps=r2(flows[FEATURE][2]), cands=feature_cands,
                           theta=log['theta0'], bits=log['bits0'], chosen=cands[FEATURE].index(qp[FEATURE])),
              final_p1=[[r3(v) for v in row] for row in p1]),
    random=dict(hist=film_data['conv']['rnd'], mean_cost=r2(res['failure']['random_mean']['cost'][0])),
    bench=dict(seeds='mean of 10 seeds', dijkstra_cost=r2(res['failure']['classical']['cost']), qroute_mean_cost=r2(res['failure']['qiea_mean']['cost'][0]),
               random_mean_cost=r2(res['failure']['random_mean']['cost'][0]),
               lat_dijkstra=r2(res['failure']['classical']['avg_latency_ms']), lat_qroute=r2(res['failure']['qiea_mean']['avg_latency_ms'][0])),
    scaling=[dict(flows=s['flows'], time_s=r2(s['time_s']), space=int(s['space_log10']), c_drop=r2(s['c_drop']), q_drop=r2(s['q_drop']),
                  c_mlu=r2(s['c_mlu']), q_mlu=r2(s['q_mlu'])) for s in scaling],
    llm=llm_block,
    domains=dom,
)
OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
print('wrote', OUT, f'{OUT.stat().st_size / 1024:.0f} KiB')
print('dijkstra', data['net']['drop'], data['net']['mlu'], 'cost', data['net']['cost'], 'tunnel', log['tunnel'])
print('feature', FEATURE, feature_cands, 'chosen', data['qiea']['feature']['chosen'])
print('llm', llm_block)
print('steps', {k: [(st['gen'], st.get('km', st.get('energy', st.get('score', st.get('breaks'))))) for st in v['steps']] for k, v in dom.items()})
