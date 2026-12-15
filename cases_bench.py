"""Q-Route use-case summary: runs every use case at its default settings over 10 seeds (QIEA + classical baseline +
the random-search control on the same budget) and writes app/data/cases_summary.json for the site's comparison table.
The classical baselines are deterministic; Q-Route and random search are reported as the average over the 10 runs.
Usage: python3 cases_bench.py"""
import json, pathlib, statistics as st, sys, time

ROOT = pathlib.Path(__file__).parent
sys.path.insert(0, str(ROOT / 'app'))
import domains, engine  # noqa: E402

SEEDS = range(10)
avg = lambda xs, d=1: round(float(st.mean(xs)), d)


def main():
    out = {}; t0 = time.perf_counter(); n = len(SEEDS)

    scn = engine.make_scenario('nsfnet', 0.5); R = [engine.solve(scn, seed=s, control=True) for s in SEEDS]
    c = R[0]['classical']; Q = [r['qiea'] for r in R]; X = [r['random'] for r in R]
    out['network'] = dict(title='Network routing', items=f"{len(R[0]['flows'])} flows", bits=3, qbits=3 * len(R[0]['flows']), space=f"10^{R[0]['space_log10']:.0f}",
                          baseline='Dijkstra (OSPF-style)', metric='busiest link load (%)',
                          classical=round(c['mlu'] * 100), qiea=avg([q['mlu'] * 100 for q in Q], 0), random=avg([x['mlu'] * 100 for x in X], 0),
                          qiea_range=[round(min(q['mlu'] for q in Q) * 100), round(max(q['mlu'] for q in Q) * 100)],
                          extra=dict(lost_classical=round(c['dropped_gbps'], 2), lost_qiea=avg([q['dropped_gbps'] for q in Q], 2), lost_random=avg([x['dropped_gbps'] for x in X], 2),
                                     lossless_runs=sum(q['dropped_gbps'] < .005 for q in Q),
                                     cost_classical=round(c['cost'], 1), cost_qiea=avg([q['cost'] for q in Q]), cost_random=avg([x['cost'] for x in X]),
                                     lat_classical=round(c['avg_latency_ms'], 1), lat_qiea=avg([q['avg_latency_ms'] for q in Q])),
                          time_s=avg([q['time_s'] for q in Q], 2), evals=R[0]['evals'], scenario='NSFNET-14, +50% surge, NY–PA fibre cut')

    R = [domains.fleet(seed=s, control=True) for s in SEEDS]; c = R[0]['classical']; Q = [r['qiea'] for r in R]; X = [r['random'] for r in R]
    out['fleet'] = dict(title='Fleet delivery', items=f"{len(R[0]['places']) - 1} stops", bits=R[0]['bits'], qbits=R[0]['bits'] * (len(R[0]['places']) - 1), space=R[0]['space'],
                        baseline=R[0]['baseline'], metric='late stops', classical=len(c['late']), qiea=avg([len(q['late']) for q in Q]), random=avg([len(x['late']) for x in X]),
                        qiea_range=[min(len(q['late']) for q in Q), max(len(q['late']) for q in Q)],
                        extra=dict(km_classical=round(float(c['km']), 1), km_qiea=avg([q['km'] for q in Q]), km_random=avg([x['km'] for x in X]),
                                   late_min_classical=c['late_min'], late_min_qiea=avg([q['late_min'] for q in Q])),
                        time_s=avg([q['time_s'] for q in Q], 2), evals=R[0]['evals'], scenario='2 vans, 12 Bengaluru stops, peak-hour traffic')

    R = [domains.protein(seed=s, control=True) for s in SEEDS]; c = R[0]['classical']; Q = [r['qiea'] for r in R]; X = [r['random'] for r in R]
    bad = sum(1 for x in X if x['clashes'])
    out['protein'] = dict(title='Protein folding', items=f"{R[0]['length']} residues", bits=3, qbits=3 * (R[0]['length'] - 1), space=R[0]['space'],
                          baseline=R[0]['baseline'], metric='H–H contacts (higher is better)', classical=len(c['contacts']), qiea=avg([len(q['contacts']) for q in Q]),
                          random=avg([len(x['contacts']) for x in X]), qiea_range=[min(len(q['contacts']) for q in Q), max(len(q['contacts']) for q in Q)],
                          extra=dict(energy_classical=c['energy'], energy_qiea=avg([q['energy'] for q in Q]), energy_random=avg([x['energy'] for x in X]), clash_runs_random=bad),
                          random_note=f"{bad} of {n} runs clash — not valid folds" if bad else None,
                          time_s=avg([q['time_s'] for q in Q], 2), evals=R[0]['evals'], scenario=f"sequence S1-20 ({R[0]['seq']}), 3D cubic lattice")

    R = [domains.drug(seed=s, control=True) for s in SEEDS]; c = R[0]['classical']; Q = [r['qiea'] for r in R]; X = [r['random'] for r in R]; e = R[0]['exhaustive']
    out['drug'] = dict(title='Drug design', items='6 sites', bits=3, qbits=18, space=R[0]['space'], baseline=R[0]['baseline'], metric='design score (lower is better)',
                       classical=round(float(c['score']), 2), qiea=avg([q['score'] for q in Q], 2), random=avg([x['score'] for x in X], 2),
                       qiea_range=[round(float(min(q['score'] for q in Q)), 2), round(float(max(q['score'] for q in Q)), 2)],
                       extra=dict(optimum=round(float(e['score']), 2), match=all(abs(q['score'] - e['score']) < 1e-6 for q in Q), match_runs=sum(abs(q['score'] - e['score']) < 1e-6 for q in Q),
                                  combinations=e['evals'], tox_classical=c['tox'], tox_qiea=avg([q['tox'] for q in Q], 2)),
                       time_s=avg([q['time_s'] for q in Q], 2), evals=R[0]['evals'], scenario='benzene core, 8 fragments per site, default weights')

    R = [domains.roster(seed=s, control=True) for s in SEEDS]; c = R[0]['classical']; Q = [r['qiea'] for r in R]; X = [r['random'] for r in R]
    hard = lambda x: x['gaps'] + x['rest'] + x['over'] + x.get('leave', 0)
    out['roster'] = dict(title='Shift rostering', items=f"{len(R[0]['nurses'])} × {len(R[0]['days'])} nurse-days", bits=2, qbits=2 * R[0]['n_items'], space=R[0]['space'],
                         baseline=R[0]['baseline'], metric='hard rule breaks', classical=hard(c), qiea=avg([hard(q) for q in Q]), random=avg([hard(x) for x in X]),
                         qiea_range=[min(hard(q) for q in Q), max(hard(q) for q in Q)],
                         extra=dict(pref_classical=c['pref'], pref_qiea=avg([q['pref'] for q in Q]), pref_random=avg([x['pref'] for x in X]),
                                    cost_classical=round(float(c['cost']), 1), cost_qiea=avg([q['cost'] for q in Q]), cost_random=avg([x['cost'] for x in X]),
                                    fair_classical=c['fairness']['workload'], fair_qiea=avg([q['fairness']['workload'] for q in Q], 2)),
                         time_s=avg([q['time_s'] for q in Q], 2), evals=R[0]['evals'], scenario='6 nurses, 7 days, 2 morning + 1 evening + 1 night per day')

    out['_meta'] = dict(runs=n, seconds=round(time.perf_counter() - t0, 1),
                        note=f'Default settings. The classical baselines are deterministic; Q-Route and random search are the average of {n} runs with different seeds. '
                             'Random search = the same Q-bit sampler with the rotation gate switched off, same number of evaluations.')
    f = ROOT / 'app' / 'data' / 'cases_summary.json'
    f.write_text(json.dumps(out, indent=1, ensure_ascii=False, default=lambda o: o.item() if hasattr(o, 'item') else str(o)))
    for k, v in out.items():
        if k != '_meta': print(f"{v['title']:16s} {v['metric']:32s} classical {v['classical']!s:8s} random {v['random']!s:8s} Q-Route {v['qiea']!s:6s} range {v['qiea_range']} ({v['time_s']} s)")
    print(json.dumps({k: out[k]['extra'] for k in out if k != '_meta'}, default=lambda o: o.item() if hasattr(o, 'item') else str(o)))
    print('wrote', f, out['_meta']['seconds'], 's')


if __name__ == '__main__':
    main()
