"use client";

import { usePricingCatalogQuery } from "@/hooks/models/pricing-hook";
import type { TranslationKey } from "@/lib/config/constants";
import {
  estimateStudioCost,
  studioMediaType,
  type StudioCatalogModel,
  type StudioCostEstimate,
} from "@/lib/studio/studio-params";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/lib/utils/format/number";
import { useTranslations } from "next-intl";
import { PILL } from "./studio-style";

/*
 * Studio pieces every surface shares (landing pages, /create, the model
 * page panel): the catalog read and the one way a price is printed. A price
 * is always the live catalog value with its unit. While the catalog is
 * loading or does not list the model, the badge says so in words. It never
 * prints a zero for an unknown price.
 */

const FIXED_UNIT_LABEL = {
  image: "MODEL_PAGE.PER_IMAGE_UNIT",
  second: "MODEL_PAGE.PER_SECOND_UNIT",
  request: "MODEL_PAGE.PER_REQUEST_UNIT",
} as const satisfies Record<string, TranslationKey>;

export type StudioCatalogState = {
  status: "loading" | "error" | "ready";
  models: readonly StudioCatalogModel[];
};

/** The public catalog the page prefetched, the same read /enterprise uses. */
export function useStudioCatalog(): StudioCatalogState {
  const query = usePricingCatalogQuery();
  if (query.data) return { status: "ready", models: query.data.models ?? [] };
  return { status: query.isError ? "error" : "loading", models: [] };
}

/** `$0.04 / image`, `$2.00 in / $12.00 out / 1M tokens`, or words. */
export function useStudioPriceText() {
  const t = useTranslations();
  return (estimate: StudioCostEstimate): string => {
    switch (estimate.kind) {
      case "free":
        return t("STUDIO.COMMON.PRICE_FREE");
      case "fixed":
        return `${formatPrice(estimate.unitPrice)} ${t(FIXED_UNIT_LABEL[estimate.unit])}`;
      case "tokens":
        return `${t("STUDIO.COMMON.PRICE_TOKENS", {
          input: formatPrice(estimate.input),
          output: formatPrice(estimate.output),
        })} ${t("MODEL_PAGE.PER_MILLION_UNIT")}`;
      case "unknown":
        return t("STUDIO.COMMON.PRICE_UNKNOWN");
    }
  };
}

/**
 * The live unit price of one catalog model. Three honest fallbacks: reading
 * the catalog, the catalog does not list the model now, or it lists it
 * without a usable price.
 */
export function LivePrice(props: { modelId: string; className?: string }) {
  const t = useTranslations();
  const catalog = useStudioCatalog();
  const priceText = useStudioPriceText();
  const model = catalog.models.find(
    (candidate) => candidate.model_name === props.modelId,
  );

  const text =
    catalog.status !== "ready"
      ? t(
          catalog.status === "loading"
            ? "STUDIO.COMMON.PRICE_LOADING"
            : "STUDIO.COMMON.PRICE_UNKNOWN",
        )
      : !model || !model.online
        ? t("STUDIO.COMMON.NOT_LISTED")
        : priceText(estimateStudioCost(model));
  const priced =
    catalog.status === "ready" &&
    !!model?.online &&
    estimateStudioCost(model).kind !== "unknown";

  return (
    <span
      data-price={priced ? "live" : "pending"}
      aria-busy={catalog.status === "loading"}
      className={cn(
        "inline-flex min-h-6 items-center font-mono text-sm tabular-nums",
        priced ? "text-foreground font-semibold" : "text-muted-foreground",
        props.className,
      )}
    >
      {text}
    </span>
  );
}

/** `16:9` · `720p` · `8s` as compact tags. */
export function ParamPills(props: { pills: readonly string[] }) {
  return (
    <>
      {props.pills.map((pill) => (
        <span key={pill} className={PILL}>
          {pill}
        </span>
      ))}
    </>
  );
}

export function CatalogBillingUnits({
  mediaType,
}: {
  mediaType: "image" | "video";
}) {
  const t = useTranslations();
  const catalog = useStudioCatalog();
  const units = [
    ...new Set(
      catalog.models
        .filter((model) => model.online && studioMediaType(model) === mediaType)
        .flatMap((model) => {
          const cost = estimateStudioCost(model);
          return cost.kind === "tokens"
            ? ["tokens" as const]
            : cost.kind === "fixed"
              ? [cost.unit]
              : [];
        }),
    ),
  ];
  return (
    <ul className="mt-6 flex flex-wrap gap-3">
      {units.map((unit) => (
        <li
          key={unit}
          className="bg-card rounded-lg border px-5 py-4 text-sm font-medium"
        >
          {t(
            unit === "tokens"
              ? "STUDIO.LANDING.UNIT_TOKENS_TITLE"
              : FIXED_UNIT_LABEL[unit],
          )}
        </li>
      ))}
    </ul>
  );
}
