import React, { useEffect, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { ReactFlow, Background, Controls, Handle, Position, MarkerType } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import ELK from 'elkjs/lib/elk.bundled.js';
import { Type, Binary, Compass, Eye, Plus, Layers, Sigma, Sparkles } from 'lucide-react';
const DS = window.DS; const elk = new ELK();

const NODES = [
  { id:'tok', label:'Tokens', icon:Type, c:DS.token, shape:'[n]', math:'x ∈ ℕⁿ', hint:'Words become numbers' },
  { id:'emb', label:'Embedding', icon:Binary, c:DS.vector, shape:'[n, 512]', math:'E = W_e · x', hint:'Each token becomes a vector' },
  { id:'pos', label:'+ Position', icon:Compass, c:DS.vector, shape:'[n, 512]', math:'E + PE', hint:'Add word order' },
  { id:'att', label:'Self-Attention', icon:Eye, c:DS.weight, shape:'[n, 512]', math:'softmax(QKᵀ/√d)V', hint:'Words look at each other' },
  { id:'add1', label:'Add & Norm', icon:Plus, c:DS.op, shape:'[n, 512]', math:'LN(x + Attn(x))', hint:'Keep the original signal' },
  { id:'ffn', label:'Feed-Forward', icon:Layers, c:DS.op, shape:'[n, 2048]', math:'max(0,xW₁)W₂', hint:'Think about each word' },
  { id:'add2', label:'Add & Norm', icon:Plus, c:DS.op, shape:'[n, 512]', math:'LN(x + FFN(x))', hint:'Keep the original signal' },
  { id:'out', label:'Next-token', icon:Sparkles, c:DS.loss, shape:'[n, vocab]', math:'softmax(xW_o)', hint:'Predict the next word' },
];
const EDGES = [['tok','emb'],['emb','pos'],['pos','att'],['att','add1'],['add1','ffn'],['ffn','add2'],['add2','out'],['pos','add1','res'],['add1','add2','res']];
const W = 210, H = { 1:64, 2:84, 3:104 };

function Card({ data }) {
  const { n, depth } = data; const Icon = n.icon;
  return (
    <div style={{ width:W, background:DS.surface, border:`1.5px solid ${n.c}`, borderRadius:14, padding:'10px 12px', boxShadow:`0 0 0 4px ${n.c}14, 0 10px 24px -10px #000`, fontFamily:DS.font, color:DS.text }}>
      <Handle type="target" position={Position.Top} style={{ opacity:0 }} />
      <div style={{ display:'flex', gap:10, alignItems:'center' }}>
        <div style={{ width:32, height:32, borderRadius:9, background:n.c+'26', color:n.c, display:'grid', placeItems:'center' }}><Icon size={17} /></div>
        <div><div style={{ fontWeight:700, fontSize:14 }}>{n.label}</div>
          {depth===1 && <div style={{ fontSize:11.5, color:DS.muted }}>{n.hint}</div>}</div>
      </div>
      {depth>=2 && <div style={{ marginTop:8, display:'flex', gap:6, alignItems:'center' }}><span style={{ fontFamily:DS.mono, fontSize:11, padding:'2px 7px', borderRadius:6, background:n.c+'22', color:n.c }}>{n.shape}</span><span style={{ fontSize:11.5, color:DS.muted }}>{n.hint}</span></div>}
      {depth>=3 && <div style={{ marginTop:6, fontFamily:DS.mono, fontSize:12, color:'#cfd6ee' }}>{n.math}</div>}
      <Handle type="source" position={Position.Bottom} style={{ opacity:0 }} />
    </div>);
}
const nodeTypes = { card: Card };

async function layout(depth) {
  const g = { id:'root', layoutOptions:{ 'elk.algorithm':'layered','elk.direction':'DOWN','elk.layered.spacing.nodeNodeBetweenLayers':'42','elk.spacing.nodeNode':'60','elk.edgeRouting':'SPLINES' },
    children: NODES.map(n=>({ id:n.id, width:W, height:H[depth] })),
    edges: EDGES.map((e,i)=>({ id:'e'+i, sources:[e[0]], targets:[e[1]] })) };
  const r = await elk.layout(g);
  const nodes = r.children.map(c=>({ id:c.id, type:'card', position:{ x:c.x, y:c.y }, data:{ n:NODES.find(n=>n.id===c.id), depth } }));
  const edges = EDGES.map((e,i)=>({ id:'e'+i, source:e[0], target:e[1], animated:!!e[2], type:'default',
    style:{ stroke: e[2]?DS.op:'#5d6890', strokeWidth: e[2]?2:1.8, strokeDasharray: e[2]?'6 4':undefined },
    markerEnd:{ type:MarkerType.ArrowClosed, color: e[2]?DS.op:'#5d6890' }, label: e[2]?'residual':undefined, labelStyle:{ fill:DS.op, fontSize:11 }, labelBgStyle:{ fill:DS.surface } }));
  return { nodes, edges };
}

function App() {
  const [depth, setDepth] = useState(1); const [g, setG] = useState({ nodes:[], edges:[] });
  useEffect(()=>{ layout(depth).then(setG); },[depth]);
  const label = ['','Intuition: plain English','Architecture: shapes and modules','Math: the actual operations'];
  return (<div>
    <div className="row" style={{ padding:'0 0 14px' }}>
      {[1,2,3].map(d=><button key={d} className={'btn '+(depth===d?'active':'')} onClick={()=>setDepth(d)}>{['','Intuition','Architecture','Math'][d]}</button>)}
      <span className="caption" style={{ margin:0 }}>{label[depth]}</span>
    </div>
    <div style={{ height:720, borderRadius:14, overflow:'hidden', border:'1px solid '+DS.border, background:'#0b1020' }}>
      <ReactFlow nodes={g.nodes} edges={g.edges} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding:0.15 }} nodesDraggable proOptions={{ hideAttribution:true }} minZoom={0.3}>
        <Background color="#27304f" gap={22} size={1.2} /><Controls showInteractive={false} />
      </ReactFlow>
    </div>
    <p className="caption">Layout is computed by ELK from plain nodes + edges. The LLM never supplies coordinates. Drag nodes, scroll to zoom.</p>
  </div>);
}
createRoot(document.getElementById('root')).render(<App />);
