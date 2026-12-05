import gsap from 'gsap';
const DS = window.DS;
const root=document.getElementById('root');
root.innerHTML=`<div class="row" style="margin-bottom:12px"><button class="btn primary" id="play">▶ Play</button><button class="btn" id="pause">⏸ Pause</button><button class="btn" id="restart">↺ Restart</button><label class="caption" style="margin:0">Scrub <input id="scrub" type="range" min="0" max="1000" value="0" style="vertical-align:middle;width:220px"></label><span class="caption" style="margin:0" id="lr">step 0 · loss 0.00</span></div>
<svg id="s" viewBox="0 0 800 380" style="width:100%;background:#0b1020;border-radius:14px;border:1px solid ${DS.border}"><defs><linearGradient id="lg" x1="0" x2="1"><stop offset="0" stop-color="${DS.loss}"/><stop offset="1" stop-color="${DS.op}"/></linearGradient><filter id="gl"><feGaussianBlur stdDeviation="5"/></filter></defs></svg>
<p class="caption">GSAP timelines can be played, paused and scrubbed. Great when diagram, equation and caption must stay in sync.</p>`;
const svg=document.getElementById('s'), ns='http://www.w3.org/2000/svg';
const f=x=>0.12*(x-4)*(x-4)+0.4*Math.sin(x*1.3)*0.3+0.2;  // loss landscape
const X=x=>60+x*(680/8), Y=y=>340-y*95;
let d='';for(let x=0;x<=8.001;x+=0.05) d+=(x===0?'M':'L')+X(x).toFixed(1)+' '+Y(f(x)).toFixed(1);
const mk=(t,a)=>{const e=document.createElementNS(ns,t);for(const k in a)e.setAttribute(k,a[k]);svg.appendChild(e);return e;};
mk('path',{d:d,fill:'none',stroke:'url(#lg)','stroke-width':4,'stroke-linecap':'round'});
mk('text',{x:60,y:36,fill:DS.muted,'font-size':14,'font-family':DS.font}).textContent='Loss';
mk('text',{x:700,y:364,fill:DS.muted,'font-size':14,'font-family':DS.font}).textContent='weight';
const trail=mk('path',{d:'',fill:'none',stroke:DS.accent,'stroke-width':2,'stroke-dasharray':'4 6',opacity:.7});
const glow=mk('circle',{r:16,fill:DS.accent,opacity:.5,filter:'url(#gl)'}); const ball=mk('circle',{r:9,fill:'#fff',stroke:DS.accent,'stroke-width':3});
const grad=x=>(f(x+1e-3)-f(x-1e-3))/2e-3; let x=0.4; const pts=[[x]];
for(let i=0;i<24;i++){ x=x-0.55*grad(x); pts.push([x]); }
const state={i:0,x:pts[0][0]}; const pos=()=>{const cx=X(state.x),cy=Y(f(state.x)); ball.setAttribute('cx',cx);ball.setAttribute('cy',cy);glow.setAttribute('cx',cx);glow.setAttribute('cy',cy);
  document.getElementById('lr').textContent='step '+Math.round(state.i)+' · loss '+f(state.x).toFixed(2); };
const tl=gsap.timeline({paused:true,defaults:{ease:'power2.inOut'},onUpdate:()=>{ document.getElementById('scrub').value=tl.progress()*1000;
  let t=''; for(let k=0;k<=Math.floor(state.i);k++) t+=(k?'L':'M')+X(pts[k][0]).toFixed(1)+' '+Y(f(pts[k][0])).toFixed(1); trail.setAttribute('d',t); }});
pos();
pts.forEach((p,k)=>{ if(k===0)return; tl.to(state,{x:p[0],i:k,duration:0.28,onUpdate:pos}); });
document.getElementById('play').onclick=()=>{ if(tl.progress()===1) tl.restart(); else tl.play(); };
document.getElementById('pause').onclick=()=>tl.pause();
document.getElementById('restart').onclick=()=>tl.restart();
document.getElementById('scrub').oninput=e=>{ tl.pause(); tl.progress(e.target.value/1000); };
