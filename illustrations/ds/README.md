# Lesson Renderer: diagram library demos

A static gallery with one small live demo per library, all styled with one shared design system.

## Open it
Double-click `index.html` (works from the file system, no server needed).
Everything is pre-built and bundled in `demos/`. Only **Pyodide** needs internet (it loads its ~10 MB runtime from a CDN).

## Choose
Tap the star on any card or demo page. The bar at the bottom lists your shortlist and has **Copy list**, which gives you the npm install commands.

## What is inside
| Demo | Library | Tier |
|---|---|---|
| React Flow + ELK | @xyflow/react, elkjs | 2 |
| Mermaid | mermaid | 3 |
| Graphviz (WASM) | @viz-js/viz | 3 |
| Cytoscape.js | cytoscape | 2 |
| Rough.js sketch | roughjs | 3 |
| Neural-net SVG (custom) | React + SVG | 1 |
| KaTeX synced highlighting | katex | 1 |
| Mafs | mafs | 1 |
| Vega-Lite | vega-embed | 3 |
| Recharts | recharts | 2 |
| D3 attention heatmap | d3 | 1 |
| ECharts | echarts | 2 |
| Plotly 3D | plotly.js-dist-min | 2 |
| react-three-fiber | three, @react-three/fiber, drei | 1 |
| Framer Motion | framer-motion | 1 |
| GSAP | gsap | 2 |
| Shiki | shiki | 1 |
| Pyodide (needs internet) | pyodide | 2 |
| Sandboxed generative widget | iframe sandbox | 4 |
| Illustrations + icons | lucide-react, inline SVG | 5 |
| Design system | tokens | n/a |

Listed on the gallery as **not bundled** (link to website): D2, Manim, Excalidraw, tldraw, Lottie/Rive, image-generation APIs (Gemini, Recraft, Flux). They need a binary, assets or API keys.

## Design system
`design-system.html` and `assets/style.css` define the tokens. Same colour always means the same kind of thing: token (blue), vector (violet), weight/attention (amber), operation/known (green), output/loss (red), focus (cyan). JS demos read the same values from `window.DS` in `assets/shared.js`.

## Rebuild from source (optional)
```
npm install
npm run build
```
Sources are in `src/`; each file is bundled to `demos/<id>.js` by `build.mjs` (esbuild). Add a demo by adding an entry to `manifest.json` and a `src/<id>.js(x)` file.

## Notes
- The attention and embedding numbers in demos are hand-authored for illustration. In the product, compute them with code (NumPy / a small real model) and pass them to the component.
- Check current licences (GSAP, tldraw, Plotly, Polo Club repos) before shipping a commercial product.
