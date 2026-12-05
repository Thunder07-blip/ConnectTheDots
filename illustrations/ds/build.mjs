import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
const manifest = JSON.parse(fs.readFileSync('manifest.json','utf8'));
fs.mkdirSync('demos',{recursive:true});
fs.writeFileSync('assets/manifest.js','window.DEMOS = '+JSON.stringify(manifest,null,1)+';');
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const entries = fs.readdirSync('src').filter(f=>/^[\w-]+\.(jsx?|tsx?)$/.test(f)).filter(f=>manifest.find(m=>m.id===f.replace(/\.\w+$/,'')));
await build({
  entryPoints: entries.map(f=>'src/'+f), outdir:'demos', bundle:true, format:'iife', minify:true, sourcemap:false,
  loader:{'.woff2':'file','.woff':'file','.ttf':'file'}, assetNames:'fonts/[name]-[hash]',
  define:{'process.env.NODE_ENV':'"production"'}, logLevel:'warning', jsx:'automatic', legalComments:'none',
  alias:{ 'react/jsx-runtime':'react/jsx-runtime' }
});
for (const m of manifest) {
  if (m.status==='external' || m.id==='design-system') continue;
  const hasCss = fs.existsSync(`demos/${m.id}.css`);
  const cdn = m.status==='cdn' ? '<span class="chip">needs internet</span>' : '';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(m.title)} · Design demos</title><link rel="stylesheet" href="../assets/style.css">${hasCss?`<link rel="stylesheet" href="${m.id}.css">`:''}</head><body>
<div class="demo-shell"><header class="demo-head"><div class="head-main"><a class="back" href="../index.html">← All demos</a><div class="eyebrow">${esc(m.category)} · Tier ${m.tier}</div><h1>${esc(m.title)}</h1><p class="lead">${esc(m.tagline)}</p>
<div class="chips"><span class="chip">${esc(m.lib)}</span><span class="chip good">${esc(m.cost)}</span>${cdn}</div></div><button id="pick" class="pick" data-id="${m.id}">☆ Add to shortlist</button></header>
<main><div id="root" class="stage"></div></main>
<section class="notes"><div class="note"><h3>Best for</h3><p>${esc(m.bestFor)}</p></div><div class="note"><h3>Watch out</h3><p>${esc(m.watch)}</p></div><div class="note"><h3>Install</h3><p><code>${esc(m.install)}</code></p></div></section></div>
<script src="../assets/shared.js"></script>${m.id==='mermaid'?'<script src="vendor/mermaid.min.js"></script>':''}<script src="${m.id}.js"></script></body></html>`;
  fs.writeFileSync(`demos/${m.id}.html`, html);
}
fs.mkdirSync('demos/vendor',{recursive:true});
fs.copyFileSync('node_modules/mermaid/dist/mermaid.min.js','demos/vendor/mermaid.min.js');
console.log('built', entries.length, 'demos');
