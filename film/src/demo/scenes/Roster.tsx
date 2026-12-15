import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {C, DD, INTER, MONO, EIO, EOUT, EIN, clamp01, fmt, fu, ramp, rgba, Title, tk, useSp, Vignette, Kicker, Label, Was, Dust, Bg, Sup, LightStreak} from '../kit';

export const ROSTER_DUR = 360;
const R = DD.domains.roster;
const NURSES: string[] = R.nurses;
const DAYS: string[] = R.days;
const SENIOR: string[] = R.seniors;
type Flags = {cells: [number, number][]; days: number[]; rows: number[]};
type Step = {gen: number; grid: number[][]; breaks: number; flags: Flags};
const CLS: Step = {gen: -1, grid: R.classical.grid, breaks: R.classical.breaks, flags: R.classical.flags};
const STEPS: Step[] = R.steps;

const SH = ['·', 'M', 'E', 'N'];
const SCOL = [C.faint, '#F2C46B', '#B48CFF', '#4C8DFF'];

// timeline
const B0 = 18; // board flips in (classical)
const FLAG_C = 92;
const Q0 = 146;
const QSTEP = 14;
const QEND = Q0 + (STEPS.length - 1) * QSTEP;
const FLIP = 8;

// board geometry
const BX = 1000;
const BY = 322;
const CW = 104;
const CH = 84;
const GAP = 10;

const stateAt = (f: number): {cur: Step; prev: Step | null; at: number; idx: number} => {
  if (f < Q0) return {cur: CLS, prev: null, at: B0, idx: -1};
  let k = 0;
  for (let i = 0; i < STEPS.length; i++) if (f >= Q0 + i * QSTEP) k = i;
  return {cur: STEPS[k], prev: k === 0 ? CLS : STEPS[k - 1], at: Q0 + k * QSTEP, idx: k};
};

const Cell: React.FC<{x: number; y: number; from: number | null; to: number; t0: number; bad: boolean; good: number}> = ({x, y, from, to, t0, bad, good}) => {
  const f = useCurrentFrame();
  const t = clamp01((f - t0) / FLIP);
  const changing = from === null || from !== to;
  const showNew = !changing || t >= 0.5;
  const v = showNew || from === null ? to : from;
  const ang = from === null ? -90 + EOUT(t) * 90 : changing ? (t < 0.5 ? EIN(t * 2) * 90 : -90 + EOUT((t - 0.5) * 2) * 90) : 0;
  const hidden = from === null && t <= 0;
  const flash = changing && from !== null ? clamp01(1 - (f - t0 - FLIP) / 14) : 0;
  const col = SCOL[v];
  return (
    <div style={{position: 'absolute', left: x, top: y, width: CW, height: CH, perspective: 500, opacity: hidden ? 0 : 1}}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 12,
          transform: `rotateX(${ang}deg)`,
          background: v === 0 ? 'rgba(18,22,30,0.75)' : `linear-gradient(180deg, ${rgba(col, 0.26)}, ${rgba(col, 0.12)})`,
          border: `1.5px solid ${bad ? C.red : good > 0 ? rgba(C.green, 0.4 + 0.4 * good) : rgba(col, v === 0 ? 0.18 : 0.45)}`,
          boxShadow: bad ? `0 0 22px ${rgba(C.red, 0.55)}, inset 0 0 18px ${rgba(C.red, 0.25)}` : flash > 0 ? `0 0 ${20 * flash}px ${rgba(C.cyan, 0.7 * flash)}` : undefined,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: MONO,
          fontSize: v === 0 ? 34 : 40,
          fontWeight: 800,
          color: bad ? '#FFB4AE' : v === 0 ? C.faint : col,
        }}
      >
        {SH[v]}
        <div style={{position: 'absolute', left: 0, right: 0, top: '50%', height: 1, background: 'rgba(0,0,0,0.55)'}} />
      </div>
    </div>
  );
};

export const Roster: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const {cur, prev, at, idx} = stateAt(f);
  const flagOn = f < Q0 ? f >= FLAG_C : f >= at + FLIP + 2;
  const flags: Flags = flagOn ? cur.flags : prev ? prev.flags : {cells: [], days: [], rows: []};
  const isBad = (n: number, d: number) => flags.cells.some(([a, b]) => a === n && b === d);
  const done = f >= QEND + FLIP + 4;
  const good = done ? 0.5 + 0.5 * Math.sin((f - QEND) * 0.18) : 0;
  const breaks = f < Q0 ? (flagOn ? CLS.breaks : null) : flagOn ? cur.breaks : prev ? prev.breaks : CLS.breaks;
  const boardP = sp(B0 - 10, {damping: 200});

  const cells: React.ReactNode[] = [];
  NURSES.forEach((_, n) =>
    DAYS.forEach((__, d) => {
      const stagger = (n + d) * 1.2;
      const from = f < Q0 ? null : prev ? prev.grid[n][d] : null;
      const t0 = (f < Q0 ? B0 + stagger * 2 : at + stagger * 0.6);
      cells.push(
        <Cell key={`${n}-${d}`} x={BX + d * (CW + GAP)} y={BY + n * (CH + GAP)} from={from} to={cur.grid[n][d]} t0={t0} bad={isBad(n, d)} good={good} />,
      );
    }),
  );

  const pC = sp(FLAG_C, {damping: 200});
  const pQ = sp(Q0 - 6, {damping: 200});

  return (
    <AbsoluteFill style={{background: C.bg}}>
      <Bg tint={done ? C.green : C.blue} glowX={72} glowY={55} glow={done ? 0.1 : 0.12} />
      <Dust n={60} seed={5} alpha={0.3} />

      {/* day headers */}
      {DAYS.map((d, i) => {
        const bad = flags.days.includes(i);
        return (
          <div
            key={d}
            style={{
              position: 'absolute',
              left: BX + i * (CW + GAP),
              top: BY - 50,
              width: CW,
              textAlign: 'center',
              fontFamily: MONO,
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: bad ? C.red : C.sec,
              textShadow: bad ? `0 0 12px ${rgba(C.red, 0.7)}` : undefined,
              ...fu(ramp(f, B0 - 8 + i * 2, B0 + 6 + i * 2)),
            }}
          >
            {d.toUpperCase()}
            {bad ? <div style={{height: 3, marginTop: 6, background: C.red, borderRadius: 2}} /> : null}
          </div>
        );
      })}
      {/* nurse names */}
      {NURSES.map((nm, n) => {
        const sen = SENIOR.includes(nm);
        const bad = flags.rows.includes(n);
        return (
          <div
            key={nm}
            style={{
              position: 'absolute',
              left: BX - 200,
              top: BY + n * (CH + GAP),
              width: 182,
              height: CH,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'flex-end',
              fontFamily: INTER,
              ...fu(ramp(f, B0 - 10 + n * 2, B0 + 4 + n * 2)),
            }}
          >
            <div style={{fontSize: 30, fontWeight: 650, color: bad ? C.red : C.text, whiteSpace: 'nowrap'}}>{nm}</div>
            <div style={{fontFamily: MONO, fontSize: 16, letterSpacing: '0.12em', color: sen ? C.amber : C.dim}}>{sen ? '★ SENIOR' : bad ? '> 5 DAYS' : 'NURSE'}</div>
          </div>
        );
      })}
      <div style={{opacity: clamp01(boardP)}}>{cells}</div>

      {/* legend under the board */}
      <div
        style={{
          position: 'absolute',
          left: BX,
          top: BY + 6 * (CH + GAP) + 6,
          display: 'flex',
          gap: 26,
          fontFamily: INTER,
          fontSize: 22,
          color: C.sec,
          ...fu(ramp(f, 40, 56)),
        }}
      >
        {[1, 2, 3].map((s) => (
          <span key={s} style={{display: 'flex', alignItems: 'center', gap: 8}}>
            <b style={{fontFamily: MONO, color: SCOL[s]}}>{SH[s]}</b> {['', 'morning', 'evening', 'night'][s]}
          </span>
        ))}
        <span style={{display: 'flex', alignItems: 'center', gap: 8}}>
          <b style={{fontFamily: MONO, color: C.faint}}>·</b> off
        </span>
        <span style={{display: 'flex', alignItems: 'center', gap: 8, marginLeft: 12}}>
          <span style={{width: 18, height: 18, borderRadius: 4, border: `2px solid ${C.red}`}} /> broken rule
        </span>
      </div>

      <Kicker num="08" text="USE CASE 4 / 4 · HOSPITAL ROSTER" start={4} end={ROSTER_DUR + 20} />
      <Title lines={[tk('Six nurses. Seven days.'), tk('Every night needs a senior.', C.sec)]} start={8} size={60} y={136} />

      <div style={{position: 'absolute', left: 120, top: 380, width: 600}}>
        <div style={{...fu(pC), opacity: clamp01(pC) * (f >= Q0 ? 0.55 : 1)}}>
          <Label size={18} color="#E3A63A">
            Classical · greedy day-by-day fill
          </Label>
          <div style={{marginTop: 8, fontFamily: MONO, fontSize: 60, fontWeight: 700, color: '#F0B35A', letterSpacing: '-0.03em'}}>
            {f >= Q0 ? <Was t={ramp(f, QEND + FLIP, QEND + FLIP + 16)}>{CLS.breaks} broken</Was> : `${CLS.breaks} broken`}
          </div>
          <div style={{marginTop: 4, fontFamily: INTER, fontSize: 25, color: C.sec}}>Mon, Tue, Thu, Fri, Sun nights: no senior on duty</div>
        </div>
        <div style={{marginTop: 46, ...fu(pQ)}}>
          <Label size={18} color={C.cyan}>
            Q-Route · generation {idx >= 0 ? cur.gen : 0}
          </Label>
          <div
            style={{
              marginTop: 8,
              fontFamily: MONO,
              fontSize: 80,
              fontWeight: 700,
              color: done ? C.green : C.cyan,
              letterSpacing: '-0.04em',
              textShadow: `0 0 30px ${rgba(done ? C.green : C.cyan, 0.4)}`,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {f >= Q0 && breaks !== null ? breaks : ''} broken
          </div>
          <div style={{marginTop: 4, fontFamily: INTER, fontSize: 27, color: C.text, ...fu(ramp(f, QEND + FLIP + 4, QEND + FLIP + 16))}}>
            <span style={{color: C.green}}>Every shift staffed, a senior on every night.</span>
          </div>
        </div>
      </div>

      <div style={{position: 'absolute', left: 0, right: 0, top: 1000, textAlign: 'center', fontFamily: MONO, fontSize: 18, color: C.dim, ...fu(sp(60, {damping: 200}))}}>
        Hard rules: 2 morning + 1 evening + 1 night daily · senior on every morning and night · no night → morning · ≤ 5 days · {fmt(R.evals)} rosters scored · 1.9 × 10<Sup n="25" /> possible
      </div>
      <LightStreak at={QEND + FLIP + 2} dur={36} color="#B9FFD0" strength={0.12} />
      <Vignette k={0.55} />
    </AbsoluteFill>
  );
};
