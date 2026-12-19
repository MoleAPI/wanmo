import { localeUrl } from "@/i18n/navigation";
import {
  modelDisplayName,
  vendorDisplayName,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import { env } from "@/lib/config/env";
import type { PricingCatalogDetail, PricingCatalogModel } from "@/openapi";
import { JsonLd } from "@/lib/seo/json-ld";
import { ogBadge } from "@/lib/seo/metadata";
import { getPublicModelPricing } from "@/lib/seo/structured-data";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { canonicalHref, vendorHref } from "./resolve-slug";
import { buildModelPageJsonLd } from "./seo/model-json-ld";
import { modelSeoFaqItems, pickSiblingModels } from "./seo/model-seo";
import { getModelDescription } from "@/data/model-descriptions";

export async function ModelSchema(props: {
  model: ModelWithPublicPricing<PricingCatalogDetail>;
  models: PricingCatalogModel[];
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
  const description = await getModelDescription(model, props.locale);

  const ld = buildModelPageJsonLd({
    crumbs: {
      home: { name: t("NAV.HOME"), url: localeUrl(props.locale, "/") },
      models: {
        name: t("NAV.MODELS"),
        url: localeUrl(props.locale, "/models"),
      },
      vendor: { name: vendorDisplayName(model.vendor), url: vendorUrl },
      model: { name: modelDisplayName(model), url },
    },
    product: {
      name: model.model_name,
      url,
      image: ogBadge("model", props.locale, { model: model.model_name }),
      vendorName: vendorDisplayName(model.vendor),
      pricing: getPublicModelPricing(model),
      description: description.text || props.fallbackDescription,
    },
    faq: modelSeoFaqItems(t, {
      model,
      siblings: pickSiblingModels(model, props.models),
      apiUrl: env.apiUrl,
      locale: props.locale,
    }),
  });

  return (
    <>
      <JsonLd id={`${props.idSlug}-breadcrumb`} data={ld.breadcrumb} />
      {ld.product && (
        <JsonLd id={`${props.idSlug}-product`} data={ld.product} />
      )}
      <JsonLd id={`${props.idSlug}-faq`} data={ld.faq} />
    </>
  );
}
