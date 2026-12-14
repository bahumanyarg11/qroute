import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {C, DD, INTER, MONO, CL, EIO, EOUT, EIN, clamp01, fmt, fu, Kicker, Label, lerp, ramp, rgba, Sup, Title, tk, useSp, Vignette, LightStreak} from '../kit';
import {CamRig, CamSpec, camLerp, orbit, Stars, Floor} from '../three-kit';
import {LinkPill, Net3D, NetLabels, SceneAtmos, npos} from '../net';

export const PROBLEM_DUR = 780;
const T = {surge0: 70, surge1: 190, cut: 300, plan: 470, dive: 700};

const U = DD.net.util;
const P = DD.net.paths;
const mixU = (a: number[], b: number[], t: number) => a.map((v, i) => lerp(v, b[i], t));

const camAt = (f: number): CamSpec => {
  const a: CamSpec = {pos: [0, 26, 16], target: [0, 0, 0.5], fov: 40};
  const b = orbit([0.4, 0, -0.9], -0.12 + 0.0006 * f, 0.62, 15.6, 40);
  let cam = camLerp(a, b, ramp(f, 0, 95, Easing.out(Easing.cubic)));
  // push toward the NY–PA cut
  const ny = npos('NY');
  const pa = npos('PA');
  const mid: [number, number, number] = [(ny[0] + pa[0]) / 2, 0, (ny[2] + pa[2]) / 2];
  const near = orbit([mid[0] - 1.0, 0, mid[2] - 1.3], 0.3, 0.74, 11.2, 40);
  const push = ramp(f, T.cut - 26, T.cut + 6, EIO) * (1 - ramp(f, T.plan - 30, T.plan + 30, EIO));
  cam = camLerp(cam, near, push);
  // wide, network slides to the right for the combinatorics beat
  const wide = orbit([-6.4, 0, -0.4], 0.1 + 0.0004 * f, 0.8, 21, 40);
  cam = camLerp(cam, wide, ramp(f, T.plan - 10, T.plan + 50, EIO));
  // dive into NY for the match cut
  const nyp = npos('NY');
  const dive: CamSpec = {pos: [nyp[0] + 0.25, 0.9, nyp[2] + 0.9], target: [nyp[0], 0, nyp[2]], fov: 40};
  cam = camLerp(cam, dive, ramp(f, T.dive, PROBLEM_DUR, Easing.in(Easing.cubic)));
  // shake on the cut
  const sh = f >= T.cut ? Math.exp(-(f - T.cut) / 9) * 0.22 : 0;
  cam.pos = [cam.pos[0] + Math.sin(f * 2.1) * sh, cam.pos[1] + Math.cos(f * 2.7) * sh, cam.pos[2]];
  return cam;
};

const DIG = '1,237,940,039,285,380,274,899,124,224';

export const Problem: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const cam = camAt(f);

  const surge = ramp(f, T.surge0, T.surge1, EIO);
  const recon = ramp(f, T.cut + 4, T.cut + 34, EIO);
  let util = mixU(U.quiet, U.surge, surge);
  util = mixU(util, U.cut, recon);
  const paths = f < T.cut + 8 ? P.surge : P.cut;
  const reveal = ramp(f, 4, 80, EOUT);
  const fade = ramp(f, T.plan - 20, T.plan + 40) * 0.35;

  // counters
  const drop = lerp(0, DD.net.drop.surge, ramp(f, T.surge1 - 30, T.surge1 + 30, EOUT)) + (DD.net.drop.cut - DD.net.drop.surge) * ramp(f, T.cut + 8, T.cut + 46, EOUT);
  const over = f < T.cut + 20 ? (f > T.surge1 - 20 ? 1 : 0) : 2;
  const pLoss = sp(T.surge1 - 30, {damping: 200});
  const qLoss = ramp(f, T.plan - 20, T.plan, EIN);
  const hud = 1 - ramp(f, T.cut - 30, T.cut - 10) ;
  const traffic = 100 + 50 * surge;

  // combinatorics beat
  const pc = sp(T.plan + 40, {damping: 22, stiffness: 110});
  const qc = ramp(f, T.dive - 10, T.dive + 14, EIN);
  const digits = Math.floor(ramp(f, T.plan + 70, T.plan + 150, (t) => t) * DIG.length);

  const whiteOut = ramp(f, PROBLEM_DUR - 26, PROBLEM_DUR, Easing.in(Easing.quad));

  return (
    <AbsoluteFill style={{background: C.bg}}>
      <ThreeCanvas width={1920} height={1080} camera={{fov: 40, position: [0, 20, 16]}} gl={{antialias: true}}>
        <SceneAtmos fog={[16, 46]} />
        <CamRig cam={cam} />
        <Floor size={70} div={70} color="#1A2433" opacity={0.55} y={-0.25} />
        <Stars n={500} spread={[90, 24, 90]} center={[0, 6, 0]} size={0.16} opacity={0.55} />
        <Net3D util={util} paths={paths} reveal={reveal} cutAt={T.cut} packets={1 + 0.5 * surge} dim={fade} />
      </ThreeCanvas>
      <Vignette k={0.75} />
      <NetLabels cam={cam} opacity={ramp(f, 30, 70) * (1 - ramp(f, T.dive - 30, T.dive)) * (1 - fade)} />

      {/* link pills */}
      <LinkPill cam={cam} link="IL-PA" text={`IL–PA ${Math.round(util[DD.net.links.indexOf('IL-PA')] * 100)}%`} color={C.red} p={sp(T.surge1 - 24) * (1 - ramp(f, T.plan - 30, T.plan - 10))} />
      <LinkPill cam={cam} link="NJ-PA" text={`NJ–PA ${Math.round(util[DD.net.links.indexOf('NJ-PA')] * 100)}%`} color={C.red} p={sp(T.cut + 30) * (1 - ramp(f, T.plan - 30, T.plan - 10))} dy={52} />

      <Kicker num="01" text="THE PROBLEM" start={6} end={T.dive + 10} />
      <Title lines={[tk('Rush hour on a'), tk('real backbone.', C.cyan, true)]} start={14} end={T.surge1 - 16} size={80} y={140} />
      <div style={{position: 'absolute', left: 122, top: 340, fontFamily: MONO, fontSize: 24, color: C.sec, ...fu(sp(30, {damping: 200}), ramp(f, T.surge1 - 28, T.surge1 - 14))}}>
        NSFNET-14 · 14 nodes · 21 fibre links · {FLOWS_N} flows · {fmt(DD.net.total_gbps, 1)} Gbps at peak
      </div>

      <Title lines={[tk('Shortest path is load-blind.'), tk('Everyone takes the same road.', C.sec)]} start={T.surge1 - 8} end={T.cut - 10} size={66} y={140} />
      <Title lines={[[{w: 'Then'}, {w: 'a'}, {w: 'fibre', c: C.red, glow: true}, {w: 'is'}, {w: 'cut.'}]]} start={T.cut + 4} end={T.plan - 22} size={92} y={140} />
      <div
        style={{
          position: 'absolute',
          left: 124,
          top: 260,
          fontFamily: MONO,
          fontSize: 24,
          color: C.sec,
          ...fu(sp(T.cut + 30, {damping: 200}), ramp(f, T.plan - 34, T.plan - 20)),
        }}
      >
        OSPF re-converges on the next-shortest paths. NJ–PA overflows next.
      </div>

      {/* traffic gauge */}
      <div style={{position: 'absolute', left: 124, top: 900, ...fu(sp(T.surge0 - 10, {damping: 200}), 1 - hud)}}>
        <Label size={18}>Traffic</Label>
        <div style={{display: 'flex', alignItems: 'center', gap: 22, marginTop: 12}}>
          <div style={{width: 300, height: 10, borderRadius: 5, background: '#151B24', overflow: 'hidden'}}>
            <div style={{width: `${(traffic / 150) * 100}%`, height: '100%', background: `linear-gradient(90deg, ${C.blue}, ${traffic > 120 ? C.amber : C.cyan})`}} />
          </div>
          <span style={{fontFamily: MONO, fontSize: 34, fontWeight: 650, color: surge > 0.05 ? C.amber : C.text, fontVariantNumeric: 'tabular-nums'}}>
            {surge > 0.02 ? `+${Math.round(traffic - 100)}%` : 'normal'}
          </span>
        </div>
      </div>

      {/* utilisation legend */}
      <div style={{position: 'absolute', left: 560, top: 900, ...fu(sp(40, {damping: 200}), 1 - hud)}}>
        <Label size={18}>Link load</Label>
        <div style={{position: 'relative', width: 340, marginTop: 18}}>
          <div style={{height: 8, borderRadius: 4, background: 'linear-gradient(90deg,#2B3440 0%,#2EA043 33%,#D29922 67%,#DB6D28 86%,#F85149 100%)'}} />
          <div style={{display: 'flex', justifyContent: 'space-between', marginTop: 10, fontFamily: MONO, fontSize: 18, color: C.sec}}>
            <span>0%</span>
            <span>50%</span>
            <span>100%+</span>
          </div>
        </div>
      </div>

      {/* loss counter */}
      <div style={{position: 'absolute', right: 120, top: 92, textAlign: 'right', ...fu(pLoss, qLoss)}}>
        <Label color={C.red} size={20}>
          {f < T.cut ? 'Dropped by shortest path' : 'Fibre NY–PA down · dropped'}
        </Label>
        <div style={{marginTop: 10, display: 'flex', alignItems: 'baseline', justifyContent: 'flex-end', gap: 14}}>
          <span style={{fontFamily: MONO, fontSize: 112, fontWeight: 650, letterSpacing: '-0.04em', color: C.red, lineHeight: 1, textShadow: `0 0 40px ${rgba(C.red, 0.45)}`, fontVariantNumeric: 'tabular-nums'}}>
            {drop.toFixed(2)}
          </span>
          <span style={{fontFamily: MONO, fontSize: 36, color: C.sec}}>Gbps</span>
        </div>
        <div style={{marginTop: 8, fontFamily: MONO, fontSize: 22, color: C.sec}}>
          {over} overloaded link{over === 1 ? '' : 's'} · peak {Math.round(Math.max(...util) * 100)}%
        </div>
      </div>

      {/* combinatorics */}
      <div style={{position: 'absolute', left: 120, top: 150, width: 860, ...fu(pc, qc, 40, 14)}}>
        <div style={{fontFamily: INTER, fontSize: 66, fontWeight: 650, letterSpacing: '-0.035em', lineHeight: 1.08, color: C.text}}>
          Why not just
          <br />
          re-plan every flow?
        </div>
        <div style={{marginTop: 46, fontFamily: MONO, fontSize: 30, color: C.sec, lineHeight: 1.5}}>
          30 flows × 8 candidate paths each
        </div>
        <div style={{marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 22}}>
          <span style={{fontFamily: MONO, fontSize: 120, fontWeight: 700, letterSpacing: '-0.04em', color: C.cyan, textShadow: `0 0 40px ${rgba(C.cyan, 0.4)}`}}>
            8<Sup n="30" />
          </span>
          <span style={{fontFamily: MONO, fontSize: 52, color: C.text}}>
            ≈ 10<Sup n="27" /> plans
          </span>
        </div>
        <div style={{marginTop: 18, fontFamily: MONO, fontSize: 25, color: C.dim, letterSpacing: '0.02em', minHeight: 32}}>
          {DIG.slice(0, digits)}
          <span style={{opacity: digits < DIG.length && f % 14 < 7 ? 1 : 0, color: C.cyan}}>▍</span>
        </div>
        <div style={{marginTop: 34, fontFamily: INTER, fontSize: 32, fontWeight: 500, color: C.text, lineHeight: 1.35, ...fu(sp(T.plan + 150, {damping: 200}))}}>
          Every choice shifts load onto every other link.
          <br />
          <span style={{color: C.sec}}>Too many to check. Too coupled to guess.</span>
        </div>
      </div>

      <LightStreak at={T.plan + 34} dur={40} />
      <AbsoluteFill style={{background: '#EAF6FF', opacity: whiteOut * 0.92, pointerEvents: 'none'}} />
    </AbsoluteFill>
  );
};

const FLOWS_N = DD.net.flows.length;
