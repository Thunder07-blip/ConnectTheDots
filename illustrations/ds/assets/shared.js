/* Shared design tokens for JS-drawn diagrams + shortlist helper */
window.DS = {
  bg:'#0a0e1a', surface:'#141a2e', surface2:'#1b2340', border:'#27304f', text:'#e9edf9', muted:'#8e99bb',
  token:'#5b8cff', vector:'#a78bfa', weight:'#fbbf24', op:'#34d399', loss:'#fb7185', accent:'#22d3ee',
  font:'ui-sans-serif,system-ui,-apple-system,"Segoe UI",Inter,Roboto,sans-serif',
  mono:'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace'
};
window.DSPicks = {
  get(){ try{ return JSON.parse(localStorage.getItem('ds-picks')||'[]'); }catch(e){ return []; } },
  set(a){ try{ localStorage.setItem('ds-picks', JSON.stringify(a)); }catch(e){} },
  toggle(id){ const a=this.get(); const i=a.indexOf(id); if(i>=0)a.splice(i,1); else a.push(id); this.set(a); return a.includes(id); },
  has(id){ return this.get().includes(id); }
};
document.addEventListener('DOMContentLoaded',()=>{
  const b=document.getElementById('pick'); if(!b) return; const id=b.dataset.id;
  const paint=()=>{ const on=DSPicks.has(id); b.classList.toggle('on',on); b.textContent=on?'★ Shortlisted':'☆ Add to shortlist'; };
  b.onclick=()=>{ DSPicks.toggle(id); paint(); }; paint();
});
