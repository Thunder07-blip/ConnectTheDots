import React from 'react';
import { createRoot } from 'react-dom/client';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell, Legend } from 'recharts';
const DS = window.DS;
const curve = Array.from({length:40},(_,i)=>({ step:i*25, train:+(2.6*Math.exp(-i/9)+0.2+Math.sin(i)*0.02).toFixed(3), val:+(2.7*Math.exp(-i/11)+0.38+Math.cos(i)*0.025).toFixed(3) }));
const bars = [{n:'Perceptron',v:62},{n:'MLP',v:84},{n:'CNN',v:96},{n:'Transformer',v:98}];
const cols = [DS.token,DS.vector,DS.weight,DS.op];
const tip = { contentStyle:{ background:DS.surface2, border:'1px solid '+DS.border, borderRadius:10, color:DS.text }, labelStyle:{ color:DS.muted } };
createRoot(document.getElementById('root')).render(<div className="grid2">
 <div className="panel"><h4>Training vs validation loss</h4><div style={{height:300}}><ResponsiveContainer><AreaChart data={curve} margin={{left:-10,right:10}}>
  <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={DS.op} stopOpacity=".5"/><stop offset="1" stopColor={DS.op} stopOpacity="0"/></linearGradient><linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={DS.loss} stopOpacity=".4"/><stop offset="1" stopColor={DS.loss} stopOpacity="0"/></linearGradient></defs>
  <CartesianGrid stroke="#27304f" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="step" stroke={DS.muted} tickLine={false} fontSize={12}/><YAxis stroke={DS.muted} tickLine={false} axisLine={false} fontSize={12}/><Tooltip {...tip}/><Legend/>
  <Area type="monotone" dataKey="train" stroke={DS.op} strokeWidth={2.5} fill="url(#g1)"/><Area type="monotone" dataKey="val" stroke={DS.loss} strokeWidth={2.5} fill="url(#g2)"/></AreaChart></ResponsiveContainer></div></div>
 <div className="panel"><h4>Accuracy by architecture (illustrative)</h4><div style={{height:300}}><ResponsiveContainer><BarChart data={bars} margin={{left:-10}}>
  <CartesianGrid stroke="#27304f" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="n" stroke={DS.muted} tickLine={false} fontSize={12}/><YAxis stroke={DS.muted} tickLine={false} axisLine={false} fontSize={12} domain={[0,100]}/><Tooltip {...tip} cursor={{fill:'#ffffff10'}}/>
  <Bar dataKey="v" radius={[8,8,0,0]}>{bars.map((b,i)=><Cell key={i} fill={cols[i]}/>)}</Bar></BarChart></ResponsiveContainer></div></div>
</div>);
