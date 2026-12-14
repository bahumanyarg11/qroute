import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {C, DD, INTER, MONO, EIO, EOUT, EIN, clamp01, fmt, fu, lerp, ramp, rgba, Title, tk, useSp, Vignette, Kicker, Label, Dust, Bg, Sup, LightStreak, SweepText} from '../kit';

export const SCALE_DUR = 420;
const S: {flows: number; time_s: number; space: number; c_drop: number; q_drop: number}[] = DD.scaling;
const B = DD.bench;
const QI = DD.qiea;

// 8^n written exactly: the number of digits is floor(n·log10 8) + 1
const digits = (n: number) => Math.floor(n * Math.log10(8)) + 1;

const A_END = 214; // chart leaves
const COLX = [700, 990, 1280, 1570];
const COLW = 250;

const Row: React.FC<{y: number; label: string; sub?: string; p: number; q: number; color?: string}> = ({y, label, sub, p, q, color = C.sec}) => (
  <div style={{position: 'absolute', left: 120, top: y, width: 420, ...fu(p, q, 18, 8)}}>
    <div style={{fontFamily: INTER, fontSize: 28, fontWeight: 650, color: C.text}}>{label}</div>
    {sub ? <div style={{fontFamily: MONO, fontSize: 17, color, letterSpacing: '0.08em', marginTop: 4}}>{sub}</div> : null}
  </div>
);

const CARDS: {big: React.ReactNode; title: string; body: React.ReactNode; color: string}[] = [
  {
    big: '5 s',
    title: 'Hard time budget',
    body: <>If the search ever runs over and isn’t better, Dijkstra’s routes stay. Our run: no fallback needed.</>,
    color: C.cyan,
  },
  {
    big: '3 checks',
    title: 'Guarded LLM',
    body: <>Schema, real nodes and links, safe bounds. Offline parser if the cloud is down. It never writes routes.</>,
    color: C.blue,
  },
  {
    big: `+${fmt(B.lat_qroute - B.lat_dijkstra, 1)} ms`,
    title: 'Honest trade-off',
    body: (
      <>
        Average latency {fmt(B.lat_qroute, 2)} vs {fmt(B.lat_dijkstra, 2)} ms buys zero drops, in every one of 10 seeds.
      </>
    ),
    color: C.amber,
  },
  {
    big: `${fmt(B.random_mean_cost, 1)}`,
    title: 'Not luck',
    body: (
      <>
        Random search with the same {fmt(QI.evals)} evaluations scores {fmt(B.random_mean_cost, 1)}. Q-Route scores {fmt(B.qroute_mean_cost, 1)}.
      </>
    ),
    color: C.red,
  },
  {
    big: 'seeded',
    title: 'Reproducible',
    body: <>Fixed seeds. benchmark.py and scale.py regenerate every benchmark figure on this screen.</>,
    color: C.green,
  },
  {
    big: 'offline',
    title: 'Runs anywhere',
    body: <>Routing runs fully on the laptop, in Python. Only the LLM needs the cloud, and it has a fallback.</>,
    color: '#B48CFF',
  },
];

export const Scale: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const qA = ramp(f, A_END - 14, A_END + 4, EIN);
  const rowP = (i: number) => sp(14 + i * 8, {damping: 200});

  return (
    <AbsoluteFill style={{background: C.bg}}>
      <Bg tint={C.blue} glowX={60} glowY={50} glow={0.1} />
      <Dust n={70} seed={13} alpha={0.32} />
      <Kicker num="09" text="SCALE & ENGINEERING" start={4} end={SCALE_DUR + 20} />

      {/* ───────── Part A: scaling ───────── */}
      <Title
        lines={[[{w: 'Possible'}, {w: 'plans'}, {w: 'explode.', c: '#B48CFF', glow: true}], [{w: 'Solve'}, {w: 'time'}, {w: 'doesn’t.', c: C.cyan, glow: true}]]}
        start={6}
        end={A_END - 6}
        size={62}
        y={136}
      />
      <Row y={344} label="Flows to route" p={rowP(0)} q={qA} />
      <Row y={520} label="Possible plans" sub="8 CANDIDATES PER FLOW" p={rowP(1)} q={qA} color="#B48CFF" />
      <Row y={692} label="Q-Route solve time" sub="5 S BUDGET" p={rowP(2)} q={qA} color={C.cyan} />
      <Row y={816} label="Dropped by Dijkstra" p={rowP(3)} q={qA} />
      <Row y={886} label="Dropped by Q-Route" p={rowP(4)} q={qA} />

      {S.map((s, i) => {
        const x = COLX[i];
        const p0 = sp(20 + i * 10, {damping: 16, stiffness: 120});
        const barP = ramp(f, 40 + i * 14, 80 + i * 14, EOUT);
        const tP = ramp(f, 96 + i * 12, 130 + i * 12, EOUT);
        const dP = sp(140 + i * 8, {damping: 200});
        const d = digits(s.flows);
        const H = 130 * (d / digits(120));
        return (
          <React.Fragment key={s.flows}>
            <div style={{position: 'absolute', left: x, top: 330, width: COLW, textAlign: 'center', fontFamily: MONO, fontSize: 64, fontWeight: 700, color: C.text, letterSpacing: '-0.03em', ...fu(p0, qA)}}>
              {s.flows}
            </div>
            {/* plans bar (height ∝ digits) */}
            <div style={{position: 'absolute', left: x + COLW / 2 - 46, top: 640 - H * barP, width: 92, height: H * barP, borderRadius: '10px 10px 2px 2px', background: `linear-gradient(180deg, #C9A6FF, ${rgba('#7A4CFF', 0.4)})`, boxShadow: `0 0 30px ${rgba('#9B6BFF', 0.45)}`, opacity: 1 - qA}} />
            <div style={{position: 'absolute', left: x, top: 640 - H * barP - 60, width: COLW, textAlign: 'center', ...fu(ramp(f, 50 + i * 14, 70 + i * 14), qA, 12, 6)}}>
              <span style={{fontFamily: INTER, fontSize: 40, fontWeight: 700, color: '#D9C2FF'}}>
                8<Sup n={s.flows} />
              </span>
            </div>
            <div style={{position: 'absolute', left: x, top: 650, width: COLW, textAlign: 'center', fontFamily: MONO, fontSize: 18, color: '#B9A3E6', ...fu(ramp(f, 70 + i * 14, 86 + i * 14), qA, 8, 4)}}>
              a {d}-digit number
            </div>
            {/* time bar against the 5 s budget */}
            <div style={{position: 'absolute', left: x + 10, top: 706, width: COLW - 20, height: 26, borderRadius: 13, background: 'rgba(255,255,255,0.05)', border: `1px solid ${rgba(C.cyan, 0.25)}`, overflow: 'hidden', opacity: (1 - qA) * ramp(f, 90, 104)}}>
              <div style={{width: `${(s.time_s / 5) * 100 * tP}%`, height: '100%', background: `linear-gradient(90deg, ${C.blue}, ${C.cyan})`, boxShadow: `0 0 16px ${C.cyan}`}} />
            </div>
            <div style={{position: 'absolute', left: x, top: 738, width: COLW, textAlign: 'center', fontFamily: MONO, fontSize: 30, fontWeight: 700, color: C.cyan, fontVariantNumeric: 'tabular-nums', ...fu(ramp(f, 100 + i * 12, 116 + i * 12), qA, 10, 4)}}>
              {fmt(s.time_s * tP, 2)} s
            </div>
            <div style={{position: 'absolute', left: x, top: 816, width: COLW, textAlign: 'center', fontFamily: MONO, fontSize: 30, fontWeight: 700, color: C.red, ...fu(dP, qA, 10, 4)}}>
              {fmt(s.c_drop, 2)} <span style={{fontSize: 18, color: C.sec}}>Gbps</span>
            </div>
            <div style={{position: 'absolute', left: x, top: 886, width: COLW, textAlign: 'center', fontFamily: MONO, fontSize: 30, fontWeight: 700, color: s.q_drop === 0 ? C.green : C.amber, ...fu(sp(156 + i * 8, {damping: 200}), qA, 10, 4)}}>
              {fmt(s.q_drop, 2)} <span style={{fontSize: 18, color: C.sec}}>Gbps</span>
            </div>
          </React.Fragment>
        );
      })}
      <div style={{position: 'absolute', left: 0, right: 0, top: 1000, textAlign: 'center', fontFamily: MONO, fontSize: 18, color: C.dim, ...fu(sp(60, {damping: 200}), qA)}}>
        Same ~41 Gbps surge and NY–PA cut, split into more flows · Q-Route figures are the mean of 3 seeds · scale.py
      </div>

      {/* ───────── Part B: engineering ───────── */}
      <Title lines={[tk('Built to be trusted.')]} start={A_END + 4} size={72} y={150} />
      {CARDS.map((c, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const p = sp(A_END + 16 + i * 7, {damping: 17, stiffness: 120});
        const x = 120 + col * 572;
        const y = 330 + row * 320;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: 536,
              height: 290,
              boxSizing: 'border-box',
              padding: '30px 34px',
              borderRadius: 22,
              background: 'linear-gradient(180deg, rgba(22,27,36,0.86), rgba(11,14,19,0.92))',
              border: `1px solid ${rgba(c.color, 0.32)}`,
              boxShadow: `0 20px 60px rgba(0,0,0,0.45), 0 0 50px ${rgba(c.color, 0.08)}`,
              opacity: clamp01(p),
              transform: `translateY(${(1 - p) * 60}px) rotateX(${(1 - clamp01(p)) * 30}deg) scale(${0.94 + 0.06 * clamp01(p)})`,
              filter: `blur(${Math.max(0, (1 - p) * 10)}px)`,
            }}
          >
            <div style={{fontFamily: MONO, fontSize: 52, fontWeight: 750, color: c.color, letterSpacing: '-0.03em', lineHeight: 1, textShadow: `0 0 26px ${rgba(c.color, 0.35)}`, whiteSpace: 'nowrap'}}>
              <SweepText t={ramp(f, A_END + 60 + i * 9, A_END + 96 + i * 9)} base={c.color} hi="#FFFFFF">
                {c.big}
              </SweepText>
            </div>
            <div style={{marginTop: 18, fontFamily: INTER, fontSize: 31, fontWeight: 700, color: C.text}}>{c.title}</div>
            <div style={{marginTop: 10, fontFamily: INTER, fontSize: 23, lineHeight: 1.38, color: C.sec}}>{c.body}</div>
          </div>
        );
      })}
      <LightStreak at={A_END + 70} dur={40} strength={0.1} />
      <Vignette k={0.55} />
    </AbsoluteFill>
  );
};
