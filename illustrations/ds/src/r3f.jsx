import React, { useRef, useState, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html, Line } from '@react-three/drei';
const DS = window.DS;
const WORDS = [
 ['cat',[-2.2,-0.5,0.6],'op'],['dog',[-1.7,-0.9,-0.2],'op'],['horse',[-2.6,-1.1,0.9],'op'],['lion',[-2.9,0.1,0.1],'op'],
 ['king',[2.2,1.6,0.4],'vector'],['queen',[2.7,1.9,-0.1],'vector'],['prince',[1.7,1.3,0.9],'vector'],
 ['GPU',[0.4,-2.3,2.1],'token'],['tensor',[0.9,-1.8,1.5],'token'],['model',[0.1,-1.6,2.6],'token'],
 ['bread',[0.3,2.2,-2.1],'weight'],['rice',[0.9,1.9,-2.6],'weight'],['pasta',[-0.3,1.7,-1.8],'weight']];
function Word({ w, active, near, onOver, onOut }) {
  const [name, p, col] = w; const ref = useRef(); const c = DS[col];
  useFrame(() => { if (ref.current) { const s = active ? 1.6 : near ? 1.25 : 1; ref.current.scale.lerp({ x:s, y:s, z:s }, 0.15); } });
  return (<group position={p}>
    <mesh ref={ref} onPointerOver={e=>{ e.stopPropagation(); onOver(); }} onPointerOut={onOut}>
      <sphereGeometry args={[0.2, 32, 32]} /><meshStandardMaterial color={c} emissive={c} emissiveIntensity={active?0.9:near?0.5:0.25} roughness={0.35} metalness={0.2} transparent opacity={near||active?1:0.85} />
    </mesh>
    <Html center distanceFactor={9} position={[0,-0.42,0]} style={{ pointerEvents:'none' }}><div style={{ color:active||near?'#fff':DS.muted, fontFamily:DS.font, fontSize:13, fontWeight:active?700:500, whiteSpace:'nowrap', textShadow:'0 1px 6px #000' }}>{name}</div></Html>
  </group>);
}
function Scene({ hover, setHover }) {
  const group = useRef(); useFrame((_, dt) => { if (group.current && hover === null) group.current.rotation.y += dt * 0.12; });
  const near = useMemo(() => { if (hover === null) return []; const a = WORDS[hover][1];
    return WORDS.map((w,i)=>({ i, d:Math.hypot(w[1][0]-a[0], w[1][1]-a[1], w[1][2]-a[2]) })).filter(x=>x.i!==hover).sort((x,y)=>x.d-y.d).slice(0,3); }, [hover]);
  return (<group ref={group}>
    {WORDS.map((w,i)=><Word key={w[0]} w={w} active={hover===i} near={near.some(n=>n.i===i)} onOver={()=>setHover(i)} onOut={()=>setHover(null)} />)}
    {hover!==null && near.map(n=><Line key={n.i} points={[WORDS[hover][1], WORDS[n.i][1]]} color={DS.accent} lineWidth={2} dashed dashSize={0.15} gapSize={0.1} />)}
    <gridHelper args={[10, 10, '#34406a', '#1b2340']} position={[0,-3,0]} />
  </group>);
}
function App() {
  const [hover, setHover] = useState(null);
  return (<div>
    <div style={{ height:580, borderRadius:14, overflow:'hidden', background:'radial-gradient(circle at 50% 40%, #1a2350, #0a0e1a 70%)', border:'1px solid '+DS.border }}>
      <Canvas camera={{ position:[5.5,3,7], fov:50 }} dpr={[1,2]}>
        <ambientLight intensity={0.6} /><pointLight position={[8,8,8]} intensity={80} /><pointLight position={[-8,-4,-6]} intensity={30} color={DS.vector} />
        <Scene hover={hover} setHover={setHover} /><OrbitControls enablePan={false} minDistance={5} maxDistance={16} />
      </Canvas></div>
    <p className="caption">{hover===null ? 'Drag to orbit. Hover a word to see its 3 nearest neighbours (dashed lines).' : <>Nearest to <b style={{color:DS.accent}}>{WORDS[hover][0]}</b> in embedding space: highlighted words.</>}</p>
  </div>);
}
createRoot(document.getElementById('root')).render(<App />);
