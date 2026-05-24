import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame, extend } from '@react-three/fiber';
import { OrbitControls, Effects } from '@react-three/drei';
import { UnrealBloomPass } from 'three-stdlib';
import * as THREE from 'three';

extend({ UnrealBloomPass });

const ParticleSwarm = () => {
  const meshRef = useRef();
  const count = 20000;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const target = useMemo(() => new THREE.Vector3(), []);
  const pColor = useMemo(() => new THREE.Color(), []);
  const positions = useMemo(() => Array.from({length:count},()=>new THREE.Vector3((Math.random()-0.5)*100,(Math.random()-0.5)*100,(Math.random()-0.5)*100)),[]);
  const material = useMemo(() => new THREE.MeshBasicMaterial({color:0xffffff}), []);
  const geometry = useMemo(() => new THREE.TetrahedronGeometry(0.25), []);

  useFrame((state) => {
    if (!meshRef.current) return;
    const time = state.clock.getElapsedTime();
    for (let i = 0; i < count; i++) {
      const p = i / count;
      const a = p * Math.PI * 2.0 * 20.0;
      const b = ((i%200)/200)*Math.PI*2.0;
      const t = time * 1.5;
      const w = Math.sin(a*0.5+t)*2 + Math.cos(b*2.0+t)*1;
      const r = 90 + 30*Math.cos(b) + w;
      target.set(r*Math.cos(a), 30*Math.sin(b)+Math.sin(a+t)*10, r*Math.sin(a));
      pColor.setHSL((p+time*0.1)%1, 1.0, 0.45+0.25*Math.sin(a+t));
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

export default function InfinityTunnel() {
  return (
    <div style={{width:'100%',height:'100%',background:'#000'}}>
      <Canvas camera={{position:[0,0,100],fov:60}}>
        <fog attach="fog" args={['#000000',0.01]}/>
        <ParticleSwarm/>
        <OrbitControls autoRotate={true}/>
        <Effects disableGamma>
          <unrealBloomPass threshold={0} strength={1.8} radius={0.4}/>
        </Effects>
      </Canvas>
    </div>
  );
}
