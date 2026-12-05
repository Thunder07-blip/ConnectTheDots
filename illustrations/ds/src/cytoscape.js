import cytoscape from 'cytoscape';
const DS = window.DS;
const known = ['Tokens','Embeddings','Vector similarity','Next-token prediction'];
const gap = ['Positions','Query/Key/Value','Attention','Multi-head'];
const goal = ['Transformer'];
const mid = ['Feed-forward','Residual','LayerNorm'];
const edges = [['Tokens','Embeddings'],['Embeddings','Vector similarity'],['Vector similarity','Query/Key/Value'],['Embeddings','Positions'],['Query/Key/Value','Attention'],['Attention','Multi-head'],['Multi-head','Transformer'],['Positions','Transformer'],['Feed-forward','Transformer'],['Residual','Transformer'],['LayerNorm','Transformer'],['Next-token prediction','Transformer'],['Embeddings','Next-token prediction']];
const kind = n => known.includes(n)?'known':gap.includes(n)?'gap':goal.includes(n)?'goal':'other';
document.getElementById('root').innerHTML = '<div class="row" style="margin-bottom:12px"><div class="legend"><span><i style="background:'+DS.op+'"></i>Known</span><span><i style="background:'+DS.weight+'"></i>Gap to bridge</span><span><i style="background:'+DS.vector+'"></i>Goal</span><span><i style="background:#6b78a8"></i>Other</span></div><button class="btn" id="re">Re-layout</button></div><div id="cy" style="height:560px;border-radius:14px;border:1px solid '+DS.border+';background:#0b1020"></div><p class="caption" id="cap">Click a node to highlight its neighbours.</p>';
const cy = cytoscape({ container:document.getElementById('cy'),
  elements:[...[...known,...gap,...goal,...mid].map(n=>({data:{id:n,label:n,k:kind(n)}})),...edges.map(([s,t])=>({data:{source:s,target:t}}))],
  style:[
    {selector:'node',style:{label:'data(label)',color:DS.text,'font-size':14,'font-family':DS.font,'text-valign':'center','text-halign':'center','text-wrap':'wrap','text-max-width':110,width:'label',height:'label',padding:'12px','shape':'round-rectangle','background-color':'#1b2340','border-width':2,'border-color':'#6b78a8'}},
    {selector:'node[k="known"]',style:{'background-color':'#10382f','border-color':DS.op}},
    {selector:'node[k="gap"]',style:{'background-color':'#3a2f10','border-color':DS.weight}},
    {selector:'node[k="goal"]',style:{'background-color':'#2a1f55','border-color':DS.vector,'font-size':15,'font-weight':700,padding:'20px','border-width':3}},
    {selector:'edge',style:{width:2,'line-color':'#46527f','target-arrow-color':'#46527f','target-arrow-shape':'triangle','curve-style':'bezier','arrow-scale':1}},
    {selector:'.dim',style:{opacity:.18}},
    {selector:'.hl',style:{'line-color':DS.accent,'target-arrow-color':DS.accent,'border-color':DS.accent,width:3.5}}],
  layout:{name:'cose',animate:true,animationDuration:700,padding:40,nodeRepulsion:()=>9000,idealEdgeLength:()=>85}});
cy.on('tap','node',e=>{ const n=e.target, h=n.closedNeighborhood(); cy.elements().addClass('dim').removeClass('hl'); h.removeClass('dim'); h.edges().addClass('hl'); n.addClass('hl');
  document.getElementById('cap').textContent = n.id()+' connects to: '+n.neighborhood('node').map(x=>x.id()).join(', '); });
cy.on('tap',e=>{ if(e.target===cy){ cy.elements().removeClass('dim hl'); document.getElementById('cap').textContent='Click a node to highlight its neighbours.'; }});
document.getElementById('re').onclick=()=>cy.layout({name:'cose',animate:true,animationDuration:700,padding:40,randomize:true,nodeRepulsion:()=>9000,idealEdgeLength:()=>85}).run();
