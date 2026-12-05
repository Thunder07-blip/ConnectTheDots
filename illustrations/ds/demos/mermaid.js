(()=>{var e=window.DS,r=window.mermaid;r.initialize({startOnLoad:!1,theme:"base",securityLevel:"loose",fontFamily:e.font,flowchart:{curve:"basis",padding:14,htmlLabels:!0},themeVariables:{background:e.bg,primaryColor:"#1b2340",primaryTextColor:e.text,primaryBorderColor:e.token,lineColor:"#6b78a8",secondaryColor:"#241a45",tertiaryColor:e.surface,actorBkg:"#1b2340",actorBorder:e.token,actorTextColor:e.text,signalColor:e.text,signalTextColor:e.text,noteBkgColor:"#3a2f10",noteTextColor:e.weight,noteBorderColor:e.weight,labelBoxBkgColor:e.surface,loopTextColor:e.text,edgeLabelBackground:e.surface,fontSize:"15px"}});var a=`flowchart LR
  A([Your text]):::token --> B[Tokenizer]:::op --> C[Embedding lookup]:::vector
  C --> D{{Self-attention}}:::weight
  D --> E[Feed-forward]:::op --> F([Next token]):::loss
  C -. residual .-> E
  classDef token fill:#16254d,stroke:#5b8cff,color:#e9edf9,stroke-width:2px
  classDef vector fill:#2a1f55,stroke:#a78bfa,color:#e9edf9,stroke-width:2px
  classDef weight fill:#3a2f10,stroke:#fbbf24,color:#fff3cf,stroke-width:2px
  classDef op fill:#10382f,stroke:#34d399,color:#d7fbea,stroke-width:2px
  classDef loss fill:#40161f,stroke:#fb7185,color:#ffe1e6,stroke-width:2px`,i=`sequenceDiagram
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
  UI-->>S: Interactive lesson`,s=document.getElementById("root");s.innerHTML='<div class="panel"><h4>Flowchart: themed with classDef colours</h4><div id="a" style="text-align:center"></div></div><div class="panel" style="margin-top:16px"><h4>Sequence diagram</h4><div id="b" style="text-align:center"></div></div><p class="caption">Mermaid source is below each render in a real lesson: store the text, render on the client.</p><pre class="code" id="src"></pre>';document.getElementById("src").textContent=a;(async()=>{try{let t=await r.render("ma",a);document.getElementById("a").innerHTML=t.svg;let n=await r.render("mb",i);document.getElementById("b").innerHTML=n.svg,document.querySelectorAll("#a svg,#b svg").forEach(o=>{o.style.height="auto",o.style.maxWidth="100%",o.style.minWidth="640px"})}catch(t){s.insertAdjacentHTML("beforeend",'<div class="err">'+t.message+"</div>")}})();})();
