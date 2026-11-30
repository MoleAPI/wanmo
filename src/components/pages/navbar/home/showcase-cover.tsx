import { tintClass, type Tint } from "@/components/elements/brand/tint";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import {
  COVER_HEIGHT,
  COVER_WIDTH,
  fnv1a32,
  seedBits,
} from "@/lib/api/multimodal-cover";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/** One backdrop motif per vendor colour, so a row of flagships reads as a
 *  row of different houses rather than one template. */
export const SHOWCASE_MOTIFS = {
  anthropic: "rays",
  openai: "hexes",
  google: "orbits",
  deepseek: "waves",
  bytedance: "bars",
} as const satisfies Partial<Record<Tint, string>>;

export type ShowcaseMotif =
  (typeof SHOWCASE_MOTIFS)[keyof typeof SHOWCASE_MOTIFS] | "lattice";

export function showcaseMotif(tint: Tint): ShowcaseMotif {
  return tint in SHOWCASE_MOTIFS
    ? SHOWCASE_MOTIFS[tint as keyof typeof SHOWCASE_MOTIFS]
    : "lattice";
}

// Vendor colour (the tint class on the root), and the text modality colour.
const TINT = "var(--wm-tint, var(--mx-accent))";
const TEXT = "var(--wm-mod-text)";

// Two decimals: float tails could print differently in the server runtime and
// the browser, and an SVG attribute must hydrate to the same string.
const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * The home showcase's cover for a TEXT model (spec v2.4 §5; home only, the
 * /models table keeps its text rows): the vendor's colour mark large on a
 * square tile, over a geometric backdrop in the vendor colour. The motif is
 * the vendor's (`SHOWCASE_MOTIFS`), every angle, offset and count is read
 * off the model id's hash, so two models of one vendor still differ. Theme
 * variables only, so it follows light and dark. Decorative: the card text
 * names the model and vendor.
 */
export function TextShowcaseCover(props: {
  modelName: string;
  vendor: string;
  tint: Tint;
}) {
  const seed = fnv1a32(props.modelName.trim().toLowerCase());
  const motif = showcaseMotif(props.tint);
  const draw = (salt: number, range: number) => seedBits(seed, salt) % range;
  const cx = 300 + draw(1, 120);
  const cy = 90 + draw(2, 90);

  return (
    <div
      aria-hidden="true"
      data-showcase-motif={motif}
      className={cn(
        tintClass(props.tint),
        "wm-showcase-cover bg-card relative h-full w-full overflow-hidden",
      )}
      style={{
        backgroundImage: `radial-gradient(ellipse 70% 90% at ${Math.round((cx / COVER_WIDTH) * 100)}% ${Math.round((cy / COVER_HEIGHT) * 100)}%, color-mix(in oklab, ${TINT} 26%, var(--card)), transparent 72%), linear-gradient(${120 + draw(3, 60)}deg, color-mix(in oklab, ${TEXT} 10%, var(--card)), var(--card))`,
      }}
    >
      <svg
        viewBox={`0 0 ${COVER_WIDTH} ${COVER_HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      >
        <g fill="none" strokeWidth={1.25}>
          <Motif motif={motif} cx={cx} cy={cy} seed={seed} />
        </g>
      </svg>
      <span className="absolute inset-y-0 start-6 flex items-center sm:start-8">
        <span className="wm-showcase-emblem bg-card/90 border-border flex size-24 items-center justify-center rounded-(--radius) border shadow-sm">
          <VendorIcon
            vendor={props.vendor}
            size={56}
            color
            className="text-(--wm-tint)"
          />
        </span>
      </span>
    </div>
  );
}

function Motif(props: {
  motif: ShowcaseMotif;
  cx: number;
  cy: number;
  seed: number;
}): ReactNode {
  const { cx, cy, seed } = props;
  const j = (i: number, range: number) => seedBits(seed, 300 + i) % range;
  const range = (n: number) => Array.from({ length: n }, (_, i) => i);
  const stroke = (i: number) => (i % 3 === 0 ? TEXT : TINT);

  switch (props.motif) {
    case "rays":
      return range(28).map((i) => {
        const a = ((i * 360) / 28 + j(i, 6)) * (Math.PI / 180);
        const r0 = 26 + j(i + 40, 14);
        const r1 = 150 + j(i + 80, 160);
        return (
          <line
            key={i}
            x1={Math.round(cx + Math.cos(a) * r0)}
            y1={Math.round(cy + Math.sin(a) * r0)}
            x2={Math.round(cx + Math.cos(a) * r1)}
            y2={Math.round(cy + Math.sin(a) * r1)}
            stroke={stroke(i)}
            strokeOpacity={round2(0.22 + (i % 4) * 0.08)}
            strokeLinecap="round"
          />
        );
      });
    case "hexes": {
      const s = 26 + j(0, 10);
      const h = Math.round(s * Math.sqrt(3));
      return range(9 * 5).map((k) => {
        const col = k % 9;
        const row = Math.floor(k / 9);
        const x = 150 + col * s * 1.5;
        const y = row * h + (col % 2 ? h / 2 : 0) - h / 2;
        const d = Math.hypot(x - cx, y - cy);
        if (d > 230) return null;
        const pts = range(6)
          .map((v) => {
            const a = (Math.PI / 3) * v;
            return `${Math.round(x + Math.cos(a) * s * 0.92)},${Math.round(y + Math.sin(a) * s * 0.92)}`;
          })
          .join(" ");
        return (
          <polygon
            key={k}
            points={pts}
            stroke={stroke(k)}
            strokeOpacity={round2(Math.max(0.1, 0.5 - d / 520))}
            fill={k % 7 === j(1, 7) ? TINT : "none"}
            fillOpacity={0.12}
          />
        );
      });
    }
    case "orbits":
      return (
        <>
          {range(7).map((i) => (
            <ellipse
              key={i}
              cx={cx}
              cy={cy}
              rx={40 + i * 32 + j(i, 10)}
              ry={22 + i * 18 + j(i + 20, 8)}
              transform={`rotate(${-18 + j(30, 36)} ${cx} ${cy})`}
              stroke={stroke(i)}
              strokeOpacity={round2(0.45 - i * 0.04)}
              strokeDasharray={i % 2 ? "2 7" : undefined}
              strokeLinecap="round"
            />
          ))}
          {range(3).map((i) => (
            <circle
              key={`dot-${i}`}
              cx={cx + 90 + i * 60 - j(i + 40, 50)}
              cy={cy - 40 + j(i + 50, 90)}
              r={4 + i * 2}
              fill={i === 1 ? TEXT : TINT}
              fillOpacity={0.5}
              stroke="none"
            />
          ))}
        </>
      );
    case "waves":
      return range(9).map((i) => {
        const y = 40 + i * 26;
        const amp = 8 + j(i, 14);
        const phase = j(i + 20, 60);
        const d = range(13)
          .map((k) => {
            const x = 140 + k * 30;
            const yy = y + Math.round(Math.sin((k * 30 + phase) / 28) * amp);
            return `${k === 0 ? "M" : "L"}${x},${yy}`;
          })
          .join(" ");
        return (
          <path
            key={i}
            d={d}
            stroke={stroke(i)}
            strokeOpacity={round2(0.18 + (i % 3) * 0.12)}
            strokeLinejoin="round"
          />
        );
      });
    case "bars":
      return range(16).map((i) => {
        const h = 30 + j(i, 170);
        return (
          <rect
            key={i}
            x={170 + i * 19}
            y={COVER_HEIGHT - 24 - h}
            width={9}
            height={h}
            stroke={stroke(i)}
            strokeOpacity={0.4}
            fill={TINT}
            fillOpacity={round2(0.06 + (i % 4) * 0.03)}
          />
        );
      });
    case "lattice": {
      const s = 30 + j(0, 12);
      return range(120).map((k) => {
        const x = 150 + (k % 12) * s;
        const y = Math.floor(k / 12) * s;
        const d = Math.hypot(x - cx, y - cy);
        if (d > 240) return null;
        return (
          <rect
            key={k}
            x={x}
            y={y}
            width={s - 6}
            height={s - 6}
            stroke={stroke(k)}
            strokeOpacity={round2(Math.max(0.08, 0.42 - d / 600))}
            fill={k % 9 === j(1, 9) ? TINT : "none"}
            fillOpacity={0.14}
          />
        );
      });
    }
  }
}
