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
  type ModelWithPublicPricing,
  type PublicPricingTier,
} from "@/lib/api/pricing";
import { getVendorTheme } from "@/lib/config/vendor-registry";
import { cn } from "@/lib/utils";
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
  selectedTier?: PublicPricingTier | "all";
  rank?: RankedModel;
  onClick: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const model = props.model;
  const resolved = resolveModelPricing(model, props.selectedTier ?? "all");
  const modality = deriveOutputModality(model);
  const isFixed =
    model.is_fixed_price ||
    resolved.unit === "usd_per_call" ||
    resolved.unit === "usd_per_image";
  const inUnit = inputPriceUnit(modality, isFixed);
  const outUnit = outputPriceUnit(modality, isFixed);
  const ctx = model.metadata?.contextWindow ?? model.metadata?.maxInputTokens;
  const released = model.release_ts;

  return (
    // Not a <button>: contains <a> and CopyButton (interactive descendants).
    <div
      role="button"
      tabIndex={0}
      onClick={props.onClick}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          props.onClick();
        }
      }}
      className="matrix-hud-card matrix-hover w-full cursor-pointer p-3.5 text-left transition-colors sm:p-4"
    >
      {/* Row 1: Vendor Icon + Model Name + Discount/Free Badge + Copy ID */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <VendorIcon vendor={model.vendor} size={18} className="shrink-0" />
          <ModelPageLink
            model={model}
            intercept
            className="truncate font-mono text-sm font-semibold text-foreground hover:text-(--mx-ink)"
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
            className="text-muted-foreground hover:text-(--mx-accent) flex size-8 shrink-0 items-center justify-center rounded-[2px] border border-border/70 transition-colors"
          />
        </div>
      </div>

      {/* Row 2: Compact metadata + Positive ZeroTrain (only when explicit) */}
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-muted-foreground">
        <span>{model.vendor}</span>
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
      <div className="border-border bg-background/70 mt-3 grid grid-cols-2 divide-x divide-border rounded-[2px] border">
        {isFixed ? (
          <div className="col-span-2 px-3 py-2">
            <div className="mb-1 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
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
            />
          </div>
        ) : (
          <>
            <div className="px-3 py-2">
              <div className="mb-1 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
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
              />
            </div>
            <div className="px-3 py-2">
              <div className="mb-1 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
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
              />
            </div>
          </>
        )}
      </div>

      {/* Row 4: Optional Cache Read & 24h Uptime (strictly omitted when unknown) */}
      {(resolved.cacheRead != null && resolved.cacheRead > 0) ||
      model.uptime_24h != null ? (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground tabular-nums">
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
    </div>
  );
}

export function ModelCardTitle(props: {
  model: PricingCatalogModel;
  interceptLink?: boolean;
}) {
  const t = useTranslations();
  const model = props.model;
  const theme = getVendorTheme(model.vendor);
  return (
    <div className="flex min-w-0 items-center gap-2">
      <VendorIcon vendor={model.vendor} size={22} />
      <ModelPageLink
        model={model}
        intercept={props.interceptLink}
        className="truncate text-lg font-medium"
      >
        {model.model_name}
      </ModelPageLink>
      <span
        className={cn(
          "shrink-0 rounded-[2px] px-1 py-0.5 font-mono text-[10px] uppercase",
          theme.tagBg,
          theme.text,
        )}
      >
        {model.type.charAt(0)}
      </span>
      {model.is_free && (
        <Icon
          name="gift"
          className="h-4 w-4 shrink-0 text-emerald-500"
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
