import { useRef, useEffect, useState } from 'react';
import '../tools.css';

/* ── Inline fluid solver (Stam 2003) ── */
function createFluidEngine(heroEl, pre, tweaks) {
  let T = Object.assign({
    charset: '. · : ∙ ∘ ○ ◌ ◍ ◉ █',
    fontSize: 12, diffusion: 0.00015, decay: 0.962, damping: 0.965,
    iterations: 3, injectStrength: 1.25, injectRadius: 3, velocityGain: 6.0, accentEvery: 0
  }, tweaks || {});

  function parseCharset(s) {
    const t = (s||'').trim();
    if (!t) return ['.', ':', '-', '=', '+', '*', '#', '%', '@'];
    return t.includes(' ') ? t.split(/\s+/) : Array.from(t);
  }

  let cols=0, rows=0, N=0;
  let density, density0, velX, velX0, velY, velY0;
  let charRamp = parseCharset(T.charset);
  let outBuf = null, running=false, rafId=0;
  const IX = (x,y) => x + y*cols;
  function clamp(v,lo,hi){ return v<lo?lo:v>hi?hi:v; }

  function measureCell() {
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font-family:'+getComputedStyle(pre).fontFamily+';font-size:'+T.fontSize+'px;line-height:'+T.fontSize+'px;letter-spacing:0;';
    probe.textContent = 'M'.repeat(100);
    document.body.appendChild(probe);
    const w = probe.getBoundingClientRect().width / 100;
    document.body.removeChild(probe);
    return { w: w||(T.fontSize*0.6), h: T.fontSize };
  }

  function rebuild() {
    pre.style.fontSize = T.fontSize+'px'; pre.style.lineHeight = T.fontSize+'px';
    const cell = measureCell(); const r = pre.getBoundingClientRect();
    cols = Math.max(20, Math.floor(r.width/cell.w));
    rows = Math.max(12, Math.floor(r.height/cell.h));
    N = cols*rows;
    density=new Float32Array(N); density0=new Float32Array(N);
    velX=new Float32Array(N); velX0=new Float32Array(N);
    velY=new Float32Array(N); velY0=new Float32Array(N);
    outBuf = new Array(N+rows);
    charRamp = parseCharset(T.charset);
  }

  function diffuse(field,prev,a,iters) {
    const c=1+4*a;
    for(let k=0;k<iters;k++) for(let y=1;y<rows-1;y++) for(let x=1;x<cols-1;x++) {
      const i=IX(x,y); field[i]=(prev[i]+a*(field[i-1]+field[i+1]+field[i-cols]+field[i+cols]))/c;
    }
  }
  function advect(field,prev,u,v,dt) {
    const dtx=dt*cols, dty=dt*rows;
    for(let y=1;y<rows-1;y++) for(let x=1;x<cols-1;x++) {
      const i=IX(x,y);
      let fx=x-dtx*u[i], fy=y-dty*v[i];
      if(fx<0.5)fx=0.5; if(fx>cols-1.5)fx=cols-1.5;
      if(fy<0.5)fy=0.5; if(fy>rows-1.5)fy=rows-1.5;
      const x0=fx|0,x1=x0+1,y0=fy|0,y1=y0+1,sx=fx-x0,sy=fy-y0;
      const a=prev[IX(x0,y0)]*(1-sx)+prev[IX(x1,y0)]*sx;
      const b=prev[IX(x0,y1)]*(1-sx)+prev[IX(x1,y1)]*sx;
      field[i]=a*(1-sy)+b*sy;
    }
  }
  function step(dt) {
    const visc=T.diffusion*cols*rows;
    density0.set(velX); diffuse(velX,density0,visc,T.iterations);
    density0.set(velX); advect(velX,density0,velX,velY,dt);
    density0.set(velY); diffuse(velY,density0,visc,T.iterations);
    density0.set(velY); advect(velY,density0,velX,velY,dt);
    density0.set(density); diffuse(density,density0,T.diffusion*cols*rows,T.iterations);
    density0.set(density); advect(density,density0,velX,velY,dt);
    for(let i=0;i<N;i++){ density[i]*=T.decay; velX[i]*=T.damping; velY[i]*=T.damping; }
  }
  function inject(cx,cy,dx,dy) {
    const r=T.injectRadius, s=T.injectStrength, vg=T.velocityGain;
    for(let oy=-r;oy<=r;oy++) for(let ox=-r;ox<=r;ox++) {
      const d2=ox*ox+oy*oy; if(d2>r*r)continue;
      const x=cx+ox, y=cy+oy;
      if(x<1||x>=cols-1||y<1||y>=rows-1)continue;
      const i=IX(x,y), fall=Math.exp(-d2/(r*r*0.5));
      density[i]+=s*fall; velX[i]+=dx*vg*fall; velY[i]+=dy*vg*fall;
    }
  }
  function burst() {
    const cx=(cols/2)|0, cy=(rows/2)|0, r=Math.min(cols,rows)*0.18;
    for(let oy=-r;oy<=r;oy++) for(let ox=-r;ox<=r;ox++) {
      const d2=ox*ox+oy*oy; if(d2>r*r)continue;
      const x=(cx+ox)|0, y=(cy+oy)|0;
      if(x<1||x>=cols-1||y<1||y>=rows-1)continue;
      const i=IX(x,y), f=(1-d2/(r*r));
      density[i]+=1.6*f*f;
      const len=Math.sqrt(d2)||1;
      velX[i]+=(ox/len)*0.6*f; velY[i]+=(oy/len)*0.6*f;
    }
    for(let y=1;y<rows-1;y++) for(let x=1;x<cols-1;x++) {
      const i=IX(x,y); velX[i]+=Math.sin(y*0.18)*0.04; velY[i]+=Math.cos(x*0.18)*0.04;
    }
  }
  function render() {
    const ramp=charRamp, last=ramp.length-1, buf=outBuf;
    let w=0;
    for(let y=0;y<rows;y++) {
      const off=y*cols;
      for(let x=0;x<cols;x++) {
        let d=density[off+x];
        if(d<=0.01)buf[w++]=' '; else { if(d>1)d=1; buf[w++]=ramp[(d*last+0.5)|0]; }
      }
      buf[w++]='\n';
    }
    pre.textContent = buf.length===w ? buf.join('') : buf.slice(0,w).join('');
  }

  let lastX=-1, lastY=-1, lastT=0;
  function pointer(ev, isTouch) {
    const t=isTouch?ev.touches[0]:ev; if(!t)return;
    const r=pre.getBoundingClientRect();
    const px=t.clientX-r.left, py=t.clientY-r.top;
    if(px<0||py<0||px>r.width||py>r.height)return;
    const cellW=r.width/cols, cellH=r.height/rows;
    const cx=clamp((px/cellW)|0,0,cols-1), cy=clamp((py/cellH)|0,0,rows-1);
    const now=performance.now();
    let dx=0, dy=0;
    if(lastX>=0&&now-lastT<120){ dx=(cx-lastX)/Math.max(1,(now-lastT)/16); dy=(cy-lastY)/Math.max(1,(now-lastT)/16); }
    inject(cx,cy,dx,dy); lastX=cx; lastY=cy; lastT=now;
  }
  heroEl.addEventListener('mousemove', pointer, {passive:true});
  heroEl.addEventListener('touchmove', (e)=>pointer(e,true), {passive:true});

  let resizeTO=0;
  const resizeHandler=()=>{ clearTimeout(resizeTO); resizeTO=setTimeout(()=>{rebuild();burst();},120); };
  window.addEventListener('resize', resizeHandler);

  let frameCount=0, lastTime=performance.now();
  function loop(now) {
    if(!running)return;
    const dt=Math.min(0.05,(now-lastTime)/1000); lastTime=now; frameCount++;
    if(T.accentEvery>0&&(frameCount%T.accentEvery)===0) {
      const cx=(cols/2)|0, cy=(rows/2)|0;
      inject(cx,cy,(Math.random()-0.5)*8,(Math.random()-0.5)*8);
    }
    step(dt); render(); rafId=requestAnimationFrame(loop);
  }

  function start(){ if(running)return; running=true; lastTime=performance.now(); rafId=requestAnimationFrame(loop); }
  function stop(){ running=false; cancelAnimationFrame(rafId); }
  function destroy(){ stop(); window.removeEventListener('resize',resizeHandler); }

  rebuild(); burst(); start();
  return { burst, start, stop, destroy, apply(next){ T=Object.assign({},T,next); if(next.fontSize)rebuild(); if(next.charset)charRamp=parseCharset(T.charset); } };
}

export default function FluidEngine() {
  const wrapRef = useRef();
  const preRef = useRef();
  const engineRef = useRef(null);
  const [fontSize, setFontSize] = useState(12);

  useEffect(() => {
    if (!wrapRef.current || !preRef.current) return;
    const engine = createFluidEngine(wrapRef.current, preRef.current, { fontSize });
    engineRef.current = engine;
    return () => { engine.destroy(); };
  }, []);

  useEffect(() => {
    if (engineRef.current) engineRef.current.apply({ fontSize });
  }, [fontSize]);

  return (
    <div className="engine-wrap" ref={wrapRef}>
      <pre className="engine-pre" ref={preRef} style={{ color: '#00ff88', fontFamily: '"JetBrains Mono","Fira Code",monospace' }} />
      <div className="engine-controls">
        <span>Move cursor over canvas to inject fluid</span>
        <button className="engine-btn" onClick={() => engineRef.current?.burst()}>BURST</button>
        <div className="engine-slider-wrap">
          <span>Size</span>
          <input type="range" min={8} max={18} step={1} value={fontSize}
            onChange={e => setFontSize(parseInt(e.target.value))}
            className="engine-slider"
            style={{ background: `linear-gradient(to right,#00ff88 ${((fontSize-8)/10)*100}%,rgba(0,255,136,0.2) ${((fontSize-8)/10)*100}%)` }}
          />
          <span style={{ color: '#00ff88', fontSize: 10 }}>{fontSize}px</span>
        </div>
      </div>
    </div>
  );
}
