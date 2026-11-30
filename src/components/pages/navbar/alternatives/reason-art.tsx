import type { ReasonArt } from "@/lib/alternatives/types";

/*
 * Small line drawings for the C03 evidence cards. Decorative: each sits next
 * to a title that says the same thing, so they are aria-hidden. They show a
 * shape (a list, a junction, a bill), never a number.
 */

const FRAME = "h-16 w-full";
const LINE = "fill-none stroke-(--wm-text-secondary) stroke-[1.5]";
const ACCENT = "fill-none stroke-(--mx-accent) stroke-2";
const SOFT = "fill-(--mx-bar) stroke-(--mx-accent) stroke-[1.5]";
const BOX = "fill-card stroke-border stroke-[1.5]";

function Catalog() {
  return (
    <svg viewBox="0 0 240 64" className={FRAME} aria-hidden>
      {[0, 1, 2, 3].map((col) =>
        [0, 1].map((row) => {
          const picked = col === 2 && row === 0;
          return (
            <rect
              key={`${col}-${row}`}
              x={8 + col * 40}
              y={6 + row * 28}
              width="32"
              height="22"
              className={picked ? SOFT : BOX}
            />
          );
        }),
      )}
      <path d="M124 17h62" className={ACCENT} />
      <path d="M180 11l8 6-8 6" className={ACCENT} />
      <rect x="194" y="6" width="38" height="22" className={SOFT} />
      <path d="M201 17h24" className={ACCENT} />
    </svg>
  );
}

function Protocol() {
  return (
    <svg viewBox="0 0 240 64" className={FRAME} aria-hidden>
      <rect x="8" y="21" width="44" height="22" className={BOX} />
      <rect x="98" y="17" width="44" height="30" className={SOFT} />
      {[6, 24, 42].map((y) => (
        <g key={y}>
          <path
            d={`M142 32C166 32 166 ${y + 8} 188 ${y + 8}`}
            className={LINE}
          />
          <rect x="188" y={y} width="44" height="16" className={BOX} />
        </g>
      ))}
      <path d="M52 32h46" className={ACCENT} />
      <path d="M92 26l8 6-8 6" className={ACCENT} />
    </svg>
  );
}

function Bill() {
  return (
    <svg viewBox="0 0 240 64" className={FRAME} aria-hidden>
      <path
        d="M70 4h100v52l-10-6-10 6-10-6-10 6-10-6-10 6-10-6-10 6-10-6-10 6z"
        className={BOX}
      />
      <path d="M84 18h44M84 30h36" className={LINE} />
      <path d="M140 18h16M140 30h16" className={LINE} />
      <path d="M84 42h30" className={ACCENT} />
      <path d="M136 42h20" className={ACCENT} />
    </svg>
  );
}

function Media() {
  return (
    <svg viewBox="0 0 240 64" className={FRAME} aria-hidden>
      <rect x="8" y="21" width="44" height="22" className={SOFT} />
      <path d="M16 32h28" className={ACCENT} />
      <path d="M52 32C76 32 76 17 98 17" className={LINE} />
      <path d="M52 32C76 32 76 47 98 47" className={LINE} />
      <rect x="98" y="4" width="56" height="26" className={BOX} />
      <path d="M104 24l12-10 10 8 8-5 14 7" className={LINE} />
      <rect x="98" y="34" width="56" height="26" className={BOX} />
      <path d="M120 40v14l12-7z" className={ACCENT} />
      <rect x="184" y="21" width="48" height="22" className={BOX} />
      <path
        d="M154 17C170 17 168 32 184 32M154 47C170 47 168 32 184 32"
        className={LINE}
      />
    </svg>
  );
}

function Units() {
  return (
    <svg viewBox="0 0 240 64" className={FRAME} aria-hidden>
      {[0, 1, 2].map((group) => (
        <g key={group}>
          <rect
            x={8 + group * 78}
            y="6"
            width="68"
            height="52"
            className={BOX}
          />
          <path
            d={`M${18 + group * 78} 46h${[40, 26, 34][group]}`}
            className={group === 0 ? ACCENT : LINE}
          />
          <path
            d={`M${18 + group * 78} 34h${[24, 40, 18][group]}`}
            className={LINE}
          />
          <path d={`M${18 + group * 78} 18h14`} className={ACCENT} />
        </g>
      ))}
    </svg>
  );
}

function Fork() {
  return (
    <svg viewBox="0 0 240 64" className={FRAME} aria-hidden>
      <rect x="8" y="21" width="44" height="22" className={BOX} />
      <path d="M52 32C84 32 84 15 116 15h56" className={ACCENT} />
      <path d="M166 9l8 6-8 6" className={ACCENT} />
      <rect x="180" y="4" width="52" height="22" className={SOFT} />
      <path
        d="M52 32C84 32 84 49 116 49h56"
        className={LINE}
        strokeDasharray="5 4"
      />
      <rect
        x="180"
        y="38"
        width="52"
        height="22"
        className={BOX}
        strokeDasharray="5 4"
      />
    </svg>
  );
}

const ART: Record<ReasonArt, () => React.JSX.Element> = {
  catalog: Catalog,
  protocol: Protocol,
  bill: Bill,
  media: Media,
  units: Units,
  fork: Fork,
};

export function ReasonArtwork(props: { art: ReasonArt }) {
  const Art = ART[props.art];
  return <Art />;
}
