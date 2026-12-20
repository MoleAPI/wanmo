import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { vendorDisplayName } from "@/lib/api/pricing";
import { vendorSlug } from "@/lib/utils/base";
import { getLocale, getTranslations } from "next-intl/server";
import type { PricingCatalogModel } from "@/openapi";
import {
  loadModelDescriptions,
  resolveModelDescription,
} from "@/data/model-descriptions";
import { VendorModelCard } from "./vendor-model-card";
import { APP_VALUES } from "@/lib/config/constants";
import {
  COMPARE_PAIRS,
  compareHref,
} from "@/components/pages/navbar/models/compare/compare-pairs";

export async function VendorModelsPage(props: {
  vendor: string;
  models: PricingCatalogModel[];
}) {
  const t = await getTranslations();
  const locale = await getLocale();
  const descriptions = await loadModelDescriptions(locale);
  const target = vendorSlug(props.vendor);

  const models = props.models.filter((m) => vendorSlug(m.vendor) === target);
  // Split rather than interleave: the catalog sorts by release date, so without
  // this a dead model lands above a working one. Both stay on the page, because
  // a model page nothing links to is a model page Google never crawls.
  const live = models.filter((m) => m.online);
  const busy = models.filter((m) => !m.online);

  const display = vendorDisplayName(props.vendor);
  // Curated compare pages for this vendor's models, which otherwise only the
  // model pages and /compare reach.
  const names = new Set(models.map((m) => m.model_name));
  const pairs = COMPARE_PAIRS.filter((pair) => pair.some((n) => names.has(n)));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-20 pb-16 md:px-6">
      <div className="mb-6 flex min-w-0 flex-wrap items-center gap-3">
        <Button
          aria-label={t("NAV.MODELS")}
          variant="ghost"
          size="icon"
          nativeButton={false}
          render={<Link href="/models" />}
        >
          <Icon name="arrow-left" className="h-5 w-5" />
        </Button>
        <VendorIcon vendor={props.vendor} size={32} />
        <h1 className="min-w-0 text-xl font-semibold tracking-tight wrap-anywhere">
          {t("MODELS.VENDOR.META_TITLE", { ...APP_VALUES, vendor: display })}
        </h1>
        <span className="text-muted-foreground text-sm">
          {t("MODELS.VENDOR.N_MODELS", { count: models.length })}
        </span>
      </div>
      <p className="text-muted-foreground -mt-2 mb-6 text-sm">
        {t("MODELS.VENDOR.META_DESC", { ...APP_VALUES, vendor: display })}
      </p>

      {models.length === 0 ? (
        <p className="text-muted-foreground py-16 text-center text-sm">
          {t("MODELS.VENDOR.EMPTY")}
        </p>
      ) : (
        <>
          {live.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {live.map((model) => (
                <VendorModelCard
                  key={model.model_name}
                  model={model}
                  description={resolveModelDescription(
                    model,
                    locale,
                    descriptions,
                  )}
                />
              ))}
            </div>
          )}

          {busy.length > 0 && (
            <section className={live.length > 0 ? "mt-10" : undefined}>
              <h2 className="text-muted-foreground mb-1 text-sm font-bold">
                {t("MODELS.VENDOR.AT_CAPACITY_HEADING")}
              </h2>
              <p className="text-muted-foreground mb-4 text-sm">
                {t("MODELS.VENDOR.AT_CAPACITY_NOTE")}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {busy.map((model) => (
                  <VendorModelCard
                    key={model.model_name}
                    model={model}
                    description={resolveModelDescription(
                      model,
                      locale,
                      descriptions,
                    )}
                  />
                ))}
              </div>
            </section>
          )}

          {pairs.length > 0 && (
            <section className="mt-10">
              <h2 className="text-muted-foreground mb-3 text-sm font-bold">
                {t("MODELS.COMPARE.POPULAR")}
              </h2>
              <div className="flex flex-wrap gap-2">
                {pairs.map((pair) => (
                  <Link
                    key={pair.join("|")}
                    href={compareHref(pair)}
                    prefetch={false}
                    className="hover:bg-muted/50 rounded-md border px-3 py-1.5 font-mono text-xs transition-colors"
                  >
                    {pair[0]} vs {pair[1]}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
