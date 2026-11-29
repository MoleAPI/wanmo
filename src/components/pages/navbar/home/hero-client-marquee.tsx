import { GuideIcon } from "@/components/pages/docs/guide-icon";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { heroStripClients } from "./featured-clients";

/**
 * Charter 4.4: one borderless 40px row of the six high-intent clients
 * (`HERO_STRIP_SLUGS`), each a 16px icon, its name and the protocol it speaks,
 * no box, edges faded (globals.css `.marquee-fade`). Every item links to its
 * real setup guide. The track is duplicated so -50% lands on the seam; hover pauses it and reduced motion stops it and wraps (globals.css
 * `.marquee-row`), with the duplicate hidden and out of the tab order.
 */
export function HeroClientMarquee() {
  const clients = heroStripClients();
  if (clients.length === 0) return null;

  return (
    <div className="marquee-row marquee-fade relative h-10 min-w-0 overflow-hidden">
      <div className="animate-marquee flex h-full w-max gap-6">
        {[false, true].map((isDup) => (
          <ul
            key={String(isDup)}
            className={cn(
              "flex shrink-0 items-center gap-6",
              isDup && "marquee-dup",
            )}
            aria-hidden={isDup || undefined}
            inert={isDup}
          >
            {clients.map(({ name, guide, protocol }) => (
              <li key={guide.slug}>
                <Link
                  href={guide.href}
                  prefetch={false}
                  tabIndex={isDup ? -1 : undefined}
                  className="text-muted-foreground hover:text-foreground flex items-center gap-2 text-sm whitespace-nowrap transition-colors"
                >
                  <GuideIcon
                    iconKey={guide.iconKey}
                    logoSrc={guide.logoSrc}
                    logoMono={guide.logoMono}
                    accentClass="text-current"
                    mono
                    size={16}
                  />
                  <span>{name}</span>
                  <span className="text-muted-foreground text-xs">
                    {protocol}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
