import { createHighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import python from 'shiki/langs/python.mjs';
import theme from 'shiki/themes/tokyo-night.mjs';
const code = `import torch, math
import torch.nn as nn

class SelfAttention(nn.Module):
    def __init__(self, d_model: int):
        super().__init__()
        self.q = nn.Linear(d_model, d_model)   # what am I looking for?
        self.k = nn.Linear(d_model, d_model)   # what do I contain?
        self.v = nn.Linear(d_model, d_model)   # what do I give?
        self.scale = math.sqrt(d_model)

    def forward(self, x):                      # x: [batch, tokens, d_model]
        Q, K, V = self.q(x), self.k(x), self.v(x)
        scores = Q @ K.transpose(-2, -1) / self.scale
        weights = scores.softmax(dim=-1)       # each row sums to 1
        return weights @ V                     # blend the values`;
const groups = { 'Project Q, K, V':[6,7,8,12], 'Scores':[13], 'Softmax':[14], 'Mix values':[15] };
const root = document.getElementById('root');
root.innerHTML = '<div class="row" id="b" style="margin-bottom:12px"></div><div id="c"></div><p class="caption" id="cap">Pick a step: lines highlight in sync with the diagram step in a lesson.</p>';
(async () => {
  const hl = await createHighlighterCore({ themes:[theme], langs:[python], engine:createJavaScriptRegexEngine() });
  const render = (lines=[]) => {
    const html = hl.codeToHtml(code, { lang:'python', theme:'tokyo-night', decorations: lines.map(l=>({ start:{line:l,character:0}, end:{line:l,character:code.split('\n')[l].length}, properties:{ class:'hl-line' } })) });
    document.getElementById('c').innerHTML = html;
  };
  const st=document.createElement('style'); st.textContent='#c pre{margin:0;padding:18px;border-radius:14px;border:1px solid #27304f;font-size:13.5px;line-height:1.7;overflow:auto;background:#0c1120 !important}#c .hl-line{background:#22d3ee1c;display:inline-block;width:100%;box-shadow:inset 3px 0 0 #22d3ee}'; document.head.appendChild(st);
  render();
  const b=document.getElementById('b');
  const all=document.createElement('button'); all.className='btn active'; all.textContent='All'; b.appendChild(all);
  const btns=[all];
  all.onclick=()=>{ render(); btns.forEach(x=>x.classList.remove('active')); all.classList.add('active'); document.getElementById('cap').textContent='Full module.'; };
  for(const [k,v] of Object.entries(groups)){ const x=document.createElement('button'); x.className='btn'; x.textContent=k; btns.push(x);
    x.onclick=()=>{ render(v); btns.forEach(y=>y.classList.remove('active')); x.classList.add('active'); document.getElementById('cap').textContent='Highlighted: '+k; }; b.appendChild(x); }
})().catch(e=>{ root.innerHTML='<div class="err">'+e+'</div>'; });
