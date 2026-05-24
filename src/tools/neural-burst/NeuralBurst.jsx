import { useRef, useEffect, useState, useCallback } from 'react';
import '../tools.css';

const NODES = [
  { id: 'data-pipeline', label: 'Data Pipeline', category: 'Data Engineering', summary: 'Real-time stream processing and ETL workflows', metrics: ['47 DAGs', '3.2TB/day'] },
  { id: 'stream-processor', label: 'Stream Processor', category: 'Data Engineering', summary: 'High-throughput stateful event processing engine', metrics: ['1.2M events/s', '99.99% SLA'] },
  { id: 'event-bus', label: 'Event Bus', category: 'Data Engineering', summary: 'Distributed publish-subscribe messaging backbone', metrics: ['380 topics', '4.5M msg/s'] },
  { id: 'data-warehouse', label: 'Data Warehouse', category: 'Data Engineering', summary: 'Petabyte-scale OLAP analytics', metrics: ['48TB hot', '230 queries/min'] },
  { id: 'data-lake', label: 'Data Lake', category: 'Data Engineering', summary: 'Immutable raw data storage', metrics: ['2.8PB raw', '840 partitions'] },
  { id: 'schema-registry', label: 'Schema Registry', category: 'Data Engineering', summary: 'Centralized schema versioning', metrics: ['1,240 schemas', 'v3 compat'] },
  { id: 'cdc-service', label: 'CDC Service', category: 'Data Engineering', summary: 'Change data capture for 14 production databases', metrics: ['14 sources', '180K changes/s'] },
  { id: 'log-aggregator', label: 'Log Aggregator', category: 'Monitoring', summary: 'Centralized log collection and multi-tenant indexing', metrics: ['18M logs/min', '2.4PB stored'] },
  { id: 'api-gateway', label: 'API Gateway', category: 'Infrastructure', summary: 'Unified request routing and protocol translation', metrics: ['42K req/s', 'p99: 8ms'] },
  { id: 'service-mesh', label: 'Service Mesh', category: 'Infrastructure', summary: 'Transparent mTLS and observability', metrics: ['340 services', '220K rps'] },
  { id: 'auth-service', label: 'Auth Service', category: 'Infrastructure', summary: 'Centralized authentication and token issuance', metrics: ['28K auth/min', '< 5ms p99'] },
  { id: 'cdn-edge', label: 'CDN Edge', category: 'Infrastructure', summary: 'Global content delivery with edge compute', metrics: ['14 PoPs', '98.4% hit rate'] },
  { id: 'worker-pool', label: 'Worker Pool', category: 'Compute', summary: 'Horizontally scaled background job cluster', metrics: ['280 workers', '12K tasks/min'] },
  { id: 'container-orchestrator', label: 'Kubernetes', category: 'Compute', summary: 'Automated workload scheduling', metrics: ['840 pods', '99.95% sched'] },
  { id: 'gpu-cluster', label: 'GPU Cluster', category: 'Compute', summary: 'Dedicated inference and model training', metrics: ['48 A100s', '94% utilization'] },
  { id: 'deploy-engine', label: 'Deploy Engine', category: 'Compute', summary: 'Progressive delivery with auto-rollback', metrics: ['120 deploys/day', 'zero-downtime'] },
  { id: 'metrics-collector', label: 'Metrics Collector', category: 'Monitoring', summary: 'Time-series telemetry aggregation', metrics: ['4.8M series', '1.2M pts/s'] },
  { id: 'alert-manager', label: 'Alert Manager', category: 'Monitoring', summary: 'Rule-based alerting with intelligent routing', metrics: ['840 rules', '3.2 alerts/hr'] },
  { id: 'trace-aggregator', label: 'Trace Aggregator', category: 'Monitoring', summary: 'Distributed request tracing', metrics: ['18M spans/day', '2.4TB traces'] },
  { id: 'anomaly-detector', label: 'Anomaly Detector', category: 'Monitoring', summary: 'ML-based deviation detection', metrics: ['48 models', '99.1% precision'] },
  { id: 'firewall', label: 'Firewall', category: 'Security', summary: 'Stateful network traffic filtering', metrics: ['1,240 rules', '340M blocked/day'] },
  { id: 'waf', label: 'WAF', category: 'Security', summary: 'Web application firewall with OWASP rules', metrics: ['840 signatures', '98.7% block rate'] },
  { id: 'auth-provider', label: 'Auth Provider', category: 'Security', summary: 'SSO, federation, and SCIM provisioning', metrics: ['18K users', '240K sessions'] },
  { id: 'threat-detector', label: 'Threat Detector', category: 'Security', summary: 'Behavioral threat intelligence', metrics: ['48 models', '1.2K threats/day'] },
  { id: 'object-storage', label: 'Object Storage', category: 'Storage', summary: 'S3-compatible immutable blob store', metrics: ['4.8PB total', '11 nines'] },
  { id: 'cache-layer', label: 'Cache Layer', category: 'Storage', summary: 'Distributed in-memory cache', metrics: ['48 nodes', '99.2% hit rate'] },
  { id: 'search-index', label: 'Search Index', category: 'Storage', summary: 'Full-text and vector similarity search', metrics: ['1.4B documents', '< 30ms p99'] },
  { id: 'backup-service', label: 'Backup Service', category: 'Storage', summary: 'Automated database snapshot and recovery', metrics: ['28 databases', 'RPO: 15min'] },
];

const ORIGIN_Y_FRAC = 0.92;
const CAPTURE_R = 26;

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

function targetRest(angleFrac, lengthFrac, W, H, spread, height) {
  const halfAngle = (spread / 700) * Math.PI * 0.88 * 0.5;
  const angle = angleFrac * halfAngle * 2;
  const stalkLen = lengthFrac * H * height;
  const ox = W / 2, oy = H * ORIGIN_Y_FRAC;
  return {
    x: clamp(ox + Math.sin(angle) * stalkLen, 32, W - 32),
    y: clamp(oy - Math.cos(angle) * stalkLen, 24, oy - 24),
  };
}

const DEFAULTS = { speed: 1.0, amplitude: 2.4, frequency: 0.003, spread: 240, height: 1.0, octaves: 2, nodeSize: 1.0, hoverRepel: 80, lineMode: 'bend' };

export default function NeuralBurst() {
  const wrapRef = useRef();
  const canvasRef = useRef();
  const paramsRef = useRef(DEFAULTS);
  const [params, setParams] = useState(DEFAULTS);
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);

  paramsRef.current = params;

  const handleChange = useCallback((k, v) => setParams(p => ({ ...p, [k]: v })), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = wrapRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    let W = container.clientWidth, H = container.clientHeight;
    let animId;
    let time = 0;
    let hoveredId = null;
    const mouse = { x: -9999, y: -9999 };
    const ripples = [];

    function resize() {
      W = container.clientWidth; H = container.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();

    const nodes = NODES.map(n => {
      const angleFrac = (Math.random() - 0.5) * 1.0;
      const lengthFrac = 0.28 + Math.random() * 0.60;
      const rest = targetRest(angleFrac, lengthFrac, W, H, paramsRef.current.spread, paramsRef.current.height);
      return {
        ...n,
        angleFrac, lengthFrac,
        restX: rest.x, restY: rest.y,
        nx: rest.x, ny: rest.y,
        x: rest.x, y: rest.y,
        phaseX: Math.random() * Math.PI * 2,
        phaseY: Math.random() * Math.PI * 2,
        freqMultX: 0.35 + Math.random() * 0.65,
        freqMultY: 0.20 + Math.random() * 0.40,
        swingAmp: 0.30 + Math.random() * 0.70,
        hs: 2.5 + Math.random() * 1,
        displayScale: 0,
      };
    });

    function tick() {
      const { speed, amplitude, frequency, spread, octaves, height, hoverRepel } = paramsRef.current;
      time += 0.007 * (speed * 0.55 + 0.45);
      const freqBase = frequency * 360;
      const onScreen = mouse.x > -1000;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.id !== hoveredId) {
          const rest = targetRest(n.angleFrac, n.lengthFrac, W, H, spread, height);
          n.restX += (rest.x - n.restX) * 0.055;
          n.restY += (rest.y - n.restY) * 0.055;
          const stalkLen = n.lengthFrac * H * height;
          const maxAmpX = stalkLen * n.swingAmp * amplitude * 0.44;
          const maxAmpY = stalkLen * n.swingAmp * amplitude * 0.07;
          let xOscil = 0, yOscil = 0;
          for (let o = 0; o < octaves; o++) {
            const w = 1 / (1 << o), fq = 1 << o;
            xOscil += Math.sin(time * freqBase * n.freqMultX * fq + n.phaseX * (1 + o * 1.31)) * maxAmpX * w;
            yOscil += Math.cos(time * freqBase * n.freqMultY * fq + n.phaseY * (1 + o * 0.9)) * maxAmpY * w;
          }
          n.nx = n.restX + xOscil;
          n.ny = n.restY + yOscil;
        }
        const targetScale = n.id === hoveredId ? 1 : 0;
        n.displayScale += (targetScale - n.displayScale) * 0.08;
        n.x = n.nx; n.y = n.ny;
      }

      if (onScreen) {
        let nearest = null, nearestD = Infinity;
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const d = Math.hypot(n.nx - mouse.x, n.ny - mouse.y);
          if (d < nearestD) { nearestD = d; nearest = n; }
        }
        const exitR = CAPTURE_R + 24, enterR = CAPTURE_R;
        const curStillNearest = nearest && nearest.id === hoveredId;
        const newHovId = nearestD < (curStillNearest ? exitR : enterR) ? nearest.id : null;
        if (newHovId !== hoveredId) {
          hoveredId = newHovId;
          setHovered(newHovId ? nodes.find(n => n.id === newHovId) : null);
        }
      }

      if (onScreen && hoverRepel > 0) {
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          if (n.id === hoveredId) continue;
          const dx = n.x - mouse.x, dy = n.y - mouse.y;
          const dist = Math.hypot(dx, dy);
          if (dist < hoverRepel && dist > 0) {
            const push = hoverRepel - dist + 3;
            n.x += (dx / dist) * push; n.y += (dy / dist) * push;
          }
        }
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].r += ripples[i].speed;
        if (ripples[i].r >= ripples[i].maxR) ripples.splice(i, 1);
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const { nodeSize, lineMode, hoverRepel } = paramsRef.current;
      const ox = W / 2, oy = H * ORIGIN_Y_FRAC;
      const mx = mouse.x, my = mouse.y, isOnScreen = mx > -1000;

      ctx.lineWidth = 0.6;
      ctx.strokeStyle = 'rgba(100, 80, 140, 0.16)';

      if (lineMode === 'straight') {
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(n.x, n.y); ctx.stroke();
        }
      } else {
        const SEGS = 9;
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          ctx.beginPath(); ctx.moveTo(ox, oy);
          for (let s = 1; s <= SEGS; s++) {
            const t = s / SEGS;
            let px = ox + (n.x - ox) * t, py = oy + (n.y - oy) * t;
            if (s < SEGS && isOnScreen && hoverRepel > 0) {
              const dx = px - mx, dy = py - my, dist = Math.hypot(dx, dy);
              if (dist < hoverRepel && dist > 0) {
                const push = hoverRepel - dist + 3;
                px += (dx / dist) * push; py += (dy / dist) * push;
              }
            }
            ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
      }

      for (const rip of ripples) {
        const alpha = 1 - rip.r / rip.maxR;
        ctx.beginPath(); ctx.arc(rip.x, rip.y, rip.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(108, 70, 195, ${(alpha * 0.55).toFixed(3)})`;
        ctx.lineWidth = 1.5; ctx.stroke();
      }

      ctx.beginPath(); ctx.arc(ox, oy, 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(108, 68, 178, 0.60)'; ctx.fill();

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const ds = n.displayScale;
        const hs = (n.hs + (10 - n.hs) * ds) * nodeSize;
        const r = Math.round(95 + (24 - 95) * ds);
        const g = Math.round(78 + (8 - 78) * ds);
        const b = Math.round(118 + (42 - 118) * ds);
        const a = (0.42 + 0.58 * ds).toFixed(3);
        if (ds > 0.02) {
          const glowR = 54 * nodeSize * ds;
          const grd = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, glowR);
          grd.addColorStop(0, `rgba(160,110,255,${(0.24 * ds).toFixed(3)})`);
          grd.addColorStop(1, 'rgba(160,110,255,0)');
          ctx.fillStyle = grd;
          ctx.beginPath(); ctx.arc(n.x, n.y, glowR, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = `rgba(${r},${g},${b},${a})`;
        ctx.fillRect(n.x - hs, n.y - hs, hs * 2, hs * 2);
        if (ds > 0.05) {
          ctx.globalAlpha = Math.min((ds - 0.05) / 0.35, 1);
          ctx.font = `600 ${Math.round(11 * nodeSize)}px Inter,sans-serif`;
          ctx.fillStyle = 'rgba(80,45,155,0.92)';
          ctx.fillText(n.label, n.x + hs + 7, n.y + 4);
          ctx.globalAlpha = 1;
        }
      }
    }

    function loop() { tick(); draw(); animId = requestAnimationFrame(loop); }
    animId = requestAnimationFrame(loop);

    function onMouseMove(e) {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left; mouse.y = e.clientY - rect.top;
    }
    function onMouseLeave() {
      mouse.x = -9999; mouse.y = -9999; hoveredId = null; setHovered(null);
    }
    function onMouseClick() {
      if (!hoveredId) return;
      const n = nodes.find(nd => nd.id === hoveredId);
      if (!n) return;
      ripples.push({ x: n.nx, y: n.ny, r: 0, maxR: 200, speed: 2.8 });
      setSelected(prev => prev?.id === n.id ? null : { ...n });
    }

    const ro = new ResizeObserver(resize); ro.observe(container);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseleave', onMouseLeave);
    canvas.addEventListener('click', onMouseClick);

    return () => {
      cancelAnimationFrame(animId); ro.disconnect();
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mouseleave', onMouseLeave);
      canvas.removeEventListener('click', onMouseClick);
    };
  }, []);

  const CONTROLS = [
    { key: 'speed', label: 'Speed', min: 0, max: 5, step: 0.01 },
    { key: 'amplitude', label: 'Amplitude', min: 0, max: 5, step: 0.01 },
    { key: 'spread', label: 'Spread', min: 60, max: 500, step: 1 },
    { key: 'height', label: 'Height', min: 0.3, max: 1.5, step: 0.01 },
    { key: 'hoverRepel', label: 'Repel Radius', min: 0, max: 200, step: 1 },
    { key: 'nodeSize', label: 'Node Size', min: 0.5, max: 3, step: 0.01 },
  ];

  return (
    <div ref={wrapRef} className="nb-wrap">
      <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, zIndex: 1, cursor: 'default' }} />
      <h1 style={{ position: 'absolute', top: 24, left: '50%', transform: 'translateX(-50%)', color: 'rgba(108,68,178,0.55)', fontSize: 13, fontFamily: 'monospace', letterSpacing: '0.3em', zIndex: 2, pointerEvents: 'none', userSelect: 'none' }}>NEURAL BURST</h1>

      {hovered && !selected && (
        <div style={{ position: 'absolute', bottom: 80, left: '50%', transform: 'translateX(-50%)', background: 'rgba(10,5,20,0.85)', border: '1px solid rgba(108,68,178,0.3)', borderRadius: 8, padding: '10px 16px', zIndex: 4, pointerEvents: 'none', maxWidth: 320, textAlign: 'center' }}>
          <div style={{ color: '#b088ff', fontSize: 12, fontWeight: 600, fontFamily: 'monospace' }}>{hovered.label}</div>
          <div style={{ color: 'rgba(180,160,220,0.7)', fontSize: 10, marginTop: 4 }}>{hovered.summary}</div>
          <div style={{ color: '#7c6aff', fontSize: 10, marginTop: 6 }}>{hovered.metrics.join(' · ')}</div>
        </div>
      )}

      {selected && (
        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', background: 'rgba(10,5,20,0.92)', border: '1px solid rgba(108,68,178,0.4)', borderRadius: 12, padding: 24, zIndex: 5, maxWidth: 380, width: '90%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ color: '#b088ff', fontSize: 14, fontWeight: 700, fontFamily: 'monospace' }}>{selected.label}</div>
              <div style={{ color: 'rgba(180,160,220,0.6)', fontSize: 10, marginTop: 2 }}>{selected.category}</div>
            </div>
            <button onClick={() => setSelected(null)} style={{ background: 'none', border: '1px solid rgba(108,68,178,0.3)', color: '#b088ff', cursor: 'pointer', borderRadius: 4, padding: '2px 8px', fontSize: 12 }}>✕</button>
          </div>
          <div style={{ color: 'rgba(200,180,240,0.85)', fontSize: 12, marginTop: 12, lineHeight: 1.5 }}>{selected.summary}</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            {selected.metrics.map(m => (
              <span key={m} style={{ background: 'rgba(108,68,178,0.2)', border: '1px solid rgba(108,68,178,0.3)', borderRadius: 4, padding: '2px 8px', fontSize: 10, color: '#b088ff', fontFamily: 'monospace' }}>{m}</span>
            ))}
          </div>
        </div>
      )}

      <div style={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)', zIndex: 3, display: 'flex', flexDirection: 'column', gap: 8, background: 'rgba(10,5,20,0.75)', border: '1px solid rgba(108,68,178,0.2)', borderRadius: 8, padding: 12, minWidth: 160 }}>
        {CONTROLS.map(({ key, label, min, max, step }) => (
          <div key={key}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'rgba(180,160,220,0.7)', fontSize: 9, fontFamily: 'monospace', marginBottom: 2 }}>
              <span>{label}</span><span style={{ color: '#b088ff' }}>{params[key].toFixed(2)}</span>
            </div>
            <input type="range" min={min} max={max} step={step} value={params[key]}
              onChange={e => handleChange(key, parseFloat(e.target.value))}
              style={{ width: '100%', accentColor: '#7c6aff' }} />
          </div>
        ))}
        <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
          {['bend', 'straight'].map(m => (
            <button key={m} onClick={() => handleChange('lineMode', m)}
              style={{ flex: 1, background: params.lineMode === m ? 'rgba(108,68,178,0.4)' : 'rgba(108,68,178,0.1)', border: '1px solid rgba(108,68,178,0.3)', color: '#b088ff', cursor: 'pointer', borderRadius: 4, padding: '3px 0', fontSize: 9, fontFamily: 'monospace' }}>
              {m}
            </button>
          ))}
        </div>
        <div style={{ color: 'rgba(180,160,220,0.5)', fontSize: 8, fontFamily: 'monospace', textAlign: 'center', marginTop: 4 }}>
          hover to interact · click to select
        </div>
      </div>
    </div>
  );
}
