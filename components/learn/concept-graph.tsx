"use client";
import { memo, useEffect, useMemo } from "react";
import dagre from "@dagrejs/dagre";
import { Background, Controls, Handle, MiniMap, Position, ReactFlow, ReactFlowProvider, useReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { Plan } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";

const W = 184, H = 46;
export const STATE_STYLE: Record<string, { cls: string; dot: string; label: string }> = {
  done: { cls: "border-emerald-400/60 bg-emerald-400/[0.13] text-emerald-50", dot: "#34d399", label: "Verified" },
  known: { cls: "border-emerald-400/45 bg-emerald-400/[0.08] text-emerald-100", dot: "#34d399", label: "Known" },
  implied: { cls: "border-emerald-400/20 bg-emerald-400/[0.04] text-emerald-100/80", dot: "#6ee7b7", label: "Implied" },
  to_verify: { cls: "border-amber-300/45 bg-amber-300/[0.08] text-amber-50", dot: "#fcd34d", label: "To verify" },
  to_reinforce: { cls: "border-rose-300/45 bg-rose-300/[0.08] text-rose-50", dot: "#fda4af", label: "Reinforce" },
  to_learn: { cls: "border-white/15 bg-white/[0.04] text-zinc-200", dot: "#a1a1aa", label: "To learn" },
  current: { cls: "border-indigo-400 bg-indigo-400/20 text-white shadow-[0_0_30px_-4px_rgba(129,140,248,.8)]", dot: "#818cf8", label: "Current" },
  target: { cls: "border-cyan-400/70 bg-cyan-400/15 text-cyan-50 shadow-[0_0_30px_-6px_rgba(34,211,238,.7)]", dot: "#22d3ee", label: "Goal" },
};

type Data = { label: string; state: string; index?: number | null; difficulty: number };

const ConceptNode = memo(function ConceptNode({ data }: NodeProps<Node<Data>>) {
  const s = STATE_STYLE[data.state] ?? STATE_STYLE.to_learn;
  return (
    <div className={cn("flex items-center gap-2 rounded-xl border px-3 text-[12.5px] font-medium backdrop-blur", s.cls)} style={{ width: W, height: H }}>
      <Handle type="target" position={Position.Left} className="!size-1.5 !border-0 !bg-white/30" />
      {data.index != null && <span className="font-mono text-[10px] opacity-60">{data.index}</span>}
      <span className="line-clamp-2 leading-tight">{data.label}</span>
      <Handle type="source" position={Position.Right} className="!size-1.5 !border-0 !bg-white/30" />
    </div>
  );
});
const nodeTypes = { concept: ConceptNode };

/** Centres the view on the current concept at a readable zoom, so labels stay legible in narrow panels. */
function FocusCurrent({ current, nodes }: { current?: string | null; nodes: Node<Data>[] }) {
  const { setCenter } = useReactFlow();
  useEffect(() => {
    const n = current && nodes.find(x => x.id === current);
    if (!n) return;
    const t = setTimeout(() => void setCenter(n.position.x + W, n.position.y + H / 2, { zoom: 0.8, duration: 500 }), 80);
    return () => clearTimeout(t);
  }, [current, nodes, setCenter]);
  return null;
}

export function ConceptGraph(props: {
  plan: Plan; completed?: string[]; current?: string | null; onPick?: (id: string) => void; className?: string; minimap?: boolean; focus?: boolean;
}) {
  return <ReactFlowProvider><ConceptGraphInner {...props} /></ReactFlowProvider>;
}

function ConceptGraphInner({ plan, completed = [], current, onPick, className, minimap = false, focus = false }: {
  plan: Plan; completed?: string[]; current?: string | null; onPick?: (id: string) => void; className?: string; minimap?: boolean; focus?: boolean;
}) {
  const [theme] = useTheme();
  const { nodes, edges } = useMemo(() => {
    const g = new dagre.graphlib.Graph();
    g.setGraph({ rankdir: "LR", nodesep: 18, ranksep: 64, marginx: 20, marginy: 20 });
    g.setDefaultEdgeLabel(() => ({}));
    const ids = new Set(plan.graph.nodes.map(n => n.id));
    plan.graph.nodes.forEach(n => g.setNode(n.id, { width: W, height: H }));
    const es = plan.graph.edges.filter(e => ids.has(e.source) && ids.has(e.target));
    es.forEach(e => g.setEdge(e.source, e.target));
    dagre.layout(g);
    const done = new Set(completed);
    const nodes: Node<Data>[] = plan.graph.nodes.map(n => {
      const p = g.node(n.id);
      const state = n.id === current ? "current" : n.role === "target" && n.state !== "known" ? "target" : done.has(n.id) ? "done" : n.state;
      return { id: n.id, type: "concept", position: { x: p.x - W / 2, y: p.y - H / 2 }, data: { label: n.name, state, index: n.step_index, difficulty: n.difficulty } };
    });
    const edges: Edge[] = es.map((e, i) => {
      const hot = e.target === current || e.source === current;
      return {
        id: `e${i}`, source: e.source, target: e.target, type: "smoothstep", animated: hot,
        style: { stroke: hot ? "#818cf8" : "rgba(255,255,255,0.14)", strokeWidth: hot ? 1.8 : 1.1 },
      };
    });
    return { nodes, edges };
  }, [plan, completed, current]);

  return (
    <div className={cn("h-full w-full", className)}>
      <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding: 0.15 }} minZoom={0.15} maxZoom={1.6}
        nodesDraggable={false} nodesConnectable={false} proOptions={{ hideAttribution: true }} colorMode={theme}
        onNodeClick={(_, n) => onPick?.(n.id)} className="!bg-transparent">
        {focus && <FocusCurrent current={current} nodes={nodes} />}
        <Background gap={22} size={1} color="rgba(255,255,255,0.07)" />
        <Controls showInteractive={false} className="!overflow-hidden !rounded-lg !border !border-white/10 !shadow-none [&>button]:!border-white/10 [&>button]:!bg-zinc-900 [&>button]:!fill-zinc-300" />
        {minimap && <MiniMap pannable zoomable className="!rounded-lg !border !border-white/10 !bg-zinc-950" maskColor="rgba(0,0,0,0.6)"
          nodeColor={n => STATE_STYLE[(n.data as Data).state]?.dot ?? "#71717a"} />}
      </ReactFlow>
    </div>
  );
}

export function GraphLegend({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground", className)}>
      {["done", "known", "current", "to_verify", "to_reinforce", "to_learn", "target"].map(k => (
        <span key={k} className="flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: STATE_STYLE[k].dot }} />{STATE_STYLE[k].label}</span>
      ))}
    </div>
  );
}
