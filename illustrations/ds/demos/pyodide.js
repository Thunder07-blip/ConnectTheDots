(()=>{var o=window.DS,r=`import numpy as np

tokens = ["The", "cat", "sat"]
rng = np.random.default_rng(0)
Q = rng.normal(size=(3, 4))
K = rng.normal(size=(3, 4))
V = rng.normal(size=(3, 4))

scores = Q @ K.T / np.sqrt(4)
weights = np.exp(scores) / np.exp(scores).sum(axis=1, keepdims=True)
out = weights @ V

print("attention weights (rows sum to 1):")
print(np.round(weights, 2))
print("row sums:", weights.sum(axis=1))
print("output shape:", out.shape)
`,a=document.getElementById("root");a.innerHTML='<div class="row" style="margin-bottom:10px"><button class="btn primary" id="run" disabled>Loading Python\u2026</button><span class="caption" style="margin:0" id="st">Downloading runtime from CDN (~10 MB, first time only)</span></div><textarea id="ed" spellcheck="false" style="width:100%;height:300px;background:#0c1120;color:#d6def7;border:1px solid '+o.border+";border-radius:12px;padding:14px;font:13.5px/1.6 "+o.mono+'"></textarea><h4 style="color:'+o.muted+';font-size:13px;margin:16px 0 8px">Output</h4><pre class="code" id="out" style="min-height:120px">Run the code to see output\u2026</pre>';document.getElementById("ed").value=r;var s=document.createElement("script");s.src="https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js";s.onerror=()=>{document.getElementById("st").innerHTML='<span style="color:'+o.loss+'">Could not load Pyodide. This demo needs an internet connection.</span>'};s.onload=async()=>{try{let t=await window.loadPyodide();await t.loadPackage("numpy");let d=document.getElementById("run");d.disabled=!1,d.textContent="\u25B6 Run",document.getElementById("st").textContent="Ready. Edit the code and run again.",d.onclick=async()=>{let n=document.getElementById("out");n.textContent="",t.setStdout({batched:e=>n.textContent+=e+`
`}),t.setStderr({batched:e=>n.textContent+=e+`
`});try{await t.runPythonAsync(document.getElementById("ed").value)}catch(e){n.textContent+=String(e)}}}catch(t){document.getElementById("st").textContent=String(t)}};document.head.appendChild(s);})();
