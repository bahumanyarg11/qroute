import React from 'react';
import {AbsoluteFill, Easing, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {C, DD, INTER, MONO, EIO, EOUT, EIN, clamp01, fu, lerp, mixHex, ramp, rgba, Title, tk, useSp, Vignette, Kicker, Label, Dust} from '../kit';
import {Bloch, CamRig, orbit, project, shiftCam, Stars, blochTip} from '../three-kit';

export const QBIT_DUR = 480;
const PH = {measure: 150, rotate: 262, clamp: 396};
const FT = DD.qiea.feature;
const R = 1.7;
const AZ = 0.75;

// real samples of this Q-bit (population member 0, NY→WA register, bit 1) in the first generations
const SAMPLES: number[] = FT.bits.slice(0, 10).map((b: number[]) => b[0]);
const GEN_END = 150;
const thetaAtGen = (g: number) => {
  const i = Math.max(0, Math.min(GEN_END, g));
  const a = FT.theta[Math.floor(i)][0];
  const b = FT.theta[Math.min(GEN_END, Math.floor(i) + 1)][0];
  return lerp(a, b, EIO(i - Math.floor(i)));
};

const STEPS = [
  {n: '1', h: 'Superposition', d: <>θ starts at π/4, so P(1) = sin²θ = 0.50</>},
  {n: '2', h: 'Measure', d: <>sampling collapses it to a 0 or a 1</>},
  {n: '3', h: 'Rotate', d: <>a gate turns θ by 0.025π toward the best plan’s bit</>},
  {n: '4', h: 'Clamp', d: <>θ stays in [0.03π, 0.47π]: never 100% sure, so it keeps exploring</>},
];

export const QBit: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();
  const base = orbit([0, 0, 0], -0.55 + 0.0009 * f, 0.2, 10.8, 38);
  const cam = shiftCam(base, -2.75, -0.35);

  // measurement phase
  const mI = Math.floor((f - PH.measure - 6) / 10);
  const mK = (f - PH.measure - 6) % 10;
  const measuring = f >= PH.measure + 6 && mI >= 0 && mI < SAMPLES.length;
  const ghost = measuring ? {thetaPi: SAMPLES[mI] ? 0.5 : 0, o: mK < 6 ? 1 - mK / 6 : 0, color: SAMPLES[mI] ? C.cyan : '#C9D3E0'} : null;

  // rotation phase: the real θ of this Q-bit, generation by generation
  const g = lerp(0, GEN_END, ramp(f, PH.rotate + 10, PH.clamp - 6, Easing.inOut(Easing.quad)));
  const th = f < PH.rotate ? 0.25 : thetaAtGen(g);
  const trail: number[] = [];
  if (f >= PH.rotate + 10) for (let k = 6; k >= 1; k--) trail.push(thetaAtGen(g - k * 2.2));
  const p1 = Math.sin(th * Math.PI) ** 2;
  const caps = ramp(f, PH.clamp + 4, PH.clamp + 30);
  const appear = sp(4, {damping: 16, stiffness: 90});
  const active = f < PH.measure ? 0 : f < PH.rotate ? 1 : f < PH.clamp ? 2 : 3;

  const top = project(cam, [0, R * 1.2 + 0.1, 0]);
  const bot = project(cam, [0, -R * 1.2 - 0.1, 0]);
  const tipS = project(cam, blochTip(th, R * 1.12, AZ));

  return (
    <AbsoluteFill style={{background: C.bg}}>
      <Dust n={70} seed={3} alpha={0.35} />
      <ThreeCanvas width={1920} height={1080} camera={{fov: 38, position: [0, 0, 7]}} gl={{antialias: true}}>
        <color attach="background" args={['#07080B']} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[3, 5, 4]} intensity={1.6} />
        <CamRig cam={cam} />
        <Stars n={400} spread={[40, 24, 30]} center={[0, 0, -10]} size={0.08} opacity={0.5} />
        <Bloch R={R} thetaPi={th} az={AZ} appear={appear} caps={caps} ghost={ghost} trail={trail} />
      </ThreeCanvas>
      <Vignette k={0.7} />

      {/* pole labels */}
      <div style={{position: 'absolute', left: top.x, top: top.y - 8, transform: 'translate(-50%,-100%)', fontFamily: MONO, fontSize: 40, fontWeight: 600, color: C.text, opacity: ramp(f, 20, 40)}}>|0⟩</div>
      <div style={{position: 'absolute', left: bot.x, top: bot.y + 8, transform: 'translate(-50%,0)', fontFamily: MONO, fontSize: 40, fontWeight: 600, color: C.cyan, opacity: ramp(f, 20, 40)}}>|1⟩</div>
      {measuring && mK < 7 ? (
        <div
          style={{
            position: 'absolute',
            left: SAMPLES[mI] ? bot.x + 70 : top.x + 70,
            top: SAMPLES[mI] ? bot.y - 10 : top.y - 60,
            fontFamily: MONO,
            fontSize: 64,
            fontWeight: 700,
            color: SAMPLES[mI] ? C.cyan : C.text,
            opacity: 1 - mK / 7,
            transform: `scale(${1 + mK * 0.04})`,
          }}
        >
          {SAMPLES[mI]}
        </div>
      ) : null}
      <div style={{position: 'absolute', left: tipS.x + 26, top: tipS.y - 20, fontFamily: MONO, fontSize: 24, color: C.cyan, whiteSpace: 'nowrap', opacity: ramp(f, 40, 60) * (1 - ramp(f, PH.measure - 6, PH.measure))}}>
        state vector
      </div>

      <Kicker num="02" text="THE QUANTUM-INSPIRED IDEA" start={4} end={QBIT_DUR + 20} />
      <Title lines={[tk('One Q-bit holds'), [{w: 'both'}, {w: 'answers', c: C.cyan, glow: true}, {w: 'at'}, {w: 'once.'}]]} start={10} size={70} y={140} />

      {/* steps */}
      <div style={{position: 'absolute', left: 120, top: 380, width: 800}}>
        {STEPS.map((s, i) => {
          const p = sp(24 + i * 6, {damping: 200});
          const on = active === i;
          const done = active > i;
          const hl = on ? 1 : 0;
          return (
            <div key={i} style={{display: 'flex', gap: 26, alignItems: 'flex-start', marginBottom: 26, ...fu(p), opacity: clamp01(p) * (on ? 1 : done ? 0.6 : 0.45)}}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  flex: '0 0 52px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: MONO,
                  fontSize: 24,
                  fontWeight: 700,
                  color: on ? C.bg : C.cyan,
                  background: on ? C.cyan : 'transparent',
                  border: `2px solid ${rgba(C.cyan, on ? 1 : 0.5)}`,
                  boxShadow: on ? `0 0 30px ${rgba(C.cyan, 0.5)}` : 'none',
                }}
              >
                {s.n}
              </div>
              <div>
                <div style={{fontFamily: INTER, fontSize: 38, fontWeight: 650, color: on ? C.text : '#AEB6C2', letterSpacing: '-0.02em'}}>{s.h}</div>
                <div style={{fontFamily: INTER, fontSize: 27, fontWeight: 450, color: C.sec, marginTop: 4, lineHeight: 1.3, maxHeight: 40 + hl * 60}}>{s.d}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* measurement chips */}
      <div style={{position: 'absolute', left: 1080, top: 930, display: 'flex', alignItems: 'center', gap: 10, ...fu(ramp(f, PH.measure, PH.measure + 14), ramp(f, PH.rotate - 8, PH.rotate + 4))}}>
        <Label size={19} style={{marginRight: 14}}>Samples</Label>
        {SAMPLES.map((b, i) => {
          const on = f >= PH.measure + 6 + i * 10;
          return (
            <div
              key={i}
              style={{
                width: 46,
                height: 54,
                borderRadius: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: MONO,
                fontSize: 30,
                fontWeight: 700,
                color: b ? C.cyan : C.text,
                background: on ? (b ? rgba(C.cyan, 0.14) : 'rgba(255,255,255,0.06)') : 'rgba(255,255,255,0.02)',
                border: `1.5px solid ${on ? (b ? rgba(C.cyan, 0.6) : 'rgba(255,255,255,0.25)') : 'rgba(255,255,255,0.06)'}`,
                opacity: on ? 1 : 0.4,
              }}
            >
              {on ? b : ''}
            </div>
          );
        })}
      </div>

      {/* readout */}
      <div style={{position: 'absolute', left: 1080, top: 930, display: 'flex', gap: 44, fontFamily: MONO, fontSize: 32, color: C.text, alignItems: 'baseline', whiteSpace: 'nowrap', opacity: f < PH.measure ? ramp(f, 40, 60) : ramp(f, PH.rotate, PH.rotate + 14)}}>
        <span>
          <span style={{color: C.sec, fontSize: 22}}>θ </span>
          {th.toFixed(3)}π
        </span>
        <span>
          <span style={{color: C.sec, fontSize: 22}}>P(1) = sin²θ </span>
          <span style={{color: C.cyan, fontWeight: 700}}>{p1.toFixed(2)}</span>
        </span>
        {f >= PH.rotate ? (
          <span>
            <span style={{color: C.sec, fontSize: 22}}>gen </span>
            {Math.round(g)}
          </span>
        ) : null}
      </div>
      <div style={{position: 'absolute', left: 1080, top: 880, fontFamily: MONO, fontSize: 20, color: C.dim, letterSpacing: '0.06em', opacity: ramp(f, PH.rotate + 20, PH.rotate + 40)}}>
        REAL TRAJECTORY · FLOW NY→WA · Q-BIT 1 · {GEN_END} GENERATIONS
      </div>
      {caps > 0 ? (
        <div style={{position: 'absolute', left: top.x + 60, top: top.y + 30, fontFamily: MONO, fontSize: 22, color: C.amber, opacity: caps, whiteSpace: 'nowrap'}}>
          never fully certain
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
