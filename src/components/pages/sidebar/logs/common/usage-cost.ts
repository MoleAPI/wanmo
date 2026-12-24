import type { LogRow, ParsedOther } from "./log-helpers";
import {
  QUOTA_TO_USD,
  quotaToDollars,
  roundUsd,
} from "@/lib/utils/format/number";

export function usageCounts(
  log: Pick<LogRow, "prompt_tokens" | "completion_tokens">,
  other: ParsedOther | null,
) {
  const read = other?.cache_tokens ?? 0;
  const split =
    (other?.cache_creation_tokens_5m ?? 0) +
    (other?.cache_creation_tokens_1h ?? 0) +
    (other?.cache_creation_tokens_12h ?? 0);
  const write = Math.max(
    other?.cache_write_tokens ?? other?.cache_creation_tokens ?? 0,
    split,
  );
  // Anthropic reports ordinary input separately. OpenAI includes cache in input.
  const input =
    other?.input_tokens_total ??
    log.prompt_tokens +
      (other?.usage_semantic === "anthropic" ? read + write : 0);
  return { input, output: log.completion_tokens, read, write };
}

export function reportedUsage(
  log: Parameters<typeof usageCounts>[0],
  other: ParsedOther | null,
) {
  const counts = usageCounts(log, other);
  const reportedWrite =
    other?.cache_write_tokens ??
    other?.cache_creation_tokens ??
    other?.cache_creation_tokens_5m ??
    other?.cache_creation_tokens_1h ??
    other?.cache_creation_tokens_12h;
  return {
    ...counts,
    read: other?.cache_tokens,
    write: reportedWrite == null ? null : counts.write,
  };
}

// Read only the recorded tier's linear token rates. Never evaluate a billing expression.
export function tierRates(other: ParsedOther) {
  if (!other.expr_b64 || !other.matched_tier || other.expr_b64.length > 16384)
    return null;
  let expr: string;
  try {
    expr = atob(other.expr_b64);
  } catch {
    return null;
  }
  const tiers = [...expr.matchAll(/tier\("([^"]+)",\s*([^()]+)\)/g)].filter(
    ([, name]) => name === other.matched_tier,
  );
  if (tiers.length !== 1) return null;
  const rates = new Map<string, number>();
  for (const term of tiers[0][2].split("+")) {
    const match = /^(p|c|cr|cc|cc1h|cc12h)\s*\*\s*(\d+(?:\.\d+)?)$/.exec(
      term.trim(),
    );
    if (!match || rates.has(match[1])) return null;
    rates.set(match[1], Number(match[2]) / QUOTA_TO_USD);
  }
  return rates;
}

export function usageCosts(
  log: Pick<LogRow, "type" | "quota">,
  counts: ReturnType<typeof usageCounts>,
  other: ParsedOther | null,
) {
  if (log.type !== 2 || !other) return null;
  const tiered = other.billing_mode === "tiered_expr";
  const rates = tiered ? tierRates(other) : null;
  if (tiered ? !rates : (other.model_price ?? -1) >= 0 || !other.model_ratio)
    return null;
  const group =
    (other.user_group_ratio ?? -1) >= 0
      ? other.user_group_ratio
      : other.group_ratio;
  if (group == null || group <= 0) return null;
  const base = rates ? group : (other.model_ratio ?? 0) * group;
  const { input, output, read, write } = counts;
  const short = other.cache_creation_tokens_5m ?? 0;
  const hour = other.cache_creation_tokens_1h ?? 0;
  const long = other.cache_creation_tokens_12h ?? 0;
  const items = [
    ["INPUT", input - read - write, rates ? rates.get("p") : 1, ""],
    ["OUTPUT", output, rates ? rates.get("c") : other.completion_ratio, ""],
    ["CACHE_READ", read, rates ? rates.get("cr") : other.cache_ratio, ""],
    [
      "CACHE_WRITE",
      write - short - hour - long,
      rates ? rates.get("cc") : other.cache_creation_ratio,
      "",
    ],
    [
      "CACHE_WRITE",
      short,
      rates ? rates.get("cc") : other.cache_creation_ratio_5m,
      "5m",
    ],
    [
      "CACHE_WRITE",
      hour,
      rates ? rates.get("cc1h") : other.cache_creation_ratio_1h,
      "1h",
    ],
    [
      "CACHE_WRITE",
      long,
      rates ? rates.get("cc12h") : other.cache_creation_ratio_12h,
      "12h",
    ],
  ] as const;
  const lines = [];
  let total = 0;
  for (const [label, count, ratio, period] of items) {
    if (count === 0) continue;
    if (!Number.isSafeInteger(count) || count < 0 || ratio == null || ratio < 0)
      return null;
    const price = base * ratio;
    total += count * price;
    lines.push({
      label,
      count,
      period,
      rate: price * QUOTA_TO_USD,
      quota: count * price,
    });
  }
  // Never attribute tool charges, minimum fees or unknown billing rules to tokens.
  return lines.length && Math.round(total) === log.quota ? lines : null;
}

// Match the visible line amounts, including their eight-decimal display rounding.
export function roundingAdjustment(
  quota: number,
  lines: ReturnType<typeof usageCosts>,
) {
  if (!lines) return 0;
  return roundUsd(
    quotaToDollars(quota) -
      lines.reduce(
        (sum, line) => sum + roundUsd(quotaToDollars(line.quota)),
        0,
      ),
  );
}

export function cacheHitPercent(read: number, input: number) {
  const pct = (100 * read) / input;
  if (read > 0 && pct < 0.01) return "<0.01%";
  if (read < input && pct > 99.99) return ">99.99%";
  return pct.toFixed(2) + "%";
}
