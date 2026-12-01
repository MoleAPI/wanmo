"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { MODELS_URL_PARSERS } from "@/components/pages/navbar/models/models-url-state";
import { useTranslations } from "next-intl";
import { useQueryStates } from "nuqs";
import type { PricingCatalogModel } from "@/openapi";
import { modelPurposes, PURPOSES } from "@/lib/studio/model-purposes";

export function useMediaModelFilters(
  models: readonly PricingCatalogModel[],
  kind: "image" | "video",
) {
  const [params, setParams] = useQueryStates(MODELS_URL_PARSERS);
  const vendors = params.providers ?? params.vendor ?? [];
  const purposes = params.categories ?? [];
  return {
    models: models.filter(
      (model) =>
        (!vendors.length || vendors.includes(model.vendor)) &&
        (!purposes.length ||
          purposes.some((purpose) =>
            modelPurposes(model, kind).some((known) => known === purpose),
          )),
    ),
    vendors,
    purposes,
    setVendors: (providers: string[]) =>
      void setParams({
        providers: providers.length ? providers : null,
        vendor: null,
      }),
    setPurposes: (categories: string[]) =>
      void setParams({ categories: categories.length ? categories : null }),
  };
}

export function ModelFilters({
  models,
  kind,
  filter,
}: {
  models: readonly PricingCatalogModel[];
  kind: "image" | "video";
  filter: ReturnType<typeof useMediaModelFilters>;
}) {
  const t = useTranslations();
  const vendors = [...new Set(models.map((model) => model.vendor))];
  const purposes = PURPOSES[kind].filter(
    (purpose) =>
      models.filter((model) => modelPurposes(model, kind).includes(purpose))
        .length > 0,
  );
  const button =
    "min-h-10 rounded-lg border px-3 py-2 text-sm aria-pressed:bg-muted";
  return (
    <div className="space-y-3">
      {vendors.length > 0 && (
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label={t("MODELS.FILTER.PROVIDERS")}
        >
          <button
            type="button"
            aria-pressed={!filter.vendors.length}
            className={button}
            onClick={() => filter.setVendors([])}
          >
            {t("CHAT.FILTER_ALL")}
          </button>
          {vendors.map((vendor) => (
            <button
              key={vendor}
              type="button"
              aria-pressed={filter.vendors.includes(vendor)}
              className={`${button} inline-flex items-center gap-2`}
              onClick={() =>
                filter.setVendors(
                  filter.vendors.includes(vendor) ? [] : [vendor],
                )
              }
            >
              <VendorIcon vendor={vendor} size={18} color />
              {vendor}{" "}
              <span>
                {models.filter((model) => model.vendor === vendor).length}
              </span>
            </button>
          ))}
        </div>
      )}
      {purposes.length > 0 && (
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label={t("MODELS.FILTER.CATEGORIES")}
        >
          <button
            type="button"
            aria-pressed={!filter.purposes.length}
            className={button}
            onClick={() => filter.setPurposes([])}
          >
            {t("CHAT.FILTER_ALL")}
          </button>
          {purposes.map((purpose) => (
            <button
              key={purpose}
              type="button"
              aria-pressed={filter.purposes.includes(purpose)}
              className={button}
              onClick={() =>
                filter.setPurposes(
                  filter.purposes.includes(purpose) ? [] : [purpose],
                )
              }
            >
              {t(`STUDIO.PURPOSE.${purpose}`)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
