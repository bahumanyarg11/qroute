import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {C, DD, INTER, MONO, CL, EIO, EOUT, EIN, clamp01, fmt, fu, lerp, mixHex, ramp, rgba, Title, tk, useSp, Vignette, Kicker, Label, Stat, Was, LightStreak} from '../kit';
import {CamRig, orbit, shiftCam, Stars, Floor} from '../three-kit';
import {Net3D, SceneAtmos, decodePlan} from '../net';

export const RACE_DUR = 660;
const Q = DD.qiea;
const N = DD.net;
const R0 = 40;
const RM = 240;
const R1 = 440;
const genAt = (f: number) => {
  if (f < R0) return 0;
  if (f < RM) return Math.round(70 * Easing.inOut(Easing.sin)((f - R0) / (RM - R0)));
  if (f < R1) return Math.round(70 + 229 * Easing.inOut(Easing.sin)((f - RM) / (R1 - RM)));
  return 299;
};
const OVERTAKE = (Q.hist as number[]).findIndex((h) => h < N.cost.dijkstra);
const ZERO = (Q.best_drop as number[]).findIndex((d) => d === 0);

/* cost-vs-generation chart with every one of the 4,800 evaluations */
const CX = 200;
const CW = 1600;
const CY = 708;
const CH = 270;
const LMIN = Math.log10(25);
const LMAX = Math.log10(4000);
const gx = (g: number) => CX + (g / 299) * CW;
const cy = (v: number) => CY + CH - ((Math.log10(Math.max(25, v)) - LMIN) / (LMAX - LMIN)) * CH;

const Chart: React.FC<{g: number; o: number}> = ({g, o}) => {
  const f = useCurrentFrame();
  if (o <= 0.01) return null;
  const dots: React.ReactNode[] = [];
  for (let k = 0; k <= g; k++) {
    const row: number[] = Q.pop_cost[k];
    const fresh = g - k < 3;
    for (let i = 0; i < 16; i++) {
      dots.push(<circle key={k * 16 + i} cx={gx(k) + (i - 7.5) * 0.18} cy={cy(row[i])} r={fresh ? 3.2 : 1.9} fill={fresh ? C.cyan : '#4C6FA8'} opacity={fresh ? 0.95 : 0.42} />);
    }
  }
  const best = (Q.hist as number[]).slice(0, g + 1).map((v, k) => `${k ? 'L' : 'M'}${gx(k).toFixed(1)},${cy(v).toFixed(1)}`).join(' ');
  const rnd = (DD.random.hist as number[]).slice(0, g + 1).map((v, k) => `${k ? 'L' : 'M'}${gx(k).toFixed(1)},${cy(v).toFixed(1)}`).join(' ');
  const ticks = [30, 100, 300, 1000, 3000];
  const yD = cy(N.cost.dijkstra);
  return (
    <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0, opacity: o}}>
      <rect x={CX - 20} y={CY - 18} width={CW + 40} height={CH + 36} rx={16} fill="rgba(10,13,18,0.72)" stroke="rgba(76,141,255,0.18)" />
      {ticks.map((t) => (
        <g key={t}>
          <line x1={CX} x2={CX + CW} y1={cy(t)} y2={cy(t)} stroke="rgba(255,255,255,0.06)" />
          <text x={CX - 14} y={cy(t)} textAnchor="end" dominantBaseline="central" fill={C.dim} style={{fontFamily: MONO, fontSize: 17}}>
            {t}
          </text>
        </g>
      ))}
      <text x={CX - 14} y={CY - 2} textAnchor="end" fill={C.sec} style={{fontFamily: MONO, fontSize: 16, letterSpacing: '0.1em'}}>
        COST J
      </text>
      {dots}
      <line x1={CX} x2={CX + CW} y1={yD} y2={yD} stroke={C.red} strokeWidth={2.5} strokeDasharray="10 8" />
      <text x={CX + CW - 6} y={yD - 12} textAnchor="end" fill={C.red} style={{fontFamily: MONO, fontSize: 21, fontWeight: 600}}>
        Dijkstra {N.cost.dijkstra.toFixed(1)}
      </text>
      <path d={rnd} fill="none" stroke="#8B93A1" strokeWidth={2.5} opacity={0.8} />
      <path d={best} fill="none" stroke={C.cyan} strokeWidth={4.5} style={{filter: `drop-shadow(0 0 6px ${C.cyan})`}} />
      <circle cx={gx(g)} cy={cy(Q.hist[g])} r={7 + Math.sin(f * 0.4) * 1.5} fill={C.cyan} />
      <text x={gx(Math.min(g, 230)) + 14} y={cy(DD.random.hist[g]) - 12} fill="#AEB6C2" style={{fontFamily: MONO, fontSize: 19}}>
        random search · same 4,800 tries
      </text>
      {g >= OVERTAKE ? (
        <g opacity={clamp01((g - OVERTAKE) / 6)}>
          <line x1={gx(OVERTAKE)} x2={gx(OVERTAKE)} y1={CY} y2={CY + CH} stroke={C.text} strokeWidth={1.5} strokeDasharray="3 5" opacity={0.6} />
          <text x={gx(OVERTAKE) + 10} y={CY + 22} fill={C.text} style={{fontFamily: MONO, fontSize: 19}}>
            gen {OVERTAKE}: beats Dijkstra
          </text>
        </g>
      ) : null}
      {(Q.tunnel as number[])
        .filter((t) => g >= t)
        .map((t) => (
          <g key={t}>
            <line x1={gx(t)} x2={gx(t)} y1={CY + CH - 34} y2={CY + CH} stroke={C.amber} strokeWidth={3} />
            <text x={gx(t)} y={CY + CH - 42} textAnchor="middle" fill={C.amber} style={{fontFamily: MONO, fontSize: 17}}>
              tunnel
            </text>
          </g>
        ))}
      <text x={CX + CW} y={CY + CH + 32} textAnchor="end" fill={C.dim} style={{fontFamily: MONO, fontSize: 17, letterSpacing: '0.1em'}}>
        GENERATION 1 → 300 · 16 PLANS EACH
      </text>
    </svg>
  );
};

export const Race: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const g = genAt(f);
  const plan = decodePlan(Q.best_bits[g]);
  const done = ramp(f, R1, R1 + 30);
  const cam = shiftCam(orbit([0, 0, 0], 0.03 * Math.sin(f / 120), 0.98, 25.5, 40), 0, -1.15);
  const reveal = ramp(f, 0, 50, EOUT);
  const chartO = ramp(f, 24, 50) * (1 - ramp(f, R1 + 40, R1 + 70));
  const qDrop = Q.best_drop[g];
  const qPeak = Q.best_mlu[g];
  const res = (k: number) => sp(R1 + 60 + k * 8, {damping: 20, stiffness: 110});

  const head = (x: number, title: string, color: string, drop: number, peak: number, extra: React.ReactNode, p: number) => (
    <div style={{position: 'absolute', left: x, top: 236, width: 800, ...fu(p)}}>
      <div style={{display: 'flex', alignItems: 'baseline', gap: 18}}>
        <span style={{fontFamily: INTER, fontSize: 38, fontWeight: 700, color, letterSpacing: '-0.02em'}}>{title}</span>
        <span style={{fontFamily: MONO, fontSize: 21, color: C.sec}}>{extra}</span>
      </div>
      <div style={{display: 'flex', gap: 36, marginTop: 8, fontFamily: MONO, fontSize: 26, color: C.text, fontVariantNumeric: 'tabular-nums'}}>
        <span>
          <span style={{color: C.sec, fontSize: 20}}>dropped </span>
          <span style={{color: drop > 0 ? C.red : C.green, fontWeight: 700}}>{drop.toFixed(2)}</span>
          <span style={{color: C.sec, fontSize: 20}}> Gbps</span>
        </span>
        <span>
          <span style={{color: C.sec, fontSize: 20}}>busiest link </span>
          <span style={{color: peak > 1 ? C.red : peak > 0.9 ? C.amber : C.green, fontWeight: 700}}>{Math.round(peak * 100)}%</span>
        </span>
      </div>
    </div>
  );

  return (
    <AbsoluteFill style={{background: C.bg}}>
      <ThreeCanvas width={1920} height={1080} camera={{fov: 40, position: [0, 20, 16]}} gl={{antialias: true}}>
        <SceneAtmos fog={[22, 52]} />
        <CamRig cam={cam} />
        <Floor size={90} div={90} color="#18202C" opacity={0.5} y={-0.25} />
        <Stars n={300} spread={[100, 20, 60]} center={[0, -6, 0]} size={0.16} opacity={0.4} />
        <Net3D util={N.util.cut} paths={N.paths.cut} off={[-8.7, 0, 0]} s={0.94} reveal={reveal} cutAt={-999} packets={1} />
        <Net3D util={Q.best_util[g]} paths={plan} off={[8.7, 0, 0]} s={0.94} reveal={reveal} cutAt={-999} packets={1} tint={done} packetColor={done > 0.5 ? '#BFF6FF' : '#E6F2FF'} />
      </ThreeCanvas>
      <Vignette k={0.6} />

      <Kicker num="03" text="THE RACE · SAME CUT, SAME TRAFFIC" start={4} end={RACE_DUR + 20} />
      <Title lines={[[{w: 'Dijkstra'}, {w: 'vs'}, {w: 'Q-Route.', c: C.cyan, glow: true}, {w: 'Live.', c: C.sec}]]} start={8} size={62} y={132} />

      {head(120, 'Dijkstra / OSPF', '#FF8A84', N.drop.cut, N.mlu.cut, 'shortest path, one flow at a time', sp(18, {damping: 200}))}
      {head(1000, 'Q-Route', C.cyan, qDrop, qPeak, done > 0.5 ? `300 generations · ${fmt(Q.evals)} plans · 0.44 s` : `generation ${g + 1} / 300`, sp(24, {damping: 200}))}

      <Chart g={g} o={chartO} />

      {/* results */}
      <div style={{position: 'absolute', left: 120, right: 120, top: 700, display: 'flex', justifyContent: 'space-between'}}>
        {[
          {big: '0', unit: 'Gbps', label: 'traffic dropped', was: `${N.drop.cut.toFixed(2)} Gbps`},
          {big: `${Math.round(N.mlu.qroute * 100)}`, unit: '%', label: 'busiest link', was: `${Math.round(N.mlu.cut * 100)}%`},
          {big: `${DD.scaling[1].time_s}`, unit: 's', label: 'to re-plan 30 flows', was: null},
          {big: `${N.moved}`, unit: `of ${N.flows.length}`, label: 'flows moved', was: null},
        ].map((s, i) => {
          const p = res(i);
          return (
            <div key={i} style={{width: 390, ...fu(p, 0, 34, 12)}}>
              <div style={{height: 2, background: '#1C2129', marginBottom: 24, position: 'relative'}}>
                <div style={{position: 'absolute', left: 0, top: 0, height: 2, width: 64 * clamp01(p), background: C.cyan}} />
              </div>
              <div style={{display: 'flex', alignItems: 'baseline', gap: 12, fontFamily: MONO, whiteSpace: 'nowrap'}}>
                <span style={{fontSize: 118, fontWeight: 700, letterSpacing: '-0.05em', color: C.cyan, lineHeight: 1, textShadow: `0 0 36px ${rgba(C.cyan, 0.35)}`}}>{s.big}</span>
                <span style={{fontSize: 40, color: C.sec}}>{s.unit}</span>
              </div>
              <div style={{marginTop: 14, fontFamily: INTER, fontSize: 31, fontWeight: 600, color: C.text}}>{s.label}</div>
              {s.was ? (
                <div style={{marginTop: 8, fontFamily: MONO, fontSize: 22, color: C.sec}}>
                  Dijkstra <Was t={ramp(f, R1 + 90 + i * 8, R1 + 110 + i * 8, EOUT)}>{s.was}</Was>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      <div style={{position: 'absolute', left: 120, right: 120, top: 990, textAlign: 'center', fontFamily: MONO, fontSize: 22, color: C.sec, ...fu(sp(R1 + 110, {damping: 200}))}}>
        Safety net: a 5 s budget. If Q-Route cannot beat Dijkstra in time, Dijkstra’s routes stay.
      </div>
      <LightStreak at={R1 + 50} dur={40} />
    </AbsoluteFill>
  );
};
