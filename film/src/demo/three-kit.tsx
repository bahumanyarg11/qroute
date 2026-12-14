import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {useCurrentFrame} from 'remotion';
import {hash} from './kit';

export type V3 = [number, number, number];
export type CamSpec = {pos: V3; target: V3; fov?: number; roll?: number};

const W = 1920;
const H = 1080;

/** Apply a camera spec to the R3F camera every frame. */
export const CamRig: React.FC<{cam: CamSpec}> = ({cam}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  camera.position.set(...cam.pos);
  camera.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0);
  camera.lookAt(...cam.target);
  if (cam.fov && camera.fov !== cam.fov) {
    camera.fov = cam.fov;
  }
  camera.near = 0.1;
  camera.far = 400;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return null;
};

/** Project a world point to screen pixels with the same camera spec as CamRig. */
const _cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 400);
const _v = new THREE.Vector3();
export const project = (cam: CamSpec, p: V3): {x: number; y: number; z: number; ok: boolean} => {
  _cam.fov = cam.fov ?? 40;
  _cam.aspect = W / H;
  _cam.position.set(...cam.pos);
  _cam.up.set(Math.sin(cam.roll ?? 0), Math.cos(cam.roll ?? 0), 0);
  _cam.lookAt(...cam.target);
  _cam.updateProjectionMatrix();
  _cam.updateMatrixWorld();
  _v.set(...p).project(_cam);
  return {x: (_v.x * 0.5 + 0.5) * W, y: (-_v.y * 0.5 + 0.5) * H, z: _v.z, ok: _v.z < 1 && _v.z > -1};
};

export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const camLerp = (a: CamSpec, b: CamSpec, t: number): CamSpec => ({
  pos: lerp3(a.pos, b.pos, t),
  target: lerp3(a.target, b.target, t),
  fov: (a.fov ?? 40) + ((b.fov ?? 40) - (a.fov ?? 40)) * t,
  roll: (a.roll ?? 0) + ((b.roll ?? 0) - (a.roll ?? 0)) * t,
});
/** Orbit a camera around a target: yaw (rad), pitch (rad), distance. */
export const orbit = (target: V3, yaw: number, pitch: number, dist: number, fov = 40): CamSpec => ({
  pos: [target[0] + dist * Math.cos(pitch) * Math.sin(yaw), target[1] + dist * Math.sin(pitch), target[2] + dist * Math.cos(pitch) * Math.cos(yaw)],
  target,
  fov,
});

/* ───────────── soft glow texture (radial gradient) ───────────── */
let _glowTex: THREE.Texture | null = null;
export const glowTexture = () => {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.14)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  _glowTex = new THREE.CanvasTexture(c);
  _glowTex.colorSpace = THREE.SRGBColorSpace;
  return _glowTex;
};

export const Glow: React.FC<{pos: V3; color: string; size: number; opacity?: number}> = ({pos, color, size, opacity = 1}) => {
  if (opacity <= 0.003 || size <= 0.001) return null;
  return (
    <sprite position={pos} scale={[size, size, 1]}>
      <spriteMaterial map={glowTexture()} color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </sprite>
  );
};

/* ───────────── a straight tube between two points ───────────── */
const _up = new THREE.Vector3(0, 1, 0);
export const Rod: React.FC<{
  a: V3;
  b: V3;
  r: number;
  color: string;
  opacity?: number;
  emissive?: number;
  additive?: boolean;
  t0?: number;
  t1?: number;
  basic?: boolean;
}> = ({a, b, r, color, opacity = 1, emissive = 0.6, additive = false, t0 = 0, t1 = 1, basic = false}) => {
  if (t1 - t0 <= 0.001 || opacity <= 0.003) return null;
  const A = new THREE.Vector3(...lerp3(a, b, t0));
  const B = new THREE.Vector3(...lerp3(a, b, t1));
  const d = new THREE.Vector3().subVectors(B, A);
  const len = d.length();
  const mid = new THREE.Vector3().addVectors(A, B).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(_up, d.clone().normalize());
  return (
    <mesh position={mid} quaternion={q}>
      <cylinderGeometry args={[r, r, len, 10, 1, true]} />
      {basic || additive ? (
        <meshBasicMaterial
          color={color}
          transparent={opacity < 1 || additive}
          opacity={opacity}
          blending={additive ? THREE.AdditiveBlending : THREE.NormalBlending}
          depthWrite={!additive}
          toneMapped={false}
        />
      ) : (
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={emissive} roughness={0.4} metalness={0.1} transparent={opacity < 1} opacity={opacity} />
      )}
    </mesh>
  );
};

/* ───────────── a tube along a curve (memoised geometry) ───────────── */
export const CurveTube: React.FC<{
  pts: V3[];
  r: number;
  color: string;
  progress?: number;
  opacity?: number;
  additive?: boolean;
  segs?: number;
  closed?: boolean;
}> = ({pts, r, color, progress = 1, opacity = 1, additive = false, segs = 80, closed = false}) => {
  const key = pts.map((p) => p.join(',')).join('|');
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, 'centripetal');
    return new THREE.TubeGeometry(curve, segs, r, 8, closed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, r, segs, closed]);
  const total = geo.index ? geo.index.count : 0;
  const n = Math.floor((total / 6) * Math.max(0, Math.min(1, progress))) * 6;
  geo.setDrawRange(0, n);
  if (n <= 0 || opacity <= 0.003) return null;
  return (
    <mesh geometry={geo}>
      <meshBasicMaterial
        color={color}
        transparent
        opacity={opacity}
        blending={additive ? THREE.AdditiveBlending : THREE.NormalBlending}
        depthWrite={!additive}
        toneMapped={false}
      />
    </mesh>
  );
};

/* ───────────── starfield / dust in 3D ───────────── */
export const Stars: React.FC<{n?: number; spread?: V3; center?: V3; color?: string; size?: number; seed?: number; opacity?: number; drift?: number}> = ({
  n = 600,
  spread = [80, 40, 80],
  center = [0, 0, 0],
  color = '#9CC8FF',
  size = 0.12,
  seed = 1,
  opacity = 0.8,
  drift = 0.004,
}) => {
  const f = useCurrentFrame();
  const geo = useMemo(() => {
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = (hash(i * 1.37 + seed) - 0.5) * spread[0];
      arr[i * 3 + 1] = (hash(i * 2.11 + seed * 3) - 0.5) * spread[1];
      arr[i * 3 + 2] = (hash(i * 3.73 + seed * 7) - 0.5) * spread[2];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, [n, seed, spread[0], spread[1], spread[2]]);
  return (
    <points geometry={geo} position={center} rotation={[0, f * drift, 0]}>
      <pointsMaterial
        map={glowTexture()}
        color={color}
        size={size}
        sizeAttenuation
        transparent
        opacity={opacity}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </points>
  );
};

/* ───────────── instanced glowing points (packets, sparks) ───────────── */
export const Points: React.FC<{pts: {p: V3; c: string; s?: number; o?: number}[]; size?: number; cap?: number}> = ({pts, size = 0.3, cap = 4000}) => {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cap * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cap * 3), 3));
    return g;
  }, [cap]);
  const n = Math.min(cap, pts.length);
  const posA = geo.getAttribute('position') as THREE.BufferAttribute;
  const colA = geo.getAttribute('color') as THREE.BufferAttribute;
  const pos = posA.array as Float32Array;
  const col = colA.array as Float32Array;
  const tmp = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const q = pts[i];
    pos[i * 3] = q.p[0];
    pos[i * 3 + 1] = q.p[1];
    pos[i * 3 + 2] = q.p[2];
    tmp.set(q.c);
    const o = q.o ?? 1;
    col[i * 3] = tmp.r * o;
    col[i * 3 + 1] = tmp.g * o;
    col[i * 3 + 2] = tmp.b * o;
  }
  posA.needsUpdate = true;
  colA.needsUpdate = true;
  geo.setDrawRange(0, n);
  if (!n) return null;
  return (
    <points geometry={geo} frustumCulled={false}>
      <pointsMaterial
        map={glowTexture()}
        vertexColors
        size={size}
        sizeAttenuation
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </points>
  );
};

/* ───────────── ground grid ───────────── */
export const Floor: React.FC<{size?: number; y?: number; color?: string; opacity?: number; div?: number}> = ({
  size = 60,
  y = -0.02,
  color = '#1E2A3A',
  opacity = 0.6,
  div = 60,
}) => {
  const grid = useMemo(() => {
    const g = new THREE.GridHelper(size, div, color, color);
    (g.material as THREE.Material).transparent = true;
    (g.material as THREE.Material).opacity = opacity;
    (g.material as THREE.Material).depthWrite = false;
    return g;
  }, [size, div, color, opacity]);
  return <primitive object={grid} position={[0, y, 0]} />;
};

/** Slide a camera sideways in its own frame (dx > 0 moves the view right, so the subject appears further left). */
export const shiftCam = (cam: CamSpec, dx: number, dy = 0): CamSpec => {
  const d = new THREE.Vector3(cam.target[0] - cam.pos[0], cam.target[1] - cam.pos[1], cam.target[2] - cam.pos[2]).normalize();
  const r = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize();
  const u = new THREE.Vector3().crossVectors(r, d).normalize();
  const o = r.multiplyScalar(dx).add(u.multiplyScalar(dy));
  return {...cam, pos: [cam.pos[0] + o.x, cam.pos[1] + o.y, cam.pos[2] + o.z], target: [cam.target[0] + o.x, cam.target[1] + o.y, cam.target[2] + o.z]};
};

/* ───────────── circle line (1px) ───────────── */
const circleCache = new Map<string, THREE.BufferGeometry>();
export const circleGeo = (r: number, axis: 'y' | 'x' | 'z', h = 0, n = 96) => {
  const key = `${r}|${axis}|${h}|${n}`;
  const hit = circleCache.get(key);
  if (hit) return hit;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a) * r;
    const s = Math.sin(a) * r;
    if (axis === 'y') arr.set([c, h, s], i * 3);
    else if (axis === 'x') arr.set([h, c, s], i * 3);
    else arr.set([c, s, h], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  circleCache.set(key, g);
  return g;
};
export const Ring: React.FC<{r: number; axis?: 'y' | 'x' | 'z'; h?: number; color: string; opacity?: number; rot?: number}> = ({r, axis = 'y', h = 0, color, opacity = 1, rot = 0}) => {
  if (opacity <= 0.003) return null;
  return (
    <lineLoop geometry={circleGeo(r, axis, h)} rotation={[0, rot, 0]}>
      <lineBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </lineLoop>
  );
};

/* ───────────── Bloch sphere ───────────── */
// State cos θ|0⟩ + sin θ|1⟩ sits at polar angle 2θ from |0⟩ (top). P(1) = sin²θ.
export const blochTip = (thetaPi: number, R: number, az = 0.75): V3 => {
  const phi = 2 * thetaPi * Math.PI;
  return [R * Math.sin(phi) * Math.cos(az), R * Math.cos(phi), R * Math.sin(phi) * Math.sin(az)];
};

export const Bloch: React.FC<{
  pos?: V3;
  R?: number;
  thetaPi: number;
  az?: number;
  appear?: number;
  caps?: number;
  ghost?: {thetaPi: number; o: number; color: string} | null;
  color?: string;
  trail?: number[];
  shimmer?: number;
}> = ({pos = [0, 0, 0], R = 1.6, thetaPi, az = 0.75, appear = 1, caps = 0, ghost = null, color = '#38E8FF', trail = [], shimmer = 0}) => {
  const f = useCurrentFrame();
  if (appear <= 0.001) return null;
  const s = appear;
  const tip = blochTip(thetaPi + shimmer * 0.02 * Math.sin(f * 0.4), R, az);
  const cone = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...tip).normalize());
  const lat = [-0.66, -0.33, 0.33, 0.66];
  return (
    <group position={pos} scale={s}>
      <mesh>
        <sphereGeometry args={[R, 48, 32]} />
        <meshStandardMaterial color="#1B3A66" transparent opacity={0.16} roughness={0.2} metalness={0.2} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <Glow pos={[0, 0, -0.2]} color="#2F6BFF" size={R * 4.2} opacity={0.22} />
      <Ring r={R} axis="y" color="#6FA8FF" opacity={0.55} />
      <Ring r={R} axis="z" color="#6FA8FF" opacity={0.35} />
      <Ring r={R} axis="x" color="#6FA8FF" opacity={0.25} />
      {lat.map((k) => (
        <Ring key={k} r={R * Math.sqrt(1 - k * k)} axis="y" h={R * k} color="#4C8DFF" opacity={0.18} />
      ))}
      <Rod a={[0, -R * 1.22, 0]} b={[0, R * 1.22, 0]} r={0.012 * R} color="#8B93A1" basic />
      <mesh position={[0, R, 0]}>
        <sphereGeometry args={[0.05 * R, 16, 12]} />
        <meshBasicMaterial color="#E6E9EE" toneMapped={false} />
      </mesh>
      <mesh position={[0, -R, 0]}>
        <sphereGeometry args={[0.05 * R, 16, 12]} />
        <meshBasicMaterial color="#E6E9EE" toneMapped={false} />
      </mesh>
      {caps > 0.001 ? (
        <>
          <mesh>
            <sphereGeometry args={[R * 1.004, 48, 8, 0, Math.PI * 2, 0, 0.06 * Math.PI]} />
            <meshBasicMaterial color="#D29922" transparent opacity={0.55 * caps} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh>
            <sphereGeometry args={[R * 1.004, 48, 8, 0, Math.PI * 2, 0.94 * Math.PI, 0.06 * Math.PI]} />
            <meshBasicMaterial color="#D29922" transparent opacity={0.55 * caps} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
          </mesh>
        </>
      ) : null}
      {trail.map((t, i) => (
        <Glow key={'t' + i} pos={blochTip(t, R, az)} color={color} size={0.22 * R} opacity={0.35 * ((i + 1) / trail.length)} />
      ))}
      {ghost && ghost.o > 0.01 ? (
        <>
          <Rod a={[0, 0, 0]} b={blochTip(ghost.thetaPi, R * 0.92, az)} r={0.022 * R} color={ghost.color} opacity={ghost.o} basic />
          <Glow pos={blochTip(ghost.thetaPi, R, az)} color={ghost.color} size={0.9 * R} opacity={ghost.o} />
        </>
      ) : null}
      <Rod a={[0, 0, 0]} b={[tip[0] * 0.9, tip[1] * 0.9, tip[2] * 0.9]} r={0.03 * R} color={color} basic />
      <Rod a={[0, 0, 0]} b={tip} r={0.1 * R} color={color} opacity={0.16} additive />
      <mesh position={[tip[0] * 0.93, tip[1] * 0.93, tip[2] * 0.93]} quaternion={cone}>
        <coneGeometry args={[0.07 * R, 0.16 * R, 20]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <Glow pos={tip} color={color} size={0.75 * R} opacity={0.85} />
      <mesh>
        <sphereGeometry args={[0.045 * R, 16, 12]} />
        <meshBasicMaterial color="#E6E9EE" toneMapped={false} />
      </mesh>
    </group>
  );
};
