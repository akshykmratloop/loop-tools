import React, { useRef, useMemo, useState, useCallback } from 'react';
import { Canvas, useFrame, extend } from '@react-three/fiber';
import { OrbitControls, Effects } from '@react-three/drei';
import { UnrealBloomPass } from 'three-stdlib';
import * as THREE from 'three';
import '../tools.css';

extend({ UnrealBloomPass });

const BloomController = ({ paramsRef, bloomRef }) => {
  useFrame(() => { if (bloomRef.current) bloomRef.current.strength = paramsRef.current.brightness; });
  return null;
};

const ParticleSwarm = ({ paramsRef }) => {
  const meshRef = useRef();
  const count = 20000;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const target = useMemo(() => new THREE.Vector3(), []);
  const pColor = useMemo(() => new THREE.Color(), []);
  const positions = useMemo(() => Array.from({length:count},()=>new THREE.Vector3((Math.random()-0.5)*100,(Math.random()-0.5)*100,(Math.random()-0.5)*100)), []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: 0xffffff }), []);
  const geometry = useMemo(() => new THREE.TetrahedronGeometry(0.25), []);

  useFrame((state) => {
    if (!meshRef.current) return;
    const { scale, speed, complexity } = paramsRef.current;
    const time = state.clock.getElapsedTime() * speed;
    const coreCount = Math.floor(count * 0.25);
    for (let i = 0; i < count; i++) {
      let x=0,y=0,z=0,h=0,s=0,l=0;
      if (i < coreCount) {
        const n=i/coreCount, phi=Math.acos(1-2*n), theta=Math.PI*(1+Math.sqrt(5))*i;
        const pulse=Math.sin(time*3+phi*5+theta*3)*complexity;
        const rad=scale*0.4+pulse;
        x=Math.sin(phi)*Math.cos(theta)*rad; y=Math.sin(phi)*Math.sin(theta)*rad; z=Math.cos(phi)*rad;
        h=0.95+Math.sin(time+n*10)*0.05; s=0.8; l=0.3+pulse*0.05;
      } else {
        const si=i-coreCount, ppc=25, cells=Math.max(1,Math.floor((count-coreCount)/ppc));
        const cid=Math.floor(si/ppc), pid=si%ppc, pn=pid/ppc, cn=cid/cells;
        const cp=Math.acos(1-2*cn), ct=Math.PI*(1+Math.sqrt(5))*cid;
        const dx=Math.sin(cp)*Math.cos(ct), dy2=Math.sin(cp)*Math.sin(ct), dz=Math.cos(cp);
        const phase=time*3+cid*10, lt=Math.abs((cid*78.9+time*20)%200);
        const app=Math.max(scale*0.4,200-lt);
        const und=Math.sin(phase*5-pn*15)*(pn*3);
        const wx=Math.sin(phase+pn*2)*und*complexity, wy=Math.cos(phase+pn*2)*und*complexity, wz=Math.sin(phase*0.5+pn*2)*und*complexity;
        x=dx*(app+pn*scale*0.3)+wx; y=dy2*(app+pn*scale*0.3)+wy; z=dz*(app+pn*scale*0.3)+wz;
        h=0.55+pn*0.1; s=0.8; l=0.8-pn*0.6;
      }
      target.set(x,y,z); pColor.setHSL(h,s,l);
      positions[i].lerp(target,0.1);
      dummy.position.copy(positions[i]); dummy.updateMatrix();
      meshRef.current.setMatrixAt(i,dummy.matrix);
      meshRef.current.setColorAt(i,pColor);
    }
    meshRef.current.instanceMatrix.needsUpdate=true;
    if(meshRef.current.instanceColor)meshRef.current.instanceColor.needsUpdate=true;
  });
  return <instancedMesh ref={meshRef} args={[geometry,material,count]}/>;
};

const ControlPanel = ({ params, onChange }) => {
  const controls = [{key:'scale',label:'Scale',min:10,max:100,step:0.5},{key:'speed',label:'Speed',min:0,max:5,step:0.01},{key:'complexity',label:'Swarm Chaos',min:0,max:5,step:0.01},{key:'brightness',label:'Brightness',min:0,max:5,step:0.01}];
  return (
    <div className="ctrl-panel">
      <div className="ctrl-panel__accent"/>
      <h3 className="ctrl-panel__title">Simulation Controls</h3>
      <div className="ctrl-panel__sliders">
        {controls.map(({key,label,min,max,step})=>(
          <div className="ctrl-slider" key={key}>
            <div className="ctrl-slider__header">
              <span className="ctrl-slider__label">{label}</span>
              <span className="ctrl-slider__value">{params[key].toFixed(2)}</span>
            </div>
            <input type="range" className="ctrl-slider__input" min={min} max={max} step={step} value={params[key]} onChange={e=>onChange(key,parseFloat(e.target.value))}/>
          </div>
        ))}
      </div>
    </div>
  );
};

export default function Genesis() {
  const [params,setParams] = useState({scale:50,speed:1,complexity:1.5,brightness:1.8});
  const bloomRef = useRef();
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const handleChange = useCallback((key,value) => setParams(prev=>({...prev,[key]:value})), []);
  return (
    <div style={{width:'100%',height:'100%',background:'#000',position:'relative'}}>
      <Canvas camera={{position:[0,0,100],fov:60}}>
        <fog attach="fog" args={['#000000',0.01]}/>
        <ParticleSwarm paramsRef={paramsRef}/>
        <OrbitControls autoRotate={true}/>
        <BloomController paramsRef={paramsRef} bloomRef={bloomRef}/>
        <Effects disableGamma>
          <unrealBloomPass ref={bloomRef} threshold={0} strength={params.brightness} radius={0.4}/>
        </Effects>
      </Canvas>
      <ControlPanel params={params} onChange={handleChange}/>
    </div>
  );
}
