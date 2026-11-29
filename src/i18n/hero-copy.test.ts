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

describe("v2.1 hero, Quick Connect and guide keys", () => {
  test("Open Workspace is Playground / 在线体验 / 線上體驗, hero and workspace alike", () => {
    const expected: Record<string, string> = {
      en: "Playground",
      "zh-CN": "在线体验",
      "zh-TW": "線上體驗",
    };
    for (const [locale, label] of Object.entries(expected)) {
      const { map } = hero(locale);
      expect(map.get("HOME.HERO.CTA_WORKSPACE")).toBe(label);
      expect(map.get("HOME.WORKSPACE.CTA")).toBe(label);
    }
    for (const locale of LOCALES) {
      const { map } = hero(locale);
      for (const key of ["HOME.HERO.CTA_WORKSPACE", "HOME.WORKSPACE.CTA"]) {
        const text = map.get(key) ?? "";
        expect(text).not.toMatch(/workspace|工作台/i);
        if (locale !== "en") expect(text).not.toBe("Playground");
      }
    }
  });

  test("the three anchors are locked for en and zh-CN", () => {
    const en = hero("en").map;
    expect(en.get("HOME.HERO.VALUE.CATALOG.TITLE")).toBe("Full Catalog");
    expect(en.get("HOME.HERO.VALUE.CATALOG.DESC")).toBe(
      "{modelCount}+ frontier models · 3 native protocols",
    );
    expect(en.get("HOME.HERO.VALUE.PURE.TITLE")).toBe("Pure Pass-Through");
    expect(en.get("HOME.HERO.VALUE.FAILOVER.TITLE")).toBe("Built-In Failover");
    const zh = hero("zh-CN").map;
    expect(zh.get("HOME.HERO.VALUE.CATALOG.TITLE")).toBe("模型全");
    expect(zh.get("HOME.HERO.VALUE.CATALOG.DESC")).toBe(
      "{modelCount}+ 前沿模型 · 原生三大协议",
    );
    expect(zh.get("HOME.HERO.VALUE.CATALOG.DESC_COLD")).toBe(
      "前沿模型全覆盖 · 原生三大协议",
    );
    expect(zh.get("HOME.HERO.VALUE.PURE.TITLE")).toBe("不掺水");
    expect(zh.get("HOME.HERO.VALUE.PURE.DESC")).toBe("原样直通 · 零篡改零降智");
    expect(zh.get("HOME.HERO.VALUE.FAILOVER.TITLE")).toBe("高稳定");
    expect(zh.get("HOME.HERO.VALUE.FAILOVER.DESC")).toBe(
      "多上游自动容灾 · 持续在线",
    );
    expect(zh.get("HOME.QUICK_CONNECT.TAB_AGENT")).toBe("发给你的 AI");
    expect(hero("en").map.get("HOME.QUICK_CONNECT.TAB_AGENT")).toBe(
      "Send to your AI",
    );
  });

  test("the dropped badge, endpoint and indicator keys are gone everywhere", () => {
    for (const locale of LOCALES) {
      const keys = [...hero(locale).map.keys()];
      for (const gone of [
        "HOME.HERO.BADGE",
        "HOME.HERO.ENDPOINT_LABEL",
        "HOME.HERO.ENDPOINT_HINT",
        "HOME.HERO.CTA_SECONDARY",
      ])
        expect(keys).not.toContain(gone);
      expect(keys.some((k) => k.startsWith("HOME.STATS.INDICATOR."))).toBe(
        false,
      );
    }
  });

  for (const locale of LOCALES)
    test(`${locale}: Quick Connect prompt, anchors and DSH/WorkBuddy guides`, () => {
      const { map } = hero(locale);
      const prompt = map.get("HOME.QUICK_CONNECT.PROMPT") ?? "";
      expect(prompt).toContain("{siteUrl}/llms.txt");
      expect(prompt).toContain("{appName}");
      expect(
        new IntlMessageFormat(prompt, locale).format({
          siteUrl: "https://wanmo.ai",
          appName: "Wanmo",
        }),
      ).toContain("https://wanmo.ai/llms.txt");
      expect(map.get("HOME.QUICK_CONNECT.TAB_CLI")).toBe("CLI / SDK");
      expect(map.get("HOME.HERO.VALUE.CATALOG.DESC")).toContain("{modelCount}");
      expect(map.get("HOME.HERO.VALUE.CATALOG.DESC_COLD")).not.toContain(
        "{modelCount}",
      );
      for (const [key, message] of map) {
        if (
          ![
            "HOME.HERO.VALUE.",
            "HOME.QUICK_CONNECT.",
            "DOCS.DSH.",
            "DOCS.WORKBUDDY.",
          ].some((s) => key.startsWith(s))
        )
          continue;
        expect(message.trim().length).toBeGreaterThan(0);
        expect(() =>
          new IntlMessageFormat(message, locale).format({
            appName: "Wanmo",
            siteUrl: "https://wanmo.ai",
            modelCount: "300",
          }),
        ).not.toThrow();
      }
      for (const prefix of ["DOCS.DSH", "DOCS.WORKBUDDY"])
        for (const leaf of ["META.TITLE", "TITLE", "SUBTITLE", "STEP_4_DESC"])
          expect(map.has(`${prefix}.${leaf}`)).toBe(true);
      if (locale !== "en")
        expect(prompt).not.toBe(
          hero("en").map.get("HOME.QUICK_CONNECT.PROMPT"),
        );
    });
});
