import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { fill } from "@/lib/alternatives/fill";
import { ALTERNATIVE_PAGES, altLocale } from "@/lib/alternatives/pages";
import {
  ALTERNATIVE_SLUGS,
  ALTERNATIVES_CHECKED_AT,
} from "@/lib/alternatives/types";
import type { AlternativeUi } from "@/lib/alternatives/ui";
import { cn } from "@/lib/utils";
import { CheckedBadge, CTA, CTA_GHOST, Pill, SECTION, WRAP } from "./shared";
import { TrackedLink, type PageRef } from "./tracking";

/**
 * C11. One action (test one model), the three product entries, then how the
 * page was made: method, check date, the independence statement and the two
 * sibling comparisons. No free-credit offer, review or partnership claim.
 */
export function AlternativeFooterCta(props: {
  page: PageRef;
  ui: AlternativeUi;
}) {
  const { ui, page } = props;
  const related = ALTERNATIVE_SLUGS.filter((slug) => slug !== page.slug);
  return (
    <section id="next" className={SECTION}>
      <div className={WRAP}>
        <div className="border-2 border-(--mx-accent) bg-(--mx-bar) p-6 md:p-10">
          <h2 className="font-display text-foreground text-2xl font-semibold tracking-tight md:text-3xl">
            {ui.footerTitle}
          </h2>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <TrackedLink
              page={page}
              component="footer_cta"
              href="/models"
              className={CTA}
            >
              <Icon name="layers" className="size-4" aria-hidden />
              {ui.linkModels}
            </TrackedLink>
            <TrackedLink
              page={page}
              component="footer_cta"
              href="/pricing"
              className={CTA_GHOST}
            >
              <Icon name="tag" className="size-4" aria-hidden />
              {ui.linkPricing}
            </TrackedLink>
            <TrackedLink
              page={page}
              component="footer_cta"
              href="/docs/integrations"
              className={CTA_GHOST}
            >
              <Icon name="terminal" className="size-4" aria-hidden />
              {ui.linkDocs}
            </TrackedLink>
          </div>
        </div>

        <div className="mt-8 grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="text-foreground flex flex-wrap items-center gap-3 text-base font-semibold">
              {ui.methodology}
              <CheckedBadge
                date={ALTERNATIVES_CHECKED_AT}
                label={fill(ui.checked, { date: ALTERNATIVES_CHECKED_AT })}
              />
            </h3>
            <ul className="mt-4 flex flex-col gap-2 text-sm text-(--wm-text-secondary)">
              {[ui.method1, ui.method2, ui.method3].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Icon
                    name="check"
                    className="mt-0.5 size-4 shrink-0 text-(--wm-ok)"
                    aria-hidden
                  />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-(--wm-text-secondary)">
              <Pill tone="accent" icon="shield-check">
                {ui.disclosure}
              </Pill>
              {ui.disclosureFull}
            </p>
          </div>
          <nav aria-label={ui.related}>
            <h3 className="text-foreground text-base font-semibold">
              {ui.related}
            </h3>
            <ul className="mt-4 flex flex-col gap-2">
              {related.map((slug) => (
                <li key={slug}>
                  <Link
                    href={{
                      pathname: "/alternatives/[slug]",
                      params: { slug },
                    }}
                    className={cn(
                      "border-border bg-card text-foreground flex items-center justify-between gap-3 border px-4 py-3 text-sm font-medium hover:border-(--mx-accent)",
                    )}
                  >
                    {
                      ALTERNATIVE_PAGES[slug].content(altLocale(page.locale))
                        .breadcrumb
                    }
                    <Icon
                      name="arrow-right"
                      className="size-4 shrink-0 text-(--mx-ink)"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </section>
  );
}
