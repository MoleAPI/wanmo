import {
  buildBreadcrumbListSchema,
  buildFAQPageSchema,
  buildModelSchema,
  type getPublicModelPricing,
} from "@/lib/seo/structured-data";
import type { FaqItem } from "./model-seo";

export type ModelPageJsonLdInput = {
  crumbs: {
    home: { name: string; url: string };
    models: { name: string; url: string };
    vendor: { name: string; url: string };
    model: { name: string; url: string };
  };
  product: {
    name: string;
    url: string;
    image: string;
    vendorName: string;
    description: string;
    pricing: ReturnType<typeof getPublicModelPricing>;
  };
  /** The same five items the visible FAQ renders. */
  faq: readonly FaqItem[];
};

/** BreadcrumbList + optional Product with public unit rates + FAQPage. */
export function buildModelPageJsonLd(input: ModelPageJsonLdInput) {
  const c = input.crumbs;
  return {
    breadcrumb: buildBreadcrumbListSchema([
      c.home,
      c.models,
      c.vendor,
      c.model,
    ]),
    product: buildModelSchema(input.product),
    faq: buildFAQPageSchema(
      input.faq.map((item) => ({ question: item.q, answer: item.a })),
    ),
  };
}
