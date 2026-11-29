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

/** Formats a message, rendering rich tags as `[tag:chunks]`. */
const format = (
  message: string,
  locale: string,
  values: Record<string, string> = {},
) =>
  ([] as unknown[])
    .concat(
      new IntlMessageFormat(message, locale).format<string>({
        ...values,
        product: () => "[product]",
        b: (chunks) => `[b:${([] as unknown[]).concat(chunks).join("")}]`,
      }),
    )
    .join("");

describe("hero copy (charter 9)", () => {
  test("source copy is locked for en and zh-CN", () => {
    expect(`${EN.line1} ${EN.end}`).toBe("Every model. One route.");
    expect(EN.subtitle).toBe(
      "One key for <product></product> and your production code.",
    );
    const zh = hero("zh-CN");
    expect(`${zh.line1}${zh.end}`).toBe("万模归一，一路直达。");
    expect(zh.subtitle).toBe(
      "一把 Key，接入 <product></product> 和你的生产代码。",
    );
  });

  test("the rotating title key, cold subtitle and home plans keys are gone everywhere", () => {
    for (const locale of LOCALES) {
      const { map } = hero(locale);
      expect(map.has("HOME.HERO.TITLE_ROTATE")).toBe(false);
      expect(map.has("HOME.HERO.SUBTITLE_COLD")).toBe(false);
      expect([...map.keys()].some((k) => k.startsWith("HOME.PLANS."))).toBe(
        false,
      );
    }
  });

  for (const locale of LOCALES)
    test(`${locale}: native hero with the product slot, valid ICU`, () => {
      const h = hero(locale);
      for (const text of [h.line1, h.end, h.subtitle]) {
        expect(text.trim().length).toBeGreaterThan(0);
        expect(text).not.toContain("Cursor");
        expect(text).not.toContain("—");
        expect(() => format(text, locale)).not.toThrow();
      }
      // The rotator renders into the one <product> slot; no hard-coded names.
      expect(h.subtitle.match(/<product><\/product>/g) ?? []).toHaveLength(1);
      expect(format(h.subtitle, locale)).toContain("[product]");
      expect(h.subtitle).not.toContain("Claude Code");
      expect(h.subtitle).not.toContain("{modelCount}");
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

  test("the three anchors and Quick Connect copy are locked for en and zh-CN", () => {
    const en = hero("en").map;
    expect(en.get("HOME.HERO.PILLARS.MODELS")).toBe(
      "<b>{modelCount}+ models</b>, native protocols",
    );
    expect(en.get("HOME.HERO.PILLARS.MODELS_COLD")).toBe(
      "<b>Leading models</b>, native protocols",
    );
    expect(en.get("HOME.HERO.PILLARS.PASSTHROUGH")).toBe(
      "<b>Pure pass-through</b>, untouched",
    );
    expect(en.get("HOME.QUICK_CONNECT.MANUAL")).toBe("View manual setup");
    expect(en.get("HOME.QUICK_CONNECT.PROMPT")).toBe(
      "Read {siteUrl}/llms.txt and set up {appName} as my model provider with my API key.",
    );
    const zh = hero("zh-CN").map;
    expect(zh.get("HOME.HERO.PILLARS.MODELS")).toBe(
      "<b>{modelCount}+ 模型</b> 三协议原生",
    );
    expect(zh.get("HOME.HERO.PILLARS.MODELS_COLD")).toBe(
      "<b>主流模型</b> 三协议原生",
    );
    expect(zh.get("HOME.HERO.PILLARS.PASSTHROUGH")).toBe(
      "<b>原样直通</b> 不改一字",
    );
    expect(zh.get("HOME.QUICK_CONNECT.MANUAL")).toBe("查看手动配置");
    expect(zh.get("HOME.QUICK_CONNECT.PROMPT")).toBe(
      "阅读 {siteUrl}/llms.txt，用我的 API Key 把 {appName} 配置为模型服务商。",
    );
    expect(zh.get("HOME.QUICK_CONNECT.COPY")).toBe("复制");
    expect(zh.get("HOME.QUICK_CONNECT.COPIED")).toBe("已复制");
  });

  test("charter 9 replacements land in zh-CN and en", () => {
    const zh = hero("zh-CN").map;
    const en = hero("en").map;
    expect(zh.get("HOME.INTEGRATION.CLAUDE_CODE.TITLE")).toBe("Claude Code");
    expect(en.get("HOME.INTEGRATION.CLAUDE_CODE.TITLE")).toBe("Claude Code");
    expect(zh.get("HOME.INTEGRATION.CLAUDE_CODE.DESCRIPTION")).toBe(
      "设置两个环境变量，全部模型可用。",
    );
    expect(en.get("HOME.INTEGRATION.CLAUDE_CODE.DESCRIPTION")).toBe(
      "Set two env vars. Every model works.",
    );
    expect(zh.get("HOME.TRUST_ARCH.TITLE")).toBe("可以自己验证的稳定性");
    expect(en.get("HOME.TRUST_ARCH.TITLE")).toBe("Reliability you can verify");
    expect(zh.get("HOME.AGENT_PROMPT.DESC")).toBe(
      "复制给你的编程 Agent，它会读取 /llms.txt 完成配置。",
    );
    expect(en.get("HOME.AGENT_PROMPT.DESC")).toBe(
      "Paste it into your coding agent. It reads /llms.txt and sets everything up.",
    );
  });

  test("zh-CN and zh-TW marketing copy says 你, never 您", () => {
    for (const locale of ["zh-CN", "zh-TW"])
      for (const [key, message] of hero(locale).map)
        if (/^(HOME|NAV|FOOTER)\./.test(key))
          expect(message).not.toContain("您");
  });

  test("the dropped badge, endpoint, indicator, kicker and label keys are gone everywhere", () => {
    for (const locale of LOCALES) {
      const keys = [...hero(locale).map.keys()];
      for (const gone of [
        "HOME.HERO.BADGE",
        "HOME.HERO.ENDPOINT_LABEL",
        "HOME.HERO.ENDPOINT_HINT",
        "HOME.HERO.CTA_SECONDARY",
        "HOME.QUICK_CONNECT.TAB_AGENT",
        "HOME.QUICK_CONNECT.TAB_AI",
        "HOME.QUICK_CONNECT.TAB_CLI",
        "HOME.STATS.PANEL.LIVE",
        "HOME.CLIENTS.WORKS_WITH",
      ])
        expect(keys).not.toContain(gone);
      for (const prefix of ["HOME.STATS.INDICATOR.", "HOME.HERO.VALUE."])
        expect(keys.some((k) => k.startsWith(prefix))).toBe(false);
      expect(
        keys.filter((k) => /^(HOME|NAV|FOOTER)\..*\.KICKER$/.test(k)),
      ).toEqual([]);
      expect(
        keys.filter((k) => /^HOME\.INTEGRATION\.\w+\.BADGE$/.test(k)),
      ).toEqual([]);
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
      expect(map.get("HOME.QUICK_CONNECT.BASE_URL")).toBe("Base URL");
      expect(map.get("HOME.QUICK_CONNECT.MANUAL")?.trim()).toBeTruthy();
      if (locale !== "en")
        expect(map.get("HOME.QUICK_CONNECT.MANUAL")).not.toBe(
          hero("en").map.get("HOME.QUICK_CONNECT.MANUAL"),
        );
      expect(map.get("HOME.HERO.PILLARS.MODELS")).toContain("{modelCount}");
      expect(map.get("HOME.HERO.PILLARS.MODELS_COLD")).not.toContain(
        "{modelCount}",
      );
      // Every anchor has exactly one bold lead phrase.
      for (const leaf of ["MODELS", "MODELS_COLD", "PASSTHROUGH", "FAILOVER"]) {
        const text = map.get(`HOME.HERO.PILLARS.${leaf}`) ?? "";
        expect(text.match(/<b>/g) ?? []).toHaveLength(1);
        expect(
          format(text, locale, { modelCount: "300" }).startsWith("[b:"),
        ).toBe(true);
      }
      for (const [key, message] of map) {
        if (
          ![
            "HOME.HERO.PILLARS.",
            "HOME.QUICK_CONNECT.",
            "DOCS.DSH.",
            "DOCS.WORKBUDDY.",
          ].some((s) => key.startsWith(s))
        )
          continue;
        expect(message.trim().length).toBeGreaterThan(0);
        expect(() =>
          format(message, locale, {
            appName: "Wanmo",
            apiUrl: "https://api.wanmo.ai",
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
