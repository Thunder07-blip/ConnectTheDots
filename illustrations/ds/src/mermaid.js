const DS = window.DS; const m = window.mermaid;
m.initialize({ startOnLoad:false, theme:'base', securityLevel:'loose', fontFamily:DS.font, flowchart:{ curve:'basis', padding:14, htmlLabels:true },
  themeVariables:{ background:DS.bg, primaryColor:'#1b2340', primaryTextColor:DS.text, primaryBorderColor:DS.token, lineColor:'#6b78a8', secondaryColor:'#241a45', tertiaryColor:DS.surface,
    actorBkg:'#1b2340', actorBorder:DS.token, actorTextColor:DS.text, signalColor:DS.text, signalTextColor:DS.text, noteBkgColor:'#3a2f10', noteTextColor:DS.weight, noteBorderColor:DS.weight, labelBoxBkgColor:DS.surface, loopTextColor:DS.text, edgeLabelBackground:DS.surface, fontSize:'15px' } });
const flow = `flowchart LR
  A([Your text]):::token --> B[Tokenizer]:::op --> C[Embedding lookup]:::vector
  C --> D{{Self-attention}}:::weight
  D --> E[Feed-forward]:::op --> F([Next token]):::loss
  C -. residual .-> E
  classDef token fill:#16254d,stroke:#5b8cff,color:#e9edf9,stroke-width:2px
  classDef vector fill:#2a1f55,stroke:#a78bfa,color:#e9edf9,stroke-width:2px
  classDef weight fill:#3a2f10,stroke:#fbbf24,color:#fff3cf,stroke-width:2px
  classDef op fill:#10382f,stroke:#34d399,color:#d7fbea,stroke-width:2px
  classDef loss fill:#40161f,stroke:#fb7185,color:#ffe1e6,stroke-width:2px`;
const seq = `sequenceDiagram
  autonumber
  actor S as Student
  participant UI as Lesson UI
  participant G as Graph engine
  participant L as Gemini
  S->>UI: I want to learn Transformers
  UI->>G: What is missing?
  G-->>UI: QKV, attention, positions
  UI->>L: Teach QKV using what they know
  L-->>UI: Structured lesson JSON
  Note over UI: Renderer picks the diagram tier
  UI-->>S: Interactive lesson`;
const root = document.getElementById('root');
root.innerHTML = '<div class="panel"><h4>Flowchart: themed with classDef colours</h4><div id="a" style="text-align:center"></div></div><div class="panel" style="margin-top:16px"><h4>Sequence diagram</h4><div id="b" style="text-align:center"></div></div><p class="caption">Mermaid source is below each render in a real lesson: store the text, render on the client.</p><pre class="code" id="src"></pre>';
document.getElementById('src').textContent = flow;
(async()=>{ try{
  const a = await m.render('ma', flow); document.getElementById('a').innerHTML = a.svg;
  const b = await m.render('mb', seq); document.getElementById('b').innerHTML = b.svg;
  document.querySelectorAll('#a svg,#b svg').forEach(s=>{ s.style.height='auto'; s.style.maxWidth='100%'; s.style.minWidth='640px'; });
}catch(e){ root.insertAdjacentHTML('beforeend','<div class="err">'+e.message+'</div>'); }})();
