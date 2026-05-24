import { useRef, useState, useEffect, useCallback } from 'react';
import * as THREE from 'three';
import '../tools.css';

/* ── Vertex shader ─────────────────────────────────────────────────────────── */
const VERT = `varying vec2 vUv;
void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;

/* ── Fragment shader – all 13 effects chained ─────────────────────────────── */
const FRAG = `
precision highp float;
uniform sampler2D u_tex;
uniform sampler2D u_bayer;
uniform vec2      u_res;
uniform float     u_time;
uniform int       u_hasImg;
// CRT
uniform float u_crt,u_barrel,u_scanCnt,u_scanInt,u_slot,u_vigAmt,u_flicker;
// Chromatic
uniform float u_chroma,u_chromaAmt;
// Glitch
uniform float u_glitch,u_glitchInt,u_glitchSpd;
// Pixelate
uniform float u_pixel,u_pixelSz;
// Halftone
uniform float u_half,u_halfSz,u_halfTone;
// ASCII
uniform float u_ascii,u_asciiSz;
// Dither
uniform float u_dither,u_ditherSz;
// Posterize
uniform float u_poster,u_posterLvl;
// Edge detect
uniform float u_edge,u_edgeInt;
// Blur
uniform float u_blur,u_blurRad,u_blurAng;
// Grain
uniform float u_grain,u_grainAmt;
// Vignette
uniform float u_vig,u_vigSz,u_vigSoft;
// Invert / color correction
uniform float u_invert,u_hue,u_sat,u_bright;

varying vec2 vUv;

float rand(vec2 n){ return fract(sin(dot(n,vec2(127.1,311.7)))*43758.5453); }

// ── HSL helpers ──────────────────────────────────────────────────────────────
vec3 rgb2hsl(vec3 c){
  float mx=max(max(c.r,c.g),c.b),mn=min(min(c.r,c.g),c.b);
  float l=(mx+mn)*0.5,s=0.0,h=0.0,d=mx-mn;
  if(d>0.0){ s=l>0.5?d/(2.0-mx-mn):d/(mx+mn);
    if(mx==c.r) h=(c.g-c.b)/d+(c.g<c.b?6.0:0.0);
    else if(mx==c.g) h=(c.b-c.r)/d+2.0; else h=(c.r-c.g)/d+4.0; h/=6.0; }
  return vec3(h,s,l);}
float h2r(float p,float q,float t){
  if(t<0.0)t+=1.0; if(t>1.0)t-=1.0;
  if(t<0.1667)return p+(q-p)*6.0*t; if(t<0.5)return q;
  if(t<0.6667)return p+(q-p)*(0.6667-t)*6.0; return p;}
vec3 hsl2rgb(vec3 c){
  if(c.y==0.0)return vec3(c.z);
  float q=c.z<0.5?c.z*(1.0+c.y):c.z+c.y-c.z*c.y,p=2.0*c.z-q;
  return vec3(h2r(p,q,c.x+0.3333),h2r(p,q,c.x),h2r(p,q,c.x-0.3333));}

// ── Animated gradient (no image) ─────────────────────────────────────────────
vec4 mkGrad(vec2 uv){
  float t=u_time*0.22;
  float v=sin(uv.x*2.3+t)*cos(uv.y*1.9-t*0.8)+sin(uv.x*3.7-t*0.5)*sin(uv.y*2.8+t*0.9)*0.6;
  v=v*0.5+0.5;
  vec3 a=vec3(0.08,0.0,0.28),b=vec3(0.0,0.45,0.82),c2=vec3(0.9,0.08,0.55);
  return vec4(mix(mix(a,b,v),c2,sin(t*0.5+v)*0.5+0.5),1.0);}

// ── CRT barrel ───────────────────────────────────────────────────────────────
vec2 barrel(vec2 uv,float str){
  uv=uv*2.0-1.0; float r2=dot(uv,uv);
  uv*=1.0+str*r2+str*0.3*r2*r2; return uv*0.5+0.5;}

// ── CRT overlay (scanlines + slot-mask + vignette + flicker) ─────────────────
vec4 crtOver(vec4 col,vec2 uv,vec2 fc){
  float scan=1.0-u_scanInt*abs(sin(uv.y*u_scanCnt*3.14159));
  float mask=u_slot>0.5?(0.65+0.35*abs(sin((fc.x+mod(floor(fc.y),2.0)*0.5)*3.14159*0.667))):1.0;
  vec2 d=abs(uv-0.5)*2.0;
  float vig=1.0-smoothstep(0.5,1.2,dot(d,d))*u_vigAmt;
  float flick=1.0-u_flicker*0.4*rand(vec2(floor(u_time*12.0),1.0));
  return vec4(col.rgb*scan*mask*vig*flick,col.a);}

// ── Glitch strips ─────────────────────────────────────────────────────────────
vec2 glitchUV(vec2 uv){
  float row=floor(uv.y*32.0);
  float n=rand(vec2(row,floor(u_time*u_glitchSpd)));
  uv.x+=step(1.0-u_glitchInt*0.5,n)*(rand(vec2(row+1.0,u_time))-0.5)*0.3*u_glitchInt;
  float bigRow=floor(uv.y*5.0);
  float bigN=rand(vec2(bigRow*7.3,floor(u_time*u_glitchSpd*0.3)));
  uv.x+=step(0.96,bigN)*(rand(vec2(bigRow,u_time*0.2))-0.5)*u_glitchInt*0.6;
  return uv;}

// ── Halftone ──────────────────────────────────────────────────────────────────
vec4 halftoneFn(vec2 uv,vec4 col){
  float cell=max(0.004,u_halfSz*0.035);
  vec2 grd=floor(uv/cell)*cell+cell*0.5;
  float d=length(uv-grd)/cell;
  float lum=dot(col.rgb,vec3(0.299,0.587,0.114));
  return vec4(col.rgb*step(d,lum*0.75*u_halfTone),col.a);}

// ── ASCII brightness-band cells ───────────────────────────────────────────────
vec4 asciiFn(vec2 uv){
  float cell=max(0.006,u_asciiSz*0.04);
  vec2 cc=floor(uv/cell)*cell+cell*0.5;
  float lum=dot(texture2D(u_tex,clamp(cc,0.001,0.999)).rgb,vec3(0.299,0.587,0.114));
  vec2 local=fract(uv/cell);
  float x=local.x,y=local.y,pat=0.0;
  if(lum<0.15) pat=0.0;
  else if(lum<0.3) pat=step(length(local-0.5),0.1);
  else if(lum<0.5){
    float d1=step(length(local-vec2(0.5,0.3)),0.1),d2=step(length(local-vec2(0.5,0.7)),0.1);
    pat=min(1.0,d1+d2);}
  else if(lum<0.65){float d=length(local-0.5); pat=step(0.28,d)*step(d,0.43);}
  else if(lum<0.8){
    float h=abs(y-0.33)+abs(y-0.67),v=abs(x-0.33)+abs(x-0.67);
    pat=min(1.0,step(h,0.07)+step(v,0.07));}
  else pat=1.0;
  return vec4(texture2D(u_tex,clamp(cc,0.001,0.999)).rgb*pat,1.0);}

// ── Posterize ─────────────────────────────────────────────────────────────────
vec4 posterizeFn(vec4 col){ float lvl=max(2.0,u_posterLvl); return vec4(floor(col.rgb*lvl+0.5)/lvl,col.a);}

// ── Sobel edge ────────────────────────────────────────────────────────────────
vec4 sobelFn(vec2 uv){
  vec2 ts=1.0/u_res;
  vec4 tl=texture2D(u_tex,uv+vec2(-ts.x,-ts.y)),tc=texture2D(u_tex,uv+vec2(0,-ts.y)),tr_=texture2D(u_tex,uv+vec2(ts.x,-ts.y));
  vec4 ml=texture2D(u_tex,uv+vec2(-ts.x,0)),mr=texture2D(u_tex,uv+vec2(ts.x,0));
  vec4 bl=texture2D(u_tex,uv+vec2(-ts.x,ts.y)),bc=texture2D(u_tex,uv+vec2(0,ts.y)),br=texture2D(u_tex,uv+vec2(ts.x,ts.y));
  vec4 Gx=-tl-2.0*ml-bl+tr_+2.0*mr+br, Gy=-tl-2.0*tc-tr_+bl+2.0*bc+br;
  return clamp(sqrt(Gx*Gx+Gy*Gy)*u_edgeInt,0.0,1.0);}

// ── Directional blur ──────────────────────────────────────────────────────────
vec4 blurFn(vec2 uv){
  vec2 ts=u_blurRad/u_res;
  float ang=u_blurAng*0.01745;
  vec2 dir=vec2(cos(ang),sin(ang))*ts;
  vec4 c=texture2D(u_tex,uv)*0.25;
  c+=texture2D(u_tex,uv+dir)*0.1875;   c+=texture2D(u_tex,uv-dir)*0.1875;
  c+=texture2D(u_tex,uv+dir*2.0)*0.125; c+=texture2D(u_tex,uv-dir*2.0)*0.125;
  c+=texture2D(u_tex,uv+dir*3.0)*0.0625; c+=texture2D(u_tex,uv-dir*3.0)*0.0625;
  c+=texture2D(u_tex,uv+dir*4.0)*0.03125; c+=texture2D(u_tex,uv-dir*4.0)*0.03125;
  return c;}

// ── Film grain ────────────────────────────────────────────────────────────────
float grainFn(vec2 uv){ return (rand(uv+fract(u_time*0.0173))-0.5)*u_grainAmt*0.35;}

// ── Vignette ──────────────────────────────────────────────────────────────────
float vigFn(vec2 uv){ return 1.0-smoothstep(u_vigSz,u_vigSz+u_vigSoft,length((uv-0.5)*2.0));}

void main(){
  vec2 uv=vUv; vec2 fc=uv*u_res;

  // UV-space distortions
  if(u_crt>0.5)    uv=barrel(clamp(uv,0.001,0.999),u_barrel*0.35);
  if(u_glitch>0.5) uv=glitchUV(uv);
  if(u_pixel>0.5){ float sz=max(0.003,u_pixelSz/600.0); uv=floor(uv/sz)*sz+sz*0.5; }
  uv=clamp(uv,0.001,0.999);

  // Base sample
  vec4 col;
  if(u_hasImg==1){
    if(u_blur>0.5)       col=blurFn(uv);
    else if(u_edge>0.5)  col=sobelFn(uv);
    else if(u_ascii>0.5) col=asciiFn(uv);
    else                 col=texture2D(u_tex,uv);
    if(u_chroma>0.5){
      float a=u_chromaAmt*0.013;
      col.r=texture2D(u_tex,clamp(uv+vec2(a,0.0),0.001,0.999)).r;
      col.b=texture2D(u_tex,clamp(uv-vec2(a,0.0),0.001,0.999)).b;}
  } else {
    col=mkGrad(uv);
    if(u_chroma>0.5){
      float a=u_chromaAmt*0.013;
      col.r=mkGrad(uv+vec2(a,0.0)).r; col.b=mkGrad(uv-vec2(a,0.0)).b;}}

  // Color-space effects
  if(u_poster>0.5)  col=posterizeFn(col);
  if(u_invert>0.5)  col=vec4(1.0-col.rgb,col.a);
  if(u_half>0.5)    col=halftoneFn(uv,col);
  if(u_dither>0.5){
    float sz=max(1.0,u_ditherSz);
    float thr=texture2D(u_bayer,mod(fc/sz,4.0)/4.0).r;
    float lum=dot(col.rgb,vec3(0.299,0.587,0.114));
    col=vec4(vec3(step(thr,lum)),1.0);}

  // Overlay effects
  if(u_crt>0.5)   col=crtOver(col,uv,fc);
  if(u_grain>0.5) col.rgb+=grainFn(uv);
  if(u_vig>0.5)   col.rgb*=vigFn(uv);

  // Global color correction
  vec3 hsl=rgb2hsl(col.rgb);
  hsl.x=fract(hsl.x+u_hue);
  hsl.y=clamp(hsl.y*u_sat,0.0,1.0);
  col.rgb=hsl2rgb(hsl)*u_bright;

  gl_FragColor=clamp(col,0.0,1.0);
}`;

/* ── Effect definitions ─────────────────────────────────────────────────────── */
const EFFECTS = [
  { key:'crt',      label:'CRT',         color:'#4af', icon:'📺',
    params:{ barrel:[0.15,0,1,0.01],scanCnt:[30,5,80,1],scanInt:[0.17,0,0.6,0.01],slot:[1,0,1,1],vigAmt:[0.45,0,1,0.01],flicker:[0.2,0,1,0.01] }},
  { key:'chroma',   label:'Chromatic',   color:'#f4a', icon:'◈',
    params:{ chromaAmt:[0.5,0,2,0.05] }},
  { key:'glitch',   label:'Glitch',      color:'#f80', icon:'⚡',
    params:{ glitchInt:[0.5,0.05,1,0.05],glitchSpd:[3,0.5,10,0.5] }},
  { key:'pixel',    label:'Pixelate',    color:'#8f4', icon:'▦',
    params:{ pixelSz:[8,2,80,1] }},
  { key:'blur',     label:'Dir. Blur',   color:'#48f', icon:'◉',
    params:{ blurRad:[2,0.5,10,0.5],blurAng:[0,0,360,5] }},
  { key:'half',     label:'Halftone',    color:'#fa4', icon:'◐',
    params:{ halfSz:[5,1,15,0.5],halfTone:[1,0.5,2,0.05] }},
  { key:'ascii',    label:'ASCII',       color:'#4fa', icon:'Aa',
    params:{ asciiSz:[3,1,10,0.5] }},
  { key:'dither',   label:'Dither',      color:'#af4', icon:'⬞',
    params:{ ditherSz:[1,1,8,1] }},
  { key:'poster',   label:'Posterize',   color:'#f48', icon:'▓',
    params:{ posterLvl:[4,2,16,1] }},
  { key:'edge',     label:'Edge Detect', color:'#8af', icon:'◫',
    params:{ edgeInt:[2,0.5,8,0.1] }},
  { key:'grain',    label:'Film Grain',  color:'#ccc', icon:'∷',
    params:{ grainAmt:[0.15,0.01,1,0.01] }},
  { key:'vig',      label:'Vignette',    color:'#555', icon:'◎',
    params:{ vigSz:[0.7,0.1,1.5,0.05],vigSoft:[0.3,0.05,1,0.05] }},
  { key:'invert',   label:'Invert',      color:'#fff', icon:'◑', params:{} },
];

/* build initial state from EFFECTS */
const initFx = () => {
  const s = {};
  EFFECTS.forEach(e => {
    const p = { on: false };
    Object.entries(e.params).forEach(([k,[def]])=>{ p[k]=def; });
    s[e.key] = p;
  });
  return s;
};

/* ── Three.js uniform map ───────────────────────────────────────────────────── */
const buildUniforms = (imgTex, bayerTex) => ({
  u_tex:      { value: imgTex || new THREE.Texture() },
  u_bayer:    { value: bayerTex },
  u_res:      { value: new THREE.Vector2(800, 600) },
  u_time:     { value: 0 },
  u_hasImg:   { value: 0 },
  // CRT
  u_crt:      { value: 0 }, u_barrel:   { value: 0.15 }, u_scanCnt:  { value: 30 },
  u_scanInt:  { value: 0.17 }, u_slot:   { value: 1 },   u_vigAmt:   { value: 0.45 },
  u_flicker:  { value: 0.2 },
  // Chromatic
  u_chroma:   { value: 0 }, u_chromaAmt:{ value: 0.5 },
  // Glitch
  u_glitch:   { value: 0 }, u_glitchInt:{ value: 0.5 }, u_glitchSpd:{ value: 3 },
  // Pixelate
  u_pixel:    { value: 0 }, u_pixelSz:  { value: 8 },
  // Halftone
  u_half:     { value: 0 }, u_halfSz:   { value: 5 },   u_halfTone: { value: 1 },
  // ASCII
  u_ascii:    { value: 0 }, u_asciiSz:  { value: 3 },
  // Dither
  u_dither:   { value: 0 }, u_ditherSz: { value: 1 },
  // Posterize
  u_poster:   { value: 0 }, u_posterLvl:{ value: 4 },
  // Edge
  u_edge:     { value: 0 }, u_edgeInt:  { value: 2 },
  // Blur
  u_blur:     { value: 0 }, u_blurRad:  { value: 2 },   u_blurAng:  { value: 0 },
  // Grain
  u_grain:    { value: 0 }, u_grainAmt: { value: 0.15 },
  // Vignette
  u_vig:      { value: 0 }, u_vigSz:    { value: 0.7 }, u_vigSoft:  { value: 0.3 },
  // Other
  u_invert:   { value: 0 },
  u_hue:      { value: 0 }, u_sat:      { value: 1 },   u_bright:   { value: 1 },
});

/* ── Sync fx state → uniforms ────────────────────────────────────────────────── */
const syncUniforms = (mat, fx, cc) => {
  if (!mat) return;
  const u = mat.uniforms;
  const set = (k,v) => { if(u[k]) u[k].value=v; };
  // CRT
  set('u_crt',fx.crt.on?1:0); set('u_barrel',fx.crt.barrel); set('u_scanCnt',fx.crt.scanCnt);
  set('u_scanInt',fx.crt.scanInt); set('u_slot',fx.crt.slot?1:0);
  set('u_vigAmt',fx.crt.vigAmt); set('u_flicker',fx.crt.flicker);
  // Chromatic
  set('u_chroma',fx.chroma.on?1:0); set('u_chromaAmt',fx.chroma.chromaAmt);
  // Glitch
  set('u_glitch',fx.glitch.on?1:0); set('u_glitchInt',fx.glitch.glitchInt);
  set('u_glitchSpd',fx.glitch.glitchSpd);
  // Pixelate
  set('u_pixel',fx.pixel.on?1:0); set('u_pixelSz',fx.pixel.pixelSz);
  // Blur
  set('u_blur',fx.blur.on?1:0); set('u_blurRad',fx.blur.blurRad);
  set('u_blurAng',fx.blur.blurAng);
  // Halftone
  set('u_half',fx.half.on?1:0); set('u_halfSz',fx.half.halfSz); set('u_halfTone',fx.half.halfTone);
  // ASCII
  set('u_ascii',fx.ascii.on?1:0); set('u_asciiSz',fx.ascii.asciiSz);
  // Dither
  set('u_dither',fx.dither.on?1:0); set('u_ditherSz',fx.dither.ditherSz);
  // Posterize
  set('u_poster',fx.poster.on?1:0); set('u_posterLvl',fx.poster.posterLvl);
  // Edge
  set('u_edge',fx.edge.on?1:0); set('u_edgeInt',fx.edge.edgeInt);
  // Grain
  set('u_grain',fx.grain.on?1:0); set('u_grainAmt',fx.grain.grainAmt);
  // Vignette
  set('u_vig',fx.vig.on?1:0); set('u_vigSz',fx.vig.vigSz); set('u_vigSoft',fx.vig.vigSoft);
  // Invert
  set('u_invert',fx.invert.on?1:0);
  // Color correction
  set('u_hue',cc.hue/360); set('u_sat',cc.sat); set('u_bright',cc.bright);
};

const slBg = (v,mn,mx) => { const p=((v-mn)/(mx-mn))*100; return `linear-gradient(to right,#00e5ff ${p}%,#0a1520 ${p}%)`; };

export default function ShaderLab() {
  const canvasRef  = useRef();
  const rendRef    = useRef();
  const matRef     = useRef();
  const sceneRef   = useRef();
  const camRef     = useRef();
  const rafRef     = useRef();
  const [fx, setFx]   = useState(initFx);
  const [cc, setCc]   = useState({ hue: 0, sat: 1, bright: 1 });
  const [hasImg, setHasImg] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);

  /* ── Three.js init ─────────────────────────────────────────────────────────── */
  useEffect(() => {
    const canvas = canvasRef.current;
    const W = canvas.parentElement.clientWidth || 800;
    const H = canvas.parentElement.clientHeight || 600;

    const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(W, H);
    rendRef.current = renderer;

    const scene = new THREE.Scene(); sceneRef.current = scene;
    const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1); camRef.current = camera;

    // 4×4 Bayer dither texture
    const bd = new Uint8Array([0,128,32,160,192,64,224,96,48,176,16,144,240,112,208,80]);
    const bayerTex = new THREE.DataTexture(bd, 4, 4, THREE.RedFormat, THREE.UnsignedByteType);
    bayerTex.magFilter = THREE.NearestFilter;
    bayerTex.minFilter = THREE.NearestFilter;
    bayerTex.needsUpdate = true;

    const uniforms = buildUniforms(null, bayerTex);
    uniforms.u_res.value.set(W, H);

    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms });
    matRef.current = mat;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    scene.add(mesh);

    let t0 = performance.now();
    const loop = () => {
      rafRef.current = requestAnimationFrame(loop);
      mat.uniforms.u_time.value = (performance.now() - t0) / 1000;
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(rafRef.current);
      renderer.dispose();
      mat.dispose();
      bayerTex.dispose();
    };
  }, []);

  /* ── Sync uniforms on fx/cc change ─────────────────────────────────────────── */
  useEffect(() => { syncUniforms(matRef.current, fx, cc); }, [fx, cc]);

  /* ── Image upload ────────────────────────────────────────────────────────────── */
  const handleUpload = useCallback((e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    const loader = new THREE.TextureLoader();
    loader.load(url, (tex) => {
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      if (matRef.current) {
        matRef.current.uniforms.u_tex.value = tex;
        matRef.current.uniforms.u_hasImg.value = 1;
      }
      setHasImg(true);
    });
  }, [previewUrl]);

  /* ── Download ────────────────────────────────────────────────────────────────── */
  const handleDownload = () => {
    if (!rendRef.current) return;
    rendRef.current.render(sceneRef.current, camRef.current);
    const a = document.createElement('a');
    a.href = rendRef.current.domElement.toDataURL('image/png');
    a.download = 'shader-output.png';
    a.click();
  };

  /* ── Effect param updater ─────────────────────────────────────────────────────── */
  const setParam = (ek, pk, val) => setFx(f => ({ ...f, [ek]: { ...f[ek], [pk]: val } }));
  const toggleFx = (ek) => setFx(f => ({ ...f, [ek]: { ...f[ek], on: !f[ek].on } }));

  /* ── Render ───────────────────────────────────────────────────────────────────── */
  return (
    <div className="sl-layout" style={{ width: '100%', height: '100%' }}>
      <aside className="sl-sidebar">
        <div className="sl-head">
          <span className="sl-logo">SHADER LAB</span>
          <span className="sl-sub">13 GPU effects</span>
        </div>

        {/* Upload */}
        <div className="sl-section">
          <div className="sl-section-label">SOURCE</div>
          <label className="sl-upload-btn">
            {hasImg ? '⬆ CHANGE IMAGE' : '⬆ UPLOAD IMAGE'}
            <input type="file" accept="image/*" onChange={handleUpload} style={{ display:'none' }} />
          </label>
          {!hasImg && <div className="sl-hint">↑ No image? Uses live gradient</div>}
        </div>

        {/* Effects */}
        <div className="sl-section sl-section--effects">
          <div className="sl-section-label">EFFECTS  <span className="sl-active-count">{EFFECTS.filter(e=>fx[e.key]?.on).length} ACTIVE</span></div>
          {EFFECTS.map(eff => {
            const state = fx[eff.key];
            const paramKeys = Object.keys(eff.params);
            return (
              <div key={eff.key} className={`sl-effect${state.on ? ' active' : ''}`} style={{'--eff-color': eff.color}}>
                <button className="sl-eff-header" onClick={() => toggleFx(eff.key)}>
                  <span className="sl-eff-icon">{eff.icon}</span>
                  <span className="sl-eff-label">{eff.label}</span>
                  <span className={`sl-eff-dot${state.on ? ' on' : ''}`} />
                </button>
                {state.on && paramKeys.length > 0 && (
                  <div className="sl-eff-params">
                    {paramKeys.map(pk => {
                      const [,mn,mx,step] = eff.params[pk];
                      const val = state[pk];
                      if (pk === 'slot') return (
                        <label key={pk} className="sl-checkbox-row">
                          <input type="checkbox" checked={!!val} onChange={e=>setParam(eff.key,pk,e.target.checked?1:0)} />
                          <span>Slot Mask</span>
                        </label>
                      );
                      return (
                        <div key={pk} className="sl-param-row">
                          <span className="sl-param-label">{pk.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase())}</span>
                          <span className="sl-param-val">{typeof val === 'number' ? (step<0.1?val.toFixed(2):Number.isInteger(val)?val:val.toFixed(1)) : val}</span>
                          <input type="range" min={mn} max={mx} step={step} value={val}
                            onChange={e=>setParam(eff.key,pk,parseFloat(e.target.value))}
                            style={{ background: slBg(val,mn,mx) }} className="sl-slider" />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Color Correction */}
        <div className="sl-section">
          <div className="sl-section-label">COLOR CORRECTION</div>
          {[['hue','Hue',0,360,1],['sat','Saturation',0,2,0.05],['bright','Brightness',0,2,0.05]].map(([k,label,mn,mx,step])=>(
            <div key={k} className="sl-param-row" style={{marginBottom:10}}>
              <span className="sl-param-label">{label}</span>
              <span className="sl-param-val">{k==='hue'?Math.round(cc[k])+'°':cc[k].toFixed(2)}</span>
              <input type="range" min={mn} max={mx} step={step} value={cc[k]}
                onChange={e=>setCc(c=>({...c,[k]:parseFloat(e.target.value)}))}
                style={{ background: slBg(cc[k],mn,mx) }} className="sl-slider" />
            </div>
          ))}
        </div>

        {/* Export */}
        <div className="sl-section">
          <button className="sl-download-btn" onClick={handleDownload}>⬇ EXPORT PNG</button>
        </div>
      </aside>

      <main className="sl-canvas-area" style={{ width: '100%', height: '100%' }}>
        <div className="sl-hud">
          {EFFECTS.filter(e=>fx[e.key]?.on).map(e=>(
            <span key={e.key} className="sl-hud-chip" style={{borderColor:e.color,color:e.color}}>{e.label}</span>
          ))}
        </div>
        <canvas ref={canvasRef} className="sl-canvas" />
      </main>
    </div>
  );
}
