import { useRef, useEffect, useState, useCallback } from 'react';
import '../tools.css';

const SPACE = 255;

const RAMPS = [
  { value: '. , : ; i I ! r v c z Y U C O Q 0 m w q d b k h * # M W & 8 B @ $', label: 'PHOTOGRAPHIC' },
  { value: '. : - = + * # % @', label: 'CLASSIC' },
  { value: '. · : ∙ ∘ ○ ◌ ◍ ◉ █', label: 'DOTS' },
  { value: '░ ▒ ▓ █', label: 'BLOCK' },
  { value: '0 8 6 5 4 3 2 1 I ! < > / ? + = · .', label: 'TERMINAL' },
];

function parseRamp(s) {
  const t = (s || '').trim();
  if (!t) return ['.', ':', '-', '=', '+', '*', '#', '%', '@'];
  return t.includes(' ') ? t.split(/\s+/) : Array.from(t);
}

function createEngine(heroEl, pre, peekImg, realImgs, sources, tweaks) {
  let T = Object.assign({
    fontSize: 11,
    ramp: '. , : ; i I ! r v c z Y U C O Q 0 m w q d b k h * # M W & 8 B @ $',
    buildMs: 1200, holdMs: 2400, fallMs: 1700, revealMs: 2400,
    gravity: 55, darkHero: true, loop: true
  }, tweaks || {});

  let cols = 0, rows = 0, N = 0, ramp = parseRamp(T.ramp);
  let baseChar, offY, vy, delay, revealT, gridOut, outBuf;
  const imageData = [], imgEls = [], loaded = [];
  let SOURCES = sources.slice();
  let imageIdx = 0, phase = 'BUILD', phaseStart = 0, lastFrame = 0;
  let peekActive = false, running = false, rafId = 0;

  function measureCell() {
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font-family:' +
      getComputedStyle(pre).fontFamily + ';font-size:' + T.fontSize + 'px;line-height:' + T.fontSize + 'px;letter-spacing:0;';
    probe.textContent = 'M'.repeat(100);
    document.body.appendChild(probe);
    const w = probe.getBoundingClientRect().width / 100;
    document.body.removeChild(probe);
    return { w: w || (T.fontSize * 0.6), h: T.fontSize };
  }

  function applyTheme() {
    heroEl.style.background = T.darkHero ? '#0a0a0a' : '#f3f1ea';
    pre.style.color = T.darkHero ? '#e7e5dc' : '#141414';
  }

  function rebuild() {
    pre.style.fontSize = T.fontSize + 'px'; pre.style.lineHeight = T.fontSize + 'px';
    const cell = measureCell(); const r = pre.getBoundingClientRect();
    cols = Math.max(20, Math.floor(r.width / cell.w));
    rows = Math.max(10, Math.floor(r.height / cell.h));
    N = cols * rows;
    baseChar = new Uint8Array(N); baseChar.fill(SPACE);
    offY = new Float32Array(N); vy = new Float32Array(N);
    delay = new Float32Array(N); revealT = new Float32Array(N);
    gridOut = new Uint8Array(N); outBuf = new Array(N + rows);
    ramp = parseRamp(T.ramp);
    for (let i = 0; i < SOURCES.length; i++) if (loaded[i]) bakeAt(i);
    if (loaded[imageIdx]) baseChar.set(imageData[imageIdx]);
  }

  function bakeAt(i) {
    if (!imgEls[i] || !cols) return;
    const img = imgEls[i]; const rect = pre.getBoundingClientRect();
    const fullW = Math.max(1, Math.floor(cols * (rect.width / cols)));
    const fullH = Math.max(1, Math.floor(rows * (rect.height / rows)));
    const off = document.createElement('canvas'); off.width = fullW; off.height = fullH;
    const octx = off.getContext('2d'); octx.fillStyle = T.darkHero ? '#0a0a0a' : '#f3f1ea'; octx.fillRect(0, 0, fullW, fullH);
    const iw = img.naturalWidth, ih = img.naturalHeight, scale = Math.min(fullW / iw, fullH / ih);
    const dw = iw * scale, dh = ih * scale, dx = (fullW - dw) / 2, dy = (fullH - dh) / 2;
    octx.drawImage(img, dx, dy, dw, dh);
    const small = document.createElement('canvas'); small.width = cols; small.height = rows;
    small.getContext('2d').drawImage(off, 0, 0, cols, rows);
    const data = small.getContext('2d').getImageData(0, 0, cols, rows).data;
    const arr = new Uint8Array(N); const rampL = ramp.length; const bgBr = T.darkHero ? 10 : 243;
    for (let k = 0; k < N; k++) {
      const r0 = data[k*4], g0 = data[k*4+1], b0 = data[k*4+2], a0 = data[k*4+3];
      let br = r0 * 0.299 + g0 * 0.587 + b0 * 0.114;
      br = (a0 / 255) * br + (1 - a0 / 255) * bgBr;
      const density = T.darkHero ? br / 255 : 1 - br / 255;
      if (density < 0.07) { arr[k] = SPACE; continue; }
      let idx = Math.floor(density * rampL);
      if (idx >= rampL) idx = rampL - 1;
      if (idx === SPACE) idx = rampL - 1;
      arr[k] = idx;
    }
    imageData[i] = arr;
  }

  function setBase(i) {
    if (!imageData[i]) return;
    baseChar.set(imageData[i]);
    offY.fill(0); vy.fill(0);
    for (let k = 0; k < N; k++) delay[k] = Math.random() * 0.45;
    const cx = cols / 2, cy = rows / 2, maxR = Math.hypot(cx, cy);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      revealT[y * cols + x] = Math.min(1, Math.hypot(x - cx, y - cy) / maxR * 0.95 + (Math.random() - 0.5) * 0.1);
    }
    // Update peek image to current slide source
    if (peekImg && SOURCES[i]) peekImg.src = SOURCES[i];
    // Update real images: mark which one is current
    realImgs.forEach((el, k) => el.classList.toggle('ae-active', k === i));
  }

  function setPhase(p) {
    phase = p; phaseStart = performance.now();
    heroEl.classList.toggle('ae-in-reveal', p === 'REVEAL');
    // Show real image during REVEAL phase
    realImgs.forEach((el, k) => el.classList.toggle('ae-active', p === 'REVEAL' && k === imageIdx));
    // Only allow peek during BUILD and HOLD
    if ((p === 'BUILD' || p === 'HOLD') && peekActive) heroEl.classList.add('ae-peeking');
    else heroEl.classList.remove('ae-peeking');
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
    const elapsed = (now - phaseStart) / 1000;
    gridOut.fill(SPACE);

    if (phase === 'BUILD') {
      const t = elapsed / (T.buildMs / 1000);
      for (let k = 0; k < N; k++) { const c = baseChar[k]; if (c !== SPACE && revealT[k] <= t) gridOut[k] = c; }
      if (t >= 1) setPhase('HOLD');
    } else if (phase === 'HOLD') {
      gridOut.set(baseChar);
      if (elapsed >= T.holdMs / 1000) setPhase('FALL');
    } else if (phase === 'FALL') {
      const g = T.gravity;
      for (let k = 0; k < N; k++) {
        const c = baseChar[k]; if (c === SPACE) continue;
        if (elapsed >= delay[k]) { vy[k] += g * dt; offY[k] += vy[k] * dt; }
        const x = k % cols, oy = (k / cols) | 0, ny = oy + (offY[k] | 0);
        if (ny >= 0 && ny < rows) gridOut[ny * cols + x] = c;
      }
      if (elapsed >= T.fallMs / 1000) setPhase('REVEAL');
    } else if (phase === 'REVEAL') {
      if (elapsed >= T.revealMs / 1000 && T.loop) {
        imageIdx = (imageIdx + 1) % SOURCES.length;
        setBase(imageIdx); setPhase('BUILD');
      }
    }

    const buf = outBuf; let w = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) { const c = gridOut[y * cols + x]; buf[w++] = c === SPACE ? ' ' : ramp[c]; }
      buf[w++] = '\n';
    }
    pre.textContent = buf.length === w ? buf.join('') : buf.slice(0, w).join('');
    rafId = requestAnimationFrame(frame);
  }

  function setPeek(e) {
    const r = heroEl.getBoundingClientRect();
    const t = e.touches ? e.touches[0] : e; if (!t) return;
    const mx = t.clientX - r.left, my = t.clientY - r.top;
    if (mx < 0 || my < 0 || mx > r.width || my > r.height) return;
    if (peekImg) { peekImg.style.setProperty('--mx', mx + 'px'); peekImg.style.setProperty('--my', my + 'px'); }
    peekActive = true;
    if (phase === 'BUILD' || phase === 'HOLD') heroEl.classList.add('ae-peeking');
  }

  heroEl.addEventListener('mousemove', setPeek);
  heroEl.addEventListener('touchmove', setPeek, { passive: true });
  heroEl.addEventListener('mouseleave', () => { peekActive = false; heroEl.classList.remove('ae-peeking'); });

  let resizeTO = 0;
  const resizeH = () => { clearTimeout(resizeTO); resizeTO = setTimeout(rebuild, 120); };
  window.addEventListener('resize', resizeH);

  function loadSource(i) {
    return new Promise(res => {
      const img = new Image();
      img.onload = () => { imgEls[i] = img; loaded[i] = true; if (cols) bakeAt(i); res(); };
      img.onerror = () => res();
      img.src = SOURCES[i];
    });
  }

  function start() {
    if (running) return; running = true; lastFrame = performance.now();
    if (loaded[imageIdx]) { setBase(imageIdx); setPhase('BUILD'); }
    rafId = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(rafId); }
  function destroy() { stop(); window.removeEventListener('resize', resizeH); }

  applyTheme(); rebuild();
  Promise.all(SOURCES.map((_, i) => loadSource(i))).then(() => { if (loaded[imageIdx]) start(); });

  return {
    start, stop, destroy,
    nextSlide() {
      if (!SOURCES.length) return;
      imageIdx = (imageIdx + 1) % SOURCES.length;
      setBase(imageIdx); setPhase('BUILD');
    },
    restart() { if (loaded[imageIdx]) { setBase(imageIdx); setPhase('BUILD'); } },
    setSources(urls) {
      stop(); SOURCES = urls.slice(); imageData.length = 0; imgEls.length = 0; loaded.length = 0;
      for (let i = 0; i < SOURCES.length; i++) loaded[i] = false;
      imageIdx = 0;
      Promise.all(SOURCES.map((_, j) => loadSource(j))).then(() => { if (loaded[0]) start(); });
    },
    apply(next) {
      T = Object.assign({}, T, next);
      if (next.darkHero !== undefined) {
        applyTheme();
        for (let i = 0; i < SOURCES.length; i++) if (loaded[i]) bakeAt(i);
        if (loaded[imageIdx]) baseChar.set(imageData[imageIdx]);
      }
      if (next.fontSize !== undefined) rebuild();
      if (next.ramp !== undefined) {
        ramp = parseRamp(T.ramp);
        for (let i = 0; i < SOURCES.length; i++) if (loaded[i]) bakeAt(i);
        if (loaded[imageIdx]) baseChar.set(imageData[imageIdx]);
      }
    },
  };
}

const slBg = (v, mn, mx) => { const p = ((v - mn) / (mx - mn)) * 100; return `linear-gradient(to right,#00ff88 ${p}%,rgba(0,255,136,0.18) ${p}%)`; };

export default function AsciiEngine() {
  const stageRef = useRef();
  const preRef = useRef();
  const peekRef = useRef();
  const realRefsContainer = useRef([]);
  const engineRef = useRef(null);

  const [imageUrls, setImageUrls] = useState([]);
  const [params, setParams] = useState({
    fontSize: 11, ramp: RAMPS[0].value, darkHero: true,
    buildMs: 1200, holdMs: 2400, fallMs: 1700, revealMs: 2400, gravity: 55,
  });
  const set = useCallback((k, v) => setParams(p => ({ ...p, [k]: v })), []);

  // Sync params to engine when they change
  useEffect(() => {
    if (engineRef.current) engineRef.current.apply(params);
  }, [params]);

  // Init engine once
  useEffect(() => {
    if (!stageRef.current || !preRef.current) return;
    const engine = createEngine(
      stageRef.current, preRef.current, peekRef.current,
      realRefsContainer.current, imageUrls, params
    );
    engineRef.current = engine;
    return () => { engine.destroy(); imageUrls.forEach(url => { try { URL.revokeObjectURL(url); } catch {} }); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleUpload = useCallback((e) => {
    const files = Array.from(e.target.files); if (!files.length) return;
    const urls = files.map(f => URL.createObjectURL(f));
    setImageUrls(urls);
    if (engineRef.current) engineRef.current.setSources(urls);
  }, []);

  const TIMING = [
    { key: 'buildMs', label: 'Build', min: 400, max: 3000, step: 50 },
    { key: 'holdMs',  label: 'Hold',  min: 500, max: 6000, step: 100 },
    { key: 'fallMs',  label: 'Fall',  min: 500, max: 4000, step: 50 },
    { key: 'revealMs', label: 'Photo', min: 500, max: 6000, step: 100 },
  ];

  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', background: '#080808', fontFamily: '"JetBrains Mono","Fira Code",monospace', overflow: 'hidden' }}>
      {/* ── Left toolbar ── */}
      <aside style={{ width: 220, minWidth: 220, background: '#0a0a0a', borderRight: '1px solid #161616', display: 'flex', flexDirection: 'column', overflowY: 'auto', scrollbarWidth: 'thin', scrollbarColor: '#1a1a1a #0a0a0a' }}>
        {/* Header */}
        <div style={{ padding: '14px 14px 10px', borderBottom: '1px solid #161616' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.2em', color: '#00ff88' }}>⁄⁄ CONTROL</span>
            <span style={{ fontSize: 8, letterSpacing: '0.18em', color: '#2a4a2a' }}>ASCII ENGINE</span>
          </div>
        </div>

        {/* Source */}
        <div style={{ padding: '12px 14px', borderBottom: '1px solid #111' }}>
          <div style={{ fontSize: 8, letterSpacing: '0.22em', color: '#2a4a2a', marginBottom: 8, fontWeight: 600 }}>SOURCE</div>
          <label style={{ display: 'block', padding: '7px 10px', background: 'transparent', border: '1px solid #1e3a1e', color: '#00ff88', fontSize: 9, letterSpacing: '0.18em', cursor: 'pointer', textAlign: 'center' }}>
            ⬆ {imageUrls.length > 1 ? `${imageUrls.length} IMAGES` : 'UPLOAD IMAGE'}
            <input type="file" accept="image/*" multiple onChange={handleUpload} style={{ display: 'none' }} />
          </label>
          {imageUrls.length === 0 && <div style={{ fontSize: 8, color: '#2a4a2a', marginTop: 8, lineHeight: 1.5 }}>Upload images to start the ASCII slideshow with hover reveal</div>}
        </div>

        {/* Render */}
        <div style={{ padding: '12px 14px', borderBottom: '1px solid #111' }}>
          <div style={{ fontSize: 8, letterSpacing: '0.22em', color: '#2a4a2a', marginBottom: 10, fontWeight: 600 }}>RENDER</div>
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 9, color: '#3a5a3a', marginBottom: 4 }}>Char ramp</div>
            <select value={params.ramp} onChange={e => set('ramp', e.target.value)}
              style={{ width: '100%', background: '#111', color: '#e7e5dc', border: '1px solid #1e3e1e', padding: '5px 6px', fontSize: 9, fontFamily: 'inherit', cursor: 'pointer' }}>
              {RAMPS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>
          <PgRow label="Font size" value={`${params.fontSize}px`}>
            <input type="range" min={8} max={20} step={1} value={params.fontSize}
              onChange={e => set('fontSize', parseInt(e.target.value))}
              style={{ width: '100%', accentColor: '#00ff88', background: slBg(params.fontSize, 8, 20), height: 3 }} />
          </PgRow>
          <PgRow label="Dark terminal" value={params.darkHero ? 'ON' : 'OFF'}>
            <Toggle value={params.darkHero} onChange={v => set('darkHero', v)} />
          </PgRow>
        </div>

        {/* Timing */}
        <div style={{ padding: '12px 14px', borderBottom: '1px solid #111' }}>
          <div style={{ fontSize: 8, letterSpacing: '0.22em', color: '#2a4a2a', marginBottom: 10, fontWeight: 600 }}>TIMING</div>
          {TIMING.map(({ key, label, min, max, step }) => (
            <PgRow key={key} label={label} value={`${params[key]}ms`}>
              <input type="range" min={min} max={max} step={step} value={params[key]}
                onChange={e => set(key, parseInt(e.target.value))}
                style={{ width: '100%', accentColor: '#00ff88', background: slBg(params[key], min, max), height: 3 }} />
            </PgRow>
          ))}
        </div>

        {/* Physics */}
        <div style={{ padding: '12px 14px', borderBottom: '1px solid #111' }}>
          <div style={{ fontSize: 8, letterSpacing: '0.22em', color: '#2a4a2a', marginBottom: 10, fontWeight: 600 }}>PHYSICS</div>
          <PgRow label="Gravity" value={params.gravity}>
            <input type="range" min={10} max={200} step={5} value={params.gravity}
              onChange={e => set('gravity', parseInt(e.target.value))}
              style={{ width: '100%', accentColor: '#00ff88', background: slBg(params.gravity, 10, 200), height: 3 }} />
          </PgRow>
        </div>

        {/* Actions */}
        <div style={{ padding: '12px 14px', display: 'flex', gap: 6 }}>
          <button type="button" onClick={() => engineRef.current?.nextSlide()}
            style={{ flex: 1, background: 'transparent', border: '1px solid #1e3a1e', color: '#00ff88', padding: '7px 4px', fontSize: 8, fontFamily: 'inherit', letterSpacing: '0.14em', cursor: 'pointer' }}>
            NEXT
          </button>
          <button type="button" onClick={() => engineRef.current?.restart()}
            style={{ flex: 1, background: 'transparent', border: '1px solid #1e3a1e', color: '#3a5a3a', padding: '7px 4px', fontSize: 8, fontFamily: 'inherit', letterSpacing: '0.14em', cursor: 'pointer' }}>
            RESTART
          </button>
        </div>

        <div style={{ padding: '0 14px 14px', fontSize: 8, color: '#1e3a1e', lineHeight: 1.6 }}>
          HOVER STAGE → REAL IMAGE PEEKS THROUGH ASCII
        </div>
      </aside>

      {/* ── Stage ── */}
      <div ref={stageRef} className="ae-stage" style={{ flex: 1, position: 'relative', overflow: 'hidden', cursor: 'crosshair', background: params.darkHero ? '#0a0a0a' : '#f3f1ea' }}>
        {/* Real images — shown during REVEAL phase */}
        {imageUrls.map((url, i) => (
          <img key={url} ref={el => { realRefsContainer.current[i] = el; }}
            src={url} alt="" aria-hidden="true"
            className="ae-real-img" />
        ))}
        {/* ASCII pre */}
        <pre ref={preRef} style={{
          position: 'absolute', inset: 0, margin: 0, padding: 12,
          fontFamily: '"JetBrains Mono","Fira Code","Courier New",monospace',
          fontSize: params.fontSize, lineHeight: params.fontSize + 'px',
          letterSpacing: 0, whiteSpace: 'pre', overflow: 'hidden',
          userSelect: 'none', background: 'transparent',
          transition: 'opacity 500ms ease',
        }} />
        {/* Peek image — circular mask follows cursor */}
        <img ref={peekRef} alt="" aria-hidden="true" className="ae-peek-img"
          src={imageUrls[0] || ''} />
        {/* Empty state */}
        {imageUrls.length === 0 && (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: params.darkHero ? '#e7e5dc' : '#141414', pointerEvents: 'none' }}>
            <div style={{ fontSize: 24, letterSpacing: '0.4em', opacity: 0.3 }}>[ ⁄ ⁄ ]</div>
            <div style={{ fontSize: 11, letterSpacing: '0.25em', opacity: 0.5 }}>UPLOAD AN IMAGE TO BEGIN</div>
            <div style={{ fontSize: 9, opacity: 0.3, maxWidth: '34ch', textAlign: 'center', lineHeight: 1.6 }}>
              The engine renders it as ASCII, holds it, lets it fall with gravity, then reveals the real photo
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function PgRow({ label, value, children }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: '#3a5a3a', marginBottom: 4 }}>
        <span>{label}</span>
        <span style={{ color: '#5a7a5a', fontVariantNumeric: 'tabular-nums' }}>{value}</span>
      </div>
      {children}
    </div>
  );
}

function Toggle({ value, onChange }) {
  return (
    <div onClick={() => onChange(!value)} role="switch" aria-checked={value}
      style={{ width: 28, height: 14, background: value ? '#00ff88' : '#1e3a1e', borderRadius: 0, cursor: 'pointer', position: 'relative', transition: 'background 160ms', flexShrink: 0 }}>
      <div style={{ position: 'absolute', top: 2, left: value ? 14 : 2, width: 10, height: 10, background: value ? '#0a0a0a' : '#3a5a3a', transition: 'left 160ms' }} />
    </div>
  );
}
