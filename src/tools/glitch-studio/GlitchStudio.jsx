import { useRef, useState, useEffect, useCallback } from 'react';
import '../tools.css';

const slBg = (v,mn,mx) => { const p=((v-mn)/(mx-mn))*100; return `linear-gradient(to right,#ff4444 ${p}%,#1a0a0a ${p}%)`; };

function applyRgbSplit(data,w,h,amt){const out=new Uint8ClampedArray(data);const shift=Math.round(amt*w*0.05);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;const rx=Math.min(w-1,x+shift),bx=Math.max(0,x-shift);out[i]=data[(y*w+rx)*4];out[i+2]=data[(y*w+bx)*4+2];}return out;}
function applyVHS(data,w,h,intensity){const out=new Uint8ClampedArray(data);for(let y=0;y<h;y++){const wave=Math.sin(y*0.08+Date.now()*0.002)*intensity*6;const trackNoise=Math.random()>(1-intensity*0.02)?(Math.random()-0.5)*40:0;for(let x=0;x<w;x++){const sx=Math.max(0,Math.min(w-1,x+Math.round(wave+trackNoise)));const i=(y*w+x)*4,si=(y*w+sx)*4;out[i]=data[si];out[i+1]=data[si+1]*(0.9+Math.random()*0.1);out[i+2]=data[si+2];if(x>0){const pi=(y*w+x-1)*4;out[i+1]=Math.min(255,out[i+1]*0.7+out[pi+1]*0.3);}}}return out;}
function applyScanlines(data,w,h,intensity,gap){const out=new Uint8ClampedArray(data);for(let y=0;y<h;y++){if(y%gap===0)for(let x=0;x<w;x++){const i=(y*w+x)*4;out[i]=data[i]*(1-intensity);out[i+1]=data[i+1]*(1-intensity);out[i+2]=data[i+2]*(1-intensity);out[i+3]=data[i+3];}else out.set(data.subarray(y*w*4,(y+1)*w*4),y*w*4);}return out;}
function applyPixelSort(data,w,h,threshold){const out=new Uint8ClampedArray(data);for(let x=0;x<w;x++){const col=[];for(let y=0;y<h;y++){const i=(y*w+x)*4;const lum=data[i]*0.299+data[i+1]*0.587+data[i+2]*0.114;col.push({lum,r:data[i],g:data[i+1],b:data[i+2]});}let start=-1;for(let y=0;y<=h;y++){const bright=y<h&&col[y].lum>threshold*255;if(bright&&start===-1)start=y;if(!bright&&start!==-1){const seg=col.slice(start,y).sort((a,b)=>a.lum-b.lum);seg.forEach((p,j)=>{const i=((start+j)*w+x)*4;out[i]=p.r;out[i+1]=p.g;out[i+2]=p.b;});start=-1;}}}return out;}
function applyCorruption(data,w,h,intensity){const out=new Uint8ClampedArray(data);const strips=Math.floor(intensity*20);for(let s=0;s<strips;s++){const y=Math.floor(Math.random()*h);const stripH=Math.floor(Math.random()*8+1);const shift=Math.floor((Math.random()-0.5)*w*0.3*intensity);for(let dy=0;dy<stripH;dy++){const sy=Math.min(h-1,y+dy);for(let x=0;x<w;x++){const sx=Math.max(0,Math.min(w-1,x-shift));const i=(sy*w+x)*4,si=(sy*w+sx)*4;out[i]=data[si];out[i+1]=data[si+1];out[i+2]=data[si+2];out[i+3]=255;}}}return out;}
function applyNoise(data,w,h,intensity){const out=new Uint8ClampedArray(data);for(let i=0;i<out.length;i+=4){const n=(Math.random()-0.5)*255*intensity;out[i]=Math.max(0,Math.min(255,data[i]+n));out[i+1]=Math.max(0,Math.min(255,data[i+1]+n));out[i+2]=Math.max(0,Math.min(255,data[i+2]+n));out[i+3]=data[i+3];}return out;}
function applyVaporwave(data,w,h,intensity){const out=new Uint8ClampedArray(data);for(let i=0;i<out.length;i+=4){out[i]=Math.min(255,data[i]*(1+intensity*0.4)+intensity*30);out[i+1]=Math.max(0,data[i+1]*(1-intensity*0.2));out[i+2]=Math.min(255,data[i+2]*(1+intensity*0.6)+intensity*50);out[i+3]=data[i+3];}return out;}
function applyDuotone(data,w,h,intensity){const out=new Uint8ClampedArray(data);for(let i=0;i<out.length;i+=4){const lum=(data[i]*0.299+data[i+1]*0.587+data[i+2]*0.114)/255;out[i]=Math.min(255,Math.round(255*lum*intensity+data[i]*(1-intensity)));out[i+1]=Math.min(255,Math.round(0*lum*intensity+data[i+1]*(1-intensity)));out[i+2]=Math.min(255,Math.round(200*lum*intensity+data[i+2]*(1-intensity)));out[i+3]=data[i+3];}return out;}

const EFFECTS_DEF = [
  {key:'rgbSplit',label:'RGB Split',color:'#ff4',icon:'◈',params:{amount:[0.5,0,1,0.01]}},
  {key:'vhs',label:'VHS Tape',color:'#f8f',icon:'📼',params:{intensity:[0.5,0,1,0.01]}},
  {key:'scanlines',label:'Scanlines',color:'#4ff',icon:'≡',params:{intensity:[0.6,0,1,0.01],gap:[2,1,8,1]}},
  {key:'pixelSort',label:'Pixel Sort',color:'#ff8',icon:'↕',params:{threshold:[0.5,0,0.99,0.01]}},
  {key:'corruption',label:'Corruption',color:'#f44',icon:'⬞',params:{intensity:[0.4,0,1,0.01]}},
  {key:'noise',label:'Noise/Snow',color:'#aaa',icon:'∷',params:{intensity:[0.15,0,1,0.01]}},
  {key:'vaporwave',label:'Vaporwave',color:'#f4f',icon:'🌊',params:{intensity:[0.6,0,1,0.01]}},
  {key:'duotone',label:'Duotone',color:'#8f4',icon:'◑',params:{intensity:[0.7,0,1,0.01]}},
];

const initFx=()=>{const s={};EFFECTS_DEF.forEach(e=>{const p={on:false};Object.entries(e.params).forEach(([k,[def]])=>{p[k]=def;});s[e.key]=p;});return s;};

export default function GlitchStudio() {
  const canvasRef=useRef(); const sourceRef=useRef(null);
  const [fx,setFx]=useState(initFx); const [hasImg,setHasImg]=useState(false);
  const [animating,setAnimating]=useState(false); const rafRef=useRef();

  const render=useCallback(()=>{
    const canvas=canvasRef.current;if(!canvas||!sourceRef.current)return;
    const ctx=canvas.getContext('2d');const w=canvas.width,h=canvas.height;
    ctx.drawImage(sourceRef.current,0,0,w,h);
    let imgData=ctx.getImageData(0,0,w,h);let data=imgData.data;
    if(fx.vaporwave.on)data=applyVaporwave(data,w,h,fx.vaporwave.intensity);
    if(fx.duotone.on)data=applyDuotone(data,w,h,fx.duotone.intensity);
    if(fx.pixelSort.on)data=applyPixelSort(data,w,h,fx.pixelSort.threshold);
    if(fx.corruption.on)data=applyCorruption(data,w,h,fx.corruption.intensity);
    if(fx.vhs.on)data=applyVHS(data,w,h,fx.vhs.intensity);
    if(fx.rgbSplit.on)data=applyRgbSplit(data,w,h,fx.rgbSplit.amount);
    if(fx.scanlines.on)data=applyScanlines(data,w,h,fx.scanlines.intensity,fx.scanlines.gap);
    if(fx.noise.on)data=applyNoise(data,w,h,fx.noise.intensity);
    ctx.putImageData(new ImageData(data,w,h),0,0);
  },[fx]);

  useEffect(()=>{
    if(!hasImg)return;
    if(animating){const loop=()=>{render();rafRef.current=requestAnimationFrame(loop);};loop();return()=>cancelAnimationFrame(rafRef.current);}
    else render();
  },[fx,hasImg,animating,render]);

  const handleUpload=(e)=>{
    const file=e.target.files[0];if(!file)return;
    const url=URL.createObjectURL(file);const img=new Image();
    img.onload=()=>{const canvas=canvasRef.current;const MAX=800,scale=Math.min(1,MAX/Math.max(img.width,img.height));canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);sourceRef.current=img;setHasImg(true);URL.revokeObjectURL(url);};
    img.src=url;
  };
  const handleDownload=()=>{const a=document.createElement('a');a.href=canvasRef.current.toDataURL('image/png');a.download='glitch-output.png';a.click();};
  const setParam=(ek,pk,val)=>setFx(f=>({...f,[ek]:{...f[ek],[pk]:val}}));
  const toggleFx=(ek)=>setFx(f=>({...f,[ek]:{...f[ek],on:!f[ek].on}}));

  return (
    <div className="gs-layout">
      <aside className="gs-sidebar">
        <div className="gs-head"><span className="gs-logo">GLITCH STUDIO</span><span className="gs-sub">8 canvas effects</span></div>
        <div className="gs-section">
          <div className="gs-section-label">SOURCE</div>
          <label className="gs-upload-btn">{hasImg?'⬆ CHANGE IMAGE':'⬆ UPLOAD IMAGE'}<input type="file" accept="image/*" onChange={handleUpload} style={{display:'none'}}/></label>
          <label className="gs-anim-row"><input type="checkbox" checked={animating} onChange={e=>setAnimating(e.target.checked)}/><span>Animate (live VHS/noise)</span></label>
        </div>
        <div className="gs-section gs-section--effects">
          <div className="gs-section-label">EFFECTS <span className="gs-active-count">{EFFECTS_DEF.filter(e=>fx[e.key]?.on).length} ON</span></div>
          {EFFECTS_DEF.map(eff=>{
            const state=fx[eff.key];
            return (
              <div key={eff.key} className={`gs-effect${state.on?' active':''}`} style={{'--eff-color':eff.color}}>
                <button className="gs-eff-header" onClick={()=>toggleFx(eff.key)}>
                  <span className="gs-eff-icon">{eff.icon}</span>
                  <span className="gs-eff-label">{eff.label}</span>
                  <span className={`gs-eff-dot${state.on?' on':''}`}/>
                </button>
                {state.on&&Object.entries(eff.params).map(([pk,[,mn,mx,step]])=>(
                  <div key={pk} className="gs-param-row">
                    <span className="gs-param-label">{pk.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase())}</span>
                    <span className="gs-param-val">{step<0.1?state[pk].toFixed(2):state[pk]}</span>
                    <input type="range" min={mn} max={mx} step={step} value={state[pk]}
                      onChange={e=>setParam(eff.key,pk,parseFloat(e.target.value))}
                      style={{background:slBg(state[pk],mn,mx)}} className="gs-slider"/>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
        <div className="gs-section">
          <button className="gs-download-btn" onClick={handleDownload} disabled={!hasImg}>⬇ EXPORT PNG</button>
        </div>
      </aside>
      <main className="gs-canvas-area">
        {!hasImg&&<div className="gs-empty"><div className="gs-empty-icon">⚡</div><div className="gs-empty-text">Upload an image to start glitching</div></div>}
        <canvas ref={canvasRef} className={`gs-canvas${hasImg?'':' hidden'}`}/>
      </main>
    </div>
  );
}
