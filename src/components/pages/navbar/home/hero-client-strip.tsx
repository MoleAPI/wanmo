import { tintClass } from "@/components/elements/brand/tint";
import { GuideIcon } from "@/components/pages/docs/guide-icon";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { heroStripClients, type HeroStripClient } from "./featured-clients";

/**
 * The hero's floating client band (spec v2.3 §6.2): nine brand pills, each
 * with its colour mark, linking to its real setup guide. Pure CSS
 * (globals.css `.wm-client-marquee`): the list is rendered twice so the
 * drift loops on the seam, both edges fade through a mask so no logo is ever
 * cut in half, hover or focus pauses it, and reduced motion shows one
 * wrapped, static list. The copy is aria-hidden and out of the tab order.
 */
export function HeroClientStrip() {
  const clients = heroStripClients();
  if (clients.length === 0) return null;

  return (
    <div dir="ltr" className="wm-client-marquee -mx-2 py-2">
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
      className="flex shrink-0 gap-3 pr-3"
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
              "wm-glow bg-card text-foreground flex h-11 items-center gap-2.5 rounded-md border px-4 text-sm font-medium hover:-translate-y-0.5 focus-visible:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent) motion-reduce:hover:translate-y-0",
            )}
          >
            <GuideIcon
              iconKey={guide.iconKey}
              logoSrc={guide.logoSrc}
              logoMono={guide.logoMono}
              accentClass="text-(--wm-tint)"
              size={18}
            />
            <span className="whitespace-nowrap">{name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
