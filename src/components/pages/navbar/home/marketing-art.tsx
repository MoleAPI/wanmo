import { cn } from "@/lib/utils";

// Decorative only (alt="", aria-hidden): every section stays fully legible
// without them. Dark mode shows the raster; light mode draws a token-only
// lattice so all three palettes recolour it with no asset per palette.

function DarkPicture(props: {
  name: "routing-lattice-dark" | "workspace-panes-dark";
  width: number;
  height: number;
  className?: string;
}) {
  return (
    <picture className="hidden dark:contents">
      <source
        srcSet={`/images/marketing/${props.name}.avif`}
        type="image/avif"
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- static decorative poster; next/image would add a client runtime and srcset for a fixed asset */}
      <img
        src={`/images/marketing/${props.name}.webp`}
        alt=""
        aria-hidden="true"
        width={props.width}
        height={props.height}
        loading="lazy"
        decoding="async"
        className={props.className}
      />
    </picture>
  );
}

/** Asset A: failover section backdrop, right 60%, faded in from the left. */
export function RoutingLatticeArt() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-y-0 right-0 hidden w-3/5 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_45%)] opacity-35 md:block"
    >
      <DarkPicture
        name="routing-lattice-dark"
        width={2400}
        height={1340}
        className="h-full w-full object-cover object-left"
      />
      <svg
        viewBox="0 0 600 340"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full dark:hidden"
      >
        <defs>
          <pattern
            id="wm-lattice-dots"
            width="16"
            height="16"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="1" cy="1" r="1" fill="var(--mx-line)" />
          </pattern>
        </defs>
        <rect width="600" height="340" fill="url(#wm-lattice-dots)" />
        <g fill="none" strokeWidth="1.25">
          <path d="M0 170 H220" stroke="var(--mx-line-strong)" />
          <rect
            x="220"
            y="146"
            width="56"
            height="48"
            fill="var(--card)"
            stroke="var(--mx-line-strong)"
          />
          <path
            d="M276 170 C320 170 330 90 380 90 H600"
            stroke="var(--mx-accent)"
          />
          <path d="M276 170 H600" stroke="var(--mx-accent)" />
          <path
            d="M276 170 C320 170 330 250 380 250 H470"
            stroke="var(--mx-line-strong)"
            strokeDasharray="3 6"
          />
          <path d="M470 250 C520 250 520 170 560 170" stroke="var(--mx-line)" />
        </g>
      </svg>
    </div>
  );
}

/** Asset B: workspace poster shown until the animated mock hydrates. */
export function WorkspacePanesArt(props: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "relative aspect-3/2 w-full overflow-hidden",
        props.className,
      )}
    >
      <DarkPicture
        name="workspace-panes-dark"
        width={1800}
        height={1208}
        className="h-full w-full object-cover"
      />
      <svg
        viewBox="0 0 600 400"
        preserveAspectRatio="xMidYMid meet"
        className="h-full w-full dark:hidden"
      >
        <g strokeWidth="1">
          {/* Thread pane */}
          <rect
            x="24"
            y="60"
            width="170"
            height="280"
            rx="10"
            fill="var(--card)"
            stroke="var(--mx-line-strong)"
          />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect
              key={i}
              x={i % 2 === 0 ? 40 : 76}
              y={84 + i * 48}
              width={i % 2 === 0 ? 120 : 102}
              height="28"
              rx="6"
              fill={i % 2 === 0 ? "var(--mx-soft)" : "var(--muted)"}
            />
          ))}
          {/* Plan pane */}
          <rect
            x="215"
            y="40"
            width="170"
            height="300"
            rx="10"
            fill="var(--card)"
            stroke="var(--mx-line-strong)"
          />
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <rect
                x="235"
                y={72 + i * 52}
                width="16"
                height="16"
                rx="3"
                fill={i < 3 ? "var(--mx-accent)" : "none"}
                stroke="var(--mx-line-strong)"
              />
              <rect
                x="263"
                y={76 + i * 52}
                width={96 - (i % 2) * 24}
                height="8"
                rx="4"
                fill="var(--muted)"
              />
            </g>
          ))}
          {/* Artifact pane */}
          <rect
            x="406"
            y="80"
            width="170"
            height="240"
            rx="10"
            fill="var(--card)"
            stroke="var(--mx-line-strong)"
          />
          <path d="M546 80 L576 110 H546 Z" fill="var(--mx-soft)" />
          {[0, 1, 2, 3].map((i) => (
            <rect
              key={i}
              x={432 + i * 32}
              y={280 - (i + 1) * 36}
              width="20"
              height={(i + 1) * 36}
              rx="3"
              fill="var(--mx-line-strong)"
            />
          ))}
          {/* Thread connecting the panes */}
          <path
            d="M194 200 H215 M385 200 H406"
            stroke="var(--mx-accent)"
            strokeWidth="1.5"
          />
        </g>
      </svg>
    </div>
  );
}
