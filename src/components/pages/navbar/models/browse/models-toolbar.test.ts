import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "../../../../../..");
const DIR = join(ROOT, "public/i18n");
const LOCALES = readdirSync(DIR)
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.replace(/\.json$/, ""));
const market = (locale: string): Record<string, string> =>
  JSON.parse(readFileSync(join(DIR, `${locale}.json`), "utf8")).MODELS.MARKET;
const toolbar = readFileSync(
  join(import.meta.dir, "models-toolbar.tsx"),
  "utf8",
);

describe("v2.6 item 2: /models title", () => {
  test("en and zh-CN carry the spec copy", () => {
    expect(market("en").H1).toBe("AI Model Library");
    expect(market("en").SR_SUMMARY).toBe(
      "One API key for LLM, image, video and audio models, with one live price per model.",
    );
    expect(market("zh-CN").H1).toBe("AI 模型库");
    expect(market("zh-CN").SR_SUMMARY).toBe(
      "一个 API Key 接入大语言、图像、视频与音频模型，每款模型一个实时透明公开价。",
    );
  });

  test("every locale has a short title with no count suffix and one summary sentence", () => {
    expect(LOCALES).toHaveLength(18);
    for (const locale of LOCALES) {
      const m = market(locale);
      expect(m.H1_NO_COUNT).toBeUndefined();
      expect(m.SUBTITLE).toBeUndefined();
      expect(m.H1).not.toMatch(/[{}—+\d]/);
      expect(m.H1!.length).toBeLessThanOrEqual(30);
      expect(m.H1!.trim().split(/\s+/).length).toBeLessThanOrEqual(5);
      expect(m.SR_SUMMARY).not.toMatch(/[{}]/);
      expect(m.SR_SUMMARY!.length).toBeLessThanOrEqual(130);
      // One sentence: at most a closing full stop.
      expect(m.SR_SUMMARY!.slice(0, -1)).not.toMatch(/[.。！？!?।]/);
    }
    // Only en keeps the English strings.
    for (const locale of LOCALES.filter((l) => l !== "en")) {
      expect(market(locale).H1).not.toBe(market("en").H1);
      expect(market(locale).SR_SUMMARY).not.toBe(market("en").SR_SUMMARY);
    }
  });

  test("one single-line h1 on the controls row, then exactly one sr-only summary", () => {
    const body = toolbar.slice(
      toolbar.indexOf("export function ModelsToolbar"),
    );
    expect(body.match(/<h1/g) ?? []).toHaveLength(1);
    expect(body).toContain('{t("MODELS.MARKET.H1")}');
    expect(body).toMatch(/<h1 className="[^"]*whitespace-nowrap[^"]*">/);
    expect(body).not.toContain("basis-full");
    expect(body).toMatch(
      /<\/h1>\s*<p className="sr-only">\{t\("MODELS\.MARKET\.SR_SUMMARY"\)\}<\/p>/,
    );
    expect(body.match(/<p[ >]/g) ?? []).toHaveLength(1);
    expect(toolbar).not.toContain("marketplaceCount");
    expect(toolbar).not.toContain("MODELS.MARKET.SUBTITLE");
  });
});
