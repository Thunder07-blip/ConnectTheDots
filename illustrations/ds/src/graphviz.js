import * as Viz from '@viz-js/viz';
const DS = window.DS;
const dot = `digraph G {
  rankdir=LR; bgcolor="transparent"; pad=0.3; nodesep=0.5; ranksep=0.7;
  node [shape=box, style="rounded,filled", fontname="Helvetica", fontsize=14, fontcolor="${DS.text}", color="${DS.border}", fillcolor="#1b2340", penwidth=1.6, margin="0.22,0.12"];
  edge [color="#6b78a8", arrowsize=0.8, penwidth=1.5, fontname="Helvetica", fontsize=11, fontcolor="${DS.muted}"];
  subgraph cluster_known { label="You already know"; fontcolor="${DS.op}"; color="${DS.op}"; style="rounded,dashed"; fontname="Helvetica";
    tokens [label="Tokens", color="${DS.op}", fillcolor="#10382f"];
    emb [label="Embeddings", color="${DS.op}", fillcolor="#10382f"];
    sim [label="Vector similarity", color="${DS.op}", fillcolor="#10382f"]; }
  subgraph cluster_gap { label="Bridge these"; fontcolor="${DS.weight}"; color="${DS.weight}"; style="rounded,dashed"; fontname="Helvetica";
    qkv [label="Query / Key / Value", color="${DS.weight}", fillcolor="#3a2f10"];
    att [label="Attention", color="${DS.weight}", fillcolor="#3a2f10"];
    mha [label="Multi-head", color="${DS.weight}", fillcolor="#3a2f10"]; pos [label="Positions", color="${DS.weight}", fillcolor="#3a2f10"]; }
  goal [label="Transformer", color="${DS.vector}", fillcolor="#2a1f55", fontsize=16, penwidth=2.4];
  tokens -> emb -> sim; sim -> qkv [label="dot product"]; emb -> pos; qkv -> att -> mha -> goal; pos -> goal;
}`;
document.getElementById('root').innerHTML = '<div id="g" style="overflow:auto;text-align:center"></div><p class="caption">One DOT string in, vector SVG out, with automatic layout. Colours come from the shared tokens.</p><pre class="code" id="s"></pre>';
document.getElementById('s').textContent = dot;
Viz.instance().then(v=>{ const svg = v.renderSVGElement(dot); svg.style.maxWidth='100%'; svg.style.height='auto'; document.getElementById('g').appendChild(svg); })
 .catch(e=>{ document.getElementById('g').innerHTML='<div class="err">'+e+'</div>'; });
