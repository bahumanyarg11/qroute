import React, {useMemo} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, Easing, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {C, DD, INTER, MONO, EIO, EOUT, EIN, clamp01, fmt, fu, hash, lerp, mixHex, ramp, rgba, Title, tk, useSp, Vignette, Kicker, Label, Dust, Card} from '../kit';
import {Bloch, CamRig, camLerp, orbit, project, shiftCam, Stars, Points, V3} from '../three-kit';

export const SWARM_DUR = 540;
const Q = DD.qiea;
const FT = Q.feature;
const FI = FT.index;
const A_END = 232; // part A → part B
const G0 = 262; // register run starts
const G1 = 492; // register run ends (gen 299)

const asinTheta = (p: number) => Math.asin(Math.sqrt(clamp01(p))) / Math.PI;
// generation shown in part A (non-linear: early generations get more time)
const genA = (f: number) => Math.round(299 * Easing.in(Easing.quad)(ramp(f, 40, 196, (t) => t)));
const genB = (f: number) => Math.round(299 * Easing.inOut(Easing.sin)(ramp(f, G0, G1, (t) => t)));

const RX = 15;
const orbPos = (fl: number, b: number): V3 => {
  const row = (fl < 15 ? 0 : 3) + b;
  const col = fl % 15;
  return [(col - 7) * 0.52, (2.5 - row) * 0.52 + (fl < 15 ? 0.14 : -0.14), 0];
};
const orbColor = (p: number) => (p < 0.5 ? mixHex('#3A4250', '#8F6BFF', p / 0.5) : mixHex('#8F6BFF', '#38E8FF', (p - 0.5) / 0.5));

const Register: React.FC<{gen: number; o: number; tunnel: number}> = ({gen, o, tunnel}) => {
  const f = useCurrentFrame();
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 20, 14), new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.35, metalness: 0.15, emissive: '#0b1830', transparent: true}), 90);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return m;
  }, []);
  const tmp = new THREE.Object3D();
  const col = new THREE.Color();
  const pts: {p: V3; c: string; o?: number}[] = [];
  const P1 = Q.p1[Math.max(0, Math.min(299, gen))];
  for (let fl = 0; fl < 30; fl++) {
    for (let b = 0; b < 3; b++) {
      const i = fl * 3 + b;
      const p = P1[fl][b];
      const unsure = 1 - Math.abs(2 * p - 1);
      const pos = orbPos(fl, b);
      const wob = unsure * 0.05 * Math.sin(f * 0.5 + i * 1.3);
      tmp.position.set(pos[0], pos[1] + wob, pos[2]);
      const sc = (0.8 + 0.45 * Math.abs(2 * p - 1)) * (1 + 0.25 * unsure * Math.sin(f * 0.7 + i));
      tmp.scale.setScalar(sc);
      tmp.updateMatrix();
      mesh.setMatrixAt(i, tmp.matrix);
      const c = mixHex(orbColor(p), '#8F6BFF', tunnel * 0.5);
      col.set(c);
      mesh.setColorAt(i, col);
      pts.push({p: [pos[0], pos[1] + wob, pos[2] - 0.05], c, o: o * (0.25 + 0.55 * (p > 0.5 ? p : 0.4 * unsure))});
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  (mesh.material as THREE.MeshStandardMaterial).opacity = o;
  return (
    <group>
      <primitive object={mesh} />
      <Points pts={pts} size={0.75} cap={100} />
    </group>
  );
};

const LOOP = [
  {h: 'Measure', d: '16 plans sampled from the Q-bits'},
  {h: 'Score', d: 'cost J for every plan'},
  {h: 'Rotate', d: 'Q-bits turn 0.025π toward the best'},
  {h: 'Tunnel', d: 'stuck 25 generations? reset 15% to π/4'},
];

export const Swarm: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();

  // ── part A: three Q-bits of one flow pick one of 8 candidate paths
  const gA = genA(f);
  const pA: number[] = Q.p1[gA][FI];
  const settle = ramp(f, 196, 214, EOUT);
  const final = [1, 0, 1].map((b) => (b ? 0.47 : 0.03));
  const thA = pA.map((p, i) => lerp(asinTheta(p), final[i], settle));
  const likely = pA.map((p) => (p >= 0.5 ? 1 : 0));
  const idx = (likely[0] * 4 + likely[1] * 2 + likely[2]) % 8;
  const outA = ramp(f, A_END - 22, A_END + 4, EIN);
  const inA = sp(6, {damping: 18, stiffness: 90});

  const camA = shiftCam(orbit([0, 0, 0], -0.28 + 0.0008 * f, 0.16, 11.5, 38), -3.0, -0.2);
  const camB = shiftCam(orbit([0, 0, 0], -0.34 + 0.0005 * f, 0.08, 13, 38), -2.7, 0.62);
  const cam = camLerp(camA, camB, ramp(f, A_END - 20, A_END + 30, EIO));

  // ── part B: the full 90-Q-bit register
  const gB = genB(f);
  const inB = ramp(f, A_END - 4, A_END + 24, EOUT);
  const tunnelGen = (Q.tunnel as number[]).find((t) => gB >= t && gB - t < 7);
  const tunnel = tunnelGen !== undefined ? 1 - (gB - tunnelGen) / 7 : 0;
  const loopStep = f < G0 ? -1 : f > G1 ? -1 : Math.floor(f / 5) % 3;
  const best = Q.hist[Math.max(0, Math.min(299, gB))];
  const lastTunnel = (Q.tunnel as number[]).filter((t) => t <= gB).pop();
  const tunnelBanner = lastTunnel !== undefined ? 1 - ramp(f, 0, 1) * 0 : 0;

  const sphX = [-2.15, 0, 2.15];
  const sphLabels = sphX.map((x) => project(cam, [x, -1.4, 0]));

  return (
    <AbsoluteFill style={{background: C.bg}}>
      <Dust n={60} seed={5} alpha={0.3} />
      <ThreeCanvas width={1920} height={1080} camera={{fov: 38, position: [0, 0, 9]}} gl={{antialias: true}}>
        <color attach="background" args={['#07080B']} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[3, 5, 4]} intensity={1.6} />
        <CamRig cam={cam} />
        <Stars n={400} spread={[40, 24, 30]} center={[0, 0, -10]} size={0.08} opacity={0.45} />
        {f < A_END + 6
          ? sphX.map((x, i) => (
              <Bloch key={i} pos={[x, 0, 0]} R={0.9} thetaPi={thA[i]} appear={clamp01(inA) * (1 - outA)} shimmer={1 - settle} color={settle > 0.5 && [1, 0, 1][i] === 0 ? '#C9D3E0' : C.cyan} />
            ))
          : null}
        {inB > 0 ? <Register gen={gB} o={inB} tunnel={tunnel} /> : null}
      </ThreeCanvas>
      <Vignette k={0.7} />

      <Kicker num="02" text="THE QUANTUM-INSPIRED IDEA" start={-30} end={SWARM_DUR + 20} />

      {/* ── part A overlays */}
      <Title lines={[tk('Three Q-bits per flow'), [{w: 'pick'}, {w: '1'}, {w: 'of'}, {w: '8', c: C.cyan, glow: true}, {w: 'paths.'}]]} start={8} end={A_END - 8} size={64} y={140} />
      <div style={{position: 'absolute', left: 120, top: 344, width: 780, ...fu(sp(20, {damping: 200}), outA)}}>
        <Label size={19} style={{marginBottom: 14, whiteSpace: 'nowrap'}}>
          Flow NY → WA · {FT.gbps} Gbps · 8 paths from Yen’s algorithm
        </Label>
        {FT.cands.map((c: {path: string[]; ms: number}, i: number) => {
          const on = i === idx && f < 196;
          const win = i === FT.chosen && settle > 0.5;
          const hot = c.path.join('-').includes('PA-IL') || c.path.join('-').includes('IL-PA');
          const p = sp(26 + i * 3, {damping: 200});
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 18,
                height: 56,
                marginBottom: 6,
                paddingLeft: 12,
                borderRadius: 12,
                background: win ? rgba(C.cyan, 0.14) : on ? 'rgba(255,255,255,0.06)' : 'transparent',
                border: `1.5px solid ${win ? rgba(C.cyan, 0.7) : on ? 'rgba(255,255,255,0.18)' : 'transparent'}`,
                boxShadow: win ? `0 0 30px ${rgba(C.cyan, 0.25)}` : 'none',
                opacity: clamp01(p) * (settle > 0.5 && !win ? 0.45 : 1),
              }}
            >
              <span style={{fontFamily: MONO, fontSize: 24, fontWeight: 700, color: win || on ? C.cyan : C.sec, width: 64}}>{i.toString(2).padStart(3, '0')}</span>
              <span style={{fontFamily: MONO, fontSize: 22, color: win ? C.text : '#AEB6C2', flex: 1, whiteSpace: 'nowrap'}}>
                {c.path.map((n, k) => (
                  <React.Fragment key={k}>
                    {k ? <span style={{color: C.faint}}>–</span> : null}
                    <span style={{color: hot && ((n === 'IL' && (c.path[k - 1] === 'PA' || c.path[k + 1] === 'PA')) || (n === 'PA' && (c.path[k - 1] === 'IL' || c.path[k + 1] === 'IL'))) ? C.red : undefined}}>{n}</span>
                  </React.Fragment>
                ))}
              </span>
              <span style={{fontFamily: MONO, fontSize: 21, color: C.sec, width: 120, textAlign: 'right', paddingRight: 16, whiteSpace: 'nowrap'}}>{c.ms.toFixed(1)} ms</span>
            </div>
          );
        })}
      </div>
      {sphLabels.map((l, i) => (
        <div key={i} style={{position: 'absolute', left: l.x, top: l.y, transform: 'translate(-50%, 0)', textAlign: 'center', ...fu(sp(30 + i * 4, {damping: 200}), outA)}}>
          <div style={{fontFamily: MONO, fontSize: 64, fontWeight: 700, color: settle > 0.5 ? ([1, 0, 1][i] ? C.cyan : C.text) : '#8F6BFF', lineHeight: 1}}>
            {settle > 0.5 ? [1, 0, 1][i] : likely[i] ? '1?' : '0?'}
          </div>
          <div style={{fontFamily: MONO, fontSize: 20, color: C.sec, marginTop: 8, whiteSpace: 'nowrap'}}>
            Q-bit {i + 1} · P(1) {pA[i].toFixed(2)}
          </div>
        </div>
      ))}
      <div style={{position: 'absolute', right: 120, top: 160, textAlign: 'right', fontFamily: MONO, ...fu(sp(30, {damping: 200}), outA)}}>
        <Label size={19}>Generation</Label>
        <div style={{fontSize: 64, fontWeight: 700, color: C.text, fontVariantNumeric: 'tabular-nums', marginTop: 6}}>{gA}</div>
      </div>
      <div style={{position: 'absolute', right: 120, top: 870, textAlign: 'right', ...fu(sp(200, {damping: 22}), outA)}}>
        <div style={{fontFamily: INTER, fontSize: 36, fontWeight: 650, color: C.text}}>
          101 → path #5 · <span style={{color: C.cyan}}>avoids the 115% IL–PA link</span>
        </div>
      </div>

      {/* ── part B overlays */}
      <Title lines={[tk('90 Q-bits. 16 plans a generation.'), [{w: 'The'}, {w: 'swarm'}, {w: 'collapses', c: C.cyan, glow: true}, {w: 'onto'}, {w: 'a'}, {w: 'plan.'}]]} start={A_END + 6} size={58} y={140} />
      <div style={{position: 'absolute', left: 120, top: 340, width: 560}}>
        {LOOP.map((s, i) => {
          const p = sp(A_END + 20 + i * 6, {damping: 200});
          const on = i === loopStep || (i === 3 && tunnel > 0);
          const col = i === 3 ? C.amber : C.cyan;
          return (
            <div key={i} style={{position: 'relative', display: 'flex', gap: 22, alignItems: 'center', marginBottom: 22, ...fu(p), opacity: clamp01(p) * (on ? 1 : 0.5)}}>
              <div style={{width: 18, height: 18, borderRadius: 9, flex: '0 0 18px', background: on ? col : 'transparent', border: `2px solid ${col}`, boxShadow: on ? `0 0 20px ${col}` : 'none'}} />
              <div>
                <div style={{fontFamily: INTER, fontSize: 34, fontWeight: 650, color: on ? C.text : '#AEB6C2'}}>{s.h}</div>
                <div style={{fontFamily: INTER, fontSize: 24, color: C.sec, marginTop: 2}}>{s.d}</div>
              </div>
            </div>
          );
        })}
        <div style={{position: 'absolute', left: 8, top: 18, width: 2, height: 330, background: `linear-gradient(${rgba(C.cyan, 0.5)}, ${rgba(C.amber, 0.4)})`, zIndex: -1, opacity: inB}} />
      </div>

      <div style={{position: 'absolute', right: 120, top: 290, display: 'flex', gap: 56, textAlign: 'right', fontFamily: MONO, ...fu(ramp(f, A_END + 10, A_END + 30))}}>
        <div>
          <Label size={19}>Generation</Label>
          <div style={{fontSize: 60, fontWeight: 700, color: C.text, fontVariantNumeric: 'tabular-nums', marginTop: 6}}>{gB + 1}<span style={{fontSize: 28, color: C.dim}}> / 300</span></div>
        </div>
        <div>
          <Label size={19}>Plans scored</Label>
          <div style={{fontSize: 60, fontWeight: 700, color: C.text, fontVariantNumeric: 'tabular-nums', marginTop: 6}}>{fmt((gB + 1) * 16)}</div>
        </div>
        <div>
          <Label size={19}>Best J</Label>
          <div style={{fontSize: 60, fontWeight: 700, color: C.cyan, fontVariantNumeric: 'tabular-nums', marginTop: 6}}>{best.toFixed(1)}</div>
        </div>
      </div>

      {lastTunnel !== undefined ? (
        <div style={{position: 'absolute', right: 120, top: 836, textAlign: 'right', fontFamily: MONO, fontSize: 24, color: C.amber, opacity: tunnelBanner * (0.6 + 0.4 * tunnel), whiteSpace: 'nowrap'}}>
          ⟲ tunnelling at gen {(Q.tunnel as number[]).filter((t) => t <= gB).join(' & ')} · 15% of Q-bits back to π/4
        </div>
      ) : null}

      <div style={{position: 'absolute', left: 120, right: 120, top: 884, ...fu(ramp(f, A_END + 40, A_END + 60))}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 30, padding: '22px 30px', borderRadius: 18, background: 'rgba(14,18,25,0.85)', border: `1px solid ${rgba(C.blue, 0.3)}`}}>
          <Label size={19} color={C.blue}>
            Cost
          </Label>
          <div style={{fontFamily: MONO, fontSize: 27, color: C.text, whiteSpace: 'nowrap'}}>
            J = traffic-weighted latency + 100·max(0, MLU − 0.8) + 50·dropped Gbps + 20·SLA overshoot
          </div>
        </div>
      </div>
      <div style={{position: 'absolute', left: 760, top: 838, fontFamily: MONO, fontSize: 20, color: C.dim, letterSpacing: '0.06em', ...fu(ramp(f, A_END + 30, A_END + 50), lastTunnel !== undefined ? 1 : 0)}}>
        COLOUR = P(1) · GREY 0 · VIOLET UNDECIDED · CYAN 1
      </div>
    </AbsoluteFill>
  );
};
