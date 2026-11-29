import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { IntlMessageFormat } from "intl-messageformat";

const DIR = join(import.meta.dir, "../../public/i18n");
const LOCALES = readdirSync(DIR)
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.replace(/\.json$/, ""));

type Tree = { [key: string]: Tree | string };
const load = (locale: string): Tree =>
  JSON.parse(readFileSync(join(DIR, `${locale}.json`), "utf8"));

function leaves(node: Tree, prefix = ""): [string, string][] {
  return Object.entries(node).flatMap(([k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k;
    return typeof v === "string" ? [[path, v]] : leaves(v, path);
  });
}

const hero = (locale: string) => {
  const map = new Map(leaves(load(locale)));
  return {
    line1: map.get("HOME.HERO.TITLE_LINE1") ?? "",
    end: map.get("HOME.HERO.TITLE_END") ?? "",
    subtitle: map.get("HOME.HERO.SUBTITLE") ?? "",
    cold: map.get("HOME.HERO.SUBTITLE_COLD") ?? "",
    map,
  };
};

const EN = hero("en");

describe("18-locale parity", () => {
  const enKeys = [...EN.map.keys()].sort();

  test("there are 18 locales", () => {
    expect(LOCALES).toHaveLength(18);
  });

  for (const locale of LOCALES)
    test(`${locale}: identical leaf keys to en`, () => {
      expect([...hero(locale).map.keys()].sort()).toEqual(enKeys);
    });
});

describe("hero copy (Option 3)", () => {
  test("source copy is locked for en and zh-CN", () => {
    expect(`${EN.line1} ${EN.end}`).toBe("Every model. One route.");
    expect(EN.subtitle).toBe(
      "Drop one key into Claude Code, Codex, or production code. {modelCount}+ models, native protocols, live routing—pure pass-through, zero tampering.",
    );
    expect(EN.cold).toBe(
      "Drop one key into Claude Code, Codex, or production code. Native protocols, live routing—pure pass-through, zero tampering.",
    );
    const zh = hero("zh-CN");
    expect(`${zh.line1}${zh.end}`).toBe("万模归一，一路直达。");
    expect(zh.subtitle).toBe(
      "把一把 Key 填进 Claude Code、Codex 或生产代码。{modelCount}+ 模型，原生协议，实时路由——原样转发，不加一滴水。",
    );
    expect(zh.cold).toBe(
      "把一把 Key 填进 Claude Code、Codex 或生产代码。原生协议，实时路由——原样转发，不加一滴水。",
    );
  });

  test("the rotating title key and home plans keys are gone everywhere", () => {
    for (const locale of LOCALES) {
      const { map } = hero(locale);
      expect(map.has("HOME.HERO.TITLE_ROTATE")).toBe(false);
      expect([...map.keys()].some((k) => k.startsWith("HOME.PLANS."))).toBe(
        false,
      );
    }
  });

  for (const locale of LOCALES)
    test(`${locale}: native hero with Codex, no Cursor, valid ICU`, () => {
      const h = hero(locale);
      for (const text of [h.line1, h.end, h.subtitle, h.cold]) {
        expect(text.trim().length).toBeGreaterThan(0);
        expect(text).not.toContain("Cursor");
        expect(() =>
          new IntlMessageFormat(text, locale).format({ modelCount: "300" }),
        ).not.toThrow();
      }
      for (const text of [h.subtitle, h.cold]) {
        expect(text).toContain("Codex");
        expect(text).toContain("Claude Code");
      }
      expect(h.subtitle).toContain("{modelCount}");
      expect(h.cold).not.toContain("{modelCount}");
      // Localized, not an English fallback.
      if (locale !== "en") {
        expect(h.subtitle).not.toBe(EN.subtitle);
        expect(h.line1).not.toBe(EN.line1);
        expect(h.end).not.toBe(EN.end);
      }
    });
});

describe("v2 keys are valid ICU in every locale", () => {
  const SCOPES = [
    "HOME.CLIENTS.",
    "MODELS.MULTIMODAL.",
    "PRICING.TOPUP.",
    "PRICING.PLAN.TEAM.NAME",
  ];
  for (const locale of LOCALES)
    test(locale, () => {
      for (const [key, message] of hero(locale).map) {
        if (!SCOPES.some((s) => key.startsWith(s))) continue;
        expect(message.trim().length).toBeGreaterThan(0);
        expect(() =>
          new IntlMessageFormat(message, locale).format({}),
        ).not.toThrow();
      }
    });
});
