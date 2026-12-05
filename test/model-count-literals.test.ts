import { enterpriseModelCount } from "@/components/pages/navbar/enterprise/model-count";
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/*
 * A model count on a marketing page is the live catalog's number or it is
 * not printed. This file fails when somebody types one ("80+ models",
 * "87+", "100+ 模型", "14 text / 4 image / 4 video") into page copy, a
 * locale file, a meta description or /llms.txt.
 *
 * Out of scope on purpose: blog posts (dated editorial text) and the docs
 * namespaces.
 */

const ROOT = join(import.meta.dir, "..");
const I18N = join(ROOT, "public/i18n");
const LOCALES = readdirSync(I18N)
  .filter((file) => file.endsWith(".json"))
  .map((file) => file.replace(/\.json$/, ""));

type Tree = { [key: string]: Tree | string };
function leaves(node: Tree, prefix = ""): [string, string][] {
  return Object.entries(node).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "string" ? [[path, value]] : leaves(value, path);
  });
}
const load = (locale: string): Tree =>
  JSON.parse(readFileSync(join(I18N, `${locale}.json`), "utf8"));

/** Namespaces that sell the product: page copy, SEO and discovery text. */
const MARKETING = [
  "METADATA",
  "NAV",
  "HOME",
  "MODELS",
  "RANKINGS",
  "MODEL_PAGE",
  "MODEL_SEO",
  "PRICING",
  "FOOTER",
  "BADGE",
  "WELL_KNOWN",
  "ENTERPRISE",
  "STUDIO",
  "SKILLS",
  "MCP",
];
const marketing = (locale: string) =>
  leaves(load(locale)).filter(([key]) => MARKETING.includes(key.split(".")[0]));

// ICU arguments are the live values; what is left is what somebody typed.
const typed = (message: string) => message.replace(/\{[^{}]*\}/g, "");

/** The stale floors this sprint removed, in any locale's digits-plus form. */
const STALE_FLOOR = /(?<![\d.,$¥€])(80|87|100)\s?\+/;
/** A number glued to the word "models", in the two languages with real copy. */
const TYPED_COUNT_EN =
  /(?<![\d.,$¥€-])\d{1,4}\s?\+?\s+(AI |LLM |text |image |video |chat |frontier |leading |hosted )?models\b/i;
const TYPED_COUNT_ZH =
  /\d{1,4}\s?\+?\s*(多)?\s*(个|款|种)?\s*(主流|前沿|文本|图像|图片|视频)?(大)?模型/;

describe("locale files: no typed model count in marketing copy", () => {
  test("there are 18 locales and the marketing namespaces exist", () => {
    expect(LOCALES).toHaveLength(18);
    const present = new Set(
      leaves(load("en")).map(([key]) => key.split(".")[0]),
    );
    for (const namespace of MARKETING)
      expect([namespace, present.has(namespace)]).toEqual([namespace, true]);
  });

  for (const locale of LOCALES)
    test(`${locale}: no 80+ / 87+ / 100+ floor`, () => {
      const hits = marketing(locale)
        .filter(([, message]) => STALE_FLOOR.test(typed(message)))
        .map(([key]) => key);
      expect(hits).toEqual([]);
    });

  test("en: no number typed in front of 'models'", () => {
    const hits = marketing("en")
      .filter(([, message]) => TYPED_COUNT_EN.test(typed(message)))
      .map(([key]) => key);
    expect(hits).toEqual([]);
  });

  test("zh-CN: no number typed in front of 模型", () => {
    const hits = marketing("zh-CN")
      .filter(([, message]) => TYPED_COUNT_ZH.test(typed(message)))
      .map(([key]) => key);
    expect(hits).toEqual([]);
  });

  test("the patterns do catch what they are for", () => {
    for (const sample of [
      "80+ frontier models",
      "87+ models",
      "Access 100+ AI models with one key",
      "14 text models, 4 image models and 4 video models",
      "22 models",
    ])
      expect([sample, TYPED_COUNT_EN.test(sample)]).toEqual([sample, true]);
    for (const sample of [
      "87+ 模型",
      "100+ 个模型",
      "80 多款主流模型",
      "14 个文本模型",
    ])
      expect([sample, TYPED_COUNT_ZH.test(sample)]).toEqual([sample, true]);
    for (const sample of ["80+", "87 +", "100+"])
      expect([sample, STALE_FLOOR.test(sample)]).toEqual([sample, true]);
    // A price, a live argument and a per-token unit are not model counts.
    for (const sample of ["$100+ per month", "¥10,000+", "per 1M tokens"])
      expect([sample, STALE_FLOOR.test(sample)]).toEqual([sample, false]);
    expect(TYPED_COUNT_EN.test(typed("{modelCount}+ frontier models"))).toBe(
      false,
    );
    expect(TYPED_COUNT_ZH.test(typed("{modelCount}+ 前沿模型"))).toBe(false);
  });
});

describe("locale files: counts are live arguments with a count-free fallback", () => {
  test("the home tagline takes {modelCount}; its cold variant has no digit", () => {
    for (const locale of LOCALES) {
      const hero = new Map(marketing(locale));
      expect([
        locale,
        hero.get("HOME.HERO.TAGLINE")?.includes("{modelCount}"),
      ]).toEqual([locale, true]);
      expect([
        locale,
        /\d/.test(hero.get("HOME.HERO.TAGLINE_COLD") ?? "0"),
      ]).toEqual([locale, false]);
    }
  });

  test("the enterprise page prints the catalog's number or none", () => {
    expect(enterpriseModelCount(87)).toEqual({
      countKind: "known",
      count: "87",
    });
    expect(enterpriseModelCount(140)).toEqual({
      countKind: "known",
      count: "140",
    });
    expect(enterpriseModelCount(undefined)).toEqual({
      countKind: "multiple",
      count: "",
    });
    const source = readFileSync(
      join(ROOT, "src/components/pages/navbar/enterprise/model-count.ts"),
      "utf8",
    );
    expect(source).not.toContain("BASELINE");
    expect(source).not.toMatch(/\d{2,}/);
    for (const locale of ["en", "zh-CN"]) {
      const copy = new Map(marketing(locale));
      for (const key of [
        "ENTERPRISE.META.DESCRIPTION",
        "ENTERPRISE.HERO.BODY",
        "ENTERPRISE.MODELS.TITLE",
        "ENTERPRISE.FAQ.A1",
      ]) {
        const message = copy.get(key) ?? "";
        expect([key, message.includes("{count}")]).toEqual([key, true]);
        expect([
          key,
          /leading multimodal models|主流多模态模型/i.test(message),
        ]).toEqual([key, true]);
      }
    }
  });
});

describe("page source: no typed model count", () => {
  const SOURCE_ROOTS = [
    "src/components/pages/navbar",
    "src/components/layout/nav",
    "src/app/[locale]/(navbar)",
    "src/app/(discovery)",
    "src/lib/alternatives",
    "src/lib/studio",
    "src/lib/ecosystem",
    "src/lib/seo",
  ];
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory())
        return name === "__tests__" ? [] : walk(path);
      return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });
  // Comments may recount an incident ("87+ on the client"); code may not.
  const code = (source: string) =>
    source
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
  const files = SOURCE_ROOTS.flatMap((root) => walk(join(ROOT, root)));

  test("the listed pages have source files to check", () => {
    expect(files.length).toBeGreaterThan(150);
  });

  test("no '80+ models' style literal and no count baseline constant", () => {
    const hits = files.filter((file) => {
      const source = code(readFileSync(file, "utf8"));
      return (
        /\b[1-9]\d{0,3}\s?\+?\s+(AI |LLM |text |image |video |frontier )?models\b/i.test(
          source,
        ) ||
        TYPED_COUNT_ZH.test(source) ||
        /MODEL_BASELINE|MODEL_COUNT_FLOOR|FALLBACK_MODEL_COUNT/.test(source)
      );
    });
    expect(hits.map((file) => file.slice(ROOT.length + 1))).toEqual([]);
  });
});
