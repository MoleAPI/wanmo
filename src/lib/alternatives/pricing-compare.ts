import { dayjs } from "@/lib/utils/format/date";
import {
  PRICE_UNITS,
  type CatalogStatus,
  type Comparability,
  type ComparisonState,
  type PriceQuote,
  type PriceUnit,
  type Workload,
} from "./types";

/**
 * Same-workload price comparison (spec 08 section 3.3). Pure: every input is
 * passed in, including the clock, so the server render and hydration compute
 * the same answer.
 *
 * What it refuses to do:
 * - compare two different units, settings or currencies;
 * - multiply a fixed per-call price by seconds;
 * - produce a percentage from a stale, missing, estimated or zero price;
 * - keep a savings conclusion when the catalog read failed.
 */

export const DAY_MS = 86_400_000;
/** A competitor line older than this is history, not a comparison. */
export const COMPETITOR_MAX_AGE_MS = 7 * DAY_MS;
/** A Wanmo catalog snapshot older than this is withdrawn. */
export const SNAPSHOT_MAX_AGE_MS = DAY_MS;
/** Edge proxy (300 s) plus gateway (60 s) caches: the honest update bound. */
export const CATALOG_CACHE_BOUND_MINUTES = 6;

/** Spec default: 1M input + 0.25M output tokens, no cache, no batch. */
export const DEFAULT_WORKLOAD: Workload = {
  inputTokens: 1_000_000,
  outputTokens: 250_000,
  images: 1,
  calls: 1,
  seconds: 5,
};

function isAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function isPriceUnit(unit: unknown): unit is PriceUnit {
  return PRICE_UNITS.some((known) => known === unit);
}

/**
 * Cost of one workload at one quote, in the quote's currency. null when the
 * unit is unknown or any number involved is negative, NaN or infinite.
 */
export function computeWorkloadCost(
  quote: PriceQuote | null | undefined,
  workload: Workload,
): number | null {
  if (!quote || !isPriceUnit(quote.unit)) return null;
  const rates = quote.rates;
  if (quote.unit === "usd_per_million_tokens") {
    if (
      !isAmount(rates.input) ||
      !isAmount(rates.output) ||
      !isAmount(workload.inputTokens) ||
      !isAmount(workload.outputTokens)
    )
      return null;
    return (
      (workload.inputTokens / 1e6) * rates.input +
      (workload.outputTokens / 1e6) * rates.output
    );
  }
  if (!isAmount(rates.fixed)) return null;
  // Each fixed unit has exactly one multiplier. A per-call price is never
  // multiplied by seconds, a per-second price never by calls.
  const quantity =
    quote.unit === "usd_per_image"
      ? workload.images
      : quote.unit === "usd_per_call"
        ? workload.calls
        : workload.seconds;
  return isAmount(quantity) ? rates.fixed * quantity : null;
}

/**
 * `100 * (competitorCost - wanmoCost) / competitorCost`. Positive: Wanmo costs
 * less. Negative: Wanmo costs more. null when the competitor cost is zero or
 * either side is not a real amount, so it is never Infinity or NaN.
 */
export function computeDiffPercent(
  competitorCost: number | null | undefined,
  wanmoCost: number | null | undefined,
): number | null {
  if (!isAmount(competitorCost) || !isAmount(wanmoCost)) return null;
  if (competitorCost === 0) return null;
  return (100 * (competitorCost - wanmoCost)) / competitorCost;
}

export type DiffDescription = {
  direction: "lower" | "higher" | "equal";
  /** Unsigned size of the difference, in percent of the competitor cost. */
  pct: number;
  /** Wanmo relative to the competitor: -50 is "50% lower", +100 "100% higher". */
  signedPct: number;
};

export function describeDiff(diffPct: number | null): DiffDescription | null {
  if (diffPct === null || !Number.isFinite(diffPct)) return null;
  if (diffPct === 0) return { direction: "equal", pct: 0, signedPct: 0 };
  return {
    direction: diffPct > 0 ? "lower" : "higher",
    pct: Math.abs(diffPct),
    signedPct: -diffPct,
  };
}

/** A percentage for display. Small differences keep a decimal instead of
 *  rounding to "0%". */
export function formatDiffPct(pct: number): string {
  const text = pct >= 10 ? pct.toFixed(0) : pct.toFixed(1);
  return `${text.replace(/\.0$/, "")}%`;
}

/**
 * A competitor line is fresh for seven days after its check date. An
 * unreadable date, or one more than a day in the future, is not fresh.
 */
export function isCompetitorFresh(
  checkedAt: string | null | undefined,
  now: number,
): boolean {
  if (!checkedAt) return false;
  const checked = dayjs.utc(checkedAt);
  if (!checked.isValid()) return false;
  const age = now - checked.valueOf();
  return age >= -DAY_MS && age <= COMPETITOR_MAX_AGE_MS;
}

export function isSnapshotFresh(
  readAt: number | null | undefined,
  now: number,
): boolean {
  if (!isAmount(readAt) || readAt === 0) return false;
  return now - readAt <= SNAPSHOT_MAX_AGE_MS;
}

export type WanmoSide = {
  /** false: the catalog does not list this model. */
  supported: boolean;
  /** null: the catalog states no usable price (unknown is never zero). */
  quote: PriceQuote | null;
  /** Model, version, size, duration: whatever must match on both sides. */
  settingsKey: string;
};

export type CompetitorSide = WanmoSide & {
  id: string;
  comparability: Comparability;
  /** ISO day the source was read. */
  checkedAt: string | null;
};

export type ComparisonContext = {
  catalogStatus: CatalogStatus;
  /** When the Wanmo catalog snapshot was read (epoch ms). */
  snapshotReadAt: number | null;
  now: number;
};

/** Which of the guarded states one competitor line is in against Wanmo. */
export function evaluateComparisonState(
  context: ComparisonContext,
  wanmo: WanmoSide | null,
  competitor: CompetitorSide,
): ComparisonState {
  if (context.catalogStatus === "loading") return "loading";
  if (context.catalogStatus === "error") return "error";
  if (!wanmo || !wanmo.supported || !competitor.supported) return "unsupported";
  if (
    !wanmo.quote ||
    !competitor.quote ||
    competitor.comparability === "unavailable"
  )
    return "missing";
  if (
    !isSnapshotFresh(context.snapshotReadAt, context.now) ||
    !isCompetitorFresh(competitor.checkedAt, context.now)
  )
    return "stale";
  if (
    competitor.comparability !== "comparable" ||
    !isPriceUnit(wanmo.quote.unit) ||
    wanmo.quote.unit !== competitor.quote.unit ||
    wanmo.quote.currency !== competitor.quote.currency ||
    wanmo.settingsKey !== competitor.settingsKey
  )
    return "non_comparable";
  return "comparable";
}

export type ComparisonRow = {
  id: string;
  state: ComparisonState;
  /** The competitor's own workload cost. Kept for a stale line (shown as
   *  history), null when there is no usable price. */
  cost: number | null;
  /** Only for a comparable line with a competitor cost above zero. */
  diffPct: number | null;
  diff: DiffDescription | null;
};

export type ComparisonBar = {
  id: string;
  cost: number;
  /** 0..1 of the longest bar. The axis starts at zero and is never cut. */
  ratio: number;
};

export type WorkloadComparison = {
  /** State of the Wanmo side alone. */
  catalog: "loading" | "error" | "stale" | "ready";
  /** Wanmo's workload cost. null while loading, when the price is unknown,
   *  or when the snapshot is older than a day (the number is withdrawn). */
  wanmoCost: number | null;
  /** True when wanmoCost comes from the last good snapshot after a failed read. */
  historical: boolean;
  unit: PriceUnit | null;
  rows: ComparisonRow[];
  /** null unless at least two providers (Wanmo included) are comparable. */
  chart: { unit: PriceUnit; bars: ComparisonBar[] } | null;
  /** The one savings / premium statement the UI may print. null in every
   *  loading, error, stale, missing or non-comparable case. */
  headline: (DiffDescription & { against: string; diffPct: number }) | null;
};

export const WANMO_BAR_ID = "wanmo";

export function computeWorkloadComparison(input: {
  context: ComparisonContext;
  workload: Workload;
  wanmo: WanmoSide | null;
  competitors: readonly CompetitorSide[];
}): WorkloadComparison {
  const { context, workload, wanmo } = input;
  const snapshotFresh = isSnapshotFresh(context.snapshotReadAt, context.now);
  const catalog =
    context.catalogStatus === "loading"
      ? "loading"
      : context.catalogStatus === "error"
        ? "error"
        : snapshotFresh
          ? "ready"
          : "stale";

  const unit =
    wanmo?.quote && isPriceUnit(wanmo.quote.unit) ? wanmo.quote.unit : null;
  // A snapshot older than a day is withdrawn whatever the read status.
  const wanmoCost =
    catalog === "loading" || !snapshotFresh || !wanmo?.supported
      ? null
      : computeWorkloadCost(wanmo.quote, workload);

  const rows = input.competitors.map((competitor): ComparisonRow => {
    const cost = competitor.supported
      ? computeWorkloadCost(competitor.quote, workload)
      : null;
    let state = evaluateComparisonState(context, wanmo, competitor);
    // Rates that pass the shape checks but cannot price this workload
    // (a negative, NaN or infinite number) are not comparable either.
    if (state === "comparable" && (cost === null || wanmoCost === null))
      state = "non_comparable";
    const diffPct =
      state === "comparable" ? computeDiffPercent(cost, wanmoCost) : null;
    return {
      id: competitor.id,
      state,
      cost,
      diffPct,
      diff: describeDiff(diffPct),
    };
  });

  const comparable = rows.filter(
    (row): row is ComparisonRow & { cost: number } =>
      row.state === "comparable" && row.cost !== null,
  );

  let chart: WorkloadComparison["chart"] = null;
  if (unit && wanmoCost !== null && comparable.length >= 1) {
    const costs = [
      { id: WANMO_BAR_ID, cost: wanmoCost },
      ...comparable.map((row) => ({ id: row.id, cost: row.cost })),
    ];
    const max = Math.max(...costs.map((bar) => bar.cost));
    chart = {
      unit,
      bars: costs.map((bar) => ({
        ...bar,
        ratio: max > 0 ? bar.cost / max : 0,
      })),
    };
  }

  const lead = comparable.find((row) => row.diff !== null);
  const headline =
    lead?.diff && lead.diffPct !== null
      ? { ...lead.diff, against: lead.id, diffPct: lead.diffPct }
      : null;

  return {
    catalog,
    wanmoCost,
    historical: catalog === "error" && wanmoCost !== null,
    unit,
    rows,
    chart,
    headline,
  };
}
