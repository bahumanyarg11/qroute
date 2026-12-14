import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {C, DD, INTER, MONO, CL, EIO, EOUT, EIN, clamp01, fu, hash, lerp, mixHex, ramp, rgba, Title, tk, useSp, Vignette, Dust, LightStreak} from '../kit';
import {CamRig, CamSpec, camLerp, CurveTube, Glow, Points, Rod, Stars, V3} from '../three-kit';
import {QMark, Wordmark} from '../logo';

export const OPEN_DUR = 390;
const CUT = 56;
const REROUTE = 236;
const LOGO = 300;

const FIBRES: {y: number; z: number; c: string; o: number}[] = [
  {y: 0, z: 0, c: '#CFE6FF', o: 1},
  {y: 0.95, z: -1.6, c: '#4C8DFF', o: 0.55},
  {y: -0.85, z: -2.7, c: '#4C8DFF', o: 0.45},
  {y: 1.8, z: -4.2, c: '#38E8FF', o: 0.35},
  {y: -1.7, z: -5.6, c: '#4C8DFF', o: 0.3},
  {y: 0.4, z: -7.4, c: '#38E8FF', o: 0.25},
  {y: 2.6, z: -9.5, c: '#4C8DFF', o: 0.2},
  {y: -2.8, z: -11, c: '#4C8DFF', o: 0.18},
];

const camAt = (f: number): CamSpec => {
  const a: CamSpec = {pos: [-4.2, 0.9, 4.6], target: [0.6, -0.15, -0.8], fov: 38};
  const b: CamSpec = {pos: [-1.6, 0.75, 4.3], target: [0.4, -0.2, -0.8], fov: 38};
  let cam = camLerp(a, b, ramp(f, 0, LOGO, Easing.inOut(Easing.sin)));
  const c: CamSpec = {pos: [0.2, 2.6, 9.5], target: [0, 0.6, -2], fov: 40};
  cam = camLerp(cam, c, ramp(f, LOGO - 20, OPEN_DUR, EIO));
  const sh = f >= CUT ? Math.exp(-(f - CUT) / 8) * 0.12 : 0;
  cam.pos = [cam.pos[0] + Math.sin(f * 2.3) * sh, cam.pos[1] + Math.cos(f * 3.1) * sh, cam.pos[2]];
  return cam;
};

// detour arc around the break (Q-Route re-plan)
const ARC: V3[] = [
  [-3.2, 0, 0],
  [-2.2, 0.36, 0.1],
  [-1, 0.72, 0.2],
  [0, 0.84, 0.22],
  [1, 0.72, 0.2],
  [2.2, 0.36, 0.1],
  [3.2, 0, 0],
];
const arcAt = (t: number): V3 => {
  const n = ARC.length - 1;
  const x = Math.min(n - 1e-6, Math.max(0, t * n));
  const i = Math.floor(x);
  const k = x - i;
  const a = ARC[i];
  const b = ARC[i + 1];
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
};

export const Open: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const cam = camAt(f);
  const cutA = f - CUT;
  const gap = f < CUT ? 0 : Math.min(0.75, 0.05 + cutA * 0.06) + 0.05 * Math.sin(cutA * 0.8) * Math.exp(-cutA / 10);
  const cool = clamp01(cutA / 50);
  const arcT = ramp(f, REROUTE, REROUTE + 26, EOUT);
  const dimAll = 0.8 * ramp(f, LOGO - 10, LOGO + 30);
  const fadeIn = ramp(f, 0, 18);

  const els: React.ReactNode[] = [];
  const pts: {p: V3; c: string; o?: number}[] = [];

  FIBRES.forEach((fb, j) => {
    const o = fb.o * fadeIn * (1 - dimAll);
    if (j === 0) {
      const col = f < CUT ? fb.c : mixHex(C.red, '#5A6372', cool);
      if (f < CUT) {
        els.push(<Rod key="h" a={[-40, 0, 0]} b={[40, 0, 0]} r={0.045} color={fb.c} opacity={o} basic />);
      } else {
        els.push(<Rod key="hl" a={[-40, 0, 0]} b={[-gap / 2, 0, 0]} r={0.045} color={fb.c} opacity={o} basic />);
        els.push(<Rod key="hr" a={[gap / 2, 0, 0]} b={[40, 0, 0]} r={0.045} color={fb.c} opacity={o} basic />);
        els.push(<Glow key="e0" pos={[-gap / 2, 0, 0]} color={col} size={1.3 * (1 - 0.6 * cool) + 0.3} opacity={o} />);
        els.push(<Glow key="e1" pos={[gap / 2, 0, 0]} color={col} size={1.3 * (1 - 0.6 * cool) + 0.3} opacity={o} />);
        if (cutA < 14) els.push(<Glow key="flash" pos={[0, 0, 0]} color="#FFD7C2" size={6 * (1 - cutA / 14)} opacity={1 - cutA / 14} />);
      }
      els.push(<Rod key="hh" a={[-40, 0, 0]} b={[40, 0, 0]} r={0.16} color={fb.c} opacity={0.08 * o} additive />);
    } else {
      els.push(<Rod key={'f' + j} a={[-40, fb.y, fb.z]} b={[40, fb.y, fb.z]} r={0.03} color={fb.c} opacity={o} basic />);
      els.push(<Rod key={'fh' + j} a={[-40, fb.y, fb.z]} b={[40, fb.y, fb.z]} r={0.12} color={fb.c} opacity={0.06 * o} additive />);
    }
    // light pulses
    const K = j === 0 ? 26 : 14;
    for (let k = 0; k < K; k++) {
      const speed = j === 0 ? 0.32 : 0.22 + 0.05 * hash(j);
      const x0 = -40 + ((((f - 400) * speed + (k / K) * 80 + hash(j * 17 + k) * 2) % 80) + 80) % 80;
      // trail
      for (let tr = 0; tr < 5; tr++) {
        const x = x0 - tr * 0.18;
        let p: V3 = [x, fb.y, fb.z];
        let c = j === 0 ? '#E9F4FF' : fb.c;
        let oo = o * (1 - tr / 5) * (j === 0 ? 1 : 0.8);
        if (j === 0 && f >= CUT && x > -3.2 && x - (f - CUT) * speed < -gap / 2) {
          // this pulse reached the break after the fibre was cut
          const reachedDetour = f - (x + 3.2) / speed; // frame it reached the start of the detour
          if (reachedDetour >= REROUTE + 26) {
            // re-planned: ride the detour arc, then continue in cyan
            if (x < 3.2) p = arcAt((x + 3.2) / 6.4);
            c = x < 3.2 ? C.cyan : mixHex('#E9F4FF', C.cyan, 0.6);
          } else if (x > -gap / 2) {
            // spilled at the break: falls away and fades
            const over = (x + gap / 2) / speed;
            if (over > 30) continue;
            p = [-gap / 2 + over * 0.02, -over * over * 0.004 - over * 0.01, (hash(k * 3) - 0.5) * over * 0.03];
            c = C.red;
            oo *= 1 - over / 30;
          }
        }
        pts.push({p, c, o: oo});
      }
    }
  });

  // sparks at the cut
  if (cutA >= 0 && cutA < 50) {
    for (let j = 0; j < 90; j++) {
      const t = cutA / 50;
      const ang = hash(j * 5.3) * Math.PI * 2;
      const v = 0.8 + hash(j * 1.7) * 2.6;
      const up = 0.6 + hash(j * 9.1) * 1.8;
      pts.push({
        p: [Math.cos(ang) * v * t * 2, up * t * 2.4 - 5 * t * t, Math.sin(ang) * v * t * 1.4],
        c: j % 3 ? '#FFB27A' : C.red,
        o: 1 - t,
      });
    }
  }

  // the re-route detour
  if (arcT > 0) {
    els.push(<CurveTube key="arc" pts={ARC} r={0.035} color={C.cyan} progress={arcT} opacity={1 - dimAll * 0.9} segs={60} />);
    els.push(<CurveTube key="arch" pts={ARC} r={0.13} color={C.cyan} progress={arcT} opacity={0.12 * (1 - dimAll)} additive segs={60} />);
    if (arcT < 1) els.push(<Glow key="arcHead" pos={arcAt(arcT)} color={C.cyan} size={1.4} opacity={0.9} />);
  }

  // text beats
  const pCnt = sp(132, {damping: 22, stiffness: 120});
  const qCnt = ramp(f, LOGO - 14, LOGO + 2, EIN);
  const toZero = ramp(f, REROUTE + 4, REROUTE + 40, EIO);
  const v = lerp(DD.net.drop.cut, 0, toZero);
  const numCol = mixHex(C.red, C.cyan, ramp(f, REROUTE + 4, REROUTE + 20));
  const subA = 1 - ramp(f, REROUTE, REROUTE + 10);
  const subB = ramp(f, REROUTE + 22, REROUTE + 36);
  const logoP = sp(LOGO + 18, {damping: 200});

  return (
    <AbsoluteFill style={{background: C.bg}}>
      <ThreeCanvas width={1920} height={1080} camera={{fov: 38, position: [-4, 1, 4.6]}} gl={{antialias: true}}>
        <color attach="background" args={['#07080B']} />
        <fog attach="fog" args={['#07080B', 5, 26]} />
        <CamRig cam={cam} />
        <Stars n={700} spread={[60, 26, 40]} center={[0, 0, -12]} size={0.09} opacity={0.6 * fadeIn} drift={0.002} />
        {els}
        <Points pts={pts} size={0.2} />
      </ThreeCanvas>
      <Vignette k={0.85} />

      <div style={{position: 'absolute', left: 120, top: 92, fontFamily: MONO, fontSize: 22, letterSpacing: '0.16em', color: C.sec, ...fu(ramp(f, 6, 22), ramp(f, CUT + 40, CUT + 54))}}>
        FIBRE NY–PA · {DD.net.km['NY-PA']} KM · RUSH HOUR
      </div>

      <Title lines={[tk('One fibre cut.')]} start={CUT + 6} end={128} size={124} y={720} align="center" weight={700} />

      <div style={{position: 'absolute', left: 0, right: 0, top: 600, textAlign: 'center', ...fu(pCnt, qCnt, 40, 14)}}>
        <div style={{display: 'inline-flex', alignItems: 'baseline', gap: 22, fontFamily: MONO}}>
          <span style={{fontSize: 190, fontWeight: 700, letterSpacing: '-0.05em', lineHeight: 1, color: numCol, textShadow: `0 0 60px ${rgba(numCol, 0.45)}`, fontVariantNumeric: 'tabular-nums'}}>
            {v.toFixed(2)}
          </span>
          <span style={{fontSize: 58, fontWeight: 500, color: C.sec}}>Gbps dropped</span>
        </div>
        <div style={{position: 'relative', height: 60, marginTop: 22}}>
          <div style={{position: 'absolute', left: 0, right: 0, fontFamily: INTER, fontSize: 38, fontWeight: 560, color: C.text, opacity: subA}}>
            by shortest-path routing <span style={{color: C.sec}}>(Dijkstra / OSPF)</span>
          </div>
          <div style={{position: 'absolute', left: 0, right: 0, fontFamily: INTER, fontSize: 38, fontWeight: 560, color: C.text, opacity: subB, transform: `translateY(${(1 - subB) * 16}px)`}}>
            with <span style={{color: C.cyan}}>Q-Route</span>: all 30 flows re-planned together
          </div>
        </div>
      </div>

      {/* logo */}
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: f >= LOGO - 2 ? 1 : 0}}>
        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', transform: 'translateY(60px)'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 34}}>
            <QMark size={136} start={LOGO} />
            <Wordmark start={LOGO} size={176} sweep={ramp(f, LOGO + 36, LOGO + 76, EIO)} />
          </div>
          <div style={{marginTop: 30, fontFamily: INTER, fontSize: 40, fontWeight: 520, color: '#C9D1DC', letterSpacing: '-0.01em', ...fu(logoP)}}>
            Quantum-inspired network routing
          </div>
        </div>
      </AbsoluteFill>
      <LightStreak at={LOGO + 30} dur={44} strength={0.12} />
      <AbsoluteFill style={{background: '#000', opacity: 1 - ramp(f, 0, 14), pointerEvents: 'none'}} />
    </AbsoluteFill>
  );
};
