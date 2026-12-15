import React from 'react';
import {useCurrentFrame} from 'remotion';
import {C, clamp01, ramp, EOUT, useSp} from './kit';

/** The Q-Route mark (three nodes, two links), animated from `start`. */
export const QMark: React.FC<{size: number; start: number}> = ({size, start}) => {
  const f = useCurrentFrame();
  const sp = useSp();
  const n = [
    [12, 60],
    [40, 22],
    [68, 60],
  ];
  const l1 = ramp(f, start + 3, start + 15, EOUT);
  const l2 = ramp(f, start + 9, start + 21, EOUT);
  const cfg = {damping: 13, stiffness: 160, mass: 0.6};
  const p = [sp(start, cfg), sp(start + 8, cfg), sp(start + 15, cfg)];
  const len = Math.hypot(28, 38);
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" style={{overflow: 'visible'}}>
      <defs>
        <filter id="qglow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g filter="url(#qglow)">
        <line x1={n[0][0]} y1={n[0][1]} x2={n[1][0]} y2={n[1][1]} stroke={C.blue} strokeWidth={5} strokeLinecap="round" strokeDasharray={`${len * l1} ${len}`} opacity={l1 > 0.01 ? 1 : 0} />
        <line x1={n[1][0]} y1={n[1][1]} x2={n[2][0]} y2={n[2][1]} stroke={C.blue} strokeWidth={5} strokeLinecap="round" strokeDasharray={`${len * l2} ${len}`} opacity={l2 > 0.01 ? 1 : 0} />
        <circle cx={n[0][0]} cy={n[0][1]} r={Math.max(0, 8 * p[0])} fill={C.text} />
        <circle cx={n[1][0]} cy={n[1][1]} r={Math.max(0, 9 * p[1])} fill={C.cyan} />
        <circle cx={n[2][0]} cy={n[2][1]} r={Math.max(0, 8 * p[2])} fill={C.text} />
      </g>
    </svg>
  );
};

/** Per-letter spring wordmark. */
export const Wordmark: React.FC<{start: number; size: number; sweep?: number}> = ({start, size, sweep = -1}) => {
  const f = useCurrentFrame();
  const sp = useSp();
  const word = 'Q-Route'.split('');
  const st: React.CSSProperties = {fontFamily: "'Inter', system-ui, sans-serif", fontWeight: 700, fontSize: size, letterSpacing: '-0.05em', lineHeight: 1, display: 'flex', paddingBottom: size * 0.06};
  const band = sweep >= 0 && sweep <= 1;
  const pos = 115 - 130 * clamp01(sweep);
  return (
    <div style={{position: 'relative'}}>
      <div style={{...st, color: C.text}}>
        {word.map((ch, i) => {
          const p = sp(start + 6 + i * 2, {damping: 20, stiffness: 130, mass: 0.8});
          return (
            <span
              key={i}
              style={{
                display: 'inline-block',
                opacity: clamp01(p),
                transform: `translateY(${(1 - p) * size * 0.32}px)`,
                filter: `blur(${Math.max(0, (1 - p) * 12)}px)`,
              }}
            >
              {ch}
            </span>
          );
        })}
      </div>
      {band ? (
        <div
          style={{
            ...st,
            position: 'absolute',
            left: 0,
            top: 0,
            backgroundImage: 'linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0) 40%, rgba(160,240,255,0.95) 48%, #FFFFFF 50%, rgba(160,240,255,0.95) 52%, rgba(255,255,255,0) 60%, rgba(255,255,255,0) 100%)',
            backgroundSize: '300% 100%',
            backgroundPosition: `${pos}% 0`,
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
          }}
        >
          {word.map((ch, i) => (
            <span key={i} style={{display: 'inline-block'}}>
              {ch}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
};
