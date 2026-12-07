"use client";

import type { GroupResult, PricingCatalogDetail } from "@/openapi";

import { CopyButton } from "@/components/elements/code/copy-button";
import { GroupDataPolicyBadges } from "@/components/elements/model/group-data-policy";
import { Icon } from "@/components/ui/icon";
import {
  buildGroupEntries,
  type GroupEntry,
  type GridPricingRow,
} from "@/lib/api/pricing";
import { usePerfMetricsQuery } from "@/hooks/models/perf-metrics-hook";
import type { GroupProviders } from "@/lib/validation/data-policy";
import { cn } from "@/lib/utils";
import {
  formatLatency,
  formatPct,
  formatPrice,
  QUOTA_TO_USD,
} from "@/lib/utils/format/number";
import {
  MINI_TABLE,
  MINI_TABLE_BODY_ROW,
  MINI_TABLE_HEAD_ROW,
} from "../shared/mini-table";
import { useTranslations } from "next-intl";
import type { TranslationKey } from "@/lib/config/constants";
import { useState, type ReactNode } from "react";
import { FixedPriceUnit } from "../shared/fixed-price-unit";
import { AutoGroupChain } from "./auto-group-chain";
import { GridPricingTable } from "./grid-pricing-table";

export function GroupPricingSection(props: {
  model: PricingCatalogDetail;
  groupRatioMap: Record<string, number>;
  groupProviders: GroupProviders;
  autoGroups?: string[];

  defaultOpen?: boolean;
}) {
  const t = useTranslations();
  const [open, setOpen] = useState(props.defaultOpen ?? false);
  const model = props.model;
  const hasGrid = !!model.grid_pricing?.length;
  const entries = buildGroupEntries(model.enable_groups, props.groupRatioMap);
  // Passing null while collapsed leaves the query disabled, so opening the
  // section is what pays for it. On the detail page the same key is already in
  // flight for the performance panel, so this resolves from cache.
  const perfQuery = usePerfMetricsQuery(open ? model.model_name : null, 24);
  const health = buildHealthMap(perfQuery.data?.groups);
  const fixedPrice = model.original_fixed_price ?? model.fixed_price;
  const tokenPrice = model.model_ratio * QUOTA_TO_USD;

  if (entries.length === 0) return null;

  return (
    <div className="mt-6 max-w-full min-w-0 overflow-hidden rounded-md border">
      {props.autoGroups && (
        <AutoGroupChain
          enableGroups={model.enable_groups}
          autoGroups={props.autoGroups}
          groupRatioMap={props.groupRatioMap}
          className="border-border/60 border-b px-4 py-2"
        />
      )}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="hover:bg-muted/30 focus-visible:ring-ring flex w-full items-center gap-2 px-4 py-2.5 transition-colors focus-visible:ring-2"
      >
        <Icon name="layers" className="text-foreground h-3.5 w-3.5" />
        <span className="text-muted-foreground text-sm">
          {hasGrid
            ? t("MODELS.DETAIL.GRID_PRICING_GROUP")
            : t("MODELS.DETAIL.GROUP_PRICING")}
        </span>
        <Icon
          name="chevron-down"
          className={cn(
            "text-muted-foreground ml-auto h-3.5 w-3.5 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {open && (
        <div className="border-border/60 space-y-4 border-t p-4">
          {hasGrid ? (
            <GroupGrid
              entries={entries}
              gridPricing={model.grid_pricing!}
              health={health}
              providers={props.groupProviders}
            />
          ) : (
            <GroupTable
              entries={entries}
              health={health}
              providers={props.groupProviders}

              heads={
                model.is_fixed_price
                  ? [t("MODELS.DETAIL.PRICING")]
                  : [
                      t("MODELS.DETAIL.GROUP_HEADER_INPUT"),
                      t("MODELS.DETAIL.GROUP_HEADER_OUTPUT"),
                    ]
              }
              prices={(ratio) =>
                model.is_fixed_price
                  ? [
                      <>
                        {formatPrice(fixedPrice * ratio)}
                        <span className="text-muted-foreground ml-1 text-xs font-normal">
                          <FixedPriceUnit model={model} />
                        </span>
                      </>,
                    ]
                  : [
                      formatPrice(tokenPrice * ratio),
                      formatPrice(tokenPrice * ratio * model.completion_ratio),
                    ]
              }
            />
          )}
        </div>
      )}
    </div>
  );
}

type GroupHealth = {
  ttftMs: number;
  successRate: number;
  uptimePct: number | null;
  cacheHitPct: number | null;
};

function buildHealthMap(
  groups: GroupResult[] | null | undefined,
): Map<string, GroupHealth> {
  const map = new Map<string, GroupHealth>();
  for (const g of groups ?? [])
    map.set(g.group, {
      ttftMs: g.avg_ttft_ms,
      successRate: g.success_rate,
      // Uptime comes from channel transition history, so a group with no
      // recorded flips has none rather than 0%.
      uptimePct: g.uptime_percent ?? null,
      cacheHitPct: g.cache_hit_percent ?? null,
    });
  return map;
}

const HEALTH_COLUMNS: { key: keyof GroupHealth; label: TranslationKey }[] = [
  { key: "ttftMs", label: "MODELS.DETAIL.PERF_TTFT" },
  { key: "successRate", label: "MODELS.DETAIL.PERF_SUCCESS" },
  { key: "uptimePct", label: "MODELS.DETAIL.UPTIME" },
  { key: "cacheHitPct", label: "MODELS.DETAIL.CACHE_HIT" },
];

function hasHealthValue(
  key: keyof GroupHealth,
  value: number | null | undefined,
) {
  return (
    value != null && Number.isFinite(value) && (key !== "ttftMs" || value > 0)
  );
}

function HealthCells(props: {
  health: GroupHealth | undefined;
  columns: typeof HEALTH_COLUMNS;
}) {
  return props.columns.map(({ key }) => {
    const value = props.health?.[key];
    return (
      <td
        key={key}
        className="text-muted-foreground py-1.5 pl-4 text-right whitespace-nowrap"
      >
        {hasHealthValue(key, value)
          ? key === "ttftMs"
            ? formatLatency(value!)
            : formatPct(value!)
          : "-"}
      </td>
    );
  });
}

// The grid branch renders a sub-table per group, so its stats sit on the group
// heading rather than as extra columns.
function GroupHealthInline(props: { health: GroupHealth | undefined }) {
  const t = useTranslations();
  if (!props.health) return null;
  return (
    <span className="text-muted-foreground font-mono text-xs">
      {props.health.ttftMs > 0 &&
        `${t("MODELS.DETAIL.PERF_TTFT")} ${formatLatency(props.health.ttftMs)}, `}
      {t("MODELS.DETAIL.PERF_SUCCESS")} {formatPct(props.health.successRate)}
      {props.health.uptimePct != null &&
        `, ${t("MODELS.DETAIL.UPTIME")} ${formatPct(props.health.uptimePct)}`}
      {props.health.cacheHitPct != null &&
        `, ${t("MODELS.DETAIL.CACHE_HIT")} ${formatPct(props.health.cacheHitPct)}`}
    </span>
  );
}

function HealthHeaders(props: { columns: typeof HEALTH_COLUMNS }) {
  const t = useTranslations();
  return props.columns.map(({ key, label }) => (
    <th
      key={key}
      className="py-1.5 pl-4 text-right font-normal whitespace-nowrap"
    >
      {t(label)}
    </th>
  ));
}

// The group name IS the X-Group header value for pinning a request to it.
function GroupNameCell(props: { group: string; providers: GroupProviders }) {
  return (
    <span className="group/gn inline-flex items-center gap-1.5">
      <span className="max-w-48 min-w-0 truncate">{props.group}</span>
      <GroupDataPolicyBadges policy={props.providers[props.group]} />
      <span className="opacity-0 transition-opacity group-hover/gn:opacity-100">
        <CopyButton text={props.group} iconSize="h-3 w-3" />
      </span>
    </span>
  );
}

function GroupTable(props: {
  entries: GroupEntry[];
  health: Map<string, GroupHealth>;
  providers: GroupProviders;

  heads: string[];
  prices: (ratio: number) => ReactNode[];
}) {
  const t = useTranslations();
  const columns = HEALTH_COLUMNS.filter(({ key }) =>
    props.entries.some((entry) =>
      hasHealthValue(key, props.health.get(entry.group)?.[key]),
    ),
  );
  return (
    <div className="max-w-full min-w-0 overflow-x-auto">
      <table className={cn(MINI_TABLE, "min-w-max")}>
        <thead className="whitespace-nowrap">
          <tr className={MINI_TABLE_HEAD_ROW}>
            <th className="py-1.5 text-left font-normal whitespace-nowrap">
              {t("MODELS.DETAIL.GROUP_HEADER_GROUP")}
            </th>
            {props.heads.map((head) => (
              <th
                key={head}
                className="py-1.5 pl-4 text-right font-normal whitespace-nowrap"
              >
                {head}
              </th>
            ))}
            <HealthHeaders columns={columns} />
          </tr>
        </thead>
        <tbody>
          {props.entries.map((ge) => (
            <tr key={ge.group} className={MINI_TABLE_BODY_ROW}>
              <td className="text-muted-foreground py-1.5">
                <GroupNameCell group={ge.group} providers={props.providers} />
              </td>
              {props.prices(ge.ratio).map((price, i) => (
                <td
                  key={i}
                  className="text-foreground py-1.5 pl-4 text-right whitespace-nowrap"
                >
                  {price}
                </td>
              ))}
              <HealthCells
                health={props.health.get(ge.group)}
                columns={columns}
              />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GroupGrid(props: {
  entries: GroupEntry[];
  gridPricing: GridPricingRow[];
  health: Map<string, GroupHealth>;
  providers: GroupProviders;
}) {
  const t = useTranslations();
  return (
    <>
      {props.entries.map((ge) => (
        <div key={ge.group}>
          <div className="mb-2 flex items-center gap-2">
            <span className="text-foreground font-mono text-sm">
              {ge.group}
            </span>
            <GroupDataPolicyBadges policy={props.providers[ge.group]} />
            <CopyButton text={ge.group} iconSize="h-3 w-3" />
            <span className="text-muted-foreground font-mono text-xs">
              {ge.ratio}x
            </span>
            <GroupHealthInline health={props.health.get(ge.group)} />
          </div>
          <GridPricingTable
            rows={props.gridPricing}
            multiplier={ge.ratio}
            priceLabel={t("MODELS.DETAIL.PRICING")}
          />
        </div>
      ))}
    </>
  );
}
