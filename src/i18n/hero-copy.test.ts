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
    rotate: map.get("HOME.HERO.TITLE_ROTATE") ?? "",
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

/** The rotating line's phrases, as hero-section.tsx splits them. */
const phrases = (list: string) =>
  list
    .split(",")
    .map((w) => w.trim())
    .filter(Boolean);

describe("hero copy (charter 9, spec v2.4 §1)", () => {
  test("source copy is locked for en and zh-CN", () => {
    expect(EN.line1).toBe("UNIFIED");
    expect(phrases(EN.rotate)).toEqual([
      "CODE.",
      "AGENTS.",
      "MEDIA.",
      "MODELS.",
    ]);
    expect(EN.subtitle).toBe(
      "One key for <product></product> and your production code.",
    );
    const zh = hero("zh-CN");
    expect(zh.line1).toBe("万模归一，");
    expect(phrases(zh.rotate)).toEqual([
      "写代码。",
      "跑 Agent。",
      "生图视频。",
      "直达生产。",
    ]);
    expect(zh.subtitle).toBe(
      "一把 Key，接入 <product></product> 和你的生产代码。",
    );
  });

  test("the static second line, cold subtitle and home plans keys are gone everywhere", () => {
    for (const locale of LOCALES) {
      const { map } = hero(locale);
      expect(map.has("HOME.HERO.TITLE_END")).toBe(false);
      expect(map.has("HOME.HERO.SUBTITLE_COLD")).toBe(false);
      expect([...map.keys()].some((k) => k.startsWith("HOME.PLANS."))).toBe(
        false,
      );
    }
  });

  for (const locale of LOCALES)
    test(`${locale}: native hero with the product slot, valid ICU`, () => {
      const h = hero(locale);
      // Four short phrases: each fits one display line, no wrap, no shift.
      const words = phrases(h.rotate);
      expect(words).toHaveLength(4);
      expect(new Set(words).size).toBe(4);
      for (const w of words) {
        expect(w.length).toBeLessThanOrEqual(12);
        expect(w).not.toMatch(/[,，]/);
      }
      for (const text of [h.line1, h.rotate, h.subtitle]) {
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
        expect(h.rotate).not.toBe(EN.rotate);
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

  test("the one-line tagline, Explore models and Quick Connect copy are locked for en and zh-CN", () => {
    const en = hero("en").map;
    expect(en.get("HOME.HERO.TAGLINE")).toBe(
      "{modelCount}+ frontier models · Native protocols · Official models, zero dilution · Automatic failover",
    );
    expect(en.get("HOME.HERO.TAGLINE_COLD")).toBe(
      "Frontier models · Native protocols · Official models, zero dilution · Automatic failover",
    );
    expect(en.get("HOME.HERO.CTA_MODELS")).toBe("Explore models");
    expect(en.get("HOME.QUICK_CONNECT.MANUAL")).toBe("View manual setup");
    expect(en.get("HOME.QUICK_CONNECT.PROMPT")).toBe(
      "Read {siteUrl}/llms.txt and set up {appName} as my model provider with my API key.",
    );
    const zh = hero("zh-CN").map;
    expect(zh.get("HOME.HERO.TAGLINE")).toBe(
      "{modelCount}+ 前沿模型 · 三大原生协议 · 官方原版不掺水 · 多上游自动容灾",
    );
    expect(zh.get("HOME.HERO.TAGLINE_COLD")).toBe(
      "主流前沿模型 · 三大原生协议 · 官方原版不掺水 · 多上游自动容灾",
    );
    expect(zh.get("HOME.HERO.CTA_MODELS")).toBe("查看模型");
    expect(zh.get("HOME.QUICK_CONNECT.MANUAL")).toBe("查看手动配置");
    expect(zh.get("HOME.QUICK_CONNECT.PROMPT")).toBe(
      "阅读 {siteUrl}/llms.txt，用我的 API Key 把 {appName} 配置为模型服务商。",
    );
    expect(zh.get("HOME.QUICK_CONNECT.COPY")).toBe("复制");
    expect(zh.get("HOME.QUICK_CONNECT.COPIED")).toBe("已复制");
    // The stiff "原样直通 不改一字" phrasing is gone with the three cells.
    for (const locale of LOCALES)
      expect(
        [...hero(locale).map.keys()].some((k) =>
          k.startsWith("HOME.HERO.PILLARS."),
        ),
      ).toBe(false);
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
    test(`${locale}: Quick Connect prompt, tagline, gallery and DSH/WorkBuddy guides`, () => {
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
      // One natural line of four phrases, the count only in the warm form.
      const tagline = map.get("HOME.HERO.TAGLINE") ?? "";
      const cold = map.get("HOME.HERO.TAGLINE_COLD") ?? "";
      expect(tagline).toContain("{modelCount}+");
      expect(cold).not.toContain("{modelCount}");
      for (const line of [tagline, cold]) {
        expect(line.split(" · ")).toHaveLength(4);
        expect(line).not.toContain("<b>");
      }
      expect(
        format(tagline, locale, { modelCount: "300" }).startsWith("300+"),
      ).toBe(true);
      if (locale !== "en") {
        expect(tagline).not.toBe(hero("en").map.get("HOME.HERO.TAGLINE"));
        expect(map.get("HOME.HERO.CTA_MODELS")).not.toBe(
          hero("en").map.get("HOME.HERO.CTA_MODELS"),
        );
        expect(map.get("HOME.GALLERY.TITLE")).not.toBe(
          hero("en").map.get("HOME.GALLERY.TITLE"),
        );
      }
      expect(map.get("HOME.GALLERY.BROWSE_ALL")).toContain("{modelCount}+");
      expect(map.get("HOME.GALLERY.BROWSE_ALL_COLD")).not.toContain(
        "{modelCount}",
      );
      // The saving is a bare "-XX%" badge now: its cue carries no number,
      // and every compact price carries the amount.
      expect(map.has("HOME.GALLERY.SAVE")).toBe(false);
      expect(map.get("HOME.GALLERY.VS_OFFICIAL")).not.toMatch(/[{}\d%]/);
      for (const unit of ["MILLION", "IMAGE", "CALL", "SECOND"])
        expect(map.get(`HOME.GALLERY.PRICE.${unit}`)).toMatch(
          /^\{amount\} \/ \S/,
        );
      for (const [key, message] of map) {
        if (
          ![
            "HOME.HERO.",
            "HOME.GALLERY.",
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
            pct: "35",
            amount: "$2.50",
            index: 2,
            total: 6,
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

describe("v2.5 item 2: the primary CTA is Get Started / 开始使用", () => {
  test("en and zh-CN are locked", () => {
    expect(hero("en").map.get("HOME.HERO.CTA_PRIMARY")).toBe("Get Started");
    expect(hero("zh-CN").map.get("HOME.HERO.CTA_PRIMARY")).toBe("开始使用");
    expect(hero("zh-TW").map.get("HOME.HERO.CTA_PRIMARY")).toBe("開始使用");
  });

  for (const locale of LOCALES)
    test(`${locale}: a short, localized start label, not an API-key label`, () => {
      const label = hero(locale).map.get("HOME.HERO.CTA_PRIMARY") ?? "";
      expect(label.trim()).toBe(label);
      expect(label.length).toBeGreaterThan(0);
      expect(label.length).toBeLessThanOrEqual(16);
      expect(label.split(/\s+/).length).toBeLessThanOrEqual(4);
      expect(label).not.toMatch(/API|Key|密钥/i);
      expect(() =>
        new IntlMessageFormat(label, locale).format({}),
      ).not.toThrow();
      if (locale !== "en")
        expect(label).not.toBe(hero("en").map.get("HOME.HERO.CTA_PRIMARY"));
    });
});
