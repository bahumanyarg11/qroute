import React from 'react';
import * as THREE from 'three';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {C, DD, INTER, MONO, CL, EIO, EOUT, EIN, clamp01, fu, hash, lerp, mixHex, ramp, rgba, Title, tk, useSp, Vignette, Kicker, Label} from '../kit';
import {CamRig, CurveTube, Glow, Points, Stars, Floor, orbit, project, shiftCam, V3} from '../three-kit';
import {LinkPill, Net3D, NetLabels, SceneAtmos, npos} from '../net';

/*
 * The quantum-inspired idea, shown on the network instead of on a Bloch sphere.
 * One real flow (NY → WA) has 8 candidate routes. Its 3 Q-bits hold all 8 at once (superposition),
 * sampling picks one (measure), the gate rotates the Q-bits toward the best whole-network plan (rotate),
 * and a clamp keeps a little exploration alive. Every probability is the real population-mean P(1)
 * of this flow's Q-bits, generation by generation (demo_data.json → qiea.p1).
 */

export const QBIT_DUR = 480;
const PH = {rise: 30, measure: 124, learn: 222, settle: 414};
const Q = DD.qiea;
const FT = Q.feature;
const FI: number = FT.index;
const CANDS: {path: string[]; ms: number}[] = FT.cands;
const WIN: number = FT.chosen; // route 5 (bits 101)
const U = DD.net.util;

const isHot = (p: string[]) => p.some((n, k) => k > 0 && ((n === 'IL' && p[k - 1] === 'PA') || (n === 'PA' && p[k - 1] === 'IL')));
const bits3 = (v: number) => v.toString(2).padStart(3, '0');
const routeProbs = (p: number[]) => Array.from({length: 8}, (_, v) => (v & 4 ? p[0] : 1 - p[0]) * (v & 2 ? p[1] : 1 - p[1]) * (v & 1 ? p[2] : 1 - p[2]));
const p1At = (g: number): number[] => {
  const a = Math.max(0, Math.min(299, Math.floor(g)));
  const b = Math.min(299, a + 1);
  const k = g - a;
  return [0, 1, 2].map((i) => lerp(Q.p1[a][FI][i], Q.p1[b][FI][i], k));
};

// learn phase: real generations 0 → 299, slowed down around the swing at gen 168
const genAt = (f: number) => {
  const t = f - PH.learn;
  if (t <= 0) return 0;
  return interpolate(t, [0, 80, 150, PH.settle - PH.learn], [0, 130, 215, 299], {...CL, easing: Easing.inOut(Easing.sin)});
};

// each candidate route floats on its own layer above the map
const LIFT = (r: number) => 0.42 + r * 0.2;
const RIBBONS: V3[][] = CANDS.map((c, r) => {
  const out: V3[] = [];
  c.path.forEach((id, k) => {
    const q = npos(id);
    if (k === 0) out.push([q[0], 0.08, q[2]]);
    out.push([q[0], LIFT(r), q[2]]);
    if (k === c.path.length - 1) out.push([q[0], 0.08, q[2]]);
  });
  return out;
});
const CURVES = RIBBONS.map((pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'));
const at = (r: number, t: number): V3 => {
  const v = CURVES[r].getPointAt(Math.max(0, Math.min(1, t)));
  return [v.x, v.y, v.z];
};

const probColor = (p: number) => (p < 0.25 ? mixHex('#6B4FD8', '#8F6BFF', p / 0.25) : mixHex('#8F6BFF', C.cyan, clamp01((p - 0.25) / 0.5)));

const STEPS = [
  {h: 'Superposition', d: <>3 Q-bits per flow → 2³ = 8 routes, each about <b style={{color: C.text}}>12.5%</b> likely</>},
  {h: 'Measure', d: <>sampling collapses the Q-bits to <b style={{color: C.text}}>one route</b> for this plan</>},
  {h: 'Rotate', d: <>each generation, gates turn the Q-bits toward the <b style={{color: C.cyan}}>best whole-network plan</b></>},
  {h: 'Clamp', d: <>θ stays in [0.03π, 0.47π]: <b style={{color: C.amber}}>never 100% sure</b>, so it keeps exploring</>},
];

export const QBit: React.FC = () => {
  const f = useCurrentFrame();
  const sp = useSp();

  const base = orbit([0, 0.6, 0.3], -0.16 + 0.00045 * f, 0.62, 23.5, 36);
  const cam = shiftCam(base, -5.6, 0.55);

  const g = genAt(f);
  const learning = f >= PH.learn;
  const p1 = f < PH.learn ? [0.5, 0.5, 0.5] : p1At(g);
  const probs = routeProbs(p1);
  const lead = probs.indexOf(Math.max(...probs));
  const step = f < PH.measure ? 0 : f < PH.learn ? 1 : f < PH.settle ? 2 : 3;
  const settle = ramp(f, PH.settle, PH.settle + 30, EOUT);

  // measurement: the first real samples of this flow's register (population member 0)
  const SM = 12;
  const mI = Math.floor((f - PH.measure - 6) / SM);
  const mK = (f - PH.measure - 6) % SM;
  const measuring = f >= PH.measure + 6 && mI >= 0 && mI < 8;
  const sampled = measuring ? parseInt(FT.bits[mI].join(''), 2) : -1;

  // ribbons + packets
  const els: React.ReactNode[] = [];
  const pts: {p: V3; c: string; o?: number}[] = [];
  CANDS.forEach((c, r) => {
    const rise = ramp(f, PH.rise + r * 7, PH.rise + r * 7 + 26, EOUT);
    if (rise <= 0) return;
    const pr = probs[r];
    const lvl = Math.sqrt(pr); // 12.5% → 0.35, 96% → 0.98
    const win = r === WIN ? settle : 0;
    const col = mixHex(probColor(pr), C.cyan, win);
    const o = (0.16 + 0.84 * lvl) * (sampled >= 0 && sampled !== r ? 0.55 : 1);
    els.push(<CurveTube key={'rb' + r} pts={RIBBONS[r]} r={0.035} color={col} progress={rise} opacity={o} segs={90} />);
    els.push(<CurveTube key={'rg' + r} pts={RIBBONS[r]} r={0.15} color={col} progress={rise} opacity={0.05 + 0.22 * pr + 0.12 * win} additive segs={90} />);
    // probability flowing along the route: more packets on likelier routes
    const n = Math.round(3 + 26 * pr);
    for (let k = 0; k < n; k++) {
      const t = (((f * 0.012 + k / n + hash(r * 31 + k) * 0.08) % 1) + 1) % 1;
      if (t > rise) continue;
      for (let tr = 0; tr < 3; tr++) pts.push({p: at(r, t - tr * 0.006), c: tr ? col : '#EAF8FF', o: (0.35 + 0.65 * lvl) * (1 - tr / 3)});
    }
  });
  if (sampled >= 0) {
    const prog = ramp(mK, 0, 8, EOUT);
    const fade = 1 - ramp(mK, 8, SM);
    els.push(<CurveTube key={'s' + mI} pts={RIBBONS[sampled]} r={0.07} color="#FFFFFF" progress={prog} opacity={fade} segs={90} />);
    els.push(<CurveTube key={'sg' + mI} pts={RIBBONS[sampled]} r={0.26} color={C.cyan} progress={prog} opacity={0.35 * fade} additive segs={90} />);
    els.push(<Glow key="comet" pos={at(sampled, prog)} color="#FFFFFF" size={1.6} opacity={fade} />);
  }
  // endpoints
  const ny = npos('NY');
  const wa = npos('WA');
  els.push(<Glow key="ny" pos={[ny[0], 0.1, ny[2]]} color={C.cyan} size={2.2} opacity={0.9 * ramp(f, 10, 30)} />);
  els.push(<Glow key="wa" pos={[wa[0], 0.1, wa[2]]} color={C.cyan} size={2.2} opacity={0.9 * ramp(f, 10, 30)} />);

  const nyS = project(cam, [ny[0], 0, ny[2]]);
  const waS = project(cam, [wa[0], 0, wa[2]]);

  return (
    <AbsoluteFill style={{background: C.bg}}>
      <ThreeCanvas width={1920} height={1080} camera={{fov: 36, position: [0, 12, 18]}} gl={{antialias: true}}>
        <SceneAtmos fog={[18, 52]} />
        <CamRig cam={cam} />
        <Floor size={70} div={70} color="#1A2433" opacity={0.5} y={-0.25} />
        <Stars n={500} spread={[90, 24, 90]} center={[0, 6, 0]} size={0.16} opacity={0.5} />
        <Net3D util={U.cut} paths={null} reveal={ramp(f, 0, 30, EOUT)} cutAt={-1000} dim={0.45} />
        {els}
        <Points pts={pts} size={0.36} />
      </ThreeCanvas>
      <Vignette k={0.7} />
      <NetLabels cam={cam} opacity={0.75 * ramp(f, 14, 40)} skip={['NY', 'WA']} />
      <LinkPill cam={cam} link="IL-PA" text={`IL–PA ${Math.round(U.cut[DD.net.links.indexOf('IL-PA')] * 100)}% · jammed`} color={C.red} p={sp(70, {damping: 200})} />

      {/* endpoints */}
      {[
        {s: nyS, t: 'NY', d: 'from'},
        {s: waS, t: 'WA', d: 'to'},
      ].map((e) => (
        <div key={e.t} style={{position: 'absolute', left: e.s.x, top: e.s.y + 22, transform: 'translate(-50%,0)', textAlign: 'center', ...fu(sp(18, {damping: 200}))}}>
          <div style={{fontFamily: MONO, fontSize: 30, fontWeight: 700, color: C.cyan, textShadow: `0 0 20px ${rgba(C.cyan, 0.6)}`}}>{e.t}</div>
          <div style={{fontFamily: MONO, fontSize: 16, color: C.sec, letterSpacing: '0.14em'}}>{e.d.toUpperCase()}</div>
        </div>
      ))}

      <Kicker num="02" text="THE QUANTUM-INSPIRED IDEA" start={4} end={QBIT_DUR + 20} />
      <Title lines={[tk("Don't pick one route."), [{w: 'Hold'}, {w: 'all', c: C.cyan, glow: true}, {w: 'eight', c: C.cyan, glow: true}, {w: 'at'}, {w: 'once.'}]]} start={8} size={66} y={140} />

      {/* the 8 candidate routes and their live probabilities */}
      <div style={{position: 'absolute', left: 120, top: 330, width: 680}}>
        <Label size={18} style={{marginBottom: 14, whiteSpace: 'nowrap', ...fu(sp(24, {damping: 200}))}}>
          Flow NY → WA · {FT.gbps} Gbps · 8 candidate routes
        </Label>
        {CANDS.map((c, r) => {
          const p = sp(PH.rise + r * 7, {damping: 200});
          const pr = probs[r];
          const isLead = learning && r === lead && pr > 0.2;
          const isSample = r === sampled && mK < 10;
          const win = r === WIN ? settle : 0;
          const hot = isHot(c.path);
          const on = isLead || isSample;
          const fadeOthers = settle > 0 && r !== WIN ? 1 - 0.45 * settle : 1;
          return (
            <div
              key={r}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                height: 50,
                marginBottom: 6,
                padding: '0 14px',
                borderRadius: 12,
                background: win > 0.5 ? rgba(C.cyan, 0.14) : isSample ? 'rgba(255,255,255,0.10)' : isLead ? rgba(C.cyan, 0.08) : 'rgba(255,255,255,0.02)',
                border: `1.5px solid ${win > 0.5 ? rgba(C.cyan, 0.75) : isSample ? 'rgba(255,255,255,0.5)' : isLead ? rgba(C.cyan, 0.4) : 'rgba(255,255,255,0.05)'}`,
                boxShadow: win > 0.5 ? `0 0 30px ${rgba(C.cyan, 0.25)}` : 'none',
                ...fu(p),
                opacity: clamp01(p) * fadeOthers,
              }}
            >
              <span style={{fontFamily: MONO, fontSize: 24, fontWeight: 700, color: on || win > 0.5 ? C.cyan : '#8F6BFF', width: 56}}>{bits3(r)}</span>
              <span style={{fontFamily: MONO, fontSize: 18, color: '#C2CAD6', flex: 1, whiteSpace: 'nowrap'}}>
                {c.path.map((n, k) => {
                  const red = hot && ((n === 'IL' && (c.path[k - 1] === 'PA' || c.path[k + 1] === 'PA')) || (n === 'PA' && (c.path[k - 1] === 'IL' || c.path[k + 1] === 'IL')));
                  return (
                    <React.Fragment key={k}>
                      {k ? <span style={{color: C.faint}}>–</span> : null}
                      <span style={{color: red ? C.red : undefined}}>{n}</span>
                    </React.Fragment>
                  );
                })}
              </span>
              <div style={{width: 110, height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.07)', overflow: 'hidden'}}>
                <div style={{width: `${Math.max(1.5, pr * 100)}%`, height: '100%', borderRadius: 5, background: `linear-gradient(90deg, #6B4FD8, ${probColor(pr)})`, boxShadow: `0 0 12px ${rgba(probColor(pr), 0.6)}`}} />
              </div>
              <span style={{fontFamily: MONO, fontSize: 22, fontWeight: 650, width: 74, textAlign: 'right', color: pr > 0.3 ? C.cyan : C.text, fontVariantNumeric: 'tabular-nums'}}>
                {(pr * 100).toFixed(pr < 0.1 ? 1 : 0)}%
              </span>
            </div>
          );
        })}
      </div>

      {/* this flow's three Q-bits */}
      <div style={{position: 'absolute', right: 120, top: 92, textAlign: 'right', ...fu(sp(40, {damping: 200}))}}>
        <Label size={18}>This flow’s 3 Q-bits · P(1)</Label>
        <div style={{display: 'flex', gap: 26, marginTop: 14, justifyContent: 'flex-end'}}>
          {p1.map((v, i) => {
            const meas = sampled >= 0 && mK < 10 ? FT.bits[mI][i] : null;
            return (
              <div key={i} style={{width: 170, textAlign: 'left'}}>
                <div style={{display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 18, color: C.sec}}>
                  <span>q{i + 1}</span>
                  <span style={{color: meas === null ? C.cyan : meas ? C.cyan : C.text, fontWeight: 700, fontSize: 22}}>{meas === null ? v.toFixed(2) : `→ ${meas}`}</span>
                </div>
                <div style={{height: 12, borderRadius: 6, marginTop: 8, background: 'rgba(255,255,255,0.08)', overflow: 'hidden', position: 'relative'}}>
                  <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${v * 100}%`, background: `linear-gradient(90deg, #8F6BFF, ${C.cyan})`}} />
                  <div style={{position: 'absolute', left: '3%', top: 0, bottom: 0, width: 2, background: rgba(C.amber, 0.8 * settle)}} />
                  <div style={{position: 'absolute', left: '97%', top: 0, bottom: 0, width: 2, background: rgba(C.amber, 0.8 * settle)}} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* sample chips */}
      <div style={{position: 'absolute', right: 120, top: 210, display: 'flex', gap: 8, alignItems: 'center', ...fu(ramp(f, PH.measure, PH.measure + 12), ramp(f, PH.learn + 10, PH.learn + 24))}}>
        <Label size={16} style={{marginRight: 10}}>Samples</Label>
        {Array.from({length: 8}, (_, i) => {
          const on = f >= PH.measure + 6 + i * SM;
          const v = parseInt(FT.bits[i].join(''), 2);
          return (
            <div key={i} style={{padding: '6px 10px', borderRadius: 8, fontFamily: MONO, fontSize: 18, fontWeight: 700, color: on ? C.text : C.faint, background: on ? 'rgba(255,255,255,0.06)' : 'transparent', border: `1px solid ${on ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.05)'}`, whiteSpace: 'nowrap'}}>
              {on ? (
                <>
                  {bits3(v)}
                  <span style={{color: C.sec, fontWeight: 500}}> → {v}</span>
                </>
              ) : '···'}
            </div>
          );
        })}
      </div>

      {/* generation readout */}
      <div style={{position: 'absolute', right: 120, top: 200, textAlign: 'right', fontFamily: MONO, ...fu(ramp(f, PH.learn + 14, PH.learn + 30))}}>
        <Label size={18}>Generation</Label>
        <div style={{fontSize: 64, fontWeight: 700, color: C.text, fontVariantNumeric: 'tabular-nums', marginTop: 4}}>
          {Math.round(g) + 1}
          <span style={{fontSize: 28, color: C.dim}}> / 300</span>
        </div>
      </div>

      {/* the winner */}
      <div
        style={{
          position: 'absolute',
          right: 120,
          top: 862,
          padding: '12px 22px',
          borderRadius: 14,
          background: 'rgba(7,12,18,0.86)',
          border: `1.5px solid ${rgba(C.cyan, 0.7)}`,
          boxShadow: `0 0 30px ${rgba(C.cyan, 0.3)}`,
          whiteSpace: 'nowrap',
          fontFamily: MONO,
          fontSize: 26,
          color: C.text,
          ...fu(ramp(f, PH.settle + 14, PH.settle + 30, EOUT)),
        }}
      >
        <span style={{color: C.cyan, fontWeight: 700}}>101 → route 5</span> · {CANDS[WIN].ms.toFixed(1)} ms · <span style={{color: C.green}}>avoids IL–PA</span>
      </div>

      {/* the swing at gen 168 */}
      <div
        style={{
          position: 'absolute',
          right: 120,
          top: 858,
          textAlign: 'right',
          fontFamily: INTER,
          fontSize: 28,
          fontWeight: 560,
          color: C.text,
          maxWidth: 640,
          lineHeight: 1.3,
          ...fu(ramp(g, 163, 171), ramp(f, PH.settle, PH.settle + 12)),
        }}
      >
        Gen 168: a better <span style={{color: C.cyan}}>whole-network</span> plan appears.
        <br />
        <span style={{color: C.sec}}>The Q-bits swing from route 7 to route 5.</span>
      </div>

      {/* stepper */}
      <div style={{position: 'absolute', left: 120, top: 852, display: 'flex', gap: 12, ...fu(sp(60, {damping: 200}))}}>
        {STEPS.map((s, i) => {
          const on = step === i;
          const col = i === 3 ? C.amber : C.cyan;
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 18px 10px 10px',
                borderRadius: 26,
                background: on ? rgba(col, 0.16) : 'rgba(255,255,255,0.03)',
                border: `1.5px solid ${on ? rgba(col, 0.8) : 'rgba(255,255,255,0.08)'}`,
                boxShadow: on ? `0 0 24px ${rgba(col, 0.3)}` : 'none',
                opacity: on ? 1 : step > i ? 0.65 : 0.45,
              }}
            >
              <span style={{width: 32, height: 32, borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 17, fontWeight: 700, background: on ? col : 'transparent', color: on ? C.bg : col, border: `1.5px solid ${col}`}}>
                {i + 1}
              </span>
              <span style={{fontFamily: INTER, fontSize: 26, fontWeight: 650, color: on ? C.text : '#AEB6C2'}}>{s.h}</span>
            </div>
          );
        })}
      </div>
      <div style={{position: 'absolute', left: 122, top: 930, width: 1100, fontFamily: INTER, fontSize: 28, fontWeight: 480, color: C.sec, ...fu(sp(66, {damping: 200}))}}>
        {STEPS[step].d}
      </div>
    </AbsoluteFill>
  );
};
