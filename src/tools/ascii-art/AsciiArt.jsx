import { useRef, useState, useEffect, useCallback } from 'react';
import '../tools.css';

const CHARSETS = {
  Standard: ['@','#','S','%','?','*','+',';',':',',','.',' '],
  Dense:    ['█','▓','▒','░',' '],
  Symbols:  ['★','♦','♠','♣','●','◆','•','·',' '],
  Minimal:  ['#','+',' '],
  Numeric:  ['8','6','4','2','1','0',' '],
  Matrix:   ['0','1',' '],
};

const COLORS = {
  'White on Black': ['#ffffff','#000000'], 'Black on White': ['#000000','#ffffff'],
  'Green on Black': ['#00ff88','#000000'], 'Neon on Dark': ['#00e5ff','#050a0f'],
  'Fire': ['#ff6600','#0a0000'], 'Purple': ['#bf5af2','#080010']
};

const slBg = (v,mn,mx) => { const p=((v-mn)/(mx-mn))*100; return `linear-gradient(to right,#00ff88 ${p}%,#0a150a ${p}%)`; };

export default function AsciiArt() {
  const srcCanvasRef = useRef();
  const outCanvasRef = useRef();
  const [hasImg, setHasImg] = useState(false);
  const [charset, setCharset] = useState('Standard');
  const [colorMode, setColorMode] = useState('Green on Black');
  const [cellSize, setCellSize] = useState(8);
  const [useImgColor, setUseImgColor] = useState(false);
  const [invert, setInvert] = useState(false);
  const [halftoneMode, setHalftoneMode] = useState(false);
  const [halftoneShape, setHalftoneShape] = useState('circle');
  const [contrast, setContrast] = useState(1);

  const render = useCallback(() => {
    const src = srcCanvasRef.current, out = outCanvasRef.current;
    if (!src || !out || !hasImg) return;
    const sw = src.width, sh = src.height;
    const sCtx = src.getContext('2d');
    const fd = sCtx.getImageData(0, 0, sw, sh).data;
    const cols = Math.floor(sw / cellSize), rows = Math.floor(sh / cellSize);
    const cw = sw / cols, ch = sh / rows;
    out.width = sw; out.height = sh;
    const oCtx = out.getContext('2d');
    const [fg, bg] = COLORS[colorMode];
    oCtx.fillStyle = bg; oCtx.fillRect(0, 0, sw, sh);
    const chars = CHARSETS[charset];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        let rSum=0, gSum=0, bSum=0, cnt=0;
        const x0=Math.floor(col*cw), y0=Math.floor(row*ch);
        const x1=Math.min(sw,Math.floor((col+1)*cw)), y1=Math.min(sh,Math.floor((row+1)*ch));
        for (let py=y0; py<y1; py++) for (let px=x0; px<x1; px++) {
          const i=(py*sw+px)*4; rSum+=fd[i]; gSum+=fd[i+1]; bSum+=fd[i+2]; cnt++;
        }
        if (!cnt) continue;
        const r=rSum/cnt/255, g=gSum/cnt/255, b=bSum/cnt/255;
        let lum = r*0.299 + g*0.587 + b*0.114;
        lum = Math.max(0, Math.min(1, (lum-0.5)*contrast+0.5));
        if (invert) lum = 1 - lum;
        const cx = x0 + cw/2, cy = y0 + ch/2;
        if (halftoneMode) {
          const radius = (cellSize/2) * lum * 0.95;
          oCtx.fillStyle = useImgColor ? `rgb(${Math.round(r*255)},${Math.round(g*255)},${Math.round(b*255)})` : fg;
          oCtx.beginPath();
          if (halftoneShape === 'circle') oCtx.arc(cx, cy, radius, 0, Math.PI*2);
          else if (halftoneShape === 'square') oCtx.rect(cx-radius, cy-radius, radius*2, radius*2);
          else if (halftoneShape === 'diamond') { oCtx.moveTo(cx,cy-radius); oCtx.lineTo(cx+radius,cy); oCtx.lineTo(cx,cy+radius); oCtx.lineTo(cx-radius,cy); oCtx.closePath(); }
          else { oCtx.moveTo(cx,cy-radius); oCtx.lineTo(cx+radius,cy+radius); oCtx.lineTo(cx-radius,cy+radius); oCtx.closePath(); }
          oCtx.fill();
        } else {
          const idx = Math.round(lum * (chars.length-1));
          const ch2 = chars[idx];
          if (ch2 === ' ') continue;
          oCtx.fillStyle = useImgColor ? `rgb(${Math.round(r*255)},${Math.round(g*255)},${Math.round(b*255)})` : fg;
          oCtx.font = `bold ${Math.round(cellSize*0.9)}px 'Courier New',monospace`;
          oCtx.textAlign = 'center'; oCtx.textBaseline = 'middle';
          oCtx.fillText(ch2, cx, cy);
        }
      }
    }
  }, [hasImg, charset, colorMode, cellSize, useImgColor, invert, halftoneMode, halftoneShape, contrast]);

  useEffect(() => { render(); }, [render]);

  const handleUpload = (e) => {
    const file = e.target.files[0]; if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const MAX=600, scale=Math.min(1,MAX/Math.max(img.width,img.height));
      const w=Math.round(img.width*scale), h=Math.round(img.height*scale);
      const c=srcCanvasRef.current; c.width=w; c.height=h;
      c.getContext('2d').drawImage(img,0,0,w,h);
      setHasImg(true); URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleDownload = () => {
    const a=document.createElement('a');
    a.href=outCanvasRef.current.toDataURL('image/png');
    a.download='ascii-output.png'; a.click();
  };

  return (
    <div className="aa-layout">
      <aside className="aa-sidebar">
        <div className="aa-head"><span className="aa-logo">ASCII ART</span><span className="aa-sub">Halftone & character art</span></div>
        <div className="aa-section">
          <div className="aa-section-label">SOURCE</div>
          <label className="aa-upload-btn">{hasImg?'⬆ CHANGE IMAGE':'⬆ UPLOAD IMAGE'}<input type="file" accept="image/*" onChange={handleUpload} style={{display:'none'}}/></label>
        </div>
        <div className="aa-section">
          <div className="aa-section-label">MODE</div>
          <div className="aa-toggle-row">
            <button className={`aa-mode-tab${!halftoneMode?' active':''}`} onClick={()=>setHalftoneMode(false)}>ASCII</button>
            <button className={`aa-mode-tab${halftoneMode?' active':''}`} onClick={()=>setHalftoneMode(true)}>HALFTONE</button>
          </div>
          {halftoneMode && <div className="aa-shape-row">
            {['circle','square','diamond','triangle'].map(s=>(
              <button key={s} className={`aa-shape-btn${halftoneShape===s?' active':''}`} onClick={()=>setHalftoneShape(s)}>{s[0].toUpperCase()}</button>
            ))}
          </div>}
        </div>
        {!halftoneMode && <div className="aa-section">
          <div className="aa-section-label">CHARACTER SET</div>
          <div className="aa-charset-grid">
            {Object.keys(CHARSETS).map(cs=>(
              <button key={cs} className={`aa-cs-btn${charset===cs?' active':''}`} onClick={()=>setCharset(cs)}>{cs}</button>
            ))}
          </div>
        </div>}
        <div className="aa-section">
          <div className="aa-section-label">COLOR</div>
          <div className="aa-color-grid">
            {Object.keys(COLORS).map(cm=>(
              <button key={cm} className={`aa-col-btn${colorMode===cm?' active':''}`} onClick={()=>setColorMode(cm)}>{cm}</button>
            ))}
          </div>
          <label className="aa-check-row"><input type="checkbox" checked={useImgColor} onChange={e=>setUseImgColor(e.target.checked)}/><span>Use image colors</span></label>
        </div>
        <div className="aa-section">
          <div className="aa-section-label">ADJUSTMENTS</div>
          {[['cellSize','Cell Size',2,24,1],['contrast','Contrast',0.1,3,0.05]].map(([k,label,mn,mx,step])=>(
            <div key={k} className="aa-param-row">
              <div className="aa-param-head"><span>{label}</span><span className="aa-val">{k==='cellSize'?cellSize+'px':contrast.toFixed(2)}</span></div>
              <input type="range" min={mn} max={mx} step={step}
                value={k==='cellSize'?cellSize:contrast}
                onChange={e=>k==='cellSize'?setCellSize(parseInt(e.target.value)):setContrast(parseFloat(e.target.value))}
                style={{background:slBg(k==='cellSize'?cellSize:contrast,mn,mx)}} className="aa-slider"/>
            </div>
          ))}
          <label className="aa-check-row"><input type="checkbox" checked={invert} onChange={e=>setInvert(e.target.checked)}/><span>Invert brightness</span></label>
        </div>
        <div className="aa-section">
          <button className="aa-download-btn" onClick={handleDownload} disabled={!hasImg}>⬇ EXPORT PNG</button>
        </div>
      </aside>
      <main className="aa-canvas-area">
        <canvas ref={srcCanvasRef} style={{display:'none'}}/>
        {!hasImg && <div className="aa-empty"><div className="aa-empty-icon">Aa</div><div className="aa-empty-text">Upload an image to convert</div></div>}
        <canvas ref={outCanvasRef} className={`aa-canvas${hasImg?'':' hidden'}`}/>
      </main>
    </div>
  );
}
