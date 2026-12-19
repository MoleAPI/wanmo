import { describe, expect, it } from "bun:test";
import { bandMatchStatus } from "@/lib/api/discount-rate";
import {
  buildBaseModelGroupOptions,
  effectiveLaneCount,
  normalizeGroupMapping,
  withGhostModelGroupOptions,
} from "./token-group-mapping";
import type { UserGroup } from "@/lib/validation/data-policy";

describe("TokenGroupMapping v6 per_model_lane indexing & filtering", () => {
  const RATIOS = [0.35, 0.5, 0.6, 0.75, 0.9, 1.0];

  function makeSyntheticDataset(modelCount = 200) {
    const models = Array.from({ length: modelCount }, (_, i) => ({
      model_name: i === 0 ? "gpt-5" : `model-${String(i).padStart(3, "0")}`,
    }));
    const groups: Record<string, UserGroup> = {};
    for (const model of models) {
      RATIOS.forEach((ratio, idx) => {
        const shortCode = `s0${idx + 1}-g1`;
        groups[`${shortCode}-${model.model_name}`] = {
          desc: `${model.model_name} via ${shortCode}`,
          ratio,
          online: true,
        };
      });
    }
    return { models, groups };
  }

  it("indexes 1,200 sanitized per_model_lane groups across 200 models and reuses base map without ghost allocations", () => {
    const { models, groups } = makeSyntheticDataset(200);
    expect(Object.keys(groups)).toHaveLength(1200);

    const base = buildBaseModelGroupOptions(groups, models);
    expect(base.size).toBe(200);
    const gpt5Lanes = base.get("gpt-5") ?? [];
    expect(gpt5Lanes).toHaveLength(6);
    expect(gpt5Lanes.map((o) => o.ratio)).toEqual(RATIOS);

    // No ghost pins -> returns exact base map reference (O(1) on slider drags)
    const overlaid = withGhostModelGroupOptions(base, {
      "gpt-5": { groups: ["s01-g1-gpt-5"], max: 0.65 },
    });
    expect(overlaid).toBe(base);

    // Ghost pin present -> clones only when needed and preserves missing lane
    const withGhost = withGhostModelGroupOptions(base, {
      "gpt-5": { groups: ["s99-g1-gpt-5"] },
    });
    expect(withGhost).not.toBe(base);
    expect(withGhost.get("gpt-5")?.some((o) => o.missing)).toBe(true);
  });

  it("deduplicates pinned groups and band-matched lanes in effectiveLaneCount", () => {
    const { models, groups } = makeSyntheticDataset(1);
    const lanes = buildBaseModelGroupOptions(groups, models).get("gpt-5") ?? [];

    // Pinning s01-g1 (0.35x) + max 0.65 matches 0.35, 0.50, 0.60 -> union is 3 (not 4)
    expect(
      effectiveLaneCount(lanes, { groups: ["s01-g1-gpt-5"], max: 0.65 }),
    ).toBe(3);

    expect(bandMatchStatus(lanes, { max: 0.65 })).toEqual({
      count: 3,
      blocked: false,
    });
    expect(bandMatchStatus(lanes, { max: 0.2 })).toEqual({
      count: 0,
      blocked: true,
    });
  });

  it("normalizes canonical min/max and legacy min_ratio/max_ratio keys on round-trip", () => {
    expect(
      normalizeGroupMapping({
        "gpt-5": { groups: ["s01-g1-gpt-5"], min: 0.2, max: 0.65 },
        "claude-sonnet-4.5": {
          groups: [],
          min_ratio: 0.3,
          max_ratio: 0.8,
        },
      }),
    ).toEqual({
      "gpt-5": {
        groups: ["s01-g1-gpt-5"],
        min: 0.2,
        max: 0.65,
        auto: undefined,
        order: undefined,
        exclude: undefined,
      },
      "claude-sonnet-4.5": {
        groups: [],
        min: 0.3,
        max: 0.8,
        auto: undefined,
        order: undefined,
        exclude: undefined,
      },
    });
  });

  it("normalizes per-model exclude safely when absent, empty, or populated", () => {
    expect(
      normalizeGroupMapping({
        "gpt-5": { groups: [], exclude: ["s01-g1-gpt-5", "s01-g1-gpt-5", 123] },
        "model-001": { groups: ["s02-g1-model-001"], exclude: [] },
        "model-002": { groups: ["s03-g1-model-002"] },
      }),
    ).toEqual({
      "gpt-5": {
        groups: [],
        min: undefined,
        max: undefined,
        auto: undefined,
        order: undefined,
        exclude: ["s01-g1-gpt-5"],
      },
      "model-001": {
        groups: ["s02-g1-model-001"],
        min: undefined,
        max: undefined,
        auto: undefined,
        order: undefined,
        exclude: undefined,
      },
      "model-002": {
        groups: ["s03-g1-model-002"],
        min: undefined,
        max: undefined,
        auto: undefined,
        order: undefined,
        exclude: undefined,
      },
    });
  });

  it("excludes blocked lanes from effectiveLaneCount and preserves ghost blocked lanes", () => {
    const { models, groups } = makeSyntheticDataset(1);
    const base = buildBaseModelGroupOptions(groups, models);
    const lanes = base.get("gpt-5") ?? [];

    // max 0.65 matches 0.35, 0.50, 0.60 -> blocking s01-g1 (0.35) leaves 2 lanes
    expect(
      effectiveLaneCount(lanes, {
        groups: [],
        max: 0.65,
        exclude: ["s01-g1-gpt-5"],
      }),
    ).toBe(2);

    // Ghost blocked lane is retained so the user can unblock it in UI
    const withGhostBlocked = withGhostModelGroupOptions(base, {
      "gpt-5": { groups: [], exclude: ["s99-g1-gpt-5"] },
    });
    expect(withGhostBlocked).not.toBe(base);
    expect(
      withGhostBlocked.get("gpt-5")?.some((o) => o.group === "s99-g1-gpt-5" && o.missing),
    ).toBe(true);
  });
});
