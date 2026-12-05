import React from 'react';
import { createRoot } from 'react-dom/client';
import { Brain, Sparkles, Network, Eye, Binary, Type, Layers, Sigma, TrendingDown, Cpu, BookOpen, Target, GitBranch, Lightbulb, Zap, FlaskConical } from 'lucide-react';
const DS = window.DS;
const Card = ({ title, sub, children }) => (<div className="panel" style={{ padding:0, overflow:'hidden' }}><div style={{ background:'radial-gradient(circle at 50% 30%, #1d2650, #0d1224)', padding:12 }}>{children}</div><div style={{ padding:'12px 16px 16px' }}><div style={{ fontWeight:700 }}>{title}</div><div style={{ color:DS.muted, fontSize:13, marginTop:2 }}>{sub}</div></div></div>);
const Spotlight = () => (<svg viewBox="0 0 300 190" style={{ width:'100%' }}>
  <defs><radialGradient id="sp" cx=".5" cy="0" r="1"><stop offset="0" stopColor="#fbbf24" stopOpacity=".55"/><stop offset="1" stopColor="#fbbf24" stopOpacity="0"/></radialGradient></defs>
  <polygon points="150,10 95,175 205,175" fill="url(#sp)"/><circle cx="150" cy="14" r="9" fill="#fbbf24"/>
  {['The','cat','sat','on','mat'].map((w,i)=>{ const x=36+i*56; const hot=i===1; return (<g key={w}><rect x={x-24} y={hot?112:130} width="48" height="40" rx="10" fill={hot?'#3a2f10':'#1b2340'} stroke={hot?DS.weight:DS.border} strokeWidth={hot?3:1.5}/><text x={x} y={hot?138:156} textAnchor="middle" fill={hot?'#fff3cf':DS.muted} fontSize="13" fontWeight="700" fontFamily={DS.font}>{w}</text></g>); })}
  <text x="150" y="186" textAnchor="middle" fill={DS.muted} fontSize="11" fontFamily={DS.font}>attention = a spotlight on what matters</text></svg>);
const Map = () => (<svg viewBox="0 0 300 190" style={{ width:'100%' }}>
  <defs><linearGradient id="mg" x1="0" x2="1"><stop offset="0" stopColor="#2a1f55"/><stop offset="1" stopColor="#10382f"/></linearGradient></defs>
  <rect x="14" y="14" width="272" height="150" rx="18" fill="url(#mg)" opacity=".7"/>
  {[[60,60,'cat',DS.op],[90,90,'dog',DS.op],[70,110,'lion',DS.op],[200,50,'king',DS.vector],[230,80,'queen',DS.vector],[190,120,'GPU',DS.token],[230,130,'tensor',DS.token]].map(([x,y,t,c])=>(<g key={t}><circle cx={x} cy={y} r="10" fill={c} opacity=".9"/><text x={x} y={y+24} textAnchor="middle" fill="#e9edf9" fontSize="11" fontFamily={DS.font}>{t}</text></g>))}
  <path d="M60 60 L90 90" stroke="#fff" strokeDasharray="3 4" opacity=".6"/><text x="150" y="182" textAnchor="middle" fill={DS.muted} fontSize="11" fontFamily={DS.font}>similar meaning = nearby points</text></svg>);
const Neuron = () => (<svg viewBox="0 0 300 190" style={{ width:'100%' }}>
  {[40,80,120].map((y,i)=>(<g key={y}><circle cx="40" cy={y+10} r="9" fill={DS.token}/><path d={`M49 ${y+10} Q110 ${y+10} 150 95`} stroke={DS.vector} strokeWidth={1.5+i} fill="none" opacity=".8"/><text x="80" y={y+2} fill={DS.muted} fontSize="10" fontFamily={DS.font}>w{i+1}</text></g>))}
  <circle cx="165" cy="95" r="28" fill="#2a1f55" stroke={DS.vector} strokeWidth="3"/><text x="165" y="100" textAnchor="middle" fill="#fff" fontSize="18" fontWeight="700">Σ</text>
  <path d="M193 95 H235" stroke={DS.op} strokeWidth="3"/><path d="M235 95 l-8 -6 v12 z" fill={DS.op}/><rect x="238" y="78" width="40" height="34" rx="8" fill="#10382f" stroke={DS.op} strokeWidth="2"/><text x="258" y="100" textAnchor="middle" fill="#d7fbea" fontSize="12" fontWeight="700" fontFamily={DS.font}>ReLU</text>
  <text x="150" y="182" textAnchor="middle" fill={DS.muted} fontSize="11" fontFamily={DS.font}>a neuron: weigh, add, activate</text></svg>);
const icons=[['Brain',Brain,DS.vector],['Network',Network,DS.token],['Attention',Eye,DS.weight],['Embedding',Binary,DS.vector],['Token',Type,DS.token],['Layer',Layers,DS.op],['Math',Sigma,DS.accent],['Loss',TrendingDown,DS.loss],['GPU',Cpu,DS.op],['Lesson',BookOpen,DS.token],['Goal',Target,DS.loss],['Bridge',GitBranch,DS.weight],['Insight',Lightbulb,DS.weight],['Fast',Zap,DS.weight],['Lab',FlaskConical,DS.vector],['AI',Sparkles,DS.accent]];
createRoot(document.getElementById('root')).render(<div>
  <h4 style={{ margin:'0 0 12px', color:DS.muted, fontSize:13 }}>Analogy illustrations: hand-built SVG in the design-system palette</h4>
  <div className="grid2" style={{ gridTemplateColumns:'repeat(auto-fit,minmax(260px,1fr))' }}><Card title="Attention" sub="Spotlight metaphor"><Spotlight/></Card><Card title="Embeddings" sub="Meaning as location"><Map/></Card><Card title="Neuron" sub="Weigh, add, activate"><Neuron/></Card></div>
  <h4 style={{ margin:'26px 0 12px', color:DS.muted, fontSize:13 }}>Lucide icon set: use inside node cards, buttons and callouts</h4>
  <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(110px,1fr))', gap:12 }}>{icons.map(([n,I,c])=>(<div key={n} className="panel" style={{ textAlign:'center', padding:'16px 8px' }}><div style={{ width:44, height:44, margin:'0 auto 8px', borderRadius:12, background:c+'24', color:c, display:'grid', placeItems:'center' }}><I size={22}/></div><div style={{ fontSize:12.5, color:DS.muted }}>{n}</div></div>))}</div>
  <p className="caption">Image-generation models belong here too: use them only for this decorative layer and add all labels in your own UI.</p>
</div>);
