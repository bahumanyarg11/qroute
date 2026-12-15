"""Q-Route Console — FastAPI backend.  Run:  ./run.sh   (or: python3 -m uvicorn server:app --port 8000)

Every endpoint the Android app uses keeps its original request/response shape; new behaviour is opt-in through
optional fields (e.g. `control`, `trace`, per-domain parameters) and new routes.
"""
import json, os, pathlib, re, sys
from typing import Optional
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))   # Vercel imports this file directly, without app/ on the path

import engine, llm, domains  # noqa: E402
app = FastAPI(title='Q-Route Console')
app.mount('/static', StaticFiles(directory=HERE / 'static'), name='static')
# Large media (the 3-minute film) lives in /public, which Vercel serves from its CDN at /media/...
# Locally there is no CDN, so serve the same folder here. Never mounted on Vercel.
PUBLIC_MEDIA = HERE.parent / 'public' / 'media'
if not os.environ.get('VERCEL') and PUBLIC_MEDIA.is_dir():
    app.mount('/media', StaticFiles(directory=PUBLIC_MEDIA), name='media')
LAST = {}    # single-operator demo: last scenario / constraints / result (the new UI also sends what it needs, so it works statelessly)
CASES = {}


def clamp(v, lo, hi, default):
    try: return max(lo, min(hi, type(default)(v)))
    except (TypeError, ValueError): return default


class Scn(BaseModel):
    topo: str = 'nsfnet'
    surge: float = 0.5
    failed: Optional[list] = None
    n_flows: int = 30
    seed: int = 7
    qseed: int = 0
    constraints: dict = {}
    pop: int = 16          # new, optional: QIEA population and generations (defaults = the published model)
    gens: int = 300
    control: bool = False  # new, optional: also run the random-search control on the same budget
    trace: bool = False    # new, optional: Q-bit snapshots, population mean and improvement frames for replay


class Text(BaseModel):
    text: str
    topo: str = 'nsfnet'
    scenario: Optional[dict] = None   # new, optional: the Scn the question is about (re-solved if this server has a different one)


class Explain(BaseModel):
    facts: Optional[dict] = None      # facts returned by the solve call (lets explain work on any server instance)
    summary: Optional[str] = None


def _scn(p: Scn):
    topo = p.topo if p.topo in engine.TOPOS else 'nsfnet'
    failed = None
    if p.failed is not None:
        links = {frozenset((a, b)) for a, b, _ in engine.topology(topo)['edges']}; failed = []
        for x in p.failed:
            try: a, b = (x.split('-') if isinstance(x, str) else list(x))[:2]
            except (ValueError, TypeError, AttributeError): continue
            a, b = str(a).strip().upper(), str(b).strip().upper()
            if frozenset((a, b)) in links and (a, b) not in failed: failed.append((a, b))
    return engine.make_scenario(topo, clamp(p.surge, 0.0, 3.0, 0.5), failed, clamp(p.n_flows, 1, 120, 30), clamp(p.seed, 0, 10 ** 6, 7))


def _solve(p: Scn):
    s = _scn(p)
    t = s['topo']; links = [(a, b) for a, b, _ in t['edges']]
    cons, errs = llm.guard(p.constraints or {}, t['names'], links)   # re-check: the client is untrusted too
    res = engine.solve(s, cons, seed=clamp(p.qseed, 0, 10 ** 6, 0), pop=clamp(p.pop, 4, 32, 16), gens=clamp(p.gens, 20, 400, 300),
                       control=p.control, trace=p.trace)
    LAST.update(scn=s, cons=cons, res=res, key=_key(p))
    return s, cons, errs, res


def _key(p: Scn):
    return json.dumps([p.topo, p.surge, p.failed, p.n_flows, p.seed, p.qseed, p.constraints], sort_keys=True, default=str)


@app.get('/')
def index():
    return FileResponse(HERE / 'static' / 'index.html')


@app.get('/api/status')
def status():
    return dict(llm=llm.status(), topologies=engine.TOPOS, domains=['network'] + list(domains.SOLVERS))


@app.post('/api/scenario')
def scenario(p: Scn):
    s = _scn(p)
    return dict(topo=engine.topo_json(s), flows=[dict(src=a, dst=b, gbps=round(d, 2)) for a, b, d in s['flows']])


@app.post('/api/solve')
def solve(p: Scn):
    s, cons, errs, res = _solve(p)
    f = llm.facts(res, s, cons)
    return dict(res, topo=engine.topo_json(s), constraints=cons, constraint_errors=errs, facts=f, summary=llm.template_explain(f))


@app.post('/api/intent')
def intent(p: Text):
    t = engine.topology(p.topo if p.topo in engine.TOPOS else 'nsfnet')
    return llm.parse_intent(p.text, t['names'], [(a, b) for a, b, _ in t['edges']])


def _facts_json(f):
    """Facts come back from the browser: keep them small and JSON-clean before they go to the LLM."""
    s = json.dumps(f, default=str)
    return json.loads(s) if len(s) <= 8000 else {}


@app.post('/api/explain')
def explain(p: Optional[Explain] = None):
    if p and p.facts:
        f = _facts_json(p.facts)
        try: fb = llm.template_explain(f)
        except Exception: fb = (p.summary or 'No explanation available for this run.')[:1500]
        text, src = llm._try([{'role': 'system', 'content': llm.EXPLAIN_SYS}, {'role': 'user', 'content': json.dumps(f)}], max_tokens=220)
        return dict(text=text or fb, source=src if text else 'offline', facts=f)
    if not LAST: return dict(text='Run both routers first.', source='offline')
    f = llm.facts(LAST['res'], LAST['scn'], LAST['cons'])
    text, src = llm.explain(f)
    return dict(text=text, source=src, facts=f)


@app.post('/api/ask')
def ask(p: Text):
    if p.scenario:
        try:
            sp = Scn(**{k: v for k, v in p.scenario.items() if k in Scn.model_fields and k not in ('control', 'trace')})
            if LAST.get('key') != _key(sp): _solve(sp)
        except Exception:
            pass
    if not LAST: return dict(text='Run both routers first.', source='offline')
    text, src = llm.answer(p.text, LAST['res'], LAST['scn'], LAST['cons'])
    return dict(text=text, source=src)


@app.get('/api/benchmark')
def benchmark():
    """Pre-event benchmark (../benchmark.py, ../scale.py) for the Results page."""
    R = json.loads((HERE.parent / 'results.json').read_text())
    SC = json.loads((HERE.parent / 'scaling.json').read_text())
    keys = ('avg_latency_ms', 'mlu', 'overloaded_links', 'dropped_gbps', 'cost')
    CODE = [n for n, _, _ in engine.NSF_NODES]
    out = {}
    for name, v in R.items():
        out[name] = dict(classical={k: v['classical'][k] for k in keys},
                         qiea={k: v['qiea_mean'][k][0] for k in keys}, qiea_sd={k: v['qiea_mean'][k][1] for k in keys},
                         random={k: v['random_mean'][k][0] for k in keys}, qiea_time_s=v['qiea_time_s'][0],
                         evals=v['evals'], total_gbps=v['total_gbps'], n_flows=v['n_flows'], hist=v['hist'][::3],
                         util_classical={engine.link_key(CODE[e[0]], CODE[e[1]]): u for e, u in zip(v['classical']['edges'], v['classical']['util'])},
                         util_qiea={engine.link_key(CODE[e[0]], CODE[e[1]]): u for e, u in zip(v['qiea_best']['edges'], v['qiea_best']['util'])})
    return dict(scenarios=out, scaling=SC)


class Prompt(BaseModel):
    system: str = 'You are Q-Route, a concise optimisation assistant. Answer in 2-4 plain sentences.'
    prompt: str


@app.post('/api/llm')
def llm_any(p: Prompt):
    """Generic LLM call for the Android app (any domain). The API key never leaves this server."""
    text, src = llm._try([dict(role='system', content=p.system[:2000]), dict(role='user', content=p.prompt[:4000])], max_tokens=260)
    return dict(text=text, source=src)


# ============================================================================ use cases
class Case(BaseModel):
    seed: int = 0
    peak: bool = True
    seq: str = 'S1-20'
    # new, optional — omitted fields keep the original model
    vans: Optional[int] = None
    capacity: Optional[int] = None
    stops: Optional[list] = None
    weights: Optional[dict] = None
    fixed: Optional[dict] = None
    nurses: Optional[list] = None
    seniors: Optional[list] = None
    days: Optional[int] = None
    need: Optional[dict] = None
    leave: Optional[list] = None
    wants_off: Optional[list] = None
    no_nights: Optional[list] = None
    max_days: Optional[int] = None
    w_fair: Optional[float] = None
    pop: Optional[int] = None
    gens: Optional[int] = None
    control: bool = False
    trace: bool = False


def _hours(v):
    if isinstance(v, (int, float)): return float(v)
    m = re.fullmatch(r'\s*(\d{1,2})[:.](\d{2})\s*', str(v or ''))
    return int(m.group(1)) + int(m.group(2)) / 60 if m else None


def _fleet_stops(raw, warn):
    known = {s['name']: s for s in domains.default_stops()}; out, seen = [], set()
    for x in raw[:20]:
        d = {'name': x} if isinstance(x, str) else (x if isinstance(x, dict) else None)
        if not d: continue
        name = re.sub(r'[^\w ,.\'-]', '', str(d.get('name', '')))[:28].strip()
        if not name or name in seen: continue
        base = known.get(name)
        if base: s = dict(base)
        else:
            try: lat, lon = float(d['lat']), float(d['lon'])
            except (KeyError, TypeError, ValueError): warn.append(f'stop "{name}" has no coordinates — skipped'); continue
            b = domains.BBOX
            if not (b[0] <= lat <= b[1] and b[2] <= lon <= b[3]): warn.append(f'stop "{name}" is outside Bengaluru — skipped'); continue
            s = dict(name=name, lat=round(lat, 5), lon=round(lon, 5), due=12.0, parcels=1)
        if d.get('due') is not None:
            h = _hours(d['due'])
            if h is not None and 9.5 <= h <= 20: s['due'] = round(h, 4)
            else: warn.append(f'deadline for {name} must be 09:30–20:00')
        if d.get('parcels') is not None: s['parcels'] = clamp(d['parcels'], 1, 9, 1)
        out.append(s); seen.add(name)
    return out


def _case_kwargs(name, p: Case, warn):
    pop = lambda lo, hi, dflt: clamp(p.pop, lo, hi, dflt) if p.pop is not None else dflt
    gens = lambda lo, hi, dflt: clamp(p.gens, lo, hi, dflt) if p.gens is not None else dflt
    common = dict(seed=clamp(p.seed, 0, 10 ** 6, 0), control=p.control, trace=p.trace)
    if name == 'fleet':
        kw = dict(common, peak=p.peak, vehicles=clamp(p.vans, 1, 4, 2) if p.vans is not None else 2,
                  capacity=clamp(p.capacity, 1, 60, 10) if p.capacity else None, pop=pop(4, 32, 16), gens=gens(50, 1000, 300))
        if p.stops is not None:
            st = _fleet_stops(p.stops, warn)
            if len(st) < 2: raise ValueError('pick at least 2 stops')
            kw['stops'] = st
        return kw
    if name == 'protein':
        key, seq = domains.parse_seq(p.seq)
        long_ = len(seq) > 24
        return dict(common, seq_key=p.seq if key != 'custom' else seq, pop=pop(8, 30 if long_ else 40, 30), gens=gens(200, 1800 if long_ else 3000, 1800))
    if name == 'drug':
        fixed = {}
        for k, f in (p.fixed or {}).items():
            try:
                k2 = int(str(k).upper().lstrip('R')) - (1 if str(k).upper().startswith('R') else 0); fixed[k2] = int(f)
            except (TypeError, ValueError): continue
        return dict(common, weights=p.weights, fixed={k: f for k, f in fixed.items() if 0 <= k < 6 and 0 <= f < 8}, pop=pop(4, 32, 16), gens=gens(50, 1000, 300))
    # roster
    nurses = None
    if p.nurses:
        nurses = []
        for n in p.nurses[:10]:
            n = re.sub(r'[^A-Za-z]', '', str(n))[:12].title()
            if n and n not in nurses: nurses.append(n)
        if len(nurses) < 4: raise ValueError('a roster needs at least 4 nurses')
    names = nurses or domains.NURSES
    need = None
    if p.need:
        rng = {1: (1, 3), 2: (0, 2), 3: (1, 2)}; need = dict(domains.NEED)
        for k, v in p.need.items():
            s = {'morning': 1, 'evening': 2, 'night': 3}.get(str(k).lower()) or clamp(k, 1, 3, 1)
            need[s] = clamp(v, *rng[s], need[s])
        while sum(need.values()) > len(names) and need[1] > 1:
            need[1] -= 1
            if 'morning need reduced: not enough nurses' not in warn: warn.append('morning need reduced: not enough nurses')
    md = clamp(p.max_days, 3, 7, 5) if p.max_days is not None else 5
    req, avail = 7 * sum((need or domains.NEED).values()), len(names) * md
    if req > avail: warn.append(f'{req} shifts a week are needed but {len(names)} nurses × {md} days give only {avail}: some rules have to break')
    cells = lambda lst: [[str(x[0]), x[1]] for x in (lst or []) if isinstance(x, (list, tuple)) and len(x) == 2][:80]
    filt = lambda lst: [x for x in (lst or []) if x in names]
    return dict(common, nurses=nurses, seniors=None if p.seniors is None else filt(p.seniors), days=14 if (p.days or 7) >= 14 else 7, need=need,
                no_nights=None if p.no_nights is None else filt(p.no_nights), wants_off=None if p.wants_off is None else cells(p.wants_off),
                leave=cells(p.leave), max_days=md,
                w_fair=clamp(p.w_fair, 0.0, 5.0, 0.0) if p.w_fair is not None else 0.0, pop=pop(8, 40, 24), gens=gens(200, 3000, 1500))


@app.post('/api/domain/drug/score')
def drug_score(p: dict):
    """Score a hand-made design with the same model (the 'beat the optimizer' bench)."""
    return domains.drug_score((p or {}).get('frags') or [], (p or {}).get('weights'))


@app.post('/api/domain/{name}')
def domain(name: str, p: Case):
    if name not in domains.SOLVERS: return dict(error=f'unknown domain {name}')
    warn = []
    try: kw = _case_kwargs(name, p, warn)
    except ValueError as e: return dict(error=str(e), domain=name)
    r = domains.SOLVERS[name](**kw); CASES[name] = r
    f, fb = _case_facts(name, r)
    return dict(r, facts=f, summary=fb, warnings=warn)


def _case_facts(name, r):
    c, q, rd = r['classical'], r['qiea'], r.get('random')
    if name == 'fleet':
        n = len(r['places']) - 1; v = r.get('vans', 2)
        f = dict(problem=f"{v} delivery van{'s' if v > 1 else ''}, {n} Bengaluru stops with deadlines, real road distances (OpenStreetMap)"
                 + ('; custom stops use estimated distances' if r.get('estimated') else ''), peak_hour_traffic=r['peak'], baseline=r['baseline'],
                 van_capacity_parcels=r.get('capacity'),
                 classical=dict(km=c['km'], late_stops=c['late'], late_minutes=c['late_min'], back_at=c['finish'], overload_parcels=c.get('overload', 0)),
                 q_route=dict(km=q['km'], late_stops=q['late'], late_minutes=q['late_min'], back_at=q['finish'], overload_parcels=q.get('overload', 0), solve_s=round(q['time_s'], 2)))
        if rd: f['random_search_same_budget'] = dict(km=rd['km'], late_stops=len(rd['late']), cost=rd['cost'])
        fb = (f"With {'peak-hour Outer Ring Road traffic' if r['peak'] else 'normal traffic'}, sweep + nearest-neighbour drives {c['km']} km"
              + (f" and reaches {', '.join(c['late'])} {c['late_min']} min late" if c['late'] else ' with every deadline met') + f". Q-Route re-orders all {v} van{'s' if v > 1 else ''} together: {q['km']} km, "
              + (f"{len(q['late'])} late stop{'s' if len(q['late']) != 1 else ''}" if q['late'] else 'every deadline met') + f", back at {q['finish']} — planned in {q['time_s']:.2f} s.")
    elif name == 'protein':
        f = dict(problem='3D HP cubic-lattice protein folding (toy model)', sequence=r['seq'], baseline=r['baseline'],
                 classical=dict(energy=c['energy'], hh_contacts=len(c['contacts']), clashes=c['clashes']),
                 q_route=dict(energy=q['energy'], hh_contacts=len(q['contacts']), clashes=q['clashes'], solve_s=round(q['time_s'], 2)))
        if rd: f['random_search_same_budget'] = dict(energy=rd['energy'], hh_contacts=len(rd['contacts']), clashes=rd['clashes'])
        if q['clashes']:
            fb = (f"Within this budget Q-Route's best fold still has {q['clashes']} clash{'es' if q['clashes'] > 1 else ''}, so it is not a valid fold; "
                  f"greedy chain growth finds {len(c['contacts'])} H–H contacts (energy {c['energy']}). Try more generations. Toy lattice model.")
        else:
            better = len(q['contacts']) > len(c['contacts'])
            fb = (f"Greedy chain growth commits to each turn without look-ahead and finds {len(c['contacts'])} H–H contacts (energy {c['energy']}). "
                  f"Q-Route searches all {r['space']} 3D folds jointly and finds {len(q['contacts'])} contacts (energy {q['energy']})"
                  + (', burying more hydrophobic residues together.' if better else '.') + ' Toy lattice model.')
    elif name == 'drug':
        e = r['exhaustive']
        f = dict(problem='choose 1 of 8 fragments at 6 sites of a scaffold (toy scoring model)', baseline=r['baseline'], weights=r.get('weights'),
                 pinned_sites=r.get('fixed'),
                 classical=dict(score=c['score'], fragments=c['frags'], toxicity=c['tox'], logP=c['logP']), q_route=dict(score=q['score'], fragments=q['frags'], toxicity=q['tox'], logP=q['logP']),
                 exhaustive_check=dict(score=e['score'], combinations=e['evals'], q_route_matches=e['match']))
        if rd: f['random_search_same_budget'] = dict(score=rd['score'])
        gap = round(q['score'] - e['score'], 2)
        fb = (f"Choosing the best pocket fit at each site independently scores {c['score']}" + (f" but stacks bulky halogens (toxicity alert {c['tox']})" if c['tox'] >= 1 else '') + '. '
              f"Q-Route scores all six sites together and reaches {q['score']}"
              + (f", the exact optimum — confirmed by checking all {e['evals']:,} combinations" if e['match'] else f", {gap} from the true optimum ({e['score']}) found by checking all {e['evals']:,} combinations")
              + ". Toy scoring model, not real docking.")
    else:
        hc, hq = c['gaps'] + c['rest'] + c['over'] + c.get('leave', 0), q['gaps'] + q['rest'] + q['over'] + q.get('leave', 0)
        f = dict(problem=f"{len(r['nurses'])} nurses × {len(r['days'])} days, 4 shift types, coverage + seniority + rest rules", baseline=r['baseline'],
                 classical=dict(hard_violations=hc, preference_misses=c['pref'], issues=c['issues'][:4], fairness=c.get('fairness')),
                 q_route=dict(hard_violations=hq, preference_misses=q['pref'], issues=q['issues'][:4], fairness=q.get('fairness')))
        if rd: f['random_search_same_budget'] = dict(hard_violations=rd['gaps'] + rd['rest'] + rd['over'] + rd.get('leave', 0), preference_misses=rd['pref'])
        fb = (f"A greedy day-by-day fill leaves {hc} hard rule break{'s' if hc != 1 else ''}" + (f" (e.g. {c['issues'][0]})" if c['issues'] else '') + f" and {c['pref']} preference misses. "
              f"Q-Route plans the whole roster at once: {hq} hard break{'s' if hq != 1 else ''} and {q['pref']} preference misses.")
    return f, fb


@app.post('/api/domain/{name}/explain')
def domain_explain(name: str, p: Optional[Explain] = None):
    if p and p.facts:
        f = _facts_json(p.facts)
        text, src = llm.explain_generic(name, f, (p.summary or 'No explanation available for this run.')[:1500])
        return dict(text=text, source=src)
    if name not in CASES: return dict(text='Run the solver first.', source='offline')
    f, fb = _case_facts(name, CASES[name])
    text, src = llm.explain_generic(name, f, fb)
    return dict(text=text, source=src)


class DomainText(BaseModel):
    text: str
    ctx: dict = {}


@app.post('/api/domain/{name}/intent')
def domain_intent(name: str, p: DomainText):
    """Plain-English request → typed, guarded parameter changes (fleet, roster, drug). Never a solution."""
    if name == 'network':
        t = engine.topology(p.ctx.get('topo', 'nsfnet') if p.ctx.get('topo') in engine.TOPOS else 'nsfnet')
        return llm.parse_intent(p.text, t['names'], [(a, b) for a, b, _ in t['edges']])
    ctx = dict(p.ctx or {})
    if name == 'fleet' and not ctx.get('stops'): ctx['stops'] = [s[0] for s in domains.STOPS]
    if name == 'roster' and not ctx.get('nurses'): ctx['nurses'] = domains.NURSES
    return llm.parse_domain_intent(name, p.text, ctx)


@app.get('/api/cases')
def cases_meta():
    """Everything the use-case pages need to build their controls, straight from the models."""
    nets = {}
    for k in engine.TOPOS:
        s = engine.make_scenario(k, 0.5)
        nets[k] = dict(topo=engine.topo_json(s), flows=[dict(src=a, dst=b, gbps=round(d, 2)) for a, b, d in s['flows']], base_load=engine.BASE_LOAD[k])
    return dict(
        network=dict(topologies=nets, capacity_gbps=engine.CAP, K=engine.K, bits=engine.NQ, pop=16, gens=300),
        fleet=dict(depot=dict(name=domains.DEPOT[0], lat=domains.DEPOT[1], lon=domains.DEPOT[2]), stops=domains.default_stops(), orr=sorted(domains.ORR),
                   bbox=domains.BBOX, service_min=domains.SERVICE_MIN, start='09:00', pop=16, gens=300, road_ratio=domains.ROAD_RATIO, road_kmh=domains.ROAD_KMH),
        protein=dict(presets=domains.SEQS, min_len=domains.SEQ_MIN, max_len=domains.SEQ_MAX, pop=30, gens=1800, runs=3),
        drug=dict(frags=domains.FRAGS, sites=domains.SITES, fit=domains.FIT.tolist(), props=domains.PROPS.tolist(), core=domains.CORE, weights=domains.DRUG_W, pop=16, gens=300),
        roster=dict(nurses=domains.NURSES, extra=domains.EXTRA_NURSES, days=domains.DAYS, shifts=domains.SHIFTS, need=domains.NEED,
                    no_nights=sorted(domains.NO_NIGHTS), seniors=sorted(domains.SENIOR), wants_off=sorted([list(w) for w in domains.WANTS_OFF]), pop=24, gens=1500))


@app.get('/api/cases/summary')
def cases_summary():
    """Headline results of every use case at its default settings (written by ../cases_bench.py from real runs)."""
    f = HERE / 'data' / 'cases_summary.json'
    return json.loads(f.read_text()) if f.exists() else dict(error='run python3 cases_bench.py to generate the summary')
