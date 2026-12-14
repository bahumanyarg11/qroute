import React from 'react';
import {AbsoluteFill} from 'remotion';
import type {TransitionPresentation, TransitionPresentationComponentProps} from '@remotion/transitions';
import {clamp01, lerp, rgba} from './kit';

const E = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* Zoom through: the old scene rushes toward the camera and blurs out; the new one settles in from slightly behind. */
type ZP = Record<string, never>;
const ZoomThrough: React.FC<TransitionPresentationComponentProps<ZP>> = ({children, presentationDirection, presentationProgress}) => {
  const t = E(presentationProgress);
  if (presentationDirection === 'exiting') {
    return (
      <AbsoluteFill style={{transform: `scale(${1 + 0.35 * t})`, filter: `blur(${14 * t}px)`, opacity: 1 - t}}>{children}</AbsoluteFill>
    );
  }
  return <AbsoluteFill style={{transform: `scale(${0.88 + 0.12 * t})`, filter: `blur(${10 * (1 - t)}px)`, opacity: t}}>{children}</AbsoluteFill>;
};
export const zoomThrough = (): TransitionPresentation<ZP> => ({component: ZoomThrough, props: {}});

/* Light sweep: a glowing diagonal edge wipes the new scene in. */
type LP = {color: string; angle: number};
const LightSweep: React.FC<TransitionPresentationComponentProps<LP>> = ({children, presentationDirection, presentationProgress, passedProps}) => {
  const t = E(presentationProgress);
  const {color, angle} = passedProps;
  if (presentationDirection === 'exiting') {
    return <AbsoluteFill style={{filter: `brightness(${1 - 0.35 * t})`}}>{children}</AbsoluteFill>;
  }
  // edge position along the diagonal, in % of the gradient box
  const e = lerp(-20, 120, t);
  const mask = `linear-gradient(${angle}deg, black ${e - 6}%, rgba(0,0,0,0.6) ${e - 2}%, transparent ${e + 2}%)`;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{WebkitMaskImage: mask, maskImage: mask}}>{children}</AbsoluteFill>
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          mixBlendMode: 'screen',
          background: `linear-gradient(${angle}deg, transparent ${e - 9}%, ${rgba(color, 0.0)} ${e - 6}%, ${rgba(color, 0.55)} ${e - 1}%, rgba(255,255,255,0.85) ${e}%, ${rgba(color, 0.4)} ${e + 1.5}%, transparent ${e + 5}%)`,
          opacity: Math.sin(Math.PI * clamp01(presentationProgress)),
          filter: 'blur(6px)',
        }}
      />
    </AbsoluteFill>
  );
};
export const lightSweep = (color = '#38E8FF', angle = 105): TransitionPresentation<LP> => ({component: LightSweep, props: {color, angle}});

/* Shutter: the new scene arrives in staggered horizontal blinds. */
type SP = {n: number};
const Shutter: React.FC<TransitionPresentationComponentProps<SP>> = ({children, presentationDirection, presentationProgress, passedProps}) => {
  if (presentationDirection === 'exiting') {
    const t = E(presentationProgress);
    return <AbsoluteFill style={{transform: `scale(${1 - 0.04 * t})`, opacity: 1 - 0.6 * t}}>{children}</AbsoluteFill>;
  }
  const n = passedProps.n;
  const h = 100 / n;
  const polys: string[] = [];
  for (let i = 0; i < n; i++) {
    const local = clamp01((presentationProgress - (i / n) * 0.45) / 0.55);
    const w = E(local) * 100;
    const y0 = i * h;
    const y1 = (i + 1) * h + 0.05;
    // alternate direction per blind
    if (i % 2 === 0) polys.push(`0% ${y0}%, ${w}% ${y0}%, ${w}% ${y1}%, 0% ${y1}%`);
    else polys.push(`${100 - w}% ${y0}%, 100% ${y0}%, 100% ${y1}%, ${100 - w}% ${y1}%`);
  }
  // CSS clip-path accepts a single path(); build one combined path string instead
  const d = polys
    .map((p) =>
      p
        .split(', ')
        .map((pt, k) => {
          const [x, y] = pt.split(' ').map((v) => parseFloat(v));
          return `${k ? 'L' : 'M'}${((x / 100) * 1920).toFixed(1)},${((y / 100) * 1080).toFixed(1)}`;
        })
        .join(' ') + ' Z',
    )
    .join(' ');
  return <AbsoluteFill style={{clipPath: `path('${d}')`}}>{children}</AbsoluteFill>;
};
export const shutter = (n = 8): TransitionPresentation<SP> => ({component: Shutter, props: {n}});

/* Flash: a bright bloom between two scenes (used for the white-out match cut). */
type FP = {color: string};
const Flash: React.FC<TransitionPresentationComponentProps<FP>> = ({children, presentationDirection, presentationProgress, passedProps}) => {
  const t = presentationProgress;
  if (presentationDirection === 'exiting') {
    return (
      <AbsoluteFill>
        {children}
        <AbsoluteFill style={{background: passedProps.color, opacity: clamp01(t * 2) * 0.95}} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{opacity: clamp01((t - 0.35) / 0.3)}}>
      {children}
      <AbsoluteFill style={{background: passedProps.color, opacity: 0.95 * (1 - clamp01((t - 0.35) / 0.65))}} />
    </AbsoluteFill>
  );
};
export const flash = (color = '#EAF6FF'): TransitionPresentation<FP> => ({component: Flash, props: {color}});
