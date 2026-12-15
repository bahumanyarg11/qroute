import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {C, INTER, MONO, CL, EIO, EOUT, EIN, ramp, lerp, clamp01, hash, useSp, mixHex, rgba, utilColor} from '../Film';
import raw from './demo_data.json';

export {C, INTER, MONO, CL, EIO, EOUT, EIN, ramp, lerp, clamp01, hash, useSp, mixHex, rgba, utilColor};

// Every number in the film comes from this file (written by scripts/demo_data.py from the real solvers).
export const DD: any = raw;

export const W = 1920;
export const H = 1080;

/** Fade/slide/blur in on p (0→1) and out on q (0→1). */
export const fu = (p: number, q = 0, dy = 28, blur = 10) => ({
  opacity: clamp01(p) * (1 - clamp01(q)),
  transform: `translateY(${(1 - p) * dy - q * dy * 0.6}px)`,
  filter: `blur(${Math.max(0, (1 - p) * blur + q * blur * 0.8)}px)`,
});

export const Sup: React.FC<{n: React.ReactNode}> = ({n}) => (
  <span style={{fontSize: '0.58em', position: 'relative', top: '-0.72em', marginLeft: '0.04em', letterSpacing: '-0.01em'}}>{n}</span>
);
export const Sub: React.FC<{n: React.ReactNode}> = ({n}) => (
  <span style={{fontSize: '0.62em', position: 'relative', top: '0.28em', marginLeft: '0.02em'}}>{n}</span>
);

/* ───────────── chapter kicker ───────────── */
export const Kicker: React.FC<{num: string; text: string; start?: number; end?: number; x?: number; y?: number; color?: string}> = ({
  num,
  text,
  start = 4,
  end = 99999,
  x = 120,
  y = 92,
  color = C.cyan,
}) => {
  const f = useCurrentFrame();
  const sp = useSp();
  const p = sp(start, {damping: 200, stiffness: 110});
  const line = ramp(f, start + 2, start + 22, EOUT);
  const q = ramp(f, end - 12, end, EIN);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        fontFamily: MONO,
        fontSize: 22,
        fontWeight: 600,
        letterSpacing: '0.18em',
        color: '#AEB6C2',
        opacity: clamp01(p) * (1 - q),
        transform: `translateX(${(1 - p) * -24}px)`,
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{color}}>{num}</span>
      <span style={{width: 44 * line, height: 2, background: color, display: 'inline-block', opacity: 0.8}} />
      <span>{text}</span>
    </div>
  );
};

/* ───────────── kinetic title (per-word springs) ───────────── */
export type Tk = {w: React.ReactNode; c?: string; glow?: boolean};
export const tk = (s: string, c?: string, glow?: boolean): Tk[] => s.split(' ').map((w) => ({w, c, glow}));

export const Title: React.FC<{
  lines: Tk[][];
  start: number;
  end?: number;
  size?: number;
  x?: number;
  y?: number;
  align?: 'left' | 'center' | 'right';
  weight?: number;
  stagger?: number;
  width?: number;
  lh?: number;
}> = ({lines, start, end = 99999, size = 84, x = 120, y = 150, align = 'left', weight = 650, stagger = 3, width, lh = 1.06}) => {
  const f = useCurrentFrame();
  const sp = useSp();
  if (f < start - 1 || f > end + 30) return null;
  let idx = 0;
  const pos: React.CSSProperties =
    align === 'center' ? {left: 0, right: 0, textAlign: 'center'} : align === 'right' ? {right: x, textAlign: 'right'} : {left: x, width};
  return (
    <div
      style={{
        position: 'absolute',
        top: y,
        ...pos,
        fontFamily: INTER,
        fontWeight: weight,
        fontSize: size,
        letterSpacing: '-0.035em',
        lineHeight: lh,
        color: C.text,
      }}
    >
      {lines.map((line, li) => (
        <div key={li} style={{whiteSpace: 'nowrap'}}>
          {line.map((t, wi) => {
            const i = idx++;
            const p = sp(start + i * stagger, {damping: 19, stiffness: 120, mass: 0.8});
            const q = interpolate(f, [end - 14 + i * 1.2, end + i * 1.2], [0, 1], {...CL, easing: EIN});
            const col = t.c ?? C.text;
            return (
              <span
                key={wi}
                style={{
                  display: 'inline-block',
                  marginRight: wi < line.length - 1 ? '0.24em' : 0,
                  color: col,
                  opacity: clamp01(p) * (1 - q),
                  transform: `translateY(${(1 - p) * 0.5 * size - q * 0.25 * size}px) rotateX(${(1 - clamp01(p)) * 50}deg)`,
                  filter: `blur(${Math.max(0, (1 - p) * 14 + q * 12)}px)`,
                  textShadow: t.glow ? `0 0 28px ${rgba(col.startsWith('#') ? col : C.cyan, 0.55)}` : undefined,
                }}
              >
                {t.w}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

/* ───────────── simple text block with fade ───────────── */
export const Txt: React.FC<{
  start: number;
  end?: number;
  x?: number;
  y: number;
  size?: number;
  color?: string;
  font?: string;
  weight?: number;
  align?: 'left' | 'center' | 'right';
  width?: number;
  ls?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({start, end = 99999, x = 120, y, size = 30, color = C.sec, font = INTER, weight = 500, align = 'left', width, ls = '-0.01em', children, style}) => {
  const f = useCurrentFrame();
  const sp = useSp();
  if (f < start - 1 || f > end + 20) return null;
  const p = sp(start, {damping: 200, stiffness: 100});
  const q = ramp(f, end - 12, end, EIN);
  const pos: React.CSSProperties =
    align === 'center' ? {left: 0, right: 0, textAlign: 'center'} : align === 'right' ? {right: x, textAlign: 'right'} : {left: x, width};
  return (
    <div
      style={{
        position: 'absolute',
        top: y,
        ...pos,
        fontFamily: font,
        fontSize: size,
        fontWeight: weight,
        color,
        letterSpacing: ls,
        lineHeight: 1.35,
        ...fu(p, q, 22, 8),
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/* ───────────── light-sweep text (gradient clipped to glyphs) ───────────── */
export const SweepText: React.FC<{t: number; base?: string; hi?: string; children: React.ReactNode; style?: React.CSSProperties}> = ({
  t,
  base = C.text,
  hi = '#FFFFFF',
  children,
  style,
}) => {
  // t: 0 → 1 moves the highlight band from left of the text to its right
  const pos = lerp(130, -30, clamp01(t));
  return (
    <span
      style={{
        backgroundImage: `linear-gradient(100deg, ${base} 0%, ${base} 42%, ${hi} 50%, ${base} 58%, ${base} 100%)`,
        backgroundSize: '300% 100%',
        backgroundPosition: `${pos}% 0`,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        ...style,
      }}
    >
      {children}
    </span>
  );
};

/* ───────────── full-frame diagonal light streak ───────────── */
export const LightStreak: React.FC<{at: number; dur?: number; color?: string; strength?: number; angle?: number}> = ({
  at,
  dur = 34,
  color = '#BFE9FF',
  strength = 0.16,
  angle = 18,
}) => {
  const f = useCurrentFrame();
  const t = (f - at) / dur;
  if (t < 0 || t > 1) return null;
  const x = lerp(-900, 2820, EIO(t));
  return (
    <AbsoluteFill style={{pointerEvents: 'none', mixBlendMode: 'screen', overflow: 'hidden'}}>
      <div
        style={{
          position: 'absolute',
          top: -400,
          left: x,
          width: 420,
          height: 1880,
          transform: `rotate(${angle}deg)`,
          background: `linear-gradient(90deg, transparent, ${rgba(color, strength * 0.5)} 35%, ${rgba(color, strength)} 50%, ${rgba(color, strength * 0.5)} 65%, transparent)`,
          filter: 'blur(18px)',
        }}
      />
    </AbsoluteFill>
  );
};

/* ───────────── numbers ───────────── */
export const fmt = (v: number, d = 0) =>
  v.toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});

export const Num: React.FC<{v: number; d?: number; style?: React.CSSProperties}> = ({v, d = 0, style}) => (
  <span style={{fontVariantNumeric: 'tabular-nums', ...style}}>{fmt(v, d)}</span>
);

/* ───────────── particle dust (2D, cheap) ───────────── */
export const Dust: React.FC<{n?: number; seed?: number; color?: string; alpha?: number; speed?: number; size?: number}> = ({
  n = 90,
  seed = 1,
  color = '#8FB8FF',
  alpha = 0.5,
  speed = 1,
  size = 1,
}) => {
  const f = useCurrentFrame();
  const dots: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const h1 = hash(i * 7.1 + seed * 13.3);
    const h2 = hash(i * 3.7 + seed * 5.9);
    const h3 = hash(i * 11.3 + seed * 2.1);
    const depth = 0.3 + 0.7 * h3;
    const x = (((h1 * W + f * speed * (0.25 + depth * 0.9)) % (W + 40)) + W + 40) % (W + 40) - 20;
    const y = h2 * H + Math.sin(f * 0.012 * speed + i) * 14 * depth;
    const tw = 0.45 + 0.55 * Math.sin(f * 0.05 + i * 1.7) ** 2;
    dots.push(<circle key={i} cx={x} cy={y} r={(0.7 + depth * 1.8) * size} fill={color} opacity={alpha * depth * tw} />);
  }
  return (
    <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, pointerEvents: 'none'}}>
      {dots}
    </svg>
  );
};

/* ───────────── backgrounds ───────────── */
export const Bg: React.FC<{tint?: string; glowX?: number; glowY?: number; glow?: number; grid?: boolean}> = ({
  tint = C.blue,
  glowX = 50,
  glowY = 40,
  glow = 0.12,
  grid = true,
}) => {
  const f = useCurrentFrame();
  const drift = (f / 600) * 16;
  return (
    <>
      <AbsoluteFill
        style={{
          backgroundColor: C.bg,
          backgroundImage: grid ? 'radial-gradient(rgba(255,255,255,0.045) 1.3px, transparent 1.6px)' : undefined,
          backgroundSize: '32px 32px',
          backgroundPosition: `${16 - drift}px ${16 - drift * 0.5}px`,
        }}
      />
      <AbsoluteFill style={{background: `radial-gradient(ellipse 60% 55% at ${glowX}% ${glowY}%, ${rgba(tint, glow)} 0%, rgba(7,8,11,0) 70%)`}} />
    </>
  );
};

export const Vignette: React.FC<{k?: number}> = ({k = 0.8}) => (
  <AbsoluteFill
    style={{pointerEvents: 'none', background: `radial-gradient(ellipse 80% 75% at 50% 50%, rgba(4,5,7,0) 55%, rgba(4,5,7,${k}) 100%)`}}
  />
);

/* ───────────── glass card ───────────── */
export const Card: React.FC<{
  x: number;
  y: number;
  w: number;
  h?: number;
  p?: number;
  q?: number;
  accent?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
  pad?: number;
}> = ({x, y, w, h, p = 1, q = 0, accent = C.blue, children, style, pad = 28}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      width: w,
      height: h,
      boxSizing: 'border-box',
      padding: pad,
      borderRadius: 20,
      background: 'linear-gradient(180deg, rgba(22,27,36,0.82), rgba(11,14,19,0.88))',
      border: `1px solid ${rgba(accent, 0.28)}`,
      boxShadow: `0 0 0 1px rgba(255,255,255,0.03) inset, 0 20px 60px rgba(0,0,0,0.45), 0 0 40px ${rgba(accent, 0.08)}`,
      ...fu(p, q, 30, 10),
      ...style,
    }}
  >
    {children}
  </div>
);

export const Label: React.FC<{children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties}> = ({
  children,
  color = C.sec,
  size = 18,
  style,
}) => (
  <div style={{fontFamily: MONO, fontSize: size, fontWeight: 600, letterSpacing: '0.16em', color, textTransform: 'uppercase', ...style}}>
    {children}
  </div>
);

/* ───────────── big stat ───────────── */
export const Stat: React.FC<{
  x: number;
  y: number;
  p: number;
  q?: number;
  big: React.ReactNode;
  unit?: string;
  label: string;
  sub?: React.ReactNode;
  color?: string;
  size?: number;
  width?: number;
}> = ({x, y, p, q = 0, big, unit, label, sub, color = C.cyan, size = 132, width = 520}) => (
  <div style={{position: 'absolute', left: x, top: y, width, ...fu(p, q, 34, 12)}}>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 12, fontFamily: MONO, whiteSpace: 'nowrap'}}>
      <span
        style={{fontSize: size, fontWeight: 650, letterSpacing: '-0.05em', lineHeight: 1, color, textShadow: `0 0 40px ${rgba(color, 0.35)}`}}
      >
        {big}
      </span>
      {unit ? <span style={{fontSize: size * 0.4, fontWeight: 500, color: C.sec, letterSpacing: '-0.02em'}}>{unit}</span> : null}
    </div>
    <div style={{marginTop: 16, fontFamily: INTER, fontSize: 32, fontWeight: 600, color: C.text, letterSpacing: '-0.015em'}}>{label}</div>
    {sub ? <div style={{marginTop: 10, fontFamily: MONO, fontSize: 21, color: C.sec}}>{sub}</div> : null}
  </div>
);

/* ───────────── strike-through comparison ───────────── */
export const Was: React.FC<{children: React.ReactNode; t: number; color?: string}> = ({children, t, color = C.red}) => (
  <span style={{position: 'relative', whiteSpace: 'nowrap', color: rgba(color, 0.9)}}>
    {children}
    <span
      style={{
        position: 'absolute',
        left: -4,
        right: -4,
        top: '52%',
        height: 3,
        background: rgba(color, 0.95),
        transformOrigin: 'left',
        transform: `scaleX(${clamp01(t)})`,
      }}
    />
  </span>
);

/* ───────────── progress helpers ───────────── */
export const seg = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
export const pulse = (f: number, period = 40) => 0.5 + 0.5 * Math.sin((f / period) * Math.PI * 2);
export const polyLen = (pts: number[][]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
export const pathD = (pts: number[][]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
