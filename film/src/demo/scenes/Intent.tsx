import React from 'react';
import {AbsoluteFill, Easing, useCurrentFrame} from 'remotion';
import {C, DD, INTER, MONO, EIO, EOUT, EIN, clamp01, fu, lerp, mixHex, ramp, rgba, Title, tk, useSp, Vignette, Kicker, Label, Bg, Dust, LightStreak} from '../kit';

export const INTENT_DUR = 450;
const L = DD.llm;
const TYPE0 = 30;
const TYPE1 = 92;
const LLM0 = 100;
const RULES0 = 140;
const GUARD0 = 178;
const SOLVE0 = 214;
const RES0 = 240;
const REJ0 = 316;

/* a box in a perspective row */
const Node: React.FC<{x: number; w: number; label: string; color: string; p: number; active?: number; children: React.ReactNode; h?: number}> = ({x, w, label, color, p, active = 0, children, h = 250}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: 400,
      width: w,
      height: h,
      boxSizing: 'border-box',
      padding: '24px 26px',
      borderRadius: 22,
      background: `linear-gradient(180deg, ${rgba(color, 0.08 + 0.06 * active)}, rgba(11,14,19,0.92) 60%)`,
      border: `1.5px solid ${rgba(color, 0.3 + 0.5 * active)}`,
      boxShadow: `0 30px 80px rgba(0,0,0,0.5), 0 0 ${30 + 30 * active}px ${rgba(color, 0.12 + 0.25 * active)}`,
      opacity: clamp01(p),
      transform: `translateY(${(1 - p) * 40}px) rotateY(${(1 - clamp01(p)) * -24}deg) scale(${0.92 + 0.08 * clamp01(p)})`,
      filter: `blur(${(1 - clamp01(p)) * 10}px)`,
    }}
  >
    <Label size={18} color={color}>
      {label}
    </Label>
    <div style={{marginTop: 16}}>{children}</div>
  </div>
);

/* a glowing connector with a travelling pulse */
const Wire: React.FC<{x1: number; x2: number; y?: number; t0: number; color?: string}> = ({x1, x2, y = 525, t0, color = C.cyan}) => {
  const f = useCurrentFrame();
  const e = ramp(f, t0, t0 + 14, EOUT);
  const pulse = ((f - t0) % 30) / 30;
  return (
    <svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0}}>
      <line x1={x1} x2={lerp(x1, x2, e)} y1={y} y2={y} stroke={rgba(color, 0.5)} strokeWidth={3} strokeLinecap="round" />
      {e >= 1 ? <circle cx={lerp(x1, x2, pulse)} cy={y} r={7} fill={color} style={{filter: `drop-shadow(0 0 8px ${color})`}} /> : null}
      {e >= 1 ? <path d={`M${x2 - 12},${y - 8} L${x2},${y} L${x2 - 12},${y + 8}`} fill="none" stroke={rgba(color, 0.8)} strokeWidth={3} strokeLinecap="round" /> : null}
    </svg>
  );
};

export const Intent: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const n = Math.floor(ramp(f, TYPE0, TYPE1, (t) => t) * L.intent.length);
  const think = ramp(f, LLM0 + 4, RULES0) * (1 - ramp(f, RULES0, RULES0 + 6));
  const checks = ['schema', 'nodes & links exist', 'bounds'];
  const rej = ramp(f, REJ0, REJ0 + 14, EOUT);
  const bounce = f > REJ0 + 30 ? Math.sin(clamp01((f - REJ0 - 30) / 14) * Math.PI) : 0;
  const rejX = lerp(660, 1030, ramp(f, REJ0 + 6, REJ0 + 30, EIO)) - bounce * 60;
  const reject = ramp(f, REJ0 + 30, REJ0 + 38);

  return (
    <AbsoluteFill style={{background: C.bg, perspective: 1600}}>
      <Bg tint={C.blue} glowX={55} glowY={50} glow={0.1} />
      <Dust n={60} seed={8} alpha={0.3} />
      <Kicker num="04" text="THE LLM LAYER · PLAIN ENGLISH IN, GUARDED RULES OUT" start={4} end={INTENT_DUR + 20} />
      <Title lines={[tk('The LLM writes rules.'), [{w: 'It'}, {w: 'never', c: C.cyan, glow: true}, {w: 'writes'}, {w: 'routes.'}]]} start={10} size={70} y={140} />

      {/* operator */}
      <Node x={120} w={420} label="Operator types" color={C.text} p={sp(20)} active={f >= TYPE0 && f < LLM0 ? 1 : 0}>
        <div style={{fontFamily: INTER, fontSize: 31, fontWeight: 520, color: C.text, lineHeight: 1.3}}>
          “{L.intent.slice(0, n).replace('–', '–\u2060')}
          {n < L.intent.length ? <span style={{opacity: f % 16 < 8 ? 1 : 0, color: C.cyan}}>▍</span> : '”'}
        </div>
      </Node>
      <Wire x1={548} x2={600} t0={LLM0 - 6} />

      {/* LLM */}
      <Node x={606} w={330} label="LLM" color={C.blue} p={sp(LLM0)} active={think}>
        <div style={{fontFamily: INTER, fontSize: 34, fontWeight: 650, color: C.text}}>Llama-3.3-70B</div>
        <div style={{fontFamily: MONO, fontSize: 19, color: C.sec, marginTop: 8, lineHeight: 1.4}}>Qualcomm Cloud AI</div>
        <div style={{display: 'flex', gap: 8, marginTop: 22}}>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} style={{width: 34, height: 6, borderRadius: 3, background: C.blue, opacity: 0.25 + 0.75 * think * (0.5 + 0.5 * Math.sin(f * 0.5 - i))}} />
          ))}
        </div>
      </Node>
      <Wire x1={944} x2={996} t0={RULES0 - 6} />

      {/* rules */}
      <Node x={1002} w={330} label="Rules out" color={C.text} p={sp(RULES0)}>
        {L.lines.map((ln: string, i: number) => (
          <div key={i} style={{fontFamily: MONO, fontSize: 24, color: C.text, lineHeight: 1.7, whiteSpace: 'nowrap', ...fu(sp(RULES0 + 8 + i * 10))}}>
            {ln}
          </div>
        ))}
      </Node>
      <Wire x1={1340} x2={1392} t0={GUARD0 - 6} color={C.green} />

      {/* guard */}
      <Node x={1398} w={402} label="Guard" color={C.green} p={sp(GUARD0)} active={ramp(f, GUARD0, GUARD0 + 10) * (1 - ramp(f, SOLVE0 + 10, SOLVE0 + 20)) + reject}>
        {checks.map((c, i) => (
          <div key={i} style={{fontFamily: MONO, fontSize: 24, color: C.green, lineHeight: 1.7, whiteSpace: 'nowrap', opacity: ramp(f, GUARD0 + 8 + i * 8, GUARD0 + 14 + i * 8)}}>
            ✓ {c}
          </div>
        ))}
      </Node>

      {/* solver result */}
      <div style={{position: 'absolute', left: 120, right: 120, top: 700, ...fu(sp(SOLVE0, {damping: 200}))}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 30, padding: '26px 34px', borderRadius: 20, background: 'rgba(12,16,22,0.9)', border: `1.5px solid ${rgba(C.cyan, 0.35)}`, boxShadow: `0 0 40px ${rgba(C.cyan, 0.1)}`}}>
          <Label size={18} color={C.cyan}>
            Q-Route re-plans
          </Label>
          <div style={{fontFamily: MONO, fontSize: 27, color: C.text, whiteSpace: 'nowrap', ...fu(sp(RES0))}}>
            CA1→PA <span style={{color: '#FF8A84'}}>{L.dijkstra.ms.toFixed(1)} ms</span>
            <span style={{color: C.dim}}> → </span>
            <span style={{color: C.cyan, fontWeight: 700}}>{L.qroute.ms.toFixed(1)} ms ✓</span>
            <span style={{color: C.dim}}>   ·   </span>IL–PA load <span style={{color: C.cyan}}>{Math.round(L.qroute.il_pa * 100)}%</span>
            <span style={{color: C.dim}}>   ·   </span>dropped <span style={{color: C.cyan}}>{L.qroute.drop.toFixed(0)} Gbps</span>
          </div>
        </div>
        <div style={{marginTop: 12, fontFamily: MONO, fontSize: 20, color: C.dim, paddingLeft: 34, ...fu(sp(RES0 + 14, {damping: 200}))}}>
          new path {L.qroute.path.join('–')} · Dijkstra with the same rule: {L.dijkstra.path.join('–')} misses the 50 ms target
        </div>
      </div>

      {/* rejected rule */}
      <div style={{position: 'absolute', left: rejX, top: 862, opacity: rej * (1 - ramp(f, INTENT_DUR - 30, INTENT_DUR - 10)), display: 'flex', alignItems: 'center', gap: 18}}>
        <div style={{padding: '12px 20px', borderRadius: 12, fontFamily: MONO, fontSize: 25, color: reject > 0.5 ? C.red : C.text, background: 'rgba(12,16,22,0.92)', border: `1.5px solid ${reject > 0.5 ? rgba(C.red, 0.8) : 'rgba(255,255,255,0.2)'}`, whiteSpace: 'nowrap'}}>
          AVOID_LINK XX YY
        </div>
      </div>
      <div style={{position: 'absolute', left: 1420, top: 870, fontFamily: MONO, fontSize: 25, color: C.red, whiteSpace: 'nowrap', opacity: reject * (1 - ramp(f, INTENT_DUR - 30, INTENT_DUR - 10))}}>
        ✕ {L.rejected[0].error}
      </div>
      <div style={{position: 'absolute', left: 120, top: 870, fontFamily: INTER, fontSize: 28, color: C.sec, ...fu(ramp(f, REJ0, REJ0 + 16), ramp(f, INTENT_DUR - 30, INTENT_DUR - 10))}}>
        A bad rule never reaches the solver.
      </div>
      <div style={{position: 'absolute', left: 120, right: 120, top: 960, textAlign: 'center', fontFamily: MONO, fontSize: 21, color: C.dim, ...fu(sp(REJ0 + 50, {damping: 200}))}}>
        Cloud unreachable? An offline parser takes over. Routing never needs the internet.
      </div>
      <LightStreak at={SOLVE0 - 4} dur={36} strength={0.1} />
    </AbsoluteFill>
  );
};
