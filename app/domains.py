"""Q-Route Engine beyond networks: one quantum-inspired optimizer (QIEA), many problems.

Every domain is "pick one option per item, under shared constraints, at minimum cost":
  - each item gets NB Q-bits (angle θ, P(1) = sin²θ); measuring them picks an option
  - a domain cost function scores the whole choice vector
  - rotation gates pull every Q-bit toward the best choice vector found so far
Each domain also has a classical baseline so the comparison is honest, and (on request) a
random-search control: the same Q-bit sampler with the rotation gate switched off, given the
same number of evaluations, so the effect of the update rule can be seen on its own.
All models are small, synthetic proofs of concept (not production chemistry/biology/logistics).
"""
import itertools, math, re, time
import numpy as np


# ============================================================ shared QIEA core
def _p1(theta):
    """Mean P(1) per item/Q-bit over the population (same summary the UI has always shown)."""
    return np.sin(theta.mean(axis=0)) ** 2


def qiea(n_items, n_bits, cost, pop=16, gens=300, seed=0, dtheta=0.025 * np.pi, n_opts=None, batch=None, trace=False, n_snap=30):
    """Han & Kim style QIEA. `cost(v)` scores one choice vector; `batch(V)` (optional) scores a whole
    population at once and must return exactly the same numbers. Returns (best_v, hist, p1, evals, trace)."""
    r = np.random.default_rng(seed)
    theta = np.full((pop, n_items, n_bits), np.pi / 4)
    w = 2 ** np.arange(n_bits)[::-1]
    best_x, best_v, best_J, stall, hist = None, None, np.inf, 0, []
    every = max(1, gens // n_snap)
    tr = dict(mean=[], snaps=[], snap_gens=[], improvements=[], tunnels=[]) if trace else None
    for g in range(gens):
        if trace and g % every == 0:
            tr['snaps'].append(np.round(_p1(theta), 3).tolist()); tr['snap_gens'].append(g)
        bits = (r.random(theta.shape) < np.sin(theta) ** 2).astype(int)          # measurement
        vals = bits @ w
        if n_opts is not None: vals = vals % n_opts
        Js = batch(vals) if batch is not None else [cost(vals[i]) for i in range(pop)]
        i = int(np.argmin(Js))
        if Js[i] < best_J - 1e-9:
            best_J, best_x, best_v, stall = Js[i], bits[i].copy(), vals[i].copy(), 0
            if trace: tr['improvements'].append(dict(gen=g, cost=float(best_J), v=best_v.tolist()))
        else: stall += 1
        diff = bits != best_x[None]                                                 # rotation gate toward the best
        theta += dtheta * np.where(best_x[None] == 1, 1, -1) * diff
        theta = np.clip(theta, 0.03 * np.pi, 0.47 * np.pi)
        if stall >= 25:                                                             # tunnelling: re-open superposition
            theta[r.random(theta.shape) < 0.15] = np.pi / 4; stall = 0
            if trace: tr['tunnels'].append(g)
        hist.append(float(best_J))
        if trace: tr['mean'].append(float(np.mean(Js)))
    if trace:
        tr['snaps'].append(np.round(_p1(theta), 3).tolist()); tr['snap_gens'].append(gens)
    return best_v, hist, _p1(theta).tolist(), pop * gens, tr


def random_search(n_items, n_bits, cost, per_gen, gens, seed=0, n_opts=None, batch=None):
    """Control run: each generation measures `per_gen` fresh registers at θ = π/4 (every bit a fair coin),
    i.e. the QIEA sampler with learning switched off, on the same evaluation budget."""
    r = np.random.default_rng(10_007 + seed)
    w = 2 ** np.arange(n_bits)[::-1]
    best_v, best_J, hist = None, np.inf, []
    for g in range(gens):
        vals = (r.random((per_gen, n_items, n_bits)) < 0.5).astype(int) @ w
        if n_opts is not None: vals = vals % n_opts
        Js = batch(vals) if batch is not None else [cost(vals[i]) for i in range(per_gen)]
        i = int(np.argmin(Js))
        if Js[i] < best_J: best_J, best_v = Js[i], vals[i].copy()
        hist.append(float(best_J))
    return best_v, hist, per_gen * gens


def thin(seq, n=300):
    """Indices that keep at most n points of a curve, always including the first and last."""
    L = len(seq)
    if L <= n: return list(range(L))
    return sorted(set(np.linspace(0, L - 1, n).round().astype(int).tolist()))


def frames(imps, n=60):
    """At most n improvement frames for search replay (first and last always kept)."""
    if len(imps) <= n: return imps
    return [imps[i] for i in thin(imps, n)]


def search_block(hist, tr, rnd_hist, baseline, pop, gens, evals, per_gen=None, n=300):
    """Compact convergence data for the UI: best-so-far (QIEA, random control), population mean, Q-bit snapshots."""
    idx = thin(hist, n)
    out = dict(x=idx, qiea=[round(hist[i], 4) for i in idx], baseline=baseline, pop=pop, gens=gens, evals=evals,
               per_gen=per_gen or pop, dtheta='0.025π', theta0='π/4', clamp='[0.03π, 0.47π]', tunnel='25 stalled generations → 15% of Q-bits reset to π/4')
    if rnd_hist is not None: out['random'] = [round(rnd_hist[i], 4) for i in idx]
    if tr:
        out['mean'] = [round(tr['mean'][i], 4) for i in idx]
        out['snaps'], out['snap_gens'], out['tunnels'] = tr['snaps'], tr['snap_gens'], tr['tunnels']
    return out


def timed(fn, *a, **k):
    t0 = time.perf_counter(); out = fn(*a, **k); return out, time.perf_counter() - t0


def jain(x):
    """Jain's fairness index: 1 = perfectly even, 1/n = one person does everything."""
    x = np.asarray(x, float); s2 = float((x ** 2).sum())
    return 1.0 if s2 == 0 else float(x.sum() ** 2 / (len(x) * s2))


# ============================================================ 1. fleet delivery routing (Bengaluru)
DEPOT = ('Infosys, Electronic City', 12.8456, 77.6603)
STOPS = [('Koramangala', 12.9352, 77.6245, 11.0), ('Indiranagar', 12.9784, 77.6408, 12.5), ('Whitefield', 12.9698, 77.7500, 13.0),
         ('HSR Layout', 12.9121, 77.6446, 10.25), ('Jayanagar', 12.9250, 77.5938, 11.5), ('Malleshwaram', 13.0031, 77.5643, 13.5),
         ('Hebbal', 13.0358, 77.5970, 12.0), ('Marathahalli', 12.9591, 77.6974, 12.0), ('BTM Layout', 12.9166, 77.6101, 10.5),
         ('MG Road', 12.9756, 77.6050, 11.5), ('RVCE, Mysuru Rd', 12.9237, 77.4987, 13.75), ('Yelahanka', 13.1007, 77.5963, 12.5)]
ORR = {'Whitefield', 'Marathahalli', 'HSR Layout', 'Koramangala', 'Indiranagar', 'BTM Layout'}   # Outer Ring Road corridor
ROAD_RATIO, ROAD_KMH = 1.32, 48.0   # calibrated on the cached OSRM matrix: median road / great-circle distance, median free-flow speed
SERVICE_MIN, START_MIN = 8, 9 * 60
BBOX = (12.70, 13.25, 77.35, 77.90)  # where custom stops may be dropped (greater Bengaluru)


def _gc(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))


def _km(a, b):
    return _gc(a, b) * 1.4      # road distance ≈ 1.4 × great-circle (used only if the OSRM matrix is unavailable)


_ROAD = {}


def road_matrix(pts):
    """Road distance (km) and free-flow drive time (min) between depot + the 12 stops from OpenStreetMap's OSRM router; cached on disk."""
    import json, pathlib, httpx
    f = pathlib.Path(__file__).with_name('data') / 'bengaluru_osrm.json'
    if 'm' in _ROAD: return _ROAD['m']
    if f.exists():
        _ROAD['m'] = json.loads(f.read_text()); return _ROAD['m']
    try:
        coords = ';'.join(f"{lon},{lat}" for lat, lon in pts)
        r = httpx.get(f"https://router.project-osrm.org/table/v1/driving/{coords}", params={'annotations': 'distance,duration'}, timeout=8).json()
        m = dict(km=[[d / 1000 for d in row] for row in r['distances']], min=[[d / 60 for d in row] for row in r['durations']], source='OpenStreetMap / OSRM road network')
        _ROAD['m'] = m
        try: f.parent.mkdir(exist_ok=True); f.write_text(json.dumps(m))   # disk cache; read-only FS (Vercel) just skips it
        except OSError: pass
        return m
    except Exception:
        return None


def default_stops():
    return [dict(name=n, lat=la, lon=lo, due=d, parcels=1) for n, la, lo, d in STOPS]


def hhmm(minutes):
    return f"{int(minutes // 60):02d}:{int(minutes % 60):02d}"


def fleet_setup(peak=True, vehicles=2, stops=None, capacity=None):
    stops = default_stops() if stops is None else stops
    base = [(DEPOT[1], DEPOT[2])] + [(s[1], s[2]) for s in STOPS]
    road = road_matrix(base)
    known = {(s[0], round(s[1], 4), round(s[2], 4)): i + 1 for i, s in enumerate(STOPS)}
    pts = [base[0]] + [(s['lat'], s['lon']) for s in stops]
    names = [DEPOT[0]] + [s['name'] for s in stops]
    idx = [0] + [known.get((s['name'], round(s['lat'], 4), round(s['lon'], 4))) for s in stops]
    n = len(pts)
    slow = np.ones((n, n))
    if peak:
        for i in range(n):
            for j in range(n):
                if names[i] in ORR or names[j] in ORR: slow[i, j] = 1.8   # peak-hour ORR congestion
    D, T, est = np.zeros((n, n)), np.zeros((n, n)), False
    for i in range(n):
        for j in range(n):
            if road is None:
                D[i, j] = _km(pts[i], pts[j]); T[i, j] = D[i, j] / 24.0 * 60
            elif idx[i] is not None and idx[j] is not None:
                D[i, j] = road['km'][idx[i]][idx[j]]; T[i, j] = road['min'][idx[i]][idx[j]] * 1.6   # OSRM free-flow × 1.6 for city traffic
            else:
                est = est or i != j
                D[i, j] = _gc(pts[i], pts[j]) * ROAD_RATIO; T[i, j] = D[i, j] / ROAD_KMH * 60 * 1.6
    T = T * slow                                                                                 # × 1.8 more on the ORR at peak
    due = [None] + [s['due'] for s in stops]
    parcels = [0] + [int(s.get('parcels', 1)) for s in stops]
    return dict(D=D, T=T, names=names, pts=pts, due=due, V=vehicles, peak=peak, road=bool(road), estimated=est,
                parcels=parcels, cap=capacity, custom=[i is None for i in idx])


def fleet_eval(S, routes):
    km = mins = late = 0.0; late_stops = []; finish = []; sched = []
    for r in routes:
        t, prev, rows = float(START_MIN), 0, []
        for s in r:
            km += S['D'][prev, s]; t += S['T'][prev, s]; lt = 0.0
            if t > S['due'][s] * 60: lt = t - S['due'][s] * 60; late += lt; late_stops.append(s)
            rows.append((s, t, lt)); t += SERVICE_MIN; prev = s                     # 8 min service per stop
        km += S['D'][prev, 0]; t += S['T'][prev, 0]; finish.append(t); mins += t - START_MIN; sched.append((rows, t))
    lens = [len(r) for r in routes]
    bal = (max(lens) - min(lens)) if routes else 0
    load = [sum(S['parcels'][s] for s in r) for r in routes]
    over = sum(max(0, l - S['cap']) for l in load) if S.get('cap') else 0
    cost = mins + 4 * late + 2 * bal + 30 * over if routes else 0
    return dict(km=km, drive_min=mins, late_min=late, late_stops=late_stops, finish=max(finish) if finish else START_MIN,
                cost=cost, sched=sched, balance=bal, load=load, overload=over,
                terms=dict(drive=mins, lateness=4 * late, balance=2 * bal, overload=30 * over))


def fleet_bits(V):
    return 3 + (0 if V == 1 else 1 if V == 2 else 2)


def fleet_decode(v, S):
    """Low 3 Q-bits = visiting-order key, high bit(s) = which van. Stops are visited in key order."""
    n = len(v); routes = [[] for _ in range(S['V'])]
    keys = sorted(range(n), key=lambda i: (v[i] & 7, i))
    for i in keys: routes[(v[i] >> 3) % S['V']].append(i + 1)
    return routes


def fleet_classical(S):
    """Sweep + nearest-neighbour: split stops by angle around the depot, then visit the nearest unvisited stop."""
    d0 = S['pts'][0]; idx = list(range(1, len(S['pts']))); V = S['V']
    ang = sorted(idx, key=lambda i: math.atan2(S['pts'][i][0] - d0[0], S['pts'][i][1] - d0[1]))
    n = len(ang); sizes = [n // V + (1 if k < n % V else 0) for k in range(V)]
    groups = [[] for _ in range(V)]
    if S.get('cap'):                                   # capacity-aware sweep: next van when this one is full or has its share
        g = load = 0
        for i in ang:
            if g < V - 1 and groups[g] and (load + S['parcels'][i] > S['cap'] or len(groups[g]) >= sizes[g]): g += 1; load = 0
            groups[g].append(i); load += S['parcels'][i]
    else:
        k = 0
        for g in range(V): groups[g] = ang[k:k + sizes[g]]; k += sizes[g]
    routes = []
    for g in groups:
        r, cur, left = [], 0, set(g)
        while left:
            nxt = min(left, key=lambda j: S['D'][cur, j]); r.append(nxt); left.remove(nxt); cur = nxt
        routes.append(r)
    return routes


def fleet_pack(S, res, routes, t):
    sched = [[dict(stop=S['names'][s], i=s, arrive=hhmm(a), arrive_min=round(a, 1), due=hhmm(S['due'][s] * 60), late_min=round(lt, 1),
                   parcels=S['parcels'][s]) for s, a, lt in rows] + [dict(stop='Depot', i=0, arrive=hhmm(back), arrive_min=round(back, 1))]
             for rows, back in res['sched']]
    return dict(routes=routes, km=round(res['km'], 1), drive_min=round(res['drive_min']), late_min=round(res['late_min']),
                late=[S['names'][i] for i in res['late_stops']], finish=hhmm(res['finish']), cost=round(res['cost'], 1), time_s=t,
                schedule=sched, load=res['load'], overload=res['overload'], balance=res['balance'],
                terms={k: round(v, 2) for k, v in res['terms'].items()})


def fleet(peak=True, seed=0, vehicles=2, stops=None, capacity=None, pop=16, gens=300, control=False, trace=False):
    S = fleet_setup(peak, vehicles, stops, capacity)
    nb, n = fleet_bits(vehicles), len(S['pts']) - 1
    cr, tc = timed(fleet_classical, S); c = fleet_eval(S, cr)
    cost = lambda v: fleet_eval(S, fleet_decode(v, S))['cost']
    (v, hist, p1, ev, tr), tq = timed(qiea, n, nb, cost, pop=pop, gens=gens, seed=seed, trace=trace)
    qr = fleet_decode(v, S); q = fleet_eval(S, qr)
    out = dict(domain='fleet', classical=fleet_pack(S, c, cr, tc), qiea=fleet_pack(S, q, qr, tq), history=hist, qbit_p1=p1, evals=ev,
               places=[dict(name=nm, lat=p[0], lon=p[1], due=(None if d is None else f"{int(d):02d}:{int(round((d % 1) * 60)):02d}"), orr=nm in ORR,
                            parcels=pc, custom=cu) for nm, p, d, pc, cu in zip(S['names'], S['pts'], S['due'], S['parcels'], S['custom'])],
               space=f"{2 ** (nb * n):.1e}", baseline='Sweep + nearest-neighbour', peak=peak, roads=S['road'], estimated=S['estimated'],
               vans=vehicles, capacity=capacity, bits=nb, n_items=n)
    rh = None
    if control:
        (rv, rh, _), trn = timed(random_search, n, nb, cost, pop, gens, seed)
        rr = fleet_decode(rv, S); out['random'] = fleet_pack(S, fleet_eval(S, rr), rr, trn)
    out['search'] = search_block(hist, tr, rh, round(c['cost'], 2), pop, gens, ev)
    if trace:
        fr = []
        for f in frames(tr['improvements']):
            rt = fleet_decode(f['v'], S); e = fleet_eval(S, rt)
            fr.append(dict(gen=f['gen'], cost=round(f['cost'], 1), routes=rt, km=round(e['km'], 1), late=len(e['late_stops'])))
        out['search']['improvements'] = fr
    return out


# ============================================================ 2. protein folding (3D HP cubic lattice)
SEQS = {'S1-20': 'HPHPPHHPHPPHPHHPPHPH', 'S2-24': 'HHPPHPPHPPHPPHPPHPPHPPHH', 'S3-36': 'PPPHHPPHHPPPPPHHHHHHHPPHHPPPPHHPPHPP'}
DIRS3 = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
D3 = np.array(DIRS3)
SEQ_MIN, SEQ_MAX = 6, 40


def parse_seq(seq):
    if seq in SEQS: return seq, SEQS[seq]
    s = re.sub(r'[\s,\-]', '', str(seq or '')).upper()
    if not re.fullmatch(rf'[HP]{{{SEQ_MIN},{SEQ_MAX}}}', s):
        raise ValueError(f'sequence must be {SEQ_MIN}–{SEQ_MAX} letters of H and P (got "{str(seq)[:60]}")')
    return 'custom', s


def fold_coords(moves):
    xyz = [(0, 0, 0)]
    for m in moves:
        d = DIRS3[int(m) % 6]; x, y, z = xyz[-1]; xyz.append((x + d[0], y + d[1], z + d[2]))
    return xyz


def fold_energy(seq, xyz):
    pos, clash = {}, 0
    for i, p in enumerate(xyz):
        if p in pos: clash += 1
        else: pos[p] = i
    contacts = []
    for i, (x, y, z) in enumerate(xyz):
        if seq[i] != 'H': continue
        for dx, dy, dz in DIRS3:
            j = pos.get((x + dx, y + dy, z + dz))
            if j is not None and j > i + 1 and seq[j] == 'H': contacts.append((i, j))
    return -len(contacts), clash, contacts


def fold_batch(seq):
    """Vectorised fold_energy for a whole population: returns (contacts, clashes) arrays, identical to the scalar version
    (a contact counts only the first residue that occupies a lattice site, exactly like the dict lookup above)."""
    L = len(seq); H = np.array([c == 'H' for c in seq])
    i0, j0 = np.triu_indices(L, 2); HH = H[i0] & H[j0]; i0, j0 = i0[HH], j0[HH]
    def ev(V):
        V = np.asarray(V); P = len(V)
        xyz = np.concatenate([np.zeros((P, 1, 3), np.int64), np.cumsum(D3[V % 6], axis=1)], axis=1)
        keys = (xyz[..., 0] + 64) * 16384 + (xyz[..., 1] + 64) * 128 + (xyz[..., 2] + 64)       # one integer per lattice site
        order = np.argsort(keys, axis=1, kind='stable'); sk = np.take_along_axis(keys, order, 1)
        same = np.zeros_like(sk, bool); same[:, 1:] = sk[:, 1:] == sk[:, :-1]
        dup = np.zeros((P, L), bool); np.put_along_axis(dup, order, same, 1)                     # site already taken by an earlier residue
        con = ((np.abs(xyz[:, i0] - xyz[:, j0]).sum(-1) == 1) & ~dup[:, j0]).sum(1)
        return con, dup.sum(1)
    return ev


def fold_classical(seq):
    """Greedy chain growth on the cubic lattice: each step takes the move with the most H–H contacts now, then the most compact."""
    moves = []
    for k in range(len(seq) - 1):
        best = None
        for m in range(6):
            xyz = fold_coords(moves + [m]); e, c, _ = fold_energy(seq[:len(xyz)], xyz)
            cx, cy, cz = (sum(p[a] for p in xyz) / len(xyz) for a in range(3))
            sc = (e + 10 * c, sum((p[0] - cx) ** 2 + (p[1] - cy) ** 2 + (p[2] - cz) ** 2 for p in xyz))
            if best is None or sc < best[0]: best = (sc, m)
        moves.append(best[1])
    return moves


def _rg(xyz):
    a = np.array(xyz, float); return float(np.sqrt(((a - a.mean(0)) ** 2).sum(1).mean()))


def protein(seq_key='S1-20', seed=0, pop=30, gens=1800, runs=3, control=False, trace=False):
    key, seq = parse_seq(seq_key)
    L = len(seq)
    cm, tc = timed(fold_classical, seq); cxyz = fold_coords(cm); ce, cc, ccon = fold_energy(seq, cxyz)
    ev = fold_batch(seq)
    soft = lambda V: (lambda con, dup: -con + 2 * dup)(*ev(V))                                   # soft clash penalty during search
    strict = lambda v: (lambda e: e[0] + 10 * e[1])(fold_energy(seq, fold_coords(list(v))))
    t0 = time.perf_counter()
    R = [qiea(L - 1, 3, None, pop=pop, gens=gens, seed=seed * 3 + k, n_opts=6, batch=soft, trace=trace) for k in range(runs)]   # independent Q-populations
    v, hist, p1, _, tr = min(R, key=lambda r: strict(r[0])); evn = sum(r[3] for r in R); tq = time.perf_counter() - t0
    qxyz = fold_coords(list(v)); qe, qc, qcon = fold_energy(seq, qxyz)
    pack = lambda xyz, e, c, con, t: dict(xyz=xyz, energy=e, clashes=c, contacts=con, time_s=t, rg=round(_rg(xyz), 3),
                                          terms=dict(contacts=e, clash=10 * c))
    out = dict(domain='protein', seq=seq, seq_key=key, best_known=None, classical=pack(cxyz, ce, cc, ccon, tc), qiea=pack(qxyz, qe, qc, qcon, tq),
               history=hist, qbit_p1=p1, evals=evn, space=f"{5 ** (L - 2):.1e}", baseline='Greedy chain growth',
               runs=[dict(seed=seed * 3 + k, energy=fold_energy(seq, fold_coords(list(r[0])))[0], clashes=fold_energy(seq, fold_coords(list(r[0])))[1]) for k, r in enumerate(R)],
               length=L, h_count=seq.count('H'), bits=3, n_items=L - 1)
    rh = None
    if control:
        (rv, rh, _), trn = timed(random_search, L - 1, 3, None, pop * runs, gens, seed, n_opts=6, batch=soft)
        rxyz = fold_coords(list(rv)); re_, rc, rcon = fold_energy(seq, rxyz); out['random'] = pack(rxyz, re_, rc, rcon, trn)
    out['search'] = search_block(hist, tr, rh, ce + 10 * cc, pop, gens, evn, per_gen=pop * runs)
    if trace:
        fr = []
        for f in frames(tr['improvements']):
            xyz = fold_coords(f['v']); e, c, con = fold_energy(seq, xyz)
            fr.append(dict(gen=f['gen'], cost=f['cost'], xyz=xyz, energy=e, clashes=c, contacts=con))
        out['search']['improvements'] = fr
    return out


# ============================================================ 3. drug fragment design (toy model)
FRAGS = ['–H', '–CH₃', '–F', '–Cl', '–OH', '–NH₂', '–OCH₃', '–CF₃']
# per-fragment property increments: MW, cLogP, HBD, HBA, tPSA, toxicity-alert weight
PROPS = np.array([[1, 0.0, 0, 0, 0, 0], [15, 0.5, 0, 0, 0, 0], [19, 0.14, 0, 0, 0, 0], [35.5, 0.71, 0, 0, 0, .2],
                  [17, -0.67, 1, 1, 20.2, 0], [16, -1.23, 1, 1, 26.0, .3], [31, -0.02, 0, 1, 9.2, 0], [69, 0.88, 0, 0, 0, .1]])
HEAVY = np.array([0, 1, 1, 1, 1, 1, 2, 4])      # heavy atoms each fragment adds (for the aromatic proportion in ESOL)
ROTB = np.array([0, 0, 0, 0, 0, 0, 1, 0])       # rotatable bonds each fragment adds (aryl–OMe)
CORE = dict(name='benzene core', MW=78.1, logP=1.9, HBD=0, HBA=0, tPSA=0.0)
SITES = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6']
# synthetic "pocket fit" (kcal/mol, more negative = better) per site × fragment
FIT = np.array([[0, -.6, -.4, -1.1, -.3, -.2, -.5, -1.5], [0, -.4, -.8, -.6, -1.2, -1.0, -.7, -.3], [0, -.9, -.3, -.7, -.2, -.4, -1.0, -1.2],
                [0, -.2, -.6, -.4, -1.1, -1.3, -.5, -.2], [0, -.8, -.5, -1.0, -.1, -.3, -.6, -1.4], [0, -.3, -.7, -.5, -.9, -.8, -1.1, -.6]])
DRUG_W = dict(potency=1.0, toxicity=1.0, druglike=1.0, solubility=0.0)


def drug_weights(w=None):
    out = dict(DRUG_W)
    for k, v in (w or {}).items():
        if k in out:
            try: out[k] = float(min(3.0, max(0.0, float(v))))
            except (TypeError, ValueError): pass
    return out


def drug_eval(v, W=None):
    W = W or DRUG_W
    v = list(v); P = PROPS[v].sum(axis=0)
    mw, logp, hbd, hba, tpsa = CORE['MW'] + P[0] - len(v), CORE['logP'] + P[1], CORE['HBD'] + P[2], CORE['HBA'] + P[3], CORE['tPSA'] + P[4]
    dock = float(sum(FIT[i, f] for i, f in enumerate(v)))
    clash = sum(0.8 for i in range(len(v) - 1) if v[i] in (3, 7) and v[i + 1] in (3, 7))      # adjacent bulky halogen groups clash
    hb_pair = sum(-0.5 for i in range(len(v) - 1) if v[i] in (4, 5) and v[i + 1] == 6)       # H-bond donor next to methoxy: bonus
    tox = float(P[5]) + (0.6 if sum(1 for f in v if f in (3, 7)) >= 3 else 0)
    viol = int(mw > 500) + int(logp > 5) + int(hbd > 5) + int(hba > 10)
    desir = max(0, 1 - abs(logp - 2.5) / 3) * max(0, 1 - max(0, tpsa - 90) / 60)              # QED-like desirability (0..1)
    heavy = 6 + int(HEAVY[v].sum()); rb = int(ROTB[v].sum())
    logs = 0.16 - 0.63 * logp - 0.0062 * mw + 0.066 * rb - 0.74 * (6 / heavy)                 # ESOL (Delaney 2004) solubility estimate
    fit = dock + clash + hb_pair
    score = W['potency'] * fit + W['toxicity'] * 2.0 * tox + 1.5 * viol - W['druglike'] * 1.5 * desir + W['solubility'] * 0.5 * (-logs)
    return dict(score=score, dock=fit, MW=mw, logP=logp, HBD=hbd, HBA=hba, tPSA=tpsa, tox=tox, violations=viol, desirability=desir, logS=logs,
                terms=dict(fit=W['potency'] * fit, toxicity=W['toxicity'] * 2.0 * tox, lipinski=1.5 * viol, druglike=-W['druglike'] * 1.5 * desir,
                           solubility=W['solubility'] * 0.5 * (-logs)))


_ALL = {}


def all_designs():
    if 'a' not in _ALL: _ALL['a'] = np.indices((8,) * 6).reshape(6, -1).T.astype(np.int64)   # same order as itertools.product
    return _ALL['a']


def drug_batch(V, W):
    """Vectorised drug score (used for the exhaustive check and the random control; finalists are re-scored exactly)."""
    V = np.asarray(V); N = len(V); P = np.zeros((N, 6)); dock = np.zeros(N); heavy = np.full(N, 6); rb = np.zeros(N)
    for k in range(V.shape[1]):
        P += PROPS[V[:, k]]; dock += FIT[k, V[:, k]]; heavy = heavy + HEAVY[V[:, k]]; rb += ROTB[V[:, k]]
    bulky = np.isin(V, (3, 7))
    clash = 0.8 * (bulky[:, :-1] & bulky[:, 1:]).sum(1); hbp = -0.5 * (np.isin(V[:, :-1], (4, 5)) & (V[:, 1:] == 6)).sum(1)
    tox = P[:, 5] + np.where(bulky.sum(1) >= 3, 0.6, 0.0)
    mw, logp, hbd, hba, tpsa = CORE['MW'] + P[:, 0] - V.shape[1], CORE['logP'] + P[:, 1], P[:, 2], P[:, 3], P[:, 4]
    viol = (mw > 500).astype(int) + (logp > 5) + (hbd > 5) + (hba > 10)
    desir = np.maximum(0, 1 - np.abs(logp - 2.5) / 3) * np.maximum(0, 1 - np.maximum(0, tpsa - 90) / 60)
    logs = 0.16 - 0.63 * logp - 0.0062 * mw + 0.066 * rb - 0.74 * (6 / heavy)
    return W['potency'] * (dock + clash + hbp) + W['toxicity'] * 2.0 * tox + 1.5 * viol - W['druglike'] * 1.5 * desir + W['solubility'] * 0.5 * (-logs)


def _pin(v, fixed):
    if not fixed: return v
    v = np.array(v).copy()
    for k, f in fixed.items(): v[k] = f
    return v


def drug_pack(v, W, t):
    res = drug_eval(v, W); rnd = lambda x: round(x, 2) if isinstance(x, float) else x
    return dict(frags=[FRAGS[f] for f in v], idx=[int(f) for f in v], **{k: rnd(x) for k, x in res.items() if k != 'terms'},
                terms={k: round(x, 3) for k, x in res['terms'].items()}, time_s=t)


def drug(seed=0, weights=None, fixed=None, pop=16, gens=300, control=False, trace=False):
    W = drug_weights(weights)
    fixed = {int(k): int(f) for k, f in (fixed or {}).items() if 0 <= int(k) < 6 and 0 <= int(f) < 8}
    t0 = time.perf_counter()
    cv = [fixed.get(i, int(np.argmin(FIT[i]))) for i in range(len(SITES))]       # classical: best pocket fit per site, independently
    c = drug_eval(cv, W); tc = time.perf_counter() - t0
    cost = lambda v: drug_eval(_pin(v, fixed), W)['score']
    (v, hist, p1, ev, tr), tq = timed(qiea, len(SITES), 3, cost, pop=pop, gens=gens, seed=seed, trace=trace)
    v = [int(x) for x in _pin(v, fixed)]; q = drug_eval(v, W)
    t0 = time.perf_counter(); A = all_designs()
    mask = np.ones(len(A), bool)
    for k, f in fixed.items(): mask &= A[:, k] == f
    cand = np.flatnonzero(mask); sc = drug_batch(A[cand], W); m = sc.min()
    fin = [tuple(int(x) for x in A[cand[i]]) for i in np.flatnonzero(sc <= m + 1e-6)]          # re-score finalists exactly
    best = min(fin, key=lambda x: drug_eval(x, W)['score']); b = drug_eval(best, W); tb = time.perf_counter() - t0
    out = dict(domain='drug', core=CORE, sites=SITES, classical=drug_pack(cv, W, tc), qiea=drug_pack(v, W, tq),
               exhaustive=dict(score=round(b['score'], 2), time_s=tb, evals=int(len(cand)), frags=[FRAGS[f] for f in best], idx=list(best),
                               match=bool(abs(b['score'] - q['score']) < 1e-9 or [FRAGS[f] for f in best] == [FRAGS[f] for f in v])),
               history=hist, qbit_p1=p1, evals=ev, space=f"{8 ** len(SITES):,}", baseline='Best fit per site (greedy)',
               weights=W, fixed={str(k): f for k, f in fixed.items()}, bits=3, n_items=len(SITES))
    rh = None
    if control:
        bat = lambda V: drug_batch(np.array([_pin(x, fixed) for x in V]), W)
        (rv, rh, _), trn = timed(random_search, len(SITES), 3, None, pop, gens, seed, batch=bat)
        out['random'] = drug_pack([int(x) for x in _pin(rv, fixed)], W, trn)
    out['search'] = search_block(hist, tr, rh, round(c['score'], 4), pop, gens, ev)
    if trace:
        out['search']['improvements'] = [dict(gen=f['gen'], cost=round(f['cost'], 3), frags=[FRAGS[x] for x in _pin(f['v'], fixed)],
                                              idx=[int(x) for x in _pin(f['v'], fixed)]) for f in frames(tr['improvements'])]
    return out


def drug_score(frags, weights=None):
    """Score a hand-made design (list of 6 fragment indices or names) with the same model."""
    v = []
    for f in list(frags)[:6]:
        if isinstance(f, str):
            k = f.strip().replace('-', '–').translate(str.maketrans('0123456789', '₀₁₂₃₄₅₆₇₈₉')); k = k if k.startswith('–') else '–' + k
            v.append(FRAGS.index(k) if k in FRAGS else 0)
        else: v.append(int(f) % 8)
    v += [0] * (6 - len(v))
    return drug_pack(v, drug_weights(weights), 0.0)


# ============================================================ 4. hospital shift rostering
NURSES = ['Asha', 'Bhavna', 'Chetan', 'Divya', 'Esha', 'Farhan']
EXTRA_NURSES = ['Gauri', 'Harish', 'Isha', 'Jayant']
DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
SHIFTS = ['Off', 'Morning', 'Evening', 'Night']
NEED = {1: 2, 2: 1, 3: 1}                          # per day: 2 morning, 1 evening, 1 night
NO_NIGHTS = {'Bhavna', 'Esha'}                     # soft preferences
SENIOR = {'Asha', 'Chetan', 'Farhan'}               # every night and every morning team needs one senior
WANTS_OFF = {('Chetan', 'Sat'), ('Divya', 'Sun'), ('Asha', 'Wed'), ('Farhan', 'Fri')}


def roster_setup(nurses=None, seniors=None, days=7, need=None, no_nights=None, wants_off=None, leave=None, max_days=5, w_fair=0.0):
    names = list(nurses) if nurses else list(NURSES)
    D = 14 if int(days or 7) >= 14 else 7
    labels = [DAYS[d % 7] + ('' if d < 7 else ' ²') for d in range(D)]
    seniors = set(SENIOR if seniors is None else seniors) & set(names)
    no_nights = set(NO_NIGHTS if no_nights is None else no_nights) & set(names)
    need = dict(NEED) if need is None else {int(k): int(v) for k, v in need.items()}
    pos = {n: i for i, n in enumerate(names)}
    def cells(lst, weekly):
        out = set()
        for n, d in lst or []:
            if n not in pos: continue
            if isinstance(d, str):
                if d not in DAYS: continue
                ds = [DAYS.index(d) + 7 * w for w in range(D // 7)] if weekly else [DAYS.index(d)]
            else: ds = [int(d)] if 0 <= int(d) < D else []
            out |= {(pos[n], x) for x in ds}
        return out
    want = cells(WANTS_OFF if wants_off is None else wants_off, True)
    lv = cells(leave, False)
    m = lambda cs: np.array([[(i, d) in cs for d in range(D)] for i in range(len(names))], bool)
    return dict(names=names, N=len(names), D=D, labels=labels, need=need, seniors=seniors, no_nights=no_nights,
                sen=np.array([n in seniors for n in names]), nn=np.array([n in no_nights for n in names]),
                want=m(want), leave=m(lv), want_cells=sorted(want), leave_cells=sorted(lv), max_days=int(max_days), w_fair=float(w_fair))


def roster_batch(S):
    N, D, need, maxd, wf = S['N'], S['D'], S['need'], S['max_days'], S['w_fair']
    sen, nn, want, leave = S['sen'][None, :, None], S['nn'][None, :, None], S['want'][None], S['leave'][None]
    def ev(V):
        R = np.asarray(V).reshape(len(V), N, D); work = R > 0
        gaps = sum(np.maximum(0, k - (R == s).sum(1)).sum(1) for s, k in need.items() if k > 0)
        gaps = gaps + sum((~((R == s) & sen).any(1)).sum(1) for s in (1, 3))
        over = sum(np.maximum(0, work[:, :, w * 7:(w + 1) * 7].sum(2) - maxd).sum(1) for w in range(D // 7))
        rest = ((R[:, :, :-1] == 3) & (R[:, :, 1:] == 1)).sum((1, 2))
        pref = ((R == 3) & nn).sum((1, 2)) + (work & want).sum((1, 2))
        lv = (work & leave).sum((1, 2))
        cost = 10 * gaps + 8 * rest + 6 * over + 1.5 * pref + 10 * lv
        if wf:
            tot, ni = work.sum(2), (R == 3).sum(2)
            cost = cost + wf * ((tot.max(1) - tot.min(1)) + (ni.max(1) - ni.min(1)))
        return cost
    return ev


def roster_eval(v, S=None):
    """Score one roster and list every rule it breaks (cell-level flags drive the UI highlights)."""
    S = S or roster_setup()
    N, D, names, lab = S['N'], S['D'], S['names'], S['labels']
    R = np.array(v).reshape(N, D); gaps = rest = over = pref = lv = 0; issues, flags = [], []
    for d in range(D):
        for s, k in S['need'].items():
            have = int((R[:, d] == s).sum())
            if have < k: gaps += k - have; issues.append(f"{lab[d]} {SHIFTS[s].lower()} short by {k - have}"); flags.append(dict(kind='gap', d=d, s=s, n=k - have))
        for s in (1, 3):
            if not any(R[n, d] == s and S['sen'][n] for n in range(N)): gaps += 1; issues.append(f"{lab[d]} {SHIFTS[s].lower()}: no senior"); flags.append(dict(kind='senior', d=d, s=s))
    for n, name in enumerate(names):
        for w in range(D // 7):
            work = int((R[n, w * 7:(w + 1) * 7] > 0).sum())
            if work > S['max_days']:
                over += work - S['max_days']; issues.append(f"{name} works {work} days" + (f' (week {w + 1})' if D > 7 else '')); flags.append(dict(kind='over', i=n, w=w))
        for d in range(D - 1):
            if R[n, d] == 3 and R[n, d + 1] == 1: rest += 1; issues.append(f"{name}: night → morning ({lab[d]}→{lab[d + 1]})"); flags.append(dict(kind='rest', i=n, d=d))
        for d in range(D):
            if S['nn'][n] and R[n, d] == 3: pref += 1; flags.append(dict(kind='pref', i=n, d=d, why='prefers no nights'))
            if S['want'][n, d] and R[n, d] > 0: pref += 1; flags.append(dict(kind='pref', i=n, d=d, why='asked for this day off'))
            if S['leave'][n, d] and R[n, d] > 0: lv += 1; issues.append(f"{name} rostered while on leave ({lab[d]})"); flags.append(dict(kind='leave', i=n, d=d))
    work = (R > 0).sum(1); nights = (R == 3).sum(1)
    fp = int(work.max() - work.min() + nights.max() - nights.min())
    cost = float(roster_batch(S)(np.array(v)[None])[0])
    cov = [[int((R[:, d] == s).sum()) for d in range(D)] for s in (1, 2, 3)]
    return dict(cost=cost, gaps=gaps, rest=rest, over=over, pref=pref, leave=lv, issues=issues, grid=R.tolist(), flags=flags,
                fairness=dict(workload=round(jain(work), 3), nights=round(jain(nights), 3), spread=fp, work=work.tolist(), night_counts=nights.tolist()),
                coverage=cov, terms=dict(coverage=10 * gaps, rest=8 * rest, overwork=6 * over, preference=1.5 * pref, leave=10 * lv,
                                          fairness=S['w_fair'] * fp))


def roster_classical(S=None):
    """Greedy day by day: fill each required shift with the least-worked available nurse (no look-ahead for rest rules)."""
    S = S or roster_setup()
    N, D = S['N'], S['D']; R = np.zeros((N, D), int); load = [0] * N
    order = [s for s in (1, 2, 3) for _ in range(S['need'].get(s, 0))]
    for d in range(D):
        free = {n for n in range(N) if not S['leave'][n, d]}
        for s in order:
            if not free: break
            n = min(free, key=lambda i: (load[i], i)); R[n, d] = s; free.remove(n); load[n] += 1
    return R.flatten().tolist()


def roster(seed=0, nurses=None, seniors=None, days=7, need=None, no_nights=None, wants_off=None, leave=None, max_days=5, w_fair=0.0,
           pop=24, gens=1500, control=False, trace=False):
    S = roster_setup(nurses, seniors, days, need, no_nights, wants_off, leave, max_days, w_fair)
    n_items = S['N'] * S['D']; bat = roster_batch(S)
    cv, tc = timed(roster_classical, S); c = roster_eval(cv, S)
    (v, hist, p1, ev, tr), tq = timed(qiea, n_items, 2, None, pop=pop, gens=gens, seed=seed, batch=bat, trace=trace)
    q = roster_eval(v, S)
    for x, t in ((c, tc), (q, tq)): x['time_s'] = t
    lab = S['labels']
    out = dict(domain='roster', nurses=S['names'], days=lab, shifts=SHIFTS, no_nights=sorted(S['no_nights']), seniors=sorted(S['seniors']),
               wants_off=[[S['names'][i], lab[d]] for i, d in S['want_cells']], leave=[[S['names'][i], lab[d]] for i, d in S['leave_cells']],
               want_cells=S['want_cells'], leave_cells=S['leave_cells'], need=S['need'], max_days=S['max_days'], w_fair=S['w_fair'],
               classical=c, qiea=q, history=hist, qbit_p1=p1, evals=ev, space=f"{4 ** n_items:.1e}", baseline='Greedy day-by-day fill',
               bits=2, n_items=n_items)
    rh = None
    if control:
        (rv, rh, _), trn = timed(random_search, n_items, 2, None, pop, gens, seed, batch=bat)
        out['random'] = dict(roster_eval(rv, S), time_s=trn)
    out['search'] = search_block(hist, tr, rh, c['cost'], pop, gens, ev)
    if trace:
        out['search']['improvements'] = [dict(gen=f['gen'], cost=f['cost'], grid=np.array(f['v']).reshape(S['N'], S['D']).tolist())
                                         for f in frames(tr['improvements'])]
    return out


SOLVERS = dict(fleet=fleet, protein=protein, drug=drug, roster=roster)


if __name__ == '__main__':
    for name, fn in SOLVERS.items():
        t0 = time.perf_counter(); r = fn(); dt = time.perf_counter() - t0
        c, q = r['classical'], r['qiea']
        if name == 'fleet': print('roads:', r['roads']); print(f"fleet  classical {c['km']} km late {c['late_min']} min {c['late']} | QIEA {q['km']} km late {q['late_min']} {q['late']} | {q['time_s']:.2f}s")
        if name == 'protein': print(f"protein classical E={c['energy']} clash={c['clashes']} | QIEA E={q['energy']} clash={q['clashes']} | {q['time_s']:.2f}s")
        if name == 'drug': print(f"drug   classical score {c['score']} viol {c['violations']} tox {c['tox']} logP {c['logP']} | QIEA {q['score']} viol {q['violations']} | exhaustive {r['exhaustive']['score']} match={r['exhaustive']['match']} ({r['exhaustive']['time_s']:.1f}s) | {q['time_s']:.2f}s")
        if name == 'roster': print(f"roster classical cost {c['cost']} gaps {c['gaps']} rest {c['rest']} over {c['over']} pref {c['pref']} | QIEA {q['cost']} gaps {q['gaps']} rest {q['rest']} over {q['over']} pref {q['pref']} | {q['time_s']:.2f}s")
