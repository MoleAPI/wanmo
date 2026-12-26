import { guideContent } from "./guide-content";
import { matchesGuide } from "./guide-search";
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { IntlMessageFormat } from "intl-messageformat";
import { guideModels } from "./guide-models";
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
  guideProtocolNoteKey,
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
  "MODELS_UNAVAILABLE",
  "MODELS_DESC",
  "AI_COPY_TITLE",
  "AI_COPY_SUBTITLE",
  "AI_COPY_BADGE",
  "PROTOCOL_NOTE_CHAT",
  "PROTOCOL_NOTE_RESPONSES",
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
      // Pi was re-read for the Responses pass (wave-4 section 1.3).
      expect(g.verification?.reviewed).toBe(
        slug === "pi" ? "2026-11-30" : "2026-11-29",
      );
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

  test("API recommendations follow endpoints, availability and price, not web chat", () => {
    const paid = {
      model_name: "paid",
      type: "text",
      supported_endpoint_types: ["openai"],
      is_free: false,
      chat: false,
      online: true,
      release_ts: 0,
    };
    const free = { ...paid, model_name: "sample:free", is_free: true };
    const catalog = [
      paid,
      free,
      { ...paid, online: false },
      { ...paid, type: "image" },
      { ...paid, release_ts: Date.now() + 60000 },
      { ...paid, model_name: 'invalid"id' },
      { ...paid, supported_endpoint_types: ["gemini"] },
    ];
    expect(guideModels(catalog, guide("open-webui"))).toEqual([free, paid]);
    const newer = Array.from({ length: 5 }, (_, n) => ({
      ...paid,
      model_name: "new-" + n,
      release_ts: 1,
    }));
    const app = guide("chatbox");
    const shown = guideModels([...catalog, ...newer], app, paid.model_name);
    expect(shown).toEqual([free, paid, ...newer.slice(0, 3)]);
    expect(guideModels(catalog.slice(1), app, paid.model_name)).toEqual([free]);
    expect(guideModels(catalog, guide("codex"))).toEqual([]);
    expect(guideModels([], guide("opencode"))).toEqual([]);
    expect(guideModels(catalog, guide("claude-code"))).toEqual([]);
    const messages = { ...free, supported_endpoint_types: ["anthropic"] };
    expect(guideModels([messages], guide("claude-code"))).toEqual([messages]);
  });

  test("OpenCode shows the current jsonc format apart from the legacy one", () => {
    const oc = guide("opencode");
    expect(stepCode(oc.sections?.[0].steps ?? [])).toContain(
      '"npm": "@ai-sdk/openai"',
    );
    const current = stepCode(oc.steps);
    expect(oc.sections?.[0].id).toBe("opencode-v1");
    expect(current).toContain(
      '"package": "@opencode/ai/providers/openai-compatible/responses"',
    );
    expect(current).toContain(`"baseURL": "${env.apiUrl}/v1"`);
    expect(current).not.toContain("@ai-sdk/");
    const config = JSON.parse(oc.steps[0].code!.value);
    const chat = JSON.parse(oc.steps[0].code!.chatValue!);
    expect(chat.providers[env.appName.toLowerCase()].package).toBe(
      "@opencode/ai/providers/openai-compatible",
    );
    for (const { value } of Object.values(oc.steps[1].osCode!)) {
      expect(value).not.toContain("YOUR_API_KEY");
      expect(value).toContain("opencode models");
    }
    expect(config.providers[env.appName.toLowerCase()].env).toEqual([
      "WANMO_API_KEY",
    ]);
    expect(config.providers[env.appName.toLowerCase()].models).toEqual({
      YOUR_MODEL_ID: {},
    });
    expect(oc.steps.filter((step) => step.image)).toHaveLength(3);
    for (const step of oc.steps) {
      if (step.image)
        expect(
          readFileSync("public" + step.image.src)
            .subarray(8, 12)
            .toString(),
        ).toBe("WEBP");
    }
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
    expect(allCode(guide("pi"))).toContain('"api": "openai-responses"');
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
    // Responses wins only when the guide says its steps configure it.
    const both = { chatCompletions: true, responses: true };
    expect(guideProtocol(both)).toBe("OpenAI Chat Completions");
    expect(guideProtocol(both, true)).toBe("OpenAI Responses");
    expect(guideProtocol({ chatCompletions: true }, true)).toBe(
      "OpenAI Chat Completions",
    );
  });
});

/*
 * Wave-4 section 1.3: which OpenAI route each guide configures. Responses goes
 * first only where the client documents a Responses mode for a custom base
 * URL; a client whose connection sends Chat Completions only stays there and
 * says why in one line; native protocols are left alone.
 */
describe("protocol audit: Responses first, by what each client speaks", () => {
  const RESPONSES_FIRST = ["cherry-studio", "opencode", "pi"];
  const CHAT_ONLY = ["sillytavern", "janitor-ai", "cline", "roo-code"];
  const legacy = (g: SetupGuide) =>
    g.sections?.find((s) => s.id === "legacy-chat-completions");
  const en = load("en");
  const zh = load("zh-CN");

  test("the two lists are exactly the flagged guides", () => {
    const flagged = (key: "responsesFirst" | "chatCompletionsOnly") =>
      SETUP_GUIDES.filter((g) => g[key])
        .map((g) => g.slug)
        .sort();
    expect(flagged("responsesFirst")).toEqual([...RESPONSES_FIRST].sort());
    expect(flagged("chatCompletionsOnly")).toEqual([...CHAT_ONLY].sort());
  });

  test("a Responses-first guide lists both routes and reports Responses", () => {
    for (const slug of RESPONSES_FIRST) {
      const g = guide(slug);
      expect([slug, g.compatibility.responses]).toEqual([slug, true]);
      expect([slug, g.compatibility.chatCompletions]).toEqual([slug, true]);
      expect([slug, g.chatCompletionsOnly]).toEqual([slug, undefined]);
      expect(guideProtocol(g.compatibility, g.responsesFirst)).toBe(
        "OpenAI Responses",
      );
      expect(guideProtocolNoteKey(g)).toBe(
        "DOCS.SETUP_GUIDE.PROTOCOL_NOTE_RESPONSES",
      );
      expect(
        setupPromptValues(g, "en", slug, "https://wanmo.ai").protocol,
      ).toBe(
        slug === "opencode"
          ? "OpenAI Responses / Chat Completions"
          : "OpenAI Responses",
      );
      // Checked against a source, and the base address is unchanged.
      expect(g.verification?.sources.length).toBeGreaterThan(0);
      expect(g.baseUrl).toBe(`${env.apiUrl}/v1`);
    }
  });

  test("Codex stays a Responses-only provider", () => {
    const codex = guide("codex");
    expect(codex.steps[1].code?.value).toContain('wire_api = "responses"');
    expect(guideProtocol(codex.compatibility)).toBe("OpenAI Responses");
    expect(guideProtocolNoteKey(codex)).toBe(
      "DOCS.SETUP_GUIDE.PROTOCOL_NOTE_RESPONSES",
    );
    expect(legacy(codex)).toBeUndefined();
    expect(allCode(codex)).not.toContain("chat/completions");
  });

  test("OpenCode keeps both 2.x choices in one step and the 1.x alternative together", () => {
    const oc = guide("opencode");
    expect(oc.steps[0].code?.chatValue).toContain(
      '"@opencode/ai/providers/openai-compatible"',
    );
    expect(oc.steps[0].code?.value).toContain("openai-compatible/responses");
    expect(oc.sections?.map((s) => s.id)).toEqual(["opencode-v1"]);
    const v1 = stepCode(oc.sections?.[0].steps ?? []);
    expect(v1).toContain('"npm": "@ai-sdk/openai-compatible"');
    expect(v1).not.toContain('"package"');
  });

  test("Cherry Studio 2 uses Chat Completions in English and preserves translated legacy options", () => {
    const cherry = guide("cherry-studio");
    expect(stepCode(cherry.steps)).toContain("Provider Type: OpenAI-Response");
    const fallback = stepCode(legacy(cherry)?.steps ?? []);
    expect(fallback).toContain("Provider Type: OpenAI\n");
    expect(fallback).toContain(`API Host: ${env.apiUrl}/v1`);
    expect(lookup(en, "DOCS.CHERRY_STUDIO.STEP_2_DESC")).toContain(
      "/v1/chat/completions",
    );
  });

  test("Pi: the sample uses openai-responses, the chat adapter stays listed", () => {
    const pi = stepCode(guide("pi").steps);
    expect(pi).toContain('"api": "openai-responses"');
    expect(pi.indexOf("Responses (api: openai-responses)")).toBeLessThan(
      pi.indexOf("Chat Completions (api: openai-completions)"),
    );
    expect(pi).toContain(
      `Gemini native:                              ${env.apiUrl}/v1beta`,
    );
  });

  test("native protocols are untouched", () => {
    const cc = guide("claude-code");
    expect(cc.baseUrl).toBe(env.apiUrl);
    expect(guideProtocol(cc.compatibility, cc.responsesFirst)).toBe(
      "Anthropic Messages",
    );
    expect(cc.agentConfig?.value).not.toContain("/v1");
    const gemini = guide("gemini-cli");
    expect(gemini.baseUrl).toBe(env.apiUrl);
    expect(allCode(gemini)).toContain("GOOGLE_GEMINI_BASE_URL");
    expect(guideProtocol(gemini.compatibility, gemini.responsesFirst)).toBe(
      "Gemini native",
    );
    for (const g of [cc, gemini]) {
      expect(g.compatibility.responses).toBeUndefined();
      expect(guideProtocolNoteKey(g)).toBeNull();
      expect(allCode(g)).not.toContain("/v1/responses");
    }
  });

  test("Chat-Completions-only clients stay there and say why", () => {
    for (const slug of CHAT_ONLY) {
      const g = guide(slug);
      expect([slug, g.compatibility.chatCompletions]).toEqual([slug, true]);
      expect([slug, g.compatibility.responses]).toEqual([slug, undefined]);
      expect([slug, g.responsesFirst]).toEqual([slug, undefined]);
      expect(guideProtocol(g.compatibility, g.responsesFirst)).toBe(
        "OpenAI Chat Completions",
      );
      expect(guideProtocolNoteKey(g)).toBe(
        "DOCS.SETUP_GUIDE.PROTOCOL_NOTE_CHAT",
      );
      expect(allCode(g)).not.toContain("/responses");
      expect(allCode(g)).not.toContain("openai-responses");
      expect(legacy(g)).toBeUndefined();
    }
    expect(guideAddressText(guide("janitor-ai"))).toBe(
      `${env.apiUrl}/v1/chat/completions`,
    );
    for (const tree of [en, zh]) {
      const note = String(lookup(tree, "DOCS.SETUP_GUIDE.PROTOCOL_NOTE_CHAT"));
      expect(note).toContain("/v1/chat/completions");
      expect(note).toContain("{client}");
      // One sentence, scoped to the connection the guide configures.
      expect(note.match(/[.。]/g)?.length).toBe(1);
    }
  });

  test("no other guide was moved off its route or given a claim", () => {
    const touched = new Set([...RESPONSES_FIRST, ...CHAT_ONLY, "codex"]);
    for (const g of SETUP_GUIDES) {
      if (touched.has(g.slug) || g.customComponent) continue;
      expect([g.slug, guideProtocolNoteKey(g)]).toEqual([g.slug, null]);
      expect([g.slug, allCode(g).includes("/v1/responses")]).toEqual([
        g.slug,
        false,
      ]);
    }
    // RisuAI and Chub stay on Chat Completions without an "only" claim:
    // RisuAI has a Responses format of its own, Chub is unverified.
    for (const slug of ["risuai", "chub"]) {
      const g = guide(slug);
      expect(g.chatCompletionsOnly).toBeUndefined();
      expect(guideProtocol(g.compatibility, g.responsesFirst)).toBe(
        "OpenAI Chat Completions",
      );
    }
  });
});

describe("developer library guides", () => {
  const en = load("en");
  const text = (key: string) => {
    const val = lookup(en, key);
    return typeof val === "string"
      ? val.replaceAll("{appName}", env.appName).replaceAll("{apiUrl}", env.apiUrl)
      : "undefined";
  };

  test("ellmer R guide pins 0.5.2, uses chat_openai_compatible with raw credentials closure, and defaults to dry run", () => {
    const source = guide("ellmer");
    const content = guideContent(source, "en", text);
    const entry = DOCS_REGISTRY.find(
      (doc) => doc.slug === "docs/integrations/ellmer",
    );
    expect(entry?.date).toBe("2026-12-23");
    expect(source.category).toBe("general");
    expect(source.baseUrl).toBe(`${env.apiUrl}/v1`);
    expect(source.compatibility).toEqual({
      chatCompletions: true,
      streaming: true,
    });
    expect(source.verification?.version).toContain(
      "815d3d1e77d629fe28523f5c785c690447089de3",
    );
    expect(content.exampleModel).toBeUndefined();
    expect(source.recommendedModels).toEqual([]);
    expect(content.steps[1].code?.value).toBe(`${env.apiUrl}/v1`);
    const sample = content.steps[2].code?.value ?? "";
    expect(sample).toContain("ellmer::chat_openai_compatible(");
    expect(sample).not.toContain("ellmer::chat_openai(");
    expect(sample).toContain("credentials = function() key");
    expect(sample).not.toContain('paste0("Bearer ", key)');
    expect(sample).not.toMatch(/\bapi_key\s*=/);
    expect(sample).toContain("options(ellmer_max_tries = 1L)");
    expect(sample).not.toContain("old_opts");
    expect(sample).not.toContain("on.exit(");
    expect(sample).not.toContain("max_tokens");
    expect(sample).not.toContain("gpt-4o-mini");
    expect(sample).toContain("model: not selected");
    expect(sample).toContain('echo = "none"');
    expect(sample).toContain("which may incur charges");
    expect(sample).not.toContain("billable call");
    expect(sample).toContain("Print reply length, not the reply or key");
    expect(sample).not.toContain("No output, header, or credential logging");
    expect(sample).toContain("WANMO_MODEL");
    expect(sample).toContain("WANMO_API_KEY");
    expect(sample).not.toContain("OPENAI_API_KEY");
    const dryIdx = sample.indexOf('if (!("--send" %in% args))');
    const modelIdx = sample.indexOf('Sys.getenv("WANMO_MODEL"');
    const keyIdx = sample.indexOf('Sys.getenv("WANMO_API_KEY"');
    expect(dryIdx).toBeGreaterThan(-1);
    expect(modelIdx).toBeGreaterThan(dryIdx);
    expect(keyIdx).toBeGreaterThan(dryIdx);
    const allText = [
      content.intro ?? "",
      ...content.steps.map((s) => `${s.title} ${s.body} ${s.alt ?? ""}`),
      ...content.issues,
    ].join("\n");
    expect(allText).toContain("R/utils-auth.R:81-82");
    expect(allText).toContain("R/provider-openrouter.R:145-149");
    expect(allText).not.toContain("R/provider-openrouter.R:143-147");
    expect(allText).toContain("2027-01-14");
    expect(allText).toContain("do not infer an equivalent Wanmo retirement date");
    expect(allText).toContain("Luna");
    expect(allText).toContain("Stop if your chosen model is unavailable");
    expect(allText).toContain("disables console echo and requests non-streaming");
    expect(allText).not.toContain("no logging");
    expect(allText).not.toContain("paid example");
    expect(allText).not.toContain("experimental_bearer_token");
    expect(
      source.verification?.sources.some(
        (s) => s.url === "https://developers.openai.com/api/docs/deprecations",
      ),
    ).toBe(true);
    expect(text("DOCS.ELLMER.META.KEYWORDS")).not.toContain("gpt-4o-mini");
    expect(text("DOCS.ELLMER.STEP_3_DESC")).toContain(
      "disables console echo and requests non-streaming",
    );
    expect(text("DOCS.ELLMER.STEP_3_DESC")).not.toContain(
      "suppresses console echo only",
    );
    expect(text("DOCS.ELLMER.STEP_4_DESC")).toContain("2027-01-14");
    expect(text("DOCS.ELLMER.STEP_4_DESC")).toContain("stop if unavailable");
  });

  test("RubyLLM guide pins 2.2.3, forces openai + chat_completions, reads bundled catalog, and disables retries/fallbacks", () => {
    const source = guide("rubyllm");
    const content = guideContent(source, "en", text);
    const entry = DOCS_REGISTRY.find(
      (doc) => doc.slug === "docs/integrations/rubyllm",
    );
    expect(entry?.date).toBe("2026-12-23");
    expect(source.category).toBe("general");
    expect(source.baseUrl).toBe(`${env.apiUrl}/v1`);
    expect(source.compatibility).toEqual({
      chatCompletions: true,
      streaming: true,
    });
    expect(source.verification?.version).toContain(
      "2af24ff4b7e1e41d495e74cd3644bdf2c2b0d602",
    );
    expect(content.exampleModel).toBeUndefined();
    expect(source.recommendedModels).toEqual([]);
    expect(content.steps[1].code?.value).toBe(`${env.apiUrl}/v1`);
    const sample = content.steps[2].code?.value ?? "";
    expect(sample).toContain("provider: :openai");
    expect(sample).toContain("protocol: :chat_completions");
    expect(sample).toContain("assume_model_exists: true");
    expect(sample).toContain("config.model_registry_file = nil");
    expect(sample).toContain("config.model_registry_store = nil");
    expect(sample).toContain("config.max_retries = 0");
    expect(sample).toContain(".with_fallbacks(nil)");
    expect(sample).not.toContain("with_max_output_tokens");
    expect(sample).not.toContain("gpt-4o-mini");
    expect(sample).toContain("model: not selected");
    expect(sample).toContain("chat.model_id == model_id");
    expect(sample).not.toContain("Models.refresh");
    expect(sample).toContain("which may incur charges");
    expect(sample).not.toContain("billable call");
    expect(sample).toContain("Print reply length, not the reply or key");
    expect(sample).not.toContain("No output, header, or credential logging");
    expect(sample).toContain("WANMO_MODEL");
    expect(sample).toContain("WANMO_API_KEY");
    expect(sample).not.toContain("OPENAI_API_KEY");
    const dryIdx = sample.indexOf('unless ARGV.include?("--send")');
    const modelIdx = sample.indexOf('ENV.fetch("WANMO_MODEL"');
    const keyIdx = sample.indexOf('ENV.fetch("WANMO_API_KEY"');
    const reqIdx = sample.indexOf('require "ruby_llm"');
    const guardIdx = sample.indexOf("chat.model_id == model_id");
    const askIdx = sample.indexOf("chat.ask(");
    expect(dryIdx).toBeGreaterThan(-1);
    expect(modelIdx).toBeGreaterThan(dryIdx);
    expect(keyIdx).toBeGreaterThan(dryIdx);
    expect(reqIdx).toBeGreaterThan(keyIdx);
    expect(guardIdx).toBeGreaterThan(reqIdx);
    expect(askIdx).toBeGreaterThan(guardIdx);
    const allText = [
      content.intro ?? "",
      ...content.steps.map((s) => `${s.title} ${s.body} ${s.alt ?? ""}`),
      ...content.issues,
    ].join("\n");
    expect(allText).toContain("lib/ruby_llm/models.rb");
    expect(allText).toContain("lib/ruby_llm/chat.rb:60");
    expect(allText).toContain("2027-01-14");
    expect(allText).toContain("do not infer an equivalent Wanmo retirement date");
    expect(allText).toContain("Luna");
    expect(allText).toContain("Stop if your chosen model is unavailable");
    expect(allText).toContain("non-streaming");
    expect(allText).not.toContain("no logging");
    expect(allText).not.toContain("paid example");
    expect(allText).not.toContain("experimental_bearer_token");
    expect(
      source.verification?.sources.some(
        (s) => s.url === "https://developers.openai.com/api/docs/deprecations",
      ),
    ).toBe(true);
    expect(text("DOCS.RUBYLLM.META.KEYWORDS")).not.toContain("gpt-4o-mini");
    expect(text("DOCS.RUBYLLM.STEP_4_DESC")).toContain("2027-01-14");
    expect(text("DOCS.RUBYLLM.STEP_4_DESC")).toContain("stop if unavailable");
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
    endpoint: "/v1/chat/completions",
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

  test("non-indexed sites link AI to rendered instructions instead of disabled feeds", () => {
    const values = setupPromptValues(
      guide,
      "en",
      "OpenCode",
      "https://staging.example.com",
      true,
    );
    expect(values.llmsUrl).toBe(values.guideUrl + "#step-1");
  });

  test("staging.example.com copies staging.example.com links, wanmo.ai copies wanmo.ai", () => {
    const onTest = setupPromptValues(
      guide,
      "en",
      "OpenCode",
      "https://staging.example.com",
      false,
    );
    expect(onTest.llmsUrl).toBe("https://staging.example.com/llms.txt");
    expect(onTest.guideUrl).toBe(
      "https://staging.example.com/en/docs/integrations/opencode",
    );
    expect(onTest.modelsUrl).toBe("https://staging.example.com/en/models");
    const onProd = setupPromptValues(
      guide,
      "zh-CN",
      "OpenCode",
      "https://wanmo.ai/",
      false,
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
        "https://staging.example.com",
        false,
      );
      const text = String(
        new IntlMessageFormat(message, locale).format(values),
      );
      expect(text).toContain("https://staging.example.com/llms.txt");
      expect(text).not.toContain("https://wanmo.ai/");
    }
  });
});

test("directory matches spaced, hyphenated and compact client names", () => {
  for (const name of ["open code", "OpenCode", " open-code ", "OPEN_CODE"]) {
    expect(
      SETUP_GUIDES.filter((g) => matchesGuide(g.slug, g.slug, name)).map(
        (g) => g.slug,
      ),
    ).toEqual(["opencode"]);
  }
  expect(matchesGuide("Open WebUI", "open-webui", "web ui")).toBe(true);
  expect(matchesGuide("OpenWork", "openwork", "OpenWork AI")).toBe(true);
  expect(matchesGuide("Open WebUI", "open-webui", "zed")).toBe(false);
});

describe("illustrated English walkthroughs", () => {
  const en = load("en");
  const text = (k: string) => String(lookup(en, k));
  for (const slug of [
    "claude-code",
    "codex",
    "open-webui",
    "cc-switch",
    "openclaw",
    "aider",
    "jan",
    "cherry-studio",
    "qoder",
    "openwork",
    "t3-code",
    "factory-droid",
    "zeroclaw",
    "litellm",
    "dify",
    "rikkahub",
    "kelivo",
    "ellmer",
    "tavo",
    "freebuff",
    "chatwise",
    "claude-mem",
    "junie",
    "dyad",
    "nanobrowser",
    "lumiverse",
    "voxta",
    "openpencil",
    "hammerai",
    "openhands",
    "zcode",
    "portkey",
    "msty-go",
    "openfic",
    "tauritavern",
    "airi",
    "vibe-tavern",
    "yumina",
    "read-frog",
    "immersive-translate",
    "onyx",
    "astrbot",
    "qwenpaw",
    "kiss-translator",
    "agent-zero",
    "deeptutor",
    "rubyllm",
    "mantella",
    "hermes",
    "kilo-code",
    "goose",
    "zed",
    "cline",
    "agnai",
    "amp",
    "big-agi",
    "aiderdesk",
    "pi-roam",
    "anythingllm",
    "chatbox",
    "page-assist",
    "sillytavern",
    "gemini-cli",
    "pi",
  ]) {
    test(
      slug + " keeps usable steps, local screenshots and a safe exit",
      () => {
        const source = guide(slug);
        const content = guideContent(source, "en", text);
        expect(content.illustrated).toBe(true);
        expect(content.steps.length).toBeGreaterThanOrEqual(4);
        expect(content.steps.at(-1)?.body).toContain("Usage Logs");
        expect(content.issues.join(" ")).toMatch(
          /switch back|disable this connection/i,
        );
        expect(
          content.steps.filter((s) => s.image).length,
        ).toBeGreaterThanOrEqual(2);
        for (const step of content.steps) {
          expect(step.title).not.toBe("undefined");
          expect(step.body).not.toBe("undefined");
          if (step.image) {
            expect(step.alt).toBeTruthy();
            const file = readFileSync(join(DIR, "..", step.image.src));
            expect(file.toString("ascii", 8, 12)).toBe("WEBP");
          }
          expect(JSON.stringify(step)).not.toContain(
            "experimental_bearer_token",
          );
        }
        expect(guideContent(source, "ja", text).illustrated).toBeUndefined();
      },
    );
  }
  test("OpenWork and T3 use distinct provider schemas without selecting a paid model", () => {
    const config = (slug: string) => {
      const source = guide(slug);
      const raw = source.steps[1].code!.value;
      expect(raw).toContain(source.baseUrl);
      expect(raw).toContain("WANMO_API_KEY");
      return JSON.parse(raw);
    };
    const local = config("openwork").provider.wanmo;
    expect(local.options.apiKey).toBe("{env:WANMO_API_KEY}");
    const server = Object.values(config("t3-code").providers)[0] as {
      models: Record<string, unknown>;
    };
    for (const provider of [local, server])
      expect(Object.keys(provider.models)).toEqual(["YOUR_MODEL_ID"]);
  });
  test("Immersive Translate uses the full endpoint in the header, prompt and step", () => {
    const source = guide("immersive-translate");
    const endpoint = `${env.apiUrl}/v1/chat/completions`;
    expect(source.baseUrl).toBe(endpoint);
    expect(guideAddressLines(source)).toEqual([{ value: endpoint }]);
    expect(guideContent(source, "en", text).steps[1].code?.value).toBe(endpoint);
  });
  test("graphical clients copy only the address for their URL field", () => {
    for (const slug of [
      "chatbox",
      "page-assist",
      "sillytavern",
      "jan",
      "cherry-studio",
      "anythingllm",
    ]) {
      const source = guide(slug);
      const content = guideContent(source, "en", text);
      expect(
        content.steps.flatMap((s) => (s.code ? [s.code.value] : [])),
      ).toEqual([source.baseUrl]);
      expect(content.steps.map((s) => s.body).join(" ")).toContain(
        "`" + content.exampleModel + "` is a paid example",
      );
    }
  });
  test("new profiles use literal key references and preserve the selected API", () => {
    const config = (slug: string) =>
      JSON.parse(
        guideContent(guide(slug), "en", text).steps.find(
          (s) => s.code?.lang === "json",
        )!.code!.value,
      );
    const claw = config("openclaw");
    expect(claw.models.providers.wanmo.apiKey).toBe("${WANMO_API_KEY}");
    expect(claw.models.providers.wanmo.api).toBe("openai-completions");
    expect(claw.agents.defaults.model.primary).toBe(
      "wanmo/" + claw.models.providers.wanmo.models[0].id,
    );
    const pi = config("pi").providers.wanmo;
    expect(pi.apiKey).toBe("$WANMO_API_KEY");
    expect(pi.api).toBe("openai-responses");
    expect(config("gemini-cli").security.auth.selectedType).toBe(
      "gemini-api-key",
    );
  });
  test("terminal clients prompt for the key on each OS", () => {
    for (const [slug, key] of [
      ["claude-code", "ANTHROPIC_API_KEY"],
      ["codex", "WANMO_API_KEY"],
      ["pi", "WANMO_API_KEY"],
      ["openclaw", "WANMO_API_KEY"],
      ["gemini-cli", "GEMINI_API_KEY"],
      ["aider", "OPENAI_API_KEY"],
    ]) {
      const content = guideContent(guide(slug), "en", text);
      const prompt = content.steps.find((step) =>
        step.osCode?.windows.value.includes(key),
      )?.osCode;
      expect(prompt?.windows.value).toContain("-AsSecureString");
      expect(prompt?.macos.value).toContain("read -rs " + key);
      expect(prompt?.linux.value).toContain("read -rs " + key);
    }
  });
  test("Pi Roam uses /v1 base, openai-completions, manual model setup, and links Pi CLI", () => {
    const source = guide("pi-roam");
    const content = guideContent(source, "en", text);
    expect(source.baseUrl).toBe(`${env.apiUrl}/v1`);
    expect(source.relatedGuides).toEqual(["pi"]);
    expect(content.exampleModel).toBe("gpt-4o-mini");
    expect(content.steps[1].code?.value).toBe(`${env.apiUrl}/v1`);
    const allText = [
      content.intro ?? "",
      ...content.steps.map((s) => `${s.title} ${s.body}`),
      ...content.issues,
    ].join("\n");
    expect(allText).toContain("202612211633");
    expect(allText).toContain("dadd95045c6902b9c05c4f19a0e35bd7c788c553");
    expect(allText).toContain("Settings > + New > Model provider > Compatible endpoint");
    expect(allText).toContain("openai-completions");
    expect(allText).toContain("The endpoint's");
    expect(allText).toContain("128000");
    expect(allText).toContain("16384");
    expect(allText).toContain("Keep cache warm");
    expect(allText).toContain("not run here");
  });
});
