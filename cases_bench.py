"""Q-Route use-case summary: runs every use case once at its default settings (QIEA + classical baseline + the
random-search control on the same budget) and writes app/data/cases_summary.json for the site's comparison table.
Usage: python3 cases_bench.py"""
import json, pathlib, sys, time

ROOT = pathlib.Path(__file__).parent
sys.path.insert(0, str(ROOT / 'app'))
import domains, engine  # noqa: E402


def main():
    out = {}
    t0 = time.perf_counter(); r = engine.solve(engine.make_scenario('nsfnet', 0.5), control=True)
    c, q, rd = r['classical'], r['qiea'], r['random']
    out['network'] = dict(title='Network routing', items=f"{len(r['flows'])} flows", bits=3, qbits=3 * len(r['flows']), space=f"10^{r['space_log10']:.0f}",
                          baseline='Dijkstra (OSPF-style)', metric='traffic lost (Gbps)',
                          classical=round(c['dropped_gbps'], 2), qiea=round(q['dropped_gbps'], 2), random=round(rd['dropped_gbps'], 2),
                          extra=dict(mlu_classical=round(c['mlu'], 3), mlu_qiea=round(q['mlu'], 3), mlu_random=round(rd['mlu'], 3),
                                     cost_classical=round(c['cost'], 1), cost_qiea=round(q['cost'], 1), cost_random=round(rd['cost'], 1)),
                          time_s=round(q['time_s'], 2), evals=r['evals'], scenario='NSFNET-14, +50% surge, NY–PA fibre cut')
    r = domains.fleet(control=True); c, q, rd = r['classical'], r['qiea'], r['random']
    out['fleet'] = dict(title='Fleet delivery', items=f"{len(r['places']) - 1} stops", bits=r['bits'], qbits=r['bits'] * (len(r['places']) - 1), space=r['space'],
                        baseline=r['baseline'], metric='late stops', classical=len(c['late']), qiea=len(q['late']), random=len(rd['late']),
                        extra=dict(km_classical=c['km'], km_qiea=q['km'], km_random=rd['km'], late_min_classical=c['late_min'], late_min_qiea=q['late_min']),
                        time_s=round(q['time_s'], 2), evals=r['evals'], scenario='2 vans, 12 Bengaluru stops, peak-hour traffic')
    r = domains.protein(control=True); c, q, rd = r['classical'], r['qiea'], r['random']
    out['protein'] = dict(title='Protein folding', items=f"{r['length']} residues", bits=3, qbits=3 * (r['length'] - 1), space=r['space'],
                          baseline=r['baseline'], metric='H–H contacts (higher is better)', classical=len(c['contacts']), qiea=len(q['contacts']), random=len(rd['contacts']),
                          extra=dict(energy_classical=c['energy'], energy_qiea=q['energy'], energy_random=rd['energy'], clashes_random=rd['clashes']),
                          random_note=(f"{rd['clashes']} clash — not a valid fold" if rd['clashes'] == 1 else f"{rd['clashes']} clashes — not a valid fold") if rd['clashes'] else None,
                          time_s=round(q['time_s'], 2), evals=r['evals'], scenario=f"sequence S1-20 ({r['seq']}), 3D cubic lattice")
    r = domains.drug(control=True); c, q, rd, e = r['classical'], r['qiea'], r['random'], r['exhaustive']
    out['drug'] = dict(title='Drug design', items='6 sites', bits=3, qbits=18, space=r['space'], baseline=r['baseline'], metric='design score (lower is better)',
                       classical=c['score'], qiea=q['score'], random=rd['score'],
                       extra=dict(optimum=e['score'], match=e['match'], combinations=e['evals'], tox_classical=c['tox'], tox_qiea=q['tox']),
                       time_s=round(q['time_s'], 2), evals=r['evals'], scenario='benzene core, 8 fragments per site, default weights')
    r = domains.roster(control=True); c, q, rd = r['classical'], r['qiea'], r['random']
    hard = lambda x: x['gaps'] + x['rest'] + x['over'] + x.get('leave', 0)
    out['roster'] = dict(title='Shift rostering', items=f"{len(r['nurses'])} × {len(r['days'])} nurse-days", bits=2, qbits=2 * r['n_items'], space=r['space'],
                         baseline=r['baseline'], metric='hard rule breaks', classical=hard(c), qiea=hard(q), random=hard(rd),
                         extra=dict(pref_classical=c['pref'], pref_qiea=q['pref'], pref_random=rd['pref'], cost_classical=c['cost'], cost_qiea=q['cost'], cost_random=rd['cost'],
                                    fair_classical=c['fairness']['workload'], fair_qiea=q['fairness']['workload']),
                         time_s=round(q['time_s'], 2), evals=r['evals'], scenario='6 nurses, 7 days, 2 morning + 1 evening + 1 night per day')
    out['_meta'] = dict(generated_by='python3 cases_bench.py', seconds=round(time.perf_counter() - t0, 1),
                        note='Default settings, seed 0. Random search = the same Q-bit sampler with the rotation gate switched off, same number of evaluations.')
    f = ROOT / 'app' / 'data' / 'cases_summary.json'
    f.write_text(json.dumps(out, indent=1, ensure_ascii=False))
    for k, v in out.items():
        if k != '_meta': print(f"{v['title']:16s} {v['metric']:32s} classical {v['classical']!s:8s} random {v['random']!s:8s} Q-Route {v['qiea']!s:8s} ({v['time_s']} s)")
    print('wrote', f)


if __name__ == '__main__':
    main()
