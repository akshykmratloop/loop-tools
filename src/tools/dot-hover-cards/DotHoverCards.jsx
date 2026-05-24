import { useRef, useEffect, useState, useCallback } from 'react';
import '../tools.css';

const CARDS = [
  {
    id: 'left',
    title: 'Akshay Kumar',
    subtitle: 'Full-Stack Engineer',
    lines: ['React · TypeScript · Node.js', 'Three.js · WebGL · Canvas', 'AWS · Docker · PostgreSQL'],
    accent: '#7c6aff',
  },
  {
    id: 'right',
    title: 'Loop Methods',
    subtitle: 'Creative Technology Studio',
    lines: ['Interactive experiences', 'Real-time data visualization', 'Generative art & tooling'],
    accent: '#00ff88',
  },
];

const DEFAULTS = { dotSize: 1.5, spacing: 14, cursorRadius: 80, cursorIntensity: 0.85, hoverReveal: 0.7, bgOpacity: 0.07 };

export default function DotHoverCards() {
  const canvasRef = useRef();
  const wrapRef = useRef();
  const stateRef = useRef({ mouse: { x: -9999, y: -9999 }, hoveredCard: null, hoverProg: { left: 0, right: 0 }, lastTime: performance.now() });
  const [config, setConfig] = useState(DEFAULTS);
  const configRef = useRef(config);
  configRef.current = config;

  const set = useCallback((k, v) => setConfig(c => ({ ...c, [k]: v })), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    let rafId;

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      const r = wrap.getBoundingClientRect();
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      canvas.style.width = r.width + 'px';
      canvas.style.height = r.height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    const ro = new ResizeObserver(resize); ro.observe(wrap);

    function getCardRects() {
      const r = wrap.getBoundingClientRect();
      const W = r.width, H = r.height;
      const cw = Math.min(260, W * 0.38), ch = Math.min(180, H * 0.45);
      const gap = Math.min(40, W * 0.06);
      const totalW = cw * 2 + gap;
      const x0 = (W - totalW) / 2;
      const y0 = (H - ch) / 2;
      return [
        { x: x0, y: y0, w: cw, h: ch, card: CARDS[0] },
        { x: x0 + cw + gap, y: y0, w: cw, h: ch, card: CARDS[1] },
      ];
    }

    function loop(now) {
      const s = stateRef.current;
      const dt = Math.min(now - s.lastTime, 50);
      s.lastTime = now;
      const cfg = configRef.current;
      const mouse = s.mouse;

      const canvas2 = canvasRef.current;
      if (!canvas2) return;
      const r = wrap.getBoundingClientRect();
      const W = r.width, H = r.height;

      // Animate hover progress
      const speed = dt / 180;
      for (const side of ['left', 'right']) {
        const target = s.hoveredCard === side ? 1 : 0;
        const dir = Math.sign(target - s.hoverProg[side]);
        s.hoverProg[side] = Math.max(0, Math.min(1, s.hoverProg[side] + dir * speed));
      }

      ctx.clearRect(0, 0, W, H);

      const rects = getCardRects();
      const { dotSize, spacing, cursorRadius, cursorIntensity, hoverReveal, bgOpacity } = cfg;
      const cursorRSq = cursorRadius * cursorRadius;

      const cols = Math.floor(W / spacing);
      const rows = Math.floor(H / spacing);
      const offX = (W - (cols - 1) * spacing) / 2;
      const offY = (H - (rows - 1) * spacing) / 2;

      for (let ry = 0; ry < rows; ry++) {
        for (let cx = 0; cx < cols; cx++) {
          const dx = offX + cx * spacing;
          const dy = offY + ry * spacing;

          let alpha = bgOpacity;
          let R = 255, G = 255, B = 255;

          // Cursor glow
          if (cursorRadius > 0) {
            const cdx = dx - mouse.x, cdy = dy - mouse.y;
            const distSq = cdx * cdx + cdy * cdy;
            if (distSq < cursorRSq) {
              const t = 1 - Math.sqrt(distSq) / cursorRadius;
              alpha = Math.max(alpha, cursorIntensity * t * t);
            }
          }

          // Card reveal
          for (let ri = 0; ri < rects.length; ri++) {
            const rect = rects[ri];
            const side = ri === 0 ? 'left' : 'right';
            const hp = s.hoverProg[side];
            if (hp <= 0) continue;
            if (dx < rect.x || dx > rect.x + rect.w || dy < rect.y || dy > rect.y + rect.h) continue;

            const localX = (dx - rect.x) / rect.w;
            const localY = (dy - rect.y) / rect.h;
            const distFromCenter = Math.hypot(localX - 0.5, localY - 0.5);

            // Draw lines as bright dots, background as dim
            let isContent = false;
            // Title area
            if (localY > 0.12 && localY < 0.28) isContent = true;
            // Subtitle
            if (localY > 0.30 && localY < 0.40 && localX > 0.05 && localX < 0.7) isContent = localX < 0.55;
            // Text lines
            if (localY > 0.46 && localY < 0.88) {
              const lineIdx = Math.floor((localY - 0.46) / 0.14);
              const lineWidth = [0.72, 0.6, 0.68][lineIdx] || 0.7;
              isContent = localX > 0.05 && localX < lineWidth;
            }
            // Border
            const borderW = 4 / rect.w, borderH = 4 / rect.h;
            if (localX < borderW || localX > 1 - borderW || localY < borderH || localY > 1 - borderH) isContent = true;

            const hoverAlpha = hoverReveal * hp * Math.max(0, 1 - distFromCenter * 1.5);

            if (isContent) {
              const ac = ri === 0 ? [124, 106, 255] : [0, 255, 136];
              const blend = hp;
              R = Math.round(255 * (1 - blend * 0.3) + ac[0] * blend * 0.3);
              G = Math.round(255 * (1 - blend * 0.3) + ac[1] * blend * 0.3);
              B = Math.round(255 * (1 - blend * 0.3) + ac[2] * blend * 0.3);
              alpha = Math.max(alpha, hoverAlpha + 0.15);
            } else {
              alpha = Math.max(alpha, bgOpacity + hoverAlpha * 0.15);
            }
          }

          if (alpha < 0.008) continue;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = `rgb(${R},${G},${B})`;
          ctx.beginPath();
          ctx.arc(dx, dy, dotSize, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Render card text labels when revealed
      for (let ri = 0; ri < rects.length; ri++) {
        const rect = rects[ri];
        const side = ri === 0 ? 'left' : 'right';
        const hp = s.hoverProg[side];
        if (hp < 0.3) continue;
        const card = rect.card;
        const ta = Math.min((hp - 0.3) / 0.4, 1);
        ctx.globalAlpha = ta * 0.92;
        ctx.fillStyle = ri === 0 ? '#a08cff' : '#00cc6a';
        ctx.font = `700 ${Math.round(14 * Math.min(rect.w / 200, 1.2))}px Inter,-apple-system,sans-serif`;
        ctx.fillText(card.title, rect.x + 12, rect.y + Math.round(rect.h * 0.22));
        ctx.globalAlpha = ta * 0.6;
        ctx.fillStyle = '#aaa';
        ctx.font = `400 ${Math.round(10 * Math.min(rect.w / 200, 1.2))}px Inter,sans-serif`;
        ctx.fillText(card.subtitle, rect.x + 12, rect.y + Math.round(rect.h * 0.34));
        ctx.globalAlpha = ta * 0.5;
        ctx.fillStyle = '#888';
        ctx.font = `400 ${Math.round(9 * Math.min(rect.w / 200, 1.2))}px Inter,sans-serif`;
        card.lines.forEach((line, li) => {
          ctx.fillText(line, rect.x + 12, rect.y + Math.round(rect.h * (0.50 + li * 0.14)));
        });
        ctx.globalAlpha = 1;
      }

      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    function onMouseMove(e) {
      const r = wrap.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      stateRef.current.mouse = { x: mx, y: my };
      const rects = getCardRects();
      let hov = null;
      for (let i = 0; i < rects.length; i++) {
        const rect = rects[i];
        if (mx >= rect.x && mx <= rect.x + rect.w && my >= rect.y && my <= rect.y + rect.h) {
          hov = i === 0 ? 'left' : 'right'; break;
        }
      }
      stateRef.current.hoveredCard = hov;
    }
    function onMouseLeave() { stateRef.current.mouse = { x: -9999, y: -9999 }; stateRef.current.hoveredCard = null; }

    wrap.addEventListener('mousemove', onMouseMove);
    wrap.addEventListener('mouseleave', onMouseLeave);

    return () => {
      cancelAnimationFrame(rafId); ro.disconnect();
      wrap.removeEventListener('mousemove', onMouseMove);
      wrap.removeEventListener('mouseleave', onMouseLeave);
    };
  }, []);

  const SLIDERS = [
    { key: 'spacing', label: 'Dot Spacing', min: 6, max: 28, step: 0.5 },
    { key: 'dotSize', label: 'Dot Size', min: 0.5, max: 4, step: 0.1 },
    { key: 'cursorRadius', label: 'Glow Radius', min: 20, max: 200, step: 1 },
    { key: 'cursorIntensity', label: 'Glow Intensity', min: 0, max: 1, step: 0.01 },
    { key: 'hoverReveal', label: 'Hover Reveal', min: 0, max: 1, step: 0.01 },
    { key: 'bgOpacity', label: 'Base Opacity', min: 0.01, max: 0.3, step: 0.005 },
  ];

  return (
    <div ref={wrapRef} className="dhc-wrap" style={{ background: '#080808', position: 'relative', width: '100%', height: '100%' }}>
      <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0 }} />
      <div style={{ position: 'absolute', top: 16, left: '50%', transform: 'translateX(-50%)', color: 'rgba(255,255,255,0.25)', fontSize: 10, fontFamily: 'monospace', letterSpacing: '0.25em', pointerEvents: 'none', userSelect: 'none', whiteSpace: 'nowrap', zIndex: 2 }}>
        HOVER CARDS — move cursor over the cards
      </div>
      <div style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'rgba(8,8,8,0.85)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: 12, zIndex: 3, minWidth: 160 }}>
        <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: 9, fontFamily: 'monospace', letterSpacing: '0.15em', marginBottom: 10 }}>DOT CONTROLS</div>
        {SLIDERS.map(({ key, label, min, max, step }) => (
          <div key={key} style={{ marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'rgba(200,200,200,0.5)', fontSize: 8, fontFamily: 'monospace', marginBottom: 2 }}>
              <span>{label}</span><span style={{ color: 'rgba(255,255,255,0.7)' }}>{config[key].toFixed(step < 0.1 ? 2 : 1)}</span>
            </div>
            <input type="range" min={min} max={max} step={step} value={config[key]}
              onChange={e => set(key, parseFloat(e.target.value))}
              style={{ width: '100%', accentColor: '#7c6aff' }} />
          </div>
        ))}
      </div>
    </div>
  );
}
