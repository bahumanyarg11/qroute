import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {C, DD, INTER, MONO, EIO, EOUT, clamp01, fmt, fu, lerp, ramp, rgba, Title, tk, useSp, Vignette, Kicker, Label, Was, Dust} from '../kit';
import {CamRig, Glow, Rod, Stars, V3, project, CamSpec} from '../three-kit';

export const DRUG_DUR = 360;
const D = DD.domains.drug;
const GROUPS: string[] = D.groups;
const gi = (s: string) => GROUPS.indexOf(s);
const CLS: number[] = D.classical.frags.map(gi);
const STEPS: {gen: number; frags: string[]; score: number}[] = D.steps;
const QST: number[][] = STEPS.map((s) => s.frags.map(gi));

// timeline
const SPIN0 = 18;
const LOCK0 = 40; // first classical reel locks
const LOCKD = 8; // between locks
const TOX = 92; // toxicity alert
const Q0 = 140; // first Q-Route step
const QSTEP = 12;
const QEND = Q0 + (STEPS.length - 1) * QSTEP;
const CHECK = QEND + 18; // exhaustive check
const ROLL = 11;

const GCOL: Record<string, string> = {
  '–H': '#8B93A1',
  '–CH₃': '#9FB4D8',
  '–F': '#7CE0B0',
  '–Cl': '#4FD18B',
  '–OH': '#FF7B72',
  '–NH₂': '#79A8FF',
  '–OCH₃': '#F2A65A',
  '–CF₃': '#C792EA',
};

/** Unwrapped reel position over time for one site. */
const reel = (f: number, site: number) => {
  const lockAt = LOCK0 + site * LOCKD;
  // spin: from (target − 3 laps) to target, decelerating
  const spinT = clamp01((f - SPIN0) / (lockAt - SPIN0));
  let u = CLS[site] - 24 * (1 - EOUT(spinT));
  if (f < SPIN0) u = CLS[site] - 24;
  let prev = CLS[site];
  let base = CLS[site];
  for (let k = 0; k < QST.length; k++) {
    const at = Q0 + k * QSTEP;
    const tgt = QST[k][site];
    const d = (((tgt - prev) % 8) + 8) % 8;
    if (f >= at) {
      const t = EIO(clamp01((f - at) / ROLL));
      u = base + d * t;
      base += d;
      prev = tgt;
      if (t < 1) break;
    }
  }
  return u;
};

const mod8 = (x: number) => ((Math.round(x) % 8) + 8) % 8;

const ITEM = 58;
const Reel: React.FC<{u: number; x: number; y: number; hot: number; bad: number; locked: boolean; dim: number}> = ({u, x, y, hot, bad, locked, dim}) => {
  const items: React.ReactNode[] = [];
  const b = Math.floor(u);
  for (let k = b - 1; k <= b + 2; k++) {
    const g = GROUPS[((k % 8) + 8) % 8];
    const off = (k - u) * ITEM;
    items.push(
      <div
        key={k}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: off,
          height: ITEM,
          lineHeight: `${ITEM}px`,
          textAlign: 'center',
          color: bad > 0.5 ? C.red : GCOL[g],
          opacity: 1 - Math.min(1, Math.abs(off) / ITEM) * 0.8,
          filter: locked ? undefined : `blur(${Math.min(3, Math.abs(off) / 20)}px)`,
        }}
      >
        {g}
      </div>,
    );
  }
  const border = bad > 0.5 ? C.red : hot > 0 ? C.cyan : 'rgba(255,255,255,0.14)';
  return (
    <div
      style={{
        position: 'absolute',
        left: x - 84,
        top: y - ITEM / 2,
        width: 168,
        height: ITEM,
        overflow: 'hidden',
        borderRadius: 12,
        background: 'rgba(10,13,18,0.86)',
        border: `1.5px solid ${border}`,
        boxShadow: hot > 0 ? `0 0 ${24 * hot}px ${rgba(C.cyan, 0.6 * hot)}` : bad > 0.5 ? `0 0 24px ${rgba(C.red, 0.5)}` : undefined,
        fontFamily: MONO,
        fontSize: 34,
        fontWeight: 700,
        opacity: dim,
      }}
    >
      {items}
    </div>
  );
};

export const Drug: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const cam: CamSpec = {pos: [0, 0, 15], target: [0, 0, 0], fov: 40};
  const CX = 2.15;
  const CY = -0.15;
  const yaw = 0.35 * Math.sin(f * 0.018);
  const tilt = 0.32 + 0.1 * Math.sin(f * 0.013);
  const spin = f * 0.0025;
  const appear = sp(4, {damping: 15, stiffness: 110});
  const place = (r: number, a: number, z = 0): V3 => {
    const x = r * Math.cos(a);
    const y = r * Math.sin(a);
    const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
    const z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
    const y2 = y * Math.cos(tilt) - z1 * Math.sin(tilt);
    const z2 = y * Math.sin(tilt) + z1 * Math.cos(tilt);
    return [CX + x1 * appear, CY + y2 * appear, z2 * appear];
  };
  const ang = (k: number) => Math.PI / 2 - (k * Math.PI) / 3 + spin;
  const R = 1.45;

  const qStep = (() => {
    let k = -1;
    for (let i = 0; i < STEPS.length; i++) if (f >= Q0 + i * QSTEP) k = i;
    return k;
  })();
  const inQ = qStep >= 0;
  const cur: number[] = [0, 1, 2, 3, 4, 5].map((s) => mod8(reel(f, s)));
  const toxOn = ramp(f, TOX, TOX + 8) * (1 - ramp(f, Q0 - 8, Q0));
  const isBulky = (g: number) => GROUPS[g] === '–CF₃' || GROUPS[g] === '–Cl';
  const done = f >= QEND + ROLL;
  const doneP = sp(QEND + ROLL, {damping: 14, stiffness: 140});

  const els: React.ReactNode[] = [];
  for (let k = 0; k < 6; k++) {
    const a = place(R, ang(k));
    const b = place(R, ang(k + 1));
    els.push(
      <mesh key={'c' + k} position={a}>
        <sphereGeometry args={[0.26, 24, 16]} />
        <meshStandardMaterial color="#AFC3E0" emissive="#4C8DFF" emissiveIntensity={0.35} roughness={0.3} />
      </mesh>,
    );
    els.push(<Rod key={'b' + k} a={a} b={b} r={0.07} color="#9FB4D8" emissive={0.4} />);
    if (k % 2 === 0) {
      const a2 = place(R * 0.78, ang(k) - 0.06);
      const b2 = place(R * 0.78, ang(k + 1) + 0.06);
      els.push(<Rod key={'d' + k} a={a2} b={b2} r={0.045} color="#9FB4D8" emissive={0.4} />);
    }
    const g = cur[k];
    const lockAt = LOCK0 + k * LOCKD;
    const locked = f >= lockAt;
    const col = GCOL[GROUPS[g]];
    const sub = place(R + 1.0, ang(k));
    const subOn = locked ? 1 : 0.25;
    els.push(<Rod key={'s' + k} a={a} b={sub} r={0.06} color={locked ? col : '#3A4250'} emissive={0.7} />);
    els.push(
      <mesh key={'sa' + k} position={sub}>
        <sphereGeometry args={[0.2 + (GROUPS[g].length - 2) * 0.03, 20, 14]} />
        <meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.7 * subOn} transparent opacity={0.4 + 0.6 * subOn} />
      </mesh>,
    );
    const bad = toxOn > 0.5 && isBulky(CLS[k]);
    const changedAt = (() => {
      for (let i = qStep; i >= 0; i--) {
        const prev = i === 0 ? CLS[k] : QST[i - 1][k];
        if (QST[i][k] !== prev) return Q0 + i * QSTEP;
      }
      return -999;
    })();
    const hotness = clamp01(1 - (f - changedAt) / 18);
    if (bad) els.push(<Glow key={'tx' + k} pos={sub} color={C.red} size={2.2 + 0.5 * Math.sin(f * 0.5)} opacity={0.8} />);
    else if (hotness > 0) els.push(<Glow key={'hx' + k} pos={sub} color={C.cyan} size={2.4} opacity={0.8 * hotness} />);
    else if (done) els.push(<Glow key={'dn' + k} pos={sub} color={col} size={1.5} opacity={0.45} />);
  }

  const reels = [0, 1, 2, 3, 4, 5].map((k) => {
    const pr = project(cam, place(R + 2.25, ang(k)));
    const lockAt = LOCK0 + k * LOCKD;
    const changedAt = (() => {
      for (let i = qStep; i >= 0; i--) {
        const prev = i === 0 ? CLS[k] : QST[i - 1][k];
        if (QST[i][k] !== prev) return Q0 + i * QSTEP;
      }
      return -999;
    })();
    const hot = clamp01(1 - (f - changedAt) / 18) + (done ? 0.35 * doneP : 0);
    const bad = toxOn > 0.5 && isBulky(CLS[k]) ? 1 : 0;
    return (
      <React.Fragment key={k}>
        <Reel u={reel(f, k)} x={pr.x} y={pr.y} hot={hot} bad={bad} locked={f >= lockAt && (f < Q0 || clamp01((f - changedAt) / ROLL) >= 1)} dim={ramp(f, 6 + k * 2, 18 + k * 2)} />
        <div
          style={{
            position: 'absolute',
            left: pr.x - 84,
            top: pr.y - ITEM / 2 - 26,
            fontFamily: MONO,
            fontSize: 16,
            fontWeight: 600,
            letterSpacing: '0.14em',
            color: C.dim,
            opacity: ramp(f, 6 + k * 2, 18 + k * 2),
          }}
        >
          R{k + 1}
        </div>
      </React.Fragment>
    );
  });

  const score = inQ ? STEPS[Math.max(0, qStep)].score : D.classical.score;
  const scoreShown = inQ ? score : f >= LOCK0 + 5 * LOCKD ? D.classical.score : null;
  const pC = sp(LOCK0 + 5 * LOCKD, {damping: 200});
  const pQ = sp(Q0 - 6, {damping: 200});
  const chk = ramp(f, CHECK, CHECK + 50, EIO);

  return (
    <AbsoluteFill style={{background: C.bg}}>
      <ThreeCanvas width={1920} height={1080} camera={{fov: 40, position: [0, 0, 15]}} gl={{antialias: true}}>
        <color attach="background" args={['#07080B']} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 6, 8]} intensity={1.5} />
        <pointLight position={[CX, CY, 3]} intensity={18} color="#5B8CFF" />
        <CamRig cam={cam} />
        <Stars n={400} spread={[50, 30, 30]} center={[0, 0, -14]} size={0.16} opacity={0.4} drift={0.001} />
        <Glow pos={[CX, CY, -1.5]} color={done ? C.cyan : '#2F6BFF'} size={9} opacity={done ? 0.18 : 0.12} />
        {els}
      </ThreeCanvas>
      <Dust n={36} seed={11} alpha={0.22} />
      <Vignette k={0.6} />
      {reels}

      <Kicker num="07" text="USE CASE 3 / 4 · DRUG DESIGN · BENZENE CORE" start={4} end={DRUG_DUR + 20} />
      <Title lines={[tk('Six sites. Eight groups each.'), tk('Find the best molecule.', C.sec)]} start={8} size={60} y={136} />

      <div style={{position: 'absolute', left: 120, top: 400, width: 660}}>
        <div style={{...fu(pC), opacity: clamp01(pC) * (inQ ? 0.55 : 1)}}>
          <Label size={18} color="#E3A63A">
            Classical · best fit per site
          </Label>
          <div style={{marginTop: 8, fontFamily: MONO, fontSize: 60, fontWeight: 700, color: '#F0B35A', letterSpacing: '-0.03em'}}>
            score {fmt(D.classical.score, 2)}
          </div>
          <div style={{marginTop: 2, fontFamily: INTER, fontSize: 26, color: C.sec, ...fu(ramp(f, TOX, TOX + 10))}}>
            <span style={{color: C.red, fontWeight: 700}}>⚠ toxicity alert</span> · 3 × CF₃ · tox {fmt(D.classical.tox, 1)}
          </div>
        </div>
        <div style={{marginTop: 44, ...fu(pQ)}}>
          <Label size={18} color={C.cyan}>
            Q-Route · generation {inQ ? STEPS[qStep].gen : 0}
          </Label>
          <div
            style={{
              marginTop: 8,
              fontFamily: MONO,
              fontSize: 76,
              fontWeight: 700,
              color: C.cyan,
              letterSpacing: '-0.04em',
              textShadow: `0 0 30px ${rgba(C.cyan, 0.4)}`,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            score {scoreShown === null ? '' : fmt(inQ ? score : D.classical.score, 2)}
          </div>
          <div style={{marginTop: 2, fontFamily: INTER, fontSize: 27, color: C.text, ...fu(ramp(f, QEND + ROLL, QEND + ROLL + 12))}}>
            tox <Was t={ramp(f, QEND + ROLL + 8, QEND + ROLL + 22)}>{fmt(D.classical.tox, 1)}</Was> <span style={{color: C.green}}>{fmt(D.qiea.tox, 1)}</span> · {D.qiea.violations} rule-of-five violations
          </div>
        </div>
        <div style={{marginTop: 40, fontFamily: INTER, fontSize: 28, color: C.text, ...fu(ramp(f, CHECK, CHECK + 14))}}>
          <div style={{fontFamily: MONO, fontSize: 20, color: C.sec, letterSpacing: '0.1em'}}>BRUTE-FORCE CHECK</div>
          <div style={{marginTop: 6, fontVariantNumeric: 'tabular-nums'}}>
            <span style={{fontFamily: MONO, fontWeight: 700, color: C.text}}>{fmt(Math.round(lerp(0, D.exhaustive.evals, chk)))}</span>
            <span style={{color: C.sec}}> / {fmt(D.exhaustive.evals)} molecules</span>
          </div>
          <div style={{marginTop: 6, color: C.green, fontWeight: 650, opacity: ramp(f, CHECK + 50, CHECK + 60)}}>
            ✓ Same best molecule. Q-Route scored {fmt(D.evals)}.
          </div>
        </div>
      </div>

      <div style={{position: 'absolute', left: 0, right: 0, top: 1000, textAlign: 'center', fontFamily: MONO, fontSize: 18, color: C.dim, ...fu(sp(60, {damping: 200}))}}>
        Toy scoring model: pocket fit + drug-likeness + toxicity alerts + Lipinski rule of five · lower score is better
      </div>
    </AbsoluteFill>
  );
};
