import { AlternativePage } from "@/components/pages/navbar/alternatives/alternative-page";
import { localeUrl } from "@/i18n/navigation";
import { buildAlternativeGraph } from "@/lib/alternatives/json-ld";
import {
  alternativeTitle,
  altLocale,
  getAlternativePage,
} from "@/lib/alternatives/pages";
import { alternativeUi } from "@/lib/alternatives/ui";
import getQueryClient from "@/lib/react-query/client";
import { queryKeys } from "@/lib/react-query/keys";
import { JsonLd } from "@/lib/seo/json-ld";
import {
  BILINGUAL_SEO_LOCALES,
  getPageMetadata,
  isBilingualSeoLocale,
  notFoundMetadata,
} from "@/lib/seo/metadata";
import { dayjs } from "@/lib/utils/format/date";
import { serverLocale } from "@/lib/utils/server";
import { getCatalog } from "@/server/models/pricing/pricing.service";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const entry = getAlternativePage((await props.params).slug);
  if (!entry) return notFoundMetadata();
  const locale = await serverLocale(props);
  const content = entry.content(altLocale(locale));
  const title = alternativeTitle(content);
  const base = getPageMetadata({
    locale,
    href: { pathname: "/alternatives/[slug]", params: { slug: entry.slug } },
    title,
    description: content.description,
    keywords: [content.breadcrumb, content.competitor].join(", "),
    // Real copy exists in English and Simplified Chinese only. Every other
    // locale renders the English page, so it is noindex with no hreflang.
    locales: BILINGUAL_SEO_LOCALES,
    robots: isBilingualSeoLocale(locale),
  });
  // The title is the H1 plus the brand, exactly: getPageMetadata would drop
  // the brand from the one title that runs past its length limit.
  return {
    ...base,
    title: { absolute: title },
    openGraph: { ...base.openGraph, title },
    twitter: { ...base.twitter, title },
  };
}

export default async function AlternativeRoute(props: Props) {
  const entry = getAlternativePage((await props.params).slug);
  if (!entry) notFound();
  const locale = await serverLocale(props);
  const language = altLocale(locale);
  const content = entry.content(language);
  const ui = alternativeUi(language);

  // The price section reads this same snapshot in the browser, so the server
  // render and hydration compute from identical data. A failed read is not an
  // error page: the section shows its loading and error states instead.
  const queryClient = getQueryClient();
  const catalog = await getCatalog().catch(() => null);
  if (catalog) queryClient.setQueryData(queryKeys.pricingCatalog(), catalog);

  return (
    <>
      <JsonLd
        id={`${entry.slug}-graph`}
        data={buildAlternativeGraph({
          locale,
          path: localeUrl(locale, {
            pathname: "/alternatives/[slug]",
            params: { slug: entry.slug },
          }),
          homePath: localeUrl(locale, "/"),
          homeName: ui.home,
          name: content.breadcrumb,
          softwareDescription: ui.softwareDescription,
          faq: content.faq,
        })}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <AlternativePage
          entry={entry}
          locale={locale}
          renderedAt={dayjs().valueOf()}
        />
      </HydrationBoundary>
    </>
  );
}
