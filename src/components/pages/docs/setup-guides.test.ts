import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { IntlMessageFormat } from "intl-messageformat";
import { DOCS_REGISTRY } from "@/i18n/registry";
import { env } from "@/lib/config/env";
import {
  getSetupGuide,
  SETUP_GUIDES,
  type SetupGuide,
  type SetupStep,
} from "./setup-guides";
import {
  guideAddressLines,
  guideAddressText,
  guideClientLabel,
  guideProtocol,
  setupPromptValues,
} from "./setup-prompt";

const DIR = join(import.meta.dir, "../../../../public/i18n");
const LOCALES = readdirSync(DIR)
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.replace(/\.json$/, ""));

type Tree = { [key: string]: Tree | string };
const load = (locale: string): Tree =>
  JSON.parse(readFileSync(join(DIR, `${locale}.json`), "utf8"));
const lookup = (tree: Tree, path: string) =>
  path
    .split(".")
    .reduce<Tree | string | undefined>(
      (node, part) =>
        node && typeof node === "object" ? node[part] : undefined,
      tree,
    );

const guide = (slug: string): SetupGuide => {
  const found = getSetupGuide(slug);
  if (!found) throw new Error(`missing guide ${slug}`);
  return found;
};
const stepCode = (steps: SetupStep[]) =>
  steps
    .flatMap((s) => [
      s.code?.value,
      ...(s.osCode ? Object.values(s.osCode).map((c) => c.value) : []),
    ])
    .filter(Boolean)
    .join("\n");
const allCode = (g: SetupGuide) =>
  [
    stepCode(g.steps),
    ...(g.sections ?? []).map((s) => stepCode(s.steps)),
    g.agentConfig?.value ?? "",
  ].join("\n");

// Every translation key a guide page can render.
function guideKeys(g: SetupGuide): string[] {
  const steps = (list: SetupStep[]) =>
    list.flatMap((s) => [s.titleKey, s.bodyKey]);
  return [
    g.titleKey,
    g.subtitleKey,
    g.badgeKey,
    `${g.i18nPrefix}.META.TITLE`,
    `${g.i18nPrefix}.META.DESCRIPTION`,
    `${g.i18nPrefix}.META.KEYWORDS`,
    ...steps(g.steps),
    ...(g.install
      ? [g.install.titleKey, g.install.descKey, ...steps(g.install.steps)]
      : []),
    ...(g.sections ?? []).flatMap((s) => [
      s.titleKey,
      s.descKey,
      ...steps(s.steps),
    ]),
    ...(g.gotchaKeys ?? []),
    ...(g.faq ?? []).flatMap((f) => [f.questionKey, f.answerKey]),
    ...(g.notice ? [g.notice.titleKey, g.notice.bodyKey] : []),
    ...(g.troubleshooting ?? []).flatMap((r) => [
      r.symptomKey,
      r.checkKey,
      r.fixKey,
    ]),
  ];
}

const SHARED_KEYS = [
  "COMPAT_GEMINI",
  "MODELS_TITLE",
  "MODELS_DESC",
  "AI_COPY_TITLE",
  "AI_COPY_BUTTON",
  "AI_COPY_DONE",
  "AI_COPY_PREVIEW",
  "AI_PROMPT",
  "VERIFIED_TITLE",
  "VERIFIED_VERSION",
  "VERIFIED_PROTOCOL",
  "VERIFIED_REVIEWED",
  "VERIFIED_SOURCES",
  "STATUS_DOCS_ONLY",
  "RELATED_GUIDES",
  "TROUBLESHOOTING",
  "TS_COL_SYMPTOM",
  "TS_COL_CHECK",
  "TS_COL_FIX",
].map((leaf) => `DOCS.SETUP_GUIDE.${leaf}`);

const WAVE2 = ["dsh", "dsh-desktop", "workbuddy", "amp", "goose", "pi"];
const NEW_SLUGS = ["dsh-desktop", "amp", "goose", "pi"];

describe("wave-2 client guides", () => {
  test("every new slug is a routable, dated, sitemap-listed guide", () => {
    for (const slug of [...WAVE2, ...NEW_SLUGS]) {
      const g = guide(slug);
      expect(g.href).toEqual({
        pathname: "/docs/integrations/[slug]",
        params: { slug },
      });
      const entry = DOCS_REGISTRY.find(
        (doc) => doc.slug === `docs/integrations/${slug}`,
      );
      expect(entry?.date).toBe("2026-11-29");
      expect(entry?.path).toEqual(g.href);
    }
    expect(new Set(SETUP_GUIDES.map((g) => g.slug)).size).toBe(
      SETUP_GUIDES.length,
    );
  });

  test("P0 and P1 guides state what they were checked against", () => {
    for (const slug of WAVE2) {
      const g = guide(slug);
      expect(g.verification?.reviewed).toBe("2026-11-29");
      expect(g.verification?.sources.length).toBeGreaterThan(0);
      for (const source of g.verification?.sources ?? [])
        expect(source.url).toStartWith("https://");
      // Six-row error table: path, version segment, auth, discovery, tools, 429.
      expect(g.troubleshooting).toHaveLength(6);
      expect(g.steps.length).toBeGreaterThanOrEqual(4);
    }
    expect(guide("dsh").verification?.version).toContain("0.2.2-rc.5");
    expect(guide("dsh-desktop").verification?.version).toContain("v0.14.1");
  });

  test("DSH covers Web, the community TUI and cordis.patch.yml", () => {
    const dsh = guide("dsh");
    expect(dsh.baseUrl).toBe(`${env.apiUrl}/v1`);
    expect(dsh.apiPath).toBeUndefined();
    expect(dsh.steps[0].code?.value).toBe("npx @deepseek-ai/dsh web");
    expect(dsh.sections?.map((s) => s.id)).toEqual(["tui", "auto-config"]);
    const code = allCode(dsh);
    expect(code).toContain("dsh-tui");
    expect(code).toContain("/provider");
    expect(code).toContain("Protocol: openai-completions");
    expect(code).toContain("$DSH_HOME/profiles/web/cordis.patch.yml");
    expect(code).toContain("apiKeyEnv: WANMO_API_KEY");
    expect(code).toContain(`baseURL: ${env.apiUrl}/v1`);
    expect(code).not.toContain("/v1/chat/completions");
  });

  test("DSH and DSH Desktop are separate slugs that link to each other", () => {
    expect(guide("dsh").relatedGuides).toEqual(["dsh-desktop"]);
    expect(guide("dsh-desktop").relatedGuides).toEqual(["dsh"]);
    expect(guide("dsh-desktop").i18nPrefix).toBe("DOCS.DSH_DESKTOP");
    const en = load("en");
    // The separate Electron data directory is spelled out.
    expect(lookup(en, "DOCS.DSH_DESKTOP.GOTCHA_1")).toContain(
      "profiles/desktop",
    );
    expect(lookup(en, "DOCS.DSH_DESKTOP.GOTCHA_1")).toContain("~/.dsh");
  });

  test("WorkBuddy separates the Custom protocol switch from Tool calling", () => {
    const wb = guide("workbuddy");
    expect(guideAddressLines(wb)).toEqual([
      { label: "URL (Custom protocol off)", value: `${env.apiUrl}/v1` },
      {
        label: "URL (Custom protocol on)",
        value: `${env.apiUrl}/v1/chat/completions`,
      },
    ]);
    const code = allCode(wb);
    expect(code).toContain(`Custom protocol OFF: ${env.apiUrl}/v1\n`);
    expect(code).toContain(
      `Custom protocol ON:  ${env.apiUrl}/v1/chat/completions`,
    );
    // International and China edition paths differ.
    expect(code).toContain("~/.workbuddy-ai/models.json");
    expect(code).toContain("~/.workbuddy/models.json");
    expect(code).toContain("%USERPROFILE%\\.workbuddy-ai\\models.json");
    expect(wb.sections?.[0].id).toBe("models-json");
    expect(wb.faq).toHaveLength(3);
    const en = load("en");
    expect(lookup(en, "DOCS.WORKBUDDY.STEP_4_DESC")).toContain("Tool calling");
    expect(lookup(en, "DOCS.WORKBUDDY.STEP_3_DESC")).toContain(
      "Custom protocol",
    );
  });
});

describe("corrected guides", () => {
  test("Claude Code uses the bare root address, never /v1", () => {
    const cc = guide("claude-code");
    expect(cc.baseUrl).toBe(env.apiUrl);
    expect(cc.baseUrl).not.toMatch(/\/v1$/);
    expect(cc.compatibility.messages).toBe(true);
    expect(cc.compatibility.chatCompletions).toBeUndefined();
    const settings = JSON.parse(cc.agentConfig?.value ?? "{}");
    expect(settings.env.ANTHROPIC_BASE_URL).toBe(env.apiUrl);
    expect(Object.keys(settings.env)).toEqual(
      expect.arrayContaining([
        "ANTHROPIC_BASE_URL",
        "ANTHROPIC_API_KEY",
        "ANTHROPIC_MODEL",
      ]),
    );
    expect(guideProtocol(cc.compatibility)).toBe("Anthropic Messages");
  });

  test("Codex is a wanmo Responses provider with no legacy naming", () => {
    const codex = guide("codex");
    const toml = codex.steps[1].code?.value ?? "";
    expect(toml).toContain('model_provider = "wanmo"');
    expect(toml).toContain("[model_providers.wanmo]");
    expect(toml).toContain('wire_api = "responses"');
    expect(toml).toContain(`base_url = "${env.apiUrl}/v1"`);
    expect(toml).toContain('env_key = "WANMO_API_KEY"');
    expect(allCode(codex)).toContain('WANMO_API_KEY="YOUR_API_KEY"');
    expect(codex.compatibility.responses).toBe(true);
    expect(codex.compatibility.chatCompletions).toBeUndefined();
    expect(JSON.stringify(SETUP_GUIDES)).not.toMatch(/unorouter/i);
  });

  test("OpenCode shows the current jsonc format apart from the legacy one", () => {
    const oc = guide("opencode");
    expect(stepCode(oc.steps)).toContain('"npm": "@ai-sdk/openai-compatible"');
    const current = stepCode(oc.sections?.[0].steps ?? []);
    expect(oc.sections?.[0].id).toBe("opencode-jsonc");
    expect(current).toContain(
      '"package": "@opencode/ai/providers/openai-compatible"',
    );
    expect(current).toContain(`"baseURL": "${env.apiUrl}/v1"`);
    expect(current).not.toContain("@ai-sdk/openai-compatible");
    expect(oc.notice?.type).toBe("info");
  });

  test("SillyTavern takes the base address, Janitor AI the full one", () => {
    const st = guide("sillytavern");
    const janitor = guide("janitor-ai");
    expect(guideAddressText(st)).toBe(`${env.apiUrl}/v1`);
    expect(guideAddressText(janitor)).toBe(`${env.apiUrl}/v1/chat/completions`);
    expect(allCode(st)).not.toContain("/chat/completions");
    expect(allCode(janitor)).toContain(`${env.apiUrl}/v1/chat/completions`);
    expect(st.relatedGuides).toEqual(["janitor-ai"]);
    expect(janitor.relatedGuides).toEqual(["sillytavern"]);
  });

  test("Roo Code keeps its URL and carries the end-of-maintenance notice", () => {
    const roo = guide("roo-code");
    expect(roo.href).toEqual({
      pathname: "/docs/integrations/[slug]",
      params: { slug: "roo-code" },
    });
    expect(roo.notice?.type).toBe("warn");
    expect(roo.notice?.guides).toEqual(["cline", "kilo-code"]);
    for (const slug of roo.notice?.guides ?? [])
      expect(getSetupGuide(slug)).toBeDefined();
    const en = load("en");
    expect(lookup(en, "DOCS.ROO_CODE.SUNSET_TITLE")).toContain("2026-05-15");
    expect(lookup(en, "DOCS.ROO_CODE.META.TITLE")).toContain("2026-05-15");
  });

  test("Chatbox keeps API Host and API Path on separate lines", () => {
    expect(guideAddressLines(guide("chatbox"))).toEqual([
      { label: "API Host", value: env.apiUrl },
      { label: "API Path", value: "/v1/chat/completions" },
    ]);
  });

  test("Gemini CLI is labelled Gemini native, not Chat Completions", () => {
    const gemini = guide("gemini-cli");
    expect(gemini.compatibility.gemini).toBe(true);
    expect(gemini.compatibility.chatCompletions).toBeUndefined();
    expect(gemini.baseUrl).toBe(env.apiUrl);
    expect(guideProtocol(gemini.compatibility)).toBe("Gemini native");
  });

  test("Goose splits host and path; Pi and Amp never merge address forms", () => {
    expect(guideAddressLines(guide("goose"))).toEqual([
      { label: "OPENAI_HOST", value: env.apiUrl },
      { label: "OPENAI_BASE_PATH", value: "v1/chat/completions" },
    ]);
    expect(allCode(guide("pi"))).toContain('"api": "openai-completions"');
    expect(guideAddressText(guide("amp"))).toBe(
      `OpenAI-type route: ${env.apiUrl}/v1; Anthropic-type route: ${env.apiUrl}`,
    );
  });

  test("no guide ships a real key", () => {
    const dump = JSON.stringify(SETUP_GUIDES);
    expect(dump).not.toMatch(/sk-[A-Za-z0-9_-]{12,}/);
    expect(dump).not.toMatch(/Bearer\s+[A-Za-z0-9_-]{20,}/);
  });

  test("prompt helpers", () => {
    expect(guideClientLabel("DSH", "0.2.2")).toBe("DSH (0.2.2)");
    expect(guideClientLabel("Amp")).toBe("Amp");
    expect(guideProtocol({ responses: true })).toBe("OpenAI Responses");
    expect(guideProtocol({ chatCompletions: true, messages: true })).toBe(
      "OpenAI Chat Completions",
    );
  });
});

describe("guide copy in 18 locales", () => {
  const keys = [
    ...new Set([...SETUP_GUIDES.flatMap(guideKeys), ...SHARED_KEYS]),
  ];
  const en = load("en");
  const placeholders = (message: string) =>
    [...message.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  const values = {
    appName: "App",
    apiUrl: "https://h",
    app: "X",
    client: "C",
    protocol: "P",
    address: "A",
    modelsUrl: "u",
    guideUrl: "u",
    pricingUrl: "u",
    llmsUrl: "u",
  };

  test("there are 18 locales", () => {
    expect(LOCALES).toHaveLength(18);
  });

  // The client message pruner (src/i18n/client-messages.ts) recognises a guide
  // by a plain-string TITLE. Precompiled, a title with a placeholder is no
  // longer a string, and the whole guide vanishes from the client bundle.
  test("guide titles and badges carry no placeholder in any locale", () => {
    for (const locale of LOCALES) {
      const tree = load(locale);
      for (const g of SETUP_GUIDES)
        for (const key of [g.titleKey, g.badgeKey]) {
          const message = lookup(tree, key);
          expect([locale, key, typeof message]).toEqual([
            locale,
            key,
            "string",
          ]);
          expect([locale, key, String(message).includes("{")]).toEqual([
            locale,
            key,
            false,
          ]);
        }
    }
  });

  for (const locale of LOCALES) {
    test(`${locale}: every guide key exists, is valid ICU and keeps its placeholders`, () => {
      const tree = load(locale);
      for (const key of keys) {
        const message = lookup(tree, key);
        if (typeof message !== "string" || !message)
          throw new Error(`${locale}: missing ${key}`);
        const source = lookup(en, key);
        if (typeof source !== "string") throw new Error(`en: missing ${key}`);
        expect([key, placeholders(message)]).toEqual([
          key,
          placeholders(source),
        ]);
        // Guide strings render through plain t(): a tag would throw.
        expect([key, message.includes("<")]).toEqual([key, false]);
        expect(() =>
          new IntlMessageFormat(message, locale).format(values),
        ).not.toThrow();
      }
    });
  }
});

describe("v2.5 item 4: Send to your AI follows the served host", () => {
  const guide = getSetupGuide("opencode");
  if (!guide) throw new Error("opencode guide missing");

  test("test.wanmo.ai copies test.wanmo.ai links, wanmo.ai copies wanmo.ai", () => {
    const onTest = setupPromptValues(
      guide,
      "en",
      "OpenCode",
      "https://test.wanmo.ai",
    );
    expect(onTest.llmsUrl).toBe("https://test.wanmo.ai/llms.txt");
    expect(onTest.guideUrl).toBe(
      "https://test.wanmo.ai/en/docs/integrations/opencode",
    );
    expect(onTest.modelsUrl).toBe("https://test.wanmo.ai/en/models");
    const onProd = setupPromptValues(
      guide,
      "zh-CN",
      "OpenCode",
      "https://wanmo.ai/",
    );
    expect(onProd.llmsUrl).toBe("https://wanmo.ai/llms.txt");
    expect(onProd.pricingUrl).toStartWith("https://wanmo.ai/zh-CN/");
    // The API address is the gateway, never the site host.
    expect(onTest.address).toBe(onProd.address);
  });

  test("the formatted prompt carries the test host in every locale", () => {
    for (const locale of LOCALES) {
      const message = lookup(load(locale), "DOCS.SETUP_GUIDE.AI_PROMPT");
      const values = setupPromptValues(
        guide,
        "en",
        "OpenCode",
        "https://test.wanmo.ai",
      );
      const text = String(
        new IntlMessageFormat(message, locale).format(values),
      );
      expect(text).toContain("https://test.wanmo.ai/llms.txt");
      expect(text).not.toContain("https://wanmo.ai/");
    }
  });
});
