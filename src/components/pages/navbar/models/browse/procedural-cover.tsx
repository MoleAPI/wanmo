import { tintClass, vendorTint } from "@/components/elements/brand/tint";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { Icon } from "@/components/ui/icon";
import { resolveModelVendor } from "@/lib/api/model-vendor";
import {
  COVER_HEIGHT,
  COVER_WIDTH,
  seedBits,
  type ProceduralArt,
} from "@/lib/api/multimodal-cover";
import type { IconName } from "@/lib/config/icon-map";
import { cn } from "@/lib/utils";
import { hasRealVendor } from "@/lib/utils/base";
import type { ReactNode } from "react";

// The vendor colour (set on the root by its tint class), else the accent.
const ACCENT = "var(--wm-tint, var(--mx-accent))";

/**
 * Cover for a model without its own raster file (spec v2.3 §6.9): a gradient
 * and one of six geometry families, every angle, offset, count and opacity
 * read off the model id's hash (`proceduralArt`), so two models never draw the
 * same picture, then the vendor's mark large in the middle with the modality
 * emblem. Theme variables only: no literal colour reaches the markup.
 * Decorative: the card text names the model, vendor and modality.
 */
export function ProceduralCover(props: {
  art: ProceduralArt;
  vendor: string;
  modelName: string;
  modalityIcon: IconName;
}) {
  const { art } = props;
  const vendor = resolveModelVendor(props.vendor, props.modelName);
  const tint = vendorTint(vendor, props.modelName);

  return (
    <div
      aria-hidden="true"
      data-cover-seed={art.seed.toString(16)}
      data-cover-pattern={art.pattern}
      className={cn(
        tintClass(tint ?? "accent"),
        "bg-card relative h-full w-full overflow-hidden",
      )}
      style={{
        backgroundImage: `linear-gradient(${art.sweep}deg, color-mix(in oklab, ${art.tint} 30%, var(--card)), color-mix(in oklab, ${ACCENT} 16%, var(--card)))`,
      }}
    >
      <svg
        viewBox={`0 0 ${COVER_WIDTH} ${COVER_HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-[1.02]"
      >
        <g
          fill="none"
          strokeWidth={1.5}
          strokeOpacity={art.opacity}
          transform={`translate(${COVER_WIDTH / 2 + art.dx} ${COVER_HEIGHT / 2 + art.dy}) rotate(${art.angle}) scale(${art.scale})`}
        >
          <Geometry art={art} />
        </g>
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="bg-card/90 border-border relative flex size-20 items-center justify-center rounded-lg border shadow-sm">
          {hasRealVendor(vendor) ? (
            <VendorIcon
              vendor={vendor}
              size={44}
              color
              className="text-(--wm-tint)"
            />
          ) : (
            <Icon
              name={props.modalityIcon}
              className="size-10 text-(--wm-tint)"
            />
          )}
          <span className="bg-card border-border absolute -end-2 -bottom-2 flex size-7 items-center justify-center rounded-sm border">
            <Icon
              name={props.modalityIcon}
              className="size-4"
              style={{ color: art.tint }}
            />
          </span>
        </span>
      </span>
    </div>
  );
}

/** Stroke alternates between the modality and the vendor colour. */
function stroke(art: ProceduralArt, i: number): string {
  return seedBits(art.seed, 100 + i) % 3 === 0 ? ACCENT : art.tint;
}

/** A per-element jitter in [0, range), stable for the model. */
function jitter(art: ProceduralArt, i: number, range: number): number {
  return seedBits(art.seed, 200 + i) % range;
}

function Geometry(props: { art: ProceduralArt }): ReactNode {
  const { art } = props;
  const n = art.density;
  const range = (count: number) => Array.from({ length: count }, (_, i) => i);

  switch (art.pattern) {
    case "prism":
      return (
        <>
          {range(n * 2).map((i) => {
            const a =
              ((i * 360) / (n * 2) + jitter(art, i, 18)) * (Math.PI / 180);
            const r = 260 + jitter(art, i + 50, 120);
            return (
              <line
                key={i}
                x1={0}
                y1={0}
                x2={Math.round(Math.cos(a) * r)}
                y2={Math.round(Math.sin(a) * r)}
                stroke={stroke(art, i)}
              />
            );
          })}
          <polygon
            points={`0,-${70 + jitter(art, 90, 40)} 90,60 -90,60`}
            stroke={ACCENT}
            fill={art.tint}
            fillOpacity={0.08}
          />
        </>
      );
    case "orbit":
      return (
        <>
          {range(n).map((i) => (
            <circle
              key={i}
              cx={0}
              cy={0}
              r={24 + i * 26 + jitter(art, i, 12)}
              stroke={stroke(art, i)}
              strokeDasharray={
                i % 2 ? `${4 + jitter(art, i, 10)} 6` : undefined
              }
            />
          ))}
          <circle
            cx={60 + jitter(art, 91, 80)}
            cy={-30}
            r={10}
            fill={ACCENT}
            fillOpacity={0.35}
            stroke="none"
          />
        </>
      );
    case "facet":
      return (
        <>
          {range(n).map((i) => {
            const y = -150 + (i * 300) / n;
            const amp = 12 + jitter(art, i, 28);
            const pts = range(11)
              .map(
                (k) =>
                  `${-300 + k * 60},${Math.round(y + (k % 2 ? amp : -amp))}`,
              )
              .join(" ");
            return <polyline key={i} points={pts} stroke={stroke(art, i)} />;
          })}
        </>
      );
    case "horizon":
      return (
        <>
          {range(n).map((i) => (
            <ellipse
              key={i}
              cx={0}
              cy={150}
              rx={110 + i * 46 + jitter(art, i, 20)}
              ry={40 + i * 20 + jitter(art, i + 30, 10)}
              stroke={stroke(art, i)}
            />
          ))}
          <circle
            cx={jitter(art, 92, 160) - 80}
            cy={-20}
            r={22}
            fill={art.tint}
            fillOpacity={0.12}
            stroke={ACCENT}
          />
        </>
      );
    case "lattice": {
      const s = Math.round(300 / n);
      return (
        <>
          {range(9).flatMap((gx) =>
            range(7).map((gy) => {
              const i = gx * 7 + gy;
              if (jitter(art, i, 4) === 0) return null;
              const x = (gx - 4) * s * 2 + (gy % 2) * s;
              const y = (gy - 3) * s;
              return (
                <polygon
                  key={i}
                  points={`${x},${y - s / 2} ${x + s},${y} ${x},${y + s / 2} ${x - s},${y}`}
                  stroke={stroke(art, i)}
                  fill={jitter(art, i + 70, 9) === 0 ? art.tint : "none"}
                  fillOpacity={0.12}
                />
              );
            }),
          )}
        </>
      );
    }
    case "pulse":
      return (
        <>
          {range(n * 3).map((i) => {
            const w = 480 / (n * 3);
            const h = 20 + jitter(art, i, 180);
            return (
              <rect
                key={i}
                x={Math.round(-240 + i * w)}
                y={Math.round(-h / 2)}
                width={Math.max(2, Math.round(w * 0.45))}
                height={h}
                stroke={stroke(art, i)}
                fill={stroke(art, i)}
                fillOpacity={0.06}
              />
            );
          })}
        </>
      );
  }
}
