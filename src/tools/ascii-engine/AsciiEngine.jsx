import { useRef, useEffect, useState, useCallback } from 'react';
import '../tools.css';

const SPACE = 255;
const DEMO_CHARS = [
  'M','W','@','#','$','%','&','8','B','0','Q','O','C','U','Y','v','r','!','I','i',';',':',',','.',' '
];

function parseRamp(s) {
  const t = (s||'').trim();
  if (!t) return ['.', ':', '-', '=', '+', '*', '#', '%', '@'];
  return t.includes(' ') ? t.split(/\s+/) : Array.from(t);
}

function createEngine(heroEl, pre, sources, tweaks) {
  let T = Object.assign({ fontSize:11, ramp:'. , : ; i I ! r v c z Y U C O Q 0 m w q d b k h * # M W & 8 B @ $', buildMs:1200, holdMs:2400, fallMs:1700, revealMs:2400, gravity:55, darkHero:true, loop:true }, tweaks||{});

  let cols=0, rows=0, N=0, ramp=parseRamp(T.ramp);
  let baseChar, offY, vy, delay, revealT, gridOut, outBuf;
  const imageData=[], imgEls=[], loaded=[];
  let SOURCES=sources.slice(), imageIdx=0, phase='BUILD', phaseStart=0, lastFrame=0, running=false, rafId=0;

  function measureCell() {
    const probe=document.createElement('span');
    probe.style.cssText='position:absolute;visibility:hidden;white-space:pre;font-family:'+getComputedStyle(pre).fontFamily+';font-size:'+T.fontSize+'px;line-height:'+T.fontSize+'px;letter-spacing:0;';
    probe.textContent='M'.repeat(100);
    document.body.appendChild(probe);
    const w=probe.getBoundingClientRect().width/100;
    document.body.removeChild(probe);
    return {w:w||(T.fontSize*0.6),h:T.fontSize};
  }

  function rebuild() {
    pre.style.fontSize=T.fontSize+'px'; pre.style.lineHeight=T.fontSize+'px';
    pre.style.color=T.darkHero?'#e7e5dc':'#111';
    heroEl.style.background=T.darkHero?'#0a0a0a':'';
    const cell=measureCell(); const r=pre.getBoundingClientRect();
    cols=Math.max(20,Math.floor(r.width/cell.w)); rows=Math.max(10,Math.floor(r.height/cell.h)); N=cols*rows;
    baseChar=new Uint8Array(N); baseChar.fill(SPACE);
    offY=new Float32Array(N); vy=new Float32Array(N); delay=new Float32Array(N);
    revealT=new Float32Array(N); gridOut=new Uint8Array(N); outBuf=new Array(N+rows);
    ramp=parseRamp(T.ramp);
    for(let i=0;i<SOURCES.length;i++) if(loaded[i]) bakeAt(i);
    if(loaded[imageIdx]) baseChar.set(imageData[imageIdx]);
  }

  function bakeAt(i) {
    if(!imgEls[i]||!cols)return;
    const img=imgEls[i]; const rect=pre.getBoundingClientRect();
    const fullW=Math.max(1,Math.floor(cols*(rect.width/cols))), fullH=Math.max(1,Math.floor(rows*(rect.height/rows)));
    const off=document.createElement('canvas'); off.width=fullW; off.height=fullH;
    const octx=off.getContext('2d'); octx.fillStyle=T.darkHero?'#0a0a0a':'#f3f1ea'; octx.fillRect(0,0,fullW,fullH);
    const iw=img.naturalWidth, ih=img.naturalHeight, scale=Math.min(fullW/iw,fullH/ih);
    const dw=iw*scale, dh=ih*scale, dx=(fullW-dw)/2, dy=(fullH-dh)/2;
    octx.drawImage(img,dx,dy,dw,dh);
    const small=document.createElement('canvas'); small.width=cols; small.height=rows;
    const sctx=small.getContext('2d'); sctx.drawImage(off,0,0,cols,rows);
    const data=sctx.getImageData(0,0,cols,rows).data;
    const arr=new Uint8Array(N); const rampL=ramp.length; const bgBr=T.darkHero?10:243;
    for(let k=0;k<N;k++){
      const r0=data[k*4],g0=data[k*4+1],b0=data[k*4+2],a0=data[k*4+3];
      let br=(r0*0.299+g0*0.587+b0*0.114); br=(a0/255)*br+(1-a0/255)*bgBr;
      const density=T.darkHero?(br/255):(1-br/255);
      if(density<0.07){arr[k]=SPACE;continue;}
      let idx=Math.floor(density*rampL); if(idx>=rampL)idx=rampL-1; if(idx===SPACE)idx=rampL-1;
      arr[k]=idx;
    }
    imageData[i]=arr;
  }

  function setBase(i) {
    if(!imageData[i])return;
    baseChar.set(imageData[i]); offY.fill(0); vy.fill(0);
    for(let k=0;k<N;k++) delay[k]=Math.random()*0.45;
    const cx=cols/2, cy=rows/2, maxR=Math.hypot(cx,cy);
    for(let y=0;y<rows;y++) for(let x=0;x<cols;x++) revealT[y*cols+x]=Math.min(1,Math.hypot(x-cx,y-cy)/maxR*0.95+(Math.random()-0.5)*0.1);
  }

  function setPhase(p) { phase=p; phaseStart=performance.now(); }

  function frame(now) {
    if(!running)return;
    const dt=Math.min(0.05,(now-lastFrame)/1000); lastFrame=now;
    const elapsed=(now-phaseStart)/1000;
    gridOut.fill(SPACE);
    if(phase==='BUILD'){
      const t=elapsed/(T.buildMs/1000);
      for(let k=0;k<N;k++){const c=baseChar[k];if(c!==SPACE&&revealT[k]<=t)gridOut[k]=c;}
      if(t>=1)setPhase('HOLD');
    } else if(phase==='HOLD'){
      gridOut.set(baseChar); if(elapsed>=T.holdMs/1000)setPhase('FALL');
    } else if(phase==='FALL'){
      const g=T.gravity;
      for(let k=0;k<N;k++){
        const c=baseChar[k]; if(c===SPACE)continue;
        if(elapsed>=delay[k]){vy[k]+=g*dt; offY[k]+=vy[k]*dt;}
        const x=k%cols, oy=(k/cols)|0, ny=oy+(offY[k]|0);
        if(ny>=0&&ny<rows)gridOut[ny*cols+x]=c;
      }
      if(elapsed>=T.fallMs/1000)setPhase('REVEAL');
    } else if(phase==='REVEAL'){
      if(elapsed>=T.revealMs/1000&&T.loop){imageIdx=(imageIdx+1)%SOURCES.length;setBase(imageIdx);setPhase('BUILD');}
    }
    const buf=outBuf; let w=0;
    for(let y=0;y<rows;y++){for(let x=0;x<cols;x++){const c=gridOut[y*cols+x];buf[w++]=c===SPACE?' ':ramp[c];}buf[w++]='\n';}
    pre.textContent=buf.length===w?buf.join(''):buf.slice(0,w).join('');
    rafId=requestAnimationFrame(frame);
  }

  let resizeTO=0;
  const resizeH=()=>{clearTimeout(resizeTO);resizeTO=setTimeout(rebuild,120);};
  window.addEventListener('resize',resizeH);

  function loadSource(i) {
    return new Promise(res=>{
      const img=new Image(); img.onload=()=>{imgEls[i]=img;loaded[i]=true;if(cols)bakeAt(i);res();};
      img.onerror=()=>res(); img.src=SOURCES[i];
    });
  }

  function start(){if(running)return;running=true;lastFrame=performance.now();if(loaded[imageIdx]){setBase(imageIdx);setPhase('BUILD');}rafId=requestAnimationFrame(frame);}
  function stop(){running=false;cancelAnimationFrame(rafId);}
  function destroy(){stop();window.removeEventListener('resize',resizeH);}

  rebuild();
  Promise.all(SOURCES.map((_,i)=>loadSource(i))).then(()=>{if(loaded[imageIdx])start();});

  return {
    start, stop, destroy,
    setSources(urls){stop();SOURCES=urls.slice();imageData.length=0;imgEls.length=0;loaded.length=0;for(let i=0;i<SOURCES.length;i++)loaded[i]=false;imageIdx=0;Promise.all(SOURCES.map((_,j)=>loadSource(j))).then(()=>{if(loaded[0])start();});},
    apply(next){T=Object.assign({},T,next);rebuild();if(next.ramp)ramp=parseRamp(T.ramp);}
  };
}

export default function AsciiEngine() {
  const wrapRef = useRef();
  const preRef = useRef();
  const engineRef = useRef(null);
  const [imageUrls, setImageUrls] = useState([]);
  const [fontSize, setFontSize] = useState(11);
  const [darkMode, setDarkMode] = useState(true);

  useEffect(() => {
    if (!wrapRef.current || !preRef.current) return;
    const engine = createEngine(wrapRef.current, preRef.current, imageUrls, { fontSize, darkHero: darkMode });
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
  }, []);

  return (
    <div className="engine-wrap" ref={wrapRef} style={{ background: darkMode ? '#0a0a0a' : '#f3f1ea' }}>
      <pre className="engine-pre" ref={preRef} style={{ fontFamily: '"JetBrains Mono","Fira Code","Courier New",monospace', userSelect: 'none', cursor: 'default' }} />
      <div className="engine-controls">
        <label className="engine-btn" style={{ cursor: 'pointer' }}>
          ⬆ Upload {imageUrls.length > 1 ? `${imageUrls.length} images` : 'image'}
          <input type="file" accept="image/*" multiple onChange={handleUpload} style={{ display: 'none' }} />
        </label>
        {imageUrls.length === 0 && <span style={{ fontSize: 10, color: '#3a5a3a', letterSpacing: '0.5px' }}>Upload images to animate</span>}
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
