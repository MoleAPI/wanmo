import { env } from "@/lib/config/env";
import type { FaqItem } from "./types";

/**
 * One `@graph` per alternative page: FAQPage, BreadcrumbList and
 * SoftwareApplication (spec 08 section 8).
 *
 * - The FAQ entries are the array the page renders, so markup and visible
 *   text cannot drift apart.
 * - The software entity is always this product, never the competitor.
 * - No `offers`, `aggregateRating` or `review`: there is no single fixed
 *   price to state and no rating to quote, and inventing either is the one
 *   thing structured data must not do.
 * - Every URL is built from the real site origin.
 */

export type AlternativeGraphInput = {
  /** BCP 47 tag of the page, e.g. "en" or "zh-CN". */
  locale: string;
  /** Locale-prefixed path of the page, the same one it declares canonical. */
  path: string;
  /** Locale-prefixed path of the home page. */
  homePath: string;
  homeName: string;
  /** Breadcrumb name of the page. */
  name: string;
  /** Description of the product itself. */
  softwareDescription: string;
  faq: readonly FaqItem[];
};

type JsonObject = Record<string, unknown>;

export type AlternativeGraph = {
  "@context": "https://schema.org";
  "@graph": JsonObject[];
};

export function buildAlternativeGraph(
  input: AlternativeGraphInput,
): AlternativeGraph {
  const origin = env.siteOrigin;
  const abs = (path: string) =>
    `${origin}${path.startsWith("/") ? path : `/${path}`}`;
  const url = abs(input.path);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        url,
        inLanguage: input.locale,
        mainEntity: input.faq.map((entry) => ({
          "@type": "Question",
          name: entry.question,
          acceptedAnswer: { "@type": "Answer", text: entry.answer },
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: input.homeName,
            item: abs(input.homePath),
          },
          { "@type": "ListItem", position: 2, name: input.name, item: url },
        ],
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${origin}/#software`,
        name: env.appName,
        url: `${origin}/`,
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Web",
        description: input.softwareDescription,
      },
    ],
  };
}
