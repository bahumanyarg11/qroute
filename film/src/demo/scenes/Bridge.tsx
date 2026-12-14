import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {C, INTER, MONO, EOUT, clamp01, fu, ramp, rgba, Title, tk, useSp, Bg, Dust, LightStreak, Label} from '../kit';

export const BRIDGE_DUR = 132;

const Icon: React.FC<{k: number}> = ({k}) => {
  const s = {fill: 'none', stroke: C.cyan, strokeWidth: 3.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
  if (k === 0)
    return (
      <svg width={84} height={84} viewBox="0 0 84 84">
        <path d="M8 54 L8 30 L48 30 L48 54 Z M48 38 L64 38 L74 48 L74 54 L48 54" {...s} />
        <circle cx={22} cy={58} r={7} {...s} />
        <circle cx={62} cy={58} r={7} {...s} />
      </svg>
    );
  if (k === 1)
    return (
      <svg width={84} height={84} viewBox="0 0 84 84">
        <path d="M14 66 L14 46 L34 46 L34 26 L54 26 L54 46 L70 46 L70 18" {...s} />
        {[[14, 66], [14, 46], [34, 46], [34, 26], [54, 26], [54, 46], [70, 46], [70, 18]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={5.5} fill={i % 3 === 0 ? C.amber : '#0B0E13'} stroke={i % 3 === 0 ? C.amber : C.cyan} strokeWidth={2.6} />
        ))}
      </svg>
    );
  if (k === 2)
    return (
      <svg width={84} height={84} viewBox="0 0 84 84">
        <path d="M42 16 L64 29 L64 55 L42 68 L20 55 L20 29 Z" {...s} />
        <path d="M42 24 L57 33 L57 51 L42 60 L27 51 L27 33" {...s} strokeWidth={1.6} opacity={0.6} />
        <path d="M42 16 L42 4 M64 55 L76 62 M20 55 L8 62" {...s} />
      </svg>
    );
  return (
    <svg width={84} height={84} viewBox="0 0 84 84">
      <rect x={10} y={16} width={64} height={56} rx={8} {...s} />
      <path d="M10 32 L74 32 M30 16 L30 72 M52 16 L52 72 M10 52 L74 52" {...s} strokeWidth={1.8} opacity={0.7} />
      <path d="M58 58 L63 64 L71 54" stroke={C.green} strokeWidth={3.2} fill="none" strokeLinecap="round" />
    </svg>
  );
};

const ITEMS = ['Fleet delivery', 'Protein folding', 'Drug design', 'Nurse rostering'];

export const Bridge: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  return (
    <AbsoluteFill style={{background: C.bg}}>
      <Bg tint={C.cyan} glowX={50} glowY={45} glow={0.09} />
      <Dust n={90} seed={11} alpha={0.4} speed={1.6} />
      <Title lines={[[{w: 'One'}, {w: 'engine.', c: C.cyan, glow: true}]]} start={4} size={150} y={190} align="center" weight={750} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 400, textAlign: 'center', fontFamily: INTER, fontSize: 44, fontWeight: 500, color: C.sec, ...fu(sp(20, {damping: 200}))}}>
        Any problem shaped like <span style={{color: C.text}}>“pick one option per item, at the lowest cost.”</span>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 560, display: 'flex', justifyContent: 'center', gap: 46}}>
        {ITEMS.map((t, i) => {
          const p = sp(34 + i * 7, {damping: 16, stiffness: 140});
          return (
            <div
              key={i}
              style={{
                width: 330,
                height: 250,
                borderRadius: 24,
                background: 'linear-gradient(180deg, rgba(56,232,255,0.07), rgba(11,14,19,0.9))',
                border: `1.5px solid ${rgba(C.cyan, 0.3)}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 22,
                opacity: clamp01(p),
                transform: `translateY(${(1 - p) * 60}px) scale(${0.85 + 0.15 * clamp01(p)})`,
                boxShadow: `0 0 40px ${rgba(C.cyan, 0.08)}`,
              }}
            >
              <Icon k={i} />
              <div style={{fontFamily: INTER, fontSize: 32, fontWeight: 650, color: C.text}}>{t}</div>
              <Label size={16} color={C.dim}>
                Use case {i + 1} of 4
              </Label>
            </div>
          );
        })}
      </div>
      <LightStreak at={46} dur={40} />
    </AbsoluteFill>
  );
};
