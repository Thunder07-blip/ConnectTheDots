import React from 'react';
import { createRoot } from 'react-dom/client';
import { Mafs, Coordinates, Vector, useMovablePoint, Plot, Point, Line, Theme } from 'mafs';
import 'mafs/core.css';
import 'mafs/font.css';
const DS = window.DS;
function Sim() {
  const a = useMovablePoint([3, 2], { color: DS.token }); const b = useMovablePoint([1, 3], { color: DS.vector });
  const dot = a.x*b.x + a.y*b.y; const cos = dot/(Math.hypot(a.x,a.y)*Math.hypot(b.x,b.y)||1); const ang = Math.acos(Math.max(-1,Math.min(1,cos)))*180/Math.PI;
  return (<div className="panel"><h4>Cosine similarity: drag the two points</h4>
    <Mafs height={340} viewBox={{ x:[-1,5], y:[-1,5] }} preserveAspectRatio={false}>
      <Coordinates.Cartesian subdivisions={2} />
      <Vector tail={[0,0]} tip={[a.x,a.y]} color={DS.token} /><Vector tail={[0,0]} tip={[b.x,b.y]} color={DS.vector} />
      {a.element}{b.element}
    </Mafs>
    <p className="caption">cos θ = <b style={{color:DS.accent}}>{cos.toFixed(2)}</b> &nbsp;·&nbsp; angle = {ang.toFixed(0)}° &nbsp;·&nbsp; {cos>0.8?'very similar meaning':cos>0.3?'somewhat related':cos>-0.2?'unrelated':'opposite'}</p></div>);
}
function Sig() {
  const p = useMovablePoint([0.5, 0], { constrain: ([x]) => [x, 0], color: DS.weight });
  const s = x => 1/(1+Math.exp(-x)); const y = s(p.x); const slope = y*(1-y);
  return (<div className="panel"><h4>Sigmoid and its slope: drag along the x-axis</h4>
    <Mafs height={340} viewBox={{ x:[-6,6], y:[-0.3,1.3] }} preserveAspectRatio={false}>
      <Coordinates.Cartesian subdivisions={false} />
      <Plot.OfX y={s} color={DS.op} />
      <Line.PointSlope point={[p.x, y]} slope={slope} color={DS.weight} weight={2} />
      <Point x={p.x} y={y} color={DS.weight} />{p.element}
    </Mafs>
    <p className="caption">σ({p.x.toFixed(2)}) = {y.toFixed(2)} &nbsp;·&nbsp; slope = <b style={{color:DS.weight}}>{slope.toFixed(3)}</b> {slope<0.05?'(vanishing gradient)':''}</p></div>);
}
createRoot(document.getElementById('root')).render(<div className="grid2"><Sim/><Sig/></div>);
