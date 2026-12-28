import type { Pathname } from "@/i18n/routing";
import type { TranslationKey } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import type { IconName } from "@/lib/config/icon-map";
import type { DocI18nPrefix } from "@/lib/types";
import type { OS } from "@/lib/types/enums";
import type { IntegrationColor, IntegrationIconKey } from "./integration-types";

export type SetupCategory = "coding" | "roleplay" | "general" | "cli";

export interface SetupCompatibility {
  chatCompletions?: boolean;
  messages?: boolean;
  responses?: boolean;
  /** Google Gemini native (generateContent), not an OpenAI-compatible route. */
  gemini?: boolean;
  streaming?: boolean;
  toolCalling?: boolean;
  images?: boolean;
}

export interface SetupStep {
  titleKey: TranslationKey;
  bodyKey: TranslationKey;
  image?: { src: string; width: number; height: number };
  code?: { lang: string; value: string; chatValue?: string };
  /** Per-OS command for this step, rendered as OS tabs in place. */
  osCode?: Record<OS, { lang: string; value: string }>;
}

/** A second entry point (terminal UI, local config file) with its own steps. */
export interface SetupSection {
  id: string;
  titleKey: TranslationKey;
  descKey: TranslationKey;
  steps: SetupStep[];
}

/**
 * What the guide was checked against. Docs-only until someone runs it with a
 * live key: the page says so instead of implying a tested integration.
 */
export interface SetupVerification {
  /** Client build the steps were read against. Omit when no build is pinned. */
  version?: string;
  /** ISO date of the last review. */
  reviewed: string;
  sources: { label: string; url: string }[];
}

export interface SetupTroubleRow {
  symptomKey: TranslationKey;
  checkKey: TranslationKey;
  fixKey: TranslationKey;
}

export interface SetupNotice {
  type: "info" | "warn";
  titleKey: TranslationKey;
  bodyKey: TranslationKey;
  /** Guides to hand the reader on to (a maintained replacement). */
  guides?: string[];
}

export interface SetupGuide {
  slug: string;
  href: Pathname;
  i18nPrefix: DocI18nPrefix;
  kind: "cli" | "rp" | "general";
  category: SetupCategory;
  /** Plain text in every locale, no placeholder: `pruneClientMessages`
   *  detects a guide by a string TITLE. Put the brand in META.TITLE. */
  titleKey: TranslationKey;
  subtitleKey: TranslationKey;
  badgeKey: TranslationKey;
  iconKey: IntegrationIconKey;
  logoSrc?: string;
  logoBg?: boolean;
  logoMono?: boolean;
  color: IntegrationColor;
  baseUrl: string;
  apiPath?: string;
  compatibility: SetupCompatibility;
  /**
   * The steps set the client to the Responses API even though it also speaks
   * Chat Completions. Set only where the client's own documentation or source
   * shows a Responses mode for a custom endpoint; the Chat Completions form
   * then stays on the page as the fallback.
   */
  responsesFirst?: boolean;
  /**
   * The client's OpenAI-compatible connection sends Chat Completions and
   * offers no Responses mode. The page says so in one line, and the guide
   * must never be moved to `/v1/responses`.
   */
  chatCompletionsOnly?: boolean;
  recommendedModels: string[];
  steps: SetupStep[];
  install?: {
    titleKey: TranslationKey;
    descKey: TranslationKey;
    steps: SetupStep[];
  };
  gotchaKeys?: TranslationKey[];
  faq?: { questionKey: TranslationKey; answerKey: TranslationKey }[];
  quickStart?: Record<OS, string>;
  /** Replaces the single Base URL line for clients that split the address. */
  quickConfig?: { label: string; value: string }[];
  /** Shown above everything else (end of maintenance, format split). */
  notice?: SetupNotice;
  sections?: SetupSection[];
  verification?: SetupVerification;
  troubleshooting?: SetupTroubleRow[];
  /** Slugs of sibling guides, linked both ways. */
  relatedGuides?: string[];
  /** Ready-to-paste client config for the chat "Connect your agent" sheet. */
  agentConfig?: { lang: string; label: string; value: string };
  customComponent?: "cc-switch" | "claude-code";
}

function guideColor(c: string): IntegrationColor {
  return {
    accent: `text-${c}-500`,
    badge: `bg-${c}-600 text-white`,
    border: `border-${c}-600/20`,
    glow: `bg-${c}-600/20`,
    bg: `bg-${c}-600/5`,
    ring: `border-${c}-600/30 hover:bg-${c}-600 hover:border-${c}-600`,
    arrow: `text-${c}-500 group-hover:text-white`,
    line: `bg-${c}-600/40`,
  };
}

// Shared by a guide's steps and its agentConfig, so the two never drift.
const CURSOR_SETTINGS = `OpenAI API Key: YOUR_API_KEY
Override OpenAI Base URL: ${env.apiUrl}/v1`;

const CODEX_CONFIG_TOML = `# ~/.codex/config.toml
model = "YOUR_MODEL_ID"
model_provider = "wanmo"

[model_providers.wanmo]
name = "Wanmo"
base_url = "${env.apiUrl}/v1"
wire_api = "responses"
env_key = "WANMO_API_KEY"`;

const REVIEWED = "2026-11-29";
// Guides re-read for the Responses pass (wave-4 section 1.3).
const REVIEWED_RESPONSES = "2026-11-30";

/** The Chat Completions form of a Responses-first guide, as its own section. */
function legacyChatSection(value: string): SetupSection {
  return {
    id: "legacy-chat-completions",
    titleKey: "DOCS.SETUP_GUIDE.LEGACY_TITLE",
    descKey: "DOCS.SETUP_GUIDE.LEGACY_DESC",
    steps: [
      {
        titleKey: "DOCS.SETUP_GUIDE.LEGACY_STEP_TITLE",
        bodyKey: "DOCS.SETUP_GUIDE.LEGACY_STEP_DESC",
        code: { lang: "text", value },
      },
    ],
  };
}
const PROVIDER_ID = env.appName.toLowerCase();

function openCodeConfig(chat: boolean) {
  return `{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "${PROVIDER_ID}": {
      "name": "${env.appName}",
      "package": "@opencode/ai/providers/openai-compatible${chat ? "" : "/responses"}",
      "settings": { "baseURL": "${env.apiUrl}/v1" },
      "env": ["WANMO_API_KEY"],
      "models": {
        "YOUR_MODEL_ID": {}
      }
    }
  }
}`;
}

// One table for every custom-endpoint client: the failure is almost always
// the address form (base vs full), not the key.
const ENDPOINT_TROUBLESHOOTING: SetupTroubleRow[] = (
  [1, 2, 3, 4, 5, 6] as const
).map((n) => ({
  symptomKey: `DOCS.SETUP_GUIDE.TS_${n}_SYMPTOM` as const,
  checkKey: `DOCS.SETUP_GUIDE.TS_${n}_CHECK` as const,
  fixKey: `DOCS.SETUP_GUIDE.TS_${n}_FIX` as const,
}));

const DSH_PROVIDER_FIELDS = `Provider ID: ${PROVIDER_ID}
Display name: ${env.appName}
Protocol: OpenAI Chat Completions
Base URL: ${env.apiUrl}/v1
API key: YOUR_API_KEY`;

const DSH_SOURCES = {
  providers:
    "https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/docs/user/guide/providers.zh.md",
  readme:
    "https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/README.md",
};

// Mirrors the settings.json in the Claude Code guide (claude-code-content.tsx).
const CLAUDE_CODE_SETTINGS = `{
  "env": {
    "ANTHROPIC_BASE_URL": "${env.apiUrl}",
    "ANTHROPIC_API_KEY": "YOUR_API_KEY",
    "ANTHROPIC_MODEL": "YOUR_MODEL_ID",
    "MAX_THINKING_TOKENS": "0",
    "CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS": "1",
    "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1"
  }
}`;

export const SETUP_GUIDES: SetupGuide[] = [
  {
    slug: "librechat",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "librechat" },
    },
    i18nPrefix: "DOCS.LIBRECHAT",
    kind: "general",
    category: "general",
    titleKey: "DOCS.LIBRECHAT.TITLE",
    subtitleKey: "DOCS.LIBRECHAT.SUBTITLE",
    badgeKey: "DOCS.LIBRECHAT.BADGE",
    iconKey: "librechat",
    logoSrc: "/images/icons/librechat.svg",
    color: guideColor("green"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.LIBRECHAT.STEP_1_TITLE",
        bodyKey: "DOCS.LIBRECHAT.STEP_1_DESC",
        code: {
          lang: "yaml",
          value: `endpoints:
  custom:
    - name: '${env.appName}'
      apiKey: '\${WANMO_API_KEY}'
      baseURL: '${env.apiUrl}/v1'
      models:
        fetch: true
      titleConvo: true
      modelDisplayLabel: '${env.appName}'`,
        },
      },
      {
        titleKey: "DOCS.LIBRECHAT.STEP_2_TITLE",
        bodyKey: "DOCS.LIBRECHAT.STEP_2_DESC",
        code: {
          lang: "bash",
          value: `WANMO_API_KEY=YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.LIBRECHAT.STEP_3_TITLE",
        bodyKey: "DOCS.LIBRECHAT.STEP_3_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.LIBRECHAT.TS_1_DESC",
      "DOCS.LIBRECHAT.TS_2_DESC",
      "DOCS.LIBRECHAT.TS_3_DESC",
    ],
  },
  {
    slug: "open-webui",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "open-webui" },
    },
    i18nPrefix: "DOCS.OPEN_WEBUI",
    kind: "general",
    category: "general",
    titleKey: "DOCS.OPEN_WEBUI.TITLE",
    subtitleKey: "DOCS.OPEN_WEBUI.SUBTITLE",
    badgeKey: "DOCS.OPEN_WEBUI.BADGE",
    iconKey: "open-webui",
    color: guideColor("sky"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.OPEN_WEBUI.STEP_1_TITLE",
        bodyKey: "DOCS.OPEN_WEBUI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.OPEN_WEBUI.STEP_2_TITLE",
        bodyKey: "DOCS.OPEN_WEBUI.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.OPEN_WEBUI.STEP_3_TITLE",
        bodyKey: "DOCS.OPEN_WEBUI.STEP_3_DESC",
        code: {
          lang: "text",
          value: `OpenAI API Base URL: ${env.apiUrl}/v1
OpenAI API Key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.OPEN_WEBUI.STEP_4_TITLE",
        bodyKey: "DOCS.OPEN_WEBUI.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.OPEN_WEBUI.TS_1_DESC", "DOCS.OPEN_WEBUI.TS_2_DESC"],
  },
  {
    slug: "lobechat",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "lobechat" },
    },
    i18nPrefix: "DOCS.LOBECHAT",
    kind: "general",
    category: "general",
    titleKey: "DOCS.LOBECHAT.TITLE",
    subtitleKey: "DOCS.LOBECHAT.SUBTITLE",
    badgeKey: "DOCS.LOBECHAT.BADGE",
    iconKey: "lobechat",
    color: guideColor("cyan"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.LOBECHAT.STEP_1_TITLE",
        bodyKey: "DOCS.LOBECHAT.STEP_1_DESC",
        code: {
          lang: "text",
          value: `Provider Name: ${env.appName}
Provider ID: wanmo
Request Format (SDK Type): openai
Proxy URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.LOBECHAT.STEP_2_TITLE",
        bodyKey: "DOCS.LOBECHAT.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.LOBECHAT.STEP_3_TITLE",
        bodyKey: "DOCS.LOBECHAT.STEP_3_DESC",
        code: {
          lang: "bash",
          value: `docker run -e OPENAI_API_KEY=YOUR_API_KEY \\
           -e OPENAI_PROXY_URL=${env.apiUrl}/v1 \\
           lobehub/lobe-chat`,
        },
      },
    ],
    gotchaKeys: ["DOCS.LOBECHAT.TS_1_DESC", "DOCS.LOBECHAT.TS_2_DESC"],
  },
  {
    slug: "anythingllm",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "anythingllm" },
    },
    i18nPrefix: "DOCS.ANYTHINGLLM",
    kind: "general",
    category: "general",
    titleKey: "DOCS.ANYTHINGLLM.TITLE",
    subtitleKey: "DOCS.ANYTHINGLLM.SUBTITLE",
    badgeKey: "DOCS.ANYTHINGLLM.BADGE",
    iconKey: "anythingllm",
    logoSrc: "/images/icons/anythingllm.svg",
    logoMono: true,
    color: guideColor("purple"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.ANYTHINGLLM.STEP_1_TITLE",
        bodyKey: "DOCS.ANYTHINGLLM.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.ANYTHINGLLM.STEP_2_TITLE",
        bodyKey: "DOCS.ANYTHINGLLM.STEP_2_DESC",
        code: {
          lang: "text",
          value: `Base URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY
Chat Model Name: YOUR_MODEL_ID
Model context window: 50000
Max Tokens: 8192`,
        },
      },
      {
        titleKey: "DOCS.ANYTHINGLLM.STEP_3_TITLE",
        bodyKey: "DOCS.ANYTHINGLLM.STEP_3_DESC",
      },
    ],
    gotchaKeys: ["DOCS.ANYTHINGLLM.TS_1_DESC", "DOCS.ANYTHINGLLM.TS_2_DESC"],
  },
  {
    slug: "cherry-studio",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "cherry-studio" },
    },
    i18nPrefix: "DOCS.CHERRY_STUDIO",
    kind: "general",
    category: "general",
    titleKey: "DOCS.CHERRY_STUDIO.TITLE",
    subtitleKey: "DOCS.CHERRY_STUDIO.SUBTITLE",
    badgeKey: "DOCS.CHERRY_STUDIO.BADGE",
    iconKey: "cherry-studio",
    color: guideColor("rose"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      responses: true,
      streaming: true,
      toolCalling: true,
    },
    responsesFirst: true,
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CHERRY_STUDIO.STEP_1_TITLE",
        bodyKey: "DOCS.CHERRY_STUDIO.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.CHERRY_STUDIO.STEP_2_TITLE",
        bodyKey: "DOCS.CHERRY_STUDIO.STEP_2_DESC",
        code: {
          lang: "text",
          value: `Provider Name: ${env.appName}
Provider Type: OpenAI-Response
API Host: ${env.apiUrl}/v1
API Key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.CHERRY_STUDIO.STEP_3_TITLE",
        bodyKey: "DOCS.CHERRY_STUDIO.STEP_3_DESC",
      },
    ],
    sections: [
      legacyChatSection(`Provider Name: ${env.appName}
Provider Type: OpenAI
API Host: ${env.apiUrl}/v1
API Key: YOUR_API_KEY`),
    ],
    gotchaKeys: ["DOCS.CHERRY_STUDIO.TS_2_DESC"],
    verification: {
      reviewed: "2026-12-20",
      sources: [
        {
          label: "Cherry Studio provider types (source)",
          url: "https://github.com/CherryHQ/cherry-studio/blob/main/src/renderer/types/provider.ts",
        },
        {
          label: "Cherry Studio custom providers",
          url: "https://cherryai.com.cn/docs/zh-cn/pre-basic/providers/zi-ding-yi-fu-wu-shang/",
        },
      ],
    },
  },
  {
    slug: "openwork",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "openwork" },
    },
    i18nPrefix: "DOCS.OPENWORK",
    kind: "general",
    category: "general",
    titleKey: "DOCS.OPENWORK.TITLE",
    subtitleKey: "DOCS.OPENWORK.SUBTITLE",
    badgeKey: "DOCS.OPENWORK.BADGE",
    iconKey: "openwork",
    color: guideColor("emerald"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    relatedGuides: ["opencode"],
    steps: [
      {
        titleKey: "DOCS.OPENWORK.STEP_1_TITLE",
        bodyKey: "DOCS.OPENWORK.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.OPENWORK.STEP_2_TITLE",
        bodyKey: "DOCS.OPENWORK.STEP_2_DESC",
        code: {
          lang: "jsonc",
          value: `{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "wanmo": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "Wanmo",
      "options": {
        "baseURL": "${env.apiUrl}/v1",
        "apiKey": "{env:WANMO_API_KEY}"
      },
      "models": {
        "YOUR_MODEL_ID": {
          "name": "YOUR_MODEL_ID"
        }
      }
    }
  }
}`,
        },
      },
      {
        titleKey: "DOCS.OPENWORK.STEP_3_TITLE",
        bodyKey: "DOCS.OPENWORK.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.OPENWORK.STEP_4_TITLE",
        bodyKey: "DOCS.OPENWORK.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.OPENWORK.TS_1_DESC", "DOCS.OPENWORK.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-21",
      sources: [
        {
          label: "OpenWork custom LLM setup",
          url: "https://openworklabs.com/docs/start-here/connect-your-stack/add-a-custom-llm",
        },
        {
          label: "OpenWork repository (different-ai/openwork)",
          url: "https://github.com/different-ai/openwork",
        },
        {
          label: "OpenCode providers (v1, opencode.json)",
          url: "https://opencode.ai/v1/docs/providers/",
        },
      ],
    },
  },
  {
    slug: "typingmind",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "typingmind" },
    },
    i18nPrefix: "DOCS.TYPINGMIND",
    kind: "general",
    category: "general",
    titleKey: "DOCS.TYPINGMIND.TITLE",
    subtitleKey: "DOCS.TYPINGMIND.SUBTITLE",
    badgeKey: "DOCS.TYPINGMIND.BADGE",
    iconKey: "typingmind",
    logoSrc: "/images/icons/typingmind.png",
    color: guideColor("blue"),
    baseUrl: `${env.apiUrl}/v1`,
    apiPath: "/chat/completions",
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.TYPINGMIND.STEP_1_TITLE",
        bodyKey: "DOCS.TYPINGMIND.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.TYPINGMIND.STEP_2_TITLE",
        bodyKey: "DOCS.TYPINGMIND.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.TYPINGMIND.STEP_3_TITLE",
        bodyKey: "DOCS.TYPINGMIND.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Endpoint: ${env.apiUrl}/v1/chat/completions
Custom header: Authorization: Bearer YOUR_API_KEY
Model ID: YOUR_MODEL_ID`,
        },
      },
      {
        titleKey: "DOCS.TYPINGMIND.STEP_4_TITLE",
        bodyKey: "DOCS.TYPINGMIND.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.TYPINGMIND.TS_1_DESC", "DOCS.TYPINGMIND.TS_2_DESC"],
  },
  {
    slug: "boltai",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "boltai" } },
    i18nPrefix: "DOCS.BOLTAI",
    kind: "general",
    category: "general",
    titleKey: "DOCS.BOLTAI.TITLE",
    subtitleKey: "DOCS.BOLTAI.SUBTITLE",
    badgeKey: "DOCS.BOLTAI.BADGE",
    iconKey: "boltai",
    logoSrc: "/images/icons/boltai.svg",
    logoMono: true,
    color: guideColor("indigo"),
    baseUrl: `${env.apiUrl}/v1`,
    apiPath: "/chat/completions",
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.BOLTAI.STEP_1_TITLE",
        bodyKey: "DOCS.BOLTAI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.BOLTAI.STEP_2_TITLE",
        bodyKey: "DOCS.BOLTAI.STEP_2_DESC",
        code: {
          lang: "text",
          value: `Name: ${env.appName}
Base URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY
Model ID: YOUR_MODEL_ID
Context Length: 80000`,
        },
      },
      {
        titleKey: "DOCS.BOLTAI.STEP_3_TITLE",
        bodyKey: "DOCS.BOLTAI.STEP_3_DESC",
      },
    ],
    gotchaKeys: ["DOCS.BOLTAI.TS_1_DESC", "DOCS.BOLTAI.TS_2_DESC"],
  },
  {
    slug: "page-assist",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "page-assist" },
    },
    i18nPrefix: "DOCS.PAGE_ASSIST",
    kind: "general",
    category: "general",
    titleKey: "DOCS.PAGE_ASSIST.TITLE",
    subtitleKey: "DOCS.PAGE_ASSIST.SUBTITLE",
    badgeKey: "DOCS.PAGE_ASSIST.BADGE",
    iconKey: "page-assist",
    logoSrc: "/images/icons/page-assist.png",
    logoMono: true,
    color: guideColor("teal"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.PAGE_ASSIST.STEP_1_TITLE",
        bodyKey: "DOCS.PAGE_ASSIST.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.PAGE_ASSIST.STEP_2_TITLE",
        bodyKey: "DOCS.PAGE_ASSIST.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.PAGE_ASSIST.STEP_3_TITLE",
        bodyKey: "DOCS.PAGE_ASSIST.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Provider Name: ${env.appName}
Base URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.PAGE_ASSIST.STEP_4_TITLE",
        bodyKey: "DOCS.PAGE_ASSIST.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.PAGE_ASSIST.TS_1_DESC", "DOCS.PAGE_ASSIST.TS_2_DESC"],
  },
  {
    slug: "chatbox",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "chatbox" },
    },
    i18nPrefix: "DOCS.CHATBOX",
    kind: "general",
    category: "general",
    titleKey: "DOCS.CHATBOX.TITLE",
    subtitleKey: "DOCS.CHATBOX.SUBTITLE",
    badgeKey: "DOCS.CHATBOX.BADGE",
    iconKey: "chatbox",
    logoSrc: "/images/icons/chatbox.png",
    color: guideColor("fuchsia"),
    baseUrl: env.apiUrl,
    apiPath: "/v1/chat/completions",
    // Two fields in the client, so two lines here: never one joined URL.
    quickConfig: [
      { label: "API Host", value: env.apiUrl },
      { label: "API Path", value: "/v1/chat/completions" },
    ],
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CHATBOX.STEP_1_TITLE",
        bodyKey: "DOCS.CHATBOX.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.CHATBOX.STEP_2_TITLE",
        bodyKey: "DOCS.CHATBOX.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.CHATBOX.STEP_3_TITLE",
        bodyKey: "DOCS.CHATBOX.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Name: ${env.appName}
API Mode: OpenAI API Compatible
API Host: ${env.apiUrl}
API Path: /v1/chat/completions
API Key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.CHATBOX.STEP_4_TITLE",
        bodyKey: "DOCS.CHATBOX.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.CHATBOX.TS_1_DESC", "DOCS.CHATBOX.TS_2_DESC"],
  },
  {
    slug: "big-agi",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "big-agi" },
    },
    i18nPrefix: "DOCS.BIG_AGI",
    kind: "general",
    category: "general",
    titleKey: "DOCS.BIG_AGI.TITLE",
    subtitleKey: "DOCS.BIG_AGI.SUBTITLE",
    badgeKey: "DOCS.BIG_AGI.BADGE",
    iconKey: "big-agi",
    logoSrc: "/images/icons/big-agi.svg",
    logoMono: true,
    color: guideColor("lime"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.BIG_AGI.STEP_1_TITLE",
        bodyKey: "DOCS.BIG_AGI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.BIG_AGI.STEP_2_TITLE",
        bodyKey: "DOCS.BIG_AGI.STEP_2_DESC",
        code: {
          lang: "text",
          value: `API Key: YOUR_API_KEY
API Endpoint: ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.BIG_AGI.STEP_3_TITLE",
        bodyKey: "DOCS.BIG_AGI.STEP_3_DESC",
      },
    ],
    gotchaKeys: ["DOCS.BIG_AGI.TS_1_DESC", "DOCS.BIG_AGI.TS_2_DESC"],
  },
  {
    slug: "jan",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "jan" } },
    i18nPrefix: "DOCS.JAN",
    kind: "general",
    category: "general",
    titleKey: "DOCS.JAN.TITLE",
    subtitleKey: "DOCS.JAN.SUBTITLE",
    badgeKey: "DOCS.JAN.BADGE",
    iconKey: "jan",
    logoSrc: "/images/icons/jan.png",
    color: guideColor("amber"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.JAN.STEP_1_TITLE",
        bodyKey: "DOCS.JAN.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.JAN.STEP_2_TITLE",
        bodyKey: "DOCS.JAN.STEP_2_DESC",
        code: {
          lang: "text",
          value: `API format: OpenAI-compatible
Name: ${env.appName}
Base URL: ${env.apiUrl}/v1
API key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.JAN.STEP_3_TITLE",
        bodyKey: "DOCS.JAN.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.JAN.STEP_4_TITLE",
        bodyKey: "DOCS.JAN.STEP_4_DESC",
        code: { lang: "text", value: "YOUR_MODEL_ID" },
      },
    ],
    gotchaKeys: ["DOCS.JAN.GOTCHA_1", "DOCS.JAN.GOTCHA_2"],
  },
  {
    slug: "msty",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "msty" } },
    i18nPrefix: "DOCS.MSTY",
    kind: "general",
    category: "general",
    titleKey: "DOCS.MSTY.TITLE",
    subtitleKey: "DOCS.MSTY.SUBTITLE",
    badgeKey: "DOCS.MSTY.BADGE",
    iconKey: "msty",
    logoSrc: "/images/icons/msty.png",
    color: guideColor("cyan"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.MSTY.STEP_1_TITLE",
        bodyKey: "DOCS.MSTY.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.MSTY.STEP_2_TITLE",
        bodyKey: "DOCS.MSTY.STEP_2_DESC",
        code: {
          lang: "text",
          value: `Provider: OpenAI-compatible
API Key: YOUR_API_KEY
Endpoint: ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.MSTY.STEP_3_TITLE",
        bodyKey: "DOCS.MSTY.STEP_3_DESC",
        code: { lang: "text", value: "YOUR_MODEL_ID" },
      },
      {
        titleKey: "DOCS.MSTY.STEP_4_TITLE",
        bodyKey: "DOCS.MSTY.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.MSTY.GOTCHA_1", "DOCS.MSTY.GOTCHA_2"],
  },
  {
    slug: "obsidian-copilot",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "obsidian-copilot" },
    },
    i18nPrefix: "DOCS.OBSIDIAN_COPILOT",
    kind: "general",
    category: "general",
    titleKey: "DOCS.OBSIDIAN_COPILOT.TITLE",
    subtitleKey: "DOCS.OBSIDIAN_COPILOT.SUBTITLE",
    badgeKey: "DOCS.OBSIDIAN_COPILOT.BADGE",
    iconKey: "obsidian-copilot",
    color: guideColor("violet"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.OBSIDIAN_COPILOT.STEP_1_TITLE",
        bodyKey: "DOCS.OBSIDIAN_COPILOT.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.OBSIDIAN_COPILOT.STEP_2_TITLE",
        bodyKey: "DOCS.OBSIDIAN_COPILOT.STEP_2_DESC",
        code: {
          lang: "text",
          value: `Display name: ${env.appName}
API key: YOUR_API_KEY
Base URL: ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.OBSIDIAN_COPILOT.STEP_3_TITLE",
        bodyKey: "DOCS.OBSIDIAN_COPILOT.STEP_3_DESC",
        code: { lang: "text", value: "YOUR_MODEL_ID" },
      },
      {
        titleKey: "DOCS.OBSIDIAN_COPILOT.STEP_4_TITLE",
        bodyKey: "DOCS.OBSIDIAN_COPILOT.STEP_4_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.OBSIDIAN_COPILOT.GOTCHA_1",
      "DOCS.OBSIDIAN_COPILOT.GOTCHA_2",
    ],
  },
  {
    slug: "n8n",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "n8n" } },
    i18nPrefix: "DOCS.N8N",
    kind: "general",
    category: "general",
    titleKey: "DOCS.N8N.TITLE",
    subtitleKey: "DOCS.N8N.SUBTITLE",
    badgeKey: "DOCS.N8N.BADGE",
    iconKey: "n8n",
    color: guideColor("rose"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.N8N.STEP_1_TITLE",
        bodyKey: "DOCS.N8N.STEP_1_DESC",
        code: {
          lang: "text",
          value: `API Key: YOUR_API_KEY
Base URL: ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.N8N.STEP_2_TITLE",
        bodyKey: "DOCS.N8N.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.N8N.STEP_3_TITLE",
        bodyKey: "DOCS.N8N.STEP_3_DESC",
        code: { lang: "text", value: "YOUR_MODEL_ID" },
      },
      {
        titleKey: "DOCS.N8N.STEP_4_TITLE",
        bodyKey: "DOCS.N8N.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.N8N.GOTCHA_1", "DOCS.N8N.GOTCHA_2"],
  },
  {
    slug: "litellm",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "litellm" },
    },
    i18nPrefix: "DOCS.LITELLM",
    kind: "general",
    category: "general",
    titleKey: "DOCS.LITELLM.TITLE",
    subtitleKey: "DOCS.LITELLM.SUBTITLE",
    badgeKey: "DOCS.LITELLM.BADGE",
    iconKey: "litellm",
    color: guideColor("indigo"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.LITELLM.STEP_1_TITLE",
        bodyKey: "DOCS.LITELLM.STEP_1_DESC",
        osCode: {
          windows: {
            lang: "powershell",
            value: `python -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
pip install litellm`,
          },
          macos: {
            lang: "bash",
            value: `python3 -m venv .venv
source .venv/bin/activate
pip install litellm`,
          },
          linux: {
            lang: "bash",
            value: `python3 -m venv .venv
source .venv/bin/activate
pip install litellm`,
          },
        },
      },
      {
        titleKey: "DOCS.LITELLM.STEP_2_TITLE",
        bodyKey: "DOCS.LITELLM.STEP_2_DESC",
        code: {
          lang: "python",
          value: `from getpass import getpass
from litellm import completion

api_key = getpass("Wanmo API key: ")
response = completion(
    model="openai/YOUR_MODEL_ID",
    api_base="${env.apiUrl}/v1",
    api_key=api_key,
    messages=[{"role": "user", "content": "Reply with OK. Do not use tools."}],
)
print(response.choices[0].message.content)`,
        },
      },
      {
        titleKey: "DOCS.LITELLM.STEP_3_TITLE",
        bodyKey: "DOCS.LITELLM.STEP_3_DESC",
        code: { lang: "bash", value: "python smoke_test.py" },
      },
      {
        titleKey: "DOCS.LITELLM.STEP_4_TITLE",
        bodyKey: "DOCS.LITELLM.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.LITELLM.TS_1_DESC", "DOCS.LITELLM.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      version: "1.114.2",
      reviewed: "2026-12-21",
      sources: [
        {
          label: "LiteLLM OpenAI-compatible providers",
          url: "https://docs.litellm.ai/docs/providers/openai_compatible",
        },
      ],
    },
  },
  {
    slug: "dify",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "dify" },
    },
    i18nPrefix: "DOCS.DIFY",
    kind: "general",
    category: "general",
    titleKey: "DOCS.DIFY.TITLE",
    subtitleKey: "DOCS.DIFY.SUBTITLE",
    badgeKey: "DOCS.DIFY.BADGE",
    iconKey: "dify",
    color: guideColor("blue"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.DIFY.STEP_1_TITLE",
        bodyKey: "DOCS.DIFY.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.DIFY.STEP_2_TITLE",
        bodyKey: "DOCS.DIFY.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.DIFY.STEP_3_TITLE",
        bodyKey: "DOCS.DIFY.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.DIFY.STEP_4_TITLE",
        bodyKey: "DOCS.DIFY.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.DIFY.TS_1_DESC", "DOCS.DIFY.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      version: "plugin 0.0.91",
      reviewed: "2026-12-21",
      sources: [
        {
          label: "Dify OpenAI-API-compatible plugin (Marketplace)",
          url: "https://marketplace.dify.ai/plugin/langgenius/openai_api_compatible",
        },
        {
          label: "Dify OpenAI-API-compatible plugin (source)",
          url: "https://github.com/langgenius/dify-official-plugins/tree/main/models/openai_api_compatible",
        },
      ],
    },
  },
  {
    slug: "rikkahub",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "rikkahub" },
    },
    i18nPrefix: "DOCS.RIKKAHUB",
    kind: "general",
    category: "general",
    titleKey: "DOCS.RIKKAHUB.TITLE",
    subtitleKey: "DOCS.RIKKAHUB.SUBTITLE",
    badgeKey: "DOCS.RIKKAHUB.BADGE",
    iconKey: "rikkahub",
    color: guideColor("indigo"),
    baseUrl: `${env.apiUrl}/v1`,
    apiPath: "/chat/completions",
    quickConfig: [
      { label: "API Base Url", value: `${env.apiUrl}/v1` },
      { label: "API Path", value: "/chat/completions" },
    ],
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.RIKKAHUB.STEP_1_TITLE",
        bodyKey: "DOCS.RIKKAHUB.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.RIKKAHUB.STEP_2_TITLE",
        bodyKey: "DOCS.RIKKAHUB.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.RIKKAHUB.STEP_3_TITLE",
        bodyKey: "DOCS.RIKKAHUB.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.RIKKAHUB.STEP_4_TITLE",
        bodyKey: "DOCS.RIKKAHUB.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.RIKKAHUB.TS_1_DESC", "DOCS.RIKKAHUB.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-21",
      sources: [
        {
          label: "RikkaHub repository (snapshot 3e70c01)",
          url: "https://github.com/rikkahub/rikkahub/tree/3e70c0115e761e3a3b8dce763169e7f3c6ae1a46",
        },
      ],
    },
  },
  {
    slug: "chatwise",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "chatwise" },
    },
    i18nPrefix: "DOCS.CHATWISE",
    kind: "general",
    category: "general",
    titleKey: "DOCS.CHATWISE.TITLE",
    subtitleKey: "DOCS.CHATWISE.SUBTITLE",
    badgeKey: "DOCS.CHATWISE.BADGE",
    iconKey: "chatwise",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CHATWISE.STEP_1_TITLE",
        bodyKey: "DOCS.CHATWISE.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.CHATWISE.STEP_2_TITLE",
        bodyKey: "DOCS.CHATWISE.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.CHATWISE.STEP_3_TITLE",
        bodyKey: "DOCS.CHATWISE.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.CHATWISE.STEP_4_TITLE",
        bodyKey: "DOCS.CHATWISE.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.CHATWISE.TS_1_DESC", "DOCS.CHATWISE.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-21",
      sources: [
        {
          label: "ChatWise custom provider docs",
          url: "https://docs.chatwise.app/custom-provider",
        },
      ],
    },
  },
  {
    slug: "dyad",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "dyad" },
    },
    i18nPrefix: "DOCS.DYAD",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.DYAD.TITLE",
    subtitleKey: "DOCS.DYAD.SUBTITLE",
    badgeKey: "DOCS.DYAD.BADGE",
    iconKey: "dyad",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.DYAD.STEP_1_TITLE",
        bodyKey: "DOCS.DYAD.STEP_1_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.DYAD.STEP_2_TITLE",
        bodyKey: "DOCS.DYAD.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.DYAD.STEP_3_TITLE",
        bodyKey: "DOCS.DYAD.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.DYAD.STEP_4_TITLE",
        bodyKey: "DOCS.DYAD.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.DYAD.TS_1_DESC", "DOCS.DYAD.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-21",
      sources: [
        {
          label: "Dyad custom models docs",
          url: "https://www.dyad.sh/docs/guides/ai-models/custom-models",
        },
      ],
    },
  },
  {
    slug: "nanobrowser",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "nanobrowser" },
    },
    i18nPrefix: "DOCS.NANOBROWSER",
    kind: "general",
    category: "general",
    titleKey: "DOCS.NANOBROWSER.TITLE",
    subtitleKey: "DOCS.NANOBROWSER.SUBTITLE",
    badgeKey: "DOCS.NANOBROWSER.BADGE",
    iconKey: "nanobrowser",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.NANOBROWSER.STEP_1_TITLE",
        bodyKey: "DOCS.NANOBROWSER.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.NANOBROWSER.STEP_2_TITLE",
        bodyKey: "DOCS.NANOBROWSER.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.NANOBROWSER.STEP_3_TITLE",
        bodyKey: "DOCS.NANOBROWSER.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.NANOBROWSER.STEP_4_TITLE",
        bodyKey: "DOCS.NANOBROWSER.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.NANOBROWSER.TS_1_DESC", "DOCS.NANOBROWSER.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      version: "0.3.0",
      reviewed: "2026-12-21",
      sources: [
        {
          label: "Nanobrowser repo (09ffdf4)",
          url: "https://github.com/nanobrowser/nanobrowser/tree/09ffdf47e53b1f2b35ccc815fbc83c56f266965f",
        },
      ],
    },
  },
  {
    slug: "lumiverse",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "lumiverse" },
    },
    i18nPrefix: "DOCS.LUMIVERSE",
    kind: "general",
    category: "roleplay",
    titleKey: "DOCS.LUMIVERSE.TITLE",
    subtitleKey: "DOCS.LUMIVERSE.SUBTITLE",
    badgeKey: "DOCS.LUMIVERSE.BADGE",
    iconKey: "lumiverse",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.LUMIVERSE.STEP_1_TITLE",
        bodyKey: "DOCS.LUMIVERSE.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.LUMIVERSE.STEP_2_TITLE",
        bodyKey: "DOCS.LUMIVERSE.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.LUMIVERSE.STEP_3_TITLE",
        bodyKey: "DOCS.LUMIVERSE.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.LUMIVERSE.STEP_4_TITLE",
        bodyKey: "DOCS.LUMIVERSE.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.LUMIVERSE.TS_1_DESC", "DOCS.LUMIVERSE.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-21",
      sources: [
        {
          label: "Lumiverse provider guide",
          url: "https://lumiverse.chat/guides/connections/providers/",
        },
      ],
    },
  },
  {
    slug: "voxta",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "voxta" },
    },
    i18nPrefix: "DOCS.VOXTA",
    kind: "general",
    category: "roleplay",
    titleKey: "DOCS.VOXTA.TITLE",
    subtitleKey: "DOCS.VOXTA.SUBTITLE",
    badgeKey: "DOCS.VOXTA.BADGE",
    iconKey: "voxta",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.VOXTA.STEP_1_TITLE",
        bodyKey: "DOCS.VOXTA.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.VOXTA.STEP_2_TITLE",
        bodyKey: "DOCS.VOXTA.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.VOXTA.STEP_3_TITLE",
        bodyKey: "DOCS.VOXTA.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.VOXTA.STEP_4_TITLE",
        bodyKey: "DOCS.VOXTA.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.VOXTA.TS_1_DESC", "DOCS.VOXTA.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-21",
      sources: [
        {
          label: "Voxta OpenAI-compatible docs",
          url: "https://doc.voxta.ai/docs/server/services/llm/openai-compatible",
        },
      ],
    },
  },
  {
    slug: "kelivo",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "kelivo" },
    },
    i18nPrefix: "DOCS.KELIVO",
    kind: "general",
    category: "general",
    titleKey: "DOCS.KELIVO.TITLE",
    subtitleKey: "DOCS.KELIVO.SUBTITLE",
    badgeKey: "DOCS.KELIVO.BADGE",
    iconKey: "kelivo",
    color: guideColor("teal"),
    baseUrl: `${env.apiUrl}/v1`,
    apiPath: "/chat/completions",
    quickConfig: [
      { label: "API Base URL", value: `${env.apiUrl}/v1` },
      { label: "API Path", value: "/chat/completions" },
    ],
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.KELIVO.STEP_1_TITLE",
        bodyKey: "DOCS.KELIVO.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.KELIVO.STEP_2_TITLE",
        bodyKey: "DOCS.KELIVO.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.KELIVO.STEP_3_TITLE",
        bodyKey: "DOCS.KELIVO.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.KELIVO.STEP_4_TITLE",
        bodyKey: "DOCS.KELIVO.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.KELIVO.TS_1_DESC", "DOCS.KELIVO.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-21",
      sources: [
        {
          label: "Kelivo repository (snapshot 561fcd0)",
          url: "https://github.com/Chevey339/kelivo/tree/561fcd0f13367fb0a9dd82b4465106a18c0bf495",
        },
      ],
    },
  },
  {
    slug: "ellmer",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "ellmer" },
    },
    i18nPrefix: "DOCS.ELLMER",
    kind: "general",
    category: "general",
    titleKey: "DOCS.ELLMER.TITLE",
    subtitleKey: "DOCS.ELLMER.SUBTITLE",
    badgeKey: "DOCS.ELLMER.BADGE",
    iconKey: "ellmer",
    color: { ...guideColor("blue"), accent: "text-blue-800 dark:text-blue-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.ELLMER.STEP_1_TITLE",
        bodyKey: "DOCS.ELLMER.STEP_1_DESC",
        code: {
          lang: "r",
          value: `# Check prerequisites only (R 4.1 or newer, ellmer 0.5.2)
packageVersion("ellmer")`,
        },
      },
      {
        titleKey: "DOCS.ELLMER.STEP_2_TITLE",
        bodyKey: "DOCS.ELLMER.STEP_2_DESC",
        code: {
          lang: "text",
          value: `${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.ELLMER.STEP_3_TITLE",
        bodyKey: "DOCS.ELLMER.STEP_3_DESC",
        code: {
          lang: "r",
          value: `# wanmo_ellmer_once.R — R 4.1+, ellmer 0.5.2 (one-shot Chat Completions)
args <- commandArgs(trailingOnly = TRUE)
base_url <- "${env.apiUrl}/v1"

if (!("--send" %in% args)) {
  cat(sprintf(
    "Dry run: %s/chat/completions (model: not selected). Pass --send to send one request, which may incur charges.\\n",
    base_url
  ))
  quit(save = "no", status = 0)
}

model_id <- trimws(Sys.getenv("WANMO_MODEL", unset = ""))
if (!nzchar(model_id)) {
  stop("WANMO_MODEL is missing or empty. Set an exact text Chat Completions model ID in this shell only.", call. = FALSE)
}

key <- trimws(Sys.getenv("WANMO_API_KEY", unset = ""))
if (!nzchar(key)) {
  stop("WANMO_API_KEY is missing or empty. Set it in this shell only.", call. = FALSE)
}

# Limit attempts inside this standalone process (default: 3 tries, 300s timeout).
options(ellmer_max_tries = 1L)

# Pass the raw key closure so ellmer_req_credentials() adds "Bearer " once
# (R/utils-auth.R:81-82) and avoids deprecated api_key (since 0.4.0).
chat <- ellmer::chat_openai_compatible(
  base_url = base_url,
  name = "Wanmo",
  model = model_id,
  credentials = function() key,
  echo = "none"
)

# echo = "none" disables console echo and requests non-streaming (not all telemetry/logging).
# Print reply length, not the reply or key. Debug logging/instrumentation are outside scope.
reply <- chat$chat("Reply only with OK.", echo = "none")
cat("Completed one call. Match Usage Logs; reply length:", nchar(reply), "\\n")`,
        },
      },
      {
        titleKey: "DOCS.ELLMER.STEP_4_TITLE",
        bodyKey: "DOCS.ELLMER.STEP_4_DESC",
        code: {
          lang: "bash",
          value: "Rscript --vanilla wanmo_ellmer_once.R --send",
        },
      },
    ],
    gotchaKeys: ["DOCS.ELLMER.TS_1_DESC", "DOCS.ELLMER.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      version:
        "ellmer 0.5.2 (R >= 4.1; CRAN 0.5.2; source SHA 815d3d1e77d629fe28523f5c785c690447089de3)",
      reviewed: "2026-12-23",
      sources: [
        {
          label: "ellmer chat_openai_compatible() reference",
          url: "https://ellmer.tidyverse.org/reference/chat_openai_compatible.html",
        },
        {
          label: "CRAN package ellmer 0.5.2",
          url: "https://cran.r-project.org/package=ellmer",
        },
        {
          label: "R/provider-openai-compatible.R (pinned)",
          url: "https://github.com/tidyverse/ellmer/blob/815d3d1e77d629fe28523f5c785c690447089de3/R/provider-openai-compatible.R",
        },
        {
          label: "R/utils-auth.R (pinned)",
          url: "https://github.com/tidyverse/ellmer/blob/815d3d1e77d629fe28523f5c785c690447089de3/R/utils-auth.R",
        },
        {
          label: "R/httr2.R (pinned)",
          url: "https://github.com/tidyverse/ellmer/blob/815d3d1e77d629fe28523f5c785c690447089de3/R/httr2.R",
        },
        {
          label: "R/provider-openrouter.R attribution reference (pinned)",
          url: "https://github.com/tidyverse/ellmer/blob/815d3d1e77d629fe28523f5c785c690447089de3/R/provider-openrouter.R",
        },
        {
          label: "OpenAI deprecations (gpt-4o-mini shutdown 2027-01-14)",
          url: "https://developers.openai.com/api/docs/deprecations",
        },
        {
          label: "Public anonymous Wanmo pricing catalog",
          url: "https://api.wanmo.ai/api/pricing",
        },
      ],
    },
  },
  {
    slug: "tavo",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "tavo" },
    },
    i18nPrefix: "DOCS.TAVO",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.TAVO.TITLE",
    subtitleKey: "DOCS.TAVO.SUBTITLE",
    badgeKey: "DOCS.TAVO.BADGE",
    iconKey: "tavo",
    color: guideColor("pink"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.TAVO.STEP_1_TITLE",
        bodyKey: "DOCS.TAVO.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.TAVO.STEP_2_TITLE",
        bodyKey: "DOCS.TAVO.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.TAVO.STEP_3_TITLE",
        bodyKey: "DOCS.TAVO.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.TAVO.STEP_4_TITLE",
        bodyKey: "DOCS.TAVO.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.TAVO.TS_1_DESC", "DOCS.TAVO.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-21",
      sources: [
        {
          label: "Tavo OpenAI-protocol guide",
          url: "https://docs.tavoai.dev/en/guides/api-setting/get-key/openai-protocol/",
        },
      ],
    },
  },
  {
    slug: "sillytavern",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "sillytavern" },
    },
    i18nPrefix: "DOCS.SILLYTAVERN",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.SILLYTAVERN.TITLE",
    subtitleKey: "DOCS.SILLYTAVERN.SUBTITLE",
    badgeKey: "DOCS.SILLYTAVERN.BADGE",
    iconKey: "sillytavern",
    color: guideColor("pink"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      messages: true,
      streaming: true,
      toolCalling: true,
    },
    chatCompletionsOnly: true,
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.SILLYTAVERN.STEP_1_TITLE",
        bodyKey: "DOCS.SILLYTAVERN.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.SILLYTAVERN.STEP_2_TITLE",
        bodyKey: "DOCS.SILLYTAVERN.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.SILLYTAVERN.STEP_3_TITLE",
        bodyKey: "DOCS.SILLYTAVERN.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.SILLYTAVERN.STEP_4_TITLE",
        bodyKey: "DOCS.SILLYTAVERN.STEP_4_DESC",
        code: {
          lang: "text",
          value: `Custom Endpoint (Base URL): ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.SILLYTAVERN.STEP_5_TITLE",
        bodyKey: "DOCS.SILLYTAVERN.STEP_5_DESC",
      },
      {
        titleKey: "DOCS.SILLYTAVERN.STEP_6_TITLE",
        bodyKey: "DOCS.SILLYTAVERN.STEP_6_DESC",
      },
    ],
    install: {
      titleKey: "DOCS.SILLYTAVERN.TERMUX_TITLE",
      descKey: "DOCS.SILLYTAVERN.TERMUX_DESC",
      steps: [
        {
          titleKey: "DOCS.SILLYTAVERN.TERMUX_STEP_1_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.TERMUX_STEP_1_DESC",
        },
        {
          titleKey: "DOCS.SILLYTAVERN.TERMUX_STEP_2_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.TERMUX_STEP_2_DESC",
          code: {
            lang: "bash",
            value: "termux-change-repo\npkg update && pkg upgrade",
          },
        },
        {
          titleKey: "DOCS.SILLYTAVERN.TERMUX_STEP_3_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.TERMUX_STEP_3_DESC",
          code: { lang: "bash", value: "pkg install git nodejs-lts nano" },
        },
        {
          titleKey: "DOCS.SILLYTAVERN.TERMUX_STEP_4_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.TERMUX_STEP_4_DESC",
          code: {
            lang: "bash",
            value:
              "git clone https://github.com/SillyTavern/SillyTavern -b release",
          },
        },
        {
          titleKey: "DOCS.SILLYTAVERN.TERMUX_STEP_5_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.TERMUX_STEP_5_DESC",
          code: { lang: "bash", value: "cd ~/SillyTavern\nbash start.sh" },
        },
        {
          titleKey: "DOCS.SILLYTAVERN.TERMUX_STEP_6_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.TERMUX_STEP_6_DESC",
          code: {
            lang: "bash",
            value: "cd ~/SillyTavern\ngit pull --rebase --autostash",
          },
        },
      ],
    },
    gotchaKeys: [
      "DOCS.SILLYTAVERN.GOTCHA_1",
      "DOCS.SILLYTAVERN.GOTCHA_2",
      "DOCS.SILLYTAVERN.GOTCHA_3",
      "DOCS.SILLYTAVERN.GOTCHA_4",
      "DOCS.SILLYTAVERN.GOTCHA_5",
    ],
    relatedGuides: ["janitor-ai"],
  },
  {
    slug: "janitor-ai",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "janitor-ai" },
    },
    i18nPrefix: "DOCS.JANITOR_AI",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.JANITOR_AI.TITLE",
    subtitleKey: "DOCS.JANITOR_AI.SUBTITLE",
    badgeKey: "DOCS.JANITOR_AI.BADGE",
    iconKey: "janitor-ai",
    logoSrc: "/images/icons/janitor-ai.png",
    color: guideColor("teal"),
    baseUrl: `${env.apiUrl}/v1`,
    apiPath: "/chat/completions",
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    chatCompletionsOnly: true,
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.JANITOR_AI.STEP_1_TITLE",
        bodyKey: "DOCS.JANITOR_AI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.JANITOR_AI.STEP_2_TITLE",
        bodyKey: "DOCS.JANITOR_AI.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.JANITOR_AI.STEP_3_TITLE",
        bodyKey: "DOCS.JANITOR_AI.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Proxy URL: ${env.apiUrl}/v1/chat/completions`,
        },
      },
      {
        titleKey: "DOCS.JANITOR_AI.STEP_4_TITLE",
        bodyKey: "DOCS.JANITOR_AI.STEP_4_DESC",
      },
      {
        titleKey: "DOCS.JANITOR_AI.STEP_5_TITLE",
        bodyKey: "DOCS.JANITOR_AI.STEP_5_DESC",
      },
      {
        titleKey: "DOCS.JANITOR_AI.STEP_6_TITLE",
        bodyKey: "DOCS.JANITOR_AI.STEP_6_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.JANITOR_AI.GOTCHA_1",
      "DOCS.JANITOR_AI.GOTCHA_2",
      "DOCS.JANITOR_AI.GOTCHA_3",
      "DOCS.JANITOR_AI.GOTCHA_4",
      "DOCS.JANITOR_AI.GOTCHA_5",
      "DOCS.JANITOR_AI.GOTCHA_6",
    ],
    relatedGuides: ["sillytavern"],
    faq: [
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_1_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_1_A",
      },
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_2_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_2_A",
      },
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_3_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_3_A",
      },
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_4_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_4_A",
      },
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_5_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_5_A",
      },
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_6_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_6_A",
      },
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_7_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_7_A",
      },
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_8_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_8_A",
      },
    ],
  },
  {
    slug: "risuai",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "risuai" } },
    i18nPrefix: "DOCS.RISUAI",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.RISUAI.TITLE",
    subtitleKey: "DOCS.RISUAI.SUBTITLE",
    badgeKey: "DOCS.RISUAI.BADGE",
    iconKey: "risuai",
    logoSrc: "/images/icons/risuai.png",
    color: guideColor("amber"),
    baseUrl: `${env.apiUrl}/v1`,
    apiPath: "/chat/completions",
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.RISUAI.STEP_1_TITLE",
        bodyKey: "DOCS.RISUAI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.RISUAI.STEP_2_TITLE",
        bodyKey: "DOCS.RISUAI.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.RISUAI.STEP_3_TITLE",
        bodyKey: "DOCS.RISUAI.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.RISUAI.STEP_4_TITLE",
        bodyKey: "DOCS.RISUAI.STEP_4_DESC",
        code: {
          lang: "text",
          value: `Request URL: ${env.apiUrl}/v1/chat/completions`,
        },
      },
      {
        titleKey: "DOCS.RISUAI.STEP_5_TITLE",
        bodyKey: "DOCS.RISUAI.STEP_5_DESC",
      },
      {
        titleKey: "DOCS.RISUAI.STEP_6_TITLE",
        bodyKey: "DOCS.RISUAI.STEP_6_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.RISUAI.GOTCHA_1",
      "DOCS.RISUAI.GOTCHA_2",
      "DOCS.RISUAI.GOTCHA_3",
      "DOCS.RISUAI.GOTCHA_4",
    ],
  },
  {
    slug: "chub",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "chub" } },
    i18nPrefix: "DOCS.CHUB",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.CHUB.TITLE",
    subtitleKey: "DOCS.CHUB.SUBTITLE",
    badgeKey: "DOCS.CHUB.BADGE",
    iconKey: "chub",
    logoSrc: "/images/icons/chub-ai.png",
    logoMono: true,
    color: guideColor("rose"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CHUB.STEP_1_TITLE",
        bodyKey: "DOCS.CHUB.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.CHUB.STEP_2_TITLE",
        bodyKey: "DOCS.CHUB.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.CHUB.STEP_3_TITLE",
        bodyKey: "DOCS.CHUB.STEP_3_DESC",
        code: {
          lang: "text",
          value: `OpenAI Reverse Proxy: ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.CHUB.STEP_4_TITLE",
        bodyKey: "DOCS.CHUB.STEP_4_DESC",
      },
      {
        titleKey: "DOCS.CHUB.STEP_5_TITLE",
        bodyKey: "DOCS.CHUB.STEP_5_DESC",
      },
      {
        titleKey: "DOCS.CHUB.STEP_CONFIG_TITLE",
        bodyKey: "DOCS.CHUB.STEP_CONFIG_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.CHUB.GOTCHA_1",
      "DOCS.CHUB.GOTCHA_2",
      "DOCS.CHUB.GOTCHA_3",
      "DOCS.CHUB.GOTCHA_4",
    ],
  },
  {
    slug: "agnai",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "agnai" } },
    i18nPrefix: "DOCS.AGNAI",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.AGNAI.TITLE",
    subtitleKey: "DOCS.AGNAI.SUBTITLE",
    badgeKey: "DOCS.AGNAI.BADGE",
    iconKey: "agnai",
    logoSrc: "/images/icons/agnai.png",
    color: guideColor("sky"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.AGNAI.STEP_1_TITLE",
        bodyKey: "DOCS.AGNAI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.AGNAI.STEP_2_TITLE",
        bodyKey: "DOCS.AGNAI.STEP_2_DESC",
        code: {
          lang: "text",
          value: `Label: ${env.appName}
URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY
Request Format: OpenAI Compat (Chat)`,
        },
      },
      {
        titleKey: "DOCS.AGNAI.STEP_3_TITLE",
        bodyKey: "DOCS.AGNAI.STEP_3_DESC",
        code: { lang: "text", value: "YOUR_MODEL_ID" },
      },
    ],
    gotchaKeys: ["DOCS.AGNAI.GOTCHA_1", "DOCS.AGNAI.GOTCHA_2"],
  },
  {
    slug: "opencode",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "opencode" },
    },
    i18nPrefix: "DOCS.OPENCODE",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.OPENCODE.TITLE",
    subtitleKey: "DOCS.OPENCODE.SUBTITLE",
    badgeKey: "DOCS.OPENCODE.BADGE",
    iconKey: "opencode",
    color: guideColor("cyan"),
    baseUrl: `${env.apiUrl}/v1`,
    // OpenCode selects the API by package. Show both packages in step 1.
    compatibility: {
      chatCompletions: true,
      responses: true,
      streaming: true,
      toolCalling: true,
    },
    responsesFirst: true,
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.OPENCODE.JSONC_STEP_1_TITLE",
        bodyKey: "DOCS.OPENCODE.JSONC_STEP_1_DESC",
        code: {
          lang: "jsonc",
          value: openCodeConfig(false),
          chatValue: openCodeConfig(true),
        },
      },
      {
        titleKey: "DOCS.OPENCODE.JSONC_STEP_2_TITLE",
        bodyKey: "DOCS.OPENCODE.JSONC_STEP_2_DESC",
        osCode: {
          windows: {
            lang: "powershell",
            value: `$env:WANMO_API_KEY = [System.Net.NetworkCredential]::new("", (Read-Host "Wanmo API key" -AsSecureString)).Password
opencode models`,
          },
          macos: {
            lang: "bash",
            value: `printf 'Wanmo API key: '; read -rs WANMO_API_KEY && export WANMO_API_KEY && echo && opencode models`,
          },
          linux: {
            lang: "bash",
            value: `printf 'Wanmo API key: '; read -rs WANMO_API_KEY && export WANMO_API_KEY && echo && opencode models`,
          },
        },
      },
      {
        titleKey: "DOCS.OPENCODE.STEP_3_TITLE",
        bodyKey: "DOCS.OPENCODE.STEP_3_DESC",
        code: { lang: "bash", value: "opencode" },
        image: {
          src: "/images/docs/opencode-models.webp",
          width: 1194,
          height: 253,
        },
      },
      {
        titleKey: "DOCS.OPENCODE.STEP_4_TITLE",
        bodyKey: "DOCS.OPENCODE.STEP_4_DESC",
        image: {
          src: "/images/docs/opencode-provider.webp",
          width: 957,
          height: 306,
        },
      },
      {
        titleKey: "DOCS.OPENCODE.STEP_5_TITLE",
        bodyKey: "DOCS.OPENCODE.STEP_5_DESC",
        image: {
          src: "/images/docs/opencode-verify.webp",
          width: 1194,
          height: 185,
        },
      },
    ],
    sections: [
      {
        id: "opencode-v1",
        titleKey: "DOCS.OPENCODE.FORMAT_TITLE",
        descKey: "DOCS.OPENCODE.FORMAT_DESC",
        steps: [
          {
            titleKey: "DOCS.OPENCODE.STEP_1_TITLE",
            bodyKey: "DOCS.OPENCODE.STEP_1_DESC",
            osCode: {
              windows: {
                lang: "powershell",
                value: `$f = "$env:USERPROFILE\\.config\\opencode\\opencode.json"
New-Item -ItemType Directory -Force (Split-Path $f) | Out-Null
if (!(Test-Path $f)) { New-Item -ItemType File $f | Out-Null }
notepad.exe $f`,
              },
              macos: {
                lang: "bash",
                value: `mkdir -p ~/.config/opencode && touch ~/.config/opencode/opencode.json
open -t ~/.config/opencode/opencode.json`,
              },
              linux: {
                lang: "bash",
                value: `mkdir -p ~/.config/opencode && touch ~/.config/opencode/opencode.json
xdg-open ~/.config/opencode/opencode.json`,
              },
            },
          },
          {
            titleKey: "DOCS.OPENCODE.STEP_2_TITLE",
            bodyKey: "DOCS.OPENCODE.STEP_2_DESC",
            code: {
              lang: "json",
              value: `{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "${env.appName.toLowerCase()}-live": {
      "name": "${env.appName}",
      "npm": "@ai-sdk/openai",
      "options": {
        "apiKey": "{env:WANMO_API_KEY}",
        "baseURL": "${env.apiUrl}/v1"
      },
      "models": {
__FREE_MODEL_KEYS__
      }
    }
  }
}`,
            },
          },
          {
            titleKey: "DOCS.OPENCODE.LEGACY_STEP_TITLE",
            bodyKey: "DOCS.OPENCODE.LEGACY_STEP_DESC",
            code: {
              lang: "jsonc",
              value: `"npm": "@ai-sdk/openai-compatible"`,
            },
          },
        ],
      },
    ],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    gotchaKeys: [
      "DOCS.OPENCODE.GOTCHA_1",
      "DOCS.OPENCODE.GOTCHA_3",
      "DOCS.OPENCODE.GOTCHA_4",
    ],
    verification: {
      version: "OpenCode CLI 2.6.6",
      reviewed: "2026-12-20",
      sources: [
        {
          label: "OpenCode configuration",
          url: "https://opencode.ai/docs/config",
        },
        {
          label: "OpenCode providers",
          url: "https://opencode.ai/docs/providers",
        },
        {
          label: "OpenCode providers (v1, opencode.json)",
          url: "https://opencode.ai/v1/docs/providers/",
        },
      ],
    },
  },
  {
    slug: "qoder",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "qoder" },
    },
    i18nPrefix: "DOCS.QODER",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.QODER.TITLE",
    subtitleKey: "DOCS.QODER.SUBTITLE",
    badgeKey: "DOCS.QODER.BADGE",
    iconKey: "qoder",
    color: guideColor("violet"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.QODER.STEP_1_TITLE",
        bodyKey: "DOCS.QODER.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.QODER.STEP_2_TITLE",
        bodyKey: "DOCS.QODER.STEP_2_DESC",
        code: {
          lang: "text",
          value: `${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.QODER.STEP_3_TITLE",
        bodyKey: "DOCS.QODER.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.QODER.STEP_4_TITLE",
        bodyKey: "DOCS.QODER.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.QODER.TS_1_DESC", "DOCS.QODER.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-21",
      sources: [
        {
          label: "Qoder custom models",
          url: "https://docs.qoder.com/qoder/custom-models",
        },
      ],
    },
  },
  {
    slug: "freebuff",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "freebuff" },
    },
    i18nPrefix: "DOCS.FREEBUFF",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.FREEBUFF.TITLE",
    subtitleKey: "DOCS.FREEBUFF.SUBTITLE",
    badgeKey: "DOCS.FREEBUFF.BADGE",
    iconKey: "freebuff",
    color: guideColor("emerald"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.FREEBUFF.STEP_1_TITLE",
        bodyKey: "DOCS.FREEBUFF.STEP_1_DESC",
        osCode: {
          windows: {
            lang: "powershell",
            value: `$env:WANMO_API_KEY = [System.Net.NetworkCredential]::new("", (Read-Host "Wanmo API key" -AsSecureString)).Password`,
          },
          macos: {
            lang: "bash",
            value: `printf 'Wanmo API key: '; read -rs WANMO_API_KEY && export WANMO_API_KEY && echo`,
          },
          linux: {
            lang: "bash",
            value: `printf 'Wanmo API key: '; read -rs WANMO_API_KEY && export WANMO_API_KEY && echo`,
          },
        },
      },
      {
        titleKey: "DOCS.FREEBUFF.STEP_2_TITLE",
        bodyKey: "DOCS.FREEBUFF.STEP_2_DESC",
        code: {
          lang: "text",
          value: `/byok add wanmo openai-compatible YOUR_MODEL_ID WANMO_API_KEY ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.FREEBUFF.STEP_3_TITLE",
        bodyKey: "DOCS.FREEBUFF.STEP_3_DESC",
        code: {
          lang: "text",
          value: "/byok select wanmo",
        },
      },
      {
        titleKey: "DOCS.FREEBUFF.STEP_4_TITLE",
        bodyKey: "DOCS.FREEBUFF.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.FREEBUFF.TS_1_DESC", "DOCS.FREEBUFF.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      version: "0.2.39",
      reviewed: "2026-12-21",
      sources: [
        {
          label: "Freebuff BYOK command (source 9e898ae)",
          url: "https://github.com/CodebuffAI/freebuff/blob/9e898ae115578fc92fd90535ed23948092a245b7/cli/src/commands/byok.ts",
        },
      ],
    },
  },
  {
    slug: "t3-code",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "t3-code" },
    },
    i18nPrefix: "DOCS.T3_CODE",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.T3_CODE.TITLE",
    subtitleKey: "DOCS.T3_CODE.SUBTITLE",
    badgeKey: "DOCS.T3_CODE.BADGE",
    iconKey: "t3-code",
    color: guideColor("sky"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    relatedGuides: ["opencode"],
    steps: [
      {
        titleKey: "DOCS.T3_CODE.STEP_1_TITLE",
        bodyKey: "DOCS.T3_CODE.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.T3_CODE.STEP_2_TITLE",
        bodyKey: "DOCS.T3_CODE.STEP_2_DESC",
        code: {
          lang: "jsonc",
          value: openCodeConfig(true),
        },
      },
      {
        titleKey: "DOCS.T3_CODE.STEP_3_TITLE",
        bodyKey: "DOCS.T3_CODE.STEP_3_DESC",
        osCode: {
          windows: {
            lang: "powershell",
            value: `$env:WANMO_API_KEY = [System.Net.NetworkCredential]::new("", (Read-Host "Wanmo API key" -AsSecureString)).Password`,
          },
          macos: {
            lang: "bash",
            value: `printf 'Wanmo API key: '; read -rs WANMO_API_KEY && export WANMO_API_KEY && echo`,
          },
          linux: {
            lang: "bash",
            value: `printf 'Wanmo API key: '; read -rs WANMO_API_KEY && export WANMO_API_KEY && echo`,
          },
        },
      },
      {
        titleKey: "DOCS.T3_CODE.STEP_4_TITLE",
        bodyKey: "DOCS.T3_CODE.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.T3_CODE.TS_1_DESC", "DOCS.T3_CODE.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-21",
      sources: [
        {
          label: "T3 Code OpenCode provider",
          url: "https://t3.codes/docs/providers-opencode",
        },
        {
          label: "OpenCode configuration",
          url: "https://opencode.ai/docs/config",
        },
        {
          label: "OpenCode providers",
          url: "https://opencode.ai/docs/providers",
        },
      ],
    },
  },
  {
    slug: "factory-droid",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "factory-droid" },
    },
    i18nPrefix: "DOCS.FACTORY_DROID",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.FACTORY_DROID.TITLE",
    subtitleKey: "DOCS.FACTORY_DROID.SUBTITLE",
    badgeKey: "DOCS.FACTORY_DROID.BADGE",
    iconKey: "factory-droid",
    color: guideColor("orange"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.FACTORY_DROID.STEP_1_TITLE",
        bodyKey: "DOCS.FACTORY_DROID.STEP_1_DESC",
        code: {
          lang: "json",
          value: `{
  "customModels": [
    {
      "model": "YOUR_MODEL_ID",
      "displayName": "Wanmo",
      "baseUrl": "${env.apiUrl}/v1",
      "apiKey": "\${WANMO_API_KEY}",
      "provider": "generic-chat-completion-api"
    }
  ]
}`,
        },
      },
      {
        titleKey: "DOCS.FACTORY_DROID.STEP_2_TITLE",
        bodyKey: "DOCS.FACTORY_DROID.STEP_2_DESC",
        osCode: {
          windows: {
            lang: "powershell",
            value: `$env:WANMO_API_KEY = [System.Net.NetworkCredential]::new("", (Read-Host "Wanmo API key" -AsSecureString)).Password`,
          },
          macos: {
            lang: "bash",
            value: `printf 'Wanmo API key: '; read -rs WANMO_API_KEY && export WANMO_API_KEY && echo`,
          },
          linux: {
            lang: "bash",
            value: `printf 'Wanmo API key: '; read -rs WANMO_API_KEY && export WANMO_API_KEY && echo`,
          },
        },
      },
      {
        titleKey: "DOCS.FACTORY_DROID.STEP_3_TITLE",
        bodyKey: "DOCS.FACTORY_DROID.STEP_3_DESC",
        code: { lang: "bash", value: "droid" },
      },
      {
        titleKey: "DOCS.FACTORY_DROID.STEP_4_TITLE",
        bodyKey: "DOCS.FACTORY_DROID.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.FACTORY_DROID.TS_1_DESC", "DOCS.FACTORY_DROID.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      version: "1.38.0",
      reviewed: "2026-12-21",
      sources: [
        {
          label: "Factory Custom Models (BYOK)",
          url: "https://docs.factory.com/model-independence/byok",
        },
      ],
    },
  },
  {
    slug: "claude-mem",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "claude-mem" },
    },
    i18nPrefix: "DOCS.CLAUDE_MEM",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.CLAUDE_MEM.TITLE",
    subtitleKey: "DOCS.CLAUDE_MEM.SUBTITLE",
    badgeKey: "DOCS.CLAUDE_MEM.BADGE",
    iconKey: "claude-mem",
    color: { ...guideColor("slate"), accent: "text-slate-800 dark:text-slate-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CLAUDE_MEM.STEP_1_TITLE",
        bodyKey: "DOCS.CLAUDE_MEM.STEP_1_DESC",
        code: {
          lang: "text",
          value: "OPENAI_COMPAT_API_KEY=PASTE_DEDICATED_WANMO_KEY_HERE",
        },
      },
      {
        titleKey: "DOCS.CLAUDE_MEM.STEP_2_TITLE",
        bodyKey: "DOCS.CLAUDE_MEM.STEP_2_DESC",
        code: {
          lang: "json",
          value: `{
  "CLAUDE_MEM_PROVIDER": "openai-compatible",
  "CLAUDE_MEM_OPENAI_COMPAT_PRESET": "custom",
  "CLAUDE_MEM_OPENAI_COMPAT_BASE_URL": "${env.apiUrl}/v1",
  "CLAUDE_MEM_OPENAI_COMPAT_MODEL": "YOUR_MODEL_ID"
}`,
        },
      },
      {
        titleKey: "DOCS.CLAUDE_MEM.STEP_3_TITLE",
        bodyKey: "DOCS.CLAUDE_MEM.STEP_3_DESC",
        code: { lang: "bash", value: "npx claude-mem restart" },
      },
      {
        titleKey: "DOCS.CLAUDE_MEM.STEP_4_TITLE",
        bodyKey: "DOCS.CLAUDE_MEM.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.CLAUDE_MEM.TS_1_DESC", "DOCS.CLAUDE_MEM.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-21",
      sources: [
        {
          label: "Claude-Mem OpenAI-compatible provider docs",
          url: "https://github.com/thedotmack/claude-mem/blob/242bfc03da1b3948c5e982e059399e35b160fec4/docs/public/usage/openai-compatible-provider.mdx",
        },
      ],
    },
  },
  {
    slug: "kilo-code",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "kilo-code" },
    },
    i18nPrefix: "DOCS.KILO_CODE",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.KILO_CODE.TITLE",
    subtitleKey: "DOCS.KILO_CODE.SUBTITLE",
    badgeKey: "DOCS.KILO_CODE.BADGE",
    iconKey: "kilo-code",
    color: guideColor("fuchsia"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.KILO_CODE.STEP_1_TITLE",
        bodyKey: "DOCS.KILO_CODE.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.KILO_CODE.STEP_2_TITLE",
        bodyKey: "DOCS.KILO_CODE.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.KILO_CODE.STEP_3_TITLE",
        bodyKey: "DOCS.KILO_CODE.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.KILO_CODE.STEP_4_TITLE",
        bodyKey: "DOCS.KILO_CODE.STEP_4_DESC",
        code: {
          lang: "text",
          value: `Provider Name: ${env.appName}
API URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY
Model Name: YOUR_MODEL_ID
Supports tools: enabled`,
        },
      },
      {
        titleKey: "DOCS.KILO_CODE.STEP_5_TITLE",
        bodyKey: "DOCS.KILO_CODE.STEP_5_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.KILO_CODE.GOTCHA_1",
      "DOCS.KILO_CODE.GOTCHA_2",
      "DOCS.KILO_CODE.GOTCHA_3",
    ],
  },
  {
    slug: "zed",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "zed" } },
    i18nPrefix: "DOCS.ZED",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.ZED.TITLE",
    subtitleKey: "DOCS.ZED.SUBTITLE",
    badgeKey: "DOCS.ZED.BADGE",
    iconKey: "zed",
    logoSrc: "/images/icons/zed.svg",
    logoMono: true,
    color: guideColor("sky"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.ZED.STEP_1_TITLE",
        bodyKey: "DOCS.ZED.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.ZED.STEP_2_TITLE",
        bodyKey: "DOCS.ZED.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.ZED.STEP_3_TITLE",
        bodyKey: "DOCS.ZED.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Provider ID: ${env.appName.toLowerCase()}
Display name: ${env.appName}
Base URL: ${env.apiUrl}/v1
API key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.ZED.STEP_4_TITLE",
        bodyKey: "DOCS.ZED.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.ZED.GOTCHA_1", "DOCS.ZED.GOTCHA_2"],
  },
  {
    slug: "dsh",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "dsh" } },
    i18nPrefix: "DOCS.DSH",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.DSH.TITLE",
    subtitleKey: "DOCS.DSH.SUBTITLE",
    badgeKey: "DOCS.DSH.BADGE",
    iconKey: "dsh",
    logoSrc: "/images/icons/dsh.svg",
    logoMono: true,
    color: guideColor("indigo"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.DSH.STEP_1_TITLE",
        bodyKey: "DOCS.DSH.STEP_1_DESC",
        code: { lang: "bash", value: "npx @deepseek-ai/dsh web" },
      },
      {
        titleKey: "DOCS.DSH.STEP_2_TITLE",
        bodyKey: "DOCS.DSH.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.DSH.STEP_3_TITLE",
        bodyKey: "DOCS.DSH.STEP_3_DESC",
        code: { lang: "text", value: DSH_PROVIDER_FIELDS },
      },
      {
        titleKey: "DOCS.DSH.STEP_4_TITLE",
        bodyKey: "DOCS.DSH.STEP_4_DESC",
      },
      {
        titleKey: "DOCS.DSH.STEP_5_TITLE",
        bodyKey: "DOCS.DSH.STEP_5_DESC",
      },
    ],
    sections: [
      {
        id: "tui",
        titleKey: "DOCS.DSH.TUI_TITLE",
        descKey: "DOCS.DSH.TUI_DESC",
        steps: [
          {
            titleKey: "DOCS.DSH.TUI_STEP_1_TITLE",
            bodyKey: "DOCS.DSH.TUI_STEP_1_DESC",
            code: {
              lang: "bash",
              value: `npm install -g @deepseek-ai/dsh@0.2.2-rc.5 @deepseek-harness-tui/dsh-tui@0.20.2
dsh-tui`,
            },
          },
          {
            titleKey: "DOCS.DSH.TUI_STEP_2_TITLE",
            bodyKey: "DOCS.DSH.TUI_STEP_2_DESC",
            code: {
              lang: "text",
              value: `/provider
Route ID: ${PROVIDER_ID}
API key: YOUR_API_KEY
Base URL: ${env.apiUrl}/v1
Protocol: openai-completions`,
            },
          },
          {
            titleKey: "DOCS.DSH.TUI_STEP_3_TITLE",
            bodyKey: "DOCS.DSH.TUI_STEP_3_DESC",
          },
          {
            titleKey: "DOCS.DSH.TUI_STEP_4_TITLE",
            bodyKey: "DOCS.DSH.TUI_STEP_4_DESC",
          },
        ],
      },
      {
        id: "auto-config",
        titleKey: "DOCS.DSH.AUTO_TITLE",
        descKey: "DOCS.DSH.AUTO_DESC",
        steps: [
          {
            titleKey: "DOCS.DSH.AUTO_STEP_1_TITLE",
            bodyKey: "DOCS.DSH.AUTO_STEP_1_DESC",
            code: {
              lang: "yaml",
              value: `# $DSH_HOME/profiles/web/cordis.patch.yml
- id: llm-pi-ai
  config:
    providers:
      ${PROVIDER_ID}:
        apiKeyEnv: WANMO_API_KEY
        api: openai-completions
        baseURL: ${env.apiUrl}/v1
        models:
          - id: "YOUR_MODEL_ID"`,
            },
          },
        ],
      },
    ],
    gotchaKeys: ["DOCS.DSH.GOTCHA_1", "DOCS.DSH.GOTCHA_2"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    relatedGuides: ["dsh-desktop"],
    verification: {
      version: "DSH 0.2.2-rc.5 · dsh-TUI 0.20.2",
      reviewed: REVIEWED,
      sources: [
        { label: "DSH provider guide", url: DSH_SOURCES.providers },
        { label: "DSH README", url: DSH_SOURCES.readme },
        {
          label: "dsh-TUI install notes",
          url: "https://github.com/ccch1mneyyy/dsh-TUI/tree/v0.20.2",
        },
        {
          label: "dsh-TUI provider wizard test",
          url: "https://github.com/ccch1mneyyy/dsh-TUI/blob/v0.20.2/scripts/verify-provider-wizard.mjs",
        },
      ],
    },
  },
  {
    slug: "dsh-desktop",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "dsh-desktop" },
    },
    i18nPrefix: "DOCS.DSH_DESKTOP",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.DSH_DESKTOP.TITLE",
    subtitleKey: "DOCS.DSH_DESKTOP.SUBTITLE",
    badgeKey: "DOCS.DSH_DESKTOP.BADGE",
    iconKey: "dsh-desktop",
    color: guideColor("indigo"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.DSH_DESKTOP.STEP_1_TITLE",
        bodyKey: "DOCS.DSH_DESKTOP.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.DSH_DESKTOP.STEP_2_TITLE",
        bodyKey: "DOCS.DSH_DESKTOP.STEP_2_DESC",
        code: { lang: "text", value: DSH_PROVIDER_FIELDS },
      },
      {
        titleKey: "DOCS.DSH_DESKTOP.STEP_3_TITLE",
        bodyKey: "DOCS.DSH_DESKTOP.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.DSH_DESKTOP.STEP_4_TITLE",
        bodyKey: "DOCS.DSH_DESKTOP.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.DSH_DESKTOP.GOTCHA_1", "DOCS.DSH_DESKTOP.GOTCHA_2"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    relatedGuides: ["dsh"],
    verification: {
      version: "DSH Desktop v0.14.1 (DSH 0.2.2-rc.5)",
      reviewed: REVIEWED,
      sources: [
        {
          label: "Product and downloads",
          url: "https://www.dshdesktop.com/zh/",
        },
        {
          label: "Bundled DSH version",
          url: "https://github.com/dataelement/dsh-desktop/blob/v0.14.1/package.json",
        },
        {
          label: "Desktop model settings patch",
          url: "https://github.com/dataelement/dsh-desktop/blob/v0.14.1/patches/%40deepseek-ai%2Bdsh-client-ui-settings-models%2B0.2.2-rc.5.patch",
        },
        {
          label: "Data directory",
          url: "https://github.com/dataelement/dsh-desktop/blob/64c72122a08bf0b2392c62f47a80aadb8b30226f/docs/architecture.md",
        },
      ],
    },
  },
  {
    slug: "workbuddy",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "workbuddy" },
    },
    i18nPrefix: "DOCS.WORKBUDDY",
    kind: "general",
    category: "general",
    titleKey: "DOCS.WORKBUDDY.TITLE",
    subtitleKey: "DOCS.WORKBUDDY.SUBTITLE",
    badgeKey: "DOCS.WORKBUDDY.BADGE",
    iconKey: "workbuddy",
    logoSrc: "/images/icons/workbuddy.svg",
    logoMono: true,
    color: guideColor("violet"),
    baseUrl: `${env.apiUrl}/v1`,
    // The address form depends on the Custom protocol switch, so one
    // "Base URL" line would be wrong for half the readers.
    quickConfig: [
      { label: "URL (Custom protocol off)", value: `${env.apiUrl}/v1` },
      {
        label: "URL (Custom protocol on)",
        value: `${env.apiUrl}/v1/chat/completions`,
      },
    ],
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.WORKBUDDY.STEP_1_TITLE",
        bodyKey: "DOCS.WORKBUDDY.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.WORKBUDDY.STEP_2_TITLE",
        bodyKey: "DOCS.WORKBUDDY.STEP_2_DESC",
        code: {
          lang: "text",
          value: `URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY
Model name: YOUR_MODEL_ID`,
        },
      },
      {
        titleKey: "DOCS.WORKBUDDY.STEP_3_TITLE",
        bodyKey: "DOCS.WORKBUDDY.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Custom protocol OFF: ${env.apiUrl}/v1
Custom protocol ON:  ${env.apiUrl}/v1/chat/completions`,
        },
      },
      {
        titleKey: "DOCS.WORKBUDDY.STEP_4_TITLE",
        bodyKey: "DOCS.WORKBUDDY.STEP_4_DESC",
      },
      {
        titleKey: "DOCS.WORKBUDDY.STEP_5_TITLE",
        bodyKey: "DOCS.WORKBUDDY.STEP_5_DESC",
      },
    ],
    sections: [
      {
        id: "models-json",
        titleKey: "DOCS.WORKBUDDY.FILE_TITLE",
        descKey: "DOCS.WORKBUDDY.FILE_DESC",
        steps: [
          {
            titleKey: "DOCS.WORKBUDDY.FILE_STEP_1_TITLE",
            bodyKey: "DOCS.WORKBUDDY.FILE_STEP_1_DESC",
            code: {
              lang: "text",
              value: `International, macOS / Linux: ~/.workbuddy-ai/models.json
International, Windows:       %USERPROFILE%\\.workbuddy-ai\\models.json
China edition, macOS:         ~/.workbuddy/models.json`,
            },
          },
          {
            titleKey: "DOCS.WORKBUDDY.FILE_STEP_2_TITLE",
            bodyKey: "DOCS.WORKBUDDY.FILE_STEP_2_DESC",
            code: {
              lang: "json",
              value: `{
  "models": [
    {
      "id": "YOUR_MODEL_ID",
      "name": "YOUR_MODEL_ID",
      "vendor": "OpenAI",
      "url": "${env.apiUrl}/v1/chat/completions",
      "apiKey": "YOUR_API_KEY"
    }
  ]
}`,
            },
          },
          {
            titleKey: "DOCS.WORKBUDDY.FILE_STEP_3_TITLE",
            bodyKey: "DOCS.WORKBUDDY.FILE_STEP_3_DESC",
          },
        ],
      },
    ],
    gotchaKeys: [
      "DOCS.WORKBUDDY.GOTCHA_1",
      "DOCS.WORKBUDDY.GOTCHA_2",
      "DOCS.WORKBUDDY.GOTCHA_3",
    ],
    faq: [
      {
        questionKey: "DOCS.WORKBUDDY.FAQ_1_Q",
        answerKey: "DOCS.WORKBUDDY.FAQ_1_A",
      },
      {
        questionKey: "DOCS.WORKBUDDY.FAQ_2_Q",
        answerKey: "DOCS.WORKBUDDY.FAQ_2_A",
      },
      {
        questionKey: "DOCS.WORKBUDDY.FAQ_3_Q",
        answerKey: "DOCS.WORKBUDDY.FAQ_3_A",
      },
    ],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: REVIEWED,
      sources: [
        {
          label: "WorkBuddy model configuration (international)",
          url: "https://www.workbuddy.ai/docs/zh/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Model-Configuration",
        },
        {
          label: "WorkBuddy model configuration (China)",
          url: "https://www.codebuddy.cn/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Model",
        },
        {
          label: "Tencent Cloud manual, WorkBuddy example",
          url: "https://main.qcloudimg.com/raw/document/product/pdf/1823_130657_cn.pdf#page=117",
        },
        {
          label: "WorkBuddy changelog",
          url: "https://www.codebuddy.cn/docs/workbuddy/Changelog",
        },
      ],
    },
  },
  {
    slug: "amp",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "amp" } },
    i18nPrefix: "DOCS.AMP",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.AMP.TITLE",
    subtitleKey: "DOCS.AMP.SUBTITLE",
    badgeKey: "DOCS.AMP.BADGE",
    iconKey: "amp",
    color: guideColor("rose"),
    baseUrl: `${env.apiUrl}/v1`,
    // Amp routes per provider type, so both address forms are shown.
    quickConfig: [
      { label: "OpenAI-type route", value: `${env.apiUrl}/v1` },
      { label: "Anthropic-type route", value: env.apiUrl },
    ],
    compatibility: { chatCompletions: true, messages: true },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.AMP.STEP_1_TITLE",
        bodyKey: "DOCS.AMP.STEP_1_DESC",
        code: { lang: "bash", value: "amp config model-providers" },
      },
      {
        titleKey: "DOCS.AMP.STEP_2_TITLE",
        bodyKey: "DOCS.AMP.STEP_2_DESC",
        code: {
          lang: "text",
          value: `OpenAI-type route:    ${env.apiUrl}/v1
Anthropic-type route: ${env.apiUrl}
API key: YOUR_API_KEY
Model: YOUR_MODEL_ID`,
        },
      },
      {
        titleKey: "DOCS.AMP.STEP_3_TITLE",
        bodyKey: "DOCS.AMP.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.AMP.STEP_4_TITLE",
        bodyKey: "DOCS.AMP.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.AMP.GOTCHA_1", "DOCS.AMP.GOTCHA_2"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: REVIEWED,
      sources: [
        {
          label: "Amp model routing",
          url: "https://ampcode.com/docs/customize/model-routing",
        },
      ],
    },
  },
  {
    slug: "goose",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "goose" } },
    i18nPrefix: "DOCS.GOOSE",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.GOOSE.TITLE",
    subtitleKey: "DOCS.GOOSE.SUBTITLE",
    badgeKey: "DOCS.GOOSE.BADGE",
    iconKey: "goose",
    color: guideColor("slate"),
    baseUrl: env.apiUrl,
    // The built-in OpenAI provider takes host and path in separate variables.
    quickConfig: [
      { label: "OPENAI_HOST", value: env.apiUrl },
      { label: "OPENAI_BASE_PATH", value: "v1/chat/completions" },
    ],
    compatibility: { chatCompletions: true, messages: true },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.GOOSE.STEP_1_TITLE",
        bodyKey: "DOCS.GOOSE.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.GOOSE.STEP_2_TITLE",
        bodyKey: "DOCS.GOOSE.STEP_2_DESC",
        code: { lang: "bash", value: "goose configure" },
      },
      {
        titleKey: "DOCS.GOOSE.STEP_3_TITLE",
        bodyKey: "DOCS.GOOSE.STEP_3_DESC",
        osCode: {
          windows: {
            lang: "powershell",
            value: `$env:OPENAI_HOST="${env.apiUrl}"
$env:OPENAI_BASE_PATH="v1/chat/completions"
$env:OPENAI_API_KEY="YOUR_API_KEY"`,
          },
          macos: {
            lang: "bash",
            value: `export OPENAI_HOST="${env.apiUrl}"
export OPENAI_BASE_PATH="v1/chat/completions"
export OPENAI_API_KEY="YOUR_API_KEY"`,
          },
          linux: {
            lang: "bash",
            value: `export OPENAI_HOST="${env.apiUrl}"
export OPENAI_BASE_PATH="v1/chat/completions"
export OPENAI_API_KEY="YOUR_API_KEY"`,
          },
        },
      },
      {
        titleKey: "DOCS.GOOSE.STEP_4_TITLE",
        bodyKey: "DOCS.GOOSE.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.GOOSE.GOTCHA_1", "DOCS.GOOSE.GOTCHA_2"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: REVIEWED,
      sources: [
        {
          label: "Goose provider documentation",
          url: "https://github.com/aaif-goose/goose/blob/main/documentation/docs/getting-started/providers.md",
        },
      ],
    },
  },
  {
    slug: "cline",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "cline" } },
    i18nPrefix: "DOCS.CLINE",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.CLINE.TITLE",
    subtitleKey: "DOCS.CLINE.SUBTITLE",
    badgeKey: "DOCS.CLINE.BADGE",
    iconKey: "cline",
    color: guideColor("blue"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    chatCompletionsOnly: true,
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CLINE.STEP_1_TITLE",
        bodyKey: "DOCS.CLINE.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.CLINE.STEP_2_TITLE",
        bodyKey: "DOCS.CLINE.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.CLINE.STEP_3_TITLE",
        bodyKey: "DOCS.CLINE.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.CLINE.STEP_4_TITLE",
        bodyKey: "DOCS.CLINE.STEP_4_DESC",
        code: {
          lang: "text",
          value: `Base URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY
Model ID: YOUR_MODEL_ID`,
        },
      },
    ],
    gotchaKeys: ["DOCS.CLINE.GOTCHA_1", "DOCS.CLINE.GOTCHA_2"],
  },
  {
    slug: "roo-code",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "roo-code" },
    },
    i18nPrefix: "DOCS.ROO_CODE",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.ROO_CODE.TITLE",
    subtitleKey: "DOCS.ROO_CODE.SUBTITLE",
    badgeKey: "DOCS.ROO_CODE.BADGE",
    iconKey: "roo-code",
    color: guideColor("orange"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    chatCompletionsOnly: true,
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.ROO_CODE.STEP_2_TITLE",
        bodyKey: "DOCS.ROO_CODE.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.ROO_CODE.STEP_3_TITLE",
        bodyKey: "DOCS.ROO_CODE.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.ROO_CODE.STEP_4_TITLE",
        bodyKey: "DOCS.ROO_CODE.STEP_4_DESC",
        code: {
          lang: "text",
          value: `Base URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY
Model: YOUR_MODEL_ID`,
        },
      },
    ],
    notice: {
      type: "warn",
      titleKey: "DOCS.ROO_CODE.SUNSET_TITLE",
      bodyKey: "DOCS.ROO_CODE.SUNSET_DESC",
      guides: ["cline", "kilo-code"],
    },
    gotchaKeys: ["DOCS.ROO_CODE.GOTCHA_1", "DOCS.ROO_CODE.GOTCHA_2"],
    verification: {
      reviewed: REVIEWED,
      sources: [
        {
          label: "Roo Code sunset notice",
          url: "https://github.com/RooCodeInc/Roo-Code-Docs/blob/main/docs/sunset.md",
        },
        {
          label: "Roo Code OpenAI Compatible provider",
          url: "https://github.com/RooCodeInc/Roo-Code/blob/main/apps/docs/docs/providers/openai-compatible.md",
        },
      ],
    },
  },
  {
    slug: "continue-dev",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "continue-dev" },
    },
    i18nPrefix: "DOCS.CONTINUE_DEV",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.CONTINUE_DEV.TITLE",
    subtitleKey: "DOCS.CONTINUE_DEV.SUBTITLE",
    badgeKey: "DOCS.CONTINUE_DEV.BADGE",
    iconKey: "continue-dev",
    logoSrc: "/images/icons/continue-dev.svg",
    color: guideColor("slate"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CONTINUE_DEV.STEP_1_TITLE",
        bodyKey: "DOCS.CONTINUE_DEV.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.CONTINUE_DEV.STEP_2_TITLE",
        bodyKey: "DOCS.CONTINUE_DEV.STEP_2_DESC",
        code: {
          lang: "yaml",
          value: `models:
  - name: ${env.appName} model
    provider: openai
    model: YOUR_MODEL_ID
    apiBase: ${env.apiUrl}/v1
    apiKey: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.CONTINUE_DEV.STEP_3_TITLE",
        bodyKey: "DOCS.CONTINUE_DEV.STEP_3_DESC",
      },
    ],
    gotchaKeys: ["DOCS.CONTINUE_DEV.GOTCHA_1", "DOCS.CONTINUE_DEV.GOTCHA_2"],
  },
  {
    slug: "aider",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "aider" } },
    i18nPrefix: "DOCS.AIDER",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.AIDER.TITLE",
    subtitleKey: "DOCS.AIDER.SUBTITLE",
    badgeKey: "DOCS.AIDER.BADGE",
    iconKey: "aider",
    logoSrc: "/images/icons/aider.svg",
    color: guideColor("green"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.AIDER.STEP_1_TITLE",
        bodyKey: "DOCS.AIDER.STEP_1_DESC",
        code: {
          lang: "bash",
          value: `export OPENAI_API_BASE=${env.apiUrl}/v1
export OPENAI_API_KEY=YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.AIDER.STEP_2_TITLE",
        bodyKey: "DOCS.AIDER.STEP_2_DESC",
        code: {
          lang: "bash",
          value: "aider --model openai/YOUR_MODEL_ID",
        },
      },
      {
        titleKey: "DOCS.AIDER.STEP_3_TITLE",
        bodyKey: "DOCS.AIDER.STEP_3_DESC",
        code: {
          lang: "yaml",
          value: `openai-api-base: ${env.apiUrl}/v1
openai-api-key: YOUR_API_KEY
model: openai/YOUR_MODEL_ID`,
        },
      },
    ],
    gotchaKeys: ["DOCS.AIDER.GOTCHA_1", "DOCS.AIDER.GOTCHA_2"],
  },
  {
    slug: "cursor",
    agentConfig: {
      lang: "text",
      label: "Cursor Settings → Models",
      value: CURSOR_SETTINGS,
    },
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "cursor" } },
    i18nPrefix: "DOCS.CURSOR",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.CURSOR.TITLE",
    subtitleKey: "DOCS.CURSOR.SUBTITLE",
    badgeKey: "DOCS.CURSOR.BADGE",
    iconKey: "cursor",
    color: guideColor("slate"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CURSOR.STEP_1_TITLE",
        bodyKey: "DOCS.CURSOR.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.CURSOR.STEP_2_TITLE",
        bodyKey: "DOCS.CURSOR.STEP_2_DESC",
        code: { lang: "text", value: CURSOR_SETTINGS },
      },
      {
        titleKey: "DOCS.CURSOR.STEP_3_TITLE",
        bodyKey: "DOCS.CURSOR.STEP_3_DESC",
        // Cursor routes any id starting with claude- to its Anthropic key slot.
        code: { lang: "text", value: "YOUR_MODEL_ID" },
      },
      {
        titleKey: "DOCS.CURSOR.STEP_4_TITLE",
        bodyKey: "DOCS.CURSOR.STEP_4_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.CURSOR.GOTCHA_1",
      "DOCS.CURSOR.GOTCHA_2",
      "DOCS.CURSOR.GOTCHA_3",
    ],
  },
  {
    slug: "github-copilot",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "github-copilot" },
    },
    i18nPrefix: "DOCS.GITHUB_COPILOT",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.GITHUB_COPILOT.TITLE",
    subtitleKey: "DOCS.GITHUB_COPILOT.SUBTITLE",
    badgeKey: "DOCS.GITHUB_COPILOT.BADGE",
    iconKey: "github-copilot",
    color: guideColor("purple"),
    baseUrl: `${env.apiUrl}/v1`,
    apiPath: "/chat/completions",
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.GITHUB_COPILOT.STEP_1_TITLE",
        bodyKey: "DOCS.GITHUB_COPILOT.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.GITHUB_COPILOT.STEP_2_TITLE",
        bodyKey: "DOCS.GITHUB_COPILOT.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.GITHUB_COPILOT.STEP_3_TITLE",
        bodyKey: "DOCS.GITHUB_COPILOT.STEP_3_DESC",
        code: {
          lang: "json",
          value: `"models": [
  {
    "id": "YOUR_MODEL_ID",
    "name": "${env.appName}",
    "url": "${env.apiUrl}/v1/chat/completions",
    "toolCalling": true,
    "vision": false,
    "maxInputTokens": 128000,
    "maxOutputTokens": 16000
  }
]`,
        },
      },
      {
        titleKey: "DOCS.GITHUB_COPILOT.STEP_4_TITLE",
        bodyKey: "DOCS.GITHUB_COPILOT.STEP_4_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.GITHUB_COPILOT.GOTCHA_1",
      "DOCS.GITHUB_COPILOT.GOTCHA_2",
      "DOCS.GITHUB_COPILOT.GOTCHA_3",
    ],
  },
  {
    slug: "cc-switch",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "cc-switch" },
    },
    i18nPrefix: "DOCS.CC_SWITCH",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.CC_SWITCH.TITLE",
    subtitleKey: "DOCS.CC_SWITCH.SUBTITLE",
    badgeKey: "DOCS.CC_SWITCH.BADGE",
    iconKey: "cc-switch",
    logoSrc: "/images/icons/cc-switch.png",
    color: guideColor("violet"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      messages: true,
      responses: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [],
    customComponent: "cc-switch",
  },
  {
    slug: "claude-code",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "claude-code" },
    },
    i18nPrefix: "DOCS.CLAUDE_CODE",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.CLAUDE_CODE.TITLE",
    subtitleKey: "DOCS.CLAUDE_CODE.SUBTITLE",
    badgeKey: "DOCS.CLAUDE_CODE.BADGE",
    iconKey: "claude-code",
    color: guideColor("orange"),
    // Bare root: Claude Code appends /v1/messages itself.
    baseUrl: env.apiUrl,
    compatibility: {
      messages: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [],
    agentConfig: {
      lang: "json",
      label: "~/.claude/settings.json",
      value: CLAUDE_CODE_SETTINGS,
    },
    customComponent: "claude-code",
  },
  {
    slug: "codex",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "codex" } },
    i18nPrefix: "DOCS.CODEX",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.CODEX.TITLE",
    subtitleKey: "DOCS.CODEX.SUBTITLE",
    badgeKey: "DOCS.CODEX.BADGE",
    iconKey: "codex",
    color: guideColor("emerald"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      responses: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CODEX.STEP_1_TITLE",
        bodyKey: "DOCS.CODEX.STEP_1_DESC",
        code: { lang: "bash", value: "npm install -g @openai/codex" },
      },
      {
        titleKey: "DOCS.CODEX.STEP_2_TITLE",
        bodyKey: "DOCS.CODEX.STEP_2_DESC",
        code: { lang: "toml", value: CODEX_CONFIG_TOML },
      },
      {
        titleKey: "DOCS.CODEX.STEP_3_TITLE",
        bodyKey: "DOCS.CODEX.STEP_3_DESC",
        osCode: {
          windows: {
            lang: "powershell",
            value: `$env:WANMO_API_KEY="YOUR_API_KEY"`,
          },
          macos: { lang: "bash", value: `export WANMO_API_KEY="YOUR_API_KEY"` },
          linux: { lang: "bash", value: `export WANMO_API_KEY="YOUR_API_KEY"` },
        },
      },
      {
        titleKey: "DOCS.CODEX.STEP_4_TITLE",
        bodyKey: "DOCS.CODEX.STEP_4_DESC",
        code: { lang: "bash", value: "codex" },
      },
      {
        titleKey: "DOCS.CODEX.STEP_5_TITLE",
        bodyKey: "DOCS.CODEX.STEP_5_DESC",
        code: {
          lang: "toml",
          value: `# ~/.codex/config.toml
model = "YOUR_MODEL_ID"
model_provider = "wanmo"

[model_providers.wanmo]
name = "Wanmo"
base_url = "${env.apiUrl}/v1"
wire_api = "responses"
experimental_bearer_token = "YOUR_API_KEY"`,
        },
      },
    ],
    agentConfig: {
      lang: "toml",
      label: "~/.codex/config.toml",
      value: `${CODEX_CONFIG_TOML}

# shell
export WANMO_API_KEY="YOUR_API_KEY"`,
    },
    gotchaKeys: [
      "DOCS.CODEX.TS_1_DESC",
      "DOCS.CODEX.TS_2_DESC",
      "DOCS.CODEX.TS_3_DESC",
      "DOCS.CODEX.TS_4_DESC",
      "DOCS.CODEX.TS_5_DESC",
    ],
    verification: {
      reviewed: REVIEWED,
      sources: [
        {
          label: "Codex configuration reference",
          url: "https://developers.openai.com/codex/config-reference/",
        },
      ],
    },
  },
  {
    slug: "gemini-cli",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "gemini-cli" },
    },
    i18nPrefix: "DOCS.GEMINI_CLI",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.GEMINI_CLI.TITLE",
    subtitleKey: "DOCS.GEMINI_CLI.SUBTITLE",
    badgeKey: "DOCS.GEMINI_CLI.BADGE",
    iconKey: "gemini",
    color: guideColor("blue"),
    baseUrl: env.apiUrl,
    // Gemini native only: the CLI never speaks Chat Completions.
    compatibility: {
      gemini: true,
      streaming: true,
      toolCalling: true,
      images: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.GEMINI_CLI.STEP_1_TITLE",
        bodyKey: "DOCS.GEMINI_CLI.STEP_1_DESC",
        code: { lang: "bash", value: "npm install -g @google/gemini-cli" },
      },
      {
        titleKey: "DOCS.GEMINI_CLI.STEP_2_TITLE",
        bodyKey: "DOCS.GEMINI_CLI.STEP_2_DESC",
        code: {
          lang: "bash",
          value: `# ~/.gemini/.env
GEMINI_API_KEY=YOUR_API_KEY
GOOGLE_GEMINI_BASE_URL=${env.apiUrl}`,
        },
      },
      {
        titleKey: "DOCS.GEMINI_CLI.STEP_3_TITLE",
        bodyKey: "DOCS.GEMINI_CLI.STEP_3_DESC",
        code: { lang: "bash", value: "gemini" },
      },
    ],
    gotchaKeys: ["DOCS.GEMINI_CLI.TS_1_DESC", "DOCS.GEMINI_CLI.TS_2_DESC"],
    quickStart: {
      windows: `$env:GEMINI_API_KEY="YOUR_API_KEY"
$env:GOOGLE_GEMINI_BASE_URL="${env.apiUrl}"

gemini`,
      macos: `export GEMINI_API_KEY="YOUR_API_KEY"
export GOOGLE_GEMINI_BASE_URL="${env.apiUrl}"

gemini`,
      linux: `export GEMINI_API_KEY="YOUR_API_KEY"
export GOOGLE_GEMINI_BASE_URL="${env.apiUrl}"

gemini`,
    },
  },
  {
    slug: "openclaw",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "openclaw" },
    },
    i18nPrefix: "DOCS.OPENCLAW",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.OPENCLAW.TITLE",
    subtitleKey: "DOCS.OPENCLAW.SUBTITLE",
    badgeKey: "DOCS.OPENCLAW.BADGE",
    iconKey: "openclaw",
    logoSrc: "/images/icons/openclaw.svg",
    color: guideColor("red"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.OPENCLAW.STEP_1_TITLE",
        bodyKey: "DOCS.OPENCLAW.STEP_1_DESC",
        code: {
          lang: "bash",
          value: `npm install -g openclaw@latest
openclaw onboard`,
        },
      },
      {
        titleKey: "DOCS.OPENCLAW.STEP_2_TITLE",
        bodyKey: "DOCS.OPENCLAW.STEP_2_DESC",
        code: {
          lang: "json",
          value: `// ~/.openclaw/openclaw.json
{
  "agents": {
    "defaults": { "model": { "primary": "openai/YOUR_MODEL_ID" } }
  },
  "models": {
    "providers": {
      "openai": {
        "baseUrl": "${env.apiUrl}/v1",
        "apiKey": "\${OPENAI_API_KEY}"
      }
    }
  }
}`,
        },
      },
      {
        titleKey: "DOCS.OPENCLAW.STEP_3_TITLE",
        bodyKey: "DOCS.OPENCLAW.STEP_3_DESC",
        code: { lang: "bash", value: "openclaw start" },
      },
    ],
    gotchaKeys: ["DOCS.OPENCLAW.TS_1_DESC", "DOCS.OPENCLAW.TS_2_DESC"],
    quickStart: {
      windows: `# In %APPDATA%\\openclaw\\openclaw.json set
# models.providers.openai.baseUrl to "${env.apiUrl}/v1"
$env:OPENAI_API_KEY="YOUR_API_KEY"

openclaw onboard`,
      macos: `# In ~/.openclaw/openclaw.json set
# models.providers.openai.baseUrl to "${env.apiUrl}/v1"
export OPENAI_API_KEY="YOUR_API_KEY"

openclaw onboard`,
      linux: `# In ~/.openclaw/openclaw.json set
# models.providers.openai.baseUrl to "${env.apiUrl}/v1"
export OPENAI_API_KEY="YOUR_API_KEY"

openclaw onboard`,
    },
  },
  {
    slug: "hermes",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "hermes" } },
    i18nPrefix: "DOCS.HERMES",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.HERMES.TITLE",
    subtitleKey: "DOCS.HERMES.SUBTITLE",
    badgeKey: "DOCS.HERMES.BADGE",
    iconKey: "hermes",
    color: guideColor("indigo"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.HERMES.STEP_1_TITLE",
        bodyKey: "DOCS.HERMES.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.HERMES.STEP_2_TITLE",
        bodyKey: "DOCS.HERMES.STEP_2_DESC",
        code: {
          lang: "yaml",
          value: `# ~/.hermes/config.yaml
model:
  provider: "custom"
  base_url: "${env.apiUrl}/v1"
  default: "YOUR_MODEL_ID"`,
        },
      },
      {
        titleKey: "DOCS.HERMES.STEP_3_TITLE",
        bodyKey: "DOCS.HERMES.STEP_3_DESC",
        code: {
          lang: "bash",
          value: `# ~/.hermes/.env
OPENAI_API_KEY=YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.HERMES.STEP_4_TITLE",
        bodyKey: "DOCS.HERMES.STEP_4_DESC",
        code: { lang: "bash", value: "hermes --tui" },
      },
    ],
    gotchaKeys: ["DOCS.HERMES.TS_1_DESC", "DOCS.HERMES.TS_2_DESC"],
  },
  {
    slug: "pi",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "pi" } },
    i18nPrefix: "DOCS.PI",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.PI.TITLE",
    subtitleKey: "DOCS.PI.SUBTITLE",
    badgeKey: "DOCS.PI.BADGE",
    iconKey: "pi",
    color: {
      ...guideColor("amber"),
      accent: "text-amber-800 dark:text-amber-300",
    },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      responses: true,
      messages: true,
      gemini: true,
    },
    responsesFirst: true,
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.PI.STEP_1_TITLE",
        bodyKey: "DOCS.PI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.PI.STEP_2_TITLE",
        bodyKey: "DOCS.PI.STEP_2_DESC",
        code: {
          lang: "json",
          value: `{
  "providers": {
    "${PROVIDER_ID}": {
      "baseUrl": "${env.apiUrl}/v1",
      "api": "openai-responses",
      "apiKey": "YOUR_API_KEY",
      "models": [{ "id": "YOUR_MODEL_ID" }]
    }
  }
}`,
        },
      },
      {
        titleKey: "DOCS.PI.STEP_3_TITLE",
        bodyKey: "DOCS.PI.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Responses (api: openai-responses):          ${env.apiUrl}/v1
Chat Completions (api: openai-completions): ${env.apiUrl}/v1
Anthropic Messages:                         ${env.apiUrl}
Gemini native:                              ${env.apiUrl}/v1beta`,
        },
      },
      {
        titleKey: "DOCS.PI.STEP_4_TITLE",
        bodyKey: "DOCS.PI.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.PI.GOTCHA_1", "DOCS.PI.GOTCHA_2"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: REVIEWED_RESPONSES,
      sources: [
        {
          label: "Pi models configuration",
          url: "https://docs.pi.dev/latest/models-configuration",
        },
      ],
    },
  },
  {
    slug: "zeroclaw",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "zeroclaw" },
    },
    i18nPrefix: "DOCS.ZEROCLAW",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.ZEROCLAW.TITLE",
    subtitleKey: "DOCS.ZEROCLAW.SUBTITLE",
    badgeKey: "DOCS.ZEROCLAW.BADGE",
    iconKey: "zeroclaw",
    color: guideColor("teal"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.ZEROCLAW.STEP_1_TITLE",
        bodyKey: "DOCS.ZEROCLAW.STEP_1_DESC",
        code: {
          lang: "toml",
          value: `[providers.models.custom.wanmo]
uri = "${env.apiUrl}/v1"
model = "YOUR_MODEL_ID"`,
        },
      },
      {
        titleKey: "DOCS.ZEROCLAW.STEP_2_TITLE",
        bodyKey: "DOCS.ZEROCLAW.STEP_2_DESC",
        osCode: {
          windows: {
            lang: "powershell",
            value: `$env:ZEROCLAW_providers__models__custom__wanmo__api_key = [System.Net.NetworkCredential]::new("", (Read-Host "Wanmo API key" -AsSecureString)).Password`,
          },
          macos: {
            lang: "bash",
            value: `printf 'Wanmo API key: '; read -rs ZEROCLAW_providers__models__custom__wanmo__api_key && export ZEROCLAW_providers__models__custom__wanmo__api_key && echo`,
          },
          linux: {
            lang: "bash",
            value: `printf 'Wanmo API key: '; read -rs ZEROCLAW_providers__models__custom__wanmo__api_key && export ZEROCLAW_providers__models__custom__wanmo__api_key && echo`,
          },
        },
      },
      {
        titleKey: "DOCS.ZEROCLAW.STEP_3_TITLE",
        bodyKey: "DOCS.ZEROCLAW.STEP_3_DESC",
        code: { lang: "bash", value: "zeroclaw config list" },
      },
      {
        titleKey: "DOCS.ZEROCLAW.STEP_4_TITLE",
        bodyKey: "DOCS.ZEROCLAW.STEP_4_DESC",
        code: {
          lang: "bash",
          value: 'zeroclaw agent --agent YOUR_AGENT -m "Reply only with OK"',
        },
      },
    ],
    gotchaKeys: ["DOCS.ZEROCLAW.TS_1_DESC", "DOCS.ZEROCLAW.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      version: "0.9.1",
      reviewed: "2026-12-21",
      sources: [
        {
          label: "ZeroClaw custom providers (v0.9.1)",
          url: "https://github.com/zeroclaw-labs/zeroclaw/blob/v0.9.1/docs/book/src/providers/custom.md",
        },
        {
          label: "ZeroClaw provider configuration (v0.9.1)",
          url: "https://github.com/zeroclaw-labs/zeroclaw/blob/v0.9.1/docs/book/src/providers/configuration.md",
        },
        {
          label: "ZeroClaw environment variables (v0.9.1)",
          url: "https://github.com/zeroclaw-labs/zeroclaw/blob/v0.9.1/docs/book/src/reference/env-vars.md",
        },
        {
          label: "ZeroClaw running agents (v0.9.1)",
          url: "https://github.com/zeroclaw-labs/zeroclaw/blob/v0.9.1/docs/book/src/agents/operating.md",
        },
      ],
    },
  },
  {
    slug: "junie",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "junie" },
    },
    i18nPrefix: "DOCS.JUNIE",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.JUNIE.TITLE",
    subtitleKey: "DOCS.JUNIE.SUBTITLE",
    badgeKey: "DOCS.JUNIE.BADGE",
    iconKey: "junie",
    color: { ...guideColor("green"), accent: "text-green-800 dark:text-green-300" },
    baseUrl: `${env.apiUrl}/v1`,
    apiPath: "/chat/completions",
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.JUNIE.STEP_1_TITLE",
        bodyKey: "DOCS.JUNIE.STEP_1_DESC",
        osCode: {
          windows: {
            lang: "powershell",
            value: `$env:WANMO_API_KEY = [System.Net.NetworkCredential]::new("", (Read-Host "Wanmo API key" -AsSecureString)).Password`,
          },
          macos: {
            lang: "bash",
            value: `printf 'Wanmo API key: '; read -rs WANMO_API_KEY && export WANMO_API_KEY && echo`,
          },
          linux: {
            lang: "bash",
            value: `printf 'Wanmo API key: '; read -rs WANMO_API_KEY && export WANMO_API_KEY && echo`,
          },
        },
      },
      {
        titleKey: "DOCS.JUNIE.STEP_2_TITLE",
        bodyKey: "DOCS.JUNIE.STEP_2_DESC",
        code: {
          lang: "json",
          value: `{
  "id": "YOUR_MODEL_ID",
  "apiType": "OpenAICompletion",
  "apiKey": "\${WANMO_API_KEY}",
  "baseUrl": "${env.apiUrl}/v1/chat/completions"
}`,
        },
      },
      {
        titleKey: "DOCS.JUNIE.STEP_3_TITLE",
        bodyKey: "DOCS.JUNIE.STEP_3_DESC",
        code: { lang: "bash", value: "junie --model custom:wanmo" },
      },
      {
        titleKey: "DOCS.JUNIE.STEP_4_TITLE",
        bodyKey: "DOCS.JUNIE.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.JUNIE.TS_1_DESC", "DOCS.JUNIE.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-21",
      sources: [
        {
          label: "Junie CLI custom LLM models",
          url: "https://junie.jetbrains.com/docs/custom-llm-models.html",
        },
      ],
    },
  },
  {
    slug: "openpencil",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "openpencil" },
    },
    i18nPrefix: "DOCS.OPENPENCIL",
    kind: "general",
    category: "general",
    titleKey: "DOCS.OPENPENCIL.TITLE",
    subtitleKey: "DOCS.OPENPENCIL.SUBTITLE",
    badgeKey: "DOCS.OPENPENCIL.BADGE",
    iconKey: "openpencil",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.OPENPENCIL.STEP_1_TITLE",
        bodyKey: "DOCS.OPENPENCIL.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.OPENPENCIL.STEP_2_TITLE",
        bodyKey: "DOCS.OPENPENCIL.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.OPENPENCIL.STEP_3_TITLE",
        bodyKey: "DOCS.OPENPENCIL.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.OPENPENCIL.STEP_4_TITLE",
        bodyKey: "DOCS.OPENPENCIL.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.OPENPENCIL.TS_1_DESC", "DOCS.OPENPENCIL.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "OpenPencil models and providers docs",
          url: "https://openpencil.dev/user-guide/models-and-providers",
        },
      ],
    },
  },
  {
    slug: "hammerai",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "hammerai" },
    },
    i18nPrefix: "DOCS.HAMMERAI",
    kind: "general",
    category: "roleplay",
    titleKey: "DOCS.HAMMERAI.TITLE",
    subtitleKey: "DOCS.HAMMERAI.SUBTITLE",
    badgeKey: "DOCS.HAMMERAI.BADGE",
    iconKey: "hammerai",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.HAMMERAI.STEP_1_TITLE",
        bodyKey: "DOCS.HAMMERAI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.HAMMERAI.STEP_2_TITLE",
        bodyKey: "DOCS.HAMMERAI.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.HAMMERAI.STEP_3_TITLE",
        bodyKey: "DOCS.HAMMERAI.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.HAMMERAI.STEP_4_TITLE",
        bodyKey: "DOCS.HAMMERAI.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.HAMMERAI.TS_1_DESC", "DOCS.HAMMERAI.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "HammerAI Proxy docs",
          url: "https://www.hammerai.com/docs/models-proxy",
        },
      ],
    },
  },
  {
    slug: "openhands",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "openhands" },
    },
    i18nPrefix: "DOCS.OPENHANDS",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.OPENHANDS.TITLE",
    subtitleKey: "DOCS.OPENHANDS.SUBTITLE",
    badgeKey: "DOCS.OPENHANDS.BADGE",
    iconKey: "openhands",
    color: {
      ...guideColor("cyan"),
      accent: "text-cyan-800 dark:text-cyan-300",
    },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.OPENHANDS.STEP_1_TITLE",
        bodyKey: "DOCS.OPENHANDS.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.OPENHANDS.STEP_2_TITLE",
        bodyKey: "DOCS.OPENHANDS.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.OPENHANDS.STEP_3_TITLE",
        bodyKey: "DOCS.OPENHANDS.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.OPENHANDS.STEP_4_TITLE",
        bodyKey: "DOCS.OPENHANDS.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.OPENHANDS.TS_1_DESC", "DOCS.OPENHANDS.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "OpenHands documentation",
          url: "https://docs.openhands.dev/openhands/usage/llms/local-llms",
        },
      ],
    },
  },
  {
    slug: "zcode",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "zcode" },
    },
    i18nPrefix: "DOCS.ZCODE",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.ZCODE.TITLE",
    subtitleKey: "DOCS.ZCODE.SUBTITLE",
    badgeKey: "DOCS.ZCODE.BADGE",
    iconKey: "zcode",
    color: {
      ...guideColor("cyan"),
      accent: "text-cyan-800 dark:text-cyan-300",
    },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.ZCODE.STEP_1_TITLE",
        bodyKey: "DOCS.ZCODE.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.ZCODE.STEP_2_TITLE",
        bodyKey: "DOCS.ZCODE.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.ZCODE.STEP_3_TITLE",
        bodyKey: "DOCS.ZCODE.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.ZCODE.STEP_4_TITLE",
        bodyKey: "DOCS.ZCODE.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.ZCODE.TS_1_DESC", "DOCS.ZCODE.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "ZCode desktop Model settings",
          url: "https://zcode.z.ai/en/docs/configuration",
        },
      ],
    },
  },
  {
    slug: "portkey",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "portkey" },
    },
    i18nPrefix: "DOCS.PORTKEY",
    kind: "general",
    category: "general",
    titleKey: "DOCS.PORTKEY.TITLE",
    subtitleKey: "DOCS.PORTKEY.SUBTITLE",
    badgeKey: "DOCS.PORTKEY.BADGE",
    iconKey: "portkey",
    color: {
      ...guideColor("cyan"),
      accent: "text-cyan-800 dark:text-cyan-300",
    },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.PORTKEY.STEP_1_TITLE",
        bodyKey: "DOCS.PORTKEY.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.PORTKEY.STEP_2_TITLE",
        bodyKey: "DOCS.PORTKEY.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.PORTKEY.STEP_3_TITLE",
        bodyKey: "DOCS.PORTKEY.STEP_3_DESC",
        code: {
          lang: "json",
          value: JSON.stringify(
            {
              model: "@wanmo/gemini-3.8-flash",
              messages: [{ role: "user", content: "Reply with OK." }],
            },
            null,
            2,
          ),
        },
      },
      {
        titleKey: "DOCS.PORTKEY.STEP_4_TITLE",
        bodyKey: "DOCS.PORTKEY.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.PORTKEY.TS_1_DESC", "DOCS.PORTKEY.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "Portkey AI Gateway documentation",
          url: "https://portkey.ai/docs/aigw/integrations/llms/byollm",
        },
      ],
    },
  },
  {
    slug: "msty-go",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "msty-go" },
    },
    i18nPrefix: "DOCS.MSTY_GO",
    kind: "general",
    category: "general",
    titleKey: "DOCS.MSTY_GO.TITLE",
    subtitleKey: "DOCS.MSTY_GO.SUBTITLE",
    badgeKey: "DOCS.MSTY_GO.BADGE",
    iconKey: "msty-go",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.MSTY_GO.STEP_1_TITLE",
        bodyKey: "DOCS.MSTY_GO.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.MSTY_GO.STEP_2_TITLE",
        bodyKey: "DOCS.MSTY_GO.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.MSTY_GO.STEP_3_TITLE",
        bodyKey: "DOCS.MSTY_GO.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.MSTY_GO.STEP_4_TITLE",
        bodyKey: "DOCS.MSTY_GO.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.MSTY_GO.TS_1_DESC", "DOCS.MSTY_GO.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "Msty Go documentation and official screenshot",
          url: "https://docs.msty.ai/go/model-providers",
        },
      ],
    },
  },
  {
    slug: "openfic",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "openfic" },
    },
    i18nPrefix: "DOCS.OPENFIC",
    kind: "general",
    category: "general",
    titleKey: "DOCS.OPENFIC.TITLE",
    subtitleKey: "DOCS.OPENFIC.SUBTITLE",
    badgeKey: "DOCS.OPENFIC.BADGE",
    iconKey: "openfic",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.OPENFIC.STEP_1_TITLE",
        bodyKey: "DOCS.OPENFIC.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.OPENFIC.STEP_2_TITLE",
        bodyKey: "DOCS.OPENFIC.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.OPENFIC.STEP_3_TITLE",
        bodyKey: "DOCS.OPENFIC.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.OPENFIC.STEP_4_TITLE",
        bodyKey: "DOCS.OPENFIC.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.OPENFIC.TS_1_DESC", "DOCS.OPENFIC.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "OpenFic documentation",
          url: "https://github.com/syrizelink/OpenFic",
        },
      ],
    },
  },
  {
    slug: "tauritavern",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "tauritavern" },
    },
    i18nPrefix: "DOCS.TAURITAVERN",
    kind: "general",
    category: "roleplay",
    titleKey: "DOCS.TAURITAVERN.TITLE",
    subtitleKey: "DOCS.TAURITAVERN.SUBTITLE",
    badgeKey: "DOCS.TAURITAVERN.BADGE",
    iconKey: "tauritavern",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.TAURITAVERN.STEP_1_TITLE",
        bodyKey: "DOCS.TAURITAVERN.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.TAURITAVERN.STEP_2_TITLE",
        bodyKey: "DOCS.TAURITAVERN.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.TAURITAVERN.STEP_3_TITLE",
        bodyKey: "DOCS.TAURITAVERN.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.TAURITAVERN.STEP_4_TITLE",
        bodyKey: "DOCS.TAURITAVERN.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.TAURITAVERN.TS_1_DESC", "DOCS.TAURITAVERN.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "TauriTavern official documentation",
          url: "https://github.com/Darkatse/TauriTavern",
        },
      ],
    },
  },
  {
    slug: "airi",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "airi" },
    },
    i18nPrefix: "DOCS.AIRI",
    kind: "general",
    category: "general",
    titleKey: "DOCS.AIRI.TITLE",
    subtitleKey: "DOCS.AIRI.SUBTITLE",
    badgeKey: "DOCS.AIRI.BADGE",
    iconKey: "airi",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.AIRI.STEP_1_TITLE",
        bodyKey: "DOCS.AIRI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.AIRI.STEP_2_TITLE",
        bodyKey: "DOCS.AIRI.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.AIRI.STEP_3_TITLE",
        bodyKey: "DOCS.AIRI.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.AIRI.STEP_4_TITLE",
        bodyKey: "DOCS.AIRI.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.AIRI.TS_1_DESC", "DOCS.AIRI.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "AIRI official documentation",
          url: "https://airi.moeru.ai/docs/en/docs/manual/config/providers/consciousness/openai",
        },
      ],
    },
  },
  {
    slug: "vibe-tavern",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "vibe-tavern" },
    },
    i18nPrefix: "DOCS.VIBE_TAVERN",
    kind: "general",
    category: "roleplay",
    titleKey: "DOCS.VIBE_TAVERN.TITLE",
    subtitleKey: "DOCS.VIBE_TAVERN.SUBTITLE",
    badgeKey: "DOCS.VIBE_TAVERN.BADGE",
    iconKey: "vibe-tavern",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.VIBE_TAVERN.STEP_1_TITLE",
        bodyKey: "DOCS.VIBE_TAVERN.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.VIBE_TAVERN.STEP_2_TITLE",
        bodyKey: "DOCS.VIBE_TAVERN.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.VIBE_TAVERN.STEP_3_TITLE",
        bodyKey: "DOCS.VIBE_TAVERN.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.VIBE_TAVERN.STEP_4_TITLE",
        bodyKey: "DOCS.VIBE_TAVERN.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.VIBE_TAVERN.TS_1_DESC", "DOCS.VIBE_TAVERN.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "Vibe Tavern documentation",
          url: "https://github.com/Noineri/vibe_tavern",
        },
      ],
    },
  },
  {
    slug: "yumina",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "yumina" },
    },
    i18nPrefix: "DOCS.YUMINA",
    kind: "general",
    category: "roleplay",
    titleKey: "DOCS.YUMINA.TITLE",
    subtitleKey: "DOCS.YUMINA.SUBTITLE",
    badgeKey: "DOCS.YUMINA.BADGE",
    iconKey: "yumina",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.YUMINA.STEP_1_TITLE",
        bodyKey: "DOCS.YUMINA.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.YUMINA.STEP_2_TITLE",
        bodyKey: "DOCS.YUMINA.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.YUMINA.STEP_3_TITLE",
        bodyKey: "DOCS.YUMINA.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.YUMINA.STEP_4_TITLE",
        bodyKey: "DOCS.YUMINA.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.YUMINA.TS_1_DESC", "DOCS.YUMINA.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "Yumina documentation",
          url: "https://docs.yumina.io/help/how-do-i-use-my-own-api-key",
        },
      ],
    },
  },
  {
    slug: "read-frog",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "read-frog" },
    },
    i18nPrefix: "DOCS.READ_FROG",
    kind: "general",
    category: "general",
    titleKey: "DOCS.READ_FROG.TITLE",
    subtitleKey: "DOCS.READ_FROG.SUBTITLE",
    badgeKey: "DOCS.READ_FROG.BADGE",
    iconKey: "read-frog",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.READ_FROG.STEP_1_TITLE",
        bodyKey: "DOCS.READ_FROG.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.READ_FROG.STEP_2_TITLE",
        bodyKey: "DOCS.READ_FROG.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.READ_FROG.STEP_3_TITLE",
        bodyKey: "DOCS.READ_FROG.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.READ_FROG.STEP_4_TITLE",
        bodyKey: "DOCS.READ_FROG.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.READ_FROG.TS_1_DESC", "DOCS.READ_FROG.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      version: "1.70.0",
      reviewed: "2026-12-22",
      sources: [
        {
          label: "Read Frog OpenAI-compatible providers docs",
          url: "https://www.readfrog.app/en/docs/providers/openai-compatible-providers",
        },
        {
          label: "Read Frog provider URL field source",
          url: "https://github.com/mengxi-ream/read-frog/blob/ae609f052c3535e0d1156b808094494c9e4f32be/src/entrypoints/options/pages/api-providers/providers-config/provider-config-form/provider-url-field.tsx",
        },
      ],
    },
  },
  {
    slug: "immersive-translate",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "immersive-translate" },
    },
    i18nPrefix: "DOCS.IMMERSIVE_TRANSLATE",
    kind: "general",
    category: "general",
    titleKey: "DOCS.IMMERSIVE_TRANSLATE.TITLE",
    subtitleKey: "DOCS.IMMERSIVE_TRANSLATE.SUBTITLE",
    badgeKey: "DOCS.IMMERSIVE_TRANSLATE.BADGE",
    iconKey: "immersive-translate",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1/chat/completions`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.IMMERSIVE_TRANSLATE.STEP_1_TITLE",
        bodyKey: "DOCS.IMMERSIVE_TRANSLATE.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.IMMERSIVE_TRANSLATE.STEP_2_TITLE",
        bodyKey: "DOCS.IMMERSIVE_TRANSLATE.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1/chat/completions` },
      },
      {
        titleKey: "DOCS.IMMERSIVE_TRANSLATE.STEP_3_TITLE",
        bodyKey: "DOCS.IMMERSIVE_TRANSLATE.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.IMMERSIVE_TRANSLATE.STEP_4_TITLE",
        bodyKey: "DOCS.IMMERSIVE_TRANSLATE.STEP_4_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.IMMERSIVE_TRANSLATE.TS_1_DESC",
      "DOCS.IMMERSIVE_TRANSLATE.TS_2_DESC",
    ],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "Immersive Translate OpenAI service docs",
          url: "https://immersivetranslate.com/en/docs/services/openai/",
        },
        {
          label: "Immersive Translate custom AI models docs",
          url: "https://immersivetranslate.com/en/docs/services/ai/",
        },
      ],
    },
  },
  {
    slug: "onyx",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "onyx" },
    },
    i18nPrefix: "DOCS.ONYX",
    kind: "general",
    category: "general",
    titleKey: "DOCS.ONYX.TITLE",
    subtitleKey: "DOCS.ONYX.SUBTITLE",
    badgeKey: "DOCS.ONYX.BADGE",
    iconKey: "onyx",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.ONYX.STEP_1_TITLE",
        bodyKey: "DOCS.ONYX.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.ONYX.STEP_2_TITLE",
        bodyKey: "DOCS.ONYX.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.ONYX.STEP_3_TITLE",
        bodyKey: "DOCS.ONYX.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.ONYX.STEP_4_TITLE",
        bodyKey: "DOCS.ONYX.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.ONYX.TS_1_DESC", "DOCS.ONYX.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "Onyx custom inference provider docs",
          url: "https://docs.onyx.app/admins/ai_models/custom_inference_provider",
        },
        {
          label: "Onyx OpenAICompatibleModal source",
          url: "https://github.com/onyx-dot-app/onyx/blob/5814c42e5d1dccd6d85bdc35d558870740bd9604/web/src/sections/modals/languageModels/OpenAICompatibleModal.tsx",
        },
      ],
    },
  },
  {
    slug: "astrbot",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "astrbot" },
    },
    i18nPrefix: "DOCS.ASTRBOT",
    kind: "general",
    category: "general",
    titleKey: "DOCS.ASTRBOT.TITLE",
    subtitleKey: "DOCS.ASTRBOT.SUBTITLE",
    badgeKey: "DOCS.ASTRBOT.BADGE",
    iconKey: "astrbot",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.ASTRBOT.STEP_1_TITLE",
        bodyKey: "DOCS.ASTRBOT.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.ASTRBOT.STEP_2_TITLE",
        bodyKey: "DOCS.ASTRBOT.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.ASTRBOT.STEP_3_TITLE",
        bodyKey: "DOCS.ASTRBOT.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.ASTRBOT.STEP_4_TITLE",
        bodyKey: "DOCS.ASTRBOT.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.ASTRBOT.TS_1_DESC", "DOCS.ASTRBOT.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "AstrBot model configuration docs",
          url: "https://docs.astrbot.app/en/config/model-config.html",
        },
        {
          label: "AstrBot OpenAI source adapter",
          url: "https://github.com/AstrBotDevs/AstrBot/blob/8fa16afeefc9385e11691ceaaecc70a88b8ef23a/astrbot/core/provider/sources/openai_source.py",
        },
      ],
    },
  },
  {
    slug: "qwenpaw",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "qwenpaw" },
    },
    i18nPrefix: "DOCS.QWENPAW",
    kind: "general",
    category: "general",
    titleKey: "DOCS.QWENPAW.TITLE",
    subtitleKey: "DOCS.QWENPAW.SUBTITLE",
    badgeKey: "DOCS.QWENPAW.BADGE",
    iconKey: "qwenpaw",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.QWENPAW.STEP_1_TITLE",
        bodyKey: "DOCS.QWENPAW.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.QWENPAW.STEP_2_TITLE",
        bodyKey: "DOCS.QWENPAW.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.QWENPAW.STEP_3_TITLE",
        bodyKey: "DOCS.QWENPAW.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.QWENPAW.STEP_4_TITLE",
        bodyKey: "DOCS.QWENPAW.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.QWENPAW.TS_1_DESC", "DOCS.QWENPAW.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "QwenPaw OpenAI provider source",
          url: "https://github.com/agentscope-ai/QwenPaw/blob/4b3076824cf167e61d5479faaca211f8e750fd55/src/qwenpaw/providers/openai_provider.py",
        },
      ],
    },
  },
  {
    slug: "kiss-translator",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "kiss-translator" },
    },
    i18nPrefix: "DOCS.KISS_TRANSLATOR",
    kind: "general",
    category: "general",
    titleKey: "DOCS.KISS_TRANSLATOR.TITLE",
    subtitleKey: "DOCS.KISS_TRANSLATOR.SUBTITLE",
    badgeKey: "DOCS.KISS_TRANSLATOR.BADGE",
    iconKey: "kiss-translator",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.KISS_TRANSLATOR.STEP_1_TITLE",
        bodyKey: "DOCS.KISS_TRANSLATOR.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.KISS_TRANSLATOR.STEP_2_TITLE",
        bodyKey: "DOCS.KISS_TRANSLATOR.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.KISS_TRANSLATOR.STEP_3_TITLE",
        bodyKey: "DOCS.KISS_TRANSLATOR.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.KISS_TRANSLATOR.STEP_4_TITLE",
        bodyKey: "DOCS.KISS_TRANSLATOR.STEP_4_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.KISS_TRANSLATOR.TS_1_DESC",
      "DOCS.KISS_TRANSLATOR.TS_2_DESC",
    ],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "KISS Translator custom API deprecation notice",
          url: "https://github.com/fishjar/kiss-translator/blob/1740ad037f43fac834f2b241f9ac59ed23562e49/custom-api_v2.md",
        },
        {
          label: "KISS Translator openai-compatible-bundle plugin",
          url: "https://github.com/fishjar/kiss-translator-plugins/blob/0f3b577f2e81b7654a72358504a5ac9b34e97914/plugins/openai-compatible-bundle/README.en.md",
        },
      ],
    },
  },
  {
    slug: "agent-zero",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "agent-zero" },
    },
    i18nPrefix: "DOCS.AGENT_ZERO",
    kind: "general",
    category: "general",
    titleKey: "DOCS.AGENT_ZERO.TITLE",
    subtitleKey: "DOCS.AGENT_ZERO.SUBTITLE",
    badgeKey: "DOCS.AGENT_ZERO.BADGE",
    iconKey: "agent-zero",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.AGENT_ZERO.STEP_1_TITLE",
        bodyKey: "DOCS.AGENT_ZERO.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.AGENT_ZERO.STEP_2_TITLE",
        bodyKey: "DOCS.AGENT_ZERO.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.AGENT_ZERO.STEP_3_TITLE",
        bodyKey: "DOCS.AGENT_ZERO.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.AGENT_ZERO.STEP_4_TITLE",
        bodyKey: "DOCS.AGENT_ZERO.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.AGENT_ZERO.TS_1_DESC", "DOCS.AGENT_ZERO.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "Agent Zero model_providers.yaml source",
          url: "https://github.com/agent0ai/agent-zero/blob/a6e41ca5330af21371f15fc62798f09f0393eedb/conf/model_providers.yaml",
        },
        {
          label: "Agent Zero Custom Providers plugin docs",
          url: "https://www.agent-zero.ai/p/a0/plugins/custom_providers/",
        },
      ],
    },
  },
  {
    slug: "deeptutor",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "deeptutor" },
    },
    i18nPrefix: "DOCS.DEEPTUTOR",
    kind: "general",
    category: "general",
    titleKey: "DOCS.DEEPTUTOR.TITLE",
    subtitleKey: "DOCS.DEEPTUTOR.SUBTITLE",
    badgeKey: "DOCS.DEEPTUTOR.BADGE",
    iconKey: "deeptutor",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.DEEPTUTOR.STEP_1_TITLE",
        bodyKey: "DOCS.DEEPTUTOR.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.DEEPTUTOR.STEP_2_TITLE",
        bodyKey: "DOCS.DEEPTUTOR.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.DEEPTUTOR.STEP_3_TITLE",
        bodyKey: "DOCS.DEEPTUTOR.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.DEEPTUTOR.STEP_4_TITLE",
        bodyKey: "DOCS.DEEPTUTOR.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.DEEPTUTOR.TS_1_DESC", "DOCS.DEEPTUTOR.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "DeepTutor OpenAI-compatible provider source",
          url: "https://github.com/HKUDS/DeepTutor/blob/37d9d984683e014a17c01751baf391dbe2933eec/deeptutor/services/llm/provider_core/openai_compat_provider.py",
        },
      ],
    },
  },
  {
    slug: "rubyllm",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "rubyllm" },
    },
    i18nPrefix: "DOCS.RUBYLLM",
    kind: "general",
    category: "general",
    titleKey: "DOCS.RUBYLLM.TITLE",
    subtitleKey: "DOCS.RUBYLLM.SUBTITLE",
    badgeKey: "DOCS.RUBYLLM.BADGE",
    iconKey: "rubyllm",
    color: { ...guideColor("rose"), accent: "text-rose-800 dark:text-rose-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.RUBYLLM.STEP_1_TITLE",
        bodyKey: "DOCS.RUBYLLM.STEP_1_DESC",
        code: {
          lang: "ruby",
          value: `# Check prerequisites only (Ruby 3.2 or newer, ruby_llm 2.2.3)
require "ruby_llm"
puts RubyLLM::VERSION`,
        },
      },
      {
        titleKey: "DOCS.RUBYLLM.STEP_2_TITLE",
        bodyKey: "DOCS.RUBYLLM.STEP_2_DESC",
        code: {
          lang: "text",
          value: `${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.RUBYLLM.STEP_3_TITLE",
        bodyKey: "DOCS.RUBYLLM.STEP_3_DESC",
        code: {
          lang: "ruby",
          value: `# wanmo_rubyllm_once.rb — Ruby 3.2+, ruby_llm 2.2.3 (standalone, no Rails)
BASE_URL = "${env.apiUrl}/v1"

unless ARGV.include?("--send")
  puts "Dry run: #{BASE_URL}/chat/completions (model: not selected). Pass --send to send one request, which may incur charges."
  exit 0
end

model_id = ENV.fetch("WANMO_MODEL", "").strip
abort("WANMO_MODEL is missing or empty. Set an exact text Chat Completions model ID in this shell only.") if model_id.empty?

key = ENV.fetch("WANMO_API_KEY", "").strip
abort("WANMO_API_KEY is missing or empty. Set it in this shell only.") if key.empty?

# Load ruby_llm only after opt-in and env checks so dry runs need only Ruby.
require "ruby_llm"

# Standalone process only: read bundled models.json with no cache file or refresh.
# Defaults are max_retries = 3 and request_timeout = 300.
RubyLLM.configure do |config|
  config.model_registry_store = nil
  config.model_registry_file = nil
  config.openai_api_base = BASE_URL
  config.openai_api_key = key
  config.max_retries = 0
end

# Explicit provider + protocol overrides OpenAI's default :responses mode.
# assume_model_exists: true allows custom gateway IDs not yet in the bundle;
# RubyLLM may still read the local registry first (no registry refresh).
chat = RubyLLM.chat(
  model: model_id,
  provider: :openai,
  protocol: :chat_completions,
  assume_model_exists: true
).with_fallbacks(nil)

# Reject any silent bundled-alias remap before sending (lib/ruby_llm/chat.rb:60).
abort("Resolved model did not match requested WANMO_MODEL.") unless chat.model_id == model_id

# Print reply length, not the reply or key. Debug logging/instrumentation are outside scope.
reply = chat.ask("Reply only with OK.")
puts "Completed one call. Match Usage Logs; reply length: #{reply.content.to_s.length}"`,
        },
      },
      {
        titleKey: "DOCS.RUBYLLM.STEP_4_TITLE",
        bodyKey: "DOCS.RUBYLLM.STEP_4_DESC",
        code: {
          lang: "bash",
          value: "ruby wanmo_rubyllm_once.rb --send",
        },
      },
    ],
    gotchaKeys: ["DOCS.RUBYLLM.TS_1_DESC", "DOCS.RUBYLLM.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      version:
        "ruby_llm 2.2.3 (Ruby >= 3.2; SHA 2af24ff4b7e1e41d495e74cd3644bdf2c2b0d602)",
      reviewed: "2026-12-23",
      sources: [
        {
          label: "RubyLLM custom endpoints docs",
          url: "https://rubyllm.com/custom-endpoints/",
        },
        {
          label: "RubyGems ruby_llm 2.2.3",
          url: "https://rubygems.org/gems/ruby_llm/versions/2.2.3",
        },
        {
          label: "lib/ruby_llm/chat.rb (pinned)",
          url: "https://github.com/crmne/ruby_llm/blob/2af24ff4b7e1e41d495e74cd3644bdf2c2b0d602/lib/ruby_llm/chat.rb",
        },
        {
          label: "lib/ruby_llm/providers/openai.rb (pinned)",
          url: "https://github.com/crmne/ruby_llm/blob/2af24ff4b7e1e41d495e74cd3644bdf2c2b0d602/lib/ruby_llm/providers/openai.rb",
        },
        {
          label: "lib/ruby_llm/protocols/chat_completions/chat.rb (pinned)",
          url: "https://github.com/crmne/ruby_llm/blob/2af24ff4b7e1e41d495e74cd3644bdf2c2b0d602/lib/ruby_llm/protocols/chat_completions/chat.rb",
        },
        {
          label: "lib/ruby_llm/models.rb (pinned)",
          url: "https://github.com/crmne/ruby_llm/blob/2af24ff4b7e1e41d495e74cd3644bdf2c2b0d602/lib/ruby_llm/models.rb",
        },
        {
          label: "lib/ruby_llm/providers/openrouter.rb attribution reference (pinned)",
          url: "https://github.com/crmne/ruby_llm/blob/2af24ff4b7e1e41d495e74cd3644bdf2c2b0d602/lib/ruby_llm/providers/openrouter.rb",
        },
        {
          label: "OpenAI deprecations (gpt-4o-mini shutdown 2027-01-14)",
          url: "https://developers.openai.com/api/docs/deprecations",
        },
        {
          label: "Public anonymous Wanmo pricing catalog",
          url: "https://api.wanmo.ai/api/pricing",
        },
      ],
    },
  },
  {
    slug: "mantella",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "mantella" },
    },
    i18nPrefix: "DOCS.MANTELLA",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.MANTELLA.TITLE",
    subtitleKey: "DOCS.MANTELLA.SUBTITLE",
    badgeKey: "DOCS.MANTELLA.BADGE",
    iconKey: "mantella",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.MANTELLA.STEP_1_TITLE",
        bodyKey: "DOCS.MANTELLA.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.MANTELLA.STEP_2_TITLE",
        bodyKey: "DOCS.MANTELLA.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.MANTELLA.STEP_3_TITLE",
        bodyKey: "DOCS.MANTELLA.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.MANTELLA.STEP_4_TITLE",
        bodyKey: "DOCS.MANTELLA.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.MANTELLA.TS_1_DESC", "DOCS.MANTELLA.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "Mantella LLM definitions source",
          url: "https://github.com/art-from-the-machine/Mantella/blob/c0c1ae6db01f3c2a14dbab8ec5c3e6419e4f6bac/src/config/definitions/llm_definitions.py",
        },
      ],
    },
  },
  {
    slug: "aiderdesk",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "aiderdesk" },
    },
    i18nPrefix: "DOCS.AIDERDESK",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.AIDERDESK.TITLE",
    subtitleKey: "DOCS.AIDERDESK.SUBTITLE",
    badgeKey: "DOCS.AIDERDESK.BADGE",
    iconKey: "aiderdesk",
    color: { ...guideColor("cyan"), accent: "text-cyan-800 dark:text-cyan-300" },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.AIDERDESK.STEP_1_TITLE",
        bodyKey: "DOCS.AIDERDESK.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.AIDERDESK.STEP_2_TITLE",
        bodyKey: "DOCS.AIDERDESK.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.AIDERDESK.STEP_3_TITLE",
        bodyKey: "DOCS.AIDERDESK.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.AIDERDESK.STEP_4_TITLE",
        bodyKey: "DOCS.AIDERDESK.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.AIDERDESK.TS_1_DESC", "DOCS.AIDERDESK.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      reviewed: "2026-12-22",
      sources: [
        {
          label: "AiderDesk providers docs",
          url: "https://github.com/magiksoft/aider-desk/blob/364fc2243fc58990aef3b96c1bba98a8e0244094/docs-site/docs/configuration/providers.md",
        },
      ],
    },
  },
  {
    slug: "pi-roam",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "pi-roam" },
    },
    i18nPrefix: "DOCS.PI_ROAM",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.PI_ROAM.TITLE",
    subtitleKey: "DOCS.PI_ROAM.SUBTITLE",
    badgeKey: "DOCS.PI_ROAM.BADGE",
    iconKey: "pi-roam",
    color: {
      ...guideColor("amber"),
      accent: "text-amber-800 dark:text-amber-300",
    },
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    relatedGuides: ["pi"],
    steps: [
      {
        titleKey: "DOCS.PI_ROAM.STEP_1_TITLE",
        bodyKey: "DOCS.PI_ROAM.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.PI_ROAM.STEP_2_TITLE",
        bodyKey: "DOCS.PI_ROAM.STEP_2_DESC",
        code: { lang: "text", value: `${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.PI_ROAM.STEP_3_TITLE",
        bodyKey: "DOCS.PI_ROAM.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.PI_ROAM.STEP_4_TITLE",
        bodyKey: "DOCS.PI_ROAM.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.PI_ROAM.TS_1_DESC", "DOCS.PI_ROAM.TS_2_DESC"],
    troubleshooting: ENDPOINT_TROUBLESHOOTING,
    verification: {
      version:
        "Alpha 202612211633 (SHA dadd95045c6902b9c05c4f19a0e35bd7c788c553)",
      reviewed: "2026-12-23",
      sources: [
        { label: "Pi Roam overview", url: "https://pi.dev/roam" },
        { label: "Pi Roam downloads", url: "https://pi.dev/download" },
        {
          label: "Pi Roam stable manifest",
          url: "https://dl.earendil.com/pi-roam/stable",
        },
        {
          label: "Roam providers README (pinned)",
          url: "https://github.com/earendil-works/pi/blob/dadd95045c6902b9c05c4f19a0e35bd7c788c553/apps/roam/plugins/providers/README.md",
        },
        {
          label: "Compatible endpoint make form (pinned)",
          url: "https://github.com/earendil-works/pi/blob/dadd95045c6902b9c05c4f19a0e35bd7c788c553/apps/roam/plugins/providers/compatible-make.tsx",
        },
        {
          label: "Providers UI messages (pinned)",
          url: "https://github.com/earendil-works/pi/blob/dadd95045c6902b9c05c4f19a0e35bd7c788c553/apps/roam/plugins/providers/messages.ts",
        },
        {
          label: "Compatible endpoint sign-in flow (pinned)",
          url: "https://github.com/earendil-works/pi/blob/dadd95045c6902b9c05c4f19a0e35bd7c788c553/apps/roam/plugins/providers/compatible-flow.ts",
        },
        {
          label: "Compatible endpoint requests (pinned)",
          url: "https://github.com/earendil-works/pi/blob/dadd95045c6902b9c05c4f19a0e35bd7c788c553/apps/roam/plugins/providers/compatible-requests.ts",
        },
        {
          label: "Add model sheet (pinned)",
          url: "https://github.com/earendil-works/pi/blob/dadd95045c6902b9c05c4f19a0e35bd7c788c553/apps/roam/plugins/providers/model-sheet.tsx",
        },
        {
          label: "Model defaults composer (pinned)",
          url: "https://github.com/earendil-works/pi/blob/dadd95045c6902b9c05c4f19a0e35bd7c788c553/apps/roam/plugins/providers/compose.ts",
        },
        {
          label: "Upstream compatible endpoint tests (not run here)",
          url: "https://github.com/earendil-works/pi/blob/dadd95045c6902b9c05c4f19a0e35bd7c788c553/apps/roam/plugins/providers/test/compatible.test.ts",
        },
        {
          label: "openai-completions transport (pinned)",
          url: "https://github.com/earendil-works/pi/blob/dadd95045c6902b9c05c4f19a0e35bd7c788c553/packages/ai/src/api/openai-completions.ts",
        },
        {
          label: "Public anonymous Wanmo pricing catalog",
          url: "https://api.wanmo.ai/api/pricing",
        },
      ],
    },
  },
];

export const CATEGORY_ORDER: SetupCategory[] = [
  "coding",
  "roleplay",
  "general",
  "cli",
];

export const CATEGORY_LABELS: Record<SetupCategory, TranslationKey> = {
  coding: "DOCS.SETUP_GUIDE.CATEGORY_CODING",
  roleplay: "DOCS.SETUP_GUIDE.CATEGORY_ROLEPLAY",
  general: "DOCS.SETUP_GUIDE.CATEGORY_GENERAL",
  cli: "DOCS.SETUP_GUIDE.CATEGORY_CLI",
};

export const CATEGORY_ICONS: Record<SetupCategory, IconName> = {
  coding: "code",
  roleplay: "drama",
  general: "message-circle",
  cli: "terminal",
};

export const CATEGORY_DESCRIPTIONS: Record<SetupCategory, TranslationKey> = {
  coding: "DOCS.SETUP_GUIDE.CATEGORY_CODING_DESC",
  roleplay: "DOCS.SETUP_GUIDE.CATEGORY_ROLEPLAY_DESC",
  general: "DOCS.SETUP_GUIDE.CATEGORY_GENERAL_DESC",
  cli: "DOCS.SETUP_GUIDE.CATEGORY_CLI_DESC",
};

export function setupGuidesByCategory(): Record<SetupCategory, SetupGuide[]> {
  const buckets: Record<SetupCategory, SetupGuide[]> = {
    coding: [],
    roleplay: [],
    general: [],
    cli: [],
  };
  for (const guide of SETUP_GUIDES) buckets[guide.category].push(guide);
  return buckets;
}

export function getSetupGuide(slug: string): SetupGuide | undefined {
  return SETUP_GUIDES.find((g) => g.slug === slug);
}
