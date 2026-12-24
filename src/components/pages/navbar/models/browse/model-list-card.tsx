"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { CopyButton } from "@/components/elements/code/copy-button";
import { OwnPurposeBadge } from "@/components/elements/model/group-data-policy";
import {
  DiscountBadge,
  ZeroTrainBadge,
} from "@/components/elements/pricing/discount-badge";
import { PriceCompareCell } from "@/components/elements/pricing/price-compare-cell";
import { TierHint } from "@/components/elements/pricing/tier-hint";
import { Icon } from "@/components/ui/icon";
import {
  deriveOutputModality,
  inputPriceUnit,
  isFlatVariant,
  outputPriceUnit,
} from "@/lib/api/model-modality";
import {
  isVerifiedOfficialComparison,
  resolveModelPricing,
  vendorDisplayName,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import { hasRealVendor } from "@/lib/utils/base";
import {
  formatPct,
  formatPrice,
  formatTokenCount,
} from "@/lib/utils/format/number";
import type { PricingCatalogModel } from "@/openapi";
import { useLocale, useTranslations } from "next-intl";
import { ModelPageLink } from "./model-page-link";

export function ModelListCard(props: {
  model: ModelWithPublicPricing<PricingCatalogModel>;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const model = props.model;
  const resolved = resolveModelPricing(model);
  const modality = deriveOutputModality(model);
  const isFixed =
    model.is_fixed_price ||
    resolved.unit === "usd_per_call" ||
    resolved.unit === "usd_per_image";
  const inUnit = inputPriceUnit(modality, isFixed);
  const outUnit = outputPriceUnit(modality, isFixed);
  const ctx = model.metadata?.contextWindow ?? model.metadata?.maxInputTokens;
  const sharedDiscount =
    !isFixed &&
    resolved.input > 0 &&
    resolved.output > 0 &&
    resolved.inputDiscountPct > 0 &&
    resolved.inputDiscountPct === resolved.outputDiscountPct &&
    isVerifiedOfficialComparison(
      resolved.comparisonKind,
      resolved.comparisonSourceUrl,
    );

  return (
    <article className="border-border bg-card matrix-hover @container relative w-full rounded-lg border px-3 py-2 text-left transition-colors">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="inline-flex shrink-0"
            title={
              hasRealVendor(model.vendor)
                ? vendorDisplayName(model.vendor)
                : undefined
            }
          >
            <VendorIcon vendor={model.vendor} size={18} color />
          </span>
          <ModelPageLink
            model={model}
            className="text-foreground truncate font-mono text-sm font-semibold after:absolute after:inset-0 hover:text-(--mx-ink)"
          >
            {model.model_name}
          </ModelPageLink>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {resolved.isFree && <DiscountBadge isFree discountPct={0} />}
          <CopyButton
            text={model.model_name}
            iconSize="h-3.5 w-3.5"
            className="text-muted-foreground border-border/70 relative z-10 flex size-9 shrink-0 items-center justify-center rounded-md border transition-colors after:absolute after:-inset-1 hover:text-(--mx-accent)"
          />
        </div>
      </div>

      <div className="divide-border mt-1 grid grid-cols-2 divide-x">
        {isFixed ? (
          <div className="col-span-2">
            <div className="text-muted-foreground text-xs">
              {t("MODELS.DETAIL.PRICING")}
            </div>
            <PriceCompareCell
              value={resolved.fixed}
              original={resolved.comparisonFixed}
              comparisonKind={resolved.comparisonKind}
              sourceUrl={resolved.comparisonSourceUrl}
              unit={outUnit === "dash" ? inUnit : outUnit}
              perCall
              isFree={resolved.isFree}
              align="left"
            />
          </div>
        ) : (
          <>
            <div className="min-w-0 first:pr-2 last:pl-3">
              <div className="text-muted-foreground text-xs">
                {t("MODELS.TABLE.INPUT")}
              </div>
              <PriceCompareCell
                value={resolved.input}
                original={resolved.comparisonInput}
                comparisonKind={resolved.comparisonKind}
                sourceUrl={resolved.comparisonSourceUrl}
                unit={inUnit}
                isFree={resolved.isFree}
                usageTiered={resolved.usageTiered}
                align="left"
                sharedDiscount={sharedDiscount}
              />
            </div>
            <div className="min-w-0 first:pr-2 last:pl-3">
              <div className="text-muted-foreground text-xs">
                {t("MODELS.TABLE.OUTPUT")}
              </div>
              <PriceCompareCell
                value={resolved.output}
                original={resolved.comparisonOutput}
                comparisonKind={resolved.comparisonKind}
                sourceUrl={resolved.comparisonSourceUrl}
                unit={outUnit}
                isFree={resolved.isFree}
                align="left"
                sharedDiscount={sharedDiscount}
              />
            </div>
          </>
        )}
      </div>

      <div className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums">
        {sharedDiscount && (
          <DiscountBadge
            discountPct={resolved.inputDiscountPct}
            className="border-0 bg-transparent p-0 text-[11px]"
          />
        )}
        <TierHint model={model} />
        {resolved.cacheRead != null && resolved.cacheRead > 0 && (
          <span>
            {t("PRICING.COMPARE.CACHE_SHORT", {
              price: formatPrice(resolved.cacheRead),
            })}
          </span>
        )}
        {ctx ? (
          <span>
            {formatTokenCount(ctx, locale)} {t("MODELS.LIST.CONTEXT")}
          </span>
        ) : null}
        {model.uptime_24h != null && (
          <span>
            {t("MODELS.TABLE.UPTIME")} {formatPct(model.uptime_24h, 1)}
          </span>
        )}
        <ZeroTrainBadge policy={resolved.trainingPolicy} compact />
        <OwnPurposeBadge ownPurpose={model.own_purpose} />
        {isFlatVariant(model) && (
          <span
            className="text-muted-foreground/70 flex shrink-0 items-center"
            aria-label={t("MODELS.TABLE.FLAT_NO_PARAMS")}
            title={t("MODELS.TABLE.FLAT_NO_PARAMS")}
          >
            <Icon name="circle-help" className="h-3.5 w-3.5" />
          </span>
        )}
        <span className="ml-auto inline-flex items-center gap-0.5">
          <span className="sr-only @2xs:not-sr-only">
            {t("MODELS.VIEW_DETAILS")}
          </span>
          <Icon name="chevron-right" className="size-3" />
        </span>
      </div>
    </article>
  );
}

export function ModelCardTitle(props: {
  model: PricingCatalogModel;
  interceptLink?: boolean;
}) {
  const t = useTranslations();
  const model = props.model;
  return (
    <div className="flex min-w-0 items-center gap-2">
      <VendorIcon vendor={model.vendor} size={22} color />
      <ModelPageLink
        model={model}
        intercept={props.interceptLink}
        className="truncate text-lg font-medium"
      >
        {model.model_name}
      </ModelPageLink>
      <span className="bg-muted/40 text-muted-foreground shrink-0 rounded-sm px-1 py-0.5 text-xs">
        {model.type.charAt(0)}
      </span>
      {model.is_free && (
        <Icon
          name="gift"
          className="h-4 w-4 shrink-0 text-(--wm-ok)"
          aria-label={t("MODELS.TABLE.FREE")}
        />
      )}
      <OwnPurposeBadge ownPurpose={model.own_purpose} />
      {isFlatVariant(model) && (
        <span
          className="text-muted-foreground/70 flex shrink-0 items-center"
          aria-label={t("MODELS.TABLE.FLAT_NO_PARAMS")}
          title={t("MODELS.TABLE.FLAT_NO_PARAMS")}
        >
          <Icon name="circle-help" className="h-4 w-4" />
        </span>
      )}
    </div>
  );
}
