"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { CopyButton } from "@/components/elements/code/copy-button";
import { OwnPurposeBadge } from "@/components/elements/model/group-data-policy";
import {
  DiscountBadge,
  ZeroTrainBadge,
} from "@/components/elements/pricing/discount-badge";
import { PriceCompareCell } from "@/components/elements/pricing/price-compare-cell";
import { DataTableColumnHeader } from "@/components/elements/table/data-table-column-header";
import { Icon } from "@/components/ui/icon";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
import type { TableFeats } from "@/lib/config/table-features";
import { hasRealVendor } from "@/lib/utils/base";
import { formatMsDate } from "@/lib/utils/format/date";
import {
  formatLatency,
  formatPct,
  formatPrice,
  formatTokenCount,
  formatTokens,
} from "@/lib/utils/format/number";
import type { PricingCatalogModel, RankedModel } from "@/openapi";
import type { ColumnDef } from "@tanstack/react-table";
import { ModelPageLink } from "./model-page-link";
import { ModelRowActions } from "./model-row-actions";

function RateCell(props: { value: number | null | undefined }) {
  if (props.value == null) {
    return <span className="text-muted-foreground">-</span>;
  }
  const tone =
    props.value >= 99
      ? "text-(--wm-ok)"
      : props.value >= 90
        ? "text-(--wm-warn)"
        : "text-(--wm-down)";
  return <span className={tone}>{formatPct(props.value, 1)}</span>;
}

export function ModelNameCell(props: {
  model: ModelWithPublicPricing<PricingCatalogModel>;
  freeLabel?: string;
  flatNoParamsLabel: string;
  fromRatioLabel?: (ratio: string) => string;
  interceptLink?: boolean;
}) {
  const m = props.model;
  const resolved = resolveModelPricing(m);
  const startRatio = startingRatioValue(
    resolved.ratio,
    resolved.offerCount,
    resolved.isFree,
  );

  // Vendor colour mark + name on every row (spec v2.3 §6.9), the name on a
  // second line so the id keeps its width.
  return (
    <span className="group/mc flex min-w-0 items-center gap-2">
      <VendorIcon vendor={m.vendor} size={20} color className="shrink-0" />
      <span className="flex min-w-0 flex-col">
        <span className="flex min-w-0 items-center gap-1.5">
          <ModelPageLink
            model={m}
            intercept={props.interceptLink}
            className="max-w-52 truncate font-mono text-xs lg:max-w-64 lg:text-sm"
          >
            {m.model_name}
          </ModelPageLink>
          <CopyButton
            text={m.model_name}
            iconSize="h-3 w-3"
            className="text-muted-foreground flex size-5 shrink-0 items-center justify-center rounded-md opacity-60 transition-opacity group-hover/mc:opacity-100 hover:text-(--mx-accent)"
          />
          {m.is_free && <DiscountBadge isFree discountPct={0} compact />}
          <ZeroTrainBadge policy={resolved.trainingPolicy} compact />
          <OwnPurposeBadge ownPurpose={m.own_purpose} />
          {isFlatVariant(m) && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <span className="text-muted-foreground/70 hover:text-muted-foreground flex shrink-0 items-center" />
                }
              >
                <Icon name="circle-help" className="h-3.5 w-3.5" />
              </TooltipTrigger>
              <TooltipContent className="max-w-60 text-xs">
                {props.flatNoParamsLabel}
              </TooltipContent>
            </Tooltip>
          )}
        </span>
        {(hasRealVendor(m.vendor) || (startRatio && props.fromRatioLabel)) && (
          <span className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs">
            {hasRealVendor(m.vendor) && (
              <span className="truncate">{vendorDisplayName(m.vendor)}</span>
            )}
            {startRatio && props.fromRatioLabel && (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-(--mx-soft) px-1 py-0.25 font-mono text-xs text-(--mx-accent) tabular-nums">
                <Icon name="layers" className="size-3 shrink-0" />
                {props.fromRatioLabel(startRatio)}
              </span>
            )}
          </span>
        )}
      </span>
    </span>
  );
}

export function buildModelColumns(opts: {
  rankMap: Map<string, RankedModel>;
  offLabel?: (pct: number) => string;
  freeLabel: string;
  flatNoParamsLabel: string;
  fromRatioLabel?: (ratio: string) => string;
  /** Some model in the catalog has a verified comparison: reserve the badge
   *  slot in every price cell (spec v2.3 §6.8). */
  badgeSlot?: boolean;
}): ColumnDef<TableFeats, ModelWithPublicPricing<PricingCatalogModel>>[] {
  const rankTokens = (m: PricingCatalogModel) =>
    opts.rankMap.get(m.model_name)?.total_tokens ?? 0;
  const ctxOf = (m: PricingCatalogModel) =>
    m.metadata?.contextWindow ?? m.metadata?.maxInputTokens ?? 0;

  return [
    {
      id: "name",
      accessorFn: (m) => m.model_name,
      enableSorting: true,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="MODELS.TABLE.MODEL" />
      ),
      meta: { headerClassName: "min-w-[220px] max-w-[320px]" },
      cell: ({ row }) => (
        <ModelNameCell
          model={row.original}
          freeLabel={opts.freeLabel}
          flatNoParamsLabel={opts.flatNoParamsLabel}
          fromRatioLabel={opts.fromRatioLabel}
          interceptLink
        />
      ),
    },
    {
      id: "topWeekly",
      accessorFn: rankTokens,
      enableSorting: true,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="MODELS.TABLE.WEEKLY_TOKENS"
          className="justify-end"
        />
      ),
      meta: {
        headerClassName: "text-right",
        cellClassName: "text-right text-muted-foreground tabular-nums",
      },
      cell: ({ row }) => {
        const v = rankTokens(row.original);
        return v > 0 ? formatTokens(v) : "-";
      },
    },
    {
      id: "input",
      accessorFn: (m) => {
        const r = resolveModelPricing(m);
        return r.fixed > 0 ? r.fixed : r.input;
      },
      enableSorting: true,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="MODELS.TABLE.INPUT"
          className="justify-end"
        />
      ),
      meta: { headerClassName: "text-right", cellClassName: "text-right" },
      cell: ({ row }) => {
        const m = row.original;
        const r = resolveModelPricing(m);
        const modality = deriveOutputModality(m);
        const isFixed =
          m.is_fixed_price ||
          r.unit === "usd_per_call" ||
          r.unit === "usd_per_image";
        const onOutput = modality === "image" || modality === "video";
        const val = isFixed ? (onOutput ? 0 : r.fixed) : r.input;
        const orig = isFixed
          ? onOutput
            ? null
            : r.comparisonFixed
          : r.comparisonInput;
        return (
          <PriceCompareCell
            value={val}
            original={orig}
            comparisonKind={r.comparisonKind}
            sourceUrl={r.comparisonSourceUrl}
            checkedAt={r.comparisonCheckedAt}
            unit={inputPriceUnit(modality, isFixed)}
            perCall={isFixed}
            isFree={r.isFree}
            badgeSlot={opts.badgeSlot}
          />
        );
      },
    },
    {
      id: "output",
      accessorFn: (m) => {
        const r = resolveModelPricing(m);
        const modality = deriveOutputModality(m);
        const onOutput = modality === "image" || modality === "video";
        return r.fixed > 0 && onOutput ? r.fixed : r.output;
      },
      enableSorting: true,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="MODELS.TABLE.OUTPUT"
          className="justify-end"
        />
      ),
      meta: { headerClassName: "text-right", cellClassName: "text-right" },
      cell: ({ row }) => {
        const m = row.original;
        const r = resolveModelPricing(m);
        const modality = deriveOutputModality(m);
        const isFixed =
          m.is_fixed_price ||
          r.unit === "usd_per_call" ||
          r.unit === "usd_per_image";
        const onOutput = modality === "image" || modality === "video";
        const val = isFixed ? (onOutput ? r.fixed : 0) : r.output;
        const orig = isFixed
          ? onOutput
            ? r.comparisonFixed
            : null
          : r.comparisonOutput;
        return (
          <PriceCompareCell
            value={val}
            original={orig}
            comparisonKind={r.comparisonKind}
            sourceUrl={r.comparisonSourceUrl}
            checkedAt={r.comparisonCheckedAt}
            unit={outputPriceUnit(modality, isFixed)}
            perCall={isFixed}
            isFree={r.isFree}
            badgeSlot={opts.badgeSlot}
          />
        );
      },
    },
    {
      id: "cacheRead",
      accessorFn: (m) => resolveModelPricing(m).cacheRead ?? -1,
      enableSorting: true,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="MODELS.TABLE.CACHE_READ"
          className="justify-end"
        />
      ),
      meta: {
        headerClassName: "text-right",
        cellClassName:
          "text-right font-mono text-xs text-muted-foreground tabular-nums",
      },
      cell: ({ row }) => {
        const c = resolveModelPricing(row.original).cacheRead;
        return c != null && c > 0 ? formatPrice(c) : "-";
      },
    },
    {
      id: "context",
      accessorFn: ctxOf,
      enableSorting: true,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="MODELS.TABLE.CONTEXT"
          className="justify-end"
        />
      ),
      meta: {
        headerClassName: "text-right",
        cellClassName: "text-right text-muted-foreground tabular-nums",
      },
      cell: ({ row }) => formatTokenCount(ctxOf(row.original)),
    },
    {
      id: "uptime",
      accessorFn: (m) => m.uptime_24h ?? -1,
      enableSorting: true,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="MODELS.TABLE.UPTIME"
          className="justify-end"
        />
      ),
      meta: {
        headerClassName: "text-right",
        cellClassName: "text-right tabular-nums",
      },
      cell: ({ row }) => <RateCell value={row.original.uptime_24h} />,
    },
    {
      id: "success",
      accessorFn: (m) => m.success_rate ?? -1,
      enableSorting: true,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="MODELS.TABLE.SUCCESS_RATE"
          className="justify-end"
        />
      ),
      meta: {
        headerClassName: "text-right",
        cellClassName: "text-right tabular-nums",
      },
      cell: ({ row }) => <RateCell value={row.original.success_rate} />,
    },
    {
      id: "latency",
      accessorFn: (m) => m.avg_latency_ms ?? Number.MAX_SAFE_INTEGER,
      enableSorting: true,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="MODELS.TABLE.LATENCY"
          className="justify-end"
        />
      ),
      meta: {
        headerClassName: "text-right",
        cellClassName: "text-right tabular-nums",
      },
      cell: ({ row }) =>
        row.original.avg_latency_ms == null ? (
          <span className="text-muted-foreground">-</span>
        ) : (
          <span className="text-muted-foreground">
            {formatLatency(row.original.avg_latency_ms)}
          </span>
        ),
    },
    {
      id: "released",
      accessorFn: (m) => m.release_ts,
      enableSorting: true,
      sortFn: (a, b) => a.original.release_ts - b.original.release_ts,
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="MODELS.TABLE.RELEASED"
          className="justify-end"
        />
      ),
      meta: {
        headerClassName: "text-right",
        cellClassName: "text-right text-muted-foreground tabular-nums",
      },
      cell: ({ row }) => {
        const ts = row.original.release_ts;
        return ts > 0 ? formatMsDate(ts) : "-";
      },
    },
    {
      id: "actions",
      enableSorting: false,
      header: () => null,
      meta: { headerClassName: "w-10", cellClassName: "text-right" },
      cell: ({ row }) => <ModelRowActions model={row.original} />,
    },
  ];
}
