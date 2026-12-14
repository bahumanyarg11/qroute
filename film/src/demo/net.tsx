import React from 'react';
import * as THREE from 'three';
import {useCurrentFrame} from 'remotion';
import {C, DD, MONO, clamp01, hash, lerp, mixHex, rgba, utilColor} from './kit';
import {CamSpec, Glow, Points, Rod, V3, project} from './three-kit';

/* NSFNET-14 in 3D: the same node positions as app/engine.py, laid on the floor plane. */
export const NODES: {id: string; x: number; y: number}[] = DD.net.nodes;
export const LINKS: string[] = DD.net.links; // sorted 'A-B' keys
export const FLOWS: {src: string; dst: string; gbps: number}[] = DD.net.flows;
export const CANDS: string[][][] = DD.net.cands;
export const CUT = 'NY-PA';

const SCALE = 42;
export const npos = (id: string, off: V3 = [0, 0, 0], s = 1): V3 => {
  const n = NODES.find((m) => m.id === id)!;
  return [((n.x - 307.5) / SCALE) * s + off[0], off[1], ((n.y - 165) / SCALE) * s + off[2]];
};
export const lkey = (a: string, b: string) => [a, b].sort().join('-');
export const LIDX: Record<string, number> = Object.fromEntries(LINKS.map((k, i) => [k, i]));
export const utilOf = (arr: number[], a: string, b: string) => arr[LIDX[lkey(a, b)]] ?? 0;

/** Decode the best Q-bit string of a generation into one path per flow (bits @ [4,2,1]) % K, as engine.qiea does. */
export const decodePlan = (bits: string): string[][] =>
  FLOWS.map((_, fi) => {
    const v = (+bits[fi * 3] * 4 + +bits[fi * 3 + 1] * 2 + +bits[fi * 3 + 2]) % CANDS[fi].length;
    return CANDS[fi][v];
  });

type Poly = {pts: V3[]; cum: number[]; L: number};
const polyCache = new Map<string, Poly>();
const polyOf = (path: string[], off: V3, s: number): Poly => {
  const key = path.join('>') + '|' + off.join(',') + '|' + s;
  const hit = polyCache.get(key);
  if (hit) return hit;
  const pts = path.map((id) => npos(id, off, s));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
  }
  const p = {pts, cum, L: cum[cum.length - 1]};
  polyCache.set(key, p);
  return p;
};
const along = (poly: Poly, t: number): {p: V3; seg: number} => {
  const d = t * poly.L;
  let i = 1;
  while (i < poly.cum.length - 1 && poly.cum[i] < d) i++;
  const a = poly.pts[i - 1];
  const b = poly.pts[i];
  const k = (d - poly.cum[i - 1]) / Math.max(1e-6, poly.cum[i] - poly.cum[i - 1]);
  return {p: [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)], seg: i - 1};
};

export type NetProps = {
  util: number[]; // per LINKS index
  paths: string[][] | null; // packets follow these (per flow)
  off?: V3;
  s?: number;
  reveal?: number; // 0..1 draw-in
  cutAt?: number | null; // frame of the fibre cut (local)
  tint?: number; // 0..1 → links lean blue (Q-Route look)
  packets?: number; // packet density multiplier
  packetColor?: string;
  dropFx?: boolean;
  hot?: number; // 0..1 emphasise overloaded links
  dim?: number; // 0..1 fade whole network
  nodeGlow?: number;
  highlight?: {path: string[]; color: string; t: number} | null;
};

export const Net3D: React.FC<NetProps> = ({
  util,
  paths,
  off = [0, 0, 0],
  s = 1,
  reveal = 1,
  cutAt = null,
  tint = 0,
  packets = 1,
  packetColor = '#E6F2FF',
  dropFx = true,
  hot = 1,
  dim = 0,
  nodeGlow = 1,
  highlight = null,
}) => {
  const f = useCurrentFrame();
  const vis = 1 - dim;
  const els: React.ReactNode[] = [];
  const pts: {p: V3; c: string; o?: number}[] = [];
  const cutA = cutAt === null ? -1 : f - cutAt;

  LINKS.forEach((k, i) => {
    const [a, b] = k.split('-');
    const A = npos(a, off, s);
    const B = npos(b, off, s);
    const order = (A[0] - off[0]) / (16 * s) + 0.5;
    const d = clamp01((reveal - order * 0.55) / 0.45);
    if (d <= 0) return;
    const u = util[i] ?? 0;
    let col = utilColor(u);
    if (tint > 0) col = mixHex(col, mixHex('#2F6BFF', C.cyan, clamp01(u / 0.9)), tint * 0.55);
    const over = clamp01((u - 1) / 0.12) * hot;
    const pul = over > 0 ? 0.6 + 0.4 * Math.sin(f * 0.35 + i) : 0;
    const r = (0.035 + 0.06 * clamp01((u - 0.85) / 0.3)) * s;
    if (k === CUT && cutA >= 0) {
      // snapped fibre: two halves recoil, glowing ends cool down
      const gap = Math.min(0.5, 0.04 + cutA * 0.03) + 0.02 * Math.sin(cutA * 0.9) * Math.exp(-cutA / 12);
      const cool = clamp01(cutA / 40);
      const cc = mixHex(C.red, '#4A5361', cool);
      els.push(<Rod key={k + 'a'} a={A} b={B} t0={0} t1={0.5 - gap / 2} r={r} color={cc} opacity={vis * (0.9 - 0.4 * cool)} basic />);
      els.push(<Rod key={k + 'b'} a={A} b={B} t0={0.5 + gap / 2} t1={1} r={r} color={cc} opacity={vis * (0.9 - 0.4 * cool)} basic />);
      const m0: V3 = [lerp(A[0], B[0], 0.5 - gap / 2), A[1], lerp(A[2], B[2], 0.5 - gap / 2)];
      const m1: V3 = [lerp(A[0], B[0], 0.5 + gap / 2), A[1], lerp(A[2], B[2], 0.5 + gap / 2)];
      els.push(<Glow key={k + 'g0'} pos={m0} color={C.red} size={1.6 * s * (1 - cool * 0.7)} opacity={vis * (1 - cool * 0.6)} />);
      els.push(<Glow key={k + 'g1'} pos={m1} color={C.red} size={1.6 * s * (1 - cool * 0.7)} opacity={vis * (1 - cool * 0.6)} />);
      // sparks
      if (cutA < 60) {
        for (let j = 0; j < 70; j++) {
          const h1 = hash(j * 3.1), h2 = hash(j * 7.7), h3 = hash(j * 1.9);
          const t = cutA / 60;
          const sp = (0.6 + h3 * 2.4) * s;
          const ang = h1 * Math.PI * 2;
          const vy = (0.4 + h2 * 1.6) * s;
          const x = (A[0] + B[0]) / 2 + Math.cos(ang) * sp * t * 2.2;
          const z = (A[2] + B[2]) / 2 + Math.sin(ang) * sp * t * 2.2;
          const y = A[1] + vy * t * 3 - 4.5 * t * t * s;
          pts.push({p: [x, y, z], c: j % 3 ? '#FFB27A' : C.red, o: (1 - t) * vis});
        }
      }
      return;
    }
    els.push(
      <Rod key={k} a={A} b={B} t1={d} r={r} color={col} opacity={vis} basic />,
    );
    els.push(
      <Rod key={k + 'h'} a={A} b={B} t1={d} r={r * (2.6 + 0.8 * over * pul)} color={col} opacity={vis * (0.1 + 0.08 * clamp01(u) + 0.14 * over * pul)} additive />,
    );
    if (over > 0.02) {
      for (let g = 0; g < 3; g++) {
        const tt = 0.25 + g * 0.25;
        els.push(<Glow key={k + 'hg' + g} pos={[lerp(A[0], B[0], tt), A[1] + 0.05, lerp(A[2], B[2], tt)]} color={C.red} size={(1.5 + 0.5 * pul) * s} opacity={vis * 0.42 * over} />);
      }
      // dropped packets falling off the overloaded fibre
      if (dropFx) {
        const rate = Math.min(14, 4 + (u - 1) * 60);
        for (let j = 0; j < rate; j++) {
          const life = 34;
          const born = Math.floor((f + hash(i * 9 + j) * life) / life);
          const a2 = ((f + hash(i * 9 + j) * life) % life) / life;
          const tpos = hash(i * 13 + j * 5 + born * 1.7);
          const x = lerp(A[0], B[0], tpos) + (hash(j + born) - 0.5) * 0.2 * s;
          const z = lerp(A[2], B[2], tpos) + (hash(j * 2 + born) - 0.5) * 0.2 * s;
          pts.push({p: [x, A[1] - a2 * a2 * 1.8 * s, z], c: C.red, o: (1 - a2) * vis * over});
        }
      }
    }
  });

  // nodes
  NODES.forEach((n) => {
    const P = npos(n.id, off, s);
    const order = (P[0] - off[0]) / (16 * s) + 0.5;
    const pop = clamp01((reveal - order * 0.5) / 0.25);
    if (pop <= 0) return;
    const e = pop < 1 ? Math.sin(pop * Math.PI * 0.5) * (1 + 0.25 * Math.sin(pop * Math.PI)) : 1;
    els.push(
      <mesh key={'n' + n.id} position={P} scale={0.17 * s * e}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshBasicMaterial color={mixHex('#DDE7F5', C.cyan, tint * 0.3)} transparent opacity={vis} toneMapped={false} />
      </mesh>,
    );
    els.push(<Glow key={'ng' + n.id} pos={P} color={tint > 0.5 ? C.cyan : '#9CC8FF'} size={1.25 * s * e * nodeGlow} opacity={0.55 * vis} />);
  });

  // packets along each flow's path
  if (paths && packets > 0) {
    paths.forEach((path, fi) => {
      if (!path || path.length < 2) return;
      const poly = polyOf(path, off, s);
      const n = Math.max(1, Math.round(FLOWS[fi].gbps * 2.2 * packets));
      for (let k = 0; k < n; k++) {
        const speed = 0.06 * s;
        const ph = (((f * speed) / poly.L + k / n + hash(fi * 31 + k) * 0.05) % 1 + 1) % 1;
        const {p, seg} = along(poly, ph);
        let c = packetColor;
        let o = vis * clamp01(reveal * 1.5 - 0.5);
        const lk = lkey(path[seg], path[seg + 1]);
        if (lk === CUT && cutA >= 0) {
          // in flight on the cut fibre: lost
          if (cutA > 2) continue;
          c = C.red;
        }
        const u = utilOf(util, path[seg], path[seg + 1]);
        if (u > 1 && hot > 0) c = mixHex(packetColor, '#FF9C95', 0.6 * hot);
        const lift = 0.06 * s;
        pts.push({p: [p[0], p[1] + lift, p[2]], c, o});
      }
    });
  }

  if (highlight && highlight.t > 0) {
    const poly = polyOf(highlight.path, off, s);
    for (let i = 1; i < poly.pts.length; i++) {
      const t0 = poly.cum[i - 1] / poly.L;
      const t1 = poly.cum[i] / poly.L;
      const tt = clamp01((highlight.t - t0) / (t1 - t0));
      if (tt <= 0) continue;
      const a = poly.pts[i - 1];
      const b = poly.pts[i];
      els.push(<Rod key={'hl' + i} a={[a[0], a[1] + 0.02, a[2]]} b={[b[0], b[1] + 0.02, b[2]]} t1={tt} r={0.075 * s} color={highlight.color} basic />);
      els.push(<Rod key={'hlg' + i} a={a} b={b} t1={tt} r={0.3 * s} color={highlight.color} opacity={0.25} additive />);
    }
    const head = along(poly, clamp01(highlight.t));
    if (highlight.t < 1) els.push(<Glow key="hlh" pos={head.p} color={highlight.color} size={1.6 * s} opacity={0.9} />);
  }

  return (
    <group>
      {els}
      <Points pts={pts} size={0.42 * s} />
    </group>
  );
};

/* HTML labels for nodes (projected with the same camera). */
export const NetLabels: React.FC<{cam: CamSpec; off?: V3; s?: number; opacity?: number; size?: number; skip?: string[]}> = ({
  cam,
  off = [0, 0, 0],
  s = 1,
  opacity = 1,
  size = 19,
  skip = [],
}) => {
  if (opacity <= 0.01) return null;
  return (
    <>
      {NODES.filter((n) => !skip.includes(n.id)).map((n) => {
        const P = npos(n.id, off, s);
        const pr = project(cam, [P[0], P[1] + 0.32 * s, P[2]]);
        if (!pr.ok) return null;
        return (
          <div
            key={n.id}
            style={{
              position: 'absolute',
              left: pr.x,
              top: pr.y,
              transform: 'translate(-50%, -100%)',
              fontFamily: MONO,
              fontSize: size,
              fontWeight: 600,
              letterSpacing: '0.06em',
              color: '#C9D3E0',
              textShadow: '0 0 6px #07080B, 0 0 12px #07080B, 0 2px 3px #07080B',
              opacity,
              whiteSpace: 'nowrap',
            }}
          >
            {n.id}
          </div>
        );
      })}
    </>
  );
};

/* A floating % pill at a link's midpoint. */
export const LinkPill: React.FC<{cam: CamSpec; link: string; text: string; color: string; p: number; off?: V3; s?: number; dy?: number; size?: number}> = ({
  cam,
  link,
  text,
  color,
  p,
  off = [0, 0, 0],
  s = 1,
  dy = -46,
  size = 26,
}) => {
  if (p <= 0.01) return null;
  const [a, b] = link.split('-');
  const A = npos(a, off, s);
  const B = npos(b, off, s);
  const pr = project(cam, [(A[0] + B[0]) / 2, 0, (A[2] + B[2]) / 2]);
  return (
    <div
      style={{
        position: 'absolute',
        left: pr.x,
        top: pr.y + dy,
        transform: `translate(-50%, -50%) scale(${0.7 + 0.3 * clamp01(p)})`,
        opacity: clamp01(p),
        padding: '6px 14px',
        borderRadius: 10,
        background: 'rgba(7,8,11,0.85)',
        border: `1.5px solid ${rgba(color, 0.75)}`,
        boxShadow: `0 0 24px ${rgba(color, 0.35)}`,
        fontFamily: MONO,
        fontSize: size,
        fontWeight: 700,
        color,
        whiteSpace: 'nowrap',
      }}
    >
      {text}
    </div>
  );
};

/* Fog + lights shared by network scenes. */
export const SceneAtmos: React.FC<{fog?: [number, number]}> = ({fog = [18, 60]}) => (
  <>
    <color attach="background" args={['#07080B']} />
    <fog attach="fog" args={['#07080B', fog[0], fog[1]]} />
    <ambientLight intensity={0.6} />
    <directionalLight position={[5, 10, 6]} intensity={1.4} />
  </>
);

export {THREE};
