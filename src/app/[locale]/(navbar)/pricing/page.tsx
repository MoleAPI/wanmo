import { IntegrationBanner } from "@/components/pages/navbar/home/integration-banner";
import "./pricing.css";
import { Pricing } from "@/components/pages/navbar/pricing/pricing";
import { Icon } from "@/components/ui/icon";
import { Link, localeUrl } from "@/i18n/navigation";
import { getPlansData } from "@/lib/api/page-data";
import { showFreeSurfaces } from "@/lib/api/pricing";
import { APP_VALUES } from "@/lib/config/constants";
import getQueryClient from "@/lib/react-query/client";
import { queryKeys } from "@/lib/react-query/keys";
import { JsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import {
  buildBreadcrumbListSchema,
  buildFAQPageSchema,
  buildSoftwareApplicationSchema,
  type FAQEntry,
} from "@/lib/seo/structured-data";
import { serverLocale } from "@/lib/utils/server";
import { getCatalog } from "@/server/models/pricing/pricing.service";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations } from "next-intl/server";

export function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  return pageMetadata({
    props,
    namespace: "PRICING",
    href: "/pricing",
    badge: "pricing",
  });
}

export default async function PricingPage(props: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });

  const faqEntries: FAQEntry[] = ([1, 2, 3, 4, 5, 6, 7, 8] as const).map(
    (n) => ({
      question: t(`PRICING.FAQ.Q${n}`, APP_VALUES),
      answer: t(`PRICING.FAQ.A${n}`, APP_VALUES),
    }),
  );

  const queryClient = getQueryClient();
  const [[plans, topUpInfo], browse] = await Promise.all([
    getPlansData(),
    getCatalog(true).catch(() => null),
  ]);
  queryClient.setQueryData(queryKeys.subscriptionPlans(), plans);
  if (topUpInfo) queryClient.setQueryData(queryKeys.topUpInfo(), topUpInfo);
  if (browse) {
    queryClient.setQueryData(queryKeys.pricingBrowse(), browse);
    queryClient.setQueryData(queryKeys.pricingCounts(), browse.counts);
  }
  const hasFreeModels = showFreeSurfaces(browse?.counts.free);

  return (
    <>
      <JsonLd
        id="pricing-breadcrumb"
        data={buildBreadcrumbListSchema([
          { name: t("NAV.HOME"), url: localeUrl(locale, "/") },
          { name: t("NAV.PRICING"), url: localeUrl(locale, "/pricing") },
        ])}
      />
      <JsonLd id="pricing-faq" data={buildFAQPageSchema(faqEntries)} />
      <JsonLd
        id="pricing-app"
        data={buildSoftwareApplicationSchema({
          locale,
          description: t("PRICING.META.DESCRIPTION"),
        })}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <Pricing />
      </HydrationBoundary>

      <IntegrationBanner pricing />

      {/* Visible Pricing FAQ synchronized 1:1 with FAQPage JSON-LD */}
      <section className="matrix-rule matrix-surface border-border relative z-10 border-t py-16 lg:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 space-y-2 text-center">
            <h2 className="font-display text-foreground text-2xl font-bold tracking-tight sm:text-3xl">
              {t("PRICING.FAQ.TITLE", APP_VALUES)}
            </h2>
          </div>

          <div className="divide-border/70 border-border/70 divide-y border-y">
            {faqEntries.map((entry, idx) => (
              <details key={entry.question} open={idx < 2} className="group">
                <summary className="text-foreground flex cursor-pointer list-none items-start justify-between gap-4 py-4 text-left font-sans text-sm font-semibold transition-colors hover:text-(--mx-ink) focus-visible:rounded-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent) sm:py-4.5 sm:text-base [&::-webkit-details-marker]:hidden">
                  <span className="flex items-baseline gap-3">
                    <span
                      aria-hidden
                      className="text-muted-foreground w-5 shrink-0 font-mono text-xs font-normal tabular-nums transition-colors group-open:text-(--mx-ink) group-hover:text-(--mx-ink)"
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
                <div className="pr-6 pb-5 pl-8 font-sans text-sm leading-relaxed text-(--wm-text-secondary) sm:pr-10">
                  <p>{entry.answer}</p>
                </div>
              </details>
            ))}
          </div>
          <Link
            href="/refund"
            className="matrix-link mt-6 inline-block text-sm"
          >
            {t("FOOTER.REFUND")} →
          </Link>
          {/* The page's only :free mention, and only while free models exist. */}
          {hasFreeModels && (
            <p className="text-muted-foreground mt-10 font-mono text-xs">
              <Link
                href={{ pathname: "/models", query: { free: "true" } }}
                className="hover:text-foreground transition-colors"
              >
                {t("PRICING.FOOTNOTE_FREE")} →
              </Link>
            </p>
          )}
        </div>
      </section>
    </>
  );
}
