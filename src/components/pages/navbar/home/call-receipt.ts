import { vendorTint, type VendorTint } from "@/components/elements/brand/tint";
import { deriveOutputModality } from "@/lib/api/model-modality";
import { withResolvedVendor } from "@/lib/api/model-vendor";
import {
  getDefaultPublicOffer,
  isVerifiedOfficialComparison,
  resolveModelPricing,
} from "@/lib/api/pricing";
import { byFlagship, isPaid, type GalleryModel } from "./model-gallery";

/**
 * One typical call per client: the model families it is usually pointed at
 * and a representative request size (agent calls carry a large context in,
 * a short answer out). Client names are brands, not copy. The token counts
 * are an illustration, which the receipt header says in words
 * ("estimated from public rates"); every price is the model's live public
 * rate.
 */
export type ReceiptClient = {
  name: string;
  vendors: readonly VendorTint[];
  featuredModel?: string;
  input: number;
  output: number;
};

export const RECEIPT_CLIENTS: readonly ReceiptClient[] = [
  {
    name: "Claude Code",
    vendors: ["anthropic"],
    featuredModel: "claude-opus-5-5",
    input: 24_816,
    output: 1_932,
  },
  {
    name: "Codex",
    vendors: ["openai"],
    featuredModel: "gpt-6.2-sol",
    input: 12_480,
    output: 2_316,
  },
  { name: "DSH", vendors: ["deepseek"], input: 8_192, output: 1_204 },
  {
    name: "Cursor",
    featuredModel: "gemini-4-neon",
    vendors: ["google", "anthropic", "openai"],
    input: 6_350,
    output: 845,
  },
  {
    name: "OpenCode",
    vendors: ["deepseek", "google", "openai"],
    input: 15_204,
    output: 1_688,
  },
  {
    name: "Cline",
    vendors: ["anthropic", "google"],
    input: 19_742,
    output: 2_604,
  },
  {
    name: "WorkBuddy",
    vendors: ["deepseek", "bytedance", "openai"],
    input: 4_736,
    output: 1_120,
  },
  {
    name: "Aider",
    vendors: ["openai", "anthropic"],
    input: 10_915,
    output: 1_377,
  },
];

/** Rows on the paper at once; the footer sums exactly these. */
export const RECEIPT_VISIBLE = 4;

/** Height of one receipt row in rem (v2.5 item 1: 3.5 -> 3, flatter). The
 *  window height and the feed step both derive from it; globals.css
 *  `.wm-receipt-row` and `@keyframes wm-receipt-feed` carry the same 3rem. */
export const RECEIPT_ROW_REM = 3;

/** Milliseconds between two printed rows. */
export const RECEIPT_PRINT_MS = 4200;

export type ReceiptRow = {
  /** Stable key: client and model, unique within one pool. */
  id: string;
  client: string;
  modelName: string;
  vendor: string;
  input: number;
  output: number;
  /** What the call costs on Wanmo at the live public rate, USD. */
  paid: number;
  /** The same call at the provider's verified official list price, USD.
   *  Null unless the model carries a provider_official comparison with an
   *  https source AND that price is above ours: never invented. */
  official: number | null;
};

const PER_MILLION = 1_000_000;

type ReceiptRates = {
  input: number;
  output: number;
  officialInput?: number;
  officialOutput?: number;
};
const receiptRates = new WeakMap<ReceiptRow, ReceiptRates>();

// Float noise off (0.30000000000000004 -> 0.3) before anything is summed.
const usd = (n: number) => Number(n.toFixed(8));

/** Token-priced, paid text models: the only ones a per-token receipt can
 *  price honestly. */
function receiptCandidates(models: readonly GalleryModel[]): GalleryModel[] {
  return models.map(withResolvedVendor).filter((m) => {
    if (!m.online || deriveOutputModality(m) !== "text" || !isPaid(m))
      return false;
    const price = resolveModelPricing(m);
    return (
      price.unit === "usd_per_million_tokens" &&
      Number.isFinite(price.input) &&
      price.input > 0 &&
      Number.isFinite(price.output) &&
      price.output > 0
    );
  });
}

/** Prices one call of `client` on `model`. */
export function priceReceiptRow(
  client: ReceiptClient,
  model: GalleryModel,
): ReceiptRow {
  const price = resolveModelPricing(model);
  const paid = usd(
    (client.input * price.input + client.output * price.output) / PER_MILLION,
  );

  // The raw comparison of the offer the price came from, so a rate where the
  // provider is CHEAPER than us still counts against the saving.
  const cmp = getDefaultPublicOffer(model)?.comparison;
  let official: number | null = null;
  if (
    cmp &&
    isVerifiedOfficialComparison(cmp.kind, cmp.source_url) &&
    cmp.rates.input !== undefined &&
    cmp.rates.output !== undefined
  ) {
    const list = usd(
      (client.input * cmp.rates.input + client.output * cmp.rates.output) /
        PER_MILLION,
    );
    if (list > paid) official = list;
  }

  const row: ReceiptRow = {
    id: `${client.name}:${model.model_name}`,
    client: client.name,
    modelName: model.model_name,
    vendor: model.vendor,
    input: client.input,
    output: client.output,
    paid,
    official,
  };
  receiptRates.set(row, {
    input: price.input,
    output: price.output,
    ...(official !== null && cmp
      ? {
          officialInput: cmp.rates.input,
          officialOutput: cmp.rates.output,
        }
      : {}),
  });
  return row;
}

/** Whether `client`'s call on `model` prints a struck official price: a
 *  verified provider_official list price strictly above ours. */
const isVerifiedDiscount = (client: ReceiptClient, model: GalleryModel) =>
  priceReceiptRow(client, model).official !== null;

/**
 * The receipt's full roll: one row per client.
 *
 * Featured models can print at their public rate without an official
 * comparison. Other slots prefer models with verified savings, falling
 * back to the paid catalog when none qualify for any client.
 *
 * Per client: a fresh model of the first vendor it is usually pointed at,
 * else the least-printed model of those vendors (Claude Code on a Claude
 * model twice beats Claude Code on GPT), else the least-printed model left.
 * Ties go to the flagship order. Read only from the prefetched browse
 * catalog, pure and deterministic, so the server render and hydration print
 * the same paper (React #418).
 */
export function buildReceiptPool(
  models: readonly GalleryModel[],
  clients: readonly ReceiptClient[] = RECEIPT_CLIENTS,
): ReceiptRow[] {
  const candidates = receiptCandidates(models).sort(byFlagship);
  if (candidates.length === 0) return [];

  const verifiedOnly = candidates.some((m) =>
    clients.some((client) => isVerifiedDiscount(client, m)),
  );

  const printed = new Map<string, number>();
  const count = (m: GalleryModel) => printed.get(m.model_name) ?? 0;
  // Stable: among equally printed models the earlier (flagship) one wins.
  const leastPrinted = (list: readonly GalleryModel[]) =>
    list.reduce<GalleryModel | undefined>(
      (best, m) => (best && count(best) <= count(m) ? best : m),
      undefined,
    );

  const rows: ReceiptRow[] = [];
  for (const client of clients) {
    const featured = candidates.find(
      (m) => m.model_name === client.featuredModel,
    );
    const pool = verifiedOnly
      ? candidates.filter((m) => isVerifiedDiscount(client, m))
      : candidates;
    const preferred = client.vendors.flatMap((tint) =>
      pool.filter((m) => vendorTint(m.vendor, m.model_name) === tint),
    );
    const pick =
      featured ??
      preferred.find((m) => count(m) === 0) ??
      leastPrinted(preferred) ??
      leastPrinted(pool);
    if (!pick) continue;
    printed.set(pick.model_name, count(pick) + 1);
    rows.push(priceReceiptRow(client, pick));
  }
  return rows;
}

/** The rows on the paper for a print position: newest at the top. Each step
 *  moves `start` back by one, so a new row prints under the slot and the
 *  oldest falls off the bottom. */
export function receiptWindow(
  pool: readonly ReceiptRow[],
  start: number,
  size = RECEIPT_VISIBLE,
): ReceiptRow[] {
  const n = pool.length;
  if (n === 0) return [];
  const from = ((start % n) + n) % n;
  return Array.from({ length: Math.min(size, n) }, (_, i) => {
    const baseRow = pool[(from + i) % n] as ReceiptRow;
    const slot = start + i;
    if (slot >= 0) return baseRow;

    let hash = slot | 0;
    for (let j = 0; j < baseRow.id.length; j++) {
      hash = Math.imul(hash ^ baseRow.id.charCodeAt(j), 16777619);
    }
    hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
    hash ^= hash >>> 13;
    const scale = 0.85 + ((hash >>> 0) / 0xffffffff) * 0.3;
    const input = Math.max(1, Math.round(baseRow.input * scale));
    const output = Math.max(1, Math.round(baseRow.output * scale));
    const rates = receiptRates.get(baseRow);
    const ratio = (input + output) / (baseRow.input + baseRow.output);
    const paid = usd(
      rates
        ? (input * rates.input + output * rates.output) / PER_MILLION
        : baseRow.paid * ratio,
    );
    const official =
      baseRow.official === null
        ? null
        : usd(
            rates?.officialInput !== undefined &&
              rates.officialOutput !== undefined
              ? (input * rates.officialInput + output * rates.officialOutput) /
                  PER_MILLION
              : baseRow.official * ratio,
          );
    return { ...baseRow, input, output, paid, official };
  });
}

export type ReceiptSummary = {
  /** Everything on the paper, at our price. */
  billed: number;
  /** Rows that carry a verified official price. */
  verified: number;
  /** Official minus ours, over the verified rows only. */
  saved: number;
  /** saved / official over the verified rows, rounded; 0 without any. */
  percent: number;
};

/** The footer: savings come ONLY from rows with a verified official price. */
export function receiptSummary(rows: readonly ReceiptRow[]): ReceiptSummary {
  let billed = 0;
  let verified = 0;
  let saved = 0;
  let listed = 0;
  for (const row of rows) {
    billed += row.paid;
    if (row.official === null) continue;
    verified += 1;
    saved += row.official - row.paid;
    listed += row.official;
  }
  return {
    billed: usd(billed),
    verified,
    saved: usd(saved),
    percent: listed > 0 ? Math.round((saved / listed) * 100) : 0,
  };
}

/** Receipt money: cents from $1 up, four decimals below (a single agent call
 *  is usually a few cents, and "$0.00" would hide it). */
export function formatReceiptUsd(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "$0.00";
  return amount >= 1 ? `$${amount.toFixed(2)}` : `$${amount.toFixed(4)}`;
}
