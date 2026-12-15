import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {C, DD, INTER, MONO, EIO, EOUT, EIN, clamp01, fu, ramp, rgba, useSp, Vignette, LightStreak, Dust} from '../kit';
import {CamRig, orbit, shiftCam, Stars} from '../three-kit';
import {Net3D, SceneAtmos} from '../net';
import {QMark, Wordmark} from '../logo';
import summary from '../../../../app/data/cases_summary.json';

export const CLOSE_DUR = 371;
const N = DD.net;
const LOGO = 168;

// The closing numbers are the site's headline results: classical baseline vs the Q-Route average over 10 seeded runs
// (app/data/cases_summary.json, written by ../cases_bench.py), so the film and the website always agree.
const SUM = summary as unknown as {_meta: {runs: number}} & Record<'network' | 'fleet' | 'roster', {classical: number; qiea: number; extra: Record<string, number>}>;
const RUNS = SUM._meta.runs;
const one = (v: number) => v.toFixed(1);
const RESULTS: {label: string; was: string; now: string; sub: string; at: number}[] = [
  {label: 'Peak link load', was: `${SUM.network.classical}%`, now: `${Math.round(SUM.network.qiea)}%`,
    sub: `Network · +50% surge and a fibre cut · no packet lost in ${SUM.network.extra.lossless_runs} of ${RUNS} runs`, at: 16},
  {label: 'Late deliveries', was: `${SUM.fleet.classical}`, now: one(SUM.fleet.qiea), sub: `Fleet · 12 Bengaluru stops · average of ${RUNS} runs`, at: 52},
  {label: 'Broken rules', was: `${SUM.roster.classical}`, now: one(SUM.roster.qiea), sub: `Roster · 6 nurses × 7 days · average of ${RUNS} runs`, at: 88},
];

export const Close: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const push = ramp(f, 0, LOGO + 40, EIO);
  const cam = shiftCam(orbit([0, 0, -0.6], -0.62 + 0.0022 * f, 0.62 - 0.14 * push, 24 - 4 * push, 40), -6.2 * (1 - ramp(f, LOGO - 30, LOGO + 20, EIO)), 0.6 * (1 - ramp(f, LOGO - 30, LOGO + 20, EIO)));
  const dim = 0.9 * ramp(f, LOGO - 24, LOGO + 10, EIO);
  const qZ = ramp(f, LOGO - 26, LOGO - 6, EIN);
  const logoP = sp(LOGO + 30, {damping: 200});
  const out = ramp(f, CLOSE_DUR - 26, CLOSE_DUR - 2, EIO);

  return (
    <AbsoluteFill style={{background: C.bg}}>
      <ThreeCanvas width={1920} height={1080} camera={{fov: 40, position: [0, 12, 14]}} gl={{antialias: true}}>
        <SceneAtmos fog={[14, 40]} />
        <CamRig cam={cam} />
        <Stars n={700} spread={[90, 40, 90]} center={[0, 4, -10]} size={0.14} opacity={0.5} drift={0.0012} />
        <Net3D util={N.util.qroute} paths={N.paths.qroute} reveal={1} tint={1} packets={1.2} packetColor="#BFF6FF" dim={dim} nodeGlow={1.2} />
      </ThreeCanvas>
      <Dust n={60} seed={17} alpha={0.3} />
      <Vignette k={0.75} />

      {/* the three results: classical -> Q-Route */}
      <div style={{position: 'absolute', left: 120, top: 250}}>
        {RESULTS.map((z, i) => {
          const p = sp(z.at, {damping: 18, stiffness: 120});
          const line = ramp(f, z.at + 4, z.at + 24, EOUT);
          const arrow = ramp(f, z.at + 8, z.at + 22, EOUT);
          return (
            <div key={i} style={{marginBottom: 46, ...fu(p, qZ, 40, 14)}}>
              <div style={{fontFamily: INTER, fontSize: 76, fontWeight: 720, letterSpacing: '-0.04em', color: C.text, lineHeight: 1.04, whiteSpace: 'nowrap', display: 'flex', alignItems: 'baseline', gap: 22}}>
                <span>{z.label}</span>
                <span style={{color: C.faint, fontWeight: 600, textDecoration: 'line-through', textDecorationThickness: 4, textDecorationColor: rgba(C.red, 0.7 * arrow)}}>{z.was}</span>
                <span style={{color: C.sec, fontWeight: 500, opacity: arrow, transform: `translateX(${-14 * (1 - arrow)}px)`, display: 'inline-block'}}>→</span>
                <span style={{color: C.cyan, textShadow: `0 0 36px ${rgba(C.cyan, 0.5)}`, opacity: arrow, fontVariantNumeric: 'tabular-nums'}}>{z.now}</span>
              </div>
              <div style={{display: 'flex', alignItems: 'center', gap: 14, marginTop: 10}}>
                <span style={{width: 40 * line, height: 2, background: C.cyan, display: 'inline-block'}} />
                <span style={{fontFamily: MONO, fontSize: 21, color: C.sec, letterSpacing: '0.04em', whiteSpace: 'nowrap'}}>{z.sub}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* sign-off */}
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: f >= LOGO - 2 ? 1 : 0}}>
        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', transform: 'translateY(-40px)'}}>
          <div style={{fontFamily: MONO, fontSize: 26, fontWeight: 600, letterSpacing: '0.34em', color: C.sec, marginBottom: 34, ...fu(sp(LOGO + 4, {damping: 200}))}}>
            TEAM <span style={{color: C.cyan}}>REZERO</span>
          </div>
          <div style={{display: 'flex', alignItems: 'center', gap: 30}}>
            <QMark size={120} start={LOGO} />
            <Wordmark start={LOGO + 2} size={160} sweep={ramp(f, LOGO + 34, LOGO + 74, EIO)} />
          </div>
          <div style={{marginTop: 30, fontFamily: INTER, fontSize: 36, fontWeight: 520, color: '#C9D1DC', ...fu(logoP)}}>Quantum-inspired network routing</div>
          <div style={{marginTop: 54, fontFamily: INTER, fontSize: 34, fontWeight: 620, color: C.text, letterSpacing: '-0.01em', whiteSpace: 'nowrap', ...fu(sp(LOGO + 52, {damping: 200}))}}>
            Bahumanya R G <span style={{color: C.faint, margin: '0 18px'}}>·</span> Harshith V M
          </div>
          <div style={{marginTop: 14, fontFamily: INTER, fontSize: 27, color: C.sec, whiteSpace: 'nowrap', ...fu(sp(LOGO + 62, {damping: 200}))}}>
            RV College of Engineering, Bengaluru <span style={{color: C.faint, margin: '0 14px'}}>·</span> Infosys Hack-AI-Thon 2026 <span style={{color: C.faint, margin: '0 14px'}}>·</span> ET-08
          </div>
          <div
            style={{
              marginTop: 42,
              padding: '14px 34px',
              borderRadius: 40,
              border: `1.5px solid ${rgba(C.cyan, 0.55)}`,
              background: rgba(C.cyan, 0.08),
              boxShadow: `0 0 40px ${rgba(C.cyan, 0.25)}`,
              fontFamily: MONO,
              fontSize: 34,
              fontWeight: 700,
              color: C.cyan,
              letterSpacing: '0.02em',
              ...fu(sp(LOGO + 76, {damping: 16, stiffness: 120})),
            }}
          >
            qroute-phi.vercel.app
          </div>
        </div>
      </AbsoluteFill>
      <LightStreak at={LOGO + 40} dur={44} strength={0.12} />
      <AbsoluteFill style={{background: '#000', opacity: out, pointerEvents: 'none'}} />
    </AbsoluteFill>
  );
};
