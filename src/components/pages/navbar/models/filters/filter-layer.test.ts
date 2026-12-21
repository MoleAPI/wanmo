import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import zh from "../../../../../../public/i18n/zh-CN.json";
import zhTW from "../../../../../../public/i18n/zh-TW.json";
import { showAgeFilter } from "./models-filter-sidebar";

const dir = import.meta.dir;
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

describe("/models has ONE category filter layer (critic v2 P1-2)", () => {
  const page = read("../models-page.tsx");

  test("the duplicate category-chip row is gone", () => {
    expect(page).not.toContain("CategoryChips");
    expect(existsSync(join(dir, "../browse/category-chips.tsx"))).toBe(false);
    expect(page.match(/<ModalityTabs\b/g)).toHaveLength(1);
  });

  test("capability and pricing shortcuts live inside the modality tab row", () => {
    expect(page).toMatch(
      /<ModalityTabs[\s\S]*?>\s*<CapabilityShortcuts \/>\s*<ModelsQuickFilterBar \/>\s*<\/ModalityTabs>/,
    );
    const shortcuts = read("capability-shortcuts.tsx");
    // Only capabilities: no modality chip that repeats a tab.
    for (const dup of ["CHIP_LLM", "CHIP_IMAGE", "CHIP_VIDEO", "CHIP_AUDIO"])
      expect(shortcuts).not.toContain(dup);
    expect(shortcuts).toContain("MODELS.MARKET.CHIP_CODE");
    expect(shortcuts).toContain("MODELS.MARKET.CHIP_REASONING");
  });

  test("empty modality tabs are hidden, the active one never is", () => {
    const tabs = read("modality-tabs.tsx");
    expect(tabs).toContain('modality === "all" ||');
    expect(tabs).toContain("modality === props.value ||");
    expect(tabs).toContain("countFor(modality) > 0");
    expect(tabs).toContain("{props.children}");
  });
});

describe("release-age filter (was mislabelled 模型时长)", () => {
  const dated = { release_ts: 1_700_000_000_000, type: "text", model_name: "gpt-5" };
  const undated = { release_ts: 0, type: "text", model_name: "gpt-5" };
  const image = { release_ts: 1_700_000_000_000, type: "image", model_name: "gpt-image-2" };

  test("it names release time in Chinese, never duration", () => {
    expect(zh.MODELS.FILTER.MODEL_AGE).toBe("发布时间");
    expect(zhTW.MODELS.FILTER.MODEL_AGE).toBe("發布時間");
    expect(JSON.stringify(zh.MODELS.FILTER)).not.toContain("时长");
  });

  test("hidden on image / video / audio tabs", () => {
    for (const outputModality of ["image", "video", "audio"] as const)
      expect(
        showAgeFilter({ models: [dated, image], outputModality, maxAgeDays: 0 }),
      ).toBe(false);
  });

  test("hidden while no model on the tab carries a release date", () => {
    expect(
      showAgeFilter({ models: [undated], outputModality: "all", maxAgeDays: 0 }),
    ).toBe(false);
    expect(
      showAgeFilter({ models: [dated], outputModality: "text", maxAgeDays: 0 }),
    ).toBe(true);
  });

  test("an active value always shows so it can be cleared", () => {
    expect(
      showAgeFilter({ models: [], outputModality: "image", maxAgeDays: 30 }),
    ).toBe(true);
  });
});
