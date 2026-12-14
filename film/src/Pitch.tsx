import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import './fonts';
import data from './data.json';
import {
  Backdrop, C, clamp01, EIN, EIO, EOUT, Eyebrow, Film, hash, Headline, INTER, lerp, Logo, mixHex, MONO, ramp, rgba, T, toks, useSp,
} from './Film';

/* 3-minute dark pitch film: the 20 s cold open (Film) + algorithm, results, LLM, four use cases, close.
   All numbers and shapes come from data.json, exported from app/engine.py + app/domains.py. */

const D: any = data;

const fu = (p: number, q = 0, dy = 30) => ({
  opacity: clamp01(p) * (1 - q),
  transform: `translateY(${(1 - p) * dy - q * dy * 0.6}px)`,
  filter: `blur(${Math.max(0, (1 - p) * 10 + q * 8)}px)`,
});

const Sup: React.FC<{n: string}> = ({n}) => (
  <span style={{fontSize: '0.6em', position: 'relative', top: '-0.62em', marginLeft: 2}}>{n}</span>
);

const SceneOut: React.FC<{dur: number; children: React.ReactNode}> = ({dur, children}) => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{opacity: 1 - ramp(f, dur - 14, dur, EIN)}}>{children}</AbsoluteFill>;
};

const Caption: React.FC<{text: React.ReactNode; start: number; end: number; top?: number; left?: number; size?: number; color?: string}> = ({
  text, start, end, top = 962, left = 130, size = 20, color = C.sec,
}) => {
  const f = useCurrentFrame();
  const sp = useSp();
  if (f < start - 1 || f > end + 16) return null;
  const p = sp(start, {damping: 200});
  const q = ramp(f, end - 8, end + 6, EIN);
  return (
    <div style={{position: 'absolute', left, top, fontFamily: MONO, fontSize: size, color, letterSpacing: '0.01em', whiteSpace: 'nowrap', ...fu(p, q, 14)}}>
      {text}
    </div>
  );
};

const polyLen = (pts: number[][]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
const pathD = (pts: number[][]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

/* ───────────────────────── 06 · Why it's hard (360) ───────────────────────── */

const DIG = '1,237,940,039,285,380,274,899,124,224';

const SceneScale: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const n = Math.floor(clamp01((f - 40) / 70) * DIG.length);
  const pl = sp(118, {damping: 200});
  const pb = sp(176, {damping: 200});
  const pq = sp(240, {damping: 18, stiffness: 120});
  const q = ramp(f, 330, 346, EIN);
  return (
    <SceneOut dur={360}>
      <Eyebrow num="06" text="WHY IT'S HARD" start={4} end={340} />
      <Headline lines={[toks('30 flows. 8 possible paths each.')]} start={8} end={340} size={72} />
      <div style={{position: 'absolute', left: 128, top: 340, fontFamily: MONO, fontWeight: 600, fontSize: 72, letterSpacing: '-0.04em', color: C.text, opacity: 1 - q}}>
        {DIG.slice(0, n)}
        <span style={{opacity: f % 20 < 10 && n < DIG.length ? 1 : 0, color: C.cyan}}>▍</span>
      </div>
      <div style={{position: 'absolute', left: 130, top: 448, fontFamily: INTER, fontSize: 34, color: C.sec, ...fu(pl, q)}}>
        possible route plans <span style={{color: C.faint, margin: '0 12px'}}>·</span> 8<Sup n="30" /> ≈ 1.2 × 10<Sup n="27" />
      </div>
      <div style={{position: 'absolute', left: 130, top: 600, fontFamily: INTER, fontSize: 48, fontWeight: 560, letterSpacing: '-0.02em', color: C.text, ...fu(pb, q)}}>
        Check a billion plans a second: <span style={{color: C.red}}>40 billion years.</span>
      </div>
      <div style={{position: 'absolute', left: 130, top: 690, fontFamily: INTER, fontSize: 48, fontWeight: 560, letterSpacing: '-0.02em', color: C.text, ...fu(pq, q)}}>
        Q-Route needs <span style={{color: C.cyan}}>0.4 seconds.</span>
      </div>
      <Caption text="Unsplittable multi-commodity flow · NP-hard · exact solvers can't re-plan in under a second" start={250} end={340} />
    </SceneOut>
  );
};

/* ───────────────────────── 07 · How Q-Route thinks (1530) ───────────────────────── */

const W = {intro: [0, 110], s1: [110, 370], s2: [370, 640], s3: [640, 880], s4: [880, 1150], s5: [1150, 1290], s6: [1290, 1530]} as const;
const P1: number[][] = D.p1;
const X0 = 300, COLW = 46, BARW = 30, ROWH = 104, ROWG = 26, TOP0 = 400;

const QReg: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const a = W.s1[0], b = W.s5[1];
  if (f < a - 2 || f > b + 16) return null;
  const vis = 1 - ramp(f, b - 10, b + 6, EIN);
  const dim = 1 - (ramp(f, W.s3[0], W.s3[0] + 16) - ramp(f, W.s3[1] - 16, W.s3[1]));
  const rot = ramp(f, W.s4[0] + 20, W.s4[1] - 30, EIO);
  const gen = Math.max(0, Math.floor((f - W.s2[0] - 30) / 9));
  const measuring = f >= W.s2[0] + 30 && f < W.s2[1] - 10;
  const tunT = W.s5[0] + 34;
  const tun = f >= tunT;
  const flash = ramp(f, tunT, tunT + 6) * (1 - ramp(f, tunT + 12, tunT + 50));
  const showGen = (f >= W.s2[0] + 30 && f < W.s2[1] - 10) || (f >= W.s4[0] + 20 && f < W.s4[1] - 10);
  const g4 = Math.round(rot * 300);
  return (
    <AbsoluteFill style={{opacity: vis * dim}}>
      <svg width={1920} height={1080} style={{position: 'absolute'}}>
        {[0, 1, 2].map((k) => (
          <text key={k} x={X0 - 24} y={TOP0 + k * (ROWH + ROWG) + ROWH / 2 + 6} textAnchor="end" fontFamily={MONO} fontSize={16} fill={C.dim}>
            Q-bit {k + 1}
          </text>
        ))}
        {Array.from({length: 30}).map((_, i) => {
          const pin = sp(a + 10 + i * 1.2, {damping: 20, stiffness: 140});
          const bits = [0, 1, 2].map((k) => (hash(i * 13 + k * 7 + gen * 101) < 0.5 ? 1 : 0));
          return (
            <g key={i} opacity={clamp01(pin)} transform={`translate(${X0 + i * COLW},0)`}>
              {[0, 1, 2].map((k) => {
                const reset = tun && hash(i * 31 + k * 17 + 5) < 0.15;
                const p = reset ? 0.5 : lerp(0.5, P1[i][k], rot);
                const y = TOP0 + k * (ROWH + ROWG);
                const h = ROWH * p * clamp01(pin);
                const col = reset ? mixHex(mixHex(C.blue, C.cyan, p), '#FFFFFF', flash * 0.7) : mixHex(C.blue, C.cyan, p);
                return (
                  <g key={k}>
                    <rect x={0} y={y} width={BARW} height={ROWH} rx={4} fill="#10141B" />
                    {measuring ? (
                      <>
                        <rect x={0} y={y + ROWH * (bits[k] ? 0 : 0.88)} width={BARW} height={ROWH * (bits[k] ? 1 : 0.12)} rx={4} fill={bits[k] ? C.cyan : '#2B3440'} />
                        <text x={BARW / 2} y={y + ROWH / 2 + 7} textAnchor="middle" fontFamily={MONO} fontSize={20} fontWeight={600} fill={bits[k] ? '#07080B' : C.sec}>
                          {bits[k]}
                        </text>
                      </>
                    ) : (
                      <rect x={0} y={y + ROWH - h} width={BARW} height={h} rx={4} fill={col} opacity={0.94} />
                    )}
                    {reset && flash > 0.02 && <rect x={-4} y={y - 4} width={BARW + 8} height={ROWH + 8} rx={7} fill="none" stroke={C.cyan} strokeWidth={2} opacity={flash} />}
                  </g>
                );
              })}
              <text x={BARW / 2} y={TOP0 + 3 * (ROWH + ROWG) + 6} textAnchor="middle" fontFamily={MONO} fontSize={14} fill={measuring ? C.text : C.dim}>
                {measuring ? `p${bits[0] * 4 + bits[1] * 2 + bits[2] + 1}` : i % 5 === 0 ? `f${i + 1}` : ''}
              </text>
            </g>
          );
        })}
      </svg>
      {showGen && (
        <div style={{position: 'absolute', right: 130, top: 330, fontFamily: MONO, fontSize: 18, color: C.sec}}>
          {measuring ? `generation ${gen + 1} · 16 plans` : `generation ${g4} / 300`}
        </div>
      )}
    </AbsoluteFill>
  );
};

const Dial: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const a = W.s1[0] + 30, b = W.s5[1];
  if (f < a - 2 || f > b + 16) return null;
  const p = sp(a, {damping: 20, stiffness: 120});
  const q = ramp(f, b - 10, b + 6, EIN);
  const dim = 1 - (ramp(f, W.s3[0], W.s3[0] + 16) - ramp(f, W.s3[1] - 16, W.s3[1]));
  const steps = Math.floor(ramp(f, W.s4[0] + 20, W.s4[1] - 30, EIO) * 8);
  let th = 45 + 4.5 * steps;
  if (f >= W.s5[0] + 34) th = 45;
  const cx = 1600, cy = 300, r = 92;
  const rad = (th * Math.PI) / 180;
  const p1 = Math.sin(rad) ** 2;
  return (
    <div style={{position: 'absolute', left: 0, top: 0, opacity: clamp01(p) * (1 - q) * dim}}>
      <svg width={1920} height={1080} style={{position: 'absolute'}}>
        <path d={`M${cx + r},${cy} A${r},${r} 0 0 0 ${cx},${cy - r}`} fill="none" stroke="#2A303A" strokeWidth={2} />
        <line x1={cx} y1={cy} x2={cx + r} y2={cy} stroke="#2A303A" strokeWidth={2} />
        <line x1={cx} y1={cy} x2={cx} y2={cy - r} stroke="#2A303A" strokeWidth={2} />
        <line x1={cx} y1={cy} x2={cx + r * Math.cos(rad)} y2={cy - r * Math.sin(rad)} stroke={C.cyan} strokeWidth={4} strokeLinecap="round" />
        <circle cx={cx + r * Math.cos(rad)} cy={cy - r * Math.sin(rad)} r={7} fill={C.cyan} />
        <text x={cx + r + 12} y={cy + 6} fontFamily={MONO} fontSize={18} fill={C.sec}>|0⟩</text>
        <text x={cx - 12} y={cy - r - 12} fontFamily={MONO} fontSize={18} fill={C.sec}>|1⟩</text>
      </svg>
      <div style={{position: 'absolute', left: cx - 10, top: cy + 22, fontFamily: MONO, fontSize: 18, color: C.text, whiteSpace: 'nowrap'}}>
        θ = {th.toFixed(1)}° <span style={{color: C.dim}}>·</span> P(1) = sin²θ = <span style={{color: C.cyan}}>{p1.toFixed(2)}</span>
      </div>
    </div>
  );
};

const TERMS: [string, string][] = [
  ['latency', 'traffic-weighted ms'],
  ['100 × overload', 'busiest link above 80%'],
  ['50 × dropped', 'Gbps lost'],
  ['20 × SLA miss', 'ms over a promise'],
];

const Score: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const [a, b] = W.s3;
  if (f < a || f > b + 16) return null;
  const q = ramp(f, b - 12, b + 4, EIN);
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 130, top: 470, display: 'flex', alignItems: 'flex-start', gap: 22, fontFamily: MONO}}>
        <div style={{fontSize: 42, fontWeight: 600, color: C.cyan, whiteSpace: 'nowrap', ...fu(sp(a + 14), q)}}>J =</div>
        {TERMS.map(([t, l], i) => {
          const p = sp(a + 24 + i * 14, {damping: 20, stiffness: 130});
          return (
            <React.Fragment key={i}>
              {i > 0 && <div style={{fontSize: 42, color: C.dim, ...fu(p, q)}}>+</div>}
              <div style={{...fu(p, q)}}>
                <div style={{fontSize: 42, fontWeight: 600, color: i === 2 ? '#FF8A84' : C.text, whiteSpace: 'nowrap'}}>{t}</div>
                <div style={{marginTop: 14, fontSize: 19, color: C.sec}}>{l}</div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
      <div style={{position: 'absolute', left: 130, top: 680, fontFamily: INTER, fontSize: 36, fontWeight: 520, color: C.text, ...fu(sp(a + 96), q)}}>
        Lower is better. <span style={{color: '#FF8A84'}}>Dropping traffic</span> costs the most, then running hot, then milliseconds.
      </div>
    </AbsoluteFill>
  );
};

const Converge: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const [a, b] = W.s6;
  if (f < a || f > b + 16) return null;
  const q = ramp(f, b - 14, b, EIN);
  const e = ramp(f, a + 16, a + 150, EIO);
  const x0 = 200, x1 = 1560, y0 = 340, y1 = 880;
  const lo = Math.log10(20), hi = Math.log10(2000);
  const X = (g: number) => x0 + (g / 299) * (x1 - x0);
  const Y = (v: number) => y1 - ((Math.log10(Math.max(v, 20)) - lo) / (hi - lo)) * (y1 - y0);
  const n = Math.max(1, Math.floor(e * 299));
  const pts = (h: number[]) => h.slice(0, n + 1).map((v, g) => [X(g), Y(v)]);
  const qh: number[] = D.conv.q, rh: number[] = D.conv.rnd, dij: number = D.conv.dij;
  const end = sp(a + 150, {damping: 200});
  const lab = (y: number, color: string, name: string, v: string) => (
    <div style={{position: 'absolute', left: x1 + 22, top: y - 16, fontFamily: MONO, fontSize: 20, color, whiteSpace: 'nowrap', ...fu(end, 0, 10)}}>
      <span style={{fontSize: 30, fontWeight: 600}}>{v}</span> <span style={{color: C.sec}}>{name}</span>
    </div>
  );
  return (
    <AbsoluteFill style={{opacity: (1 - q) * clamp01(sp(a + 4, {damping: 200}))}}>
      <svg width={1920} height={1080} style={{position: 'absolute'}}>
        {[30, 100, 300, 1000].map((v) => (
          <g key={v}>
            <line x1={x0} x2={x1} y1={Y(v)} y2={Y(v)} stroke="#151A21" strokeWidth={1} />
            <text x={x0 - 14} y={Y(v) + 6} textAnchor="end" fontFamily={MONO} fontSize={15} fill={C.dim}>{v}</text>
          </g>
        ))}
        {[0, 100, 200, 300].map((g) => (
          <text key={g} x={X(Math.min(g, 299))} y={y1 + 32} textAnchor="middle" fontFamily={MONO} fontSize={15} fill={C.dim}>{g}</text>
        ))}
        <text x={(x0 + x1) / 2} y={y1 + 64} textAnchor="middle" fontFamily={MONO} fontSize={15} fill={C.sec}>generation (16 plans each)</text>
        <text x={x0 - 14} y={y0 - 20} textAnchor="end" fontFamily={MONO} fontSize={15} fill={C.sec}>cost J (log)</text>
        <line x1={x0} x2={x0 + (x1 - x0) * e} y1={Y(dij)} y2={Y(dij)} stroke={C.red} strokeWidth={2} strokeDasharray="8 8" />
        <path d={pathD(pts(rh))} fill="none" stroke={C.amber} strokeWidth={3} />
        <path d={pathD(pts(qh))} fill="none" stroke={C.cyan} strokeWidth={4} />
      </svg>
      {lab(Y(rh[299]), C.amber, 'random search', String(Math.round(rh[299])))}
      {lab(Y(dij), C.red, 'Dijkstra / OSPF', String(Math.round(dij)))}
      {lab(Y(qh[299]), C.cyan, 'Q-Route', String(Math.round(qh[299])))}
    </AbsoluteFill>
  );
};

const STEP_H: [string, string, string][] = [
  ['Superposition:', 'every plan starts 50/50.', 'Each flow owns 3 Q-bits → 8 candidate paths · P(1) = sin²θ, every θ starts at 45°'],
  ['Measurement:', 'collapse into real route plans.', 'Sample every Q-bit · 3 bits pick a path (101 → p6) · 16 registers = 16 plans per generation'],
  ['Scoring:', 'one number per plan.', 'Latency = 1 ms per 200 km of fibre + queueing delay that climbs as a link fills'],
  ['Rotation gate:', 'lean toward the best plan.', 'Every Q-bit that disagrees with the best plan turns 4.5° toward it · θ stays within 5°–85°'],
  ['Tunnelling:', 'stuck? Shake it loose.', 'No improvement for 25 generations → 15% of Q-bits reset to 50/50'],
];

const SceneAlgo: React.FC = () => {
  const wins = [W.s1, W.s2, W.s3, W.s4, W.s5];
  return (
    <SceneOut dur={1530}>
      <Eyebrow num="07" text="HOW Q-ROUTE THINKS" start={4} end={W.intro[1] - 10} top={330} />
      <Headline
        lines={[toks('Three ideas from quantum physics.'), toks('Running on an ordinary laptop.', C.sec)]}
        start={W.intro[0] + 8}
        end={W.intro[1] - 12}
        size={80}
        top={380}
      />
      {wins.map(([a, b], i) => (
        <React.Fragment key={i}>
          <Eyebrow num="07" text={`HOW Q-ROUTE THINKS · STEP ${i + 1} OF 5`} start={a + 2} end={b - 12} />
          <Headline lines={[toks(STEP_H[i][0], C.cyan), toks(STEP_H[i][1])]} start={a + 6} end={b - 12} size={72} />
          <Caption text={STEP_H[i][2]} start={a + 30} end={b - 12} />
        </React.Fragment>
      ))}
      <QReg />
      <Dial />
      <Score />
      <Eyebrow num="07" text="CONVERGENCE · NSFNET-14 · SURGE + NY–PA CUT" start={W.s6[0] + 2} end={W.s6[1] - 12} />
      <Headline lines={[toks('Same 4,800 tries.'), toks('Q-Route learns. Random search doesn’t.', C.sec)]} start={W.s6[0] + 6} end={W.s6[1] - 12} size={64} />
      <Converge />
      <Caption text="300 generations × 16 plans = 4,800 evaluations out of 10²⁷ · about 0.4 s on a laptop" start={W.s6[0] + 40} end={W.s6[1] - 12} />
    </SceneOut>
  );
};

/* ───────────────────────── 08 · Results (480) ───────────────────────── */

const SCN = ['Quiet', 'Surge +50%', 'Surge + cut'];
const LOST = {d: [0, 1.5, 2.18], q: [0, 0, 0]};
const MLU = {d: [77, 115, 115], q: [65, 79, 82]};
const SCALE = [[15, 0.24], [30, 0.44], [60, 0.78], [120, 1.55]];

const Bars: React.FC<{x: number; title: string; vals: {d: number[]; q: number[]}; max: number; unit: string; cap?: number; delay: number}> = ({x, title, vals, max, unit, cap, delay}) => {
  const f = useCurrentFrame();
  const sp = useSp();
  const H = 360, top = 420, base = top + H, gw = 150;
  const pt = sp(delay, {damping: 200});
  return (
    <>
      <div style={{position: 'absolute', left: x, top: 350, fontFamily: INTER, fontSize: 28, fontWeight: 560, color: C.text, ...fu(pt)}}>{title}</div>
      <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0}}>
        <line x1={x} x2={x + 3 * gw} y1={base} y2={base} stroke="#2A303A" strokeWidth={2} opacity={clamp01(pt)} />
        {cap !== undefined && (
          <>
            <line x1={x} x2={x + 3 * gw} y1={base - (cap / max) * H} y2={base - (cap / max) * H} stroke={C.red} strokeDasharray="6 7" strokeWidth={1.5} opacity={0.7 * clamp01(pt)} />
            <text x={x + 3 * gw} y={base - (cap / max) * H - 10} textAnchor="end" fontFamily={MONO} fontSize={14} fill={C.red} opacity={clamp01(pt)}>capacity</text>
          </>
        )}
        {SCN.map((s, i) => {
          const g = ramp(f, delay + 10 + i * 8, delay + 50 + i * 8, EOUT);
          const hd = (vals.d[i] / max) * H * g, hq = Math.max(3, (vals.q[i] / max) * H * g);
          const gx = x + i * gw;
          return (
            <g key={i} opacity={clamp01(pt)}>
              <rect x={gx + 14} y={base - hd} width={50} height={hd} rx={3} fill={C.red} opacity={0.88} />
              <rect x={gx + 72} y={base - hq} width={50} height={hq} rx={3} fill={C.cyan} />
              <text x={gx + 39} y={base - hd - 10} textAnchor="middle" fontFamily={MONO} fontSize={17} fill="#FF8A84" opacity={g}>{vals.d[i]}{unit}</text>
              <text x={gx + 97} y={base - hq - 10} textAnchor="middle" fontFamily={MONO} fontSize={17} fill={C.cyan} opacity={g}>{vals.q[i]}{unit}</text>
              <text x={gx + 68} y={base + 30} textAnchor="middle" fontFamily={MONO} fontSize={15} fill={C.sec}>{s}</text>
            </g>
          );
        })}
      </svg>
    </>
  );
};

const ScaleChart: React.FC<{x: number; delay: number}> = ({x, delay}) => {
  const f = useCurrentFrame();
  const sp = useSp();
  const H = 360, top = 420, base = top + H, w = 450;
  const pt = sp(delay, {damping: 200});
  const e = ramp(f, delay + 10, delay + 70, EIO);
  const P = SCALE.map(([n, t]) => [x + (n / 120) * w, base - (t / 1.6) * H]);
  const L = polyLen(P);
  return (
    <>
      <div style={{position: 'absolute', left: x, top: 350, fontFamily: INTER, fontSize: 28, fontWeight: 560, color: C.text, ...fu(pt)}}>Re-plan time vs flows</div>
      <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0}} opacity={clamp01(pt)}>
        <line x1={x} x2={x + w} y1={base} y2={base} stroke="#2A303A" strokeWidth={2} />
        <path d={pathD(P)} fill="none" stroke={C.cyan} strokeWidth={4} strokeDasharray={`${L * e} ${L}`} />
        {SCALE.map(([n, t], i) => {
          const o = ramp(f, delay + 10 + i * 15, delay + 20 + i * 15);
          return (
            <g key={i} opacity={o}>
              <circle cx={P[i][0]} cy={P[i][1]} r={7} fill={C.cyan} />
              <text x={P[i][0]} y={P[i][1] - 16} textAnchor="middle" fontFamily={MONO} fontSize={17} fill={C.text}>{t}s</text>
              <text x={P[i][0]} y={base + 30} textAnchor="middle" fontFamily={MONO} fontSize={15} fill={C.sec}>{n}</text>
            </g>
          );
        })}
      </svg>
      <div style={{position: 'absolute', left: x, top: base + 54, fontFamily: MONO, fontSize: 16, color: C.sec, ...fu(sp(delay + 70, {damping: 200}))}}>
        flows · linear while plans grow 10<Sup n="13" /> → 10<Sup n="108" />
      </div>
    </>
  );
};

const SceneResults: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const pl = sp(30, {damping: 200});
  return (
    <SceneOut dur={480}>
      <Eyebrow num="08" text="RESULTS · NSFNET-14 · 30 FLOWS · MEAN OF 10 SEEDS" start={4} end={460} />
      <Headline lines={[toks('Measured, not promised.')]} start={8} end={460} size={72} />
      <div style={{position: 'absolute', right: 130, top: 140, display: 'flex', gap: 30, fontFamily: MONO, fontSize: 18, color: C.sec, ...fu(pl)}}>
        <span><span style={{display: 'inline-block', width: 14, height: 14, background: C.red, marginRight: 10}} />Dijkstra / OSPF</span>
        <span><span style={{display: 'inline-block', width: 14, height: 14, background: C.cyan, marginRight: 10}} />Q-Route</span>
      </div>
      <Bars x={130} title="Traffic lost" vals={LOST} max={2.5} unit="" delay={30} />
      <Bars x={720} title="Busiest link" vals={MLU} max={130} unit="%" cap={100} delay={80} />
      <ScaleChart x={1340} delay={130} />
      <Caption text="Price of zero loss: about +1 ms average latency. Under a plain surge Q-Route is faster: 29.8 vs 35.2 ms." start={200} end={460} />
      {f < 0 && null}
    </SceneOut>
  );
};

/* ───────────────────────── 09 · LLM (390) ───────────────────────── */

const Box: React.FC<{x: number; w: number; y?: number; h?: number; label: string; color?: string; delay: number; children: React.ReactNode}> = ({x, w, y = 430, h = 190, label, color = C.sec, delay, children}) => {
  const sp = useSp();
  const p = sp(delay, {damping: 20, stiffness: 120});
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, border: '1px solid #232A34', borderRadius: 14, background: '#0B0E13', padding: '20px 22px', boxSizing: 'border-box', ...fu(p)}}>
      <div style={{fontFamily: MONO, fontSize: 15, letterSpacing: '0.14em', color}}>{label}</div>
      <div style={{marginTop: 14}}>{children}</div>
    </div>
  );
};

const Arrow: React.FC<{x1: number; x2: number; y?: number; delay: number}> = ({x1, x2, y = 525, delay}) => {
  const f = useCurrentFrame();
  const e = ramp(f, delay, delay + 14, EOUT);
  return (
    <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0}}>
      <line x1={x1} x2={x1 + (x2 - x1 - 10) * e} y1={y} y2={y} stroke={C.dim} strokeWidth={2} />
      {e > 0.95 && <path d={`M${x2 - 12},${y - 7} L${x2},${y} L${x2 - 12},${y + 7}`} fill="none" stroke={C.dim} strokeWidth={2} />}
    </svg>
  );
};

const INTENT = 'Keep CA1 to PA under 50 ms and avoid IL–PA';

const SceneLLM: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const n = Math.floor(ramp(f, 34, 100, (t) => t) * INTENT.length);
  const rej = sp(250, {damping: 200});
  const big = {fontFamily: INTER, fontSize: 26, fontWeight: 520, color: C.text, lineHeight: 1.3};
  const mono = {fontFamily: MONO, fontSize: 21, color: C.text, lineHeight: 1.6};
  return (
    <SceneOut dur={390}>
      <Eyebrow num="09" text="WHERE THE LLM FITS" start={4} end={372} />
      <Headline lines={[toks('Say it in plain English.'), [{w: 'The'}, {w: 'LLM'}, {w: 'never', color: C.cyan}, {w: 'writes'}, {w: 'routes.'}]]} start={8} end={372} size={72} />
      <Box x={130} w={420} label="OPERATOR" delay={26}>
        <div style={big}>
          “{INTENT.slice(0, n)}
          <span style={{opacity: n < INTENT.length && f % 16 < 8 ? 1 : 0, color: C.cyan}}>▍</span>
          {n >= INTENT.length ? '”' : ''}
        </div>
      </Box>
      <Arrow x1={556} x2={606} delay={104} />
      <Box x={612} w={290} label="LLM" color={C.blue} delay={108}>
        <div style={big}>Llama 3.3 70B</div>
        <div style={{...mono, fontSize: 16, color: C.sec, marginTop: 6}}>Qualcomm Cloud AI Playground</div>
      </Box>
      <Arrow x1={908} x2={958} delay={132} />
      <Box x={964} w={330} label="RULES" delay={136}>
        <div style={{...mono, ...fu(sp(146))}}>LATENCY CA1 PA 50</div>
        <div style={{...mono, ...fu(sp(158))}}>AVOID_LINK IL PA</div>
      </Box>
      <Arrow x1={1300} x2={1350} delay={172} />
      <Box x={1356} w={210} label="GUARD" color={C.green} delay={176}>
        <div style={{...mono, color: C.green}}>✓ schema</div>
        <div style={{...mono, color: C.green}}>✓ bounds</div>
      </Box>
      <Arrow x1={1572} x2={1622} delay={196} />
      <Box x={1628} w={162} label="SOLVER" color={C.cyan} delay={200}>
        <div style={{...big, color: C.cyan}}>Q-Route</div>
      </Box>
      <div style={{position: 'absolute', left: 130, top: 700, fontFamily: MONO, fontSize: 24, color: C.text, ...fu(rej)}}>
        “avoid link XX–YY” <span style={{color: C.dim, margin: '0 16px'}}>→</span>
        <span style={{color: C.red}}>GUARD ✕ no such link — rejected before it reaches the solver</span>
      </div>
      <Caption text="Cloud down? A local parser and explainer take over. Routing itself never needs the internet." start={290} end={372} top={800} />
    </SceneOut>
  );
};

/* ───────────────────────── 10 · One engine (240) ───────────────────────── */

const ROWS = [
  ['Network routing', 'traffic flow', '8 paths', '3', '10²⁷'],
  ['Fleet delivery', 'delivery stop', 'van × order', '4', '10¹⁴'],
  ['Protein folding', 'chain move', '6 directions', '3', '10¹²'],
  ['Drug design', 'ring site', '8 groups', '3', '262,144'],
  ['Nurse rostering', 'nurse-day', '4 shifts', '2', '10²⁵'],
];
const COLX = [130, 640, 1000, 1360, 1540];

const SceneEngine: React.FC = () => {
  const sp = useSp();
  return (
    <SceneOut dur={240}>
      <Eyebrow num="10" text="ONE ENGINE" start={4} end={224} />
      <Headline lines={[toks('One engine.'), toks('Pick one option per item.', C.cyan)]} start={8} end={224} size={80} />
      {['PROBLEM', 'EACH ITEM', 'OPTIONS', 'Q-BITS', 'POSSIBLE ANSWERS'].map((h, j) => (
        <div key={j} style={{position: 'absolute', left: COLX[j], top: 420, fontFamily: MONO, fontSize: 15, letterSpacing: '0.14em', color: C.dim, ...fu(sp(40, {damping: 200}))}}>{h}</div>
      ))}
      {ROWS.map((r, i) => (
        <div key={i} style={{...fu(sp(50 + i * 10, {damping: 20, stiffness: 130}))}}>
          <div style={{position: 'absolute', left: 130, right: 130, top: 464 + i * 78, height: 1, background: '#161B22'}} />
          {r.map((c, j) => (
            <div key={j} style={{position: 'absolute', left: COLX[j], top: 486 + i * 78, fontFamily: j === 0 ? INTER : MONO, fontSize: j === 0 ? 32 : 26, fontWeight: j === 0 ? 600 : 500, color: j === 4 ? C.cyan : j === 0 ? C.text : C.sec, whiteSpace: 'nowrap'}}>
              {c}
            </div>
          ))}
        </div>
      ))}
    </SceneOut>
  );
};

/* ───────────────────────── 11 · Use cases (4 × 375) ───────────────────────── */

const UC_DUR = 375, SWITCH = 190;

const UseCase: React.FC<{num: string; eyebrow: string; title: [string, string]; cLabel: string; cBig: string; cSub: string; qBig: string; qSub: string; caption: string; children: React.ReactNode}> = (u) => {
  const f = useCurrentFrame();
  const sp = useSp();
  const pc = sp(30, {damping: 200});
  const pq = sp(SWITCH + 16, {damping: 20, stiffness: 120});
  const dimC = ramp(f, SWITCH, SWITCH + 24);
  return (
    <SceneOut dur={UC_DUR}>
      {u.children}
      <Eyebrow num={u.num} text={u.eyebrow} start={4} end={UC_DUR - 16} />
      <Headline lines={[toks(u.title[0]), toks(u.title[1], C.sec)]} start={8} end={UC_DUR - 16} size={60} />
      <div style={{position: 'absolute', left: 130, top: 360, width: 560, opacity: 1 - dimC * 0.5}}>
        <div style={fu(pc)}>
          <div style={{fontFamily: MONO, fontSize: 15, letterSpacing: '0.14em', color: C.sec}}>CLASSICAL · {u.cLabel.toUpperCase()}</div>
          <div style={{marginTop: 10, fontFamily: MONO, fontSize: 72, fontWeight: 600, letterSpacing: '-0.04em', color: '#FF8A84', lineHeight: 1.05}}>{u.cBig}</div>
          <div style={{marginTop: 8, fontFamily: INTER, fontSize: 23, color: C.sec}}>{u.cSub}</div>
        </div>
      </div>
      <div style={{position: 'absolute', left: 130, top: 620, width: 560, ...fu(pq)}}>
        <div style={{fontFamily: MONO, fontSize: 15, letterSpacing: '0.14em', color: C.blue}}>Q-ROUTE</div>
        <div style={{marginTop: 10, fontFamily: MONO, fontSize: 92, fontWeight: 600, letterSpacing: '-0.045em', color: C.cyan, lineHeight: 1.05}}>{u.qBig}</div>
        <div style={{marginTop: 8, fontFamily: INTER, fontSize: 23, color: C.text}}>{u.qSub}</div>
      </div>
      <Caption text={u.caption} start={40} end={UC_DUR - 16} size={16} color={C.dim} />
    </SceneOut>
  );
};

const phaseC = (f: number) => 1 - ramp(f, SWITCH - 14, SWITCH + 6);
const phaseQ = (f: number) => ramp(f, SWITCH, SWITCH + 20);

/* Fleet: depot + 12 Bengaluru stops (projected lat/lon), straight-line legs. */
const FleetViz: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const P = D.fleet.places;
  const X = (lon: number) => 1250 + (lon - 77.6245) * 2825;
  const Y = (lat: number) => 585 - (lat - 12.973) * 2780;
  const late: string[] = D.fleet.c.late;
  const routes = (rs: number[][], cols: string[], s0: number, alpha: number) =>
    rs.map((r, vi) => {
      const pts = [0, ...r, 0].map((i) => [X(P[i].lon), Y(P[i].lat)]);
      const L = polyLen(pts);
      const e = ramp(f, s0 + vi * 12, s0 + vi * 12 + 100, EIO);
      return <path key={vi} d={pathD(pts)} fill="none" stroke={cols[vi]} strokeWidth={4} strokeLinejoin="round" strokeDasharray={`${L * e} ${L}`} opacity={alpha} />;
    });
  const ac = phaseC(f), aq = phaseQ(f);
  return (
    <AbsoluteFill>
      <svg width={1920} height={1080} style={{position: 'absolute'}}>
        {P.map((p: any, i: number) => p.orr && <circle key={'o' + i} cx={X(p.lon)} cy={Y(p.lat)} r={30} fill={rgba(C.amber, 0.08)} stroke={rgba(C.amber, 0.25)} strokeDasharray="4 5" opacity={clamp01(sp(10 + i))} />)}
        {routes(D.fleet.c.routes, ['#D29922', '#DB6D28'], 40, ac)}
        {routes(D.fleet.q.routes, [C.blue, C.cyan], SWITCH + 10, aq)}
        {P.map((p: any, i: number) => {
          const pin = sp(8 + i * 2, {damping: 18, stiffness: 160});
          const x = X(p.lon), y = Y(p.lat);
          const isLate = late.includes(p.name);
          const lateA = isLate ? ramp(f, 130, 145) * ac : 0;
          const okA = i > 0 ? ramp(f, SWITCH + 120 + i * 2, SWITCH + 130 + i * 2) : 0;
          return (
            <g key={i} opacity={clamp01(pin)}>
              {i === 0 ? <rect x={x - 11} y={y - 11} width={22} height={22} rx={4} fill={C.cyan} /> : <circle cx={x} cy={y} r={9} fill="#0C0F14" stroke="#C9CED6" strokeWidth={2.4} />}
              {lateA > 0 && <circle cx={x} cy={y} r={18} fill="none" stroke={C.red} strokeWidth={3} opacity={lateA} />}
              {okA > 0 && <circle cx={x} cy={y} r={9} fill={C.green} opacity={okA} />}
              <text x={x + 16} y={y - 12} fontFamily={MONO} fontSize={14} fill={i === 0 ? C.cyan : C.sec}>
                {i === 0 ? 'Infosys, Electronic City · 09:00' : `${p.name} · ${p.due}`}
              </text>
              {lateA > 0 && <text x={x + 16} y={y + 10} fontFamily={MONO} fontSize={14} fontWeight={600} fill={C.red} opacity={lateA}>LATE</text>}
            </g>
          );
        })}
      </svg>
      <div style={{position: 'absolute', right: 130, top: 950, fontFamily: MONO, fontSize: 15, color: C.dim, ...fu(sp(60, {damping: 200}))}}>
        <span style={{color: rgba(C.amber, 0.8)}}>◌</span> Outer Ring Road · ×1.8 at peak
      </div>
    </AbsoluteFill>
  );
};

/* Protein: 3D HP-lattice fold, slowly rotating. */
const ProteinViz: React.FC = () => {
  const f = useCurrentFrame();
  const seq: string = D.protein.seq;
  const draw = (xyz: number[][], con: number[][], s0: number, alpha: number) => {
    if (alpha <= 0.001) return null;
    const m = [0, 1, 2].map((a) => xyz.reduce((s, p) => s + p[a], 0) / xyz.length);
    const ang = 0.5 + f * 0.011, tilt = 0.42;
    const pr = xyz.map((p) => {
      const x = p[0] - m[0], y = p[1] - m[1], z = p[2] - m[2];
      const x1 = x * Math.cos(ang) + z * Math.sin(ang), z1 = -x * Math.sin(ang) + z * Math.cos(ang);
      const y2 = y * Math.cos(tilt) - z1 * Math.sin(tilt), z2 = y * Math.sin(tilt) + z1 * Math.cos(tilt);
      return [1250 + x1 * 118, 600 + y2 * 118, z2];
    });
    const shown = Math.floor(ramp(f, s0, s0 + 60, (t) => t) * seq.length);
    const order = pr.map((p, i) => i).filter((i) => i < shown).sort((a, b) => pr[a][2] - pr[b][2]);
    const conA = ramp(f, s0 + 66, s0 + 90);
    return (
      <g opacity={alpha}>
        {pr.slice(1, shown).map((p, i) => (
          <line key={'b' + i} x1={pr[i][0]} y1={pr[i][1]} x2={p[0]} y2={p[1]} stroke="#5D6573" strokeWidth={9} strokeLinecap="round" />
        ))}
        {con.map(([i, j], k) => (
          <line key={'c' + k} x1={pr[i][0]} y1={pr[i][1]} x2={pr[j][0]} y2={pr[j][1]} stroke={C.cyan} strokeWidth={3.5} strokeDasharray="8 8" opacity={conA} />
        ))}
        {order.map((i) => {
          const d = clamp01((pr[i][2] + 4) / 8);
          return <circle key={i} cx={pr[i][0]} cy={pr[i][1]} r={18 + d * 10} fill={seq[i] === 'H' ? C.amber : '#8B93A1'} stroke="#07080B" strokeWidth={2} opacity={0.65 + d * 0.35} />;
        })}
      </g>
    );
  };
  const sp = useSp();
  return (
    <AbsoluteFill>
      <svg width={1920} height={1080} style={{position: 'absolute'}}>
        {draw(D.protein.c.xyz, D.protein.c.con, 30, phaseC(f))}
        {draw(D.protein.q.xyz, D.protein.q.con, SWITCH + 6, phaseQ(f))}
      </svg>
      <div style={{position: 'absolute', right: 130, top: 950, display: 'flex', gap: 26, fontFamily: MONO, fontSize: 15, color: C.sec, ...fu(sp(50, {damping: 200}))}}>
        <span><span style={{color: C.amber}}>●</span> H hydrophobic</span>
        <span><span style={{color: '#8B93A1'}}>●</span> P polar</span>
        <span><span style={{color: C.cyan}}>- -</span> H–H contact (−1 each)</span>
      </div>
    </AbsoluteFill>
  );
};

/* Drug: benzene ring with six substituents. */
const FRAG_COL = (s: string) => (/F|Cl/.test(s) ? C.amber : /O|N/.test(s) ? C.blue : C.text);
const DrugViz: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const cx = 1260, cy = 590, R = 112;
  const ang = (i: number) => ((-90 + 60 * i) * Math.PI) / 180;
  const V = [0, 1, 2, 3, 4, 5].map((i) => [cx + R * Math.cos(ang(i)), cy + R * Math.sin(ang(i))]);
  const ring = sp(16, {damping: 20, stiffness: 120});
  const cf: string[] = D.drug.c.frags, qf: string[] = D.drug.q.frags;
  const ac = phaseC(f), aq = phaseQ(f);
  return (
    <AbsoluteFill>
      <svg width={1920} height={1080} style={{position: 'absolute'}}>
        <g opacity={clamp01(ring)}>
          {V.map((v, i) => {
            const w = V[(i + 1) % 6];
            const inset = (p: number[]) => [lerp(p[0], cx, 0.17), lerp(p[1], cy, 0.17)];
            const a = inset(v), b = inset(w);
            return (
              <g key={i}>
                <line x1={v[0]} y1={v[1]} x2={w[0]} y2={w[1]} stroke="#C9CED6" strokeWidth={4} strokeLinecap="round" />
                {i % 2 === 0 && <line x1={lerp(a[0], b[0], 0.12)} y1={lerp(a[1], b[1], 0.12)} x2={lerp(a[0], b[0], 0.88)} y2={lerp(a[1], b[1], 0.88)} stroke="#C9CED6" strokeWidth={4} strokeLinecap="round" />}
                <line x1={v[0]} y1={v[1]} x2={cx + 200 * Math.cos(ang(i))} y2={cy + 200 * Math.sin(ang(i))} stroke="#5D6573" strokeWidth={4} strokeLinecap="round" />
              </g>
            );
          })}
        </g>
      </svg>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const lx = cx + 268 * Math.cos(ang(i)), ly = cy + 258 * Math.sin(ang(i));
        const pin = sp(30 + i * 6, {damping: 20, stiffness: 130});
        const changed = cf[i] !== qf[i];
        const hl = changed ? aq : 0;
        const lab = (s: string, a: number) => (
          <div style={{position: 'absolute', left: lx, top: ly, transform: 'translate(-50%,-50%)', fontFamily: INTER, fontSize: 40, fontWeight: 650, color: FRAG_COL(s), opacity: a * clamp01(pin), whiteSpace: 'nowrap'}}>{s}</div>
        );
        return (
          <React.Fragment key={i}>
            {hl > 0.01 && <div style={{position: 'absolute', left: lx - 74, top: ly - 40, width: 148, height: 80, borderRadius: 40, border: `2px solid ${C.cyan}`, background: rgba(C.cyan, 0.08), opacity: hl}} />}
            {lab(cf[i], ac)}
            {lab(qf[i], aq)}
            <div style={{position: 'absolute', left: cx + 160 * Math.cos(ang(i)) + 14, top: cy + 160 * Math.sin(ang(i)) - 26, fontFamily: MONO, fontSize: 14, color: C.dim, opacity: clamp01(pin)}}>R{i + 1}</div>
          </React.Fragment>
        );
      })}
      <div style={{position: 'absolute', left: cx - 450, width: 900, textAlign: 'center', top: 935, fontFamily: MONO, fontSize: 20, whiteSpace: 'nowrap'}}>
        <span style={{position: 'absolute', left: 0, right: 0, color: C.red, opacity: ac * ramp(f, 80, 96)}}>⚠ toxicity alert {D.drug.c.tox} · three CF₃ groups</span>
        <span style={{position: 'absolute', left: 0, right: 0, color: C.green, opacity: aq * ramp(f, SWITCH + 40, SWITCH + 56)}}>✓ toxicity {D.drug.q.tox} · 0 rule-of-five violations</span>
      </div>
    </AbsoluteFill>
  );
};

/* Roster: 6 nurses × 7 days. */
const SHIFT = [
  {t: '·', bg: '#0E1217', fg: C.dim},
  {t: 'M', bg: rgba(C.blue, 0.85), fg: '#07080B'},
  {t: 'E', bg: rgba(C.amber, 0.85), fg: '#07080B'},
  {t: 'N', bg: '#3B2F8F', fg: '#D9CCFF'},
];
const RosterViz: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const R = D.roster;
  const x0 = 860, y0 = 290, cw = 118, ch = 84, gap = 8;
  const bad = (R.c.issues as string[]).map((s) => R.days.indexOf(s.split(' ')[0]));
  const ac = phaseC(f), aq = phaseQ(f);
  return (
    <AbsoluteFill>
      {R.days.map((d: string, j: number) => (
        <div key={j} style={{position: 'absolute', left: x0 + j * (cw + gap), width: cw, top: y0 - 40, textAlign: 'center', fontFamily: MONO, fontSize: 17, color: C.sec, ...fu(sp(10 + j * 2, {damping: 200}))}}>{d}</div>
      ))}
      {R.nurses.map((n: string, i: number) => (
        <div key={i} style={{position: 'absolute', right: 1920 - x0 + 18, top: y0 + i * (ch + gap) + ch / 2 - 14, fontFamily: INTER, fontSize: 22, fontWeight: 560, color: C.text, whiteSpace: 'nowrap', ...fu(sp(12 + i * 2, {damping: 200}))}}>
          {n}{R.seniors.includes(n) && <span style={{color: C.amber, marginLeft: 8}}>★</span>}
        </div>
      ))}
      {R.nurses.map((_: string, i: number) =>
        R.days.map((_d: string, j: number) => {
          const pin = sp(18 + (i * 7 + j) * 0.9, {damping: 18, stiffness: 160});
          const sw = ramp(f, SWITCH + (i * 7 + j) * 1.1, SWITCH + 10 + (i * 7 + j) * 1.1);
          const cs = SHIFT[R.c.grid[i][j]], qs = SHIFT[R.q.grid[i][j]];
          const s = sw > 0.5 ? qs : cs;
          return (
            <div key={`${i}-${j}`} style={{position: 'absolute', left: x0 + j * (cw + gap), top: y0 + i * (ch + gap), width: cw, height: ch, borderRadius: 10, background: s.bg, border: '1px solid #1C2129', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 30, fontWeight: 600, color: s.fg, opacity: clamp01(pin), transform: `scale(${0.85 + 0.15 * clamp01(pin)}) scaleY(${1 - Math.sin(sw * Math.PI) * 0.6})`}}>
              {s.t}
            </div>
          );
        }),
      )}
      {R.days.map((_d: string, j: number) => {
        const isBad = bad.includes(j);
        const top = y0 + 6 * (ch + gap) + 14;
        return (
          <React.Fragment key={'m' + j}>
            {isBad && (
              <>
                <div style={{position: 'absolute', left: x0 + j * (cw + gap) - 5, top: y0 - 5, width: cw + 10, height: 6 * (ch + gap) + 2, borderRadius: 14, border: `2.5px solid ${C.red}`, opacity: ac * ramp(f, 110, 126)}} />
                <div style={{position: 'absolute', left: x0 + j * (cw + gap), width: cw, top, textAlign: 'center', fontFamily: MONO, fontSize: 15, color: C.red, opacity: ac * ramp(f, 118, 132)}}>no senior<br />on night</div>
              </>
            )}
            <div style={{position: 'absolute', left: x0 + j * (cw + gap), width: cw, top, textAlign: 'center', fontFamily: MONO, fontSize: 24, color: C.green, opacity: aq * ramp(f, SWITCH + 70 + j * 3, SWITCH + 84 + j * 3)}}>✓</div>
          </React.Fragment>
        );
      })}
      <div style={{position: 'absolute', right: 130, top: 950, display: 'flex', gap: 24, fontFamily: MONO, fontSize: 15, color: C.sec, ...fu(sp(60, {damping: 200}))}}>
        <span><span style={{color: C.blue}}>M</span> morning</span>
        <span><span style={{color: C.amber}}>E</span> evening</span>
        <span><span style={{color: '#B9A6FF'}}>N</span> night</span>
        <span><span style={{color: C.amber}}>★</span> senior</span>
      </div>
    </AbsoluteFill>
  );
};

/* ───────────────────────── 12 · Close (300) ───────────────────────── */

const SceneClose: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const z = (rest: string) => [{w: 'Zero', color: C.cyan}, ...toks(rest)];
  const pn = sp(84, {damping: 200});
  const pt = sp(100, {damping: 20, stiffness: 120});
  const q = ramp(f, 138, 152, EIN);
  const pu = sp(214, {damping: 200});
  return (
    <AbsoluteFill>
      <Headline lines={[z('packets dropped.')]} start={6} end={142} size={96} top={250} />
      <Headline lines={[z('late deliveries.')]} start={26} end={142} size={96} top={362} />
      <Headline lines={[z('broken rules.')]} start={46} end={142} size={96} top={474} />
      <div style={{position: 'absolute', left: 130, top: 650, fontFamily: INTER, fontSize: 40, fontWeight: 500, color: C.sec, ...fu(pn, q)}}>That’s not a coincidence. That’s our name.</div>
      <div style={{position: 'absolute', left: 128, top: 716, fontFamily: INTER, fontSize: 72, fontWeight: 700, letterSpacing: '-0.04em', color: C.text, ...fu(pt, q)}}>
        Team Re<span style={{color: C.cyan}}>Zero</span>.
      </div>
      <Sequence from={150 - T.logoIn}>
        <Logo />
      </Sequence>
      <div style={{position: 'absolute', left: 0, right: 0, top: 790, textAlign: 'center', fontFamily: MONO, fontSize: 30, color: C.cyan, ...fu(pu)}}>
        <span style={{color: C.sec}}>Try it live →</span> qroute-phi.vercel.app
      </div>
    </AbsoluteFill>
  );
};

/* ───────────────────────── Timeline ───────────────────────── */

const S = {scale: 600, algo: 960, res: 2490, llm: 2970, eng: 3360, uc: 3600, close: 5100};
export const PITCH_FRAMES = 5400;

export const Pitch: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{backgroundColor: C.bg, overflow: 'hidden'}}>
      <Sequence from={S.scale}>
        <Backdrop />
      </Sequence>
      <Sequence durationInFrames={600}>
        <AbsoluteFill style={{opacity: 1 - ramp(f, 582, 600, EIN)}}>
          <Film />
        </AbsoluteFill>
      </Sequence>
      <Sequence from={S.scale} durationInFrames={360}><SceneScale /></Sequence>
      <Sequence from={S.algo} durationInFrames={1530}><SceneAlgo /></Sequence>
      <Sequence from={S.res} durationInFrames={480}><SceneResults /></Sequence>
      <Sequence from={S.llm} durationInFrames={390}><SceneLLM /></Sequence>
      <Sequence from={S.eng} durationInFrames={240}><SceneEngine /></Sequence>
      <Sequence from={S.uc} durationInFrames={UC_DUR}>
        <UseCase num="11" eyebrow="USE CASE 1 OF 4 · FLEET DELIVERY · BENGALURU" title={['Fleet delivery,', 'real Bengaluru roads.']} cLabel="sweep + nearest-neighbour" cBig="193.9 km" cSub="4 stops late · 160 min · back 14:44" qBig="171.1 km" qSub="0 stops late · back 14:05 · 0.05 s" caption="2 vans · 12 stops with deadlines · road times from OpenStreetMap / OSRM · legs drawn straight for clarity">
          <FleetViz />
        </UseCase>
      </Sequence>
      <Sequence from={S.uc + UC_DUR} durationInFrames={UC_DUR}>
        <UseCase num="11" eyebrow="USE CASE 2 OF 4 · PROTEIN FOLDING" title={['Protein folding', 'on a 3D lattice.']} cLabel="greedy chain growth" cBig="E = −6" cSub="6 hydrophobic contacts" qBig="E = −10" qSub="10 contacts · 0 clashes · 1.4 s" caption="HP lattice model · 20-residue benchmark sequence · lower energy = better fold">
          <ProteinViz />
        </UseCase>
      </Sequence>
      <Sequence from={S.uc + 2 * UC_DUR} durationInFrames={UC_DUR}>
        <UseCase num="11" eyebrow="USE CASE 3 OF 4 · DRUG DESIGN" title={['Drug design:', 'decorate a ring.']} cLabel="best fit per site" cBig="−6.74" cSub="toxicity alert 1.2" qBig="−8.79" qSub="global optimum · all 262,144 checked · 0.03 s" caption="Toy scoring model: pocket fit, clashes, H-bonds, toxicity alerts, Lipinski rule of five">
          <DrugViz />
        </UseCase>
      </Sequence>
      <Sequence from={S.uc + 3 * UC_DUR} durationInFrames={UC_DUR}>
        <UseCase num="11" eyebrow="USE CASE 4 OF 4 · NURSE ROSTERING" title={['Nurse rostering,', 'safe by design.']} cLabel="greedy day-by-day" cBig="5 breaks" cSub="nights with no senior nurse" qBig="0 breaks" qSub="every hard rule met · 1.5 s" caption="6 nurses × 7 days · cover every shift · a senior on mornings & nights · max 5 days · no night → morning">
          <RosterViz />
        </UseCase>
      </Sequence>
      <Sequence from={S.close} durationInFrames={300}><SceneClose /></Sequence>
    </AbsoluteFill>
  );
};
