import type { ComponentDTO } from "@/openapi";

export type LaneHealth = "ok" | "warn" | "down";

export type LiveFailover = {
  model: string;
  up: number;
  total: number;
  lanes: LaneHealth[];
  /** Newest probe of the chosen model, unix seconds. */
  sampledAt: number | null;
};

/** The diagram draws at most this many lanes; the readout carries the rest. */
export const MAX_DIAGRAM_LANES = 3;

/** Fixed state for the explicitly labelled illustrative diagram. */
export const ILLUSTRATIVE_LANES: readonly LaneHealth[] = ["ok", "ok", "down"];

type StatusRow = Pick<
  ComponentDTO,
  "name" | "status" | "up_channels" | "total_channels"
> &
  Partial<Pick<ComponentDTO, "sampled_at">>;

function toUnixSeconds(value: number | undefined): number | null {
  if (!value || !(value > 0)) return null;
  // Probe times arrive as unix seconds; tolerate milliseconds.
  return value > 1e12 ? Math.floor(value / 1000) : value;
}

/**
 * Lanes for the home failover diagram from live model status: the model with
 * the most upstream channels. Null when no model reports at least two lanes,
 * so the caller renders the illustrative state instead of a fake live one.
 */
export function deriveLiveFailover(
  rows: readonly StatusRow[] | null | undefined,
): LiveFailover | null {
  const best = [...(rows ?? [])]
    .filter((r) => r.name && r.total_channels >= 2)
    .sort(
      (a, b) =>
        b.total_channels - a.total_channels ||
        b.up_channels - a.up_channels ||
        a.name.localeCompare(b.name),
    )[0];
  if (!best) return null;

  const total = best.total_channels;
  const up = Math.max(0, Math.min(best.up_channels, total));
  const count = Math.min(total, MAX_DIAGRAM_LANES);
  const drawnUp = Math.min(up, count);
  const lanes: LaneHealth[] = Array.from({ length: count }, (_, i) =>
    i < drawnUp ? "ok" : "down",
  );
  // A degraded model with every drawn lane up still has a weak lane somewhere.
  if (best.status === "degraded" && drawnUp === count) {
    lanes[count - 1] = "warn";
  }
  return {
    model: best.name,
    up,
    total,
    lanes,
    sampledAt: toUnixSeconds(best.sampled_at),
  };
}
