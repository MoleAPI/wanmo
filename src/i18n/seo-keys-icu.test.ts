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

// Namespaces this change added or rewrote.
const SCOPES = [
  "MODEL_SEO.",
  "MODELS.MARKET.",
  "HOME.QUICKSTART.",
  "HOME.INTEGRATION.PICK_",
  "MODEL_PAGE.META_",
];
const inScope = (key: string) => SCOPES.some((s) => key.startsWith(s));

describe("SEO / home keys", () => {
  const en = new Map(leaves(load("en")).filter(([k]) => inScope(k)));

  test("there are 18 locales", () => {
    expect(LOCALES).toHaveLength(18);
  });

  for (const locale of LOCALES) {
    test(`${locale}: same keys as en and valid ICU`, () => {
      const own = new Map(leaves(load(locale)).filter(([k]) => inScope(k)));
      expect([...own.keys()].sort()).toEqual([...en.keys()].sort());
      for (const [key, message] of own) {
        let error: unknown = null;
        try {
          new IntlMessageFormat(message, locale).format({
            name: "m",
            sibling: "s",
            nameSpec: "a",
            siblingSpec: "b",
            uses: "u",
            appName: "App",
            count: 2,
            modality: "LLM",
            family: "GPT",
            vendor: "V",
            date: "2026-01-01",
            baseUrl: "https://h/v1",
            host: "https://h",
            anthropic: "yes",
            model: "m",
            input: "$1",
            output: "$2",
            price: "$3",
            fixed: "no",
            free: "no",
            kind: "tokens",
            context: "1K",
            value: "1K",
          });
        } catch (e) {
          error = `${key}: ${String(e)}`;
        }
        expect(error).toBeNull();
      }
    });
  }

  test("v2.4 §6/§8 headlines: short client line, quickstart addressed to developers", () => {
    expect(en.get("HOME.INTEGRATION.PICK_TITLE")).toBe(
      "Works with your clients.",
    );
    const home = new Map(leaves(load("en")));
    expect(home.get("HOME.HOW_IT_WORKS.TITLE")).toBe("For developers:");
    expect(home.get("HOME.HOW_IT_WORKS.SUBTITLE")).toBe(
      "from sign-up to your first request.",
    );
    const zh = new Map(leaves(load("zh-CN")));
    expect(zh.get("HOME.INTEGRATION.PICK_TITLE")).toBe("兼容你常用的客户端");
    expect(zh.get("HOME.HOW_IT_WORKS.TITLE")).toBe("给开发者的极速接入：");
    expect(zh.get("HOME.HOW_IT_WORKS.SUBTITLE")).toBe("从注册到首个请求。");
  });
});
