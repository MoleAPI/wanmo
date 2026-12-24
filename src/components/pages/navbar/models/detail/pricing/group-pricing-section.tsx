"use client";

import type { GroupResult, PricingCatalogDetail } from "@/openapi";

import { CopyButton } from "@/components/elements/code/copy-button";
import { GroupClientRestrictionBadge } from "@/components/elements/model/group-client-restriction";
import { GroupDataPolicyBadges } from "@/components/elements/model/group-data-policy";
import { Icon } from "@/components/ui/icon";
import { formatRatio } from "@/lib/api/discount-rate";
import {
  buildGroupEntries,
  groupDisplayLabel,
  type GroupEntry,
  type GridPricingRow,
  type ModelWithPublicPricing,
  type PublicPriceTier,
} from "@/lib/api/pricing";
import { usePerfMetricsQuery } from "@/hooks/models/perf-metrics-hook";
import type {
  GroupClientRestrictions,
  GroupProviders,
} from "@/lib/validation/data-policy";
import { cn } from "@/lib/utils";
import {
  formatLatency,
  formatPct,
  formatPrice,
  formatTokenCount,
  QUOTA_TO_USD,
} from "@/lib/utils/format/number";
import {
  MINI_TABLE,
  MINI_TABLE_BODY_ROW,
  MINI_TABLE_HEAD_ROW,
} from "../shared/mini-table";
import { useLocale, useTranslations } from "next-intl";
import type { TranslationKey } from "@/lib/config/constants";
import { useId, useMemo, useState, type ReactNode } from "react";
import { FixedPriceUnit } from "../shared/fixed-price-unit";
import { AutoGroupChain } from "./auto-group-chain";
import { GridPricingTable } from "./grid-pricing-table";

export function GroupPricingSection(props: {
  model: ModelWithPublicPricing<PricingCatalogDetail>;
  groupRatioMap: Record<string, number>;
  groupProviders: GroupProviders;
  usableGroup?: Record<string, string>;
  groupClientRestrictions?: GroupClientRestrictions;
  autoGroups?: string[];

  defaultOpen?: boolean;
  summary?: ReactNode;
}) {
  const t = useTranslations();
  const [open, setOpen] = useState(props.defaultOpen ?? false);
  const [showAll, setShowAll] = useState(false);
  const panelId = useId();
  const model = props.model;
  const hasGrid = !!model.grid_pricing?.length;
  const entries = useMemo(
    () => buildGroupEntries(model.enable_groups, props.groupRatioMap),
    [model.enable_groups, props.groupRatioMap],
  );
  const visibleEntries = showAll
    ? entries
    : entries.slice(0, MAX_INITIAL_LANES);
  const hiddenCount = entries.length - visibleEntries.length;
  // Passing null while collapsed leaves the query disabled, so opening the
  // section is what pays for it. On the detail page the same key is already in
  // flight for the performance panel, so this resolves from cache.
  const perfQuery = usePerfMetricsQuery(open ? model.model_name : null, 24);
  const health = useMemo(
    () => buildHealthMap(perfQuery.data?.groups),
    [perfQuery.data?.groups],
  );
  const cheapestRatio = entries[0]?.ratio;
  const fixedPrice =
    model.original_fixed_price ??
    (cheapestRatio && cheapestRatio > 0
      ? model.fixed_price / cheapestRatio
      : model.fixed_price);
  const tokenPrice = model.model_ratio * QUOTA_TO_USD;

  const tiers = model.public_tiers;
  const hasGroups = entries.length > 0 && (!model.is_tiered || !!tiers);

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-title"
      className="border-border bg-card max-w-full min-w-0 scroll-mt-24 rounded-lg border"
    >
      <h2 id="pricing-title" className="sr-only">
        {t("MODELS.DETAIL.PRICING")}
      </h2>
      {props.autoGroups && (
        <AutoGroupChain
          enableGroups={model.enable_groups}
          autoGroups={props.autoGroups}
          groupRatioMap={props.groupRatioMap}
          usableGroup={props.usableGroup}
          groupClientRestrictions={props.groupClientRestrictions}
          modelName={model.model_name}
          className="border-border/60 border-b px-4 py-2"
        />
      )}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-2.5 px-4 py-3">
        {props.summary}
        {hasGroups && (
          <button
            type="button"
            aria-controls={panelId}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="hover:bg-muted/30 focus-visible:ring-ring inline-flex shrink-0 items-center gap-2 rounded-sm py-1 transition-colors focus-visible:ring-2"
          >
            <Icon name="layers" className="text-foreground h-3.5 w-3.5" />
            <span className="text-muted-foreground text-sm">
              {hasGrid
                ? t("MODELS.DETAIL.GRID_PRICING_GROUP")
                : t("MODELS.DETAIL.GROUP_PRICING")}
            </span>
            {entries.length > 1 && (
              <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-xs tabular-nums">
                {entries.length}
              </span>
            )}
            <Icon
              name="chevron-down"
              className={cn(
                "text-muted-foreground h-3.5 w-3.5 transition-transform",
                open && "rotate-180",
              )}
            />
          </button>
        )}
      </div>
      <div id={panelId} hidden={!open || !hasGroups}>
        {open && hasGroups && (
          <div className="border-border/60 min-w-0 space-y-4 border-t p-4">
            {hasGrid || tiers ? (
              <GroupGrid
                entries={visibleEntries}
                siblingGroups={model.enable_groups}
                modelName={model.model_name}
                gridPricing={model.grid_pricing ?? []}
                tiers={hasGrid ? undefined : tiers}
                health={health}
                providers={props.groupProviders}
                usableGroup={props.usableGroup}
                clientRestrictions={props.groupClientRestrictions}
              />
            ) : (
              <GroupTable
                entries={visibleEntries}
                siblingGroups={model.enable_groups}
                modelName={model.model_name}
                health={health}
                providers={props.groupProviders}
                usableGroup={props.usableGroup}
                clientRestrictions={props.groupClientRestrictions}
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
                        formatPrice(
                          tokenPrice * ratio * model.completion_ratio,
                        ),
                      ]
                }
              />
            )}
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 font-mono text-xs underline underline-offset-2"
              >
                <Icon name="chevron-down" className="size-3" />+{hiddenCount}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

const MAX_INITIAL_LANES = 8;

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
        dir="ltr"
        className="text-muted-foreground py-1.5 ps-4 text-right whitespace-nowrap"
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
      className="py-1.5 ps-4 text-right font-normal whitespace-nowrap"
    >
      {t(label)}
    </th>
  ));
}

// The group name IS the X-Group header value for pinning a request to it.
function GroupNameCell(props: {
  group: string;
  siblingGroups: readonly string[];
  modelName: string;
  ratio: number;
  providers: GroupProviders;
  usableGroup?: Record<string, string>;
  clientRestrictions?: GroupClientRestrictions;
}) {
  const label = groupDisplayLabel(props.group, props.modelName, {
    usableGroup: props.usableGroup,
    siblingGroups: props.siblingGroups,
  });
  return (
    <span className="group/gn inline-flex max-w-full min-w-0 items-center gap-1.5">
      <span className="max-w-48 min-w-0 truncate font-mono" title={props.group}>
        {label}
      </span>
      <span className="bg-muted/60 text-muted-foreground shrink-0 rounded px-1 py-0.5 font-mono text-xs tabular-nums">
        {formatRatio(props.ratio)}x
      </span>
      <GroupDataPolicyBadges policy={props.providers[props.group]} />
      <GroupClientRestrictionBadge
        restriction={props.clientRestrictions?.[props.group]}
      />
      <span className="opacity-0 transition-opacity group-hover/gn:opacity-100 focus-within:opacity-100">
        <CopyButton text={props.group} iconSize="h-3 w-3" />
      </span>
    </span>
  );
}

function GroupTable(props: {
  entries: GroupEntry[];
  siblingGroups: readonly string[];
  modelName: string;
  health: Map<string, GroupHealth>;
  providers: GroupProviders;
  usableGroup?: Record<string, string>;
  clientRestrictions?: GroupClientRestrictions;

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
            <th className="py-1.5 text-start font-normal whitespace-nowrap">
              {t("MODELS.DETAIL.GROUP_HEADER_GROUP")}
            </th>
            {props.heads.map((head) => (
              <th
                key={head}
                className="py-1.5 ps-4 text-right font-normal whitespace-nowrap"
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
                <GroupNameCell
                  group={ge.group}
                  siblingGroups={props.siblingGroups}
                  modelName={props.modelName}
                  ratio={ge.ratio}
                  providers={props.providers}
                  usableGroup={props.usableGroup}
                  clientRestrictions={props.clientRestrictions}
                />
              </td>
              {props.prices(ge.ratio).map((price, i) => (
                <td
                  key={i}
                  dir="ltr"
                  className="text-foreground py-1.5 ps-4 text-right whitespace-nowrap"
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

const TIER_COLUMNS = [
  ["input", "MODELS.DETAIL.GROUP_HEADER_INPUT"],
  ["output", "MODELS.DETAIL.GROUP_HEADER_OUTPUT"],
  ["cache_read", "MODELS.PRICE.CACHE_READ"],
  ["cache_write", "MODELS.PRICE.CACHE_WRITE"],
] as const satisfies readonly (readonly [
  keyof PublicPriceTier["rates"],
  TranslationKey,
])[];

const TIER_LABELS: Record<string, TranslationKey> = {
  peak: "MODELS.PRICE.TIER_PEAK",
  off_peak: "MODELS.PRICE.TIER_OFF_PEAK",
};

function GroupGrid(props: {
  entries: GroupEntry[];
  siblingGroups: readonly string[];
  modelName: string;
  gridPricing: GridPricingRow[];
  tiers?: PublicPriceTier[];
  health: Map<string, GroupHealth>;
  providers: GroupProviders;
  usableGroup?: Record<string, string>;
  clientRestrictions?: GroupClientRestrictions;
}) {
  const t = useTranslations();
  const locale = useLocale();
  // The context range says it all; a time-based tier also needs its label.
  // Labels can repeat or be empty, so they never identify a tier.
  const tierName = (tier: PublicPriceTier, index: number) => {
    const parts = [
      tier.min_len && `> ${formatTokenCount(tier.min_len, locale)}`,
      tier.max_len && `≤ ${formatTokenCount(tier.max_len, locale)}`,
    ].filter(Boolean);
    if (tier.label && (parts.length === 0 || tier.time_based)) {
      const known = TIER_LABELS[tier.label];
      parts.push(known ? t(known) : tier.label);
    }
    return parts.join(" · ") || t("MODELS.PRICE.TIER_N", { n: index + 1 });
  };
  // Only the columns some tier prices, in USD per 1M tokens.
  const tierRows = (tiers: PublicPriceTier[], ratio: number) => {
    const columns = TIER_COLUMNS.filter(([key]) =>
      tiers.some((tier) => tier.rates[key] !== undefined),
    );
    return tiers.map((tier, i) => ({
      [t("MODELS.PRICE.TIER")]: tierName(tier, i),
      ...Object.fromEntries(
        columns.map(([key, label]) => {
          const rate = tier.rates[key];
          return [
            t(label),
            rate === undefined ? "-" : `${formatPrice(rate * ratio)}/M`,
          ];
        }),
      ),
    }));
  };
  return (
    <>
      {props.entries.map((ge) => (
        <div key={ge.group}>
          <div className="mb-2 flex min-w-0 flex-wrap items-center gap-2">
            <span
              title={ge.group}
              className="text-foreground min-w-0 font-mono text-sm wrap-anywhere"
            >
              {groupDisplayLabel(ge.group, props.modelName, {
                usableGroup: props.usableGroup,
                siblingGroups: props.siblingGroups,
              })}
            </span>
            <GroupDataPolicyBadges policy={props.providers[ge.group]} />
            <GroupClientRestrictionBadge
              restriction={props.clientRestrictions?.[ge.group]}
            />
            <CopyButton text={ge.group} iconSize="h-3 w-3" />
            <span className="bg-muted/60 text-muted-foreground rounded px-1 py-0.5 font-mono text-xs tabular-nums">
              {formatRatio(ge.ratio)}x
            </span>
            <GroupHealthInline health={props.health.get(ge.group)} />
          </div>
          {props.tiers ? (
            <GridPricingTable rows={tierRows(props.tiers, ge.ratio)} />
          ) : (
            <GridPricingTable
              rows={props.gridPricing}
              multiplier={ge.ratio}
              priceLabel={t("MODELS.DETAIL.PRICING")}
            />
          )}
        </div>
      ))}
    </>
  );
}
