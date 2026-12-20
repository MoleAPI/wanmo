import { env } from "@/lib/config/env";
import type { TranslationKey } from "@/lib/config/constants";
import type { SetupGuide, SetupStep, SetupVerification } from "./setup-guides";

type Step = Pick<SetupStep, "code" | "osCode" | "image"> & {
  title: string;
  body: string;
  alt?: string;
  anchor?: string;
};

export type GuideContent = {
  steps: Step[];
  issues: string[];
  intro?: string;
  illustrated?: boolean;
  install?: { label: string; url: string };
  verification?: SetupVerification;
};

function photo(name: string, width: number, height: number, alt: string) {
  return { image: { src: `/images/docs/${name}.webp`, width, height }, alt };
}

function promptForKey(key: "ANTHROPIC_API_KEY" | "WANMO_API_KEY") {
  const unix = {
    lang: "bash",
    value: `printf 'Wanmo API key: '; read -rs ${key} && export ${key} && echo`,
  };
  return {
    windows: {
      lang: "powershell",
      value: `$env:${key} = [System.Net.NetworkCredential]::new("", (Read-Host "Wanmo API key" -AsSecureString)).Password`,
    },
    macos: unix,
    linux: unix,
  };
}

// Resolve the English walkthrough and the translated guides once for both HTML and HowTo.
export function guideContent(
  guide: SetupGuide,
  locale: string,
  text: (key: TranslationKey) => string,
): GuideContent {
  const steps: Step[] = guide.steps.map(({ titleKey, bodyKey, ...step }) => ({
    ...step,
    title: text(titleKey),
    body: text(bodyKey),
  }));
  const issues = guide.gotchaKeys?.map(text) ?? [];
  const standard = { steps, issues, verification: guide.verification };
  if (locale !== "en") return standard;
  const reviewed = "2026-12-21";
  switch (guide.slug) {
    case "claude-code": {
      const unix = {
        lang: "bash",
        value: `export ANTHROPIC_BASE_URL="${env.apiUrl}"
printf 'Claude model ID: '; read -r ANTHROPIC_MODEL && export ANTHROPIC_MODEL`,
      };
      return {
        illustrated: true,
        intro:
          "Use a fresh terminal in a trusted folder. Sign in to Wanmo, create a key, and check your balance. Choose a Claude model with Anthropic Messages support.",
        install: {
          label: "Install Claude Code",
          url: "https://code.claude.com/docs/en/setup",
        },
        steps: [
          {
            title: "Set the address and model",
            anchor: "ai-model-configuration",
            body: "Run `claude --version` first. If the command is missing, install Claude Code and reopen your terminal.\nRun the commands below and paste your exact Claude model ID. Use the base URL without `/v1`. Claude Code adds `/v1/messages`.",
            osCode: {
              windows: {
                lang: "powershell",
                value: `$env:ANTHROPIC_BASE_URL = "${env.apiUrl}"
$env:ANTHROPIC_MODEL = Read-Host "Claude model ID"`,
              },
              macos: unix,
              linux: unix,
            },
          },
          {
            title: "Enter your key privately",
            body: "Use the same terminal. Paste your Wanmo key at the hidden prompt and press Enter. Keep it out of your chat, shell history, and project files.",
            osCode: promptForKey("ANTHROPIC_API_KEY"),
          },
          {
            title: "Start Claude Code",
            body: "Run `claude`. If prompted, approve the key you just entered. Trust only a folder you control. Look for your model in the welcome message. Sonnet 4.6 is an example.",
            code: { lang: "bash", value: "claude" },
            ...photo(
              "claude-welcome",
              753,
              141,
              "Claude Code welcome message with the example model and API Usage Billing",
            ),
          },
          {
            title: "Check the session",
            body: "Type `/status` and press Enter. Check the model and API settings. If they point to another account or gateway, stop and check for conflicting settings.",
            ...photo(
              "claude-status",
              1545,
              276,
              "The /status command selected above /statusline and /usage",
            ),
          },
          {
            title: "Verify a reply and its cost",
            body: "Check the model price. Close the status panel and send `Reply with OK. Do not use tools.`\nAfter the reply, open Usage Logs. Match the time, model, and charge. If the request is missing, check the active gateway before retrying.",
            ...photo(
              "claude-test",
              852,
              108,
              "A short test prompt before sending it in Claude Code",
            ),
          },
        ],
        issues: [
          "Authentication error? Check for a conflicting `ANTHROPIC_AUTH_TOKEN` or saved provider. Start a clean terminal before repeating the setup.",
          "Wrong model? Use a Claude ID that supports Messages. Models limited to Chat Completions won’t work here.",
          "To switch back, exit Claude Code and close this terminal. Your previous settings file stays unchanged.",
        ],
        verification: {
          version: "2.1.353",
          reviewed,
          sources: [
            {
              label: "Claude Code gateway setup",
              url: "https://code.claude.com/docs/en/llm-gateway",
            },
            {
              label: "Environment variables",
              url: "https://code.claude.com/docs/en/env-vars",
            },
          ],
        },
      };
    }
    case "codex": {
      const [install, config, key, start, verify] = steps;
      return {
        illustrated: true,
        issues,
        install: {
          label: "Install Codex CLI",
          url: "https://developers.openai.com/codex/cli/",
        },
        steps: [
          { ...install, code: { lang: "bash", value: "codex --version" } },
          config,
          { ...key, osCode: promptForKey("WANMO_API_KEY") },
          {
            ...start,
            ...photo(
              "codex-commands",
              1181,
              303,
              "Codex lists /status to inspect the current session configuration",
            ),
          },
          {
            ...verify,
            code: {
              lang: "bash",
              value: 'codex exec "Reply with OK. Do not use tools."',
            },
            ...photo(
              "codex-exec",
              558,
              144,
              "Example Codex startup summary with provider wanmo and model gpt-5.4-mini",
            ),
          },
        ],
        verification: {
          version: "0.179.0",
          reviewed,
          sources: [
            {
              label: "Codex configuration reference",
              url: "https://developers.openai.com/codex/config-reference/",
            },
            {
              label: "CLI commands",
              url: "https://developers.openai.com/codex/cli/slash-commands/",
            },
          ],
        },
      };
    }
    case "open-webui": {
      const [admin, add, fields, test] = steps;
      return {
        illustrated: true,
        issues,
        install: {
          label: "Open WebUI setup",
          url: "https://docs.openwebui.com/getting-started/quick-start/",
        },
        steps: [
          {
            ...admin,
            ...photo(
              "webui-navigation",
              470,
              186,
              "Connections selected under AI in the admin settings sidebar",
            ),
          },
          {
            ...add,
            ...photo(
              "webui-menu",
              656,
              364,
              "Plus menu with OpenAI-Compatible (Chat Completions) above Responses and Ollama",
            ),
          },
          {
            ...fields,
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "webui-fields",
              960,
              508,
              "External connection with a /v1 URL, Bearer authentication and Chat Completions",
            ),
          },
          test,
        ],
        verification: {
          version: "0.14.3",
          reviewed,
          sources: [
            {
              label: "OpenAI-compatible providers",
              url: "https://docs.openwebui.com/getting-started/quick-start/connect-a-provider/starting-with-openai-compatible/",
            },
          ],
        },
      };
    }
    case "cc-switch":
      return {
        illustrated: true,
        intro:
          "Start with Claude Code and CC Switch installed. Create a Wanmo key and check your balance. Back up your current client settings before switching.",
        install: {
          label: "Get CC Switch",
          url: "https://github.com/farion1231/cc-switch/releases",
        },
        steps: [
          {
            title: "Select Claude Code",
            body: "Open CC Switch and choose `Claude Code` in the sidebar. Note your current provider. In Direct mode, click `Add Provider`.",
            ...photo(
              "switch-entry",
              1438,
              220,
              "Claude Code toolbar with Direct selected and Add Provider at the top right",
            ),
          },
          {
            title: "Choose Custom Configuration",
            body: "Choose `Custom Configuration` to enter your own endpoint. You can keep your existing provider as a separate entry.",
            ...photo(
              "switch-custom",
              1058,
              350,
              "Custom Configuration at the top of the provider picker",
            ),
          },
          {
            title: "Enter the Wanmo endpoint",
            body: "Set Name to `Wanmo`. Paste your key in API Key and the root address below in API Endpoint. Leave Website URL blank. Use the address on this page if it differs from the example.\nUnder Advanced Options, choose `Anthropic Messages (Native)` and set Auth Field to `ANTHROPIC_API_KEY`. Leave Full URL off. Claude Code adds `/v1/messages`.",
            code: { lang: "text", value: env.apiUrl },
            ...photo(
              "switch-fields",
              1640,
              682,
              "Provider form with Wanmo as the name, a blank API key field and a root API endpoint",
            ),
          },
          {
            title: "Activate Wanmo",
            body: "Click Add. On the provider list, switch to Wanmo for Claude Code. Restart Claude Code and use `/model` to choose a supported Claude model. Run `/status` to check which settings took effect.",
          },
          {
            title: "Verify the switch in Usage Logs",
            body: "Check the price first. In Claude Code, send `Reply with OK. Do not use tools.` After the reply, match the time, model, and charge in Wanmo Usage Logs. If the record is missing, check which provider is active before trying again.",
          },
        ],
        issues: [
          "Using Codex? Select Codex in CC Switch and create a separate provider. Use the base URL ending in `/v1` with Responses. Check the Codex guide for the model and key settings.",
          "Still using the old provider? Check the selected client and any shell variables that override its settings. Reopen the client in a fresh terminal.",
          "To switch back, enable the previous provider and restart the client. Restore your backup if needed.",
        ],
        verification: {
          version: "4.0.59",
          reviewed,
          sources: [
            {
              label: "CC Switch release",
              url: "https://github.com/farion1231/cc-switch/releases/tag/v4.0.59",
            },
            {
              label: "Claude Code gateway setup",
              url: "https://code.claude.com/docs/en/llm-gateway",
            },
          ],
        },
      };
    default:
      return standard;
  }
}
