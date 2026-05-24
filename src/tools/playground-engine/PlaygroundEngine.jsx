import { useRef, useEffect, useState, useCallback } from 'react';
import '../tools.css';

const SPACE = 255;
const JCB = [
  "        _____     ",
  "    ___[_o_o_]_   ",
  "   |          |__ ",
  "  [O==O==O==O==o\\]",
];
const JCB_H = JCB.length;
const JCB_W = JCB[0].length;
const JCB_FRONT = JCB_W - 1;

function parseRamp(s) {
  const t = (s || '').trim();
  if (!t) return ['.', ':', '-', '=', '+', '*', '#', '%', '@'];
  return t.includes(' ') ? t.split(/\s+/) : Array.from(t);
}

const easeOutCubic = t => 1 - Math.pow(1 - t, 3);

function createPlaygroundEngine(stageEl, pre, sources, tweaks) {
  let T = Object.assign({
    fontSize: 10,
    ramp: '. , : ; i I ! r v c z Y U C O Q 0 m w q d b k h * # M W & 8 B @ $',
    scatterMs: 1500, holdMs: 2800, fallMs: 1900, sweepMs: 2400, regatherMs: 1600,
    gravity: 65, darkHero: true, loop: true
  }, tweaks || {});

  let SOURCES = sources.slice();
  let cols = 0, rows = 0, N = 0, ramp = parseRamp(T.ramp);
  let baseChar, sx, sy, delayArr, vx, vy, offX, offY, settleY, pushed, outChar;
  const imageData = [], imgEls = [], loaded = [];
  let phase = 'SCATTER', phaseStart = 0, lastFrame = 0, running = false, rafId = 0, imageIdx = 0;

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
    stageEl.style.background = T.darkHero ? '#0a0a0a' : '';
    pre.style.color = T.darkHero ? '#e7e5dc' : '#111';
  }

  function rebuild() {
    pre.style.fontSize = T.fontSize + 'px'; pre.style.lineHeight = T.fontSize + 'px';
    const cell = measureCell(); const r = pre.getBoundingClientRect();
    cols = Math.max(20, Math.floor(r.width / cell.w));
    rows = Math.max(10, Math.floor(r.height / cell.h));
    N = cols * rows;
    baseChar = new Uint8Array(N); baseChar.fill(SPACE);
    sx = new Float32Array(N); sy = new Float32Array(N);
    delayArr = new Float32Array(N);
    vx = new Float32Array(N); vy = new Float32Array(N);
    offX = new Float32Array(N); offY = new Float32Array(N);
    settleY = new Int16Array(N); pushed = new Uint8Array(N);
    outChar = new Array(N);
    ramp = parseRamp(T.ramp);
    for (let i = 0; i < SOURCES.length; i++) if (loaded[i]) bakeAt(i);
    if (loaded[imageIdx]) seedFromImage(imageIdx);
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
    const sctx = small.getContext('2d'); sctx.drawImage(off, 0, 0, cols, rows);
    const data = sctx.getImageData(0, 0, cols, rows).data;
    const arr = new Uint8Array(N); const rampL = ramp.length; const bgBr = T.darkHero ? 10 : 243;
    for (let k = 0; k < N; k++) {
      const r0 = data[k*4], g0 = data[k*4+1], b0 = data[k*4+2], a0 = data[k*4+3];
      let br = (r0 * 0.299 + g0 * 0.587 + b0 * 0.114);
      br = (a0 / 255) * br + (1 - a0 / 255) * bgBr;
      const density = T.darkHero ? (br / 255) : (1 - br / 255);
      if (density < 0.07) { arr[k] = SPACE; continue; }
      let idx = Math.floor(density * rampL);
      if (idx >= rampL) idx = rampL - 1;
      if (idx === SPACE) idx = rampL - 1;
      arr[k] = idx;
    }
    imageData[i] = arr;
  }

  function seedFromImage(i) {
    if (!imageData[i]) return;
    baseChar.set(imageData[i]);
    offX.fill(0); offY.fill(0); vx.fill(0); vy.fill(0); pushed.fill(0);
    for (let k = 0; k < N; k++) {
      sx[k] = Math.random() * cols; sy[k] = Math.random() * rows;
      delayArr[k] = Math.random() * 0.55;
    }
    for (let k = 0; k < N; k++) settleY[k] = rows - 1 - ((Math.random() * 4) | 0);
  }

  function setPhase(p) { phase = p; phaseStart = performance.now(); }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
    const elapsed = (now - phaseStart) / 1000;
    for (let k = 0; k < N; k++) outChar[k] = ' ';

    if (phase === 'SCATTER') {
      const dur = T.scatterMs / 1000;
      for (let k = 0; k < N; k++) {
        const c = baseChar[k]; if (c === SPACE) continue;
        const tx = k % cols, ty = (k / cols) | 0;
        const localT = (elapsed - delayArr[k]) / Math.max(0.05, dur - delayArr[k]);
        const p = localT < 0 ? 0 : (localT > 1 ? 1 : easeOutCubic(localT));
        const ix = Math.round(sx[k] + (tx - sx[k]) * p);
        const iy = Math.round(sy[k] + (ty - sy[k]) * p);
        if (ix >= 0 && ix < cols && iy >= 0 && iy < rows) outChar[iy * cols + ix] = ramp[c];
      }
      if (elapsed >= dur) setPhase('HOLD');
    } else if (phase === 'HOLD') {
      for (let k = 0; k < N; k++) { const c = baseChar[k]; if (c !== SPACE) outChar[k] = ramp[c]; }
      if (elapsed >= T.holdMs / 1000) setPhase('FALL');
    } else if (phase === 'FALL') {
      const g = T.gravity;
      for (let k = 0; k < N; k++) {
        const c = baseChar[k]; if (c === SPACE) continue;
        const x = k % cols, oy2 = (k / cols) | 0;
        if (elapsed >= delayArr[k]) { vy[k] += g * dt; offY[k] += vy[k] * dt; }
        let ny = oy2 + offY[k];
        if (ny >= settleY[k]) {
          ny = settleY[k]; offY[k] = settleY[k] - oy2;
          if (Math.abs(vy[k]) > 3) { vy[k] = -vy[k] * 0.55; offX[k] += (Math.random() - 0.5) * 0.6; }
          else vy[k] = 0;
        }
        const drawX = x + (offX[k] | 0), drawY = ny | 0;
        if (drawX >= 0 && drawX < cols && drawY >= 0 && drawY < rows) outChar[drawY * cols + drawX] = ramp[c];
      }
      if (elapsed >= T.fallMs / 1000) setPhase('SWEEP');
    } else if (phase === 'SWEEP') {
      const dur = T.sweepMs / 1000;
      const p = Math.min(1, elapsed / dur);
      const jcbX = -JCB_W + p * (cols + JCB_W + 8);
      const jcbY = rows - JCB_H;
      const bucketX = jcbX + JCB_FRONT;
      const jcbSpeed = (cols + JCB_W + 8) / dur;
      const g = T.gravity;

      for (let k = 0; k < N; k++) {
        const c = baseChar[k]; if (c === SPACE) continue;
        const x = k % cols, settledRow = settleY[k];
        if (!pushed[k]) {
          if (x + (offX[k] | 0) <= bucketX) {
            pushed[k] = 1; offX[k] = 0; offY[k] = 0;
            const upBias = 0.7 + (rows - settledRow) * 0.18;
            vy[k] = -jcbSpeed * (0.55 + Math.random() * 0.55) * upBias;
            vx[k] = jcbSpeed * (0.25 + Math.random() * 0.55);
            offX[k] += (Math.random() - 0.5) * 1.2;
          } else {
            const drawX = x + (offX[k] | 0), drawY = settledRow;
            if (drawX >= 0 && drawX < cols && drawY >= 0 && drawY < rows) outChar[drawY * cols + drawX] = ramp[c];
            continue;
          }
        }
        vy[k] += g * dt; vx[k] *= Math.pow(0.985, dt * 60);
        offX[k] += vx[k] * dt; offY[k] += vy[k] * dt;
        const drawX = x + (offX[k] | 0), drawY = settledRow + (offY[k] | 0);
        if (drawX >= 0 && drawX < cols && drawY >= 0 && drawY < rows) outChar[drawY * cols + drawX] = ramp[c];
      }

      for (let r = 0; r < JCB_H; r++) {
        const row = JCB[r];
        for (let cc = 0; cc < JCB_W; cc++) {
          const ch = row.charAt(cc); if (ch === ' ') continue;
          const px = (jcbX | 0) + cc, py = jcbY + r;
          if (px >= 0 && px < cols && py >= 0 && py < rows) outChar[py * cols + px] = ch;
        }
      }

      if (p >= 1) {
        for (let k = 0; k < N; k++) {
          if (baseChar[k] === SPACE) continue;
          const xx = k % cols, sRow = settleY[k];
          sx[k] = pushed[k] ? xx + offX[k] : xx + offX[k];
          sy[k] = pushed[k] ? sRow + offY[k] : sRow;
        }
        offX.fill(0); offY.fill(0); vx.fill(0); vy.fill(0); pushed.fill(0);
        for (let k = 0; k < N; k++) delayArr[k] = Math.random() * 0.30;
        if (T.loop) { imageIdx = (imageIdx + 1) % Math.max(1, SOURCES.length); }
        setPhase('REGATHER');
      }
    } else if (phase === 'REGATHER') {
      const dur = T.regatherMs / 1000;
      for (let k = 0; k < N; k++) {
        const c = baseChar[k]; if (c === SPACE) continue;
        const tx = k % cols, ty = (k / cols) | 0;
        const localT = (elapsed - delayArr[k]) / Math.max(0.05, dur - delayArr[k]);
        const p = localT < 0 ? 0 : (localT > 1 ? 1 : easeOutCubic(localT));
        const ix = Math.round(sx[k] + (tx - sx[k]) * p);
        const iy = Math.round(sy[k] + (ty - sy[k]) * p);
        if (ix >= 0 && ix < cols && iy >= 0 && iy < rows) outChar[iy * cols + ix] = ramp[c];
      }
      if (elapsed >= dur) {
        if (loaded[imageIdx]) { seedFromImage(imageIdx); }
        setPhase(loaded[imageIdx] ? 'SCATTER' : 'HOLD');
      }
    }

    let str = '';
    for (let y = 0; y < rows; y++) str += outChar.slice(y * cols, (y + 1) * cols).join('') + '\n';
    pre.textContent = str;
    rafId = requestAnimationFrame(frame);
  }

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
    if (loaded[imageIdx]) { seedFromImage(imageIdx); setPhase('SCATTER'); }
    rafId = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(rafId); }
  function destroy() { stop(); window.removeEventListener('resize', resizeH); }

  applyTheme(); rebuild();
  Promise.all(SOURCES.map((_, i) => loadSource(i))).then(() => { if (loaded[imageIdx]) start(); });

  return {
    start, stop, destroy,
    setSources(urls) {
      stop(); SOURCES = urls.slice(); imageData.length = 0; imgEls.length = 0; loaded.length = 0;
      for (let i = 0; i < SOURCES.length; i++) loaded[i] = false; imageIdx = 0;
      Promise.all(SOURCES.map((_, j) => loadSource(j))).then(() => { if (loaded[0]) start(); });
    },
    apply(next) {
      T = Object.assign({}, T, next);
      if (next.darkHero !== undefined) applyTheme();
      if (next.fontSize !== undefined) rebuild();
      if (next.ramp !== undefined) ramp = parseRamp(T.ramp);
    },
  };
}

export default function PlaygroundEngine() {
  const wrapRef = useRef();
  const preRef = useRef();
  const engineRef = useRef(null);
  const [imageUrls, setImageUrls] = useState([]);
  const [fontSize, setFontSize] = useState(10);
  const [darkMode, setDarkMode] = useState(true);
  const [phase, setPhaseLabel] = useState('Upload images to start');

  useEffect(() => {
    if (!wrapRef.current || !preRef.current) return;
    const engine = createPlaygroundEngine(wrapRef.current, preRef.current, imageUrls, { fontSize, darkHero: darkMode });
    engineRef.current = engine;
    return () => { engine.destroy(); imageUrls.forEach(url => { try { URL.revokeObjectURL(url); } catch {} }); };
  }, []);

  useEffect(() => {
    if (engineRef.current) engineRef.current.apply({ fontSize, darkHero: darkMode });
  }, [fontSize, darkMode]);

  const handleUpload = useCallback((e) => {
    const files = Array.from(e.target.files); if (!files.length) return;
    const urls = files.map(f => URL.createObjectURL(f));
    setImageUrls(urls);
    if (engineRef.current) engineRef.current.setSources(urls);
    setPhaseLabel(`${files.length} image${files.length > 1 ? 's' : ''} loaded`);
  }, []);

  return (
    <div className="engine-wrap" ref={wrapRef} style={{ background: darkMode ? '#0a0a0a' : '#f3f1ea' }}>
      <pre className="engine-pre" ref={preRef} style={{ fontFamily: '"JetBrains Mono","Fira Code","Courier New",monospace', userSelect: 'none', cursor: 'default' }} />
      <div className="engine-controls">
        <label className="engine-btn" style={{ cursor: 'pointer' }}>
          ⬆ Upload {imageUrls.length > 1 ? `${imageUrls.length} images` : 'image'}
          <input type="file" accept="image/*" multiple onChange={handleUpload} style={{ display: 'none' }} />
        </label>
        {imageUrls.length === 0 && <span style={{ fontSize: 10, color: '#3a5a3a', letterSpacing: '0.5px' }}>Upload images — JCB bulldozer sweeps them away</span>}
        {imageUrls.length > 0 && <span style={{ fontSize: 10, color: '#3a5a3a', letterSpacing: '0.5px' }}>{phase}</span>}
        <div className="engine-slider-wrap">
          <span>Size</span>
          <input type="range" min={8} max={16} step={1} value={fontSize}
            onChange={e => setFontSize(parseInt(e.target.value))}
            className="engine-slider"
            style={{ background: `linear-gradient(to right,#00ff88 ${((fontSize-8)/8)*100}%,rgba(0,255,136,0.2) ${((fontSize-8)/8)*100}%)` }}
          />
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: '#3a5a3a', cursor: 'pointer' }}>
          <input type="checkbox" checked={darkMode} onChange={e => setDarkMode(e.target.checked)} style={{ accentColor: '#00ff88' }} />
          Dark
        </label>
      </div>
    </div>
  );
}
