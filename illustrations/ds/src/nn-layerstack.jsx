import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
const DS = window.DS;
function MLP() {
  const layers = [4,6,6,3]; const names = ['Input','Hidden 1','Hidden 2','Output']; const cols = [DS.token,DS.vector,DS.vector,DS.loss];
  const W=640,H=340,px=70; const xs=layers.map((_,i)=>px+i*((W-2*px)/(layers.length-1)));
  const pos=layers.map((n,l)=>Array.from({length:n},(_,i)=>({x:xs[l],y:H/2+(i-(n-1)/2)*44})));
  const [hov,setHov]=useState(null); const [t,setT]=useState(0);
  useEffect(()=>{ const id=setInterval(()=>setT(v=>(v+1)%4),700); return ()=>clearInterval(id); },[]);
  const edges=[]; for(let l=0;l<layers.length-1;l++) for(let i=0;i<layers[l];i++) for(let j=0;j<layers[l+1];j++) edges.push({l,i,j});
  const on=e=>hov && ((hov.l===e.l&&hov.i===e.i)||(hov.l===e.l+1&&hov.i===e.j));
  return (<div className="panel"><h4>MLP: signal flows left to right. Hover a neuron to see its connections.</h4>
    <svg viewBox={`0 0 ${W} ${H+30}`} style={{width:'100%'}}>
      {edges.map((e,k)=>{ const a=pos[e.l][e.i],b=pos[e.l+1][e.j]; const w=((e.i*7+e.j*3+e.l)%5)-2; const lit=on(e);
        return <line key={k} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={lit?DS.accent:(w>0?DS.op:DS.loss)} strokeOpacity={lit?0.95:(hov?0.05:0.18+Math.abs(w)*0.07)} strokeWidth={lit?1.8:1}/>; })}
      {pos.map((col,l)=>col.map((p,i)=><circle key={l+'-'+i} cx={p.x} cy={p.y} r={14} fill={DS.surface2} stroke={cols[l]} strokeWidth={t===l?4:2.2} style={{cursor:'pointer',transition:'all .25s'}} onMouseEnter={()=>setHov({l,i})} onMouseLeave={()=>setHov(null)}/>))}
      {names.map((n,l)=><text key={n} x={xs[l]} y={H+18} textAnchor="middle" fill={t===l?DS.text:DS.muted} fontSize="13" fontFamily={DS.font} fontWeight="600">{n}</text>)}
    </svg>
    <div className="legend"><span><i style={{background:DS.op}}></i>positive weight</span><span><i style={{background:DS.loss}}></i>negative weight</span><span><i style={{background:DS.accent}}></i>selected</span></div></div>);
}
function CNN() {
  const blocks=[{n:'Image',d:'32×32×3',w:46,h:110,c:DS.token},{n:'Conv + ReLU',d:'30×30×16',w:50,h:100,c:DS.op},{n:'Pool',d:'15×15×16',w:50,h:70,c:DS.weight},{n:'Conv + ReLU',d:'13×13×32',w:62,h:62,c:DS.op},{n:'Pool',d:'6×6×32',w:62,h:42,c:DS.weight},{n:'Dense',d:'128',w:16,h:120,c:DS.vector},{n:'Softmax',d:'10 classes',w:16,h:80,c:DS.loss}];
  const [sel,setSel]=useState(1); let x=26;
  return (<div className="panel"><h4>CNN layer stack: 3D-style blocks sized by tensor shape. Click a layer.</h4>
    <svg viewBox="0 0 640 260" style={{width:'100%'}}>
      {blocks.map((b,i)=>{ const bx=x; x+=b.w+44; const by=130-b.h/2; const act=sel===i; const d=14;
        return (<g key={i} onClick={()=>setSel(i)} style={{cursor:'pointer'}}>
          <polygon points={`${bx},${by} ${bx+d},${by-d} ${bx+b.w+d},${by-d} ${bx+b.w},${by}`} fill={b.c} opacity=".55"/>
          <polygon points={`${bx+b.w},${by} ${bx+b.w+d},${by-d} ${bx+b.w+d},${by+b.h-d} ${bx+b.w},${by+b.h}`} fill={b.c} opacity=".35"/>
          <rect x={bx} y={by} width={b.w} height={b.h} fill={b.c+'33'} stroke={act?DS.accent:b.c} strokeWidth={act?3:2} rx="3"/>
          {i<blocks.length-1 && <path d={`M${bx+b.w+d+4} 130 H${bx+b.w+36}`} stroke="#6b78a8" strokeWidth="1.6" markerEnd="url(#ar)"/>}
          <text x={bx+b.w/2+d/2} y={by+b.h+22} textAnchor="middle" fill={act?DS.text:DS.muted} fontSize="11" fontFamily={DS.font} fontWeight="600">{b.n}</text>
        </g>);})}
      <defs><marker id="ar" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#6b78a8"/></marker></defs>
    </svg>
    <p className="caption"><b style={{color:blocks[sel].c}}>{blocks[sel].n}</b>: tensor shape <code style={{fontFamily:DS.mono}}>{blocks[sel].d}</code></p></div>);
}
createRoot(document.getElementById('root')).render(<div className="grid2"><MLP/><CNN/></div>);
