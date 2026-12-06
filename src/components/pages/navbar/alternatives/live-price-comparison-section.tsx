"use client";

import { Icon } from "@/components/ui/icon";
import { usePricingCatalogQuery } from "@/hooks/models/pricing-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { Link } from "@/i18n/navigation";
import { fill } from "@/lib/alternatives/fill";
import {
  CATALOG_CACHE_BOUND_MINUTES,
  computeWorkloadComparison,
  DEFAULT_WORKLOAD,
  formatDiffPct,
  isCompetitorFresh,
  WANMO_BAR_ID,
  type CompetitorSide,
  type ComparisonRow,
  type DiffDescription,
} from "@/lib/alternatives/pricing-compare";
import type {
  AltLocale,
  CatalogStatus,
  ComparisonState,
  CompetitorPriceRecord,
  PriceQuote,
  PriceUnit,
  Workload,
} from "@/lib/alternatives/types";
import type { AlternativeUi } from "@/lib/alternatives/ui";
import { trackEvent } from "@/lib/analytics";
import { env } from "@/lib/config/env";
import { cn } from "@/lib/utils";
import { dayjs } from "@/lib/utils/format/date";
import { formatPrice } from "@/lib/utils/format/number";
import { useEffect, useEffectEvent, useState } from "react";
import {
  buildWanmoCatalogRows,
  type AlternativeModality,
  type WanmoCatalogRow,
} from "./catalog-rows";
import {
  CARD,
  CheckedBadge,
  CTA_GHOST,
  H2,
  Pill,
  SCROLL_REGION,
  SECTION,
  TD,
  TH,
  WRAP,
} from "./shared";
import { TrackedLink, type PageRef } from "./tracking";

/**
 * C05. Live catalog prices, one workload, and a difference only where one
 * can honestly be stated.
 *
 * - The Wanmo side is the public catalog the page prefetched, so the server
 *   render and the browser compute from the same snapshot.
 * - The "vendor list price" is the catalog's own verified official price,
 *   with the source URL and check date the gateway recorded.
 * - The competitor column never prints a number that was not read line by
 *   line on its official page: it links there, with the check date.
 * - Bars are drawn only for two or more comparable prices in one unit.
 */

const OFFICIAL_ID = "official";
const TOKEN_PRESETS = [
  { input: 1_000_000, output: 250_000 },
  { input: 10_000_000, output: 2_500_000 },
  { input: 100_000_000, output: 25_000_000 },
] as const;
const QUANTITY_PRESETS = [1, 10, 100, 1000] as const;

const STATE_TONE: Record<ComparisonState, "ok" | "neutral" | "warn" | "down"> =
  {
    comparable: "ok",
    loading: "neutral",
    missing: "neutral",
    unsupported: "down",
    stale: "warn",
    error: "down",
    non_comparable: "warn",
  };

function stateLabel(state: ComparisonState, ui: AlternativeUi): string {
  return {
    comparable: ui.stateComparable,
    loading: ui.stateLoading,
    missing: ui.stateMissing,
    unsupported: ui.stateUnsupported,
    stale: ui.stateStale,
    error: ui.stateError,
    non_comparable: ui.stateNonComparable,
  }[state];
}

function stateNote(state: ComparisonState, ui: AlternativeUi): string | null {
  return {
    comparable: null,
    loading: ui.noteLoading,
    missing: ui.noteMissing,
    unsupported: ui.noteUnsupported,
    stale: ui.noteStale,
    error: ui.noteError,
    non_comparable: ui.noteNonComparable,
  }[state];
}

function unitLabel(unit: PriceUnit, ui: AlternativeUi): string {
  return {
    usd_per_million_tokens: ui.perMTokens,
    usd_per_image: ui.perImage,
    usd_per_call: ui.perCall,
    usd_per_second: ui.perSecond,
  }[unit];
}

function rateText(quote: PriceQuote): string {
  if (quote.unit === "usd_per_million_tokens")
    return `${formatPrice(quote.rates.input ?? 0)} / ${formatPrice(quote.rates.output ?? 0)}`;
  return formatPrice(quote.rates.fixed ?? 0);
}

function tokenText(tokens: number): string {
  return `${Number((tokens / 1e6).toFixed(2))}M`;
}

function diffText(diff: DiffDescription, ui: AlternativeUi): string {
  if (diff.direction === "equal") return ui.equal;
  return fill(diff.direction === "lower" ? ui.lower : ui.higher, {
    pct: formatDiffPct(diff.pct),
  });
}

function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function competitorQuote(record: CompetitorPriceRecord): PriceQuote | null {
  return record.competitorPrice && record.unit
    ? {
        unit: record.unit,
        currency: record.currency,
        rates: record.competitorPrice,
      }
    : null;
}

export function LivePriceComparisonSection(props: {
  page: PageRef;
  locale: AltLocale;
  ui: AlternativeUi;
  title: string;
  assumption: string;
  mode: "llm" | "media";
  competitorName: string;
  record: CompetitorPriceRecord;
  /** Server clock at render. The hydration render uses it too, so both
   *  sides agree on what is fresh. */
  renderedAt: number;
}) {
  const { ui, record } = props;
  const catalog = usePricingCatalogQuery();
  const hydrated = useHydrated();
  const [clientNow, setClientNow] = useState(() => dayjs().valueOf());
  const now = hydrated ? clientNow : props.renderedAt;

  const [modality, setModality] = useState<AlternativeModality>(
    props.mode === "llm" ? "text" : "image",
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [workload, setWorkload] = useState<Workload>(DEFAULT_WORKLOAD);

  // A page served from the edge cache can carry an old snapshot: re-read it
  // once in the browser when it is past the documented cache bound.
  const recheck = useEffectEvent(() => {
    const age = dayjs().valueOf() - catalog.dataUpdatedAt;
    if (catalog.data && age > CATALOG_CACHE_BOUND_MINUTES * 60_000)
      void catalog.refetch();
  });
  useEffect(() => {
    recheck();
  }, []);

  const catalogStatus: CatalogStatus = catalog.isPending
    ? "loading"
    : catalog.isError
      ? "error"
      : "ready";
  const rows = buildWanmoCatalogRows(catalog.data?.models, modality, now);
  const selected = rows.find((row) => row.modelId === selectedId) ?? rows[0];

  const track = (modelId?: string) =>
    trackEvent("price_compare_change", {
      page_slug: props.page.slug,
      locale: props.page.locale,
      component: "pricing",
      ...(modelId && { model_id: modelId }),
    });

  const competitors: CompetitorSide[] = selected
    ? [
        {
          id: OFFICIAL_ID,
          supported: true,
          quote: selected.official?.quote ?? null,
          settingsKey: selected.modelId,
          comparability: selected.official ? "comparable" : "unavailable",
          checkedAt: selected.official?.checkedAt ?? null,
        },
        {
          id: record.provider,
          supported: true,
          quote: competitorQuote(record),
          settingsKey: record.model_id ?? "",
          comparability: record.comparability,
          checkedAt: record.checked_at,
        },
      ]
    : [];
  const comparison = computeWorkloadComparison({
    context: {
      catalogStatus,
      snapshotReadAt: catalog.dataUpdatedAt || null,
      now,
    },
    workload,
    wanmo: selected
      ? {
          supported: true,
          quote: selected.quote,
          settingsKey: selected.modelId,
        }
      : null,
    competitors,
  });

  const providerName = (id: string) =>
    id === WANMO_BAR_ID
      ? env.appName
      : id === OFFICIAL_ID
        ? ui.officialPrice
        : props.competitorName;

  const competitorLink = (
    <span className="flex flex-col items-start gap-1.5">
      <a
        href={record.source_url}
        target="_blank"
        rel="noopener noreferrer"
        className="matrix-link inline-flex items-center gap-1 font-medium"
      >
        {ui.checkOfficial}
        <Icon name="external-link" className="size-3.5" aria-hidden />
      </a>
      <CheckedBadge
        date={record.checked_at}
        label={fill(ui.checked, { date: record.checked_at })}
      />
    </span>
  );

  const officialCell = (row: WanmoCatalogRow) => {
    if (!row.official) return <Pill icon="circle-help">{ui.stateMissing}</Pill>;
    return (
      <span className="flex flex-col items-start gap-1.5">
        <span className="font-mono tabular-nums">
          {rateText(row.official.quote)}
        </span>
        <a
          href={row.official.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="matrix-link inline-flex items-center gap-1"
        >
          {sourceHost(row.official.sourceUrl)}
          <Icon name="external-link" className="size-3.5" aria-hidden />
        </a>
        <span className="flex flex-wrap gap-1.5">
          <CheckedBadge
            date={row.official.checkedAt}
            label={fill(ui.checked, { date: row.official.checkedAt })}
          />
          {!isCompetitorFresh(row.official.checkedAt, now) && (
            <Pill tone="warn">{ui.stateStale}</Pill>
          )}
        </span>
      </span>
    );
  };

  const wanmoCell = (row: WanmoCatalogRow) => {
    if (row.quote)
      return (
        <span className="font-mono tabular-nums">{rateText(row.quote)}</span>
      );
    if (row.listedPrice)
      return (
        <span className="flex flex-col items-start gap-1.5">
          <span className="font-mono tabular-nums">{row.listedPrice}</span>
          <Pill tone="warn">{ui.videoUnit}</Pill>
        </span>
      );
    return <Pill icon="circle-help">{ui.stateMissing}</Pill>;
  };

  const wanmoState: ComparisonState =
    comparison.catalog === "loading"
      ? "loading"
      : comparison.catalog === "error"
        ? "error"
        : comparison.catalog === "stale"
          ? "stale"
          : comparison.wanmoCost === null
            ? "missing"
            : "comparable";

  const costRow = (
    id: string,
    cost: number | null,
    state: ComparisonState,
    row?: ComparisonRow,
  ) => (
    <tr key={id}>
      <th
        scope="row"
        className={cn(TD, "text-foreground text-left font-medium")}
      >
        {providerName(id)}
      </th>
      <td className={cn(TD, "font-mono tabular-nums")}>
        {cost === null ? "—" : formatPrice(cost)}
      </td>
      <td className={TD}>
        {row?.diff ? (
          <Pill tone={row.diff.direction === "higher" ? "down" : "ok"}>
            {diffText(row.diff, ui)}
          </Pill>
        ) : (
          "—"
        )}
      </td>
      <td className={TD}>
        <span className="flex flex-col items-start gap-1">
          <Pill tone={STATE_TONE[state]}>
            {id === WANMO_BAR_ID && state === "comparable"
              ? ui.liveCatalog
              : stateLabel(state, ui)}
          </Pill>
          {id === WANMO_BAR_ID && comparison.historical && (
            <Pill tone="warn">{ui.historical}</Pill>
          )}
          {id === record.provider && state === "missing" && (
            <span className="text-(--wm-text-secondary)">
              {record.reason[props.locale]}
            </span>
          )}
        </span>
      </td>
    </tr>
  );

  const selectedUnit = selected?.quote?.unit ?? null;
  const banner =
    comparison.catalog === "error"
      ? ui.noteError
      : comparison.catalog === "stale"
        ? ui.withdrawn
        : null;

  return (
    <section id="pricing" className={SECTION}>
      <div className={WRAP}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className={H2}>{props.title}</h2>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-(--wm-text-secondary)">
              <Icon name="info" className="size-4" aria-hidden />
              {props.assumption}
            </p>
          </div>
          {props.mode === "media" && (
            <div
              role="group"
              aria-label={ui.modality}
              className="border-border flex border"
            >
              {(["image", "video"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={modality === option}
                  onClick={() => {
                    setModality(option);
                    setSelectedId(null);
                    track();
                  }}
                  className={cn(
                    "flex h-10 items-center gap-2 px-4 text-sm font-medium",
                    modality === option
                      ? "bg-(--mx-bar) text-(--mx-ink)"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon name={option} className="size-4" aria-hidden />
                  {ui[option]}
                </button>
              ))}
            </div>
          )}
        </div>

        {banner && (
          <p
            role="status"
            className="mt-6 flex items-center gap-2 border border-(--wm-warn) bg-(--wm-warn-bg) px-4 py-3 text-sm text-(--wm-warn)"
          >
            <Icon
              name="triangle-alert"
              className="size-4 shrink-0"
              aria-hidden
            />
            {banner}
          </p>
        )}

        {rows.length === 0 ? (
          <div
            className={cn(
              CARD,
              "mt-8 flex min-h-40 items-center gap-3 px-5 py-6",
            )}
            aria-busy={catalogStatus === "loading"}
          >
            {catalogStatus === "loading" ? (
              <Pill icon="clock">{ui.noteLoading}</Pill>
            ) : (
              <>
                <Pill icon="circle-help">
                  {catalogStatus === "error" ? ui.stateError : ui.stateMissing}
                </Pill>
                <p className="text-sm text-(--wm-text-secondary)">
                  {catalogStatus === "error" ? ui.noteError : ui.noModels}
                </p>
              </>
            )}
          </div>
        ) : (
          <>
            <div
              role="region"
              aria-label={ui.tableCaption}
              tabIndex={0}
              className={cn(SCROLL_REGION, "mt-8")}
            >
              <table className="w-full min-w-[860px] border-collapse">
                <caption className="sr-only">{ui.tableCaption}</caption>
                <thead className="border-border border-b">
                  <tr>
                    <th scope="col" className={TH}>
                      {ui.model}
                    </th>
                    <th scope="col" className={TH}>
                      {ui.unit}
                    </th>
                    <th scope="col" className={TH}>
                      {ui.wanmoPrice}
                    </th>
                    <th scope="col" className={TH}>
                      {ui.officialPrice}
                    </th>
                    <th scope="col" className={TH}>
                      {props.competitorName}
                    </th>
                    <th scope="col" className={TH}>
                      {ui.updated}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {rows.map((row) => {
                    const active = row.modelId === selected?.modelId;
                    return (
                      <tr
                        key={row.modelId}
                        className={active ? "bg-(--mx-bar)" : undefined}
                      >
                        <th scope="row" className={cn(TD, "text-left")}>
                          <span className="flex items-center gap-2.5">
                            <button
                              type="button"
                              aria-pressed={active}
                              aria-label={fill(ui.select, {
                                model: row.modelName,
                              })}
                              onClick={() => {
                                setSelectedId(row.modelId);
                                track(row.modelId);
                              }}
                              className={cn(
                                "flex size-6 shrink-0 items-center justify-center border",
                                active
                                  ? "text-background border-(--mx-accent) bg-(--mx-accent)"
                                  : "border-border text-transparent hover:border-(--mx-accent)",
                              )}
                            >
                              <Icon
                                name="check"
                                className="size-4"
                                aria-hidden
                              />
                            </button>
                            <Link
                              href={row.detailHref}
                              className="matrix-link font-medium break-all"
                            >
                              {row.modelName}
                            </Link>
                          </span>
                        </th>
                        <td className={cn(TD, "text-(--wm-text-secondary)")}>
                          {row.quote ? (
                            <>
                              {unitLabel(row.quote.unit, ui)}
                              {row.quote.unit === "usd_per_million_tokens" && (
                                <span className="block">{ui.inOut}</span>
                              )}
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className={TD}>{wanmoCell(row)}</td>
                        <td className={TD}>{officialCell(row)}</td>
                        <td className={TD}>{competitorLink}</td>
                        <td className={TD}>
                          {row.priceUpdatedAt ? (
                            <time dateTime={row.priceUpdatedAt}>
                              {row.priceUpdatedAt}
                            </time>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className={cn(CARD, "mt-5 grid lg:grid-cols-12")}>
              <div className="border-border flex flex-col gap-5 border-b p-5 lg:col-span-4 lg:border-r lg:border-b-0">
                <h3 className="text-foreground flex items-center gap-2 text-base font-semibold">
                  <Icon name="sliders-horizontal" className="size-4" />
                  {ui.workload}
                </h3>
                {selectedUnit === "usd_per_million_tokens" && (
                  <>
                    <div
                      role="group"
                      aria-label={ui.presets}
                      className="flex flex-wrap gap-2"
                    >
                      {TOKEN_PRESETS.map((preset) => {
                        const active =
                          workload.inputTokens === preset.input &&
                          workload.outputTokens === preset.output;
                        return (
                          <button
                            key={preset.input}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              setWorkload({
                                ...workload,
                                inputTokens: preset.input,
                                outputTokens: preset.output,
                              });
                              track(selected?.modelId);
                            }}
                            className={cn(
                              "border px-2.5 py-1.5 font-mono text-sm tabular-nums",
                              active
                                ? "border-(--mx-accent) bg-(--mx-bar) text-(--mx-ink)"
                                : "border-border text-(--wm-text-secondary) hover:border-(--mx-accent)",
                            )}
                          >
                            {tokenText(preset.input)} →{" "}
                            {tokenText(preset.output)}
                          </button>
                        );
                      })}
                    </div>
                    {(
                      [
                        ["inputTokens", ui.inputTokens, 100_000_000, 500_000],
                        ["outputTokens", ui.outputTokens, 25_000_000, 250_000],
                      ] as const
                    ).map(([key, label, max, step]) => (
                      <label key={key} className="flex flex-col gap-2 text-sm">
                        <span className="flex items-center justify-between gap-3">
                          <span className="text-(--wm-text-secondary)">
                            {label}
                          </span>
                          <output className="text-foreground font-mono font-semibold tabular-nums">
                            {tokenText(workload[key])}
                          </output>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={max}
                          step={step}
                          value={workload[key]}
                          onChange={(event) =>
                            setWorkload({
                              ...workload,
                              [key]: Number(event.target.value),
                            })
                          }
                          onPointerUp={() => track(selected?.modelId)}
                          onKeyUp={() => track(selected?.modelId)}
                          className="h-6 w-full accent-(--mx-accent)"
                        />
                      </label>
                    ))}
                  </>
                )}
                {(selectedUnit === "usd_per_image" ||
                  selectedUnit === "usd_per_call") && (
                  <div
                    role="group"
                    aria-label={
                      selectedUnit === "usd_per_image" ? ui.images : ui.calls
                    }
                    className="flex flex-col gap-2 text-sm"
                  >
                    <span className="text-(--wm-text-secondary)">
                      {selectedUnit === "usd_per_image" ? ui.images : ui.calls}
                    </span>
                    <span className="flex flex-wrap gap-2">
                      {QUANTITY_PRESETS.map((quantity) => {
                        const key =
                          selectedUnit === "usd_per_image" ? "images" : "calls";
                        const active = workload[key] === quantity;
                        return (
                          <button
                            key={quantity}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              setWorkload({ ...workload, [key]: quantity });
                              track(selected?.modelId);
                            }}
                            className={cn(
                              "min-w-12 border px-3 py-1.5 font-mono text-sm tabular-nums",
                              active
                                ? "border-(--mx-accent) bg-(--mx-bar) text-(--mx-ink)"
                                : "border-border text-(--wm-text-secondary) hover:border-(--mx-accent)",
                            )}
                          >
                            × {quantity}
                          </button>
                        );
                      })}
                    </span>
                  </div>
                )}
                {!selectedUnit && (
                  <p className="flex items-start gap-2 text-sm text-(--wm-text-secondary)">
                    <Icon
                      name="circle-help"
                      className="mt-0.5 size-4 shrink-0"
                      aria-hidden
                    />
                    {selected?.listedPrice ? ui.videoUnit : ui.noModels}
                  </p>
                )}
              </div>

              <div className="flex min-w-0 flex-col gap-5 p-5 lg:col-span-8">
                <p className="text-foreground flex flex-wrap items-center gap-2 text-base font-semibold">
                  <span className="break-all">{selected?.modelName}</span>
                  {selectedUnit && (
                    <Pill icon="tag">{unitLabel(selectedUnit, ui)}</Pill>
                  )}
                </p>

                {comparison.headline && (
                  <p
                    data-headline={comparison.headline.direction}
                    className={cn(
                      "flex items-center gap-2 text-lg font-semibold",
                      comparison.headline.direction === "higher"
                        ? "text-(--wm-down)"
                        : "text-(--wm-ok)",
                    )}
                  >
                    <Icon
                      name={
                        comparison.headline.direction === "higher"
                          ? "trending-up"
                          : comparison.headline.direction === "lower"
                            ? "trending-down"
                            : "arrow-right-left"
                      }
                      className="size-5 shrink-0"
                      aria-hidden
                    />
                    {fill(
                      comparison.headline.direction === "lower"
                        ? ui.headlineLower
                        : comparison.headline.direction === "higher"
                          ? ui.headlineHigher
                          : ui.headlineEqual,
                      {
                        pct: formatDiffPct(comparison.headline.pct),
                        against: providerName(comparison.headline.against),
                      },
                    )}
                  </p>
                )}

                {comparison.chart ? (
                  <figure>
                    <figcaption className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
                      <Icon name="chart-bar" className="size-4" aria-hidden />
                      {ui.chartLabel}
                      <span aria-hidden>·</span>
                      {unitLabel(comparison.chart.unit, ui)}
                    </figcaption>
                    <ul className="mt-3 flex flex-col gap-3">
                      {comparison.chart.bars.map((bar) => (
                        <li
                          key={bar.id}
                          className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-sm"
                        >
                          <span className="text-foreground truncate font-medium">
                            {providerName(bar.id)}
                          </span>
                          <span className="border-border bg-background block h-6 border-l">
                            <span
                              data-bar={bar.id}
                              className={cn(
                                "block h-full",
                                bar.id === WANMO_BAR_ID
                                  ? "bg-(--mx-accent)"
                                  : "bg-(--wm-text-secondary)",
                              )}
                              style={{ width: `${bar.ratio * 100}%` }}
                            />
                          </span>
                          <span className="text-foreground font-mono tabular-nums">
                            {formatPrice(bar.cost)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </figure>
                ) : (
                  <p className="border-border flex items-start gap-2 border border-dashed p-3 text-sm text-(--wm-text-secondary)">
                    <Icon
                      name="chart-bar"
                      className="mt-0.5 size-4 shrink-0"
                      aria-hidden
                    />
                    {ui.noBars}
                  </p>
                )}

                <div
                  role="region"
                  aria-label={ui.costCaption}
                  tabIndex={0}
                  className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent)"
                >
                  <table className="w-full min-w-[520px] border-collapse">
                    <caption className="sr-only">{ui.costCaption}</caption>
                    <thead className="border-border border-b">
                      <tr>
                        <th scope="col" className={TH}>
                          {ui.provider}
                        </th>
                        <th scope="col" className={TH}>
                          {ui.cost}
                        </th>
                        <th scope="col" className={TH}>
                          {ui.versus}
                        </th>
                        <th scope="col" className={TH}>
                          {ui.status}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-border divide-y">
                      {costRow(WANMO_BAR_ID, comparison.wanmoCost, wanmoState)}
                      {comparison.rows.map((row) =>
                        costRow(row.id, row.cost, row.state, row),
                      )}
                    </tbody>
                  </table>
                </div>
                {comparison.rows
                  .map((row) => row.state)
                  .filter(
                    (state, index, all) =>
                      state !== "comparable" && all.indexOf(state) === index,
                  )
                  .map((state) => (
                    <p
                      key={state}
                      className="flex items-start gap-2 text-sm text-(--wm-text-secondary)"
                    >
                      <Pill tone={STATE_TONE[state]}>
                        {stateLabel(state, ui)}
                      </Pill>
                      <span>{stateNote(state, ui)}</span>
                    </p>
                  ))}
              </div>
            </div>
          </>
        )}

        <dl className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-(--wm-text-secondary)">
          <div className="flex items-center gap-2">
            <dt>{ui.catalogUpdated}</dt>
            <dd className="text-foreground font-mono tabular-nums">
              {selected?.priceUpdatedAt ? (
                <time dateTime={selected.priceUpdatedAt}>
                  {selected.priceUpdatedAt}
                </time>
              ) : (
                "—"
              )}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt>{ui.readAt}</dt>
            <dd className="text-foreground font-mono tabular-nums">
              {catalog.dataUpdatedAt
                ? `${dayjs.utc(catalog.dataUpdatedAt).format("YYYY-MM-DD HH:mm")} UTC`
                : "—"}
            </dd>
          </div>
        </dl>
        <p className="mt-3">
          <Pill icon="clock">{ui.cacheNotice}</Pill>
        </p>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-(--wm-text-secondary)">
          <div className="flex gap-2">
            <dt className="text-foreground font-medium">
              {props.competitorName} · {ui.eligibility}
            </dt>
            <dd>{record.eligibility[props.locale]}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-foreground font-medium">{ui.fees}</dt>
            <dd>{record.fees[props.locale]}</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            disabled={catalog.isFetching}
            onClick={() => {
              setClientNow(dayjs().valueOf());
              void catalog.refetch();
            }}
            className={cn(CTA_GHOST, "disabled:opacity-60")}
          >
            <Icon
              name="refresh-cw"
              className={cn("size-4", catalog.isFetching && "animate-spin")}
              aria-hidden
            />
            {ui.refresh}
          </button>
          <TrackedLink
            page={props.page}
            component="pricing"
            href="/pricing"
            className="matrix-link inline-flex items-center gap-1.5 text-sm font-medium"
          >
            {ui.viewPricing}
            <Icon name="arrow-right" className="size-3.5" aria-hidden />
          </TrackedLink>
        </div>
      </div>
    </section>
  );
}
