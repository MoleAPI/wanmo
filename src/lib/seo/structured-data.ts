import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import {
  getDefaultPublicOffer,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import { hasLocale, type Locale } from "next-intl";
import { env } from "@/lib/config/env";
import { dayjs } from "@/lib/utils/format/date";
import { formatUsdAmount, roundUsd } from "@/lib/utils/format/number";
import type {
  AboutPage,
  Article,
  BreadcrumbList,
  CollectionPage,
  ContactPage,
  Dataset,
  FAQPage,
  HowTo,
  Offer,
  Organization,
  SoftwareApplication,
  WebPage,
  WebSite,
  WithContext,
} from "schema-dts";

function abs(path: string): string {
  return `${env.siteOrigin}${path.startsWith("/") ? path : `/${path}`}`;
}

export function buildOrganizationSchema(): WithContext<Organization> {
  // Every official profile, so search engines tie them to one entity.
  const sameAs = [
    env.githubUrl,
    env.twitterUrl,
    env.discordUrl,
    env.redditUrl,
    env.youtubeUrl,
    env.telegramUrl,
    env.instagramUrl,
    env.trustpilotUrl,
  ].filter((v): v is string => Boolean(v));

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": abs("/#organization"),
    name: env.appName,
    url: env.siteOrigin,
    ...(env.legalName && { legalName: env.legalName }),
    ...(env.legalAddress.trim() && { address: env.legalAddress }),
    ...(env.legalIncorpDate && { foundingDate: env.legalIncorpDate }),
    ...(env.legalRegNo && {
      identifier: {
        "@type": "PropertyValue",
        propertyID: "Company registration number",
        value: env.legalRegNo,
      },
    }),
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: env.supportEmail,
    },
    logo: { "@type": "ImageObject", url: abs("/images/logo/logo.png") },
    ...(sameAs.length && { sameAs }),
  };
}

export function buildWebSiteSchema(locale: string): WithContext<WebSite> {
  const modelLocale = hasLocale(routing.locales, locale)
    ? locale
    : routing.defaultLocale;
  // schema-dts does not model Google's "query-input" shorthand.
  const searchAction = {
    "@type": "SearchAction" as const,
    target: {
      "@type": "EntryPoint" as const,
      urlTemplate: `${abs(getPathname({ locale: modelLocale, href: "/models" }))}?q={search_term_string}`,
    },
    "query-input": "required name=search_term_string",
  };
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: env.appName,
    url: `${env.siteOrigin}/${locale}`,
    inLanguage: locale,
    potentialAction: searchAction,
  };
}

export function buildAboutPageSchema(locale: Locale): WithContext<AboutPage> {
  return {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    url: abs(getPathname({ locale, href: "/impressum" })),
    inLanguage: locale,
    about: { "@id": abs("/#organization") },
  };
}

export function buildContactPageSchema(
  locale: Locale,
): WithContext<ContactPage> {
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    url: abs(getPathname({ locale, href: "/contact" })),
    inLanguage: locale,
    mainEntity: { "@id": abs("/#organization") },
  };
}

type SoftwareApplicationInput = {
  locale: Locale;
  description: string;
};

// The platform itself. Google requires offers or a rating; the free tier is a
// real zero-price offer.
export function buildSoftwareApplicationSchema(
  input: SoftwareApplicationInput,
): WithContext<SoftwareApplication> {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: env.appName,
    url: `${env.siteOrigin}/${input.locale}`,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Web, Linux, macOS, Windows",
    description: input.description,
    offers: [
      {
        "@type": "Offer",
        name: "Free tier (:free)",
        price: 0,
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
      },
      {
        "@type": "Offer",
        name: "Pay-As-You-Go",
        url: abs(getPathname({ locale: input.locale, href: "/pricing" })),
        priceSpecification: {
          "@type": "PriceSpecification",
          priceCurrency: "USD",
          description: "Usage-based pricing varies by model.",
        },
      },
    ],
    publisher: buildOrganizationSchema(),
  };
}

// First-party measurements (model authenticity tests), the kind of data AI
// answers and dataset search cite.
export function buildDatasetSchema(input: {
  name: string;
  description: string;
  url: string;
  keywords: string;
}): WithContext<Dataset> {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: input.name,
    description: input.description,
    url: abs(input.url),
    keywords: input.keywords,
    isAccessibleForFree: true,
    creator: buildOrganizationSchema(),
    license: "https://creativecommons.org/licenses/by/4.0/",
  };
}

// A plain marketing page. Only what the page itself shows: no offer, price
// range, rating or certification rides along.
export function buildWebPageSchema(input: {
  locale: Locale;
  /** Locale-prefixed path, the same one the page declares as canonical. */
  path: string;
  name: string;
  description: string;
  datePublished?: string;
  dateModified?: string;
}): WithContext<WebPage> {
  const url = abs(input.path);
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": url,
    url,
    name: input.name,
    description: input.description,
    inLanguage: input.locale,
    isPartOf: { "@type": "WebSite", name: env.appName, url: env.siteOrigin },
    publisher: { "@id": abs("/#organization") },
    ...(input.datePublished && { datePublished: input.datePublished }),
    ...(input.dateModified && { dateModified: input.dateModified }),
  };
}

export type BreadcrumbItem = {
  name: string;
  url?: string;
};

export function buildBreadcrumbListSchema(
  items: BreadcrumbItem[],
): WithContext<BreadcrumbList> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem" as const,
      position: index + 1,
      name: item.name,
      ...(item.url && { item: abs(item.url) }),
    })),
  };
}

export type FAQEntry = {
  question: string;
  answer: string;
};

export function buildFAQPageSchema(entries: FAQEntry[]): WithContext<FAQPage> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: entries.map((e) => ({
      "@type": "Question" as const,
      name: e.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: e.answer,
      },
    })),
  };
}

type CollectionItem = {
  name: string;
  url: string;
  description?: string;
};

type CollectionPageInput = {
  name: string;
  description: string;
  url: string;
  items: CollectionItem[];
  ranked?: boolean;
};

export function buildCollectionPageSchema(
  input: CollectionPageInput,
): WithContext<CollectionPage> {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: abs(input.url),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: input.items.length,
      ...(input.ranked && {
        itemListOrder: "https://schema.org/ItemListOrderDescending",
      }),
      itemListElement: input.items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        url: abs(item.url),
        ...(item.description && { description: item.description }),
      })),
    },
  };
}

type ArticleInput = {
  headline: string;
  description: string;
  url: string;
  image?: string;
  datePublished?: string;
  dateModified?: string;
  author?: string | { name: string; type: "Person" | "Organization" };
  locale: string;
  kind?: "Article" | "BlogPosting" | "TechArticle";
};

function authorEntity(name: string): Organization {
  const sameAs = [env.githubUrl, env.twitterUrl, env.discordUrl].filter(
    (v): v is string => Boolean(v),
  );
  return {
    "@type": "Organization",
    name,
    url: env.siteOrigin,
    ...(sameAs.length && { sameAs }),
  };
}

export function buildArticleSchema(input: ArticleInput): WithContext<Article> {
  return {
    "@context": "https://schema.org",
    "@type": input.kind ?? "Article",
    headline: input.headline,
    description: input.description,
    url: abs(input.url),
    mainEntityOfPage: abs(input.url),
    inLanguage: input.locale,
    ...(input.image && { image: abs(input.image) }),
    ...(input.datePublished && {
      datePublished: dayjs(input.datePublished).toISOString(),
    }),
    ...(input.dateModified && {
      dateModified: dayjs(input.dateModified).toISOString(),
    }),
    ...(input.author && {
      author:
        typeof input.author === "string"
          ? // "{appName} team" is us; any other byline is a person.
            input.author.includes(env.appName)
            ? authorEntity(input.author)
            : { "@type": "Person", name: input.author }
          : input.author.type === "Organization"
            ? authorEntity(input.author.name)
            : { "@type": "Person", name: input.author.name },
    }),
    publisher: buildOrganizationSchema(),
  };
}

type ModelPrices = {
  input_price?: number;
  output_price?: number;
  fixed_price?: number;
};

type PublicModelPricing = ModelWithPublicPricing<
  ModelPrices & {
    is_free: boolean;
    is_fixed_price: boolean;
    is_tiered?: boolean;
    grid_pricing?: unknown;
    type?: string;
    price_updated_at?: string | number;
  }
>;

function validPrice(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

// Read only the public amounts. Never copy routing groups or policy metadata.
export function getPublicModelPricing(model: PublicModelPricing) {
  const offer = getDefaultPublicOffer(model);
  const updated = offer?.price_updated_at ?? model.price_updated_at;
  const date = updated == null ? null : dayjs(updated);
  const timestamp = date?.isValid() ? date.toISOString() : undefined;
  if (model.is_free) return { kind: "free" as const, updated: timestamp };

  if (model.grid_pricing || model.is_tiered) {
    return { kind: "variable" as const, updated: timestamp };
  }
  const fixed = offer ? offer.rates.fixed : model.fixed_price;
  if (
    offer
      ? offer.unit !== "usd_per_million_tokens" || fixed !== undefined
      : model.is_fixed_price || (fixed ?? 0) > 0
  ) {
    return {
      kind: "fixed" as const,
      price:
        validPrice(fixed) && (offer || fixed > 0) ? roundUsd(fixed) : undefined,
      unit: (offer ? offer.unit === "usd_per_image" : model.type === "image")
        ? ("image" as const)
        : ("request" as const),
      updated: timestamp,
    };
  }
  const input = offer ? offer.rates.input : model.input_price;
  const output = offer ? offer.rates.output : model.output_price;
  const hasTokenPrice = offer || (input ?? 0) > 0 || (output ?? 0) > 0;
  return {
    kind: "tokens" as const,
    input: hasTokenPrice && validPrice(input) ? roundUsd(input) : undefined,
    output: hasTokenPrice && validPrice(output) ? roundUsd(output) : undefined,
    updated: timestamp,
  };
}

export function formatPublicModelPricing(model: PublicModelPricing) {
  const pricing = getPublicModelPricing(model);
  let rate = "See model page for usage rates";
  if (pricing.kind === "free") rate = "Free ($0)";
  if (pricing.kind === "fixed" && pricing.price != null)
    rate = `$${formatUsdAmount(pricing.price)} per ${pricing.unit}`;
  if (pricing.kind === "tokens") {
    const amounts = [
      pricing.input != null ? `$${formatUsdAmount(pricing.input)} input` : "",
      pricing.output != null
        ? `$${formatUsdAmount(pricing.output)} output`
        : "",
    ].filter(Boolean);
    if (amounts.length) rate = `${amounts.join(" / ")} per 1M tokens`;
  }
  return pricing.updated ? `${rate}; price updated ${pricing.updated}` : rate;
}

type ModelSchemaInput = {
  name: string;
  description: string;
  url: string;
  image: string;
  vendorName: string;
  pricing: ReturnType<typeof getPublicModelPricing>;
  hasFreeTwin: boolean;
};

function perMillionTokens(price: number, name: string): Offer {
  return {
    "@type": "Offer",
    name,
    price,
    priceCurrency: "USD",
    availability: "https://schema.org/InStock",
    seller: { "@type": "Organization", name: env.appName },
    priceSpecification: {
      "@type": "UnitPriceSpecification",
      price,
      priceCurrency: "USD",
      referenceQuantity: {
        "@type": "QuantitativeValue",
        value: 1000000,
        unitText: "tokens",
      },
    },
  };
}

// A model is software made by its vendor and sold through us per million tokens.
// Product markup made Google validate model pages as merchant listings
// (shipping, returns), which an API can never satisfy.
export function buildModelSchema(
  input: ModelSchemaInput,
): WithContext<SoftwareApplication> {
  const pricing = input.pricing;
  const offers: Offer[] = [];
  if (pricing.kind === "free" || input.hasFreeTwin) {
    offers.push(perMillionTokens(0, "Free tier (:free)"));
  }
  if (pricing.kind === "tokens") {
    if (pricing.input != null)
      offers.push(perMillionTokens(pricing.input, "Input tokens"));
    if (pricing.output != null)
      offers.push(perMillionTokens(pricing.output, "Output tokens"));
  }

  if (pricing.kind === "fixed" || pricing.kind === "variable") {
    const price = pricing.kind === "fixed" ? pricing.price : undefined;
    const unit = pricing.kind === "fixed" ? pricing.unit : undefined;
    offers.push({
      "@type": "Offer",
      name: "Pay-As-You-Go",
      url: abs(input.url),
      seller: { "@id": abs("/#organization") },
      priceSpecification: {
        "@type": "PriceSpecification",
        priceCurrency: "USD",
        ...(price != null
          ? { price, name: unit === "image" ? "Per image" : "Per request" }
          : {
              description:
                "Rates vary with the request. See the model page for pricing.",
            }),
      },
    });
  }

  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: input.name,
    description: input.description,
    url: abs(input.url),
    image: abs(input.image),
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any (HTTP API)",
    author: { "@type": "Organization", name: input.vendorName },
    ...(offers.length && { offers }),
  };
}

export type HowToStepInput = {
  name: string;
  text: string;
};

export function buildHowToSchema(
  name: string,
  description: string,
  url: string,
  steps: HowToStepInput[],
): WithContext<HowTo> {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name,
    description,
    url: abs(url),
    step: steps.map((step, i) => ({
      "@type": "HowToStep" as const,
      position: i + 1,
      name: step.name,
      text: step.text,
    })),
  };
}
