import { FeaturedPricingSection } from "@/components/pages/navbar/home/featured-pricing-section";
import { IntegrationBanner } from "@/components/pages/navbar/home/integration-banner";
import { Pricing } from "@/components/pages/navbar/pricing/pricing";
import { Icon } from "@/components/ui/icon";
import { Link, localeUrl } from "@/i18n/navigation";
import { getPlansData } from "@/lib/api/page-data";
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
    getPlansData().catch(() => [[], null] as const),
    getCatalog(true).catch(() => null),
  ]);
  queryClient.setQueryData(queryKeys.subscriptionPlans(), plans);
  queryClient.setQueryData(queryKeys.topUpInfo(), topUpInfo);
  if (browse) {
    queryClient.setQueryData(queryKeys.pricingBrowse(), browse);
  }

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
        <FeaturedPricingSection
          showPillars={false}
          maxCards={6}
          maxTableRows={8}
        />
      </HydrationBoundary>

      {/* Visible Pricing FAQ synchronized 1:1 with FAQPage JSON-LD */}
      <section className="matrix-rule matrix-surface relative z-10 py-16 lg:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 space-y-2">
            <span className="matrix-kicker font-mono text-[11px] font-medium tracking-[0.18em] uppercase">
              PRICING FAQ
            </span>
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("PRICING.FAQ.TITLE", APP_VALUES)}
            </h2>
          </div>

          <div className="space-y-3">
            {faqEntries.map((entry, idx) => (
              <details
                key={entry.question}
                open={idx < 2}
                className="matrix-hud-card group"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left font-sans text-sm font-semibold text-foreground sm:text-base [&::-webkit-details-marker]:hidden">
                  <span className="flex items-start gap-3">
                    <span
                      aria-hidden
                      className="matrix-ink mt-0.5 shrink-0 font-mono text-xs"
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span>{entry.question}</span>
                  </span>
                  <Icon
                    name="chevron-down"
                    className="text-muted-foreground h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-180"
                  />
                </summary>
                <div className="border-border/60 border-t px-5 pt-3 pb-5 pl-12 font-sans text-sm leading-relaxed text-(--wm-text-secondary)">
                  <p>{entry.answer}</p>
                  {idx === 5 && (
                    <p className="mt-2 font-mono text-xs">
                      <Link href="/refund" className="matrix-link">
                        {t("FOOTER.REFUND")} →
                      </Link>
                    </p>
                  )}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <IntegrationBanner />
    </>
  );
}
