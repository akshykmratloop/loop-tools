import { useRef, useState, useEffect, useCallback } from 'react';
import '../tools.css';

const slBg=(v,mn,mx)=>{const p=((v-mn)/(mx-mn))*100;return `linear-gradient(to right,#bf5af2 ${p}%,#0a0510 ${p}%)`};

function drawTile(ctx,cx,cy,r,shape,color){
  ctx.fillStyle=color;ctx.beginPath();
  switch(shape){
    case 'circle':ctx.arc(cx,cy,r*0.52,0,Math.PI*2);break;
    case 'square':ctx.rect(cx-r*0.52,cy-r*0.52,r*1.04,r*1.04);break;
    case 'diamond':ctx.moveTo(cx,cy-r*0.55);ctx.lineTo(cx+r*0.55,cy);ctx.lineTo(cx,cy+r*0.55);ctx.lineTo(cx-r*0.55,cy);ctx.closePath();break;
    case 'triangle':ctx.moveTo(cx,cy-r*0.6);ctx.lineTo(cx+r*0.55,cy+r*0.4);ctx.lineTo(cx-r*0.55,cy+r*0.4);ctx.closePath();break;
    case 'hexagon':for(let i=0;i<6;i++){const a=(i*Math.PI)/3-Math.PI/6;i===0?ctx.moveTo(cx+Math.cos(a)*r*0.55,cy+Math.sin(a)*r*0.55):ctx.lineTo(cx+Math.cos(a)*r*0.55,cy+Math.sin(a)*r*0.55);}ctx.closePath();break;
    case 'star':for(let i=0;i<10;i++){const a=(i*Math.PI)/5-Math.PI/2;const rr=i%2===0?r*0.52:r*0.22;i===0?ctx.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr):ctx.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr);}ctx.closePath();break;
    case 'cross':{const t=r*0.2;ctx.moveTo(cx-t,cy-r*0.5);ctx.lineTo(cx+t,cy-r*0.5);ctx.lineTo(cx+t,cy-t);ctx.lineTo(cx+r*0.5,cy-t);ctx.lineTo(cx+r*0.5,cy+t);ctx.lineTo(cx+t,cy+t);ctx.lineTo(cx+t,cy+r*0.5);ctx.lineTo(cx-t,cy+r*0.5);ctx.lineTo(cx-t,cy+t);ctx.lineTo(cx-r*0.5,cy+t);ctx.lineTo(cx-r*0.5,cy-t);ctx.lineTo(cx-t,cy-t);ctx.closePath();break;}
    default:ctx.arc(cx,cy,r*0.5,0,Math.PI*2);
  }
  ctx.fill();
}

export default function MosaicStudio() {
  const srcRef=useRef();const outRef=useRef();
  const [hasImg,setHasImg]=useState(false);
  const [tileSize,setTileSize]=useState(16);const [shape,setShape]=useState('circle');
  const [colorMode,setColorMode]=useState('image');const [gap,setGap]=useState(1);
  const [posterize,setPosterize]=useState(0);const [bgColor,setBgColor]=useState('#000000');
  const [borderColor,setBorderColor]=useState('#000000');const [borderWidth,setBorderWidth]=useState(0);
  const [rotate,setRotate]=useState(0);

  const render=useCallback(()=>{
    const src=srcRef.current,out=outRef.current;if(!src||!out||!hasImg)return;
    const sw=src.width,sh=src.height;
    const fd=src.getContext('2d').getImageData(0,0,sw,sh).data;
    out.width=sw;out.height=sh;
    const ctx=out.getContext('2d');
    ctx.fillStyle=bgColor;ctx.fillRect(0,0,sw,sh);
    const ts=tileSize;const cols=Math.ceil(sw/ts),rows=Math.ceil(sh/ts);
    const quantize=(v)=>posterize<2?v:Math.round(Math.round(v/(255/posterize))*(255/posterize));
    for(let row=0;row<rows;row++){for(let col=0;col<cols;col++){
      const x0=col*ts,y0=row*ts;
      let rSum=0,gSum=0,bSum=0,cnt=0;
      for(let py=y0;py<Math.min(sh,y0+ts);py++)for(let px=x0;px<Math.min(sw,x0+ts);px++){const i=(py*sw+px)*4;rSum+=fd[i];gSum+=fd[i+1];bSum+=fd[i+2];cnt++;}
      if(!cnt)continue;
      let r=quantize(rSum/cnt),g=quantize(gSum/cnt),b=quantize(bSum/cnt);
      const lum=(r*0.299+g*0.587+b*0.114)/255;
      let tileColor;
      switch(colorMode){
        case 'image':tileColor=`rgb(${r},${g},${b})`;break;
        case 'bw':tileColor=`rgb(${Math.round(lum*255)},${Math.round(lum*255)},${Math.round(lum*255)})`;break;
        case 'neon':tileColor=`hsl(${(col/cols*360+row/rows*90)%360},100%,${30+lum*50}%)`;break;
        case 'fire':tileColor=`hsl(${lum*30},100%,${20+lum*50}%)`;break;
        case 'ocean':tileColor=`hsl(${200+lum*40},80%,${20+lum*45}%)`;break;
        case 'rainbow':tileColor=`hsl(${(col+row)/(cols+rows)*360},90%,${35+lum*20}%)`;break;
        default:tileColor=`rgb(${r},${g},${b})`;
      }
      const cx=x0+ts/2,cy=y0+ts/2,r2=(ts-gap)/2;
      ctx.save();
      if(rotate){ctx.translate(cx,cy);ctx.rotate((rotate*Math.PI)/180);ctx.translate(-cx,-cy);}
      if(borderWidth>0)drawTile(ctx,cx,cy,r2+borderWidth,shape,borderColor);
      drawTile(ctx,cx,cy,r2,shape,tileColor);
      ctx.restore();
    }}
  },[hasImg,tileSize,shape,colorMode,gap,posterize,bgColor,borderColor,borderWidth,rotate]);

  useEffect(()=>{render();},[render]);

  const handleUpload=(e)=>{
    const file=e.target.files[0];if(!file)return;
    const url=URL.createObjectURL(file);const img=new Image();
    img.onload=()=>{const MAX=700,scale=Math.min(1,MAX/Math.max(img.width,img.height));const w=Math.round(img.width*scale),h=Math.round(img.height*scale);const c=srcRef.current;c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);setHasImg(true);URL.revokeObjectURL(url);};
    img.src=url;
  };
  const handleDownload=()=>{const a=document.createElement('a');a.href=outRef.current.toDataURL('image/png');a.download='mosaic-output.png';a.click();};

  return (
    <div className="ms-layout">
      <aside className="ms-sidebar">
        <div className="ms-head"><span className="ms-logo">MOSAIC STUDIO</span><span className="ms-sub">7 tile shapes</span></div>
        <div className="ms-section">
          <div className="ms-section-label">SOURCE</div>
          <label className="ms-upload-btn">{hasImg?'⬆ CHANGE IMAGE':'⬆ UPLOAD IMAGE'}<input type="file" accept="image/*" onChange={handleUpload} style={{display:'none'}}/></label>
        </div>
        <div className="ms-section">
          <div className="ms-section-label">TILE SHAPE</div>
          <div className="ms-shape-grid">
            {['circle','square','diamond','triangle','hexagon','star','cross'].map(s=>(
              <button key={s} className={`ms-shape-btn${shape===s?' active':''}`} onClick={()=>setShape(s)}>{s}</button>
            ))}
          </div>
        </div>
        <div className="ms-section">
          <div className="ms-section-label">COLOR MODE</div>
          <div className="ms-color-grid">
            {['image','bw','neon','fire','ocean','rainbow'].map(c=>(
              <button key={c} className={`ms-col-btn${colorMode===c?' active':''}`} onClick={()=>setColorMode(c)}>{c}</button>
            ))}
          </div>
        </div>
        <div className="ms-section">
          <div className="ms-section-label">SETTINGS</div>
          {[['tileSize','Tile Size',4,80,1,tileSize,setTileSize],['gap','Gap',0,tileSize-2,1,gap,setGap],['rotate','Rotation',0,45,1,rotate,setRotate],['posterize','Posterize',0,8,1,posterize,setPosterize]].map(([k,label,mn,mx,step,val,setter])=>(
            <div key={k} className="ms-param-row">
              <div className="ms-param-head"><span>{label}</span><span className="ms-val">{val}{k==='rotate'?'°':k==='tileSize'?'px':''}</span></div>
              <input type="range" min={mn} max={mx} step={step} value={val} onChange={e=>setter(parseFloat(e.target.value))} style={{background:slBg(val,mn,mx)}} className="ms-slider"/>
            </div>
          ))}
          <div className="ms-color-row"><span>Background</span><input type="color" value={bgColor} onChange={e=>setBgColor(e.target.value)} className="ms-color-pick"/></div>
          <div className="ms-color-row">
            <span>Border</span>
            <input type="color" value={borderColor} onChange={e=>setBorderColor(e.target.value)} className="ms-color-pick"/>
            <input type="range" min={0} max={4} step={0.5} value={borderWidth} onChange={e=>setBorderWidth(parseFloat(e.target.value))} style={{background:slBg(borderWidth,0,4),flex:1,marginLeft:8}} className="ms-slider"/>
          </div>
        </div>
        <div className="ms-section">
          <button className="ms-download-btn" onClick={handleDownload} disabled={!hasImg}>⬇ EXPORT PNG</button>
        </div>
      </aside>
      <main className="ms-canvas-area">
        <canvas ref={srcRef} style={{display:'none'}}/>
        {!hasImg&&<div className="ms-empty"><div className="ms-empty-icon">▦</div><div className="ms-empty-text">Upload an image to mosaicify</div></div>}
        <canvas ref={outRef} className={`ms-canvas${hasImg?'':' hidden'}`}/>
      </main>
    </div>
  );
}
