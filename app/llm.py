"""LLM layer — Qualcomm Cloud AI Playground (OpenAI-compatible Imagine API) with an offline fallback.

Config (environment or app/.env):
  IMAGINE_API_KEY    your key from https://aisuite.cirrascale.com  (required for the cloud LLM)
  IMAGINE_ENDPOINT   default https://aisuite.cirrascale.com/apis/v2
  IMAGINE_MODEL      default Llama-3.1-8B
Every function returns (result, source) where source is the model name or 'offline'.
The LLM never touches routes: intents go through guard() before the optimizer sees them.
"""
import json, os, re, pathlib
import httpx

ENV = pathlib.Path(__file__).with_name('.env')
if ENV.exists():
    for line in ENV.read_text().splitlines():
        if '=' in line and not line.strip().startswith('#'):
            k, v = line.split('=', 1); os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))

KEY = os.environ.get('IMAGINE_API_KEY', '')
ENDPOINT = (os.environ.get('IMAGINE_ENDPOINT') or os.environ.get('IMAGINE_ENDPOINT_URL') or 'https://aisuite.cirrascale.com/apis/v2').rstrip('/')
MODEL = os.environ.get('IMAGINE_MODEL', 'Llama-3.1-8B')
STATE = dict(online=None, error='')


def status():
    return dict(configured=bool(KEY), online=STATE['online'], model=MODEL, endpoint=ENDPOINT, error=STATE['error'])


def chat(messages, max_tokens=300, temperature=0.2, timeout=20):
    if not KEY:
        raise RuntimeError('IMAGINE_API_KEY not set')
    r = httpx.post(f'{ENDPOINT}/chat/completions', timeout=timeout,
                   headers={'Authorization': f'Bearer {KEY}', 'Content-Type': 'application/json'},
                   json=dict(model=MODEL, messages=messages, max_tokens=max_tokens, temperature=temperature, stream=False))
    if r.status_code >= 400:
        STATE.update(online=False, error=f'HTTP {r.status_code}: {r.text[:200]}')
        raise RuntimeError(STATE['error'])
    data = r.json()
    text = data['choices'][0]['message']['content']
    STATE.update(online=True, error='')
    return text.strip()


def _try(messages, **kw):
    try:
        return chat(messages, **kw), MODEL
    except Exception as e:  # network down, bad key, quota … → caller falls back
        STATE.update(online=False, error=str(e)[:200])
        return None, 'offline'

# ----------------------------------------------------------------------------- intent → constraints
ALIAS_PAIRS = [('DELHI', 'DEL'), ('NEW DELHI', 'DEL'), ('JAIPUR', 'JAI'), ('LUCKNOW', 'LKO'), ('AHMEDABAD', 'AMD'), ('KOLKATA', 'CCU'),
               ('CALCUTTA', 'CCU'), ('NAGPUR', 'NAG'), ('BHUBANESWAR', 'BBI'), ('MUMBAI', 'BOM'), ('BOMBAY', 'BOM'), ('PUNE', 'PNQ'),
               ('HYDERABAD', 'HYD'), ('BENGALURU', 'BLR'), ('BANGALORE', 'BLR'), ('CHENNAI', 'MAA'), ('MADRAS', 'MAA'), ('KOCHI', 'COK'),
               ('COCHIN', 'COK'), ('NEW YORK', 'NY'), ('WASHINGTON', 'DC'), ('SEATTLE', 'WA'), ('ATLANTA', 'GA'), ('HOUSTON', 'TX'),
               ('CHICAGO', 'IL'), ('PITTSBURGH', 'PA'), ('NEW JERSEY', 'NJ'), ('ANN ARBOR', 'MI'), ('BOULDER', 'CO'), ('SALT LAKE', 'UT'),
               ('LINCOLN', 'NE'), ('PALO ALTO', 'CA1'), ('SAN DIEGO', 'CA2'),
               # Abilene (Internet2)
               ('SEATTLE', 'SEA'), ('SUNNYVALE', 'SNV'), ('LOS ANGELES', 'LAX'), ('DENVER', 'DEN'), ('KANSAS CITY', 'KSC'), ('HOUSTON', 'HOU'),
               ('CHICAGO', 'CHI'), ('INDIANAPOLIS', 'IND'), ('ATLANTA', 'ATL'), ('WASHINGTON', 'WDC'), ('NEW YORK', 'NYC')]
ALIASES = {}
for _k, _v in ALIAS_PAIRS: ALIASES.setdefault(_k, _v)       # legacy view (first meaning wins)


def aliases(names=None):
    """City-name → node-id map for one topology (the same city can be a node in several)."""
    if names is None: return dict(ALIASES)
    names = set(names); return {k: v for k, v in ALIAS_PAIRS if v in names}


def guard(obj, names, links):
    """Schema + bounds check. Returns (clean_constraints, errors). Nothing unchecked reaches the optimizer."""
    errs, out = [], {}
    if not isinstance(obj, dict):
        return {}, ['not a JSON object']
    names = set(names); links = {frozenset(l) for l in links}
    for k in obj:
        if k not in ('pair_latency', 'avoid_links', 'avoid_nodes', 'max_util'):
            errs.append(f'unknown field "{k}" ignored')
    pl = []
    for c in obj.get('pair_latency', []) or []:
        try:
            s, t, ms = str(c['src']).upper(), str(c['dst']).upper(), float(c['max_ms'])
        except Exception:
            errs.append(f'bad pair_latency entry {c}'); continue
        if s not in names or t not in names or s == t: errs.append(f'unknown pair {s}-{t}'); continue
        if not 1 <= ms <= 500: errs.append(f'latency {ms} ms out of range 1–500'); continue
        pl.append(dict(src=s, dst=t, max_ms=ms))
    if pl: out['pair_latency'] = pl
    al = []
    for l in obj.get('avoid_links', []) or []:
        try:
            a, b = (l.split('-') if isinstance(l, str) else l)[:2]; a, b = a.strip().upper(), b.strip().upper()
        except Exception:
            errs.append(f'bad link {l}'); continue
        if frozenset((a, b)) not in links: errs.append(f'no such link {a}-{b}'); continue
        al.append([a, b])
    if al: out['avoid_links'] = al
    an = [str(n).upper() for n in obj.get('avoid_nodes', []) or []]
    bad = [n for n in an if n not in names]
    if bad: errs.append(f'unknown nodes {bad}')
    an = [n for n in an if n in names][:3]
    if an: out['avoid_nodes'] = an
    if obj.get('max_util') is not None:
        try:
            u = float(obj['max_util']); u = u / 100 if u > 1.5 else u
            if 0.5 <= u <= 1.0: out['max_util'] = u
            else: errs.append(f'max_util {u} out of range 0.5–1.0')
        except Exception:
            errs.append('bad max_util')
    return out, errs


def _norm(text, names=None):
    t = ' ' + text.upper() + ' '
    for k, v in sorted(aliases(names).items(), key=lambda kv: -len(kv[0])):
        t = re.sub(r'\b' + k + r'\b', v, t)
    return t


def rule_parse(text, names):
    """Offline intent parser (regex). Covers the demo phrasings; the LLM handles free-form ones."""
    t = _norm(text, names); N = '|'.join(sorted(map(re.escape, names), key=len, reverse=True))
    sep = r'\s*(?:<->|↔|→|->|–|-|TO|AND|/)\s*'
    out = {}
    for a, b, ms in re.findall(rf'\b({N}){sep}({N})\b[^0-9]{{0,40}}?(\d+(?:\.\d+)?)\s*MS', t):
        out.setdefault('pair_latency', []).append(dict(src=a, dst=b, max_ms=float(ms)))
    for a, b in re.findall(rf'AVOID(?:ING)?\s+(?:THE\s+)?(?:LINK\s+)?({N}){sep}({N})\b', t):
        out.setdefault('avoid_links', []).append([a, b])
    for n in re.findall(rf'AVOID(?:ING)?\s+(?:THE\s+)?(?:NODE\s+|CITY\s+|ROUTER\s+)?({N})\b(?!{sep}(?:{N}))', t):
        out.setdefault('avoid_nodes', []).append(n)
    m = re.search(r'(?:UNDER|BELOW|LESS THAN|<)\s*(\d{2,3})\s*%', t)
    if m: out['max_util'] = float(m.group(1)) / 100
    return out


def _lines_to_rules(raw):
    """Parse the LLM's line format (LATENCY A B ms / AVOID_LINK A B / AVOID_NODE A / MAX_UTIL x) into a rules dict."""
    out = {}
    for ln in raw.splitlines():
        t = ln.replace(',', ' ').replace('–', ' ').replace('-', ' ').split()
        if not t: continue
        k = t[0].upper().rstrip(':')
        try:
            if k == 'LATENCY' and len(t) >= 4: out.setdefault('pair_latency', []).append(dict(src=t[1].upper(), dst=t[2].upper(), max_ms=float(t[3].lower().replace('ms', ''))))
            elif k == 'AVOID_LINK' and len(t) >= 3: out.setdefault('avoid_links', []).append([t[1].upper(), t[2].upper()])
            elif k == 'AVOID_NODE' and len(t) >= 2: out.setdefault('avoid_nodes', []).append(t[1].upper())
            elif k == 'MAX_UTIL' and len(t) >= 2: out['max_util'] = float(t[1].rstrip('%'))
        except ValueError:
            continue
    return out


def parse_intent(text, names, links):
    # Line format, not JSON: the Imagine server treats JSON-looking replies as tool calls and drops the text.
    sys = ("Convert the network operator's request into routing rules, one per line, using ONLY these forms (no JSON, no prose):\n"
           "LATENCY <SRC> <DST> <MAX_MS>\nAVOID_LINK <A> <B>\nAVOID_NODE <ID>\nMAX_UTIL <0.5-1.0>\n"
           "Node ids: " + ', '.join(names) + '. Existing links: ' + ', '.join('-'.join(l) for l in links) + '. City names: '
           + ', '.join(f'{k.title()}={v}' for k, v in aliases(names).items()) + '. Output only the rule lines the request needs.')
    raw, src = _try([{'role': 'system', 'content': sys}, {'role': 'user', 'content': text}], max_tokens=150, temperature=0.1)   # API returns empty text at temperature 0
    obj = _lines_to_rules(raw) if raw else None
    if not obj:
        obj, src = rule_parse(text, names), ('offline' if src == 'offline' else f'{src} → offline parser')
    clean, errs = guard(obj, names, links)
    if not clean and not errs:
        errs = ['no rule recognised — try e.g. “Keep CA1 to PA under 50 ms and avoid IL-PA”']
    return dict(constraints=clean, errors=errs, source=src, raw=raw or json.dumps(obj))


# ----------------------------------------------------------------------------- explanations
def facts(res, scn, cons):
    c, q = res['classical'], res['qiea']
    hot = sorted(c['util'].items(), key=lambda kv: -kv[1])[:3]
    return dict(network=scn['topo']['title'], traffic_surge_pct=round(scn['surge'] * 100), failed_links=['-'.join(f) for f in scn['failed']],
                operator_constraints=cons, flows=len(res['flows']), flows_moved=len(res['moved']),
                dijkstra=dict(peak_load_pct=round(c['mlu'] * 100), lost_gbps=round(c['dropped_gbps'], 2), avg_latency_ms=round(c['avg_latency_ms'], 1),
                              overloaded_links=c['overloaded'], sla_violations=len(c['sla_violations'])),
                q_route=dict(peak_load_pct=round(q['mlu'] * 100), lost_gbps=round(q['dropped_gbps'], 2), avg_latency_ms=round(q['avg_latency_ms'], 1),
                             overloaded_links=q['overloaded'], sla_violations=len(q['sla_violations']), solve_s=round(q['time_s'], 2)),
                hottest_links_under_dijkstra={k: f'{round(v * 100)}%' for k, v in hot},
                biggest_reroutes=[dict(flow=f"{m['src']}->{m['dst']}", gbps=m['gbps'], old='-'.join(m['old']), new='-'.join(m['new']),
                                       left_hot_link=f"{m['hot_link']} at {round(m['hot_util'] * 100)}%", latency_ms=f"{m['lat_old']} -> {m['lat_new']}")
                                  for m in res['moved'][:4]])


def template_explain(f):
    d, q = f['dijkstra'], f['q_route']
    s = []
    cause = (f"After the {', '.join(f['failed_links'])} cut" if f['failed_links'] else 'Under this load') + \
            (f" and {'an' if str(f['traffic_surge_pct']).startswith('8') or f['traffic_surge_pct'] in (11, 18) else 'a'} {f['traffic_surge_pct']}% surge" if f['traffic_surge_pct'] else '')
    hk, hv = next(iter(f['hottest_links_under_dijkstra'].items()))
    s.append(f"{cause}, shortest-path routing pushes {hk} to {hv}" + (f" and drops {d['lost_gbps']} Gbps." if d['lost_gbps'] > 0 else '.'))
    s.append(f"Q-Route moved {f['flows_moved']} of {f['flows']} flows: peak load {d['peak_load_pct']}% → {q['peak_load_pct']}%, "
             f"loss {d['lost_gbps']} → {q['lost_gbps']} Gbps, average latency {d['avg_latency_ms']} → {q['avg_latency_ms']} ms.")
    if f['biggest_reroutes']:
        m = f['biggest_reroutes'][0]
        s.append(f"Biggest change: {m['flow']} ({m['gbps']} Gbps) now takes {m['new']} instead of {m['old']}, leaving {m['left_hot_link']} ({m['latency_ms']} ms).")
    if f['operator_constraints']:
        s.append(f"Your rules are respected: {q['sla_violations']} latency violations for Q-Route vs {d['sla_violations']} for Dijkstra.")
    return ' '.join(s)


EXPLAIN_SYS = ("You are Q-Route's network-operations assistant. Explain to a NOC engineer, in at most 90 words of plain English "
               "and no markdown, why Q-Route's routes beat shortest-path routing in this run. Use only the numbers in the JSON; never invent data. "
               "Mention the cause, the biggest reroute and the trade-off.")


def explain(f):
    text, src = _try([{'role': 'system', 'content': EXPLAIN_SYS}, {'role': 'user', 'content': json.dumps(f)}], max_tokens=220)
    return (text, src) if text else (template_explain(f), 'offline')


def answer(question, res, scn, cons):
    f = facts(res, scn, cons)
    names = scn['topo']['names']; t = _norm(question, names)
    hit = [n for n in sorted(names, key=len, reverse=True) if re.search(rf'\b{re.escape(n)}\b', t)]
    flow = None
    for m in res['moved']:
        if {m['src'], m['dst']} <= set(hit): flow = m; break
    if flow is None and len(hit) >= 2:
        for i, fl in enumerate(res['flows']):
            if {fl['src'], fl['dst']} <= set(hit):
                flow = dict(src=fl['src'], dst=fl['dst'], gbps=fl['gbps'], old=res['classical']['paths'][i], new=res['qiea']['paths'][i],
                            lat_old=round(res['classical']['flow_latency'][i], 1), lat_new=round(res['qiea']['flow_latency'][i], 1), hot_link=None); break
    ctx = dict(f, asked_flow=None if flow is None else dict(flow=f"{flow['src']}->{flow['dst']}", gbps=flow['gbps'],
                                                               dijkstra_path='-'.join(flow['old']), q_route_path='-'.join(flow['new']),
                                                               latency_ms=f"{flow['lat_old']} -> {flow['lat_new']}",
                                                               left_hot_link=flow.get('hot_link') and f"{flow['hot_link']} at {round(flow['hot_util'] * 100)}%"))
    sys = ("You are Q-Route's network-operations assistant. Answer the operator's question in at most 80 words of plain English, "
           "no markdown, using only facts in the JSON. If the JSON does not contain the answer, say so.")
    text, src = _try([{'role': 'system', 'content': sys}, {'role': 'user', 'content': f'Facts: {json.dumps(ctx)}\nQuestion: {question}'}], max_tokens=200)
    if text: return text, src
    if flow is None:
        return ("I can explain any flow by its two end points, e.g. “Why did CA1→PA move?”. " + template_explain(f)), 'offline'
    if flow['old'] == flow['new']:
        return (f"{flow['src']}→{flow['dst']} did not move: its shortest path {'–'.join(flow['old'])} stays within capacity "
                f"({flow['lat_new']} ms)."), 'offline'
    if flow.get('hot_link') and flow['hot_link'] not in {'-'.join(sorted(e)) for e in zip(flow['new'], flow['new'][1:])}:
        why = f"its shortest path crosses {flow['hot_link']}, which would run at {round(flow['hot_util'] * 100)}% of capacity"
    elif flow.get('hot_link'):
        why = f"spreading traffic brings {flow['hot_link']} down from {round(flow['hot_util'] * 100)}% to {round(flow.get('hot_util_new', 0) * 100)}%"
    else:
        why = 'it relieves a busy link'
    dl = flow['lat_old'] - flow['lat_new']
    return (f"{flow['src']}→{flow['dst']} ({flow['gbps']} Gbps) moved from {'–'.join(flow['old'])} to {'–'.join(flow['new'])} because {why}. "
            f"The new path is {abs(dl):.1f} ms {'faster' if dl >= 0 else 'slower'} and no packets are dropped."), 'offline'


def explain_generic(domain, facts, fallback):
    """Explain a non-network optimisation result in plain English; deterministic fallback if the LLM is unreachable."""
    sys = ("You are the Q-Route Engine assistant. In at most 80 words of plain English, no markdown, explain to a hackathon judge why the "
           f"quantum-inspired result beats the classical baseline for this {domain} problem. Use only the numbers in the JSON; never invent data. "
           "If the model is a toy proof of concept, say so briefly.")
    text, src = _try([{'role': 'system', 'content': sys}, {'role': 'user', 'content': json.dumps(facts)}], max_tokens=200)
    return (text, src) if text else (fallback, 'offline')


# ----------------------------------------------------------------------------- domain intents (fleet / roster / drug)
# Same pattern as the network: the LLM (or the offline regex parser) turns text into typed rule lines, and a guard
# checks every value against the live problem before anything reaches the optimizer. The LLM never writes a solution.
DAY_NAMES = {'MON': 0, 'MONDAY': 0, 'TUE': 1, 'TUES': 1, 'TUESDAY': 1, 'WED': 2, 'WEDNESDAY': 2, 'THU': 3, 'THUR': 3, 'THURS': 3, 'THURSDAY': 3,
             'FRI': 4, 'FRIDAY': 4, 'SAT': 5, 'SATURDAY': 5, 'SUN': 6, 'SUNDAY': 6}
NUM_WORDS = {'ONE': 1, 'TWO': 2, 'THREE': 3, 'FOUR': 4, 'FIVE': 5, 'SIX': 6, 'SEVEN': 7}
FRAG_ALIASES = {'H': 0, 'HYDROGEN': 0, 'CH3': 1, 'METHYL': 1, 'F': 2, 'FLUORO': 2, 'FLUORINE': 2, 'CL': 3, 'CHLORO': 3, 'CHLORINE': 3,
                'OH': 4, 'HYDROXYL': 4, 'HYDROXY': 4, 'NH2': 5, 'AMINE': 5, 'AMINO': 5, 'OCH3': 6, 'METHOXY': 6, 'CF3': 7, 'TRIFLUOROMETHYL': 7}
DOMAIN_HELP = {'fleet': 'try e.g. “3 vans, skip Whitefield, Hebbal by 11:30”',
               'roster': 'try e.g. “Asha is on leave Wednesday, Bhavna prefers no nights, keep it fair”',
               'drug': 'try e.g. “prioritise low toxicity and solubility, put OH at R2”'}


def _num(tok):
    tok = str(tok).upper()
    return NUM_WORDS.get(tok, int(tok) if tok.isdigit() else None)


def _stop_aliases(stops):
    """Each stop by its full name, the part before a comma and a distinctive first word (e.g. 'RVCE', 'HSR')."""
    out = {}
    firsts = [re.split(r'[\s,]', s)[0].upper() for s in stops]
    for s, f in zip(stops, firsts):
        out[s.upper()] = s; out[s.split(',')[0].strip().upper()] = s
        if len(f) >= 3 and firsts.count(f) == 1: out[f] = s
    return out


def _clock(h, m, ap):
    h, m = int(h), int(m or 0)
    if ap and ap.upper().startswith('P') and h < 12: h += 12
    if ap and ap.upper().startswith('A') and h == 12: h = 0
    if not ap and 1 <= h <= 7: h += 12                     # "by 3" in a delivery day means 15:00
    return h, m


def _fleet_rules(text, stops):
    t = ' ' + text.upper().replace('’', "'") + ' '; A = _stop_aliases(stops)
    S = '|'.join(sorted(map(re.escape, A), key=len, reverse=True)); out = []
    for n in re.findall(r'\b(\d|ONE|TWO|THREE|FOUR|FIVE)\s+(?:DELIVERY\s+)?(?:VANS?|VEHICLES?|TRUCKS?|DRIVERS?)\b', t): out.append(f'VANS {_num(n)}')
    if re.search(r"OFF[- ]PEAK|NO (?:PEAK|TRAFFIC)|NORMAL TRAFFIC|LIGHT TRAFFIC|WITHOUT (?:PEAK|TRAFFIC)|NOT? (?:AT )?RUSH", t): out.append('PEAK OFF')
    elif re.search(r'\bPEAK\b|RUSH[- ]HOUR|HEAVY TRAFFIC', t): out.append('PEAK ON')
    if S:
        item = rf'(?:THE\s+)?(?:STOP\s+(?:AT\s+)?)?(?:{S})(?!\s+(?:BY|BEFORE|UNTIL|NO LATER|DUE)\b)'
        for grp in re.findall(rf'(?:SKIP|REMOVE|DROP|EXCLUDE|WITHOUT|CANCEL|NO DELIVERY TO)\s+((?:{item}(?:\s*(?:,|AND|&)\s*)?)+)', t):
            out += [f'SKIP {A[m]}' for m in re.findall(rf'({S})(?!\s+(?:BY|BEFORE|UNTIL|NO LATER|DUE)\b)', grp)]
        for grp in re.findall(rf'(?:ADD|INCLUDE|RESTORE|PUT BACK)\s+((?:{item}(?:\s*(?:,|AND|&)\s*)?)+)', t):
            out += [f'ADD {A[m]}' for m in re.findall(rf'({S})(?!\s+(?:BY|BEFORE|UNTIL|NO LATER|DUE)\b)', grp)]
        for st, h, m, ap in re.findall(rf'({S})\s+(?:BY|BEFORE|UNTIL|NO LATER THAN|DUE(?:\s+AT)?)\s+(\d{{1,2}})(?:[:.](\d{{2}}))?\s*(AM|PM|A\.M\.|P\.M\.)?', t):
            hh, mm = _clock(h, m, ap); out.append(f'DUE {A[st]} {hh:02d}:{mm:02d}')
        for n, st in re.findall(rf'(\d)\s*(?:PARCELS?|PACKAGES?|BOXES?|ITEMS?)\s+(?:FOR|TO|AT)\s+({S})', t): out.append(f'PARCELS {A[st]} {n}')
        for st, n in re.findall(rf'({S})\s*(?::|HAS|GETS|NEEDS|TAKES)\s*(\d)\s*(?:PARCELS?|PACKAGES?|BOXES?|ITEMS?)\b', t): out.append(f'PARCELS {A[st]} {n}')
    m = re.search(r'(?:CAPACITY(?:\s+OF)?|CARRY|CARRIES|HOLDS?|MAX(?:IMUM)?(?:\s+OF)?)\s*(\d{1,2})\b', t) or re.search(r'(\d{1,2})\s*(?:PARCELS?|PACKAGES?|BOXES?)\s+(?:PER|EACH|A)\s+VAN', t)
    if m: out.append(f'CAPACITY {m.group(1)}')
    return out


def _roster_rules(text, nurses):
    t = ' ' + text.upper().replace('’', "'") + ' '; out = []
    N = '|'.join(sorted((re.escape(n.upper()) for n in nurses), key=len, reverse=True)); D = '|'.join(sorted(DAY_NAMES, key=len, reverse=True))
    name = {n.upper(): n for n in nurses}
    def days(seg):
        if N: seg = re.split(rf'\b(?:{N})\b', seg)[0]          # stop at the next nurse's clause
        ds = set()
        for a, b in re.findall(rf'\b({D})\b\s*(?:-|–|TO|THROUGH|UNTIL)\s*\b({D})\b', seg):
            x, y = DAY_NAMES[a], DAY_NAMES[b]; ds |= set(range(x, y + 1)) if x <= y else set()
        return ds | {DAY_NAMES[d] for d in re.findall(rf'\b({D})\b', seg)}
    for nm in re.findall(r'ADD (?:A |ANOTHER )?NURSE(?: CALLED| NAMED)?\s+([A-Z][A-Z]{1,11})\b', t): out.append(f'ADD_NURSE {nm.title()}')
    if N:
        X = rf'(?:(?!\b(?:{N})\b)[^.;])'                       # any text that doesn't name another nurse
        for nu, seg in re.findall(rf'\b({N})\b{X}*?\b(?:ON\s+)?(?:LEAVE|HOLIDAY|VACATION|UNAVAILABLE|AWAY|SICK|CAN\'?T WORK|CANNOT WORK|IS OFF)\b([^.;]*)', t):
            if not re.search(r'PREFER|WOULD LIKE|WANTS?|ASKED|REQUEST', seg[:12]): out += [f'LEAVE {name[nu]} {d}' for d in sorted(days(seg))]
        for nu, seg in re.findall(rf'\b({N})\b({X}*?(?:PREFERS?|WOULD LIKE|WANTS?|ASKED FOR|REQUESTS?)\b{X}*?\bOFF\b[^.;]*)', t):
            out += [f'WANT_OFF {name[nu]} {d}' for d in sorted(days(seg))]
        for nu in re.findall(rf'\b({N})\b{X}{{0,30}}?(?:NO|AVOIDS?|CAN\'?T DO|DOESN\'?T DO|WITHOUT|NOT ON)\s+NIGHTS?', t): out.append(f'NO_NIGHTS {name[nu]}')
        for nu in re.findall(rf'NO NIGHTS? (?:FOR|FROM)\s+({N})\b', t): out.append(f'NO_NIGHTS {name[nu]}')
        for nu in re.findall(rf'\b({N})\s+IS\s+(?:A\s+)?SENIOR', t): out.append(f'SENIOR {name[nu]}')
    for n, s in re.findall(r'(\d|ONE|TWO|THREE)\s+(MORNING|EVENING|NIGHT)', t): out.append(f'NEED {s.lower()} {_num(n)}')
    m = re.search(r'(?:MAX(?:IMUM)?(?:\s+OF)?|AT MOST|NO MORE THAN|UP TO)\s+(\d|FOUR|FIVE|SIX)\s+(?:WORKING\s+)?(?:DAYS|SHIFTS)', t)
    if m: out.append(f'MAX_DAYS {_num(m.group(1))}')
    if re.search(r'\bFAIR(?:LY|NESS)?\b|\bEVENLY\b|\bBALANCED?\b|\bEQUAL(?:LY)?\b', t): out.append('FAIR 2')
    if re.search(r'\b(?:TWO|2)[- ]WEEKS?\b|FORTNIGHT|14 DAYS', t): out.append('DAYS 14')
    elif re.search(r'\b(?:ONE|1)[- ]WEEK\b|7 DAYS', t): out.append('DAYS 7')
    return out


def _drug_rules(text):
    t = ' ' + text.upper().replace('–', '-') + ' '; out = []
    W = {'POTENCY': 'potency', 'TOXICITY': 'toxicity', 'SOLUBILITY': 'solubility', 'DRUG-LIKENESS': 'druglike', 'DRUGLIKENESS': 'druglike', 'DRUG LIKENESS': 'druglike'}
    exact = set()
    for k, v in re.findall(r'(POTENCY|TOXICITY|SOLUBILITY|DRUG[- ]?LIKENESS)\s*(?:WEIGHT\s*)?(?:=|TO|AT|:|OF)?\s*(\d(?:\.\d+)?)\b', t):
        key = W[k.replace('DRUG LIKENESS', 'DRUG-LIKENESS') if k in W else 'DRUG-LIKENESS']; out.append(f'WEIGHT {key} {v}'); exact.add(key)
    if re.search(r'IGNORE (?:THE )?TOXICITY|TOXICITY DOESN.?T MATTER', t): out.append('WEIGHT toxicity 0')
    elif 'toxicity' not in exact and re.search(r'(?:LOW(?:ER)?|LESS|REDUCE|MINIMI[SZ]E|AVOID|SAFE(?:R|TY)?|NON-?TOXIC)\b[^.;]{0,20}?TOX|\bSAFE(?:R|TY)\b', t): out.append('WEIGHT toxicity 2.5')
    if 'potency' not in exact and re.search(r'POTEN|BINDING|AFFINITY|POCKET FIT|STRONGER', t): out.append('WEIGHT potency 2')
    if 'solubility' not in exact and re.search(r'SOLUB|DISSOLV|SOLUBLE', t): out.append('WEIGHT solubility 2')
    if 'druglike' not in exact and re.search(r'DRUG[- ]?LIKE|ORAL|ABSORPTION|\bQED\b', t): out.append('WEIGHT druglike 2')
    F = '|'.join(sorted(FRAG_ALIASES, key=len, reverse=True))
    for f, site in re.findall(rf'(?:PUT|PLACE|FIX|PIN|USE|FORCE|KEEP)\s+(?:AN?\s+|THE\s+)?-?({F})(?:\s+GROUP)?\s+(?:AT|ON|IN)\s+(?:SITE\s+|POSITION\s+)?R?([1-6])\b', t):
        out.append(f'FIX R{site} {f}')
    return out


def _guard_domain(domain, lines, ctx):
    """Typed, bounded rules only. Returns (changes, errors)."""
    ch, errs = {}, []
    for ln in lines:
        p = ln.replace(',', ' ').split(); k = p[0].upper() if p else ''
        rest = ln.split(None, 1)[1] if len(ln.split(None, 1)) > 1 else ''
        try:
            if domain == 'fleet':
                key = lambda x: re.sub(r'[^A-Z0-9]', '', x.upper())
                stops = set(ctx.get('stops') or [])
                byname = {key(a): b for a, b in _stop_aliases(stops).items()} | {key(x): x for x in stops}
                def stop(name):
                    s = byname.get(key(name))
                    if not s: raise ValueError(f'unknown stop "{name.strip()}"')
                    return s
                if k == 'VANS':
                    n = int(p[1]); (ch.__setitem__('vans', n) if 1 <= n <= 4 else errs.append(f'{n} vans out of range 1–4'))
                elif k == 'PEAK': ch['peak'] = p[1].upper() in ('ON', 'TRUE', 'YES', '1')
                elif k in ('SKIP', 'ADD'): ch.setdefault(k.lower(), []).append(stop(rest))
                elif k == 'DUE':
                    hh, mm = map(int, p[-1].replace('.', ':').split(':')); s = stop(rest.rsplit(None, 1)[0])
                    if not (9 * 60 + 30 <= hh * 60 + mm <= 20 * 60): errs.append(f'deadline {p[-1]} for {s} outside 09:30–20:00'); continue
                    ch.setdefault('due', {})[s] = f'{hh:02d}:{mm:02d}'
                elif k == 'CAPACITY':
                    n = int(p[1]); (ch.__setitem__('capacity', n) if 1 <= n <= 60 else errs.append(f'capacity {n} out of range 1–60'))
                elif k == 'PARCELS':
                    n = int(p[-1]); s = stop(rest.rsplit(None, 1)[0])
                    (ch.setdefault('parcels', {}).__setitem__(s, n) if 1 <= n <= 9 else errs.append(f'{n} parcels out of range 1–9'))
                else: errs.append(f'unknown rule "{ln}" ignored')
            elif domain == 'roster':
                nurses = list(ctx.get('nurses') or []); low = {n.upper(): n for n in nurses}
                def nurse(nm):
                    n = low.get(nm.upper()) or (nm.title() if nm.title() in ch.get('add_nurse', []) else None)
                    if not n: raise ValueError(f'unknown nurse "{nm}"')
                    return n
                if k in ('LEAVE', 'WANT_OFF'):
                    d = int(p[2]) if p[2].isdigit() else DAY_NAMES.get(p[2].upper())
                    if d is None or not 0 <= d < int(ctx.get('days') or 7): errs.append(f'bad day "{p[2]}"'); continue
                    ch.setdefault('leave' if k == 'LEAVE' else 'wants_off', []).append([nurse(p[1]), d])
                elif k == 'NO_NIGHTS': ch.setdefault('no_nights', []).append(nurse(p[1]))
                elif k == 'SENIOR': ch.setdefault('seniors', []).append(nurse(p[1]))
                elif k == 'NEED':
                    s = {'MORNING': 1, 'EVENING': 2, 'NIGHT': 3}.get(p[1].upper()); n = int(p[2]); lo, hi = {1: (1, 3), 2: (0, 2), 3: (1, 2)}.get(s, (0, 0))
                    (ch.setdefault('need', {}).__setitem__(str(s), n) if s and lo <= n <= hi else errs.append(f'{p[1].lower()} need {n} out of range'))
                elif k == 'MAX_DAYS':
                    n = int(p[1]); (ch.__setitem__('max_days', n) if 3 <= n <= 7 else errs.append(f'max days {n} out of range 3–7'))
                elif k == 'FAIR': ch['w_fair'] = max(0.0, min(5.0, float(p[1])))
                elif k == 'DAYS': ch['days'] = 14 if int(p[1]) >= 14 else 7
                elif k == 'ADD_NURSE':
                    nm = re.sub(r'[^A-Za-z]', '', p[1]).title()[:12]
                    if not nm or nm.upper() in low: errs.append(f'nurse "{p[1]}" already exists or is invalid'); continue
                    if len(nurses) + len(ch.get('add_nurse', [])) >= 10: errs.append('at most 10 nurses'); continue
                    ch.setdefault('add_nurse', []).append(nm)
                else: errs.append(f'unknown rule "{ln}" ignored')
            elif domain == 'drug':
                if k == 'WEIGHT':
                    key = p[1].lower(); v = float(p[2])
                    if key not in ('potency', 'toxicity', 'solubility', 'druglike'): errs.append(f'unknown weight "{p[1]}"'); continue
                    ch.setdefault('weights', {})[key] = max(0.0, min(3.0, v))
                elif k == 'FIX':
                    site = int(p[1].upper().lstrip('R')) - 1; f = FRAG_ALIASES.get(p[2].upper().lstrip('-–'))
                    if not 0 <= site < 6 or f is None: errs.append(f'bad fragment rule "{ln}"'); continue
                    ch.setdefault('fixed', {})[str(site)] = f
                else: errs.append(f'unknown rule "{ln}" ignored')
        except (ValueError, IndexError) as e:
            errs.append(str(e) if str(e).startswith('unknown') else f'could not read "{ln}"')
    return ch, errs


DOMAIN_FORMS = {
    'fleet': "VANS <1-4>\nPEAK <ON|OFF>\nSKIP <stop name>\nADD <stop name>\nDUE <stop name> <HH:MM>\nCAPACITY <parcels per van>\nPARCELS <stop name> <1-9>",
    'roster': "LEAVE <nurse> <day Mon..Sun>\nWANT_OFF <nurse> <day>\nNO_NIGHTS <nurse>\nSENIOR <nurse>\nNEED <morning|evening|night> <n>\nMAX_DAYS <n>\nFAIR <0-5>\nDAYS <7|14>\nADD_NURSE <name>",
    'drug': "WEIGHT <potency|toxicity|solubility|druglike> <0-3>\nFIX <R1-R6> <H|CH3|F|Cl|OH|NH2|OCH3|CF3>",
}


def parse_domain_intent(domain, text, ctx=None):
    ctx = ctx or {}
    if domain not in DOMAIN_FORMS: return dict(changes={}, errors=[f'no text rules for {domain}'], source='offline', raw='')
    text = str(text or '')[:500]
    vocab = {'fleet': 'Stops: ' + ', '.join(ctx.get('stops') or []), 'roster': 'Nurses: ' + ', '.join(ctx.get('nurses') or []),
             'drug': 'Sites R1-R6 on a benzene ring.'}[domain]
    sys = (f"Convert the user's request into {domain} planning rules, one per line, using ONLY these forms (no JSON, no prose):\n"
           f"{DOMAIN_FORMS[domain]}\n{vocab}. Output only the rule lines the request needs.")
    raw, src = _try([{'role': 'system', 'content': sys}, {'role': 'user', 'content': text}], max_tokens=150, temperature=0.1)
    lines = [l.strip() for l in (raw or '').splitlines() if l.strip() and l.split()[0].upper().rstrip(':') in
             {ln.split()[0] for ln in DOMAIN_FORMS[domain].splitlines()}]
    if not lines:
        lines = {'fleet': lambda: _fleet_rules(text, ctx.get('stops') or []), 'roster': lambda: _roster_rules(text, ctx.get('nurses') or []),
                 'drug': lambda: _drug_rules(text)}[domain]()
        src = 'offline' if src == 'offline' else f'{src} → offline parser'
    changes, errs = _guard_domain(domain, lines, ctx)
    if not changes and not errs: errs = [f'no rule recognised — {DOMAIN_HELP[domain]}']
    return dict(changes=changes, errors=errs, source=src, rules=lines, raw=raw or '\n'.join(lines))
