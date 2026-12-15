import React from 'react';
import {AbsoluteFill, Easing, useCurrentFrame} from 'remotion';
import {C, DD, INTER, MONO, EIO, EOUT, EIN, clamp01, fmt, fu, lerp, mixHex, ramp, rgba, Title, tk, useSp, Vignette, Kicker, Label, Dust, utilColor} from '../kit';

/*
 * All 30 flows at once: the 16 whole-network plans the QIEA really sampled and scored, generation by generation
 * (demo_data.json → qiea.pop_plans, recorded inside the same run the race replays). Left: the loop, the stats and
 * the 90-Q-bit register (real population-mean P(1)). Right: the population converging from chaos to one plan.
 */

export const SWARM_DUR = 540;
const Q = DD.qiea;
type Pop = {g: number; ch: string[]; util: number[][]; drop: number[]; mlu: number[]};
const POP: Pop[] = Q.pop_plans;
const NODES: {id: string; x: number; y: number}[] = DD.net.nodes;
const LINKS: string[] = DD.net.links;
const NI = Object.fromEntries(NODES.map((n) => [n.id, n]));
const T = {score: 64, best: 104, rotate: 128, run0: 168, run1: 462};

// target generation over time: gen 0 is explained step by step, then the real run plays out (early gens get more time)
const tgen = (f: number) => (f < T.run0 ? 0 : 299 * Math.pow(ramp(f, T.run0, T.run1, (t) => t), 1.7));
const frameOfGen = (g: number) => T.run0 + Math.pow(g / 299, 1 / 1.7) * (T.run1 - T.run0);
const popAt = (g: number): Pop => {
  let best = POP[0];
  for (const p of POP) if (p.g <= g + 1e-6) best = p;
  return best;
};
const p1At = (g: number): number[][] => {
  const a = Math.max(0, Math.min(299, Math.floor(g)));
  const b = Math.min(299, a + 1);
  const k = g - a;
  return Q.p1[a].map((row: number[], fl: number) => row.map((v: number, i: number) => lerp(v, Q.p1[b][fl][i], k)));
};
const orbColor = (p: number) => (p < 0.5 ? mixHex('#3A4250', '#8F6BFF', p / 0.5) : mixHex('#8F6BFF', '#38E8FF', (p - 0.5) / 0.5));

const CW = 266;
const MH = 104;
const MiniNet: React.FC<{util: number[]; o: number; draw: number}> = ({util, o, draw}) => {
  const sx = (x: number) => 10 + ((x - 20) / 575) * (CW - 20);
  const sy = (y: number) => 8 + ((y - 40) / 250) * (MH - 16);
  return (
    <svg width={CW} height={MH} style={{display: 'block', opacity: o}}>
      {LINKS.map((k, i) => {
        const [a, b] = k.split('-');
        const A = NI[a];
        const B = NI[b];
        if (k === 'NY-PA') return <line key={k} x1={sx(A.x)} y1={sy(A.y)} x2={sx(B.x)} y2={sy(B.y)} stroke="#4A5361" strokeWidth={1.2} strokeDasharray="3 4" />;
        const u = util[i] ?? 0;
        const col = utilColor(u);
        const w = 1.2 + 2.6 * clamp01(u / 1.2);
        const len = Math.hypot(sx(B.x) - sx(A.x), sy(B.y) - sy(A.y));
        return (
          <g key={k}>
            {u > 1 ? <line x1={sx(A.x)} y1={sy(A.y)} x2={sx(B.x)} y2={sy(B.y)} stroke={C.red} strokeOpacity={0.28} strokeWidth={w + 6} strokeLinecap="round" /> : null}
            <line x1={sx(A.x)} y1={sy(A.y)} x2={sx(B.x)} y2={sy(B.y)} stroke={col} strokeWidth={w} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - draw)} />
          </g>
        );
      })}
      {NODES.map((n) => (
        <circle key={n.id} cx={sx(n.x)} cy={sy(n.y)} r={2.6} fill="#C9D3E0" />
      ))}
    </svg>
  );
};

const LOOP = [
  {h: 'Measure', d: 'sample 16 whole plans from the Q-bits'},
  {h: 'Score', d: 'cost J for every plan'},
  {h: 'Rotate', d: 'turn every Q-bit 0.025π toward the best'},
  {h: 'Tunnel', d: 'stuck 25 generations? reset 15% to 50/50'},
];

export const Swarm: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();

  const tg = tgen(f);
  const pop = popAt(tg);
  const g = pop.g;
  const costs: number[] = Q.pop_cost[g];
  const bestI = costs.indexOf(Math.min(...costs));
  const bestSoFar: number = Q.hist[g];
  const gen0 = f < T.run0;

  // the register: P(1) is 0.50 before the first rotation
  const reg = f < T.rotate ? null : f < T.run0 ? p1At(0) : p1At(tg);
  const regMix = f < T.run0 ? ramp(f, T.rotate, T.rotate + 26, EIO) : 1;

  // tunnelling events (gens 231 and 256), shown for ~1 s each
  const tun = (Q.tunnel as number[]).map((tgn) => ({g: tgn, a: ramp(f, frameOfGen(tgn), frameOfGen(tgn) + 4) * (1 - ramp(f, frameOfGen(tgn) + 26, frameOfGen(tgn) + 34))}));
  const tunnel = Math.max(0, ...tun.map((t) => t.a));
  const tunG = tun.find((t) => t.a > 0.01)?.g;

  const step = gen0
    ? f < T.score
      ? 0
      : f < T.rotate
        ? 1
        : 2
    : f > T.run1
      ? -1
      : tunnel > 0.2
        ? 3
        : Math.floor(f / 5) % 3;

  const final = ramp(f, T.run1 + 4, T.run1 + 26, EOUT);

  // grid geometry
  const GX = 740;
  const GY = 296;
  const GAPX = 14;
  const GAPY = 12;
  const CH = 26 + MH + 24;

  return (
    <AbsoluteFill style={{background: C.bg}}>
      <Dust n={60} seed={5} alpha={0.3} />
      <AbsoluteFill style={{background: `radial-gradient(ellipse 60% 55% at 68% 60%, ${rgba(C.blue, 0.08)}, transparent 70%)`}} />

      <Kicker num="02" text="THE QUANTUM-INSPIRED IDEA" start={-30} end={SWARM_DUR + 20} />
      <Title
        lines={[tk('All 30 flows. 16 whole plans a generation.'), [{w: 'Score,'}, {w: 'rotate,'}, {w: 'repeat.', c: C.cyan, glow: true}]]}
        start={6}
        size={58}
        y={140}
      />

      {/* stats */}
      <div style={{position: 'absolute', left: 120, top: 300, display: 'flex', gap: 46, fontFamily: MONO, ...fu(sp(20, {damping: 200}))}}>
        <div>
          <Label size={17}>Generation</Label>
          <div style={{fontSize: 52, fontWeight: 700, color: C.text, fontVariantNumeric: 'tabular-nums', marginTop: 6}}>
            {g + 1}
            <span style={{fontSize: 24, color: C.dim}}> / 300</span>
          </div>
        </div>
        <div>
          <Label size={17}>Plans scored</Label>
          <div style={{fontSize: 52, fontWeight: 700, color: C.text, fontVariantNumeric: 'tabular-nums', marginTop: 6}}>{fmt((g + 1) * 16)}</div>
        </div>
        <div>
          <Label size={17} color={C.cyan}>Best J</Label>
          <div style={{fontSize: 52, fontWeight: 700, color: C.cyan, fontVariantNumeric: 'tabular-nums', marginTop: 6, textShadow: `0 0 24px ${rgba(C.cyan, 0.4)}`}}>
            {f < T.best ? '—' : fmt(bestSoFar, bestSoFar < 100 ? 1 : 0)}
          </div>
        </div>
      </div>

      {/* the loop */}
      <div style={{position: 'absolute', left: 120, top: 430, width: 580}}>
        <div style={{position: 'absolute', left: 8, top: 16, width: 2, height: 236, background: `linear-gradient(${rgba(C.cyan, 0.5)}, ${rgba(C.amber, 0.45)})`}} />
        {LOOP.map((s, i) => {
          const p = sp(26 + i * 6, {damping: 200});
          const on = i === step;
          const col = i === 3 ? C.amber : C.cyan;
          return (
            <div key={i} style={{position: 'relative', display: 'flex', gap: 22, alignItems: 'center', marginBottom: 14, ...fu(p), opacity: clamp01(p) * (on ? 1 : 0.5)}}>
              <div style={{width: 18, height: 18, borderRadius: 9, flex: '0 0 18px', background: on ? col : C.bg, border: `2px solid ${col}`, boxShadow: on ? `0 0 20px ${col}` : 'none'}} />
              <div>
                <div style={{fontFamily: INTER, fontSize: 32, fontWeight: 650, color: on ? C.text : '#AEB6C2'}}>{s.h}</div>
                <div style={{fontFamily: INTER, fontSize: 22, color: C.sec, marginTop: 1}}>{s.d}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* the 90-Q-bit register */}
      <div style={{position: 'absolute', left: 120, top: 752, width: 560, ...fu(sp(40, {damping: 200}))}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
          <Label size={17}>90 Q-bits · P(1)</Label>
          <span style={{fontFamily: MONO, fontSize: 17, color: tunnel > 0.05 ? C.amber : C.dim, whiteSpace: 'nowrap'}}>
            {tunnel > 0.05 ? `⟲ gen ${tunG}: tunnelling` : 'grey 0 · violet unsure · cyan 1'}
          </span>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: 2,
            height: 64,
            marginTop: 10,
            padding: '6px 6px',
            borderRadius: 10,
            background: 'rgba(255,255,255,0.03)',
            border: `1px solid ${step === 2 ? rgba(C.cyan, 0.55) : tunnel > 0.05 ? rgba(C.amber, 0.7) : 'rgba(255,255,255,0.08)'}`,
            boxShadow: step === 2 && gen0 ? `0 0 26px ${rgba(C.cyan, 0.3)}` : tunnel > 0.05 ? `0 0 26px ${rgba(C.amber, 0.3 * tunnel)}` : 'none',
          }}
        >
          {Array.from({length: 90}, (_, i) => {
            const fl = Math.floor(i / 3);
            const b = i % 3;
            const v = reg ? lerp(0.5, reg[fl][b], regMix) : 0.5;
            const unsure = 1 - Math.abs(2 * v - 1);
            const reset = tunnel > 0.05 && unsure > 0.75;
            return <div key={i} style={{flex: 1, height: `${12 + 88 * v}%`, borderRadius: 2, background: reset ? C.amber : orbColor(v), opacity: 0.55 + 0.45 * (1 - unsure * 0.5)}} />;
          })}
        </div>
      </div>

      {/* cost */}
      <div style={{position: 'absolute', left: 120, top: 880, width: 560, padding: '16px 22px', borderRadius: 16, background: 'rgba(14,18,25,0.85)', border: `1px solid ${rgba(C.blue, 0.3)}`, ...fu(sp(50, {damping: 200}))}}>
        <Label size={16} color={C.blue}>
          Cost J (lower is better)
        </Label>
        <div style={{fontFamily: MONO, fontSize: 21, color: C.text, marginTop: 8, lineHeight: 1.45}}>
          latency + 100·max(0, MLU − 0.8)
          <br />+ 50·dropped Gbps + 20·SLA overshoot
        </div>
      </div>

      {/* the population: 16 real plans */}
      {Array.from({length: 16}, (_, i) => {
        const col = i % 4;
        const row = Math.floor(i / 4);
        const x = GX + col * (CW + GAPX);
        const y = GY + row * (CH + GAPY);
        const pin = sp(8 + i * 2.2, {damping: 18, stiffness: 120});
        const draw = ramp(f, 14 + i * 2.2, 44 + i * 2.2, EOUT);
        const isBest = i === bestI && f >= T.best;
        const scoreP = gen0 ? ramp(f, T.score + i * 1.2, T.score + 24 + i * 1.2, EOUT) : 1;
        const J = costs[i] * scoreP;
        const mlu = pop.mlu[i];
        const dimmed = (gen0 && f >= T.best && !isBest ? 0.5 : 1) * (isBest ? 1 : 1 - 0.35 * final);
        const flash = gen0 ? 0 : clamp01(1 - (tg - g) / 4) * 0; // (kept static between recorded generations)
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: CW,
              height: CH,
              boxSizing: 'border-box',
              borderRadius: 14,
              background: isBest ? rgba(C.cyan, 0.08) : 'rgba(16,20,28,0.78)',
              border: `1.5px solid ${isBest ? rgba(C.cyan, 0.85) : 'rgba(255,255,255,0.07)'}`,
              boxShadow: isBest ? `0 0 34px ${rgba(C.cyan, 0.35)}` : 'none',
              opacity: clamp01(pin) * dimmed + flash,
              transform: `scale(${0.86 + 0.14 * clamp01(pin)})`,
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '6px 12px 0'}}>
              <span style={{fontFamily: MONO, fontSize: 14, color: isBest ? C.cyan : C.dim, letterSpacing: '0.1em', fontWeight: 600}}>{isBest ? '★ BEST' : `PLAN ${String(i + 1).padStart(2, '0')}`}</span>
              <span style={{fontFamily: MONO, fontSize: 19, fontWeight: 700, color: isBest ? C.cyan : f < T.score ? C.faint : C.text, fontVariantNumeric: 'tabular-nums'}}>
                {f < T.score ? 'J ···' : `J ${fmt(J, J < 100 ? 1 : 0)}`}
              </span>
            </div>
            <MiniNet util={pop.util[i]} o={1} draw={draw} />
            <div style={{padding: '0 12px', fontFamily: MONO, fontSize: 15, color: f < T.score ? C.faint : mlu > 1 ? C.red : mlu > 0.9 ? C.amber : C.green, whiteSpace: 'nowrap'}}>
              busiest link {Math.round(mlu * 100)}%
            </div>
          </div>
        );
      })}

      {/* gen-0 callouts */}
      <div style={{position: 'absolute', right: 120, top: 236, fontFamily: INTER, fontSize: 26, fontWeight: 560, color: C.sec, textAlign: 'right', ...fu(ramp(f, 16, 30), ramp(f, T.run0 - 10, T.run0))}}>
        {f < T.score ? 'Generation 1: sixteen random-looking plans' : f < T.rotate ? (
          <>
            Scored. <span style={{color: C.cyan}}>The best one</span> steers the Q-bits.
          </>
        ) : (
          <>
            Every Q-bit turns <span style={{color: C.cyan}}>toward the best plan’s bits</span>.
          </>
        )}
      </div>

      {/* end state */}
      <div style={{position: 'absolute', right: 120, top: 236, fontFamily: INTER, fontSize: 28, fontWeight: 600, color: C.text, textAlign: 'right', whiteSpace: 'nowrap', ...fu(final)}}>
        Converged. <span style={{color: C.cyan}}>Best plan J {Q.hist[299]}</span>
        <span style={{fontFamily: MONO, fontSize: 22, color: C.sec}}>
          {' '}
          · {Q.best_drop[299].toFixed(2)} Gbps dropped · busiest link {Math.round(Q.best_mlu[299] * 100)}%
        </span>
      </div>
      <Vignette k={0.5} />
    </AbsoluteFill>
  );
};
