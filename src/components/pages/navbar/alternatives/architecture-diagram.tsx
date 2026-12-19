import type {
  ArchitectureContent,
  DiagramEdge,
  DiagramNode,
  DiagramTone,
} from "@/lib/alternatives/types";

/*
 * C04, the drawing itself: a 1200x480 inline SVG built from the page's node
 * and edge list, so the labels are real text in the page language and the
 * solid/dashed meaning is data, not artwork.
 *
 * A solid line is a path this page verified. A dashed line is pending or
 * depends on the model. The legend says so inside the drawing, and line
 * style (not colour) carries the difference. Fewer nodes never mean "faster".
 *
 * No ids and no <defs>: the same drawing renders inline and again in the
 * enlarged view, and duplicate ids would collide.
 */

export const DIAGRAM_WIDTH = 1200;
export const DIAGRAM_HEIGHT = 480;
const NODE_HEIGHT = 84;

const TONE: Record<DiagramTone, string> = {
  client: "fill-card stroke-(--wm-text-secondary)",
  wanmo: "fill-(--mx-bar) stroke-(--mx-accent)",
  provider: "fill-card stroke-(--wm-text-secondary)",
  result: "fill-(--wm-ok-bg) stroke-(--wm-ok)",
  other: "fill-card stroke-(--wm-warn)",
};

const SOLID = "fill-none stroke-(--mx-accent) stroke-[3]";
const DASHED = "fill-none stroke-(--wm-text-secondary) stroke-[2.5]";
const DASH = "9 7";

function edgeGeometry(from: DiagramNode, to: DiagramNode, edge: DiagramEdge) {
  if (edge.dir === "down") {
    const x = from.x + from.w / 2;
    const y1 = from.y + NODE_HEIGHT;
    const y2 = to.y;
    return {
      path: `M${x} ${y1}V${y2 - 9}`,
      head: `M${x} ${y2}l-6 -11h12z`,
    };
  }
  const x1 = from.x + from.w;
  const y1 = from.y + NODE_HEIGHT / 2;
  const x2 = to.x;
  const y2 = to.y + NODE_HEIGHT / 2;
  const end = x2 - 9;
  const mid = (x1 + end) / 2;
  return {
    path:
      y1 === y2
        ? `M${x1} ${y1}H${end}`
        : `M${x1} ${y1}C${mid} ${y1} ${mid} ${y2} ${end} ${y2}`,
    head: `M${x2} ${y2}l-11 -6v12z`,
  };
}

export function ArchitectureDiagram(props: {
  diagram: ArchitectureContent;
  legendSolid: string;
  legendDashed: string;
  className?: string;
}) {
  const { diagram } = props;
  const nodes = new Map(diagram.nodes.map((node) => [node.id, node]));
  return (
    <svg
      viewBox={`0 0 ${DIAGRAM_WIDTH} ${DIAGRAM_HEIGHT}`}
      role="img"
      aria-label={diagram.svgTitle}
      className={props.className}
    >
      <title>{diagram.svgTitle}</title>
      <desc>{diagram.svgDesc}</desc>

      {/* Legend */}
      <g className="fill-foreground font-sans" fontSize={16}>
        <path d="M30 28H90" className={SOLID} />
        <text x="102" y="34">
          {props.legendSolid}
        </text>
        <path d="M470 28H530" className={DASHED} strokeDasharray={DASH} />
        <text x="542" y="34">
          {props.legendDashed}
        </text>
      </g>

      {diagram.lanes?.map((lane) => (
        <text
          key={lane.label}
          x="30"
          y={lane.y}
          fontSize={16}
          className="fill-(--wm-text-secondary) font-sans font-semibold"
        >
          {lane.label}
        </text>
      ))}

      {diagram.edges.map((edge) => {
        const from = nodes.get(edge.from);
        const to = nodes.get(edge.to);
        if (!from || !to) return null;
        const geometry = edgeGeometry(from, to, edge);
        return (
          <g
            key={`${edge.from}-${edge.to}`}
            data-edge={edge.verified ? "verified" : "pending"}
          >
            <path
              d={geometry.path}
              className={edge.verified ? SOLID : DASHED}
              strokeDasharray={edge.verified ? undefined : DASH}
            />
            <path
              d={geometry.head}
              className={
                edge.verified
                  ? "fill-(--mx-accent)"
                  : "fill-(--wm-text-secondary)"
              }
            />
          </g>
        );
      })}

      {diagram.nodes.map((node) => (
        <g key={node.id}>
          <rect
            x={node.x}
            y={node.y}
            width={node.w}
            height={NODE_HEIGHT}
            className={`${TONE[node.tone]} stroke-2`}
            strokeDasharray={node.tone === "other" ? DASH : undefined}
          />
          <text
            x={node.x + node.w / 2}
            y={node.y + (node.sub ? 36 : 49)}
            textAnchor="middle"
            fontSize={18}
            className="fill-foreground font-sans font-semibold"
          >
            {node.label}
          </text>
          {node.sub && (
            <text
              x={node.x + node.w / 2}
              y={node.y + 62}
              textAnchor="middle"
              fontSize={16}
              className="fill-(--wm-text-secondary) font-sans"
            >
              {node.sub}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
