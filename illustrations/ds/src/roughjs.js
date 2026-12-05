import rough from 'roughjs';
const DS = window.DS;
const root = document.getElementById('root');
root.innerHTML = '<div class="row" style="margin-bottom:12px"><button class="btn active" id="s">Sketch</button><button class="btn" id="c">Clean</button><span class="caption" style="margin:0">Same data, two renderers. Use sketch for the beginner layer.</span></div><div id="d" style="overflow:auto"></div>';
const steps = [
  {t:'Sentence',s:'"The cat sat"',c:DS.token},{t:'Tokens',s:'[The][cat][sat]',c:DS.token},{t:'Vectors',s:'[0.2 -1.1 …]',c:DS.vector},{t:'Attention',s:'who looks at who',c:DS.weight},{t:'Next word',s:'"on"',c:DS.loss}];
function draw(sketch){
  const ns='http://www.w3.org/2000/svg'; const svg=document.createElementNS(ns,'svg'); svg.setAttribute('viewBox','0 0 1100 260'); svg.style.width='100%'; svg.style.minWidth='820px';
  const rc=rough.svg(svg); const o=sketch?{roughness:1.6,bowing:1.4}:{roughness:0,bowing:0};
  const font=sketch?'var(--hand)':DS.font;
  steps.forEach((st,i)=>{
    const x=24+i*212,y=70,w=170,h=100;
    svg.appendChild(rc.rectangle(x,y,w,h,{...o,stroke:st.c,strokeWidth:2.4,fill:st.c+'22',fillStyle:sketch?'hachure':'solid',hachureGap:9,fillWeight:1.4}));
    const t=document.createElementNS(ns,'text'); t.setAttribute('x',x+w/2); t.setAttribute('y',y+44); t.setAttribute('text-anchor','middle'); t.setAttribute('fill',DS.text); t.setAttribute('font-size',sketch?26:20); t.setAttribute('font-weight',700); t.style.fontFamily=font; t.textContent=st.t; svg.appendChild(t);
    const u=document.createElementNS(ns,'text'); u.setAttribute('x',x+w/2); u.setAttribute('y',y+74); u.setAttribute('text-anchor','middle'); u.setAttribute('fill',DS.muted); u.setAttribute('font-size',sketch?19:14); u.style.fontFamily=font; u.textContent=st.s; svg.appendChild(u);
    if(i<steps.length-1){ const x1=x+w+4,x2=x+212-6,yy=y+h/2; svg.appendChild(rc.line(x1,yy,x2,yy,{...o,stroke:'#8e99bb',strokeWidth:2.2})); svg.appendChild(rc.line(x2-12,yy-9,x2,yy,{...o,stroke:'#8e99bb',strokeWidth:2.2})); svg.appendChild(rc.line(x2-12,yy+9,x2,yy,{...o,stroke:'#8e99bb',strokeWidth:2.2})); }
  });
  const n=document.createElementNS(ns,'text'); n.setAttribute('x',24); n.setAttribute('y',40); n.setAttribute('fill',DS.accent); n.setAttribute('font-size',sketch?26:18); n.style.fontFamily=font; n.textContent='How an LLM reads a sentence'; svg.appendChild(n);
  if(sketch) svg.appendChild(rc.curve([[300,215],[420,235],[560,225],[690,215]],{...o,stroke:DS.weight,strokeWidth:2}));
  const d=document.getElementById('d'); d.innerHTML=''; d.appendChild(svg);
}
draw(true);
const s=document.getElementById('s'),c=document.getElementById('c');
s.onclick=()=>{draw(true);s.classList.add('active');c.classList.remove('active')}; c.onclick=()=>{draw(false);c.classList.add('active');s.classList.remove('active')};
