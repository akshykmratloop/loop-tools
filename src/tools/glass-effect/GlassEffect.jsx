import { Suspense, useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, OrbitControls } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { Delaunay } from 'd3-delaunay';
import * as THREE from 'three';
import '../tools.css';

// ── Voronoi helpers ───────────────────────────────────────────────────────────
function makeRng(seed) {
  let s = (seed ^ 0xdeadbeef) >>> 0; if (s === 0) s = 1;
  return () => { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (s >>> 0) / 0xffffffff; };
}
function cellCentroid(pts) {
  let cx = 0, cy = 0;
  for (const [x, y] of pts) { cx += x; cy += y; }
  return [cx / pts.length, cy / pts.length];
}
function minEdgeLen(pts) {
  let min = Infinity; const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    min = Math.min(min, Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return min;
}
function shrinkCell(pts, amount) {
  const [cx, cy] = cellCentroid(pts);
  return pts.map(([x, y]) => {
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
    if (d < 1e-9) return [x, y];
    return [cx + (dx / d) * Math.max(0, d - amount), cy + (dy / d) * Math.max(0, d - amount)];
  });
}
function buildRoundedShape(pts, r) {
  const shape = new THREE.Shape(); const n = pts.length;
  for (let i = 0; i < n; i++) {
    const A = pts[(i - 1 + n) % n], B = pts[i], C = pts[(i + 1) % n];
    const inX = B[0]-A[0], inY = B[1]-A[1], inLen = Math.hypot(inX, inY);
    const outX = C[0]-B[0], outY = C[1]-B[1], outLen = Math.hypot(outX, outY);
    if (inLen < 1e-9 || outLen < 1e-9) continue;
    const rc = Math.min(r, inLen * 0.42, outLen * 0.42);
    const p1x = B[0] - (inX/inLen)*rc, p1y = B[1] - (inY/inLen)*rc;
    const p2x = B[0] + (outX/outLen)*rc, p2y = B[1] + (outY/outLen)*rc;
    if (i === 0) shape.moveTo(p1x, p1y); else shape.lineTo(p1x, p1y);
    shape.quadraticCurveTo(B[0], B[1], p2x, p2y);
  }
  shape.closePath(); return shape;
}
function generateVoronoiPanels({ count=6, relaxIterations=4, viewW=14, viewH=9, gap=0.045, cornerRadius=0.045, seed=42 }={}) {
  const rng = makeRng(seed);
  const avgCellEdge = Math.sqrt((viewW * viewH) / count);
  const effectiveRadius = cornerRadius * avgCellEdge * 1.5;
  const margin = 1.5;
  const bounds = [-viewW/2-margin, -viewH/2-margin, viewW/2+margin, viewH/2+margin];
  let points = Array.from({ length: count }, () => [-viewW/2+0.5+rng()*(viewW-1.0), -viewH/2+0.5+rng()*(viewH-1.0)]);
  for (let iter = 0; iter < relaxIterations; iter++) {
    const del = Delaunay.from(points); const vor = del.voronoi(bounds);
    points = points.map((pt, j) => { const cell = vor.cellPolygon(j); if (!cell || cell.length < 3) return pt; return cellCentroid(cell.slice(0,-1)); });
  }
  const del = Delaunay.from(points); const voronoi = del.voronoi(bounds); const panels = [];
  for (let i = 0; i < count; i++) {
    const cell = voronoi.cellPolygon(i); if (!cell || cell.length < 4) continue;
    const pts = cell.slice(0,-1); const shrunk = shrinkCell(pts, gap*0.5);
    const maxR = minEdgeLen(shrunk) * 0.38; const r = Math.min(effectiveRadius, maxR);
    const shape = buildRoundedShape(shrunk, r); const c = cellCentroid(pts);
    panels.push({ id: i, shape, centroid: c });
  }
  return panels;
}

// ── Glass pane component ──────────────────────────────────────────────────────
function GlassPane({ panel, material, hoveredCentroid, setHovered, flyStartRef, paneDepth, pieceCount }) {
  const meshRef = useRef();

  const geometry = useMemo(() => {
    const hi = pieceCount > 80, mid = pieceCount > 30;
    const avgCellEdge = Math.sqrt((14 * 9) / pieceCount);
    const bevelSz = hi ? 0.004 : Math.min(0.018, avgCellEdge * 0.004);
    const geo = new THREE.ExtrudeGeometry(panel.shape, {
      depth: paneDepth, bevelEnabled: pieceCount <= 120,
      bevelThickness: bevelSz * 0.6, bevelSize: bevelSz,
      bevelSegments: hi ? 1 : mid ? 2 : 4,
    });
    geo.translate(0, 0, -paneDepth * 0.5);
    return geo;
  }, [panel.shape, paneDepth, pieceCount]);

  useFrame((state) => {
    if (!meshRef.current) return;
    const start = flyStartRef.current ?? state.clock.elapsedTime;
    const elapsed = state.clock.elapsedTime - start;
    const stagger = panel.id * Math.max(0.02, 0.09 / Math.sqrt(pieceCount / 5));
    const t = Math.max(0, Math.min((elapsed - stagger) / 0.9, 1));
    const eased = 1 - Math.pow(1 - t, 4);
    const flyOffZ = -12 * (1 - eased);

    let pushZ = 0;
    if (hoveredCentroid) {
      const dist = Math.hypot(panel.centroid[0]-hoveredCentroid[0], panel.centroid[1]-hoveredCentroid[1]);
      if (dist < 1.95) pushZ = Math.pow(1 - dist / 1.95, 2) * 1.04;
    }
    meshRef.current.position.x = THREE.MathUtils.lerp(meshRef.current.position.x, 0, 0.10);
    meshRef.current.position.y = THREE.MathUtils.lerp(meshRef.current.position.y, 0, 0.10);
    meshRef.current.position.z = THREE.MathUtils.lerp(meshRef.current.position.z, flyOffZ + pushZ, 0.09);
  });

  return (
    <mesh ref={meshRef} geometry={geometry} material={material} position={[0, 0, -30]}
      onPointerOver={(e) => { e.stopPropagation(); setHovered(panel.centroid); }}
      onPointerOut={() => setHovered(null)}
    />
  );
}

// ── Scene ─────────────────────────────────────────────────────────────────────
function GlassScene({ config }) {
  const { scene } = useThree();
  const [hoveredCentroid, setHovered] = useState(null);
  const flyStartRef = useRef(null);
  const groupRef = useRef();

  const material = useMemo(() => new THREE.MeshPhysicalMaterial({
    transmission: 1.0, roughness: config.roughness, metalness: 0.05,
    ior: config.ior, thickness: 1.35, dispersion: 0.415,
    clearcoat: 0.85, clearcoatRoughness: 0.1, envMapIntensity: 0.5,
    iridescence: 0.75, iridescenceIOR: 2.34,
    iridescenceThicknessRange: [80, 500],
    attenuationDistance: 4.7, attenuationColor: new THREE.Color('#ffffff'),
    color: new THREE.Color(0.018, 0.020, 0.032), side: THREE.FrontSide,
  }), []);

  useEffect(() => {
    material.ior = config.ior;
    material.roughness = config.roughness;
    material.envMapIntensity = config.envMap;
    material.needsUpdate = true;
  }, [config, material]);

  const panelData = useMemo(() => generateVoronoiPanels({
    count: Math.min(config.count, 60),
    relaxIterations: 4,
    viewW: 14, viewH: 9,
    gap: config.gap,
    cornerRadius: config.cornerRadius,
    seed: config.seed,
  }), [config.count, config.gap, config.cornerRadius, config.seed]);

  useFrame((state) => {
    if (flyStartRef.current === null) flyStartRef.current = state.clock.elapsedTime;
    if (!groupRef.current) return;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, state.pointer.x * 0.06, 0.04);
    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, -state.pointer.y * 0.04, 0.04);
  });

  return (
    <group ref={groupRef}>
      {panelData.map(panel => (
        <GlassPane key={panel.id} panel={panel} material={material}
          hoveredCentroid={hoveredCentroid} setHovered={setHovered}
          flyStartRef={flyStartRef} paneDepth={0.04} pieceCount={config.count}
        />
      ))}
    </group>
  );
}

// ── Controls ─────────────────────────────────────────────────────────────────
const slBg = (v, mn, mx) => { const p = ((v-mn)/(mx-mn))*100; return `linear-gradient(to right,#7c6aff ${p}%,rgba(124,106,255,0.15) ${p}%)`; };

const DEFAULT = { count: 8, gap: 0.045, cornerRadius: 0.045, ior: 2.14, roughness: 0.22, envMap: 0.5, seed: 42 };

export default function GlassEffect() {
  const [config, setConfig] = useState(DEFAULT);
  const set = useCallback((k, v) => setConfig(c => ({ ...c, [k]: v })), []);

  const CONTROLS = [
    { key: 'count', label: 'Pieces', min: 2, max: 40, step: 1, fmt: v => v },
    { key: 'gap', label: 'Gap', min: 0, max: 0.15, step: 0.001, fmt: v => v.toFixed(3) },
    { key: 'cornerRadius', label: 'Corner Radius', min: 0, max: 0.15, step: 0.001, fmt: v => v.toFixed(3) },
    { key: 'ior', label: 'IOR', min: 1.0, max: 3.0, step: 0.01, fmt: v => v.toFixed(2) },
    { key: 'roughness', label: 'Roughness', min: 0, max: 1, step: 0.01, fmt: v => v.toFixed(2) },
    { key: 'envMap', label: 'Env Map', min: 0, max: 2, step: 0.01, fmt: v => v.toFixed(2) },
  ];

  return (
    <div style={{ width: '100%', height: '100%', background: '#070709', position: 'relative', overflow: 'hidden' }}>
      <Canvas camera={{ position: [0, 0, 9], fov: 52 }} dpr={[1, 2]}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.9 }}
        style={{ width: '100%', height: '100%' }}>
        <color attach="background" args={['#070709']} />
        <directionalLight position={[2, 6, 4]} intensity={0.28} color="#c8d8ff" />
        <directionalLight position={[-4, -5, 2]} intensity={0.06} color="#0a1a3a" />
        <Suspense fallback={null}>
          <Environment preset="city" background={false} />
          <GlassScene config={config} />
        </Suspense>
        <EffectComposer disableNormalPass>
          <Bloom luminanceThreshold={1.1} luminanceSmoothing={0.3} intensity={0.05} radius={1.8} mipmapBlur />
        </EffectComposer>
      </Canvas>

      <div style={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)', background: 'rgba(7,7,9,0.82)', border: '1px solid rgba(124,106,255,0.2)', borderRadius: 10, padding: 14, minWidth: 180, zIndex: 10 }}>
        <div style={{ color: '#7c6aff', fontSize: 10, fontFamily: 'monospace', letterSpacing: '0.15em', marginBottom: 12 }}>GLASS CONTROLS</div>
        {CONTROLS.map(({ key, label, min, max, step, fmt }) => (
          <div key={key} style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'rgba(200,190,255,0.6)', fontSize: 9, fontFamily: 'monospace', marginBottom: 3 }}>
              <span>{label}</span><span style={{ color: '#a08cff' }}>{fmt(config[key])}</span>
            </div>
            <input type="range" min={min} max={max} step={step} value={config[key]}
              onChange={e => set(key, parseFloat(e.target.value))}
              style={{ width: '100%', accentColor: '#7c6aff', background: slBg(config[key], min, max) }} />
          </div>
        ))}
        <button onClick={() => set('seed', Math.floor(Math.random() * 10000))}
          style={{ width: '100%', marginTop: 4, background: 'rgba(124,106,255,0.2)', border: '1px solid rgba(124,106,255,0.35)', color: '#a08cff', cursor: 'pointer', borderRadius: 6, padding: '5px 0', fontSize: 10, fontFamily: 'monospace', letterSpacing: '0.1em' }}>
          REGENERATE
        </button>
        <div style={{ color: 'rgba(200,190,255,0.35)', fontSize: 8, fontFamily: 'monospace', textAlign: 'center', marginTop: 8 }}>hover panes to push</div>
      </div>
    </div>
  );
}
