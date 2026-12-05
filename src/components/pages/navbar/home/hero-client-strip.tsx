import { tintClass } from "@/components/elements/brand/tint";
import { GuideIcon, guideTextMark } from "@/components/pages/docs/guide-icon";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import {
  heroStripRows,
  type HeroStripClient,
  type HeroStripRow,
} from "./featured-clients";

/**
 * The hero's floating client band (spec v2.4 §10): two rows of square brand
 * cards drifting in opposite directions, coding agents and CLIs on top,
 * desktop chat apps and the agent ecosystem below. Each card carries the
 * client's colour mark and links to its real setup guide. Pure CSS
 * (globals.css `.wm-client-marquee`): each list is rendered twice so the
 * drift loops on the seam, both edges fade through a mask so no logo is ever
 * cut in half, hover or focus pauses that row, and reduced motion shows both
 * lists wrapped and static. The loop copy is aria-hidden and out of the tab
 * order. Server-rendered, no state: nothing here can mismatch on hydration.
 */
export function HeroClientStrip() {
  const rows = heroStripRows();
  if (rows.length === 0) return null;

  return (
    <div className="space-y-3">
      {rows.map((row, i) => (
        <MarqueeRow key={row.id} row={row} reverse={i % 2 === 1} />
      ))}
    </div>
  );
}

function MarqueeRow(props: { row: HeroStripRow; reverse: boolean }) {
  return (
    <div
      dir="ltr"
      data-row={props.row.id}
      className="wm-client-marquee -mx-2 py-2"
    >
      <div
        className="wm-client-track"
        data-reverse={props.reverse ? "" : undefined}
      >
        <ClientList clients={props.row.clients} />
        <ClientList clients={props.row.clients} duplicate />
      </div>
    </div>
  );
}

function ClientList(props: {
  clients: HeroStripClient[];
  duplicate?: boolean;
}) {
  return (
    <ul
      className="flex shrink-0 gap-3 px-1.5"
      aria-hidden={props.duplicate || undefined}
      data-dup={props.duplicate ? "" : undefined}
    >
      {props.clients.map(({ name, guide, tint }) => (
        <li key={guide.slug} className="shrink-0">
          <Link
            href={guide.href}
            prefetch={false}
            tabIndex={props.duplicate ? -1 : undefined}
            className={cn(
              tintClass(tint),
              "wm-glow wm-phosphor wm-client-card bg-card text-foreground flex h-12 items-center gap-2.5 rounded-(--radius) border px-4 text-sm font-medium hover:-translate-y-0.5 focus-visible:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent) motion-reduce:hover:translate-y-0",
            )}
          >
            <ClientMark client={{ name, guide, tint }} />
            <span className="whitespace-nowrap">{name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The client's colour mark; a client without a cleared mark gets a tinted
 *  monogram tile in its card colour, never a borrowed logo. */
function ClientMark(props: { client: HeroStripClient }) {
  const { guide } = props.client;
  const text = guideTextMark(guide.iconKey, guide.logoSrc);
  if (text) {
    return (
      <span
        aria-hidden
        className="wm-pill inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-(--radius) px-1 font-mono text-xs font-semibold"
      >
        {text.length <= 3 ? text : text.charAt(0)}
      </span>
    );
  }
  return (
    <GuideIcon
      iconKey={guide.iconKey}
      logoSrc={guide.logoSrc}
      logoMono={guide.logoMono}
      accentClass="text-(--wm-tint)"
      size={20}
    />
  );
}
