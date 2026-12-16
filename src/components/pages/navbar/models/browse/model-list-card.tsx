"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { CopyButton } from "@/components/elements/code/copy-button";
import { OwnPurposeBadge } from "@/components/elements/model/group-data-policy";
import {
  DiscountBadge,
  ZeroTrainBadge,
} from "@/components/elements/pricing/discount-badge";
import { PriceCompareCell } from "@/components/elements/pricing/price-compare-cell";
import { Icon } from "@/components/ui/icon";
import {
  deriveOutputModality,
  inputPriceUnit,
  isFlatVariant,
  outputPriceUnit,
} from "@/lib/api/model-modality";
import {
  resolveModelPricing,
  startingRatioValue,
  vendorDisplayName,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import { hasRealVendor } from "@/lib/utils/base";
import { formatMsDate } from "@/lib/utils/format/date";
import {
  formatPct,
  formatPrice,
  formatTokenCount,
  formatTokens,
} from "@/lib/utils/format/number";
import type { PricingCatalogModel, RankedModel } from "@/openapi";
import { useLocale, useTranslations } from "next-intl";
import { ModelPageLink } from "./model-page-link";

export function ModelListCard(props: {
  model: ModelWithPublicPricing<PricingCatalogModel>;
  rank?: RankedModel;
  /** Reserve the fixed "Save X%" slot after each price (spec v2.3 §6.8). */
  badgeSlot?: boolean;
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
  const released = model.release_ts;
  const startRatio = startingRatioValue(
    resolved.ratio,
    resolved.offerCount,
    resolved.isFree,
  );

  return (
    <article className="border-border bg-card matrix-hover relative w-full rounded-lg border p-3.5 text-left transition-colors sm:p-4">
      {/* Row 1: Vendor Icon + Model Name + Discount/Free Badge + Copy ID */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <VendorIcon
            vendor={model.vendor}
            size={18}
            color
            className="shrink-0"
          />
          <ModelPageLink
            model={model}
            className="text-foreground truncate font-mono text-sm font-semibold after:absolute after:inset-0 hover:text-(--mx-ink)"
          >
            {model.model_name}
          </ModelPageLink>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <DiscountBadge
            isFree={resolved.isFree}
            discountPct={resolved.discountPct}
          />
          <CopyButton
            text={model.model_name}
            iconSize="h-3.5 w-3.5"
            className="text-muted-foreground border-border/70 relative z-10 flex size-8 shrink-0 items-center justify-center rounded-md border transition-colors hover:text-(--mx-accent)"
          />
        </div>
      </div>

      {/* Row 2: Compact metadata + Positive ZeroTrain (only when explicit) */}
      <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-sm">
        {hasRealVendor(model.vendor) && (
          <span className="text-foreground font-sans font-medium">
            {vendorDisplayName(model.vendor)}
          </span>
        )}
        {ctx ? (
          <>
            <span>·</span>
            <span>
              {formatTokenCount(ctx, locale)} {t("MODELS.LIST.CONTEXT")}
            </span>
          </>
        ) : null}
        {released > 0 && (
          <>
            <span>·</span>
            <span>{formatMsDate(released)}</span>
          </>
        )}
        {props.rank && (
          <>
            <span>·</span>
            <span>
              {formatTokens(props.rank.total_tokens, locale)}{" "}
              {t("MODELS.LIST.TOKENS")}
            </span>
          </>
        )}
        {startRatio && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-(--mx-soft) px-1.5 py-0.5 font-mono text-xs text-(--mx-accent) tabular-nums">
            <Icon name="layers" className="size-3 shrink-0" />
            {t("MODELS.PRICE.FROM_RATIO", { ratio: startRatio })}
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
      </div>

      {/* Row 3: 2-Column Equal-Width Price Box (zero horizontal overflow at 375px) */}
      <div className="border-border bg-background/70 divide-border mt-3 grid grid-cols-2 divide-x rounded-md border">
        {isFixed ? (
          <div className="col-span-2 px-3 py-2">
            <div className="text-muted-foreground mb-1 text-xs">
              {t("MODELS.DETAIL.PRICING")}
            </div>
            <PriceCompareCell
              value={resolved.fixed}
              original={resolved.comparisonFixed}
              comparisonKind={resolved.comparisonKind}
              sourceUrl={resolved.comparisonSourceUrl}
              checkedAt={resolved.comparisonCheckedAt}
              unit={outUnit === "dash" ? inUnit : outUnit}
              perCall
              isFree={resolved.isFree}
              align="left"
              badgeSlot={props.badgeSlot}
            />
          </div>
        ) : (
          <>
            <div className="px-3 py-2">
              <div className="text-muted-foreground mb-1 text-xs">
                {t("MODELS.TABLE.INPUT")}
              </div>
              <PriceCompareCell
                value={resolved.input}
                original={resolved.comparisonInput}
                comparisonKind={resolved.comparisonKind}
                sourceUrl={resolved.comparisonSourceUrl}
                checkedAt={resolved.comparisonCheckedAt}
                unit={inUnit}
                isFree={resolved.isFree}
                align="left"
                badgeSlot={props.badgeSlot}
              />
            </div>
            <div className="px-3 py-2">
              <div className="text-muted-foreground mb-1 text-xs">
                {t("MODELS.TABLE.OUTPUT")}
              </div>
              <PriceCompareCell
                value={resolved.output}
                original={resolved.comparisonOutput}
                comparisonKind={resolved.comparisonKind}
                sourceUrl={resolved.comparisonSourceUrl}
                checkedAt={resolved.comparisonCheckedAt}
                unit={outUnit}
                isFree={resolved.isFree}
                align="left"
                badgeSlot={props.badgeSlot}
              />
            </div>
          </>
        )}
      </div>

      {/* Row 4: Optional Cache Read & 24h Uptime (strictly omitted when unknown) */}
      {(resolved.cacheRead != null && resolved.cacheRead > 0) ||
      model.uptime_24h != null ? (
        <div className="text-muted-foreground mt-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-sm tabular-nums">
          {resolved.cacheRead != null && resolved.cacheRead > 0 ? (
            <span>
              {t("PRICING.COMPARE.CACHE_SHORT", {
                price: formatPrice(resolved.cacheRead),
              })}
            </span>
          ) : (
            <span />
          )}
          {model.uptime_24h != null && (
            <span>
              {t("MODELS.TABLE.UPTIME")}{" "}
              <span className="text-foreground">
                {formatPct(model.uptime_24h, 1)}
              </span>
            </span>
          )}
        </div>
      ) : null}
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
