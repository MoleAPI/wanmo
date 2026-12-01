import { tintClass } from "@/components/elements/brand/tint";
import { GuideIcon, guideTextMark } from "@/components/pages/docs/guide-icon";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { heroStripRows, type HeroStripClient } from "./featured-clients";

export function HeroClientStrip() {
  const clients = heroStripRows().flatMap((row) => row.clients);
  if (clients.length === 0) return null;
  return (
    <div dir="ltr" data-row="clients" className="wm-client-marquee -mx-2 py-2">
      <div className="wm-client-track">
        <ClientList clients={clients} />
        <ClientList clients={clients} duplicate />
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
