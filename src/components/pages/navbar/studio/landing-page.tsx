import { highlightCode } from "@/components/elements/code/code-block";
import { localeUrl } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { getRequestSiteOrigin } from "@/lib/config/request-origin";
import getQueryClient from "@/lib/react-query/client";
import { queryKeys } from "@/lib/react-query/keys";
import { JsonLd } from "@/lib/seo/json-ld";
import { getSeoTimestamps } from "@/lib/seo/metadata";
import { studioLocale, type StudioMediaType } from "@/lib/studio/demo-manifest";
import { landingSnippets } from "@/lib/studio/landing-data";
import {
  buildStudioLandingSchemas,
  STUDIO_LANDING,
  studioLandingMetadata,
} from "@/lib/studio/seo";
import { serverLocale } from "@/lib/utils/server";
import { getCatalog } from "@/server/models/pricing/pricing.service";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LANDING_KEYS, studioFaqItems } from "./landing-copy";
import { StudioLanding } from "./studio-landing";

type Props = { params: Promise<{ locale: string }> };

/** Shared by the /ai-image and /ai-video route files. */
export async function studioLandingPageMetadata(
  mediaType: StudioMediaType,
  props: Props,
): Promise<Metadata> {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  const keys = LANDING_KEYS[mediaType];
  return studioLandingMetadata(mediaType, locale, {
    title: t(keys.title, APP_VALUES),
    description: t(keys.description, APP_VALUES),
    keywords: t(keys.keywords, APP_VALUES),
  });
}

export async function StudioLandingPage(
  props: Props & { mediaType: StudioMediaType },
) {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  const landing = STUDIO_LANDING[props.mediaType];
  const keys = LANDING_KEYS[props.mediaType];
  const language = studioLocale(locale);

  // Cards, the model selector and the model links read this same snapshot
  // in the browser, so the server render and hydration agree. A failed read
  // is not an error page: prices show their loading words and the selector
  // stays disabled until the browser's own read lands.
  const queryClient = getQueryClient();
  const catalog = await getCatalog().catch(() => null);
  if (catalog) queryClient.setQueryData(queryKeys.pricingCatalog(), catalog);

  // The request's own origin, resolved here and handed down as finished
  // strings: no client code computes an origin (#418).
  const { endpoint, snippets } = landingSnippets({
    mediaType: props.mediaType,
    locale: language,
    siteOrigin: await getRequestSiteOrigin(),
  });
  const tabs = await Promise.all(
    snippets.map(async (snippet) => ({
      id: snippet.id,
      label: snippet.label,
      code: snippet.code,
      html: await highlightCode(snippet.code, snippet.lang),
    })),
  );

  const dates = getSeoTimestamps(landing.dateSlug);
  const schemas = buildStudioLandingSchemas({
    locale,
    path: localeUrl(locale, landing.href),
    homePath: localeUrl(locale, "/"),
    homeName: t("NAV.HOME"),
    name: t(keys.breadcrumb),
    title: t(keys.title, APP_VALUES),
    description: t(keys.description, APP_VALUES),
    faq: studioFaqItems(t, props.mediaType).map((entry) => ({
      question: entry.question,
      answer: entry.answer,
    })),
    datePublished: dates?.published,
    dateModified: dates?.modified,
  });

  return (
    <>
      <JsonLd id={`${props.mediaType}-breadcrumb`} data={schemas.breadcrumb} />
      <JsonLd id={`${props.mediaType}-webpage`} data={schemas.webPage} />
      <JsonLd id={`${props.mediaType}-faq`} data={schemas.faq} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <StudioLanding
          mediaType={props.mediaType}
          locale={language}
          snippets={tabs}
          endpoint={endpoint}
        />
      </HydrationBoundary>
    </>
  );
}
