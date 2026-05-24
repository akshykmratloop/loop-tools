import { useRef, useMemo, useState, useEffect } from 'react';
import { Canvas, useFrame, extend } from '@react-three/fiber';
import { OrbitControls, Effects } from '@react-three/drei';
import { UnrealBloomPass } from 'three-stdlib';
import * as THREE from 'three';
import '../tools.css';

extend({ UnrealBloomPass });

// ── Constants ─────────────────────────────────────────────────────────────────
const CATEGORIES   = ['GEO', '2D', 'SYMBOL', 'TEXT', 'EMOJI'];
const GEO_NAMES    = ['Star', 'Dot', 'Square', 'Gear', 'Triangle', 'Diamond', 'Point', 'Line'];
const COLOR_MODES  = ['Image', 'Custom', 'B&W', 'Neon', 'Fire', 'Ocean', 'Rainbow'];
const SYMBOLS_LIST = ['★','♦','♠','♣','♥','⚡','✦','✧','◆','◇','▲','▼','●','○','■','□','✿','❀','✚','⬡'];
const EMOJIS_LIST  = ['🌟','🔥','💎','🌊','🦋','🌸','⚡','🎯','🐻','🐒','🚀','🛸','🏠','🦁','🐺','🦊','🌈','💫','🐉','✨'];
const LETTERS_LIST = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'];
const MOTION_MODES = [
  'STATIC','FLOAT','WAVE','BREATHE','ORBIT','EXPLODE',
  'GALAXY','GRAVITY','TORNADO','NOISE','PULSE','WARP','SHATTER','VORTEX',
  'STREAK','DESTROY','EXTINCTION',
];

// ── 2D shape builders ─────────────────────────────────────────────────────────
function buildHeart() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.5);
  s.bezierCurveTo( 0.55, 0.55,  0.65,-0.15, 0.38,-0.33);
  s.bezierCurveTo( 0.15,-0.55,  0,   -0.5,  0,   -0.5);
  s.bezierCurveTo( 0,   -0.5, -0.15,-0.55,-0.38,-0.33);
  s.bezierCurveTo(-0.65,-0.15,-0.55,  0.55, 0,    0.5);
  return s;
}
function buildStar5() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.5 : 0.21;
    if (i === 0) s.moveTo(Math.cos(a)*r, Math.sin(a)*r);
    else s.lineTo(Math.cos(a)*r, Math.sin(a)*r);
  }
  s.closePath(); return s;
}
function buildArrow() {
  const s = new THREE.Shape();
  s.moveTo(-0.5,0.18); s.lineTo(0,0.18); s.lineTo(0,0.5);
  s.lineTo(0.5,0); s.lineTo(0,-0.5); s.lineTo(0,-0.18); s.lineTo(-0.5,-0.18);
  s.closePath(); return s;
}
function buildBolt() {
  const s = new THREE.Shape();
  s.moveTo(0.22,0.5); s.lineTo(-0.18,0.04); s.lineTo(0.12,0.04);
  s.lineTo(-0.22,-0.5); s.lineTo(0.18,-0.04); s.lineTo(-0.12,-0.04);
  s.closePath(); return s;
}
function buildCross() {
  const t = 0.17, s = new THREE.Shape();
  s.moveTo(-t,0.5); s.lineTo(t,0.5); s.lineTo(t,t);
  s.lineTo(0.5,t); s.lineTo(0.5,-t); s.lineTo(t,-t);
  s.lineTo(t,-0.5); s.lineTo(-t,-0.5); s.lineTo(-t,-t);
  s.lineTo(-0.5,-t); s.lineTo(-0.5,t); s.lineTo(-t,t);
  s.closePath(); return s;
}
function buildMoon() {
  const s = new THREE.Shape();
  s.absarc(0,0,0.5,0,Math.PI*2,false);
  const hole = new THREE.Path();
  hole.absarc(0.18,0.1,0.37,0,Math.PI*2,true);
  s.holes.push(hole); return s;
}
function buildHouse() {
  const s = new THREE.Shape();
  s.moveTo(0,0.5); s.lineTo(0.5,0.08); s.lineTo(0.5,-0.5);
  s.lineTo(-0.5,-0.5); s.lineTo(-0.5,0.08); s.closePath(); return s;
}
function buildHexagon() {
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i/6)*Math.PI*2 - Math.PI/6;
    if (i===0) s.moveTo(Math.cos(a)*0.5, Math.sin(a)*0.5);
    else s.lineTo(Math.cos(a)*0.5, Math.sin(a)*0.5);
  }
  s.closePath(); return s;
}
function buildRing() {
  const s = new THREE.Shape();
  s.absarc(0,0,0.5,0,Math.PI*2,false);
  const hole = new THREE.Path();
  hole.absarc(0,0,0.3,0,Math.PI*2,true);
  s.holes.push(hole); return s;
}
function buildShield() {
  const s = new THREE.Shape();
  s.moveTo(0,-0.5); s.lineTo(-0.5,-0.2);
  s.lineTo(-0.5,0.5); s.lineTo(0.5,0.5); s.lineTo(0.5,-0.2);
  s.closePath(); return s;
}
function buildCrown() {
  const s = new THREE.Shape();
  s.moveTo(-0.5,-0.5); s.lineTo(-0.5,0); s.lineTo(-0.2,-0.22);
  s.lineTo(0,0.5); s.lineTo(0.2,-0.22); s.lineTo(0.5,0); s.lineTo(0.5,-0.5);
  s.closePath(); return s;
}
function buildLeaf() {
  const s = new THREE.Shape();
  s.moveTo(0,-0.5);
  s.bezierCurveTo(0.5,-0.28,0.5,0.28,0,0.5);
  s.bezierCurveTo(-0.5,0.28,-0.5,-0.28,0,-0.5);
  return s;
}
function buildRocket() {
  const s = new THREE.Shape();
  s.moveTo(0,0.5);
  s.bezierCurveTo(0.2,0.3,0.22,0,0.22,-0.15);
  s.lineTo(0.45,-0.5); s.lineTo(0.22,-0.32);
  s.lineTo(-0.22,-0.32);
  s.lineTo(-0.45,-0.5); s.lineTo(-0.22,-0.15);
  s.bezierCurveTo(-0.22,0,-0.2,0.3,0,0.5);
  return s;
}
function buildUFO() {
  const s = new THREE.Shape();
  s.moveTo(-0.5,0);
  s.bezierCurveTo(-0.5,0.22,-0.2,0.5,0,0.5);
  s.bezierCurveTo(0.2,0.5,0.5,0.22,0.5,0);
  s.bezierCurveTo(0.5,-0.25,0.3,-0.35,0,-0.35);
  s.bezierCurveTo(-0.3,-0.35,-0.5,-0.25,-0.5,0);
  return s;
}

const SHAPE_2D_DEFS = [
  { name:'Heart',   icon:'♥',  build:buildHeart   },
  { name:'Star',    icon:'★',  build:buildStar5   },
  { name:'Arrow',   icon:'→',  build:buildArrow   },
  { name:'Bolt',    icon:'⚡', build:buildBolt    },
  { name:'Cross',   icon:'✚',  build:buildCross   },
  { name:'Moon',    icon:'☽',  build:buildMoon    },
  { name:'House',   icon:'⌂',  build:buildHouse   },
  { name:'Hexagon', icon:'⬡',  build:buildHexagon },
  { name:'Ring',    icon:'○',  build:buildRing    },
  { name:'Shield',  icon:'⛨',  build:buildShield  },
  { name:'Crown',   icon:'♛',  build:buildCrown   },
  { name:'Leaf',    icon:'❧',  build:buildLeaf    },
  { name:'Rocket',  icon:'🚀', build:buildRocket  },
  { name:'UFO',     icon:'🛸', build:buildUFO     },
];

// ── Geometry & Material factories ─────────────────────────────────────────────
const getGeometry = (category, idx, depth) => {
  if (category === '2D') {
    const def = SHAPE_2D_DEFS[idx % SHAPE_2D_DEFS.length];
    const geo = new THREE.ExtrudeGeometry(def.build(), { depth: depth ?? 0.3, bevelEnabled: false });
    geo.center();
    return geo;
  }
  if (category !== 'GEO') return new THREE.PlaneGeometry(0.65, 0.65);
  switch (idx) {
    case 0: return new THREE.TetrahedronGeometry(0.5, 1);
    case 1: return new THREE.SphereGeometry(0.38, 6, 4);
    case 2: return new THREE.BoxGeometry(0.55, 0.55, 0.55);
    case 3: return new THREE.DodecahedronGeometry(0.4, 0);
    case 4: return new THREE.TetrahedronGeometry(0.5, 0);
    case 5: return new THREE.OctahedronGeometry(0.5, 0);
    case 6: return new THREE.SphereGeometry(0.2, 4, 3);
    case 7: return new THREE.CylinderGeometry(0.08, 0.08, 0.7, 4);
    default: return new THREE.SphereGeometry(0.38, 6, 4);
  }
};

const getMaterial = (category, char) => {
  if (category === 'GEO' || category === '2D')
    return new THREE.MeshBasicMaterial({ color: 0xffffff });
  const isEmoji = category === 'EMOJI';
  const size = 64;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.font = `${Math.floor(size*0.72)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (!isEmoji) ctx.fillStyle = '#ffffff';
  ctx.fillText(char, size/2, size/2);
  return new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(cv), transparent: true, alphaTest: 0.04, color: 0xffffff,
  });
};

// ── GEO Shape Icons ────────────────────────────────────────────────────────────
const ShapeIcon = ({ index }) => {
  const p = { width: 14, height: 14, fill: 'currentColor' };
  if (index===0) return <svg {...p} viewBox="0 0 24 24"><path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"/></svg>;
  if (index===1) return <svg {...p} viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>;
  if (index===2) return <svg {...p} viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16"/></svg>;
  if (index===3) return <svg {...p} viewBox="0 0 24 24"><path d="M12 15.5A3.5 3.5 0 018.5 12 3.5 3.5 0 0112 8.5a3.5 3.5 0 013.5 3.5 3.5 3.5 0 01-3.5 3.5m7.43-2.92c.04-.3.07-.62.07-.93s-.03-.63-.07-1l2.12-1.63c.19-.15.24-.42.12-.64l-2-3.46c-.12-.22-.39-.3-.61-.22l-2.49 1c-.52-.4-1.08-.73-1.69-.98l-.38-2.65C14.46 2.18 14.25 2 14 2h-4c-.25 0-.46.18-.49.42l-.38 2.65c-.61.25-1.17.58-1.69.98l-2.49-1c-.23-.09-.49 0-.61.22l-2 3.46c-.13.22-.07.49.12.64L4.57 11c-.04.37-.07.64-.07 1s.03.63.07.93l-2.12 1.66c-.19.15-.24.42-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1.01c.52.4 1.08.73 1.69.98l.38 2.65c.03.24.24.42.49.42h4c.25 0 .46-.18.49-.42l.38-2.65c.61-.25 1.17-.58 1.69-.98l2.49 1.01c.22.08.49 0 .61-.22l2-3.46c.12-.22.07-.49-.12-.64l-2.11-1.66Z"/></svg>;
  if (index===4) return <svg {...p} viewBox="0 0 24 24"><path d="M12 3L22 21H2Z"/></svg>;
  if (index===5) return <svg {...p} viewBox="0 0 24 24"><path d="M12 2L22 12L12 22L2 12Z"/></svg>;
  if (index===6) return <svg {...p} viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.5"/></svg>;
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="3" y1="12" x2="21" y2="12"/></svg>;
};

/* ─────────────────────────────────────────────────────────────────────────────
   SHARED MOTION ENGINE
───────────────────────────────────────────────────────────────────────────── */
function applyMotion(i, count, t, px, py, pz, motionMode, intensity, destroyData) {
  let ox = 0, oy = 0, oz = 0, sc = 1, streakD = 0;
  switch (motionMode) {
    case 'FLOAT':
      ox = Math.sin(t*0.5+i*0.01)*intensity*0.9;
      oy = Math.cos(t*0.3+i*0.01)*intensity*0.9;
      break;
    case 'WAVE':
      ox = Math.sin(t+py*0.5)*intensity;
      oy = Math.cos(t+px*0.5)*intensity*0.5;
      break;
    case 'BREATHE':
      sc = 1+Math.sin(t*1.5+i*0.005)*intensity*0.6;
      break;
    case 'ORBIT': {
      const a = t*0.5+(i/count)*Math.PI*2;
      ox = Math.sin(a)*intensity*0.6; oy = Math.cos(a)*intensity*0.6;
      break;
    }
    case 'EXPLODE': {
      const f = Math.abs(Math.sin(t*0.4))*intensity;
      ox = px*f*0.06; oy = py*f*0.06; oz = pz*f;
      break;
    }
    case 'GALAXY': {
      const radius = Math.max(0.1, Math.hypot(px,py));
      const baseAngle = Math.atan2(py,px);
      const angularSpeed = intensity*1.2/(1+radius*0.12);
      const angle = baseAngle+t*angularSpeed;
      const wobble = Math.sin(t*0.3+radius*0.05)*intensity*0.5;
      ox = Math.cos(angle)*(radius+wobble)-px;
      oy = Math.sin(angle)*(radius+wobble)-py;
      oz = Math.sin(angle*2+t*0.4)*intensity*2;
      break;
    }
    case 'GRAVITY': {
      const seed = destroyData[i*2];
      const cl = Math.max(1.5,5/intensity);
      const ph = ((t+seed*cl)%cl)/cl;
      oy = -(ph*ph*intensity*25);
      ox = Math.sin(seed*20+t*0.5)*intensity*1.5*ph;
      oz = Math.cos(seed*15+t*0.3)*intensity*ph;
      sc = ph>0.85 ? Math.max(0,1-(ph-0.85)/0.15) : 1;
      break;
    }
    case 'TORNADO': {
      const seed = destroyData[i*2];
      const radius = Math.max(0.1,Math.hypot(px,py));
      const baseAngle = Math.atan2(py,px);
      const hf = 0.5+0.5*Math.sin(t*0.8+seed*5);
      const spinRadius = radius*(0.4+hf*0.6);
      const angle = baseAngle+t*intensity*2*(1+1/(1+radius*0.1));
      ox = Math.cos(angle)*spinRadius-px;
      oy = py+Math.sin(t*1.5+seed*10)*intensity*4;
      oz = Math.sin(angle)*intensity*5;
      break;
    }
    case 'NOISE': {
      const scale = 0.055;
      const nx = px*scale+t*0.25, ny = py*scale+t*0.18;
      const angle = Math.sin(nx)*Math.cos(ny)*Math.PI+Math.sin(nx*2.1)*Math.cos(ny*1.9)*Math.PI*0.5+Math.sin(nx*4.3)*Math.cos(ny*3.7)*Math.PI*0.25;
      ox = Math.cos(angle)*intensity*6; oy = Math.sin(angle)*intensity*6;
      oz = Math.sin(nx*2+ny*3)*intensity*2.5;
      break;
    }
    case 'PULSE': {
      const radius = Math.max(0.1,Math.hypot(px,py));
      const angle = Math.atan2(py,px);
      const wf = intensity*10;
      let force = 0;
      for (let w = 0; w < 3; w++) {
        const wR = (t*wf+w*20)%50;
        const delta = Math.abs(wR-radius);
        if (delta<6) force += (1-delta/6)*intensity*4;
      }
      ox = Math.cos(angle)*force; oy = Math.sin(angle)*force; oz = force*0.4;
      break;
    }
    case 'WARP': {
      const seed = destroyData[i*2];
      const cl = Math.max(1,3/intensity);
      const ph = ((t+seed*cl)%cl)/cl;
      const fp = Math.min(1,ph/0.8);
      const angle = Math.atan2(py,px);
      const rs = Math.hypot(px,py)*fp*0.03*intensity;
      ox = Math.cos(angle)*rs; oy = Math.sin(angle)*rs;
      oz = fp*fp*50*intensity;
      sc = ph>0.8 ? Math.max(0,1-(ph-0.8)/0.2) : 1;
      break;
    }
    case 'SHATTER': {
      const seed = destroyData[i*2], fa = destroyData[i*2+1];
      const cl = Math.max(2,6/intensity), ph = (t%cl)/cl;
      if (ph<0.12) {
        const vib = Math.sin(t*35+seed*50)*ph*intensity*2;
        ox = vib*Math.cos(fa); oy = vib*Math.sin(fa);
      } else if (ph<0.65) {
        const fp = (ph-0.12)/0.53;
        const sa = fa+Math.round(seed*6)*(Math.PI/3);
        const dist = fp*fp*intensity*22;
        ox = Math.cos(sa)*dist; oy = Math.sin(sa)*dist;
        oz = Math.sin(seed*12+t*3)*dist*0.25;
        sc = Math.max(0,1-fp*0.9);
      } else if (ph<0.85) { sc = 0.01; }
      else { sc = (ph-0.85)/0.15; }
      break;
    }
    case 'VORTEX': {
      const radius = Math.max(0.1,Math.hypot(px,py));
      const baseAngle = Math.atan2(py,px);
      const cl = Math.max(2,7/intensity), ph = (t%cl)/cl;
      const fp = ph*ph;
      const inRadius = radius*Math.max(0.02,1-fp*0.97);
      const revs = 3+radius*0.05;
      const spinAngle = baseAngle+fp*Math.PI*2*revs*intensity;
      ox = Math.cos(spinAngle)*inRadius-px;
      oy = Math.sin(spinAngle)*inRadius-py;
      oz = -fp*radius*0.4;
      sc = Math.max(0.02,1-fp*1.05);
      break;
    }
    case 'STREAK': {
      const band = Math.round(py*3)/3;
      const bp = Math.sin(band*127.1)*Math.PI;
      const t1 = t*intensity*0.55;
      const raw = Math.sin(t1+bp);
      const streak = Math.pow(Math.max(0,raw),0.45);
      ox = streak*32*intensity;
      const gb = Math.floor(t*intensity*3+band*5.1);
      const gv = Math.abs(Math.sin(gb*47.3+band*311.7));
      if (gv>0.87) ox += gv*22*intensity*Math.sign(raw||1);
      oy = Math.sin(t1*9+band*6.1)*0.28*intensity;
      streakD = Math.min(1,Math.abs(ox)/(32*intensity+0.01));
      break;
    }
    case 'DESTROY': {
      const seed = destroyData[i*2], fa = destroyData[i*2+1];
      const cl = Math.max(1,6/intensity), ph = (t%cl)/cl;
      const cn = Math.max(Math.abs(px),Math.abs(py))/20;
      const da = (1-cn)*0.55+seed*0.25;
      if (ph>=da && ph<0.88) {
        const fp = (ph-da)/(0.88-da), fly = fp*fp*30*intensity;
        ox = Math.cos(fa)*fly; oy = Math.sin(fa)*fly;
        oz = Math.sin(seed*20+t*8)*fly*0.25;
        const blink = Math.sin(t*22*intensity+seed*30);
        sc = blink>0.2 ? Math.max(0.05,1-fp*1.4) : 0.05;
      } else if (ph>=0.88) { sc = 0.01; }
      break;
    }
    case 'EXTINCTION': {
      const seed = destroyData[i*2], fa = destroyData[i*2+1];
      const cl = Math.max(3,10/intensity), ph = (t%cl)/cl;
      const sf = seed*0.65;
      if (ph>sf) {
        const fp = Math.min(1,(ph-sf)/Math.max(0.01,0.95-sf));
        const drift = fp*fp*intensity*6;
        ox = Math.cos(fa)*drift*0.5+Math.sin(t*1.2+seed*40)*fp*intensity*1.5;
        oy = Math.sin(fa)*drift*0.3+fp*intensity*4+Math.cos(t*0.9+seed*30)*fp*intensity;
        oz = Math.sin(seed*25+t*2)*drift*0.3;
        sc = Math.max(0,1-fp);
      }
      break;
    }
    default: break;
  }
  return { ox, oy, oz, sc, streakD };
}

/* ─── Bloom Controller ─── */
const BloomController = ({ paramsRef, bloomRef }) => {
  useFrame(() => { if (bloomRef.current) bloomRef.current.strength = paramsRef.current.brightness; });
  return null;
};

/* ─── Image Particle System ─── */
const ParticleSystem = ({ paramsRef, imageData, gap, colorMode, customColor, shapeIndex, motionMode, category, char, depth }) => {
  const meshRef  = useRef();
  const geometry = useMemo(() => getGeometry(category, shapeIndex, depth), [category, shapeIndex, depth]);
  const material = useMemo(() => getMaterial(category, char), [category, char]);

  const { positions, colors, destroyData, count } = useMemo(() => {
    if (!imageData) return { positions: new Float32Array(), colors: new Float32Array(), destroyData: new Float32Array(), count: 0 };
    const { width, height, data } = imageData;
    const pos = [], col = [], dd = [];
    const step = Math.max(1, gap);
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const idx = (y*width+x)*4;
        if (data[idx+3] > 50) {
          const px = (x-width/2)*0.15, py = -(y-height/2)*0.15;
          pos.push(px, py, (Math.random()-0.5)*3);
          col.push(data[idx]/255, data[idx+1]/255, data[idx+2]/255);
          dd.push(Math.random(), Math.atan2(py,px)+(Math.random()-0.5)*1.2);
        }
      }
    }
    const n = pos.length/3;
    const order = new Int32Array(n);
    for (let i = 0; i < n; i++) order[i] = i;
    for (let i = n-1; i > 0; i--) { const j=(Math.random()*(i+1))|0; const tmp=order[i]; order[i]=order[j]; order[j]=tmp; }
    const positions=new Float32Array(n*3), colors=new Float32Array(n*3), destroyData=new Float32Array(n*2);
    for (let i = 0; i < n; i++) {
      const s = order[i];
      positions[i*3]=pos[s*3]; positions[i*3+1]=pos[s*3+1]; positions[i*3+2]=pos[s*3+2];
      colors[i*3]=col[s*3]; colors[i*3+1]=col[s*3+1]; colors[i*3+2]=col[s*3+2];
      destroyData[i*2]=dd[s*2]; destroyData[i*2+1]=dd[s*2+1];
    }
    return { positions, colors, destroyData, count: n };
  }, [imageData, gap]);

  useEffect(() => {
    if (!meshRef.current || count === 0) return;
    const base = new THREE.Color(customColor);
    for (let i = 0; i < count; i++) {
      if (category === 'EMOJI') {
        meshRef.current.setColorAt(i, new THREE.Color(1,1,1));
        continue;
      }
      const r=colors[i*3], g=colors[i*3+1], b=colors[i*3+2];
      const lum = r*0.299+g*0.587+b*0.114;
      let c;
      switch (colorMode) {
        case 'Image':   c = new THREE.Color(r,g,b); break;
        case 'Custom':  c = base.clone().multiplyScalar(0.4+lum*0.8); break;
        case 'B&W':     c = new THREE.Color(lum,lum,lum); break;
        case 'Neon':    c = new THREE.Color().setHSL(0.42+lum*0.08,1,0.35+lum*0.35); break;
        case 'Fire':    c = new THREE.Color().setHSL(0.07-lum*0.07,1,0.25+lum*0.5); break;
        case 'Ocean':   c = new THREE.Color().setHSL(0.55+lum*0.08,0.85,0.25+lum*0.45); break;
        case 'Rainbow': c = new THREE.Color().setHSL((i/count+lum*0.1)%1,0.9,0.45+lum*0.2); break;
        default:        c = new THREE.Color(r,g,b);
      }
      meshRef.current.setColorAt(i, c);
    }
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  }, [colors, count, colorMode, customColor, motionMode, category]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  useFrame((state) => {
    if (!meshRef.current || count === 0) return;
    const { particleSize, density, motionMode, intensity, reality } = paramsRef.current;
    const t = state.clock.getElapsedTime();
    const renderCount = Math.max(1, Math.floor(count*density));
    meshRef.current.count = renderCount;
    const ds = 1-reality;
    for (let i = 0; i < renderCount; i++) {
      const px=positions[i*3], py=positions[i*3+1], pz=positions[i*3+2];
      const { ox,oy,oz,sc,streakD } = applyMotion(i,count,t,px,py,pz,motionMode,intensity,destroyData);
      if (streakD>0) {
        tmpColor.setRGB(Math.min(1,colors[i*3]+streakD*0.75), colors[i*3+1]*(1-streakD*0.12), Math.max(0,colors[i*3+2]*(1-streakD*0.85)));
        meshRef.current.setColorAt(i, tmpColor);
      }
      dummy.position.set(px+ox, py+oy, (pz+oz)*ds);
      const sv = particleSize*sc;
      dummy.scale.set(sv,sv,sv); dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (motionMode==='STREAK' && meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  });

  if (count === 0) return null;
  return <instancedMesh ref={meshRef} args={[geometry, material, count]} />;
};

/* ─── Video Particle System ─── */
const VideoParticleSystem = ({ paramsRef, videoRef, videoCanvasRef, videoDims, gap, shapeIndex, category, char, depth }) => {
  const meshRef  = useRef();
  const ctx2dRef = useRef(null);
  const geometry = useMemo(() => getGeometry(category, shapeIndex, depth), [category, shapeIndex, depth]);
  const material = useMemo(() => getMaterial(category, char), [category, char]);

  const { positions, pixelCoords, destroyData, count } = useMemo(() => {
    if (!videoDims) return { positions: new Float32Array(), pixelCoords: new Int32Array(), destroyData: new Float32Array(), count: 0 };
    const { width, height } = videoDims;
    const step = Math.max(1, gap);
    const pos = [], pc = [], dd = [];
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const px=(x-width/2)*0.15, py=-(y-height/2)*0.15;
        pos.push(px,py,(Math.random()-0.5)*3);
        pc.push(x,y);
        dd.push(Math.random(), Math.atan2(py,px)+(Math.random()-0.5)*1.2);
      }
    }
    const n = pos.length/3;
    const order = new Int32Array(n);
    for (let i = 0; i < n; i++) order[i] = i;
    for (let i = n-1; i > 0; i--) { const j=(Math.random()*(i+1))|0; const tmp=order[i]; order[i]=order[j]; order[j]=tmp; }
    const positions=new Float32Array(n*3), pixelCoords=new Int32Array(n*2), destroyData=new Float32Array(n*2);
    for (let i = 0; i < n; i++) {
      const s = order[i];
      positions[i*3]=pos[s*3]; positions[i*3+1]=pos[s*3+1]; positions[i*3+2]=pos[s*3+2];
      pixelCoords[i*2]=pc[s*2]; pixelCoords[i*2+1]=pc[s*2+1];
      destroyData[i*2]=dd[s*2]; destroyData[i*2+1]=dd[s*2+1];
    }
    return { positions, pixelCoords, destroyData, count: n };
  }, [videoDims, gap]);

  const dummy    = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  useFrame((state) => {
    if (!meshRef.current || count === 0) return;
    const vid = videoRef.current;
    if (!vid || vid.readyState < 2 || !videoCanvasRef.current) return;
    if (!ctx2dRef.current) ctx2dRef.current = videoCanvasRef.current.getContext('2d', { willReadFrequently: true });
    const { particleSize, density, motionMode, intensity, reality, colorMode, customColor } = paramsRef.current;
    const t = state.clock.getElapsedTime();
    const { width, height } = videoDims;
    ctx2dRef.current.drawImage(vid, 0, 0, width, height);
    const fd = ctx2dRef.current.getImageData(0, 0, width, height).data;
    const renderCount = Math.max(1, Math.floor(count*density));
    meshRef.current.count = renderCount;
    const ds = 1-reality;
    const base = new THREE.Color(customColor);
    for (let i = 0; i < renderCount; i++) {
      const px=positions[i*3], py=positions[i*3+1], pz=positions[i*3+2];
      const cx=pixelCoords[i*2], cy=pixelCoords[i*2+1];
      const di = (cy*width+cx)*4;
      const r=fd[di]/255, g=fd[di+1]/255, b=fd[di+2]/255;
      const lum = r*0.299+g*0.587+b*0.114;
      if (category === 'EMOJI') {
        tmpColor.setRGB(1,1,1);
      } else {
        switch (colorMode) {
          case 'Image':   tmpColor.setRGB(r,g,b); break;
          case 'Custom':  tmpColor.copy(base).multiplyScalar(0.4+lum*0.8); break;
          case 'B&W':     tmpColor.setRGB(lum,lum,lum); break;
          case 'Neon':    tmpColor.setHSL(0.42+lum*0.08,1,0.35+lum*0.35); break;
          case 'Fire':    tmpColor.setHSL(0.07-lum*0.07,1,0.25+lum*0.5); break;
          case 'Ocean':   tmpColor.setHSL(0.55+lum*0.08,0.85,0.25+lum*0.45); break;
          case 'Rainbow': tmpColor.setHSL((i/count+lum*0.1)%1,0.9,0.45+lum*0.2); break;
          default:        tmpColor.setRGB(r,g,b);
        }
      }
      const { ox,oy,oz,sc,streakD } = applyMotion(i,count,t,px,py,pz,motionMode,intensity,destroyData);
      if (streakD>0 && category!=='EMOJI') tmpColor.setRGB(Math.min(1,r+streakD*0.75), g*(1-streakD*0.12), Math.max(0,b*(1-streakD*0.85)));
      meshRef.current.setColorAt(i, tmpColor);
      dummy.position.set(px+ox, py+oy, (pz+oz)*ds);
      const sv = particleSize*sc;
      dummy.scale.set(sv,sv,sv); dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  });

  if (count === 0) return null;
  return <instancedMesh ref={meshRef} args={[geometry, material, count]} />;
};

/* ─── Standalone JSX generator ─── */
const buildStandaloneJSX = (params, imgBase64) => {
  const s = JSON.stringify({
    shapeIndex: params.shapeIndex, gap: params.gap, density: params.density,
    particleSize: params.particleSize, brightness: params.brightness, reality: params.reality,
    colorMode: params.colorMode, customColor: params.customColor,
    motionMode: params.motionMode, intensity: params.intensity,
  }, null, 2);
  return `// ParticleArtwork.jsx — generated by Particle Simulator
// Requirements: npm install three @react-three/fiber @react-three/drei three-stdlib
import React, { useRef, useMemo, useEffect, useState } from 'react';
import { Canvas, useFrame, extend } from '@react-three/fiber';
import { OrbitControls, Effects } from '@react-three/drei';
import { UnrealBloomPass } from 'three-stdlib';
import * as THREE from 'three';
extend({ UnrealBloomPass });
const IMAGE_SRC = '${imgBase64}';
const SETTINGS  = ${s};
const getGeometry = (idx) => {
  switch (idx) {
    case 0: return new THREE.TetrahedronGeometry(0.5,1);
    case 1: return new THREE.SphereGeometry(0.38,6,4);
    case 2: return new THREE.BoxGeometry(0.55,0.55,0.55);
    case 3: return new THREE.DodecahedronGeometry(0.4,0);
    case 4: return new THREE.TetrahedronGeometry(0.5,0);
    case 5: return new THREE.OctahedronGeometry(0.5,0);
    case 6: return new THREE.SphereGeometry(0.2,4,3);
    case 7: return new THREE.CylinderGeometry(0.08,0.08,0.7,4);
    default: return new THREE.SphereGeometry(0.38,6,4);
  }
};
export default function ParticleArtwork() {
  const [imageData, setImageData] = useState(null);
  const bloomRef = useRef();
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width=img.width; c.height=img.height;
      c.getContext('2d').drawImage(img,0,0);
      setImageData(c.getContext('2d').getImageData(0,0,img.width,img.height));
    };
    img.src = IMAGE_SRC;
  }, []);
  return (
    <div style={{width:'100vw',height:'100vh',background:'#000'}}>
      <Canvas camera={{position:[0,0,40],fov:60}} gl={{antialias:true,alpha:false}}>
        <color attach="background" args={['#000000']} />
        <OrbitControls autoRotate={false} />
        <Effects disableGamma>
          <unrealBloomPass ref={bloomRef} threshold={0} strength={SETTINGS.brightness} radius={0.4} />
        </Effects>
      </Canvas>
    </div>
  );
}
`;
};

const sliderBg = (val, min, max) => {
  const pct = ((val-min)/(max-min))*100;
  return `linear-gradient(to right,#00ff88 ${pct}%,#1c2a1c ${pct}%)`;
};

/* ─── Main Component ─── */
export default function ImageParticles() {
  const [mediaMode, setMediaMode]     = useState('none');
  const [imageData, setImageData]     = useState(null);
  const [previewUrl, setPreviewUrl]   = useState(null);
  const [imageBase64, setImageBase64] = useState(null);
  const [videoDims, setVideoDims]     = useState(null);
  const [videoSrc, setVideoSrc]       = useState(null);

  const [params, setParams] = useState({
    particleCategory: 'GEO',
    shapeIndex: 1,
    particleChar: '★',
    depth: 0.3,
    gap: 1, density: 1.0, particleSize: 0.5,
    brightness: 0.8,
    reality: 0.0, colorMode: 'Image',
    customColor: '#ff6600', motionMode: 'STATIC', intensity: 0.5,
  });

  const bloomRef       = useRef();
  const paramsRef      = useRef(params);
  const videoRef       = useRef(null);
  const videoCanvasRef = useRef(null);
  useEffect(() => { paramsRef.current = params; }, [params]);

  const handleImageUpload = (e) => {
    const file = e.target.files[0]; if (!file) return;
    if (videoRef.current) { videoRef.current.pause(); videoRef.current.src = ''; }
    setVideoDims(null); setVideoSrc(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxSize = 600; let w=img.width, h=img.height;
      if (w>h && w>maxSize) { h=Math.round(h*maxSize/w); w=maxSize; }
      else if (h>maxSize) { w=Math.round(w*maxSize/h); h=maxSize; }
      canvas.width=w; canvas.height=h;
      canvas.getContext('2d').drawImage(img,0,0,w,h);
      setImageData(canvas.getContext('2d').getImageData(0,0,w,h));
      setImageBase64(canvas.toDataURL('image/png'));
      setMediaMode('image');
    };
    img.src = url;
  };

  const handleVideoUpload = (e) => {
    const file = e.target.files[0]; if (!file) return;
    const video = videoRef.current; if (!video) return;
    if (previewUrl) { URL.revokeObjectURL(previewUrl); setPreviewUrl(null); }
    setImageData(null); setImageBase64(null);
    const objUrl = URL.createObjectURL(file);
    setVideoSrc(objUrl);
    video.src = objUrl; video.load();
    video.onloadedmetadata = () => {
      const MAX=400, scale=Math.min(1,MAX/Math.max(video.videoWidth,video.videoHeight));
      const w=Math.max(1,Math.round(video.videoWidth*scale));
      const h=Math.max(1,Math.round(video.videoHeight*scale));
      if (videoCanvasRef.current) { videoCanvasRef.current.width=w; videoCanvasRef.current.height=h; }
      setVideoDims({ width:w, height:h });
      setMediaMode('video');
    };
    video.play().catch(() => {});
  };

  const handleDownload = () => {
    if (!imageBase64) return;
    const blob = new Blob([buildStandaloneJSX(params, imageBase64)], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download='ParticleArtwork.jsx'; a.click();
    URL.revokeObjectURL(url);
  };

  const maxParticles     = imageData ? Math.floor((imageData.width/params.gap)*(imageData.height/params.gap)) : 0;
  const videoMaxParticles = videoDims ? Math.floor((videoDims.width/params.gap)*(videoDims.height/params.gap)) : 0;
  const displayCount = Math.floor((mediaMode==='video' ? videoMaxParticles : maxParticles)*params.density);

  const cat = params.particleCategory;
  const hudShapeLabel = () => {
    if (cat==='GEO') return GEO_NAMES[params.shapeIndex] || '—';
    if (cat==='2D') return SHAPE_2D_DEFS[params.shapeIndex]?.name || '—';
    return params.particleChar;
  };

  const particleKey = `${cat}-${params.shapeIndex}-${params.particleChar}-${params.gap}`;

  return (
    <div className="ai-layout">
      <video ref={videoRef} loop muted playsInline
        style={{ position:'absolute', opacity:0, pointerEvents:'none', width:1, height:1 }} />
      <canvas ref={videoCanvasRef} style={{ display:'none' }} />

      <aside className="ai-sidebar">

        {/* ── Category Tabs ── */}
        <div className="ai-category-tabs">
          {CATEGORIES.map(c => (
            <button key={c} className={`ai-category-tab${cat===c?' active':''}`}
              onClick={() => setParams(p => ({ ...p, particleCategory: c, shapeIndex: 0,
                particleChar: c==='SYMBOL'?'★': c==='EMOJI'?'🌟': c==='TEXT'?'A': p.particleChar }))}>
              {c}
            </button>
          ))}
        </div>

        {/* ── Shape / Char Grid ── */}
        {cat === 'GEO' && (
          <div className="ai-shape-grid">
            {[0,1,2,3,4,5,6,7].map(i => (
              <div key={i} className={`ai-shape-cell${params.shapeIndex===i?' active':''}`}
                onClick={() => setParams(p => ({ ...p, shapeIndex: i }))}>
                <ShapeIcon index={i} />
              </div>
            ))}
          </div>
        )}

        {cat === '2D' && (
          <>
            <div className="ai-shape-grid ai-shape-grid--5col">
              {SHAPE_2D_DEFS.map((def, i) => (
                <div key={i} className={`ai-shape-cell ai-shape-cell--icon${params.shapeIndex===i?' active':''}`}
                  title={def.name}
                  onClick={() => setParams(p => ({ ...p, shapeIndex: i }))}>
                  {def.icon}
                </div>
              ))}
            </div>
            <div className="ai-section" style={{ paddingTop:10 }}>
              <div className="ai-slider-row"><span>Depth</span><span className="ai-val">{params.depth.toFixed(2)}</span></div>
              <input type="range" className="ai-slider" min="0.05" max="2" step="0.05" value={params.depth}
                onChange={e => setParams(p => ({ ...p, depth: parseFloat(e.target.value) }))}
                style={{ background: sliderBg(params.depth, 0.05, 2) }} />
            </div>
          </>
        )}

        {cat === 'SYMBOL' && (
          <div className="ai-char-grid">
            {SYMBOLS_LIST.map((sym, i) => (
              <div key={i} className={`ai-char-cell${params.particleChar===sym?' active':''}`}
                onClick={() => setParams(p => ({ ...p, particleChar: sym }))}>
                {sym}
              </div>
            ))}
          </div>
        )}

        {cat === 'TEXT' && (
          <div className="ai-char-grid ai-char-grid--dense">
            {LETTERS_LIST.map((ch, i) => (
              <div key={i} className={`ai-char-cell ai-char-cell--sm${params.particleChar===ch?' active':''}`}
                onClick={() => setParams(p => ({ ...p, particleChar: ch }))}>
                {ch}
              </div>
            ))}
          </div>
        )}

        {cat === 'EMOJI' && (
          <div className="ai-char-grid">
            {EMOJIS_LIST.map((em, i) => (
              <div key={i} className={`ai-char-cell${params.particleChar===em?' active':''}`}
                onClick={() => setParams(p => ({ ...p, particleChar: em }))}>
                {em}
              </div>
            ))}
          </div>
        )}

        {/* ── Particle Settings ── */}
        <div className="ai-section">
          <div className="ai-section-label">PARTICLE SETTINGS</div>
          <div className="ai-slider-row"><span>Particle Count</span><span className="ai-val">{displayCount.toLocaleString()}</span></div>
          <input type="range" className="ai-slider" min="0.01" max="1" step="0.01" value={params.density}
            onChange={e => setParams(p => ({ ...p, density: parseFloat(e.target.value) }))}
            style={{ background: sliderBg(params.density, 0.01, 1) }} />

          <div className="ai-slider-row" style={{ marginTop:14 }}><span>Particle Size</span><span className="ai-val">{params.particleSize.toFixed(2)}</span></div>
          <input type="range" className="ai-slider" min="0.05" max="2" step="0.01" value={params.particleSize}
            onChange={e => setParams(p => ({ ...p, particleSize: parseFloat(e.target.value) }))}
            style={{ background: sliderBg(params.particleSize, 0.05, 2) }} />

          <div className="ai-slider-row" style={{ marginTop:14 }}><span>Brightness</span><span className="ai-val">{params.brightness.toFixed(1)}</span></div>
          <input type="range" className="ai-slider" min="0" max="5" step="0.1" value={params.brightness}
            onChange={e => setParams(p => ({ ...p, brightness: parseFloat(e.target.value) }))}
            style={{ background: sliderBg(params.brightness, 0, 5) }} />

          <div className="ai-slider-row" style={{ marginTop:14 }}><span>Image Clarity</span><span className="ai-val">{Math.round(params.reality*100)}%</span></div>
          <input type="range" className="ai-slider" min="0" max="1" step="0.01" value={params.reality}
            onChange={e => setParams(p => ({ ...p, reality: parseFloat(e.target.value) }))}
            style={{ background: sliderBg(params.reality, 0, 1) }} />
          <div className="ai-slider-hint">↑ Higher = flat realistic image</div>
        </div>

        {/* ── Color Settings ── */}
        <div className="ai-section">
          <div className="ai-section-label">COLOR SETTINGS</div>
          {cat === 'EMOJI' && (
            <div className="ai-slider-hint" style={{ marginBottom:8 }}>Emoji mode: natural colors preserved</div>
          )}
          <div className="ai-color-grid">
            {COLOR_MODES.map(m => (
              <button key={m} className={`ai-mode-btn${params.colorMode===m?' active':''}`}
                onClick={() => setParams(p => ({ ...p, colorMode: m }))} disabled={cat==='EMOJI'}>{m}</button>
            ))}
          </div>
          {params.colorMode === 'Custom' && cat !== 'EMOJI' && (
            <div className="ai-color-picker-row">
              <span>Pick Color</span>
              <div className="ai-color-picker-wrap">
                <input type="color" className="ai-color-picker" value={params.customColor}
                  onChange={e => setParams(p => ({ ...p, customColor: e.target.value }))} />
                <span className="ai-color-hex">{params.customColor}</span>
              </div>
            </div>
          )}
        </div>

        {/* ── Motion ── */}
        <div className="ai-section">
          <div className="ai-section-label">MOTION</div>
          <div className="ai-motion-grid">
            {MOTION_MODES.slice(0, 14).map(m => (
              <button key={m} className={`ai-motion-btn${params.motionMode===m?' active':''}`}
                onClick={() => setParams(p => ({ ...p, motionMode: m }))}>{m}</button>
            ))}
          </div>
          <button className={`ai-streak-btn${params.motionMode==='STREAK'?' active':''}`}
            onClick={() => setParams(p => ({ ...p, motionMode: 'STREAK' }))}>
            ▶▶ STREAK GLITCH
          </button>
          <button className={`ai-destroy-btn${params.motionMode==='DESTROY'?' active':''}`}
            onClick={() => setParams(p => ({ ...p, motionMode: 'DESTROY' }))}>
            ⚡ DESTROY
          </button>
          <button className={`ai-extinction-btn${params.motionMode==='EXTINCTION'?' active':''}`}
            onClick={() => setParams(p => ({ ...p, motionMode: 'EXTINCTION' }))}>
            ✦ EXTINCTION
          </button>
          <div className="ai-slider-row" style={{ marginTop:14 }}><span>Intensity</span><span className="ai-val">{params.intensity.toFixed(1)}</span></div>
          <input type="range" className="ai-slider" min="0.1" max="3" step="0.1" value={params.intensity}
            onChange={e => setParams(p => ({ ...p, intensity: parseFloat(e.target.value) }))}
            style={{ background: sliderBg(params.intensity, 0.1, 3) }} />
        </div>

        {/* ── Media Upload ── */}
        <div className="ai-section ai-section--upload">
          <div className="ai-section-label">
            MEDIA UPLOAD
            {mediaMode !== 'none' && (
              <span className="ai-media-badge">{mediaMode==='video'?'▶ VIDEO':'◼ IMAGE'}</span>
            )}
          </div>
          <div className="ai-preview-box">
            {mediaMode==='video' && videoSrc ? (
              <video src={videoSrc} autoPlay loop muted playsInline className="ai-preview-img" />
            ) : previewUrl ? (
              <img src={previewUrl} alt="preview" className="ai-preview-img" />
            ) : (
              <span className="ai-preview-empty">No media loaded</span>
            )}
          </div>
          <label className="ai-change-btn">
            ◼ UPLOAD IMAGE
            <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display:'none' }} />
          </label>
          <label className="ai-video-btn">
            ▶ UPLOAD VIDEO
            <input type="file" accept="video/*" onChange={handleVideoUpload} style={{ display:'none' }} />
          </label>
          <button className="ai-download-btn" onClick={handleDownload} disabled={!imageBase64}
            title={mediaMode==='video'?'Switch to image mode to export':!imageBase64?'Upload an image first':'Download standalone React component'}>
            ⬇ EXPORT AS .JSX
          </button>
        </div>

      </aside>

      <main className="ai-canvas-area">
        <div className="ai-hud">
          <div className="ai-hud-row"><span className="ai-hud-label">Mode</span>
            <span className="ai-hud-val" style={{ color: mediaMode==='video'?'#bf5af2':'#00ff88' }}>
              {mediaMode==='video'?'Video': mediaMode==='image'?'Image':'—'}
            </span>
          </div>
          <div className="ai-hud-row"><span className="ai-hud-label">Particles</span><span className="ai-hud-val">{displayCount.toLocaleString()}</span></div>
          <div className="ai-hud-row"><span className="ai-hud-label">Type</span><span className="ai-hud-val">{cat}</span></div>
          <div className="ai-hud-row"><span className="ai-hud-label">Shape</span><span className="ai-hud-val">{hudShapeLabel()}</span></div>
          <div className="ai-hud-row"><span className="ai-hud-label">Motion</span><span className="ai-hud-val">{params.motionMode}</span></div>
          <div className="ai-hud-row"><span className="ai-hud-label">Color</span><span className="ai-hud-val">{params.colorMode}</span></div>
        </div>

        <Canvas camera={{ position:[0,0,40], fov:60 }} gl={{ antialias:true, alpha:false }}>
          <color attach="background" args={['#000000']} />
          {mediaMode === 'image' && (
            <ParticleSystem key={`img-${particleKey}`}
              paramsRef={paramsRef} imageData={imageData} gap={params.gap}
              colorMode={params.colorMode} customColor={params.customColor}
              shapeIndex={params.shapeIndex} motionMode={params.motionMode}
              category={cat} char={params.particleChar} depth={params.depth} />
          )}
          {mediaMode === 'video' && videoDims && (
            <VideoParticleSystem key={`vid-${particleKey}-${videoDims.width}x${videoDims.height}`}
              paramsRef={paramsRef} videoRef={videoRef} videoCanvasRef={videoCanvasRef}
              videoDims={videoDims} gap={params.gap} shapeIndex={params.shapeIndex}
              category={cat} char={params.particleChar} depth={params.depth} />
          )}
          <OrbitControls autoRotate={false} />
          <BloomController paramsRef={paramsRef} bloomRef={bloomRef} />
          <Effects disableGamma>
            <unrealBloomPass ref={bloomRef} threshold={0} strength={params.brightness} radius={0.4} />
          </Effects>
        </Canvas>
      </main>
    </div>
  );
}
