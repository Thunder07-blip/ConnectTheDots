const DS = window.DS;
// This string is what an LLM would return in a "widget" block.
const widget = `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<style>
body{margin:0;padding:18px;background:#0b1020;color:#e9edf9;font:14px system-ui,sans-serif}
.bar{display:flex;align-items:center;gap:14px;margin-bottom:16px}
.row{display:flex;align-items:center;gap:10px;margin:8px 0}.lbl{width:70px;color:#8e99bb}
.track{flex:1;height:22px;background:#141a2e;border-radius:8px;overflow:hidden}
.fill{height:100%;border-radius:8px;background:linear-gradient(90deg,#5b8cff,#a78bfa);transition:width .25s}
.pct{width:48px;text-align:right;font-variant-numeric:tabular-nums}
input{accent-color:#22d3ee;flex:1}p{color:#8e99bb;margin:12px 0 0}
</style></head><body>
<div class="bar"><b>Temperature</b><input id="t" type="range" min="0.1" max="3" step="0.1" value="1"><span id="tv">1.0</span></div>
<div id="bars"></div>
<p id="msg"></p>
<script>
const words=['mat','floor','sofa','moon'], logits=[3.2,2.4,1.9,0.2];
const bars=document.getElementById('bars');
words.forEach(w=>{bars.insertAdjacentHTML('beforeend','<div class="row"><span class="lbl">'+w+'</span><div class="track"><div class="fill"></div></div><span class="pct"></span></div>')});
function upd(){const T=+document.getElementById('t').value;document.getElementById('tv').textContent=T.toFixed(1);
 const e=logits.map(l=>Math.exp(l/T)),s=e.reduce((a,b)=>a+b),p=e.map(v=>v/s);
 [...bars.children].forEach((r,i)=>{r.querySelector('.fill').style.width=(p[i]*100)+'%';r.querySelector('.pct').textContent=(p[i]*100).toFixed(0)+'%'});
 document.getElementById('msg').textContent=T<0.5?'Low temperature: the model almost always picks the top word.':T>1.8?'High temperature: choices flatten, so the output becomes random.':'Balanced: likely words win but variety is possible.';}
document.getElementById('t').oninput=upd;upd();
<\/script></body></html>`;
const root=document.getElementById('root');
root.innerHTML='<div class="grid2"><div><h4 style="margin:0 0 8px;color:'+DS.muted+';font-size:13px">Rendered widget: iframe sandbox="allow-scripts"</h4><iframe id="f" sandbox="allow-scripts" style="width:100%;height:340px;border:1px solid '+DS.border+';border-radius:14px;background:#0b1020"></iframe></div><div><h4 style="margin:0 0 8px;color:'+DS.muted+';font-size:13px">LLM output (HTML string)</h4><pre class="code" id="src" style="height:340px"></pre></div></div><p class="caption">Safety checklist: <code>sandbox="allow-scripts"</code> only (never allow-same-origin), a strict CSP inside the document, no network, and a size limit on the string. Validate before rendering.</p>';
document.getElementById('f').srcdoc=widget;
document.getElementById('src').textContent=widget;
