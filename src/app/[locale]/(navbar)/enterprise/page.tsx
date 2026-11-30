import { Enterprise } from "@/components/pages/navbar/enterprise/enterprise";
import { enterpriseModelCount } from "@/components/pages/navbar/enterprise/model-count";
import { localeUrl } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import getQueryClient from "@/lib/react-query/client";
import { queryKeys } from "@/lib/react-query/keys";
import { JsonLd } from "@/lib/seo/json-ld";
import {
  BILINGUAL_SEO_LOCALES,
  getPageMetadata,
  getSeoTimestamps,
  isBilingualSeoLocale,
  ogBadge,
} from "@/lib/seo/metadata";
import {
  buildBreadcrumbListSchema,
  buildWebPageSchema,
} from "@/lib/seo/structured-data";
import { serverLocale } from "@/lib/utils/server";
import { getCatalog } from "@/server/models/pricing/pricing.service";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

type Props = { params: Promise<{ locale: string }> };

// One catalog read per request (React cache), shared by the metadata and the
// page. A failed read is not an error page: the count drops its number and
// the price table says prices are unavailable.
const readCatalog = () => getCatalog().catch(() => null);

export async function generateMetadata(props: Props): Promise<Metadata> {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  const values = {
    ...APP_VALUES,
    ...enterpriseModelCount((await readCatalog())?.counts.models),
  };
  const base = getPageMetadata({
    locale,
    href: "/enterprise",
    title: t("ENTERPRISE.META.TITLE", values),
    description: t("ENTERPRISE.META.DESCRIPTION", values),
    keywords: t("ENTERPRISE.META.KEYWORDS", values),
    // Real copy exists in English and Simplified Chinese only. The other
    // locales render the English page, so they are noindex and get no
    // hreflang of their own.
    locales: BILINGUAL_SEO_LOCALES,
    robots: isBilingualSeoLocale(locale),
  });
  const social = {
    title: t("ENTERPRISE.META.OG_TITLE", values),
    description: t("ENTERPRISE.META.OG_DESCRIPTION"),
    images: [
      {
        url: ogBadge("hero", locale),
        alt: t("ENTERPRISE.META.OG_IMAGE_ALT", values),
        width: 1200,
        height: 630,
      },
    ],
  };
  return {
    ...base,
    openGraph: { ...base.openGraph, ...social },
    twitter: { ...base.twitter, ...social },
  };
}

export default async function EnterprisePage(props: Props) {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });

  const queryClient = getQueryClient();
  const catalog = await readCatalog();
  if (catalog) {
    queryClient.setQueryData(queryKeys.pricingCatalog(), catalog);
    queryClient.setQueryData(queryKeys.pricingCounts(), catalog.counts);
  }
  const modelCount = enterpriseModelCount(catalog?.counts.models);
  const values = { ...APP_VALUES, ...modelCount };
  const path = localeUrl(locale, "/enterprise");
  const dates = getSeoTimestamps("page/enterprise");

  return (
    <>
      <JsonLd
        id="enterprise-breadcrumb"
        data={buildBreadcrumbListSchema([
          { name: t("NAV.HOME"), url: localeUrl(locale, "/") },
          { name: t("NAV.ENTERPRISE"), url: path },
        ])}
      />
      <JsonLd
        id="enterprise-webpage"
        data={buildWebPageSchema({
          locale,
          path,
          name: t("ENTERPRISE.META.TITLE", values),
          description: t("ENTERPRISE.META.DESCRIPTION", values),
          datePublished: dates?.published,
          dateModified: dates?.modified,
        })}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <Enterprise modelCount={modelCount} />
      </HydrationBoundary>
    </>
  );
}
