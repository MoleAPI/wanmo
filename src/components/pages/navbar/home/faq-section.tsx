import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { JsonLd } from "@/lib/seo/json-ld";
import { buildFAQPageSchema } from "@/lib/seo/structured-data";
import { getTranslations } from "next-intl/server";

const ENTRIES = [
  { q: "HOME.FAQ.Q1", a: "HOME.FAQ.A1" },
  { q: "HOME.FAQ.Q2", a: "HOME.FAQ.A2" },
  { q: "HOME.FAQ.Q3", a: "HOME.FAQ.A3" },
  { q: "HOME.FAQ.Q4", a: "HOME.FAQ.A4" },
  { q: "HOME.FAQ.Q5", a: "HOME.FAQ.A5" },
  { q: "HOME.FAQ.Q6", a: "HOME.FAQ.A6" },
  { q: "HOME.FAQ.Q7", a: "HOME.FAQ.A7" },
  { q: "HOME.FAQ.Q8", a: "HOME.FAQ.A8" },
] as const;

// Native <details>/<summary> ensures 100% of answers live in SSR HTML DOM for
// search and AI crawlers, synchronized with the FAQPage JSON-LD schema.
export async function FaqSection() {
  const t = await getTranslations();
  const entries = ENTRIES.map((e) => ({
    question: t(e.q, APP_VALUES),
    answer: t(e.a, APP_VALUES),
  }));

  return (
    <section className="matrix-surface relative z-10 py-16 lg:py-24">
      <div className="mx-auto max-w-4xl px-5 lg:px-10">
        <JsonLd id="home-faq" data={buildFAQPageSchema(entries)} />

        <h2 className="font-display text-foreground mb-8 text-2xl font-semibold tracking-tight md:text-3xl">
          {t("HOME.FAQ.TITLE", APP_VALUES)}
        </h2>

        <div className="divide-border/70 border-border/70 divide-y border-y">
          {entries.map((entry, idx) => (
            <details key={entry.question} className="group">
              <summary className="text-foreground flex cursor-pointer list-none items-start justify-between gap-4 py-4 text-left text-sm font-semibold transition-colors hover:text-(--mx-ink) focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent) sm:py-5 sm:text-base [&::-webkit-details-marker]:hidden">
                <span className="flex items-baseline gap-3">
                  <span
                    aria-hidden
                    className="text-muted-foreground w-6 shrink-0 font-mono text-sm font-normal tabular-nums transition-colors group-open:text-(--mx-ink) group-hover:text-(--mx-ink)"
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className="group-open:text-foreground leading-snug">
                    {entry.question}
                  </span>
                </span>
                <Icon
                  name="chevron-down"
                  className="text-muted-foreground mt-0.5 h-4 w-4 shrink-0 transition-[color,rotate] duration-200 group-open:rotate-180 group-open:text-(--mx-ink) group-hover:text-(--mx-ink) motion-reduce:transition-none"
                />
              </summary>
              <div className="pr-6 pb-5 pl-9 text-sm leading-relaxed text-(--wm-text-secondary) sm:pr-10 sm:text-base">
                {entry.answer}
              </div>
            </details>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Link href="/pricing" className="matrix-link">
            {t("NAV.PRICING")}
          </Link>
          <Link href="/models" className="matrix-link">
            {t("NAV.MODELS")}
          </Link>
          <Link
            href={{
              pathname: "/docs/integrations/[slug]",
              params: { slug: "claude-code" },
            }}
            className="matrix-link"
          >
            Claude Code
          </Link>
          <Link href="/status" className="matrix-link">
            {t("FOOTER.STATUS")}
          </Link>
          <Link href="/docs/platform" className="matrix-link">
            {t("DOCS_PLATFORM.INDEX.META.TITLE", APP_VALUES)}
          </Link>
        </div>
      </div>
    </section>
  );
}
