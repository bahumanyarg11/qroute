import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {C, DD, INTER, MONO, EIO, EOUT, clamp01, fmt, fu, ramp, rgba, Title, tk, useSp, Vignette, Kicker, Label, Sup, Dust} from '../kit';
import {CamRig, Glow, Rod, Stars, V3} from '../three-kit';

export const PROTEIN_DUR = 375;
const P = DD.domains.protein;
const SEQ: string = P.seq;
const N = SEQ.length;
const CXYZ: V3[] = P.classical_xyz;
const CCON: [number, number][] = P.classical_contacts;
const STEPS: {gen: number; xyz: V3[]; energy: number; contacts: [number, number][]}[] = P.steps;

const center = (xyz: V3[]): V3[] => {
  const m = [0, 1, 2].map((a) => xyz.reduce((s, p) => s + p[a], 0) / xyz.length);
  return xyz.map((p) => [p[0] - m[0], p[1] - m[1], p[2] - m[2]] as V3);
};
const CC = center(CXYZ);
const QS = STEPS.map((s) => center(s.xyz));

// timeline
const G0 = 22; // classical growth starts
const G1 = 104; // classical chain complete
const Q0 = 124; // first Q-Route step
const QSTEP = 20; // frames per improvement step
const QEND = Q0 + (STEPS.length - 1) * QSTEP; // final fold reached
const MORPH = 14;

const rot = (p: V3, yaw: number, pitch: number): V3 => {
  const x1 = p[0] * Math.cos(yaw) + p[2] * Math.sin(yaw);
  const z1 = -p[0] * Math.sin(yaw) + p[2] * Math.cos(yaw);
  const y2 = p[1] * Math.cos(pitch) - z1 * Math.sin(pitch);
  const z2 = p[1] * Math.sin(pitch) + z1 * Math.cos(pitch);
  return [x1, y2, z2];
};

const HCOL = '#FFB547';
const PCOL = '#55627A';

const Fold: React.FC<{
  xyz: V3[];
  shown: number;
  contacts: [number, number][];
  offset: V3;
  yaw: number;
  pitch: number;
  s: number;
  tint: string;
  conOn: number;
  hot?: number;
}> = ({xyz, shown, contacts, offset, yaw, pitch, s, tint, conOn, hot = 0}) => {
  const f = useCurrentFrame();
  const W = (i: number): V3 => {
    const r = rot(xyz[i], yaw, pitch);
    return [offset[0] + r[0] * s, offset[1] + r[1] * s, offset[2] + r[2] * s];
  };
  const els: React.ReactNode[] = [];
  const nFull = Math.floor(shown);
  for (let i = 0; i < N; i++) {
    const appear = clamp01(shown - i);
    if (appear <= 0) break;
    const p = W(i);
    const isH = SEQ[i] === 'H';
    const col = isH ? HCOL : PCOL;
    const r = (isH ? 0.34 : 0.27) * s * (0.4 + 0.6 * EOUT(appear));
    els.push(
      <mesh key={'b' + i} position={p}>
        <sphereGeometry args={[r, 24, 16]} />
        <meshStandardMaterial color={col} emissive={col} emissiveIntensity={isH ? 0.55 : 0.2} roughness={0.35} metalness={0.15} />
      </mesh>,
    );
    if (isH) els.push(<Glow key={'g' + i} pos={p} color={HCOL} size={1.5 * s} opacity={0.4 * appear} />);
    if (i > 0) {
      const t1 = i <= nFull ? 1 : appear;
      els.push(<Rod key={'r' + i} a={W(i - 1)} b={p} r={0.075 * s} color={tint} t1={t1} emissive={0.8} />);
    }
  }
  contacts.forEach(([a, b], k) => {
    if (a >= shown - 0.2 || b >= shown - 0.2) return;
    const A = W(a);
    const B = W(b);
    const o = conOn * (0.75 + 0.25 * Math.sin(f * 0.25 + k));
    els.push(<Rod key={'c' + k} a={A} b={B} r={0.05 * s} color={C.green} opacity={o} additive />);
    els.push(<Rod key={'cc' + k} a={A} b={B} r={0.16 * s} color={C.green} opacity={0.18 * o} additive />);
    els.push(<Glow key={'cg' + k} pos={[(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2]} color={C.green} size={(0.9 + hot * 0.6) * s} opacity={0.6 * o} />);
  });
  return <>{els}</>;
};

export const Protein: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();

  // classical: grows bead by bead
  const shownC = 1 + (N - 1) * ramp(f, G0, G1, (t) => t);
  const conC = CCON.filter(([a, b]) => a < shownC - 0.2 && b < shownC - 0.2).length;

  // Q-Route: morphs through every real improvement step
  const qAppear = sp(Q0 - 16, {damping: 16, stiffness: 120});
  let k = 0;
  for (let i = 0; i < STEPS.length; i++) if (f >= Q0 + i * QSTEP) k = i;
  const kPrev = Math.max(0, k - 1);
  const m = k === 0 ? 1 : EIO(clamp01((f - (Q0 + k * QSTEP)) / MORPH));
  const qxyz: V3[] = QS[k].map((p, i) => [
    QS[kPrev][i][0] + (p[0] - QS[kPrev][i][0]) * m,
    QS[kPrev][i][1] + (p[1] - QS[kPrev][i][1]) * m,
    QS[kPrev][i][2] + (p[2] - QS[kPrev][i][2]) * m,
  ]);
  const qCon = m > 0.85 ? STEPS[k].contacts : STEPS[kPrev].contacts;
  const qE = m > 0.85 ? STEPS[k].energy : STEPS[kPrev].energy;
  const done = f >= QEND + MORPH;
  const hot = done ? 0.5 + 0.5 * Math.sin(f * 0.2) : 0;

  const yaw = 0.5 + f * 0.012;
  const pitch = 0.42 + 0.06 * Math.sin(f * 0.02);
  const camZ = 19.2 - 1.2 * ramp(f, 0, PROTEIN_DUR, EIO);
  const cam = {pos: [0, 0.6, camZ] as V3, target: [0, -0.2, 0] as V3, fov: 40};

  const pC = sp(G0 - 6, {damping: 200});
  const pQ = sp(Q0 - 10, {damping: 200});
  const fin = sp(QEND + MORPH, {damping: 14, stiffness: 140});
  const qs = 0.92 * qAppear;

  return (
    <AbsoluteFill style={{background: C.bg}}>
      <ThreeCanvas width={1920} height={1080} camera={{fov: 40, position: [0, 0.6, 17.5]}} gl={{antialias: true}}>
        <color attach="background" args={['#07080B']} />
        <fog attach="fog" args={['#07080B', 14, 34]} />
        <ambientLight intensity={0.55} />
        <directionalLight position={[5, 8, 6]} intensity={1.6} />
        <pointLight position={[-6, 2, 4]} intensity={30} color="#7FB2FF" />
        <CamRig cam={cam} />
        <Stars n={500} spread={[60, 34, 40]} center={[0, 0, -12]} size={0.16} opacity={0.45} drift={0.001} />
        <Fold xyz={CC} shown={shownC} contacts={CCON} offset={[-4.3, -0.5, 0]} yaw={yaw} pitch={pitch} s={1} tint="#C98A2E" conOn={ramp(f, G0, G0 + 10)} />
        {qAppear > 0.01 ? (
          <Fold xyz={qxyz} shown={N} contacts={qCon} offset={[3.9, -0.5, 0]} yaw={-yaw * 0.9 + 1.2} pitch={pitch} s={qs} tint={C.cyan} conOn={1} hot={hot} />
        ) : null}
        {done ? <Glow pos={[3.9, -0.5, -1]} color={C.cyan} size={9 * fin} opacity={0.12} /> : null}
      </ThreeCanvas>
      <Dust n={40} seed={7} alpha={0.25} />
      <Vignette k={0.65} />

      <Kicker num="06" text="USE CASE 2 / 4 · PROTEIN FOLDING · 3D LATTICE" start={4} end={PROTEIN_DUR + 20} />
      <Title lines={[tk('Fold a protein chain.'), tk('Bury the oily beads together.', C.sec)]} start={8} size={60} y={136} />

      {/* legend */}
      <div style={{position: 'absolute', right: 120, top: 150, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-end', ...fu(sp(30, {damping: 200}))}}>
        <div style={{display: 'flex', gap: 14, alignItems: 'center', fontFamily: INTER, fontSize: 24, color: C.text}}>
          <span style={{width: 18, height: 18, borderRadius: 9, background: HCOL, boxShadow: `0 0 12px ${HCOL}`}} /> H · water-fearing
          <span style={{width: 14, height: 14, borderRadius: 7, background: PCOL, marginLeft: 18}} /> P · water-loving
        </div>
        <div style={{display: 'flex', gap: 12, alignItems: 'center', fontFamily: INTER, fontSize: 24, color: C.text}}>
          <span style={{width: 34, height: 4, background: C.green, boxShadow: `0 0 10px ${C.green}`}} /> H–H contact = −1 energy
        </div>
      </div>

      {/* classical readout */}
      <div style={{position: 'absolute', left: 345, top: 800, width: 560, textAlign: 'center', ...fu(pC)}}>
        <Label size={18} color="#E3A63A">
          Classical · {P.baseline.toLowerCase()}
        </Label>
        <div style={{marginTop: 8, fontFamily: MONO, fontSize: 72, fontWeight: 700, color: '#F0B35A', letterSpacing: '-0.03em'}}>
          E = {conC === 0 ? '0' : `−${conC}`}
        </div>
        <div style={{fontFamily: INTER, fontSize: 26, color: C.sec}}>
          {conC} contacts · {f > G1 ? 'greedy: no look-ahead' : 'one bead at a time'}
        </div>
      </div>

      {/* Q-Route readout */}
      <div style={{position: 'absolute', left: 960, top: 800, width: 640, textAlign: 'center', ...fu(pQ)}}>
        <Label size={18} color={C.cyan}>
          Q-Route · 3 Q-bits per fold step
        </Label>
        <div
          style={{
            marginTop: 8,
            fontFamily: MONO,
            fontSize: 72 + 14 * clamp01(fin),
            fontWeight: 700,
            color: C.cyan,
            letterSpacing: '-0.03em',
            textShadow: `0 0 30px ${rgba(C.cyan, 0.4)}`,
            lineHeight: 1.1,
          }}
        >
          E = −{-qE}
        </div>
        <div style={{fontFamily: INTER, fontSize: 26, color: done ? C.text : C.sec}}>
          {done ? (
            <>
              <span style={{color: C.green}}>{P.qiea.contacts} contacts</span> · {P.qiea.clashes} clashes · beats greedy by {P.classical.energy - P.qiea.energy}
            </>
          ) : (
            <>
              generation <span style={{color: C.text, fontFamily: MONO}}>{STEPS[m > 0.5 ? k : kPrev].gen}</span> · {qCon.length} contacts
            </>
          )}
        </div>
      </div>

      {/* improvement log: every real step of the search */}
      <div style={{position: 'absolute', left: 1600, top: 330, width: 200, ...fu(pQ)}}>
        <Label size={16} color={C.sec} style={{marginBottom: 10}}>
          Improvements
        </Label>
        {STEPS.map((s, i) => {
          const on = f >= Q0 + i * QSTEP;
          const cur = i === k;
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontFamily: MONO,
                fontSize: 21,
                lineHeight: '36px',
                padding: '0 12px',
                borderRadius: 8,
                color: !on ? C.faint : cur ? '#07080B' : C.cyan,
                background: cur && on ? C.cyan : 'transparent',
                opacity: on ? 1 : 0.5,
                transform: `translateX(${on ? 0 : 10}px)`,
              }}
            >
              <span>gen {s.gen}</span>
              <span style={{fontWeight: 700}}>{s.energy}</span>
            </div>
          );
        })}
      </div>

      <div style={{position: 'absolute', left: 0, right: 0, top: 1000, textAlign: 'center', fontFamily: MONO, fontSize: 18, color: C.dim, ...fu(sp(60, {damping: 200}))}}>
        HP model · sequence {SEQ} · {fmt(P.evals)} folds scored · 3.8 × 10<Sup n="12" /> possible folds · each shape is a real improvement step
      </div>
    </AbsoluteFill>
  );
};
