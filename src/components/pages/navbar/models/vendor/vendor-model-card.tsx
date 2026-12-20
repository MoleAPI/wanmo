"use client";

import { EMPTY_METADATA } from "@/lib/api/model-modality";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { OwnPurposeBadge } from "@/components/elements/model/group-data-policy";
import { Link } from "@/i18n/navigation";
import { NEW_MODEL_MS } from "@/hooks/ui/use-models-hook";
import { useState } from "react";
import type { PricingCatalogModel } from "@/openapi";
import { modelHref } from "@/lib/utils/base";
import { formatTokenCount } from "@/lib/utils/format/number";
import { CapabilityChips } from "../detail/header/capability-chips";
import { ModelPriceMetas } from "../model-price-meta";
import { useLocale, useTranslations } from "next-intl";

import type { ResolvedDescription } from "@/data/model-descriptions";

export function VendorModelCard(props: {
  model: PricingCatalogModel;
  description: ResolvedDescription;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const model = props.model;
  const ctx = model.metadata?.contextWindow ?? model.metadata?.maxInputTokens;
  const released = model.release_ts;
  const [now] = useState(() => Date.now());
  const isNew = released > 0 && now - released < NEW_MODEL_MS;
  const isDeprecated = Boolean(model.metadata?.deprecationDate);

  return (
    <Link
      href={modelHref(model.model_name, model.vendor)}
      prefetch={false}
      className="bg-card border-border flex flex-col gap-3 rounded-lg border p-4 transition-[color,background-color,border-color,translate] motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <VendorIcon vendor={model.vendor} size={18} />
          <span className="text-muted-foreground truncate text-sm">
            {model.vendor}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {!model.online && (
            <span className="rounded bg-(--wm-warn-bg) px-1.5 py-0.5 font-mono text-xs text-(--wm-warn)">
              {t("MODELS.VENDOR.AT_CAPACITY_BADGE")}
            </span>
          )}
          {model.is_free && (
            <span className="rounded bg-(--wm-ok-bg) px-1.5 py-0.5 font-mono text-xs text-(--wm-ok)">
              {t("MODELS.TABLE.FREE")}
            </span>
          )}
          <OwnPurposeBadge ownPurpose={model.own_purpose} />
          {isNew && (
            <span className="rounded bg-(--wm-warn-bg) px-1.5 py-0.5 font-mono text-xs text-(--wm-warn)">
              {t("MODELS.VENDOR.NEW")}
            </span>
          )}
          {isDeprecated && (
            <span className="text-muted-foreground bg-muted rounded px-1.5 py-0.5 font-mono text-xs">
              {t("MODELS.VENDOR.DEPRECATED")}
            </span>
          )}
        </div>
      </div>

      <div className="truncate text-base font-medium">{model.model_name}</div>

      {props.description.text && (
        <p
          lang={props.description.lang}
          className="text-muted-foreground line-clamp-2 text-sm wrap-anywhere"
        >
          {props.description.text}
        </p>
      )}

      <CapabilityChips metadata={model.metadata ?? EMPTY_METADATA} limit={4} />

      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs">
        {ctx ? (
          <span className="text-muted-foreground">
            {formatTokenCount(ctx, locale)}
          </span>
        ) : null}
        <ModelPriceMetas model={model} emphasis />
      </div>
    </Link>
  );
}
