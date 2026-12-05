import * as d3 from 'd3';
const DS = window.DS;
const toks=['The','animal','didn\'t','cross','the','road','because','it','was','tired'];
const n=toks.length;
// Hand-authored demo weights. In production compute these from a real model (e.g. GPT-2 via transformers) and ship as JSON.
const A=toks.map((_,i)=>{ const r=toks.map((_,j)=>0.04+Math.random()*0.03+(j===i?0.25:0)+(j===i-1?0.12:0)); if(i===7){ r[1]+=1.2; r[9]+=0.5; r[7]+=0.2; } if(i===9){ r[1]+=0.4; r[8]+=0.4; } const s=d3.sum(r); return r.map(v=>v/s); });
const root=document.getElementById('root');
root.innerHTML='<div class="row" style="margin-bottom:8px"><span class="caption" style="margin:0">Hover a row to focus a token. The word <b style="color:'+DS.weight+'">it</b> attends strongly to <b style="color:'+DS.token+'">animal</b>.</span></div><div id="v"></div><div class="caption" id="t"></div>';
const m={t:90,l:90,r:20,b:20}, cell=52, W=m.l+n*cell+m.r, H=m.t+n*cell+m.b;
const svg=d3.select('#v').append('svg').attr('viewBox',`0 0 ${W} ${H}`).style('width','100%').style('max-width','720px').style('display','block').style('margin','0 auto');
const color=d3.scaleSequential(d3.interpolateRgbBasis(['#141a2e','#2b4ba8','#5b8cff','#fbbf24'])).domain([0,0.6]);
const g=svg.append('g').attr('transform',`translate(${m.l},${m.t})`);
g.selectAll('text.col').data(toks).join('text').attr('x',(_,i)=>i*cell+cell/2).attr('y',-10).attr('text-anchor','start').attr('transform',(_,i)=>`rotate(-35 ${i*cell+cell/2} -10)`).attr('fill',DS.muted).attr('font-size',12).attr('font-family',DS.font).text(d=>d);
g.selectAll('text.row').data(toks).join('text').attr('class','row').attr('x',-10).attr('y',(_,i)=>i*cell+cell/2+4).attr('text-anchor','end').attr('fill',(_,i)=>i===7?DS.weight:DS.muted).attr('font-weight',(_,i)=>i===7?700:400).attr('font-size',12).attr('font-family',DS.font).text(d=>d);
const cells=A.flatMap((r,i)=>r.map((v,j)=>({i,j,v})));
const rects=g.selectAll('rect').data(cells).join('rect').attr('x',d=>d.j*cell+2).attr('y',d=>d.i*cell+2).attr('width',cell-4).attr('height',cell-4).attr('rx',8).attr('fill','#141a2e')
  .on('mouseenter',(e,d)=>{ rects.attr('opacity',x=>x.i===d.i?1:0.25); d3.select('#t').text(`“${toks[d.i]}” gives ${(d.v*100).toFixed(0)}% of its attention to “${toks[d.j]}”`); })
  .on('mouseleave',()=>{ rects.attr('opacity',1); d3.select('#t').text(''); });
rects.style('transition',d=>`fill .9s ease ${(d.i+d.j)*35}ms, opacity .2s`); requestAnimationFrame(()=>requestAnimationFrame(()=>rects.attr('fill',d=>color(d.v))));
g.selectAll('text.v').data(cells.filter(d=>d.v>0.18)).join('text').attr('x',d=>d.j*cell+cell/2).attr('y',d=>d.i*cell+cell/2+4).attr('text-anchor','middle').attr('font-size',11).attr('font-weight',700).attr('fill','#0a0e1a').attr('pointer-events','none').attr('font-family',DS.font).text(d=>(d.v*100).toFixed(0));
