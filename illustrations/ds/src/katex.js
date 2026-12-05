import katex from 'katex';
import 'katex/dist/katex.min.css';
const DS = window.DS;
const tex = String.raw`\mathrm{Attention}(Q,K,V)=\htmlClass{t-softmax}{\mathrm{softmax}\left(\htmlClass{t-scale}{\frac{\htmlClass{t-q}{Q}\,\htmlClass{t-k}{K^{T}}}{\htmlClass{t-sc}{\sqrt{d_k}}}}\right)}\,\htmlClass{t-v}{V}`;
const steps = [
 {n:'Overview',cap:'Attention takes three matrices and returns a weighted mix of values.'},
 {n:'1 · Q Kᵀ',cap:'Compare every query with every key (dot product). Big number = “these two tokens are related”.'},
 {n:'2 · ÷ √dₖ',cap:'Scale down so scores do not explode when vectors are long. Keeps softmax well-behaved.'},
 {n:'3 · softmax',cap:'Turn raw scores into weights that are positive and sum to 1 for each token.'},
 {n:'4 · × V',cap:'Use the weights to blend the value vectors. This is what each token actually “reads”.'}];
const style = document.createElement('style');
style.textContent = `
#eq{font-size:2.1rem;padding:34px 10px;text-align:center;overflow-x:auto}
#eq .katex{color:#aeb7d6;transition:color .3s}
#eq .katex span[class*="t-"]{transition:all .3s;border-radius:6px}
#eq[data-s="0"] .katex{color:#e9edf9}
#eq[data-s="1"] .t-q{color:${DS.token};background:${DS.token}22}#eq[data-s="1"] .t-k{color:${DS.vector};background:${DS.vector}22}
#eq[data-s="2"] .t-sc{color:${DS.op};background:${DS.op}22}
#eq[data-s="3"] .t-softmax{color:${DS.weight};background:${DS.weight}1f}
#eq[data-s="4"] .t-v{color:${DS.loss};background:${DS.loss}22}`;
document.head.appendChild(style);
document.getElementById('root').innerHTML = '<div class="row" id="btns" style="margin-bottom:6px"></div><div id="eq" data-s="0"></div><p class="caption" id="cap" style="text-align:center;font-size:16px;color:#c9d1ea"></p><div class="panel" style="margin-top:18px"><h4>Inline + block maths work in the same renderer</h4><div id="m2" style="font-size:1.25rem;line-height:2.1"></div></div>';
katex.render(tex, document.getElementById('eq'), { trust:true, displayMode:true, throwOnError:false });
katex.render(String.raw`\sigma(z)=\frac{1}{1+e^{-z}},\qquad \mathcal{L}=-\sum_i y_i\log \hat y_i,\qquad \theta \leftarrow \theta-\eta\nabla_\theta \mathcal{L}`, document.getElementById('m2'), { throwOnError:false });
const eq=document.getElementById('eq'), cap=document.getElementById('cap'), btns=document.getElementById('btns');
function go(i){ eq.dataset.s=i; cap.textContent=steps[i].cap; [...btns.children].forEach((b,j)=>b.classList.toggle('active',j===i)); }
steps.forEach((s,i)=>{ const b=document.createElement('button'); b.className='btn'; b.textContent=s.n; b.onclick=()=>go(i); btns.appendChild(b); });
go(0);
