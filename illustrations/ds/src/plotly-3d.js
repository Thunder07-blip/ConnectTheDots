import Plotly from 'plotly.js-dist-min';
const DS = window.DS;
document.getElementById('root').innerHTML='<div id="p" style="height:600px"></div><p class="caption">Drag to rotate, scroll to zoom, click legend items to toggle clusters.</p>';
const rnd=(c,s,n)=>Array.from({length:n},()=>c+(Math.random()-.5)*s);
const cl=[['Animals',DS.op,[1,1,1]],['Royalty',DS.vector,[4,4,1.5]],['Tech',DS.token,[1,4.5,4]],['Food',DS.weight,[4.5,1,4]]];
Plotly.newPlot('p',cl.map(([name,c,[x,y,z]])=>({ type:'scatter3d', mode:'markers', name, x:rnd(x,1.4,22), y:rnd(y,1.4,22), z:rnd(z,1.4,22), marker:{ size:6, color:c, opacity:.9, line:{ color:'#0a0e1a', width:1 } } })),
 { paper_bgcolor:'transparent', font:{ color:DS.muted, family:DS.font }, margin:{l:0,r:0,t:0,b:0}, legend:{ x:0.02, y:0.98, font:{ color:DS.text } },
   scene:{ bgcolor:'transparent', camera:{ eye:{x:1.6,y:1.6,z:1} }, xaxis:{ gridcolor:'#27304f', zerolinecolor:'#27304f', showticklabels:false, title:'dim 1' }, yaxis:{ gridcolor:'#27304f', zerolinecolor:'#27304f', showticklabels:false, title:'dim 2' }, zaxis:{ gridcolor:'#27304f', zerolinecolor:'#27304f', showticklabels:false, title:'dim 3' } } },
 { responsive:true, displaylogo:false });
