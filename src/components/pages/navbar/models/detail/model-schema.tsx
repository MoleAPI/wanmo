import { localeUrl } from "@/i18n/navigation";
import { vendorDisplayName, type ModelWithPublicPricing } from "@/lib/api/pricing";
import type { PricingCatalogDetail } from "@/openapi";
import { JsonLd } from "@/lib/seo/json-ld";
import { ogBadge } from "@/lib/seo/metadata";
import {
  buildBreadcrumbListSchema,
  buildFAQPageSchema,
  buildModelSchema,
  getPublicModelPricing,
} from "@/lib/seo/structured-data";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { modelFaqItems } from "./header/model-faq-items";
import { canonicalHref, vendorHref } from "./resolve-slug";

export async function ModelSchema(props: {
  model: ModelWithPublicPricing<PricingCatalogDetail>;
  hasFreeTwin: boolean;
  // The page canonical: a :free page points at its paid sibling.
  canonical: { model_name: string; vendor: string };
  locale: Locale;
  fallbackDescription: string;
  idSlug: string;
}) {
  const model = props.model;
  const t = await getTranslations({ locale: props.locale });
  const url = localeUrl(props.locale, canonicalHref(props.canonical));
  const vendorUrl = localeUrl(props.locale, vendorHref(model.vendor));

  const description = model.description ?? props.fallbackDescription;

  const faqEntries = modelFaqItems(
    t,
    model,
    props.hasFreeTwin,
    props.locale,
  ).map((item) => ({ question: item.q, answer: item.a }));

  return (
    <>
      <JsonLd
        id={`${props.idSlug}-breadcrumb`}
        data={buildBreadcrumbListSchema([
          { name: t("NAV.HOME"), url: localeUrl(props.locale, "/") },
          { name: t("NAV.MODELS"), url: localeUrl(props.locale, "/models") },
          { name: vendorDisplayName(model.vendor), url: vendorUrl },
          { name: model.model_name, url },
        ])}
      />
      <JsonLd
        id={`${props.idSlug}-software`}
        data={buildModelSchema({
          name: model.model_name,
          url,
          image: ogBadge("model", props.locale, { model: model.model_name }),
          vendorName: vendorDisplayName(model.vendor),
          pricing: getPublicModelPricing(model),
          hasFreeTwin: props.hasFreeTwin,
          description,
        })}
      />
      <JsonLd
        id={`${props.idSlug}-faq`}
        data={buildFAQPageSchema(faqEntries)}
      />
    </>
  );
}
