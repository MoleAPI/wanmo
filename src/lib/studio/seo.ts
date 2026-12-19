import type { SeoTimestampSlug } from "@/i18n/registry";
import {
  BILINGUAL_SEO_LOCALES,
  getPageMetadata,
  isBilingualSeoLocale,
} from "@/lib/seo/metadata";
import {
  buildBreadcrumbListSchema,
  buildFAQPageSchema,
  buildWebPageSchema,
} from "@/lib/seo/structured-data";
import type { Metadata } from "next";
import type { Locale } from "next-intl";
import type { StudioMediaType } from "./demo-manifest";

/** Route, copy namespace and registry date of each public landing page. */
export const STUDIO_LANDING = {
  image: {
    href: "/ai-image",
    namespace: "STUDIO.AI_IMAGE",
    dateSlug: "page/ai-image",
  },
  video: {
    href: "/ai-video",
    namespace: "STUDIO.AI_VIDEO",
    dateSlug: "page/ai-video",
  },
} as const satisfies Record<
  StudioMediaType,
  { href: string; namespace: string; dateSlug: SeoTimestampSlug }
>;

export const STUDIO_FAQ_COUNT = 5;

type MetaText = { title: string; description: string; keywords: string };

/**
 * /ai-image and /ai-video: real copy in English and Simplified Chinese only,
 * so those two are indexed with a self canonical and each other as hreflang.
 * Every other locale renders the English page as noindex, like /enterprise.
 */
export function studioLandingMetadata(
  mediaType: StudioMediaType,
  locale: Locale,
  text: MetaText,
): Metadata {
  return getPageMetadata({
    locale,
    href: STUDIO_LANDING[mediaType].href,
    ...text,
    locales: BILINGUAL_SEO_LOCALES,
    robots: isBilingualSeoLocale(locale),
  });
}

/**
 * /create is a per-visitor workspace: never indexed, never followed, in
 * every locale, and without hreflang alternates to advertise it.
 */
export function studioCreateMetadata(locale: Locale, text: MetaText): Metadata {
  const base = getPageMetadata({
    locale,
    href: "/create",
    ...text,
    robots: false,
  });
  return {
    ...base,
    alternates: { canonical: base.alternates?.canonical },
    robots: {
      index: false,
      follow: false,
      noarchive: true,
      googleBot: { index: false, follow: false },
    },
  };
}

export type StudioFaqEntry = { question: string; answer: string };

/**
 * WebPage, BreadcrumbList and FAQPage for a landing page. The FAQ entries
 * are the array the page renders. No offer, price, rating or review: prices
 * are live catalog values, and inventing a fixed one is the thing structured
 * data must not do.
 */
export function buildStudioLandingSchemas(input: {
  locale: Locale;
  /** Locale-prefixed path, the one the page declares canonical. */
  path: string;
  homePath: string;
  homeName: string;
  name: string;
  title: string;
  description: string;
  faq: readonly StudioFaqEntry[];
  datePublished?: string;
  dateModified?: string;
}) {
  return {
    breadcrumb: buildBreadcrumbListSchema([
      { name: input.homeName, url: input.homePath },
      { name: input.name, url: input.path },
    ]),
    webPage: buildWebPageSchema({
      locale: input.locale,
      path: input.path,
      name: input.title,
      description: input.description,
      datePublished: input.datePublished,
      dateModified: input.dateModified,
    }),
    faq: buildFAQPageSchema([...input.faq]),
  };
}
