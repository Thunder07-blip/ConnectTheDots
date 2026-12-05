import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { motion, AnimatePresence } from 'framer-motion';
const DS = window.DS;
const words = ['The','cat','sat'];
const ids = [464, 3797, 3332];
const vecs = [[0.12,-0.8,0.4],[0.9,0.3,-0.2],[-0.4,0.7,0.6]];
const STEPS = [
  { t:'1 · Text', d:'The model receives plain text.' },
  { t:'2 · Tokens', d:'Text is split into tokens (pieces of words).' },
  { t:'3 · Token IDs', d:'Each token maps to an integer in a fixed vocabulary.' },
  { t:'4 · Vectors', d:'Each ID becomes a list of numbers: its embedding.' }];
function Tok({ i, step }) {
  const colors = [DS.token, DS.token, DS.token, DS.vector][step];
  return (<motion.div layout transition={{ type:'spring', stiffness:260, damping:26, delay:i*0.07 }}
    style={{ border:`2px solid ${colors}`, background:colors+'22', borderRadius:14, padding:step===0?'10px 4px':'12px 16px', minWidth:step===3?118:undefined, textAlign:'center', fontFamily:step>=2?DS.mono:DS.font, fontSize:20, fontWeight:700, color:DS.text, display:'inline-block' }}>
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={step} initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-10 }} transition={{ duration:0.2, delay:i*0.05 }}>
        {step<=1 ? words[i] : step===2 ? ids[i] : <div style={{ fontSize:13, lineHeight:1.5 }}><div style={{ fontFamily:DS.font, fontSize:12, color:DS.muted }}>{words[i]}</div>[{vecs[i].map(v=>v.toFixed(1)).join(', ')}, …]</div>}
      </motion.div></AnimatePresence>
  </motion.div>);
}
function App() {
  const [step, setStep] = useState(0);
  return (<div>
    <div className="row" style={{ marginBottom:20 }}>
      {STEPS.map((s,i)=><button key={i} className={'btn '+(step===i?'active':'')} onClick={()=>setStep(i)}>{s.t}</button>)}
    </div>
    <div style={{ minHeight:210, display:'flex', alignItems:'center', justifyContent:'center', gap:step===0?0:18, background:'#0b1020', borderRadius:14, border:'1px solid '+DS.border, padding:24 }}>
      <motion.div layout style={{ display:'flex', gap:step===0?0:18, alignItems:'center' }}>
        {words.map((_,i)=><React.Fragment key={i}><Tok i={i} step={step} />{step===0 && i<2 && <span style={{ width:14 }} />}</React.Fragment>)}
      </motion.div>
    </div>
    <p className="caption" style={{ fontSize:16, color:'#c9d1ea' }}>{STEPS[step].d}</p>
    <div className="row"><button className="btn" disabled={step===0} onClick={()=>setStep(s=>Math.max(0,s-1))}>← Back</button><button className="btn primary" onClick={()=>setStep(s=>Math.min(3,s+1))}>Next →</button></div>
  </div>);
}
createRoot(document.getElementById('root')).render(<App />);
