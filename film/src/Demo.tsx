import React from 'react';
import {AbsoluteFill} from 'remotion';
import {TransitionSeries, linearTiming, springTiming} from '@remotion/transitions';
import {fade} from '@remotion/transitions/fade';
import {slide} from '@remotion/transitions/slide';
import {wipe} from '@remotion/transitions/wipe';
import {flip} from '@remotion/transitions/flip';
import {iris} from '@remotion/transitions/iris';
import {cube} from '@remotion/transitions/cube';
import {clockWipe} from '@remotion/transitions/clock-wipe';
import {C} from './Film';
import {Open, OPEN_DUR} from './demo/scenes/Open';
import {Problem, PROBLEM_DUR} from './demo/scenes/Problem';
import {QBit, QBIT_DUR} from './demo/scenes/QBit';
import {Swarm, SWARM_DUR} from './demo/scenes/Swarm';
import {Race, RACE_DUR} from './demo/scenes/Race';
import {Intent, INTENT_DUR} from './demo/scenes/Intent';
import {Bridge, BRIDGE_DUR} from './demo/scenes/Bridge';
import {Fleet, FLEET_DUR} from './demo/scenes/Fleet';
import {Protein, PROTEIN_DUR} from './demo/scenes/Protein';
import {Drug, DRUG_DUR} from './demo/scenes/Drug';
import {Roster, ROSTER_DUR} from './demo/scenes/Roster';
import {Scale, SCALE_DUR} from './demo/scenes/Scale';
import {Close, CLOSE_DUR} from './demo/scenes/Close';
import {zoomThrough, flash, lightSweep, shutter} from './demo/transitions';

/*
 * Q-Route · 3-minute demo film (1920×1080, 30 fps, 5,400 frames).
 * Every number on screen is read from src/demo/demo_data.json, written by scripts/demo_data.py from the real solvers.
 */

const W = 1920;
const H = 1080;
const lin = (n: number) => linearTiming({durationInFrames: n});
const spr = (n: number) => springTiming({config: {damping: 200}, durationInFrames: n});

type Step = {id: string; dur: number; el: React.ReactNode; tr?: {p: any; t: any; n: number}};

const STEPS: Step[] = [
  {id: 'open', dur: OPEN_DUR, el: <Open />, tr: {p: zoomThrough(), t: lin(24), n: 24}},
  {id: 'problem', dur: PROBLEM_DUR, el: <Problem />, tr: {p: flash(), t: lin(26), n: 26}},
  {id: 'qbit', dur: QBIT_DUR, el: <QBit />, tr: {p: slide({direction: 'from-right'}), t: spr(24), n: 24}},
  {id: 'swarm', dur: SWARM_DUR, el: <Swarm />, tr: {p: lightSweep(), t: lin(26), n: 26}},
  {id: 'race', dur: RACE_DUR, el: <Race />, tr: {p: flip({direction: 'from-right', perspective: 2400}), t: spr(30), n: 30}},
  {id: 'intent', dur: INTENT_DUR, el: <Intent />, tr: {p: wipe({direction: 'from-left'}), t: lin(20), n: 20}},
  {id: 'bridge', dur: BRIDGE_DUR, el: <Bridge />, tr: {p: iris({width: W, height: H}), t: lin(24), n: 24}},
  {id: 'fleet', dur: FLEET_DUR, el: <Fleet />, tr: {p: cube({direction: 'from-right', perspective: 2600}), t: spr(30), n: 30}},
  {id: 'protein', dur: PROTEIN_DUR, el: <Protein />, tr: {p: clockWipe({width: W, height: H}), t: lin(26), n: 26}},
  {id: 'drug', dur: DRUG_DUR, el: <Drug />, tr: {p: slide({direction: 'from-bottom'}), t: spr(22), n: 22}},
  {id: 'roster', dur: ROSTER_DUR, el: <Roster />, tr: {p: shutter(9), t: lin(26), n: 26}},
  {id: 'scale', dur: SCALE_DUR, el: <Scale />, tr: {p: fade(), t: lin(30), n: 30}},
  {id: 'close', dur: CLOSE_DUR, el: <Close />},
];

export const DEMO_FRAMES = STEPS.reduce((s, x) => s + x.dur - (x.tr?.n ?? 0), 0);

/** Global start frame of each scene (for stills, narration and the PR's timestamps). */
export const DEMO_STARTS: Record<string, number> = (() => {
  const out: Record<string, number> = {};
  let t = 0;
  for (const s of STEPS) {
    out[s.id] = t;
    t += s.dur - (s.tr?.n ?? 0);
  }
  return out;
})();

export const QRouteDemo: React.FC = () => (
  <AbsoluteFill style={{backgroundColor: C.bg}}>
    <TransitionSeries>
      {STEPS.flatMap((s) => {
        const seq = (
          <TransitionSeries.Sequence key={s.id} durationInFrames={s.dur} name={s.id}>
            {s.el}
          </TransitionSeries.Sequence>
        );
        return s.tr ? [seq, <TransitionSeries.Transition key={s.id + '-tr'} presentation={s.tr.p} timing={s.tr.t} />] : [seq];
      })}
    </TransitionSeries>
  </AbsoluteFill>
);
