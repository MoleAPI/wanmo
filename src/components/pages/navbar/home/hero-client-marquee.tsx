import { GuideIcon } from "@/components/pages/docs/guide-icon";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { getTranslations } from "next-intl/server";
import { featuredClients } from "./featured-clients";

/**
 * One restrained row of client chips under the telemetry card. Every chip
 * links to its real setup guide. The track is duplicated so -50% lands on the
 * seam; hover pauses it and reduced motion stops it and wraps (globals.css
 * `.marquee-row`), with the duplicate hidden and out of the tab order.
 */
export async function HeroClientMarquee() {
  const t = await getTranslations();
  const clients = featuredClients();
  if (clients.length === 0) return null;

  return (
    <div className="matrix-hud-card flex items-center gap-3 px-3 py-2">
      <span className="shrink-0 font-mono text-[10px] font-medium tracking-[0.14em] text-(--wm-text-secondary) uppercase">
        {t("HOME.CLIENTS.WORKS_WITH")}
      </span>
      <div className="marquee-row relative min-w-0 flex-1 overflow-hidden">
        <div className="animate-marquee flex w-max gap-2">
          {[false, true].map((isDup) => (
            <ul
              key={String(isDup)}
              className={cn(
                "flex shrink-0 items-center gap-2",
                isDup && "marquee-dup",
              )}
              aria-hidden={isDup || undefined}
              inert={isDup}
            >
              {clients.map(({ name, guide }) => (
                <li key={guide.slug}>
                  <Link
                    href={guide.href}
                    prefetch={false}
                    title={name}
                    tabIndex={isDup ? -1 : undefined}
                    className="border-border bg-card/80 flex h-7 items-center gap-1.5 rounded-[2px] border px-2 font-mono text-[11px] whitespace-nowrap text-(--wm-text-secondary) transition-colors hover:border-(--mx-line-strong) hover:text-(--mx-accent)"
                  >
                    <GuideIcon
                      iconKey={guide.iconKey}
                      logoSrc={guide.logoSrc}
                      logoBg={guide.logoBg}
                      logoMono={guide.logoMono}
                      accentClass="text-foreground"
                      size={14}
                    />
                    <span>{name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </div>
        <div className="from-card pointer-events-none absolute inset-y-0 left-0 w-6 bg-linear-to-r to-transparent" />
        <div className="from-card pointer-events-none absolute inset-y-0 right-0 w-6 bg-linear-to-l to-transparent" />
      </div>
    </div>
  );
}
