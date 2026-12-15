import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {C, DD, INTER, MONO, EIO, EOUT, EIN, clamp01, fmt, fu, lerp, ramp, rgba, Title, tk, useSp, Vignette, Kicker, Label, Was} from '../kit';
import filmData from '../../data.json';
import {CamRig, CurveTube, Floor, Glow, orbit, project, Rod, shiftCam, Stars, V3} from '../three-kit';

export const FLEET_DUR = 390;
const F = DD.domains.fleet;
const PL: {name: string; lat: number; lon: number; due: string | null; orr: boolean}[] = (filmData as any).fleet.places;
const C0 = 36;
const Q0 = 196;

const mp = (i: number): V3 => [(PL[i].lon - 77.622) * 62, 0, -(PL[i].lat - 12.965) * 62];

const routePts = (r: number[]): V3[] => {
  const stops = [0, ...r, 0];
  const out: V3[] = [];
  for (let k = 0; k < stops.length - 1; k++) {
    const a = mp(stops[k]);
    const b = mp(stops[k + 1]);
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const h = 0.25 + 0.12 * len;
    for (let j = 0; j < 8; j++) {
      const t = j / 8;
      out.push([lerp(a[0], b[0], t), 0.08 + Math.sin(Math.PI * t) * h, lerp(a[2], b[2], t)]);
    }
  }
  const e = mp(0);
  out.push([e[0], 0.08, e[2]]);
  return out;
};
const along = (pts: V3[], t: number): V3 => {
  const x = Math.min(pts.length - 1.0001, Math.max(0, t * (pts.length - 1)));
  const i = Math.floor(x);
  const k = x - i;
  return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k), lerp(pts[i][2], pts[i + 1][2], k)];
};

const CR = F.classical.routes.map(routePts);
const QR = F.qiea.routes.map(routePts);
const LATE: string[] = F.classical.late;
const NUDGE: Record<string, [number, number]> = {
  'BTM Layout': [-70, 14],
  'HSR Layout': [60, 16],
  Koramangala: [56, -6],
  Jayanagar: [-62, -4],
  'MG Road': [-50, -6],
  'RVCE, Mysuru Rd': [30, -4],
  Indiranagar: [40, -8],
};

export const Fleet: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const cam = shiftCam(orbit([0.3, 0, 0.4], 0.42 + 0.0011 * f, 0.92, 23.5, 40), -4.7, -0.9);
  const pc = [ramp(f, C0, C0 + 120, EIO), ramp(f, C0 + 8, C0 + 128, EIO)];
  const pq = [ramp(f, Q0, Q0 + 110, EIO), ramp(f, Q0 + 8, Q0 + 118, EIO)];
  const ghost = 1 - 0.82 * ramp(f, Q0 - 20, Q0 + 6);
  const lateOn = ramp(f, C0 + 110, C0 + 124) * (1 - ramp(f, Q0 - 10, Q0 + 10));
  const okOn = ramp(f, Q0 + 120, Q0 + 140);
  const cCol = ['#E3A63A', '#F07A3A'];
  const qCol = [C.blue, C.cyan];

  const els: React.ReactNode[] = [];
  PL.forEach((p, i) => {
    const P = mp(i);
    const pop = sp(4 + i * 2.5, {damping: 14, stiffness: 150});
    if (pop <= 0.01) return;
    if (i === 0) {
      els.push(
        <mesh key="depot" position={[P[0], 0.3 * pop, P[2]]} scale={pop}>
          <boxGeometry args={[0.6, 0.6, 0.6]} />
          <meshStandardMaterial color={C.cyan} emissive={C.cyan} emissiveIntensity={0.7} />
        </mesh>,
      );
      els.push(<Glow key="dg" pos={[P[0], 0.4, P[2]]} color={C.cyan} size={2.6 * pop} opacity={0.6} />);
      return;
    }
    const late = LATE.includes(p.name);
    const col = late && lateOn > 0.5 ? C.red : okOn > 0.5 ? C.green : '#DDE7F5';
    els.push(<Rod key={'pr' + i} a={[P[0], 0, P[2]]} b={[P[0], 0.55 * pop, P[2]]} r={0.035} color="#8B93A1" basic />);
    els.push(
      <mesh key={'ph' + i} position={[P[0], 0.6 * pop, P[2]]} scale={pop}>
        <sphereGeometry args={[0.16, 20, 14]} />
        <meshBasicMaterial color={col} toneMapped={false} />
      </mesh>,
    );
    els.push(<Glow key={'pg' + i} pos={[P[0], 0.6, P[2]]} color={col} size={late && lateOn > 0.5 ? 1.8 + 0.4 * Math.sin(f * 0.4) : 1.0} opacity={0.55} />);
    if (p.orr) {
      els.push(
        <mesh key={'orr' + i} position={[P[0], 0.01, P[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.55, 0.95, 40]} />
          <meshBasicMaterial color={C.amber} transparent opacity={0.28 * pop} depthWrite={false} toneMapped={false} />
        </mesh>,
      );
    }
  });
  CR.forEach((pts, v) => {
    els.push(<CurveTube key={'c' + v} pts={pts} r={0.07} color={cCol[v]} progress={pc[v]} opacity={ghost} segs={300} />);
    els.push(<CurveTube key={'ch' + v} pts={pts} r={0.22} color={cCol[v]} progress={pc[v]} opacity={0.12 * ghost} additive segs={300} />);
    if (pc[v] > 0 && pc[v] < 1) els.push(<Glow key={'cv' + v} pos={along(pts, pc[v])} color={cCol[v]} size={1.6} opacity={0.95} />);
  });
  QR.forEach((pts, v) => {
    els.push(<CurveTube key={'q' + v} pts={pts} r={0.08} color={qCol[v]} progress={pq[v]} segs={300} />);
    els.push(<CurveTube key={'qh' + v} pts={pts} r={0.26} color={qCol[v]} progress={pq[v]} opacity={0.16} additive segs={300} />);
    if (pq[v] > 0 && pq[v] < 1) els.push(<Glow key={'qv' + v} pos={along(pts, pq[v])} color={qCol[v]} size={1.8} opacity={1} />);
  });

  const kmC = lerp(0, F.classical.km, Math.min(pc[0], pc[1]));
  const kmQ = lerp(0, F.qiea.km, Math.min(pq[0], pq[1]));
  const panC = sp(C0 - 10, {damping: 200});
  const panQ = sp(Q0 + 4, {damping: 200});

  return (
    <AbsoluteFill style={{background: C.bg}}>
      <ThreeCanvas width={1920} height={1080} camera={{fov: 40, position: [0, 18, 12]}} gl={{antialias: true}}>
        <color attach="background" args={['#07080B']} />
        <fog attach="fog" args={['#07080B', 20, 48]} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[4, 10, 5]} intensity={1.4} />
        <CamRig cam={cam} />
        <Floor size={60} div={60} color="#1B2636" opacity={0.6} y={0} />
        <Stars n={300} spread={[80, 10, 80]} center={[0, 8, 0]} size={0.14} opacity={0.35} />
        {els}
      </ThreeCanvas>
      <Vignette k={0.6} />

      {PL.map((p, i) => {
        const P = mp(i);
        const pr = project(cam, [P[0], 0.95, P[2]]);
        const nd = NUDGE[p.name] ?? [0, 0];
        const late = LATE.includes(p.name) && lateOn > 0.5;
        const o = ramp(f, 14 + i * 2, 30 + i * 2);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: pr.x + nd[0],
              top: pr.y + nd[1],
              transform: 'translate(-50%, -100%)',
              fontFamily: MONO,
              fontSize: i === 0 ? 20 : 18,
              fontWeight: 600,
              color: i === 0 ? C.cyan : late ? C.red : '#C9D3E0',
              textShadow: '0 0 6px #07080B, 0 0 12px #07080B, 0 2px 3px #07080B',
              whiteSpace: 'nowrap',
              opacity: o,
              textAlign: 'center',
            }}
          >
            {i === 0 ? 'Depot · Infosys, Electronic City' : p.name}
            {late ? <span style={{marginLeft: 8, fontWeight: 800}}>LATE</span> : null}
          </div>
        );
      })}

      <Kicker num="05" text="USE CASE 1 / 4 · FLEET DELIVERY · BENGALURU" start={4} end={FLEET_DUR + 20} />
      <Title lines={[tk('Two vans. Twelve stops.'), tk('Real Bengaluru roads.', C.sec)]} start={10} size={60} y={136} />

      <div style={{position: 'absolute', left: 120, top: 360, width: 560}}>
        <div style={{...fu(panC), opacity: clamp01(panC) * (f > Q0 ? 0.6 : 1)}}>
          <Label size={18} color="#E3A63A">
            Classical · sweep + nearest-neighbour
          </Label>
          <div style={{marginTop: 10, fontFamily: MONO, fontSize: 64, fontWeight: 700, color: '#F0B35A', letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'}}>
            {kmC.toFixed(1)} <span style={{fontSize: 30, color: C.sec}}>km</span>
          </div>
          <div style={{marginTop: 4, fontFamily: INTER, fontSize: 26, color: C.sec, opacity: ramp(f, C0 + 112, C0 + 126)}}>
            <span style={{color: C.red}}>{LATE.length} stops late</span> · {F.classical.late_min} min · back {F.classical.finish}
          </div>
        </div>
        <div style={{marginTop: 48, ...fu(panQ)}}>
          <Label size={18} color={C.cyan}>
            Q-Route
          </Label>
          <div style={{marginTop: 10, fontFamily: MONO, fontSize: 84, fontWeight: 700, color: C.cyan, letterSpacing: '-0.04em', textShadow: `0 0 30px ${rgba(C.cyan, 0.35)}`, fontVariantNumeric: 'tabular-nums'}}>
            {kmQ.toFixed(1)} <span style={{fontSize: 34, color: C.sec}}>km</span>
          </div>
          <div style={{marginTop: 4, fontFamily: INTER, fontSize: 28, color: C.text, opacity: ramp(f, Q0 + 112, Q0 + 126)}}>
            <span style={{color: C.green}}>0 stops late</span> · back {F.qiea.finish} · <Was t={ramp(f, Q0 + 130, Q0 + 146)}>{F.classical.km} km</Was>
          </div>
        </div>
      </div>
      <div style={{position: 'absolute', left: 120, top: 880, width: 560, fontFamily: MONO, fontSize: 18, lineHeight: 1.55, color: C.dim, ...fu(sp(50, {damping: 200}))}}>
        Road distances and times from OpenStreetMap (OSRM). Peak traffic ×1.8 on the Outer Ring Road <span style={{color: C.amber}}>◯</span>. Legs drawn as arcs.
      </div>
    </AbsoluteFill>
  );
};
