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

export function usageCosts(
  log: Pick<LogRow, "type" | "quota">,
  counts: ReturnType<typeof usageCounts>,
  other: ParsedOther | null,
) {
  if (
    log.type !== 2 ||
    !other ||
    other.billing_mode === "tiered_expr" ||
    (other.model_price ?? -1) >= 0 ||
    !other.model_ratio
  )
    return null;
  const group =
    (other.user_group_ratio ?? -1) >= 0
      ? other.user_group_ratio
      : other.group_ratio;
  if (group == null || group <= 0) return null;
  const base = other.model_ratio * group;
  const { input, output, read, write } = counts;
  const short = other.cache_creation_tokens_5m ?? 0;
  const hour = other.cache_creation_tokens_1h ?? 0;
  const long = other.cache_creation_tokens_12h ?? 0;
  const items = [
    ["INPUT", input - read - write, 1, ""],
    ["OUTPUT", output, other.completion_ratio, ""],
    ["CACHE_READ", read, other.cache_ratio, ""],
    [
      "CACHE_WRITE",
      write - short - hour - long,
      other.cache_creation_ratio,
      "",
    ],
    ["CACHE_WRITE", short, other.cache_creation_ratio_5m, "5m"],
    ["CACHE_WRITE", hour, other.cache_creation_ratio_1h, "1h"],
    ["CACHE_WRITE", long, other.cache_creation_ratio_12h, "12h"],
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
