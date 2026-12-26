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
  exampleModel?: string;
  install?: { label: string; url: string };
  verification?: SetupVerification;
};

function photo(name: string, width: number, height: number, alt: string) {
  return { image: { src: `/images/docs/${name}.webp`, width, height }, alt };
}

function baseCommand(
  name: "OPENAI_API_BASE" | "GOOGLE_GEMINI_BASE_URL",
  url: string,
) {
  const unix = { lang: "bash", value: `export ${name}="${url}"` };
  return {
    windows: { lang: "powershell", value: `$env:${name} = "${url}"` },
    macos: unix,
    linux: unix,
  };
}

function promptForKey(
  key:
    "ANTHROPIC_API_KEY" | "WANMO_API_KEY" | "OPENAI_API_KEY" | "GEMINI_API_KEY",
) {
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
    case "cherry-studio":
      return {
        illustrated: true,
        exampleModel: "gpt-6.3-astra",
        install: {
          label: "Cherry Studio 2.2.9",
          url: "https://github.com/CherryHQ/cherry-studio/releases/tag/v2.2.9",
        },
        steps: [
          {
            ...steps[0],
            ...photo(
              "cherry-provider",
              554,
              179,
              "Wanmo in Provider Name above the empty API Key field",
            ),
          },
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "cherry-endpoint",
              552,
              141,
              "OpenAI base URL ending in /v1 and a request path ending in /v1/chat/completions",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "cherry-model",
              559,
              115,
              "GPT-6.3 Astra selected in the list of models returned by the provider",
            ),
          },
          {
            title: "Try a new chat",
            body: "Click `Next`. On `Choose Default Model`, use `Set up later` to keep your defaults. In a new chat, click `Select Model` and choose the verified model under `Wanmo`.\nSend `Reply only with OK`. Look for `OK` and match the time, model ID, and charge in Usage Logs.",
          },
        ],
        issues: [text("DOCS.CHERRY_STUDIO.TS_1_DESC"), ...issues],
        verification: {
          version: "2.2.9",
          reviewed,
          sources: [
            {
              label: "Custom provider settings",
              url: "https://github.com/CherryHQ/cherry-studio/tree/v2.2.9/src/renderer/pages/settings/ProviderSettings",
            },
          ],
        },
      };
    case "anythingllm":
      return {
        illustrated: true,
        exampleModel: "claude-sonnet-5-5",
        install: {
          label: "AnythingLLM 1.21.0",
          url: "https://github.com/Mintplex-Labs/anything-llm/releases/tag/v1.21.0",
        },
        steps: [
          {
            ...steps[0],
            ...photo(
              "anythingllm-provider",
              731,
              135,
              "Generic OpenAI selected under LLM Provider, with Save changes at the right",
            ),
          },
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "anythingllm-address",
              545,
              99,
              "Base URL ending in /v1 beside the empty API Key field",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "anythingllm-model",
              545,
              196,
              "Selected Model set to claude-sonnet-5-5 with example context and reply limits of 8192 and 1024 tokens",
            ),
          },
          {
            title: "Check the workspace model",
            body: "Open an empty workspace that uses the default model. Send `Reply only with OK` before attaching any documents.\nCheck for `OK` and match the time, model ID, and charge in Usage Logs.",
          },
        ],
        issues: issues,
        verification: {
          version: "1.21.0",
          reviewed,
          sources: [
            {
              label: "Generic OpenAI settings",
              url: "https://docs.anythingllm.com/setup/llm-configuration/cloud/openai-generic",
            },
          ],
        },
      };
    case "jan":
      return {
        illustrated: true,
        exampleModel: "gemini-3.8-flash",
        install: {
          label: "Jan 0.8.8",
          url: "https://github.com/menloresearch/jan/releases/tag/v0.8.8",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "jan-provider",
              672,
              384,
              "Jan custom provider with OpenAI-compatible selected, a /v1 base URL, and a masked key",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "jan-model",
              672,
              220,
              "Add New Model dialog with gemini-3.8-flash in the Model ID field",
            ),
          },
          { ...steps[3], code: undefined },
        ],
        issues: issues,
        verification: {
          version: "0.8.8",
          reviewed,
          sources: [
            {
              label: "Jan provider settings",
              url: "https://github.com/menloresearch/jan/tree/v0.8.8/web-app/src/routes/settings/providers",
            },
          ],
        },
      };
    case "chatbox":
      return {
        exampleModel: "gpt-6.3-astra",
        illustrated: true,
        install: {
          label: "Open Chatbox Web",
          url: "https://web.chatboxai.app/",
        },
        steps: [
          {
            ...steps[0],
            ...photo(
              "chatbox-provider",
              380,
              260,
              "Add provider with Wanmo as the name and OpenAI API Compatible as the API mode",
            ),
          },
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "chatbox-address",
              710,
              220,
              "API Host without a path, API Path set to /v1/chat/completions and the combined preview",
            ),
          },
          {
            ...steps[2],
            code: undefined,
            ...photo(
              "chatbox-model",
              440,
              456,
              "Edit Model with gpt-6.3-astra in Model ID, Chat selected and Save at the bottom",
            ),
          },
          steps[3],
        ],
        issues,
        verification: {
          version: "Web build 2026-12-18",
          reviewed,
          sources: [
            {
              label: "Chatbox model configuration",
              url: "https://docs.chatboxai.app/en/guides/providers",
            },
          ],
        },
      };
    case "sillytavern":
      return {
        exampleModel: "gemini-3.8-flash",
        illustrated: true,
        install: {
          label: "Install SillyTavern",
          url: "https://docs.sillytavern.app/installation/",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            ...photo(
              "sillytavern-source",
              584,
              232,
              "Chat Completion with Custom (OpenAI-compatible) selected above an endpoint ending in /v1",
            ),
          },
          { ...steps[2], code: { lang: "text", value: guide.baseUrl } },
          { ...steps[3], code: undefined },
          {
            ...steps[4],
            ...photo(
              "sillytavern-model",
              580,
              239,
              "The model ID gemini-3.8-flash above the Connect and Test Message buttons",
            ),
          },
          steps[5],
        ],
        issues,
        verification: {
          version: "1.20.1",
          reviewed,
          sources: [
            {
              label: "SillyTavern custom endpoints",
              url: "https://docs.sillytavern.app/usage/api-connections/openai/",
            },
          ],
        },
      };
    case "page-assist":
      return {
        exampleModel: "gpt-6.3-astra",
        illustrated: true,
        install: {
          label: "Install Page Assist",
          url: "https://github.com/n4ze3m/page-assist#installation",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "page-assist-provider",
              520,
              278,
              "Custom provider with Wanmo as the provider name and a Base URL ending in /v1",
            ),
          },
          {
            ...steps[2],
            code: undefined,
            ...photo(
              "page-assist-model",
              520,
              430,
              "Model List with only gpt-6.3-astra checked, Chat Model selected and Save below",
            ),
          },
          steps[3],
        ],
        issues,
        verification: {
          version: "Chrome extension 1.5.97",
          reviewed,
          sources: [
            {
              label: "Page Assist compatible providers",
              url: "https://github.com/n4ze3m/page-assist/blob/main/docs/providers/openai.md",
            },
          ],
        },
      };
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
    case "aider":
      return {
        illustrated: true,
        install: {
          label: "Install Aider",
          url: "https://aider.chat/docs/install.html",
        },
        steps: [
          {
            title: "Point Aider at Wanmo",
            body: "Run `aider --version`. If it fails, install Aider and reopen your terminal.\nSet the address below. Keep `/v1` and let Aider add `/chat/completions`.",
            osCode: baseCommand("OPENAI_API_BASE", guide.baseUrl),
          },
          {
            title: "Enter your key privately",
            body: "Run the command for your system. Paste your Wanmo key at the hidden prompt and press Enter. Stay in this terminal.",
            osCode: promptForKey("OPENAI_API_KEY"),
          },
          {
            title: "Start in ask mode",
            body: "Replace `YOUR_MODEL_ID` with the exact Wanmo ID. Keep the `openai/` prefix. Start in an empty folder without project settings.\nLook for your model and `ask edit format`. The model in the screenshot is an example.",
            code: {
              lang: "bash",
              value:
                "aider --model openai/YOUR_MODEL_ID --chat-mode ask --no-git",
            },
            ...photo(
              "aider-mode",
              788,
              182,
              "Aider shows an example model in ask edit format with no Git repository",
            ),
          },
          {
            title: "Check the reply and the charge",
            body: "Check the price. At `ask>`, send `Reply with OK. Do not use tools.` The screenshot shows a simulated reply.\nOpen Wanmo Usage Logs. Match the time, model, and charge. Aider’s cost estimate can differ from your bill.",
            ...photo(
              "aider-test",
              647,
              143,
              "A short test at the ask prompt and an example OK reply",
            ),
          },
        ],
        issues: [
          "Unknown model? Check the exact ID after `openai/`. A local metadata warning alone cannot tell you whether Wanmo accepts it.",
          "Missing usage record? Stop and check whether an Aider configuration file overrides your address or key.",
          "To switch back, type `/exit` and close this terminal. Keep the key out of project files.",
        ],
        verification: {
          version: "0.86.2",
          reviewed,
          sources: [
            {
              label: "OpenAI-compatible APIs",
              url: "https://aider.chat/docs/llms/openai-compat.html",
            },
            {
              label: "Aider command options",
              url: "https://aider.chat/docs/config/options.html",
            },
          ],
        },
      };
    case "gemini-cli":
      return {
        illustrated: true,
        install: {
          label: "Install Gemini CLI",
          url: "https://geminicli.com/docs/get-started/installation/",
        },
        steps: [
          {
            title: "Choose API key authentication",
            body: "Run `gemini --version`. These steps target 0.74.1. Close Gemini CLI and back up `~/.gemini/settings.json` in your home folder.\nFor a new file, use the JSON below. For an existing file, update only `security.auth.selectedType`. This changes the sign-in method for other projects too.",
            code: {
              lang: "json",
              value: `{
  "security": {
    "auth": { "selectedType": "gemini-api-key" }
  }
}`,
            },
          },
          {
            title: "Set the root address",
            body: "Use a fresh terminal. Leave off `/v1` and `/v1beta`. Gemini CLI supplies its own model path.",
            osCode: baseCommand("GOOGLE_GEMINI_BASE_URL", guide.baseUrl),
          },
          {
            title: "Enter your key privately",
            body: "Paste your Wanmo key at the hidden prompt. Keep this terminal open. Never paste the key into chat or save it in your project.",
            osCode: promptForKey("GEMINI_API_KEY"),
          },
          {
            title: "Check the sign-in method",
            body: "Replace `YOUR_MODEL_ID` with a Gemini native ID. Run this in an empty folder you control. If asked, trust only that folder.\nLook for `Authenticated with gemini-api-key`. If you see Google sign-in or Vertex AI, quit and check the settings before sending a prompt.",
            code: { lang: "bash", value: "gemini -m YOUR_MODEL_ID" },
            ...photo(
              "gemini-auth",
              803,
              182,
              "Gemini CLI 0.74.1 reports gemini-api-key as the authentication method",
            ),
          },
          {
            title: "Verify the selected model",
            body: "Check the model at the bottom right. The screenshot uses an example ID. Send `Reply with OK. Do not use tools.`\nOpen Wanmo Usage Logs. Check the model, time, and charges, including any background requests.",
            ...photo(
              "gemini-model",
              1259,
              219,
              "A short prompt above the example Gemini model in the lower right corner",
            ),
          },
        ],
        issues: [
          "Invalid auth method selected? Check `security.auth.selectedType` and any project settings that override it. Reopen the CLI in the same terminal.",
          "No matching request? Check the root address and Gemini native support before retrying. A Chat Completions model alone won’t work.",
          "To switch back, quit Gemini CLI, close the terminal, and restore the original sign-in setting. Remove only the setting you added if there was no previous file.",
        ],
        verification: {
          version: "0.74.1",
          reviewed,
          sources: [
            {
              label: "Gemini CLI authentication",
              url: "https://geminicli.com/docs/get-started/authentication/",
            },
            {
              label: "Gemini CLI configuration",
              url: "https://geminicli.com/docs/reference/configuration/",
            },
          ],
        },
      };
    case "pi":
      return {
        illustrated: true,
        install: { label: "Install Pi", url: "https://pi.dev/" },
        steps: [
          {
            title: "Add Wanmo to models.json",
            body: "Run `pi --version`. Back up `~/.pi/agent/models.json`. Create the folder and file if missing. For an existing file, merge only the `wanmo` entry under `providers`.\nReplace `YOUR_MODEL_ID` with an exact Responses ID. For a Chat Completions model, change `api` to `openai-completions`. Keep `/v1` and the literal `$WANMO_API_KEY` in both cases.",
            code: {
              lang: "json",
              value: `{
  "providers": {
    "wanmo": {
      "baseUrl": "${guide.baseUrl}",
      "api": "openai-responses",
      "apiKey": "$WANMO_API_KEY",
      "models": [{ "id": "YOUR_MODEL_ID" }]
    }
  }
}`,
            },
          },
          {
            title: "Enter the key in your terminal",
            body: "Run the command for your system and paste your Wanmo key at the hidden prompt. Pi reads it from this terminal.",
            osCode: promptForKey("WANMO_API_KEY"),
          },
          {
            title: "Check the local model list",
            body: "Look for `wanmo` and your ID. This confirms that Pi read your file. Even an invented model can appear here.",
            code: { lang: "bash", value: "pi --list-models wanmo" },
            ...photo(
              "pi-list",
              945,
              105,
              "Pi lists the wanmo provider beside an example model ID",
            ),
          },
          {
            title: "Select your Wanmo model",
            body: "Start Pi in a folder you control. Type `/model` and press Enter. Search for `wanmo` and choose your exact ID with Enter. The screenshot shows an example.",
            code: { lang: "bash", value: "pi --no-tools --no-session" },
            ...photo(
              "pi-picker",
              552,
              219,
              "The Pi model picker filtered to the wanmo provider",
            ),
          },
          {
            title: "Verify the first request",
            body: "Check the price and send `Reply with OK. Do not use tools.`\nAfter the reply, match the time, model, and charge in Wanmo Usage Logs. If the record is missing, check the selected provider before retrying.",
          },
        ],
        issues: [
          "No model in the picker? Check the JSON and the environment variable. In Pi 1.10.0 the leading `$` tells Pi to read the variable.",
          "Wrong endpoint? Responses uses `openai-responses`. Chat Completions uses `openai-completions`. Check support before switching.",
          "To switch back, exit Pi and close the terminal. Restore the backup or remove only the `wanmo` entry you added.",
        ],
        verification: {
          version: "1.10.0",
          reviewed,
          sources: [
            {
              label: "Pi models configuration",
              url: "https://docs.pi.dev/latest/models-configuration",
            },
            { label: "Pi CLI options", url: "https://docs.pi.dev/latest/cli" },
          ],
        },
      };
    case "openclaw":
      return {
        illustrated: true,
        install: {
          label: "Install OpenClaw",
          url: "https://docs.openclaw.ai/install",
        },
        steps: [
          {
            title: "Create a separate profile",
            body: "Run `openclaw --version`. In your home folder, create `.openclaw-wanmo/openclaw.json`. If the folder already exists, stop and choose an unused profile name in the path and every command.\nReplace all three occurrences of `YOUR_MODEL_ID` with the same exact ID. Keep the `wanmo/` prefix only in `primary`. Leave `${WANMO_API_KEY}` as written.",
            code: {
              lang: "json",
              value: `{
  "agents": {
    "defaults": { "model": { "primary": "wanmo/YOUR_MODEL_ID" } }
  },
  "models": {
    "providers": {
      "wanmo": {
        "baseUrl": "${guide.baseUrl}",
        "api": "openai-completions",
        "apiKey": "\${WANMO_API_KEY}",
        "models": [{ "id": "YOUR_MODEL_ID", "name": "YOUR_MODEL_ID" }]
      }
    }
  }
}`,
            },
          },
          {
            title: "Enter the key privately",
            body: "Open a new terminal. Run the command below and paste your key at the hidden prompt. Use this terminal for the remaining steps.",
            osCode: promptForKey("WANMO_API_KEY"),
          },
          {
            title: "Validate the profile",
            body: "Look for `Config valid` and the new profile path. If you see your regular profile, stop and check the profile flag.",
            code: {
              lang: "bash",
              value: "openclaw --profile wanmo config validate",
            },
            ...photo(
              "openclaw-config",
              756,
              68,
              "OpenClaw confirms the configuration in the separate wanmo profile",
            ),
          },
          {
            title: "Check the provider and ID",
            body: "Look for `wanmo/` followed by your exact model ID. The screenshot uses an example. This list can come from the local file even when the model is unavailable.",
            code: {
              lang: "bash",
              value: "openclaw --profile wanmo models list --provider wanmo",
            },
            ...photo(
              "openclaw-list",
              819,
              95,
              "OpenClaw lists an example text model under wanmo",
            ),
          },
          {
            title: "Run one local agent turn",
            body: "Check the price first. The agent runs locally but sends the request to Wanmo. Run it from a trusted, empty folder without connecting a messaging channel.\nAfter the reply, compare the time, model, and charge in Wanmo Usage Logs. Stop if they don’t match.",
            code: {
              lang: "bash",
              value:
                'openclaw --profile wanmo agent --local --agent main --message "Reply with OK. Do not use tools."',
            },
          },
        ],
        issues: [
          "Missing key? Re-enter it in the same terminal. Keep the variable reference in the JSON file.",
          "Wrong model? Check the provider prefix and all three IDs. A valid configuration does not prove access.",
          "To switch back, close the terminal and run OpenClaw without the test profile. Keep your original profile intact.",
        ],
        verification: {
          version: "2026.12.16",
          reviewed,
          sources: [
            { label: "OpenClaw profiles", url: "https://docs.openclaw.ai/cli" },
            {
              label: "Model providers",
              url: "https://docs.openclaw.ai/concepts/model-providers",
            },
            {
              label: "Agent command",
              url: "https://docs.openclaw.ai/cli/agent",
            },
          ],
        },
      };
    case "qoder":
      return {
        illustrated: true,
        exampleModel: "gpt-6.3-astra",
        intro:
          "Use a dedicated Wanmo key in Qoder desktop with Chat Completions and a `/v1` Base URL. Check pricing first; `Validate and add model` sends a test request that can incur charges.",
        install: {
          label: "Qoder custom models docs",
          url: "https://docs.qoder.com/qoder/custom-models",
        },
        steps: [
          {
            ...steps[0],
            ...photo(
              "qoder-1",
              960,
              360,
              "Schematic diagram showing Wanmo as a Custom OpenAI Compatible provider in Qoder using the Chat Completions API and a base URL ending in /v1",
            ),
          },
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
          },
          {
            ...steps[2],
            ...photo(
              "qoder-2",
              960,
              360,
              "Schematic diagram showing the gpt-6.3-astra paid coding example, context limit settings, and that validation may incur charges",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "openwork":
      return {
        illustrated: true,
        exampleModel: "claude-sonnet-5-5",
        intro:
          "OpenWork uses workspace-root `opencode.jsonc` with singular `provider` and a `/v1` base URL. Use a dedicated Wanmo key, check pricing first, and test in an empty trusted workspace without private documents. Organization policy may block custom providers.",
        install: {
          label: "OpenWork custom LLM docs",
          url: "https://openworklabs.com/docs/start-here/connect-your-stack/add-a-custom-llm",
        },
        steps: [
          {
            ...steps[0],
            ...photo(
              "openwork-1",
              960,
              360,
              "Schematic diagram showing Wanmo merged under singular provider.wanmo in workspace-root opencode.jsonc with @ai-sdk/openai-compatible and a base URL ending in /v1",
            ),
          },
          steps[1],
          {
            ...steps[2],
            ...photo(
              "openwork-2",
              960,
              360,
              "Schematic diagram showing WANMO_API_KEY added in Settings > Environment, Reload OpenCode config in the command palette, and the claude-sonnet-5-5 paid document example",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "t3-code":
      return {
        illustrated: true,
        exampleModel: "gpt-6.3-astra",
        intro:
          "T3 Code uses OpenCode `2.0.18+` (`@opencode/cli`) on your server host with plural `providers` and a `/v1` base URL. Do not run 1.x and 2.x side by side. Check pricing first.",
        install: {
          label: "T3 Code OpenCode docs",
          url: "https://t3.codes/docs/providers-opencode",
        },
        steps: [
          {
            ...steps[0],
            ...photo(
              "t3-code-1",
              960,
              360,
              "Schematic diagram showing OpenCode 2.0.18+ without side-by-side 1.x, local versus external Server URL rules, and OPENCODE_SERVER_PASSWORD",
            ),
          },
          steps[1],
          {
            ...steps[2],
            osCode: promptForKey("WANMO_API_KEY"),
            ...photo(
              "t3-code-2",
              960,
              360,
              "Schematic diagram showing Wanmo merged on the server host, the WANMO_API_KEY environment variable, and the gpt-6.3-astra paid coding example",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "factory-droid":
      return {
        illustrated: true,
        exampleModel: "gpt-6.3-astra",
        intro:
          "Add Wanmo to personal `~/.factory/settings.json` with `generic-chat-completion-api` (Chat Completions) and a `/v1` `baseUrl`. Check pricing first.",
        install: {
          label: "Factory BYOK docs",
          url: "https://docs.factory.com/model-independence/byok",
        },
        steps: [
          {
            ...steps[0],
            ...photo(
              "factory-droid-1",
              960,
              360,
              "Field diagram showing personal ~/.factory/settings.json with generic-chat-completion-api and the literal WANMO_API_KEY variable reference",
            ),
          },
          { ...steps[1], osCode: promptForKey("WANMO_API_KEY") },
          {
            ...steps[2],
            ...photo(
              "factory-droid-2",
              960,
              360,
              "Real Droid terminal screen showing Factory sign-in choices before opening /model > Custom Models",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "zeroclaw":
      return {
        illustrated: true,
        exampleModel: "gemini-3.8-flash",
        intro:
          "Configure `[providers.models.custom.wanmo]` in ZeroClaw for Chat Completions with an env-var key on an existing agent. Check pricing first.",
        install: {
          label: "ZeroClaw custom providers (v0.9.1)",
          url: "https://github.com/zeroclaw-labs/zeroclaw/blob/v0.9.1/docs/book/src/providers/custom.md",
        },
        steps: [
          {
            ...steps[0],
            ...photo(
              "zeroclaw-1",
              960,
              360,
              "Field diagram showing schema_version 4 and [providers.models.custom.wanmo] with a /v1 uri in ZeroClaw config.toml",
            ),
          },
          steps[1],
          steps[2],
          {
            ...steps[3],
            ...photo(
              "zeroclaw-2",
              960,
              360,
              'Real terminal showing zeroclaw agent --agent demo -m "Reply only with OK" and a simulated OK reply (demo is a sample alias)',
            ),
          },
        ],
        issues,
        verification: guide.verification,
      };
    case "litellm":
      return {
        illustrated: true,
        exampleModel: "gemini-3.8-flash",
        intro:
          "Call Wanmo Chat Completions through the LiteLLM Python SDK in a virtualenv using `getpass` and `api_base` ending in `/v1`. Check pricing first.",
        install: {
          label: "LiteLLM OpenAI-compatible docs",
          url: "https://docs.litellm.ai/docs/providers/openai_compatible",
        },
        steps: [
          {
            ...steps[0],
            ...photo(
              "litellm-1",
              960,
              360,
              "Field diagram showing a Python virtualenv, the litellm SDK package, and getpass hidden key input",
            ),
          },
          steps[1],
          {
            ...steps[2],
            ...photo(
              "litellm-2",
              960,
              360,
              "Real terminal showing python smoke_test.py, the hidden Wanmo API key prompt, and a simulated OK reply",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "dify":
      return {
        illustrated: true,
        exampleModel: "claude-sonnet-5-5",
        intro:
          "Connect Wanmo via Dify's `OpenAI-API-compatible` plugin for Chat Completions and test inside a new draft `LLM` node without changing defaults. Clicking `Save` sends a validation ping that can incur charges.",
        install: {
          label: "Dify OpenAI-API-compatible plugin",
          url: "https://marketplace.dify.ai/plugin/langgenius/openai_api_compatible",
        },
        steps: [
          {
            ...steps[0],
            ...photo(
              "dify-1",
              960,
              360,
              "Redrawn Dify OpenAI-API-compatible plugin fields showing Model Name claude-sonnet-5-5, API Base URL ending in /v1, and Completion mode set to Chat",
            ),
          },
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
          },
          {
            ...steps[2],
            ...photo(
              "dify-2",
              960,
              360,
              "Field diagram showing optional model name for API endpoint, a new draft LLM node scope, and unchanged workspace defaults",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "rikkahub":
      return {
        illustrated: true,
        exampleModel: "gemini-3.8-flash",
        intro:
          "Connect RikkaHub on Android to Wanmo using Chat Completions with `Response API` off and a `/v1` `API Base Url`. Use a dedicated key and check model pricing before sending; `Test Connection` may incur charges.",
        install: {
          label: "RikkaHub source",
          url: "https://github.com/rikkahub/rikkahub/tree/3e70c0115e761e3a3b8dce763169e7f3c6ae1a46",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "rikkahub-1",
              960,
              360,
              "Redrawn RikkaHub OpenAI form showing provider name Wanmo, Enable on, API Base Url ending in /v1, API Path /chat/completions, and Response API off",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "rikkahub-2",
              960,
              360,
              "Redrawn RikkaHub diagram showing gemini-3.8-flash (paid) as Model ID, selecting the saved Wanmo model in a new chat, and a Test Connection cost reminder",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "kelivo":
      return {
        illustrated: true,
        exampleModel: "claude-sonnet-5-5",
        intro:
          "Connect Kelivo to Wanmo using Chat Completions with `Response API` off and `API Base URL` including `/v1`. Use a dedicated key, check model pricing before sending, and keep private files out of the initial test.",
        install: {
          label: "Kelivo source",
          url: "https://github.com/Chevey339/kelivo/tree/561fcd0f13367fb0a9dd82b4465106a18c0bf495",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "kelivo-1",
              960,
              360,
              "Redrawn Kelivo OpenAI form showing provider name Wanmo, Enabled on, API Base URL ending in /v1, API Path /chat/completions, and Response API off",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "kelivo-2",
              960,
              360,
              "Redrawn Kelivo diagram showing claude-sonnet-5-5 (paid) as Model ID, Add Model and picking the saved model in chat, and excluding private files while checking pricing first",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "tavo":
      return {
        illustrated: true,
        exampleModel: "gemini-3.8-flash",
        intro:
          "Add Wanmo in Tavo under `Custom (OpenAI Protocol)` with `API Base URL` ending in `/v1` only. Use a dedicated key, check pricing first, and test in a new character chat without private history.",
        install: {
          label: "Tavo OpenAI-protocol guide",
          url: "https://docs.tavoai.dev/en/guides/api-setting/get-key/openai-protocol/",
        },
        steps: [
          {
            ...steps[0],
            ...photo(
              "tavo-1",
              960,
              360,
              "Redrawn Tavo API Connections form showing Model Platform set to Custom (OpenAI Protocol), API Key, and API Base URL ending in /v1 only",
            ),
          },
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
          },
          {
            ...steps[2],
            ...photo(
              "tavo-2",
              960,
              360,
              "Redrawn Tavo diagram showing gemini-3.8-flash (paid) as Model ID, saving as a temporary default in API Connections, and testing in a character chat without history after checking pricing",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "freebuff":
      return {
        illustrated: true,
        exampleModel: "gpt-6.3-astra",
        intro:
          "Configure Wanmo in Freebuff CLI via `/byok` (one command per line) using Chat Completions, a `/v1` base URL, and `WANMO_API_KEY` from the parent shell. Check model pricing before sending a chat prompt.",
        install: {
          label: "Freebuff BYOK source",
          url: "https://github.com/CodebuffAI/freebuff/blob/9e898ae115578fc92fd90535ed23948092a245b7/cli/src/commands/byok.ts",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            ...photo(
              "freebuff-1",
              960,
              360,
              "Real Freebuff CLI 0.2.39 terminal displaying Press ENTER to login",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "freebuff-2",
              960,
              360,
              "Redrawn Freebuff BYOK command fields showing validate for listing only, select starting a new chat, and remove to roll back",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "chatwise":
      return {
        illustrated: true,
        exampleModel: "gemini-3.8-flash",
        intro:
          "Connect ChatWise desktop to Wanmo using a custom OpenAI-compatible provider (Chat Completions) and an API Base URL ending in `/v1`. Use a dedicated key and check model pricing before paid calls.",
        install: {
          label: "ChatWise custom provider docs",
          url: "https://docs.chatwise.app/custom-provider",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "chatwise-1",
              960,
              360,
              "Redrawn ChatWise custom provider fields showing Provider type OpenAI-compatible, API Base URL ending in /v1, and API Key using a dedicated Wanmo key",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "chatwise-2",
              960,
              360,
              "Redrawn ChatWise chat model fields showing Model ID gemini-3.8-flash, Display Name Wanmo Gemini (paid), and Fetch models noted as list is not proof",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "dyad":
      return {
        illustrated: true,
        exampleModel: "claude-opus-5-5",
        intro:
          "Use Chat Completions with a dedicated Wanmo key and an API Base URL ending in `/v1`. Check pricing before paid calls and test only in a disposable app.",
        install: {
          label: "Dyad custom models docs",
          url: "https://www.dyad.sh/docs/guides/ai-models/custom-models",
        },
        steps: [
          {
            ...steps[0],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "dyad-1",
              960,
              360,
              "Redrawn Dyad Add Custom Provider fields showing immutable Provider ID wanmo, Display Name Wanmo, and API Base URL ending in /v1",
            ),
          },
          steps[1],
          {
            ...steps[2],
            ...photo(
              "dyad-2",
              960,
              360,
              "Redrawn Dyad Add Custom Model fields showing Model ID claude-opus-5-5, Name Wanmo Opus (paid), and Max Output Tokens left blank for default",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "nanobrowser":
      return {
        illustrated: true,
        exampleModel: "gemini-3.8-flash",
        intro:
          "Tested on Nanobrowser 0.3.0 (Chat Completions, OpenAI-compatible). Pick `OpenAI-compatible` before `Add a provider`, use a dedicated key with a `/v1` Server address, and check pricing before `Test models` or page tasks.",
        install: {
          label: "Nanobrowser repo (09ffdf4)",
          url: "https://github.com/nanobrowser/nanobrowser/tree/09ffdf47e53b1f2b35ccc815fbc83c56f266965f",
        },
        steps: [
          {
            ...steps[0],
            ...photo(
              "nanobrowser-1",
              816,
              210,
              "Real Nanobrowser 0.3.0 Settings > Providers screenshot showing OpenAI-compatible selected in the dropdown beside Add a provider",
            ),
          },
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
          },
          {
            ...steps[2],
            ...photo(
              "nanobrowser-2",
              826,
              320,
              "Real Nanobrowser 0.3.0 saved provider screenshot showing Name Wanmo, masked API key, illustrative Server address https://api.example.com/v1 (use your copied Wanmo address), Models gemini-3.8-flash, and Test models",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "lumiverse":
      return {
        illustrated: true,
        exampleModel: "gemini-3.8-flash",
        intro:
          "Save a separate Custom connection (Chat Completions) with an API URL ending in `/v1` and a dedicated key while leaving Default unchanged. Check pricing before clicking `Test` or sending chats—frequent turns add up.",
        install: {
          label: "Lumiverse provider guide",
          url: "https://lumiverse.chat/guides/connections/providers/",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "lumiverse-1",
              960,
              360,
              "Redrawn Lumiverse New Connection fields showing Provider Custom, Model gemini-3.8-flash, and API URL ending in /v1",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "lumiverse-2",
              960,
              360,
              "Redrawn Lumiverse connection key fields showing a masked API Key, Default noted as leave unchanged, and Test noted as may bill balance",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "voxta":
      return {
        illustrated: true,
        exampleModel: "gemini-3.8-flash",
        intro:
          "Install the OpenAI Compatible service (Chat Completions) with a `/v1` Url and dedicated key, then set `Model` on the preset. Check pricing before sending a test message.",
        install: {
          label: "Voxta OpenAI-compatible docs",
          url: "https://doc.voxta.ai/docs/server/services/llm/openai-compatible",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "voxta-1",
              960,
              360,
              "Redrawn Voxta OpenAI Compatible service fields showing Service OpenAI Compatible, Url ending in /v1, and a masked API Key",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "voxta-2",
              960,
              360,
              "Redrawn Voxta preset model fields showing preset rather than service, Model gemini-3.8-flash, and text-only test chat without TTS",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "claude-mem":
      return {
        illustrated: true,
        exampleModel: "gemini-3.8-flash",
        intro:
          "Route Claude-Mem observation extraction to Wanmo Chat Completions without changing Claude Code's chat model. Use an isolated setup and synthetic test data only because the worker can send session activity off device.",
        install: {
          label: "Claude-Mem OpenAI-compatible docs",
          url: "https://github.com/thedotmack/claude-mem/blob/242bfc03da1b3948c5e982e059399e35b160fec4/docs/public/usage/openai-compatible-provider.mdx",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            ...photo(
              "claude-mem-1",
              960,
              360,
              "Redrawn Claude-Mem config fields showing Provider openai-compatible, Preset custom with key in .env only, and Base URL ending in /v1",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "claude-mem-2",
              960,
              360,
              "Redrawn Claude-Mem Viewer Settings > Advanced panel showing read-only active endpoint URL and editable model gemini-3.8-flash (paid)",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "junie":
      return {
        illustrated: true,
        exampleModel: "gpt-6.3-astra",
        intro:
          "Configure JetBrains Junie CLI only (not the IDE plugin) for Chat Completions with `.junie/models/wanmo.json` and a full `/v1/chat/completions` `baseUrl`. Use a dedicated key in a disposable trusted project and check model pricing before paid calls.",
        install: {
          label: "Junie CLI custom LLM models",
          url: "https://junie.jetbrains.com/docs/custom-llm-models.html",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            ...photo(
              "junie-1",
              960,
              360,
              "Redrawn Junie CLI config fields showing apiType OpenAICompletion, apiKey literal ${WANMO_API_KEY}, and baseUrl ending in /v1/chat/completions",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "junie-2",
              960,
              360,
              "Redrawn Junie CLI model picker showing Custom tab, Profile ID custom:wanmo from the file stem, and paid model gpt-6.3-astra",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "openpencil":
      return {
        illustrated: true,
        exampleModel: "gpt-6.2-astra",
        intro:
          "Choose OpenAI-compatible with `Completions` (not `Responses`), a `/v1` Base URL, and a dedicated Wanmo key. Check pricing before paid calls and test only in a blank design.",
        install: {
          label: "OpenPencil models and providers docs",
          url: "https://openpencil.dev/user-guide/models-and-providers",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "openpencil-1",
              960,
              360,
              "Redrawn OpenPencil OpenAI-compatible fields showing Completions selected, Base URL ending in /v1, and a masked API key",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "openpencil-2",
              960,
              360,
              "Redrawn OpenPencil Assignments fields showing example Model ID gpt-6.2-astra, Design agent assigned for chat, and Review and Vision left separate",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "hammerai":
      return {
        illustrated: true,
        exampleModel: "gemini-3.8-flash",
        intro:
          "Choose `Proxy` at the bottom of the right-panel `LLM` dropdown with a `/v1` Proxy URL and dedicated Wanmo key. Prompts and chat history are sent remotely, so check pricing and test in a new non-private chat.",
        install: {
          label: "HammerAI Proxy docs",
          url: "https://www.hammerai.com/docs/models-proxy",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "hammerai-1",
              960,
              360,
              "Redrawn HammerAI Settings fields showing LLM set to Proxy, Proxy URL ending in /v1, and a masked Proxy API Key",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "hammerai-2",
              960,
              360,
              "Redrawn HammerAI Settings fields showing Proxy Model set to example ID gemini-3.8-flash, optional context length left blank, and prompts noted as sent remotely",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "openhands":
      return {
        illustrated: true,
        exampleModel: "gpt-6.2-astra",
        intro:
          "Connect the OpenHands local web UI only to Wanmo via OpenAI Chat Completions in a new disposable empty workspace. Calls can incur charges. Check model pricing before testing.",
        install: {
          label: "OpenHands documentation",
          url: "https://docs.openhands.dev/openhands/usage/llms/local-llms",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "openhands-1",
              960,
              360,
              "Redrawn OpenHands local web UI Settings > LLM advanced panel showing Base URL set to an address ending in /v1 and a masked API Key field.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "openhands-2",
              960,
              360,
              "Redrawn OpenHands local web UI panel showing Advanced turned on, Custom Model set to example openai/gpt-6.2-astra, and a masked API Key.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "zcode":
      return {
        illustrated: true,
        exampleModel: "gpt-6.2-sol",
        intro:
          "Configure a blank ZCode Agent desktop project with OpenAI Chat Completions. Check Wanmo costs before testing a model or sending any prompt.",
        install: {
          label: "ZCode desktop Model settings",
          url: "https://zcode.z.ai/en/docs/configuration",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "zcode-1",
              960,
              360,
              "Redrawn ZCode custom provider settings panel showing Name set to Wanmo, Base URL ending in /v1 only, API format set to Chat Completions, and a masked API key.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "zcode-2",
              960,
              360,
              "Redrawn ZCode model settings panel showing Model ID set to example gpt-6.2-sol, the enable switch turned on, and Test model.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "portkey":
      return {
        illustrated: true,
        exampleModel: "gemini-3.8-flash",
        intro:
          "Connect Portkey AI Gateway in Strata Cloud Manager to Wanmo for OpenAI Chat Completions. Requires Add Provider permission, approval, and separate keys. Test calls can incur cost.",
        install: {
          label: "Portkey AI Gateway documentation",
          url: "https://portkey.ai/docs/aigw/integrations/llms/byollm",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "portkey-1",
              960,
              360,
              "Provider form showing OpenAI, Custom Host ending in /v1, masked Authorization, and Name set to wanmo.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "portkey-2",
              960,
              360,
              "Gateway request panel showing method POST, endpoint https://aigw.portkey.ai/v1/chat/completions, masked gateway Authorization, and model @wanmo/gemini-3.8-flash.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "msty-go":
      return {
        illustrated: true,
        exampleModel: "gpt-6.2-sol",
        intro:
          "Confirm Wanmo pricing, balance, and cost limits before changing settings or making calls. Only proceed if Msty Go offers an editable Base URL and an OpenAI-compatible Chat Completions Type, not Responses only.",
        install: {
          label: "Msty Go documentation and official screenshot",
          url: "https://docs.msty.ai/go/model-providers",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "msty-go-1",
              960,
              360,
              "Redrawn Msty Go desktop New Provider panel under Model Providers showing a Type field set to an OpenAI-compatible Chat Completions option, Name set to Wanmo, an editable Base URL field ending in /v1, and a masked API Key field.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "msty-go-2",
              960,
              360,
              "Redrawn Msty Go desktop New Provider panel showing Custom Models with model ID gpt-6.2-sol added, Default context window set to Auto, Default reserved output set to Auto, and the final Add button.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "openfic":
      return {
        illustrated: true,
        exampleModel: "claude-sonnet-5-5",
        intro:
          "Use the English OpenFic UI on a trusted instance to connect to Wanmo via OpenAI Chat Completions for fiction drafting. Confirm cost before any API calls. Example model `claude-sonnet-5-5` is paid, not a default.",
        install: {
          label: "OpenFic documentation",
          url: "https://github.com/syrizelink/OpenFic",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "openfic-1",
              960,
              360,
              "Redrawn OpenFic new provider connection panel showing Provider Type set to OpenAI Compatible, Name set to Wanmo, Service URL ending at /v1 only, and a masked API Key field.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "openfic-2",
              960,
              360,
              "Redrawn OpenFic new model panel showing Model Name set to Draft, Task Type set to Language Model (LLM), Provider set to Wanmo, and Model set to claude-sonnet-5-5.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "tauritavern":
      return {
        illustrated: true,
        exampleModel: "claude-haiku-5-5",
        intro:
          "Connect TauriTavern's English UI to Wanmo via OpenAI Chat Completions. Every request uses your paid Wanmo balance, so check costs before sending any call. Use a dedicated API key, and never paste it into chat.",
        install: {
          label: "TauriTavern official documentation",
          url: "https://github.com/Darkatse/TauriTavern",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "tauritavern-1",
              960,
              360,
              "Redrawn TauriTavern API Connections panel showing Chat Completion Source set to Custom (OpenAI-compatible), Custom Endpoint (Base URL), and a masked Custom API Key field.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "tauritavern-2",
              960,
              360,
              "Redrawn TauriTavern API Connections panel showing Enter a Model ID set to claude-haiku-5-5, Connect, and Test Message.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "airi":
      return {
        illustrated: true,
        exampleModel: "gpt-6.2-sol",
        intro:
          "Connect AIRI text companion chat to Wanmo with OpenAI Compatible and Chat Completions. Check API costs first because automatic validation may cost. Leave speech settings alone.",
        install: {
          label: "AIRI official documentation",
          url: "https://airi.moeru.ai/docs/en/docs/manual/config/providers/consciousness/openai",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "airi-1",
              960,
              360,
              "Redrawn AIRI chat provider settings panel for OpenAI Compatible, showing Chat Completions selected, the Base URL field stopping at /v1 with no endpoint suffix, and a masked API Key field.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "airi-2",
              960,
              360,
              "Redrawn AIRI Consciousness settings panel showing OpenAI Compatible selected as the provider and gpt-6.2-sol selected as the model.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "vibe-tavern":
      return {
        illustrated: true,
        exampleModel: "claude-haiku-5-5",
        intro:
          "Use Vibe Tavern's English local-first UI with Wanmo for OpenAI-compatible chat. Store a dedicated API Key in a trusted backend. Check pricing before paid calls or `Test Connection`.",
        install: {
          label: "Vibe Tavern documentation",
          url: "https://github.com/Noineri/vibe_tavern",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "vibe-tavern-1",
              960,
              360,
              "Redrawn Vibe Tavern Provider Settings panel showing Profile Name set to Wanmo, Provider Preset set to Custom, Custom Endpoint (optional) under Connection Settings, and a masked API Key field.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "vibe-tavern-2",
              960,
              360,
              "Redrawn Vibe Tavern Provider Settings panel showing Model set to claude-haiku-5-5, the Refresh Models button, and the Set Active button.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "yumina":
      return {
        illustrated: true,
        exampleModel: "claude-sonnet-5-5",
        intro:
          "Connect unprotected Yumina worlds to Wanmo via OpenAI Chat Completions. Proceed only if approved to store a new key with Yumina. Check model pricing and background recaps first; avoid private material.",
        install: {
          label: "Yumina documentation",
          url: "https://docs.yumina.io/help/how-do-i-use-my-own-api-key",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "yumina-1",
              960,
              360,
              "Yumina Private Key settings showing the Custom (OpenAI-compatible) source, the Wanmo profile, Base URL stopping at /v1, and a masked API key.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "yumina-2",
              960,
              360,
              "Yumina Private Key settings showing Connect, the claude-sonnet-5-5 model selection, and Set active.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "read-frog":
      return {
        illustrated: true,
        exampleModel: "gpt-4o-mini",
        intro:
          "Connect Read Frog 1.70.0 to Wanmo with a custom OpenAI-compatible provider and a /v1 Base URL. Check model pricing before running Test connection, and keep API keys out of exported configs.",
        install: {
          label: "Read Frog OpenAI-compatible providers docs",
          url: "https://www.readfrog.app/en/docs/providers/openai-compatible-providers",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "read-frog-1",
              960,
              360,
              "Diagram of Read Frog Options API Providers form showing Provider Type OpenAI-compatible, Base URL stopping at /v1, and a masked API Key field.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "read-frog-2",
              960,
              360,
              "Diagram of Read Frog provider test controls showing Model ID gpt-4o-mini and the Test connection action.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "immersive-translate":
      return {
        illustrated: true,
        exampleModel: "gpt-4o-mini",
        intro:
          "Immersive Translate expects the full /v1/chat/completions URL under More Settings, not a bare /v1 base URL. Check model pricing and lower requests per second before translating long pages or e-books.",
        install: {
          label: "Immersive Translate OpenAI service docs",
          url: "https://immersivetranslate.com/en/docs/services/openai/",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "immersive-translate-1",
              960,
              360,
              "Diagram of Immersive Translate OpenAI More Settings showing Service OpenAI, Custom API URL ending in /v1/chat/completions, and a masked API Key field.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "immersive-translate-2",
              960,
              360,
              "Diagram of Immersive Translate model and rate limit settings showing Custom Model gpt-4o-mini and Max Req / Sec lowered to 5.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "onyx":
      return {
        illustrated: true,
        exampleModel: "gpt-6.2-sol",
        intro:
          "Use Onyx's built-in OpenAI-Compatible card under Admin Panel > Language Models > Self-hosted & Custom. Clicking Connect runs a live test request against one selected model, so check pricing first.",
        install: {
          label: "Onyx custom inference provider docs",
          url: "https://docs.onyx.app/admins/ai_models/custom_inference_provider",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "onyx-1",
              960,
              360,
              "Diagram of Onyx Admin OpenAI-Compatible modal showing Display Name Wanmo, API Base URL stopping at /v1, and a masked API Key field.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "onyx-2",
              960,
              360,
              "Diagram of Onyx model selection panel showing Visible Model gpt-6.2-sol and Refresh models / Connect action.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "astrbot":
      return {
        illustrated: true,
        exampleModel: "claude-haiku-5-5",
        intro:
          "AstrBot's openai_chat_completion adapter uses AsyncOpenAI(base_url=...) and calls models.list() when fetching models. Use a /v1 base URL, check pricing before testing, and keep bot channels scoped while validating.",
        install: {
          label: "AstrBot model configuration docs",
          url: "https://docs.astrbot.app/en/config/model-config.html",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "astrbot-1",
              960,
              360,
              "Diagram of AstrBot Providers OpenAI Compatible form showing Provider ID wanmo, API Base URL stopping at /v1, and a masked API Key field.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "astrbot-2",
              960,
              360,
              "Diagram of AstrBot Config AI Model selection showing Chat Model claude-haiku-5-5 and Endpoint Chat Completion.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "qwenpaw":
      return {
        illustrated: true,
        exampleModel: "deepseek-v4-pro",
        intro:
          "QwenPaw's OpenAI provider calls AsyncOpenAI(base_url=...), models.list(), and chat.completions.create(...) for chat tests. Check pricing first because running a chat model connectivity check sends a billable request.",
        install: {
          label: "QwenPaw OpenAI provider source",
          url: "https://github.com/agentscope-ai/QwenPaw/blob/4b3076824cf167e61d5479faaca211f8e750fd55/src/qwenpaw/providers/openai_provider.py",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "qwenpaw-1",
              960,
              360,
              "Diagram of QwenPaw Settings Models panel showing Provider Custom OpenAI, base_url stopping at /v1, and a masked api_key field.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "qwenpaw-2",
              960,
              360,
              "Diagram of QwenPaw active chat model settings showing chat_model deepseek-v4-pro and Endpoint Chat Completions.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "kiss-translator":
      return {
        illustrated: true,
        exampleModel: "gpt-4o-mini",
        intro:
          "KISS Translator v2.2.9+ disables legacy Request/Response Hook scripts for Chrome MV3 compliance. Use the official openai-compatible-bundle plugin (chat-completions service) with a /v1 baseUrl and secret apiKey.",
        install: {
          label: "KISS Translator openai-compatible-bundle plugin",
          url: "https://github.com/fishjar/kiss-translator-plugins/blob/0f3b577f2e81b7654a72358504a5ac9b34e97914/plugins/openai-compatible-bundle/README.en.md",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "kiss-translator-1",
              960,
              360,
              "Diagram of KISS Translator openai-compatible-bundle instance showing Service chat-completions, baseUrl stopping at /v1, and a masked apiKey field.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "kiss-translator-2",
              960,
              360,
              "Diagram of KISS Translator instance settings showing model gpt-4o-mini and enabled Capabilities translate / chat.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "agent-zero":
      return {
        illustrated: true,
        exampleModel: "claude-sonnet-5-5",
        intro:
          "Agent Zero ships a built-in other (Other OpenAI compatible) entry using litellm_provider: openai and a0_api_mode: chat. Keep your dedicated key in dotenv (never in YAML), and test in a disposable workspace.",
        install: {
          label: "Agent Zero model_providers.yaml source",
          url: "https://github.com/agent0ai/agent-zero/blob/a6e41ca5330af21371f15fc62798f09f0393eedb/conf/model_providers.yaml",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "agent-zero-1",
              960,
              360,
              "Diagram of Agent Zero Settings Model Provider panel showing Provider Other OpenAI compatible, API Base stopping at /v1, and a masked dotenv API Key field.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "agent-zero-2",
              960,
              360,
              "Diagram of Agent Zero chat model settings showing Model ID claude-sonnet-5-5 and API Mode chat.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "deeptutor":
      return {
        illustrated: true,
        exampleModel: "gpt-5.4-mini",
        intro:
          "DeepTutor supports a custom OpenAI-compatible provider via deeptutor init, .env, or its Web UI. For non-OpenAI hosts, DeepTutor routes Chat Completions by default; you can also pin wire_api to chat_completions explicitly.",
        install: {
          label: "DeepTutor OpenAI-compatible provider source",
          url: "https://github.com/HKUDS/DeepTutor/blob/37d9d984683e014a17c01751baf391dbe2933eec/deeptutor/services/llm/provider_core/openai_compat_provider.py",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "deeptutor-1",
              960,
              360,
              "Diagram of DeepTutor Custom LLM Config showing LLM_BINDING custom, LLM_HOST stopping at /v1, and a masked LLM_API_KEY field.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "deeptutor-2",
              960,
              360,
              "Diagram of DeepTutor model and wire settings showing LLM_MODEL gpt-5.4-mini and wire_api chat_completions.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "mantella":
      return {
        illustrated: true,
        exampleModel: "claude-haiku-5-5",
        intro:
          "Mantella uses AsyncOpenAI with a freely editable LLM Service field in its local Web UI (http://localhost:4999/ui). Store your dedicated Wanmo key in GPT_SECRET_KEY.txt, and check pricing plus max_tokens before long play sessions.",
        install: {
          label: "Mantella LLM definitions source",
          url: "https://github.com/art-from-the-machine/Mantella/blob/c0c1ae6db01f3c2a14dbab8ec5c3e6419e4f6bac/src/config/definitions/llm_definitions.py",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "mantella-1",
              960,
              360,
              "Diagram of Mantella Web UI Large Language Model tab showing LLM Service stopping at /v1 alongside the separate local GPT_SECRET_KEY.txt file reference (API keys are edited in the local file, not in the Web UI).",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "mantella-2",
              960,
              360,
              "Diagram of Mantella model and parameter settings showing Model claude-haiku-5-5 and max_tokens 250.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "aiderdesk":
      return {
        illustrated: true,
        exampleModel: "claude-opus-5-5",
        intro:
          "Set up an `OpenAI Compatible` profile with `Provider ID (prefix)` set to `wanmo`, a `/v1` Base URL, and a dedicated Wanmo key while leaving TLS verification intact. Check pricing before paid calls and test in a disposable project.",
        install: {
          label: "AiderDesk providers docs",
          url: "https://github.com/magiksoft/aider-desk/blob/364fc2243fc58990aef3b96c1bba98a8e0244094/docs-site/docs/configuration/providers.md",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "aiderdesk-1",
              960,
              360,
              "Redrawn AiderDesk Edit Provider fields showing Profile Name Wanmo, Provider ID wanmo, Base URL ending in /v1, and a masked API Key",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "aiderdesk-2",
              960,
              360,
              "Redrawn AiderDesk Model Library fields showing bare Model ID claude-opus-5-5, selector ID wanmo/claude-opus-5-5, and certificate verification kept enabled",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "pi-roam":
      return {
        illustrated: true,
        exampleModel: "gpt-4o-mini",
        intro:
          "Pi Roam alpha build `202612211633` (SHA `dadd95045c6902b9c05c4f19a0e35bd7c788c553`), not Pi CLI. Platforms: native macOS desktop app, headless Linux/Windows servers, and mobile browser or PWA (no native iOS/Android app yet); Radius is optional. Evidence is limited to pinned official docs and source code using synthetic examples—no live paid calls, secrets, or installs were run.",
        install: {
          label: "Pi Roam downloads",
          url: "https://pi.dev/download",
        },
        steps: [
          steps[0],
          {
            ...steps[1],
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "pi-roam-1",
              960,
              360,
              "Illustration of the Pi Roam Compatible endpoint creation form showing Address stopping at /v1, API set to openai-completions, a masked API key field, and the Continue, Signed in, and Make flow.",
            ),
          },
          {
            ...steps[2],
            ...photo(
              "pi-roam-2",
              960,
              360,
              "Illustration of the Pi Roam Add model form showing required Id set to gpt-4o-mini (paid example), API set to The endpoint's to inherit the route and keep the key, and optional Context / Max output noting Pi Roam client defaults of 128000 / 16384.",
            ),
          },
          steps[3],
        ],
        issues,
        verification: guide.verification,
      };
    case "hermes":
      return {
        illustrated: true,
        exampleModel: "gpt-5.4-mini",
        intro:
          "Connect Hermes Agent (Nous Research, pinned upstream source `main @ c080d349`) to Wanmo with `model.provider: custom` and a `/v1` `base_url` (OpenAI Chat Completions default). Hermes supports Linux, macOS, WSL2, and native Windows PowerShell (`%LOCALAPPDATA%\\hermes`). Pinned-source verified only; no live paid run or release-tag match is claimed.",
        install: {
          label: "Hermes Agent repository (c080d349)",
          url: "https://github.com/NousResearch/hermes-agent/tree/c080d3496615cbee89c848b52b0157eb52354ed4",
        },
        steps: [
          {
            title: "Install Hermes Agent",
            body: "Open the pinned repository's install instructions and download the installer script for your platform (`scripts/install.sh` on Linux, macOS, or WSL2; `scripts/install.ps1` on native Windows under `%LOCALAPPDATA%\\hermes`). Inspect the script before running it locally instead of piping a remote script straight into a shell.",
          },
          {
            title: "Point a custom provider at Wanmo",
            body: "Run `hermes model` and select the custom OpenAI-compatible endpoint, or write `~/.hermes/config.yaml` directly. Stop `model.base_url` at `/v1`—do not append `/chat/completions`. Keep secrets out of `config.yaml` by storing your dedicated Wanmo key in `~/.hermes/.env` (the wizard saves an endpoint-specific variable and references it as `${VAR}` in `config.yaml`).",
            code: {
              lang: "yaml",
              value: `# ~/.hermes/config.yaml (no secret values here)
model:
  provider: "custom"
  base_url: "${env.apiUrl}/v1"
  default: "YOUR_MODEL_ID"`,
            },
            ...photo(
              "hermes-1",
              960,
              360,
              "Illustration of Hermes Agent config.yaml fields showing model.provider set to custom, model.base_url ending in /v1, and a masked API key stored in .env.",
            ),
          },
          {
            title: "Store your key and pick a model",
            body: "Prompt for your dedicated Wanmo key in a fresh terminal or save it in `~/.hermes/.env` as `OPENAI_API_KEY` for manual config (`key_env` is supported for a custom variable name). `gpt-5.4-mini` is a paid example present in the public Wanmo catalog—not an automatic default. Check pricing before running `hermes model`, because it probes `/models` to verify the endpoint and detect context length.",
            osCode: promptForKey("OPENAI_API_KEY"),
            ...photo(
              "hermes-2",
              960,
              360,
              "Illustration of Hermes Agent model and launch summary showing example model.default gpt-5.4-mini and the hermes --tui command.",
            ),
          },
          {
            title: "Launch and verify in Usage Logs",
            body: "Run `hermes --tui` in a trusted disposable folder and send one short prompt. Confirm the matching model ID, endpoint, and charge in your Wanmo Usage Logs. This guide is verified against pinned upstream source only; live paid calls were not run.",
            code: { lang: "bash", value: "hermes --tui" },
          },
        ],
        issues: [
          "Always end `model.base_url` at `/v1`. Adding `/chat/completions` or leaving a stale `OPENAI_BASE_URL` pointing at another host causes 404 or authentication errors.",
          "If Hermes cannot detect a model's context length from `/models`, it falls back to its built-in default; set `model.context_length` in `config.yaml` explicitly if needed.",
          "To switch back, run `hermes model` to select another provider or revert `model.provider` and `model.base_url` in `~/.hermes/config.yaml`, and remove the Wanmo key from `~/.hermes/.env`.",
        ],
        verification: {
          version: "main @ c080d349",
          reviewed: "2026-12-23",
          sources: [
            {
              label: "Hermes Agent README (c080d349)",
              url: "https://github.com/NousResearch/hermes-agent/blob/c080d3496615cbee89c848b52b0157eb52354ed4/README.md",
            },
            {
              label: "Hermes Agent cli-config.yaml.example (c080d349)",
              url: "https://github.com/NousResearch/hermes-agent/blob/c080d3496615cbee89c848b52b0157eb52354ed4/cli-config.yaml.example",
            },
            {
              label: "Hermes Agent custom endpoint wizard source (c080d349)",
              url: "https://github.com/NousResearch/hermes-agent/blob/c080d3496615cbee89c848b52b0157eb52354ed4/hermes_cli/model_setup_flows_custom.py",
            },
          ],
        },
      };
    case "kilo-code":
      return {
        illustrated: true,
        exampleModel: "gpt-5.4-mini",
        intro:
          "Add Wanmo to Kilo Code (pinned upstream source `main @ c1579eca`) in VS Code using `Settings` → `Providers` → `Custom provider` with `Provider API` set to `OpenAI Compatible` and a `/v1` `Base URL`. Entering a URL and key triggers automatic `/v1/models` discovery. Docs-verified only; no live paid call or release-tag match is claimed.",
        install: {
          label: "Kilo Code OpenAI-compatible docs (c1579eca)",
          url: "https://github.com/Kilo-Org/kilocode/blob/c1579eca6567aad781bccd45eb9ecdb83b0eb9cc/packages/kilo-docs/pages/ai-providers/openai-compatible.md",
        },
        steps: [
          {
            title: "Open Providers and click Custom provider",
            body: "Install Kilo Code in VS Code, click the Kilo Code sidebar icon, open `Settings` (gear icon), switch to the `Providers` tab, scroll to the bottom, and click `Custom provider`.",
          },
          {
            title: "Fill the Custom provider dialog",
            body: "Set `Provider ID` to `wanmo`, `Display name` to `Wanmo`, `Provider API` to `OpenAI Compatible` (Chat Completions), `Base URL` to the `/v1` address below, and paste a dedicated Wanmo key into `API key`. Do not append `/chat/completions`; Kilo appends the path automatically.",
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "kilo-code-1",
              960,
              360,
              "Illustration of Kilo Code Providers Custom provider dialog showing Provider API OpenAI Compatible, Base URL ending in /v1, and a masked API key field.",
            ),
          },
          {
            title: "Fetch or add a model and click Submit",
            body: "Once the URL and key are entered, Kilo queries `/v1/models` (or click `Fetch models` to retry). Pick a model from the list or enter an exact ID manually. `gpt-5.4-mini` is a paid example from the public catalog—not an automatic default. Check pricing before clicking `Submit` and sending a prompt. For the CLI, define the provider in `~/.config/kilo/kilo.json` with `npm: \"@ai-sdk/openai-compatible\"` and `env: [\"WANMO_API_KEY\"]`.",
            ...photo(
              "kilo-code-2",
              960,
              360,
              "Illustration of Kilo Code model selection showing Provider ID wanmo and example model gpt-5.4-mini with Fetch models.",
            ),
          },
          {
            title: "Run one prompt and check Usage Logs",
            body: "Open a test task in a disposable folder, select `wanmo/<model-id>` from the model picker, and send a short message. Confirm the matching request and cost in your Wanmo Usage Logs. Verification boundary: pinned official docs only, not an installed-client run.",
          },
        ],
        issues: [
          "Do not put `/chat/completions` in `Base URL`; Kilo Code docs warn that full endpoint URLs produce a duplicated path.",
          "In CLI `kilo.json`, set `limit.context` and `limit.output` on custom models—omitting them defaults to `0` and restricts context management.",
          "To switch back, pick another provider in the model dropdown or delete the `wanmo` entry under `Settings` → `Providers` (and revoke its dedicated key if unused).",
        ],
        verification: {
          version: "main @ c1579eca",
          reviewed: "2026-12-23",
          sources: [
            {
              label: "Kilo Code OpenAI-compatible docs (c1579eca)",
              url: "https://github.com/Kilo-Org/kilocode/blob/c1579eca6567aad781bccd45eb9ecdb83b0eb9cc/packages/kilo-docs/pages/ai-providers/openai-compatible.md",
            },
          ],
        },
      };
    case "goose":
      return {
        illustrated: true,
        exampleModel: "gpt-5.4-mini",
        intro:
          "Connect goose (Desktop or CLI, pinned upstream source `main @ 2c15ebd0`) to Wanmo. Note the distinct URL rules: `custom_providers/*.json` / OpenAI-compatible custom definitions take the full `/v1/chat/completions` path (in Desktop's form, use `API URL` for the full endpoint and leave `API Base Path (optional)` empty—or set `API URL` to the host and `API Base Path (optional)` to `v1/chat/completions`). The built-in OpenAI provider splits `OPENAI_HOST` (root only) and `OPENAI_BASE_PATH` (`v1/chat/completions`). Docs- and source-verified only; no live paid test or release-tag match is claimed.",
        install: {
          label: "goose providers docs (2c15ebd0)",
          url: "https://github.com/aaif-goose/goose/blob/2c15ebd09365436b0e81a1d482f0e9bfef1708f8/documentation/docs/getting-started/providers.md",
        },
        steps: [
          {
            title: "Desktop: open Add Custom Provider",
            body: "Open the sidebar in goose Desktop, click `Settings`, open the `Models` tab, click `Configure providers`, then click `Add Custom Provider` at the bottom. On the CLI, run `goose configure` and choose `Custom Providers` → `Add A Custom Provider`.",
            code: { lang: "bash", value: "goose configure" },
          },
          {
            title: "Enter the custom provider details",
            body: "Select `OpenAI Compatible` as `Provider Type`, set a `Display Name` (for example `Wanmo`), enter the full `API URL` below (leaving `API Base Path (optional)` blank so `/v1/chat/completions` is not doubled), add `Available Models (comma-separated)` (exact Wanmo IDs), leave streaming enabled, and paste your dedicated Wanmo key (stored in your system keychain, or `secrets.yaml` if keyring is unavailable). Click `Create Provider`. `gpt-5.4-mini` is a paid example—check pricing first.",
            code: { lang: "text", value: `${env.apiUrl}/v1/chat/completions` },
            ...photo(
              "goose-1",
              960,
              360,
              "Illustration of goose Desktop Add Custom Provider form showing Provider Type OpenAI Compatible, API URL ending in /v1/chat/completions, and a masked API Key stored in keychain.",
            ),
          },
          {
            title: "Alternative: built-in OpenAI environment variables",
            body: "If you use goose's built-in OpenAI provider instead of a custom provider, keep `OPENAI_HOST` at the bare origin with no path and put `v1/chat/completions` in `OPENAI_BASE_PATH`. Never put `/v1` in both. Prompt for `OPENAI_API_KEY` securely in the same shell; never place keys inside `config.yaml`.",
            osCode: {
              windows: {
                lang: "powershell",
                value: `$env:OPENAI_HOST = "${env.apiUrl}"
$env:OPENAI_BASE_PATH = "v1/chat/completions"
$env:OPENAI_API_KEY = [System.Net.NetworkCredential]::new("", (Read-Host "Wanmo API key" -AsSecureString)).Password`,
              },
              macos: {
                lang: "bash",
                value: `export OPENAI_HOST="${env.apiUrl}"
export OPENAI_BASE_PATH="v1/chat/completions"
printf 'Wanmo API key: '; read -rs OPENAI_API_KEY && export OPENAI_API_KEY && echo`,
              },
              linux: {
                lang: "bash",
                value: `export OPENAI_HOST="${env.apiUrl}"
export OPENAI_BASE_PATH="v1/chat/completions"
printf 'Wanmo API key: '; read -rs OPENAI_API_KEY && export OPENAI_API_KEY && echo`,
              },
            },
            ...photo(
              "goose-2",
              960,
              360,
              "Illustration of goose built-in OpenAI environment variables showing OPENAI_HOST without a path and OPENAI_BASE_PATH set to v1/chat/completions.",
            ),
          },
          {
            title: "Send one test turn and check Usage Logs",
            body: "Start a new session in a disposable workspace, select your Wanmo model, and send a short prompt. Confirm the matching model ID, endpoint, and charge in your Wanmo Usage Logs. Test tool calls separately. Verified from pinned official docs and Desktop form source only.",
          },
        ],
        issues: [
          "Do not put `/v1` in `OPENAI_HOST` when `OPENAI_BASE_PATH` is `v1/chat/completions`; goose joins them and a doubled `/v1` returns 404. Likewise, do not set `API Base Path (optional)` when `API URL` already ends in `/v1/chat/completions`.",
          "goose ignores provider API keys written in `config.yaml`—store them in the keychain (via the UI), `secrets.yaml`, or process environment variables.",
          "To switch back, select another provider under `Settings` → `Models` or remove the JSON file in `~/.config/goose/custom_providers/` (`%APPDATA%\\Block\\goose\\config\\custom_providers\\` on Windows), and unset `OPENAI_HOST`/`OPENAI_BASE_PATH`.",
        ],
        verification: {
          version: "main @ 2c15ebd0",
          reviewed: "2026-12-23",
          sources: [
            {
              label: "goose providers.md (2c15ebd0)",
              url: "https://github.com/aaif-goose/goose/blob/2c15ebd09365436b0e81a1d482f0e9bfef1708f8/documentation/docs/getting-started/providers.md",
            },
            {
              label: "goose Desktop CustomProviderForm.tsx (2c15ebd0)",
              url: "https://github.com/aaif-goose/goose/blob/2c15ebd09365436b0e81a1d482f0e9bfef1708f8/ui/desktop/src/components/settings/providers/modal/subcomponents/forms/CustomProviderForm.tsx",
            },
          ],
        },
      };
    case "zed":
      return {
        illustrated: true,
        exampleModel: "gpt-5.4-mini",
        intro:
          "Configure Zed (pinned upstream source `main @ f8d55a03`) so the built-in Zed Agent, Git commit generation, and thread summaries use Wanmo as an OpenAI-compatible provider. Save keys in the system keychain or `<PROVIDER_ID>_API_KEY`, never in `settings.json`. External Agents, Terminal Threads, and Edit Prediction are configured separately. Docs-verified only; no release-tag match is claimed.",
        install: {
          label: "Zed Use API Access docs (f8d55a03)",
          url: "https://github.com/zed-industries/zed/blob/f8d55a03a6e2e625a8e26b69aee45035e07a6e0f/docs/src/ai/use-api-access.md#openai-compatible",
        },
        steps: [
          {
            title: "Open Agent Settings",
            body: "Open Zed's command palette (`Cmd+Shift+P` on macOS, `Ctrl+Shift+P` on Linux/Windows) and run `agent: open settings` to open `Settings` → `AI` → `LLM Providers`.",
          },
          {
            title: "Add an OpenAI-compatible provider",
            body: "Click `Add Provider`, choose the OpenAI-compatible option, enter a provider ID/name (for example `wanmo`), set the API URL to the `/v1` base URL below, enter a model ID and context window (`max_tokens`), and enter your dedicated Wanmo API key. Keys saved through the UI are stored in your system keychain. Alternatively, export `WANMO_API_KEY` (non-empty env vars override the keychain).",
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "zed-1",
              960,
              360,
              "Illustration of Zed Settings AI LLM Providers form showing provider type OpenAI-compatible, api_url ending in /v1, and a masked API key stored in the system keychain.",
            ),
          },
          {
            title: "Review settings.json model entry",
            body: "Zed writes the non-secret provider definition under `language_models.openai_compatible`. By default, `chat_completions` is `true`, `tools` is `true`, and `images` is `false`. `gpt-5.4-mini` is a paid example from the public Wanmo catalog—not an automatic default. Check pricing and set `max_tokens` to match the model's real context window; omit `api_key` from `settings.json`.",
            code: {
              lang: "json",
              value: `{
  "language_models": {
    "openai_compatible": {
      "wanmo": {
        "api_url": "${env.apiUrl}/v1",
        "available_models": [
          {
            "name": "YOUR_MODEL_ID",
            "display_name": "Wanmo Example",
            "max_tokens": 128000
          }
        ]
      }
    }
  }
}`,
            },
            ...photo(
              "zed-2",
              960,
              360,
              "Illustration of Zed settings.json available_models fields showing example name gpt-5.4-mini and chat_completions true with tools enabled.",
            ),
          },
          {
            title: "Test in the Agent Panel and check Usage Logs",
            body: "Open the Agent Panel, select your `wanmo` model, and send a short prompt in a disposable project. Confirm the matching model ID, endpoint, and charge in your Wanmo Usage Logs. Verification boundary: pinned official docs only; no live paid run is claimed.",
          },
        ],
        issues: [
          "Non-empty environment variables named `<PROVIDER_ID_UPPER_SNAKE>_API_KEY` (such as `WANMO_API_KEY`) override the key saved in the system keychain; unset them and restart Zed to stop using them.",
          "In remote SSH or dev-container projects, Zed still reads saved keys from your local keychain and local Zed process environment—not the remote host.",
          "To switch back, pick another provider in the Agent Panel model selector or remove `wanmo` from `Settings` → `AI` → `LLM Providers` and `settings.json`.",
        ],
        verification: {
          version: "main @ f8d55a03",
          reviewed: "2026-12-23",
          sources: [
            {
              label: "Zed LLM Providers docs (f8d55a03)",
              url: "https://github.com/zed-industries/zed/blob/f8d55a03a6e2e625a8e26b69aee45035e07a6e0f/docs/src/ai/llm-providers.md",
            },
            {
              label: "Zed Use API Access — OpenAI-compatible (f8d55a03)",
              url: "https://github.com/zed-industries/zed/blob/f8d55a03a6e2e625a8e26b69aee45035e07a6e0f/docs/src/ai/use-api-access.md#openai-compatible",
            },
          ],
        },
      };
    case "cline":
      return {
        illustrated: true,
        exampleModel: "gpt-5.4-mini",
        intro:
          "Connect Cline (pinned upstream docs `main @ 9989d143`) in VS Code to Wanmo using `API Provider`: `OpenAI Compatible` with a `/v1` `Base URL`. The official OpenAI Compatible guide documents Chat Completions-style settings without a Responses API option. Check pricing before running autonomous tasks. Docs-verified only; no live paid run or release-tag match is claimed.",
        install: {
          label: "Cline OpenAI Compatible docs (9989d143)",
          url: "https://github.com/cline/cline/blob/9989d14323e87ca176c90916100e9437751b9129/docs/provider-config/openai-compatible.mdx",
        },
        steps: [
          {
            title: "Open Cline settings",
            body: "Install the Cline extension in VS Code, open its panel from the sidebar, and click the gear icon to open API Configuration.",
          },
          {
            title: "Select OpenAI Compatible and enter connection values",
            body: "Under `API Provider`, choose `OpenAI Compatible`. Paste the `/v1` address below into `Base URL` (do not append `/chat/completions`), and paste a dedicated Wanmo key into `API Key`.",
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "cline-1",
              960,
              360,
              "Illustration of Cline Settings API Configuration showing API Provider OpenAI Compatible, Base URL ending in /v1, and a masked API Key field.",
            ),
          },
          {
            title: "Enter Model ID and review Model Configuration",
            body: "Enter an exact model ID in `Model`. `gpt-5.4-mini` is a paid example from the public catalog—not an automatic default. Under `Model Configuration`, review `Max Output Tokens`, `Context Window size`, `Image Support capabilities`, and `Computer Use` (listed in official docs for models with tool/function calling). Input/Output price fields are user-configured display values; actual charges appear in Wanmo.",
            ...photo(
              "cline-2",
              960,
              360,
              "Illustration of Cline model settings showing example Model gpt-5.4-mini and Protocol Chat Completions only.",
            ),
          },
          {
            title: "Verify one short task in Usage Logs",
            body: "Open a disposable project folder, send one short read-only prompt in Cline, and confirm the matching model ID, endpoint, and charge in your Wanmo Usage Logs. Verification boundary: pinned official docs only (monorepo implementation path was not re-read in this pass); live paid calls were not run.",
          },
        ],
        issues: [
          "No Responses API selector is documented on Cline's `OpenAI Compatible` page; configure this connection for `/v1/chat/completions`.",
          "Pick a model that supports native tool/function calling if you want Cline to run file edits and shell commands reliably, and keep approval prompts enabled while testing.",
          "To switch back, change `API Provider` in Cline settings (gear icon) and clear the saved API key.",
        ],
        verification: {
          version: "main @ 9989d143",
          reviewed: "2026-12-23",
          sources: [
            {
              label: "Cline OpenAI Compatible docs (9989d143)",
              url: "https://github.com/cline/cline/blob/9989d14323e87ca176c90916100e9437751b9129/docs/provider-config/openai-compatible.mdx",
            },
          ],
        },
      };
    case "agnai":
      return {
        illustrated: true,
        exampleModel: "gpt-4o-mini",
        intro:
          "Connect Agnai (Agnaistic, pinned upstream source `dev @ 739b1abf`) to Wanmo using `Presets` → `Providers` → `New` with `Request Format` set to `OpenAI Compat (Chat)` and a `/v1` `URL`. Note: the repository is active (not archived). On hosted `agnai.chat`, requests and your key pass through Agnai's server; self-host if you prefer keeping traffic on your own infrastructure. Source-verified only; no live paid call is claimed.",
        install: {
          label: "Agnai repository (739b1abf)",
          url: "https://github.com/agnaistic/agnai/tree/739b1abf9b8ae1c7d36f4e5aed74f81b36f73039",
        },
        steps: [
          {
            title: "Open Presets → Providers → New",
            body: "Open your chosen Agnai host (hosted `agnai.chat` or your own self-hosted instance), open `Presets`, switch to the `Providers` tab, and click `New` to open the `Create Provider` dialog.",
          },
          {
            title: "Fill the Create Provider form",
            body: "Enter a `Label` (for example `Wanmo`), paste the `/v1` address below into `URL`, paste a dedicated spend-capped Wanmo key into `API Key` (after saving, Agnai displays `Key is set`), and select `OpenAI Compat (Chat)` (`openai-chatv2`) under `Request Format`. Leave `Disable Auto-URL` off unless you need to override automatic path handling.",
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "agnai-1",
              960,
              360,
              "Illustration of Agnai Create Provider modal showing Request Format OpenAI Compat (Chat), URL ending in /v1, and a masked API Key showing Key is set.",
            ),
          },
          {
            title: "Check pricing and run Test Connection",
            body: "In your preset, choose the new provider under `Service` and pick a model ID (or enter it manually). `gpt-4o-mini` is a paid example from the public Wanmo catalog—not an automatic default. Check model pricing before clicking `Test Connection`, then save the provider.",
            ...photo(
              "agnai-2",
              960,
              360,
              "Illustration of Agnai connection check showing example Model ID gpt-4o-mini and the Test Connection button.",
            ),
          },
          {
            title: "Send one short chat turn and check Usage Logs",
            body: "Start a disposable character chat, send one short message, and confirm the matching model ID, endpoint, and charge in your Wanmo Usage Logs. Verification boundary: pinned upstream source only; live paid calls were not run.",
          },
        ],
        issues: [
          "On hosted `agnai.chat`, requests originate from the Agnai server rather than your browser, so your key is transmitted to and used by that host. Use a dedicated, spend-capped Wanmo key, or self-host Agnai if you require full infrastructure control.",
          "The older `OpenAI Compat (Chat - Legacy)` format (`openai-chat`) is superseded by `OpenAI Compat (Chat)` (`openai-chatv2`).",
          "To switch back, select another provider in your preset or open `Update Provider` and click `Delete` to remove the Wanmo entry (and revoke its dedicated key if unused).",
        ],
        verification: {
          version: "dev @ 739b1abf",
          reviewed: "2026-12-23",
          sources: [
            {
              label: "Agnai providers definitions (739b1abf)",
              url: "https://github.com/agnaistic/agnai/blob/739b1abf9b8ae1c7d36f4e5aed74f81b36f73039/common/providers.ts",
            },
            {
              label: "Agnai provider dialog source (739b1abf)",
              url: "https://github.com/agnaistic/agnai/blob/739b1abf9b8ae1c7d36f4e5aed74f81b36f73039/web/pages/Settings/Provider/Manage.tsx",
            },
            {
              label: "Agnai adapter labels (739b1abf)",
              url: "https://github.com/agnaistic/agnai/blob/739b1abf9b8ae1c7d36f4e5aed74f81b36f73039/common/adapters.ts",
            },
          ],
        },
      };
    case "amp":
      return {
        illustrated: true,
        exampleModel: "gpt-5.4-mini",
        intro:
          "Route Amp to Wanmo with a `Custom URL` connection under `Settings` → `Model Routing` (or `amp config model-providers`). Official docs state Custom URL connections are available on every tier (Enterprise workspace admins may forbid personal connections, and Enterprise pricing can deduct separate Amp credits for BYOK/gateway tokens, including cached tokens). Because Amp sends requests from its own servers, use a public HTTPS URL. Check pricing before running any connection test. Docs-verified only; no live paid run is claimed.",
        install: {
          label: "Amp Model Routing docs",
          url: "https://ampcode.com/docs/customize/model-routing",
        },
        steps: [
          {
            title: "Open Model Routing",
            body: "Go to `Settings` → `Model Routing` → `Add Provider` → `Custom URL`, or manage the same list from the terminal with the CLI command below.",
            code: { lang: "bash", value: "amp config model-providers" },
          },
          {
            title: "Choose the API format and matching Base URL",
            body: "For `chat-completions` (default) or `responses`, enter the `/v1` base URL. For `anthropic-messages`, omit `/v1` (Amp accepts a trailing `/v1` without doubling it and previews the final request URL as you type). Paste a dedicated Wanmo key. `gpt-5.4-mini` is a paid example from the public catalog—not an automatic default. Check both Wanmo model pricing and your Amp plan billing details before mapping exact models or running any test.",
            code: {
              lang: "text",
              value: `OpenAI-type route (chat-completions / responses): ${env.apiUrl}/v1
Anthropic-type route (anthropic-messages):        ${env.apiUrl}`,
            },
            ...photo(
              "amp-1",
              960,
              360,
              "Illustration of Amp Model Routing Custom URL fields showing API format chat-completions, Base URL ending in /v1, and Anthropic alternative without /v1.",
            ),
          },
          {
            title: "Check pricing, then optionally run Check Access",
            body: "Confirm model pricing in Wanmo (and check Amp `Billing` detail if you are on Enterprise) **before** clicking `Check Access` or running any CLI test. When model mapping is broad, `Check Access` and `amp config model-providers test <connection-id>` list models; when model mapping names exact models, **both send a billable one-token inference**. `amp config model-providers check-access --provider-model <provider/model>` also sends a short billable inference.",
            code: {
              lang: "bash",
              value: "amp config model-providers test <connection-id>",
            },
            ...photo(
              "amp-2",
              960,
              360,
              "Illustration of Amp connection check noting server-side routing and that Check Access or amp config model-providers test <id> may send a billable 1-token request when models are mapped exactly.",
            ),
          },
          {
            title: "Send one short thread and verify Usage Logs",
            body: "Start a new thread using a mapped model, send a short message, and confirm the matching model ID, endpoint, and charge in your Wanmo Usage Logs. Verification boundary: official docs only; no live paid call was run.",
          },
        ],
        issues: [
          "Amp sends model requests from Amp's own servers, not your computer. Only public HTTPS URLs work (localhost and private IPs fail). If your key uses IP allowlisting, add Amp's documented egress IPs.",
          "Enterprise pricing can charge separate Amp credits on tokens served through your own API keys and custom gateway connections (percentage of list price or per-token fee, including cached tokens). Personal connections apply to your own threads; workspace connections apply to all members, and Enterprise admins can forbid personal connections.",
          "To switch back, disable or remove the Custom URL connection in `Settings` → `Model Routing` so Amp returns to its default routing.",
        ],
        verification: {
          reviewed: "2026-12-23",
          sources: [
            {
              label: "Amp Model Routing docs",
              url: "https://ampcode.com/docs/customize/model-routing",
            },
          ],
        },
      };
    case "big-agi":
      return {
        illustrated: true,
        exampleModel: "gpt-4o-mini",
        intro:
          "Connect big-AGI (pinned upstream source `main @ 6ba6e59a`) to Wanmo as a custom OpenAI source. Trailing `/v1` is accepted and not doubled (`llmsApiUrl`). By default big-AGI proxies requests through its own server; toggle `Client-side fetch` only if you want direct browser requests and CORS is allowed. Source-verified only; no live paid call or release-tag match is claimed.",
        install: {
          label: "big-AGI repository (6ba6e59a)",
          url: "https://github.com/enricoros/big-AGI/tree/6ba6e59afc54116cb37e71dcc957b1b8fb80c4b7",
        },
        steps: [
          {
            title: "Open Models and add an OpenAI source",
            body: "Open big-AGI, click `Models`, add a model source, and pick `OpenAI`. Expand `Advanced` if the custom endpoint field is hidden.",
          },
          {
            title: "Enter the API Host and API Key",
            body: "Type or select the `/v1` URL below in the endpoint field (`Select or type endpoint...`), paste a dedicated Wanmo key into `API Key`, and optionally set `Custom Name` to `Wanmo`. Leave `Client-side fetch` off to route via the big-AGI server, or turn it on to send Requests/Responses/List Models directly from your browser.",
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "big-agi-1",
              960,
              360,
              "Illustration of big-AGI Models OpenAI Source form showing API Host ending in /v1, a masked API Key field, and the Client-side fetch toggle.",
            ),
          },
          {
            title: "Refresh models and pick a model",
            body: "Click the refresh/update models button to query `/v1/models` and populate the model list. `gpt-4o-mini` is a paid example from the public Wanmo catalog—not an automatic default. Check pricing before starting a chat.",
            ...photo(
              "big-agi-2",
              960,
              360,
              "Illustration of big-AGI model refresh showing example model gpt-4o-mini and the Refresh models action querying GET /v1/models.",
            ),
          },
          {
            title: "Send one short chat message and check Usage Logs",
            body: "Open a new chat with your selected Wanmo model, send a short message, and confirm the matching model ID, endpoint, and charge in your Wanmo Usage Logs. Verification boundary: pinned upstream source only; live paid calls were not run.",
          },
        ],
        issues: [
          "big-AGI automatically ignores leftover Helicone proxy hosts (`hconeai.com`) because the Helicone integration was removed in July 2026.",
          "With `Client-side fetch` off, requests pass through your big-AGI deployment's backend; with it on, your browser calls the endpoint directly (requires CORS support).",
          "To switch back, remove the custom OpenAI source in `Models` or select a different model source in the chat header (and revoke the dedicated key if unused).",
        ],
        verification: {
          version: "main @ 6ba6e59a",
          reviewed: "2026-12-23",
          sources: [
            {
              label: "big-AGI OpenAI vendor source (6ba6e59a)",
              url: "https://github.com/enricoros/big-AGI/blob/6ba6e59afc54116cb37e71dcc957b1b8fb80c4b7/src/modules/llms/vendors/openai/openai.vendor.ts",
            },
            {
              label: "big-AGI OpenAIServiceSetup UI source (6ba6e59a)",
              url: "https://github.com/enricoros/big-AGI/blob/6ba6e59afc54116cb37e71dcc957b1b8fb80c4b7/src/modules/llms/vendors/openai/OpenAIServiceSetup.tsx",
            },
            {
              label: "big-AGI llmsApiUrl helper (6ba6e59a)",
              url: "https://github.com/enricoros/big-AGI/blob/6ba6e59afc54116cb37e71dcc957b1b8fb80c4b7/src/modules/llms/shared/llm.isomorphic.ts",
            },
          ],
        },
      };
    case "dsh":
      return {
        illustrated: true,
        exampleModel: "gpt-4o-mini",
        intro:
          "Connect DeepSeek Harness Web UI (`deepseek-ai/deepseek-harness`, MIT license, developer preview — no stable GitHub release; pinned reference tag `dsh-v0.3.0-rc.2`) to Wanmo using `Custom model API` and a `/v1` `Base URL`. DSH Web (`~/.dsh`, `profiles/web`) is separate from DSH Desktop (`dsh-desktop`). Docs- and pinned-source-verified only; no live paid inference was run here.",
        install: {
          label: "DeepSeek Harness provider guide (dsh-v0.3.0-rc.2)",
          url: "https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/docs/user/guide/providers.md",
        },
        steps: [
          {
            title: "Start the DSH Web UI",
            body: "With Node.js `^24.22.3 || >=26.13.1`, start the Web UI locally (serves `http://127.0.0.1:3080` by default; pass `--no-open` to skip launching a browser). Open `Settings` → `Models` and click `Add model provider`.",
            code: { lang: "bash", value: "npx @deepseek-ai/dsh web" },
          },
          {
            title: "Add a Custom model API provider",
            body: "Switch the card to `Custom model API`. Enter a permanent lowercase `Provider ID` (for example `wanmo`), a display name, the `/v1` `Base URL` below, `API protocol` set to `OpenAI Chat Completions` (stored as `openai-completions`), and paste a dedicated Wanmo API key. The settings form masks saved values, and the local credential file (`$DSH_HOME/.credentials.yaml`) is sensitive—keep it out of shared folders and repositories.",
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "dsh-1",
              960,
              360,
              "Illustration of DSH Web Settings > Models > Custom model API showing Provider ID wanmo, API protocol OpenAI Chat Completions, Base URL ending in /v1, and a masked dedicated API key.",
            ),
          },
          {
            title: "Discover or enter a model and save",
            body: "Under `Models`, click `Fetch available models` (`GET {baseURL}/models` with Bearer auth) to open the searchable picker, or enter a model ID by hand if discovery fails or omits it. Click `Update list` and save. `gpt-4o-mini` is a paid example from the public Wanmo catalog—not an automatic default, and a catalog `GET` does not prove inference. Optional YAML edits live in `$DSH_HOME/profiles/web/cordis.patch.yml` (reference `apiKeyEnv: WANMO_API_KEY`; never put raw keys in YAML).",
            ...photo(
              "dsh-2",
              960,
              360,
              "Illustration of DSH Web model discovery showing Fetch available models (GET /v1/models), example paid model gpt-4o-mini, and Update list / Save provider actions.",
            ),
          },
          {
            title: "Send one optional test prompt and check Usage Logs",
            body: "Select your model in a disposable workspace and optionally send `Reply OK` (may incur charges). Confirm the matching model ID, time, and usage or charge in your Wanmo Usage Logs. DSH is MIT-licensed; Wanmo gateway access and API usage charges are separate.",
          },
        ],
        issues: [
          "Optional community TUI alternative: `ccch1mneyyy/dsh-TUI` `v0.21.3` (MIT, not an official DeepSeek product) provides a `/provider` wizard for `openai-completions` routes and stores credentials in a sensitive local file (`~/.dsh/.credentials.yaml`). Do not treat it as official DeepSeek software.",
          "DSH Web stores profiles under `$DSH_HOME/profiles/web` (default `~/.dsh`), separate from DSH Desktop's application-owned `harness/` directory.",
          "A `Provider ID` is permanent once created because saved sessions and credential references depend on it; to rename it, add a new provider and delete the old one. To switch back, select another model or delete the custom provider in `Settings` → `Models` and revoke the dedicated key if unused.",
        ],
        verification: {
          version: "dsh-v0.3.0-rc.2 (3c8592f5) · dsh-TUI v0.21.3 (6c1aaa8a)",
          reviewed: "2026-12-23",
          sources: [
            {
              label: "DeepSeek Harness provider guide (dsh-v0.3.0-rc.2)",
              url: "https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/docs/user/guide/providers.md",
            },
            {
              label: "DeepSeek Harness README (dsh-v0.3.0-rc.2)",
              url: "https://github.com/deepseek-ai/deepseek-harness/blob/3c8592f5417a5cb74e52832ac656260f3a3b58ee/README.md",
            },
            {
              label: "DeepSeek Harness latest prerelease tag (dsh-v0.3.0-rc.4)",
              url: "https://github.com/deepseek-ai/deepseek-harness/tree/22a53e17f6b4c38096bfa655da76c46f2f9887b3",
            },
            {
              label: "dsh-TUI v0.21.3 (community, MIT)",
              url: "https://github.com/ccch1mneyyy/dsh-TUI/tree/6c1aaa8a280df5fa3b11d00245ea40f2767076a5",
            },
          ],
        },
      };
    case "dsh-desktop":
      return {
        illustrated: true,
        exampleModel: "gpt-4o-mini",
        intro:
          "Connect DSH Desktop by Dataelem (independent MIT-licensed app, not an official DeepSeek product; latest stable release `v0.16.0`, bundling `@deepseek-ai/dsh` `0.3.0-rc.2`) to Wanmo using its official `Settings` → `Models` → `Custom model API` flow. Separate from standalone DSH Web (`dsh`). Docs- and pinned-release-verified only; no live paid inference was run here.",
        install: {
          label: "DSH Desktop official install guide",
          url: "https://www.dshdesktop.com/en/tutorials/guide-install.html",
        },
        steps: [
          {
            title: "Install DSH Desktop and open Models",
            body: "Download the Windows x64 or macOS (Apple silicon / Intel) installer for `v0.16.0` from `dshdesktop.com` or GitHub Releases. Launch the app, click `Settings` at the bottom left, and open `Models`.",
          },
          {
            title: "Choose Custom model API and enter Wanmo details",
            body: "Choose `Custom model API` (rendered by the official DSH `0.3.0-rc.2` Models UI). Set a lowercase `Provider ID` (for example `wanmo`), a display name, `Base URL` set to the `/v1` address below, `API protocol` set to `OpenAI Chat Completions`, and paste a dedicated Wanmo API key. The settings form masks saved values, and local credential files are sensitive.",
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "dsh-desktop-1",
              960,
              360,
              "Illustration of DSH Desktop v0.16.0 Settings > Models > Custom model API showing DSH 0.3.0-rc.2 UI, API protocol OpenAI Chat Completions, Base URL ending in /v1, and a masked dedicated API key.",
            ),
          },
          {
            title: "Fetch or add a model and click Create provider",
            body: "Click `Fetch available models` (`GET {baseURL}/models` with Bearer auth), or click `Add model` and enter an exact model ID. `gpt-4o-mini` is a paid example from the public Wanmo catalog—not an automatic default. Review the list and click `Create provider`.",
            ...photo(
              "dsh-desktop-2",
              960,
              360,
              "Illustration of DSH Desktop model setup showing Fetch available models or Add model, example paid model gpt-4o-mini, and the Create provider button.",
            ),
          },
          {
            title: "Send one optional test message and check Usage Logs",
            body: "Close `Settings`, click `New Session`, select your configured model at the lower right of the input box, and optionally send `Reply OK` (may incur charges). Confirm the matching model ID, time, and usage or charge in your Wanmo Usage Logs. DSH Desktop is MIT-licensed; Wanmo gateway access and API usage charges are separate.",
          },
        ],
        issues: [
          "DSH Desktop `v0.16.0` stores its own `DSH_HOME` under the app's `harness/` directory (`profiles/desktop`), separate from standalone DSH Web's `~/.dsh`.",
          "DSH Desktop (`dataelement/dsh-desktop`) is distinct from unrelated forks and is not an official DeepSeek product.",
          "To switch back, pick another model in the session selector or remove the custom provider in `Settings` → `Models`, and revoke the dedicated Wanmo key if unused.",
        ],
        verification: {
          version: "v0.16.0 (d2fff74c · DSH 0.3.0-rc.2)",
          reviewed: "2026-12-23",
          sources: [
            {
              label: "DSH Desktop official install guide",
              url: "https://www.dshdesktop.com/en/tutorials/guide-install.html",
            },
            {
              label: "DSH Desktop v0.16.0 package.json (d2fff74c)",
              url: "https://github.com/dataelement/dsh-desktop/blob/d2fff74c56cdec824eabb502624477ee3853dfed/package.json",
            },
            {
              label: "DSH Desktop v0.16.0 architecture.md (d2fff74c)",
              url: "https://github.com/dataelement/dsh-desktop/blob/d2fff74c56cdec824eabb502624477ee3853dfed/docs/architecture.md",
            },
            {
              label: "DSH Desktop v0.16.0 release notes",
              url: "https://github.com/dataelement/dsh-desktop/releases/tag/v0.16.0",
            },
          ],
        },
      };
    case "workbuddy":
      return {
        illustrated: true,
        exampleModel: "gpt-4o-mini",
        intro:
          "Connect WorkBuddy desktop to Wanmo through `Avatar` → `System Settings` → `Models` → `Custom` using the OpenAI-compatible Chat Completions API only. Official English docs name the URL-normalization switch `Custom Protocol` (off recommended with `/v1`); do not confuse it with the separate `Tool calling` toggle. Docs-verified only; no pinned desktop release tag or live paid inference is claimed.",
        install: {
          label: "WorkBuddy Model Configuration (official English)",
          url: "https://www.workbuddy.ai/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Model-Configuration",
        },
        steps: [
          {
            title: "Open System Settings > Models > Custom",
            body: "Open the WorkBuddy desktop client and go to `Avatar` → `System Settings` → `Models`, then add a `Custom` provider. Custom model integration supports OpenAI-compatible Chat Completions only.",
          },
          {
            title: "Enter the Wanmo URL and paste your API Key",
            body:
              "Keep `Custom Protocol` disabled (default), paste the `/v1` address below, and paste your dedicated Wanmo API key into the `API Key` field—WorkBuddy normalizes one `/chat/completions` suffix automatically, but does not insert `/v1`. Turn `Custom Protocol` on only if entering the exact full address `" +
              env.apiUrl +
              "/v1/chat/completions`. `Custom Protocol` only changes URL path handling; it is not a protocol converter and does not bypass authentication or permission restrictions. The settings form masks saved keys, and local `models.json` files are sensitive (`~/.workbuddy-ai/models.json` on international macOS/Linux, `%USERPROFILE%\\.workbuddy-ai\\models.json` on Windows, or `~/.workbuddy/models.json` on China edition); never commit them.",
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "workbuddy-1",
              960,
              360,
              "Illustration of WorkBuddy System Settings > Models > Custom showing Custom Protocol OFF with https://api.wanmo.ai/v1, Custom Protocol ON with https://api.wanmo.ai/v1/chat/completions, and a masked dedicated API Key.",
            ),
          },
          {
            title: "Set model ID, optional capabilities, and Test Connection",
            body: "Enter the exact API model ID (`gpt-4o-mini` is a paid example from the public Wanmo catalog—not an automatic default). `Tool calling` under Capabilities is a separate optional toggle for execution tasks; leave it off for plain chat or verify support separately. `Test Connection` sends a real request that may incur service usage.",
            ...photo(
              "workbuddy-2",
              960,
              360,
              "Illustration of WorkBuddy capabilities showing optional Tool calling toggle separate from the URL switch, example paid model gpt-4o-mini selected manually, and Test Connection noted as potentially billable.",
            ),
          },
          {
            title: "Select the model manually and check Usage Logs",
            body: "In a conversation, select your custom model manually in the model selector—`Auto` mode does not guarantee added custom models participate in routing. Optionally send `Reply OK` (may incur charges) and confirm the matching model ID, time, and usage or charge in your Wanmo Usage Logs. WorkBuddy plan terms and entitlements are separate from Wanmo gateway billing.",
          },
        ],
        issues: [
          "Edition and tier differences: international (`~/.workbuddy-ai/models.json`) and China edition (`~/.workbuddy/models.json`) paths, built-in model tiers, and regional labels can differ. Always follow the path shown on your client's model settings page.",
          "Local vs remote note: even with local Ollama presets, web search or external connectors may still access the network. Wanmo is a remote HTTPS gateway, not local offline inference.",
          "To switch back, choose another model in the conversation selector or delete the custom entry in `Avatar` → `System Settings` → `Models`, and revoke the dedicated key if unused.",
        ],
        verification: {
          reviewed: "2026-12-23",
          sources: [
            {
              label: "WorkBuddy Model Configuration (official English)",
              url: "https://www.workbuddy.ai/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Model-Configuration",
            },
            {
              label: "WorkBuddy Model Configuration (China edition)",
              url: "https://www.codebuddy.cn/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Model",
            },
            {
              label: "WorkBuddy Changelog (China edition)",
              url: "https://www.codebuddy.cn/docs/workbuddy/Changelog",
            },
          ],
        },
      };
    case "msty":
      return {
        illustrated: true,
        exampleModel: "gpt-4o-mini",
        intro:
          "Connect Msty Studio v3 (`3.x` desktop guide — not Msty Go; see the separate `msty-go` guide for Msty Go) to Wanmo via `Settings` → `Model Providers` → `Add Provider` with an OpenAI-compatible `/v1` endpoint. Docs-verified only against Msty Studio v3 documentation; no live paid inference was run here.",
        install: {
          label: "Msty Studio v3 Online Providers docs",
          url: "https://docs.msty.ai/studio/v3/managing-models/online-providers",
        },
        steps: [
          {
            title: "Open Settings > Model Providers > Add Provider",
            body: "In Msty Studio v3 (not Msty Go), open `Settings` → `Model Providers` and choose `Add Provider`. Select an OpenAI-compatible provider type. Some provider types and options require Aurum; the app marks restricted choices, so do not assume every type is free.",
          },
          {
            title: "Enter the Wanmo /v1 base URL and API Key",
            body: "Enter the `/v1` endpoint below and paste a dedicated Wanmo API key. The settings form masks saved keys, and providers belong to workspaces; use the copy/sync option only when you intentionally want the connection in another workspace.",
            code: { lang: "text", value: guide.baseUrl },
            ...photo(
              "msty-1",
              960,
              360,
              "Illustration of Msty Studio v3 Settings > Model Providers showing OpenAI-compatible provider type with Aurum-marked items note, Base URL ending in /v1, and a masked dedicated API Key.",
            ),
          },
          {
            title: "Use Fetch Models or Add Custom Model and Save",
            body: "Click `Fetch Models` when available and select the models you want, or click `Add Custom Model` and enter an exact model ID. `gpt-4o-mini` is a paid example from the public Wanmo catalog—not an automatic default. Optionally name the connection and click `Save`.",
            ...photo(
              "msty-2",
              960,
              360,
              "Illustration of Msty Studio v3 model selection showing Fetch Models or Add Custom Model, example paid model gpt-4o-mini, Save, and Show in Model Selector.",
            ),
          },
          {
            title: "Enable Show in Model Selector and check Usage Logs",
            body: "Ensure `Show in Model Selector` is on for the provider, open a conversation, and select your Wanmo model. Optionally send `Reply OK` (may incur charges) and confirm the matching model ID, time, and usage or charge in your Wanmo Usage Logs. Per Msty Studio v3 docs, an Msty license does not supply a provider API key or include API usage charges.",
          },
        ],
        issues: [
          "Version separation: these steps target Msty Studio v3 (`3.x` desktop docs). For Msty Go, use the separate `msty-go` integration guide instead.",
          "If `Fetch Models` fails or omits your model, use `Add Custom Model` with the exact ID from Wanmo's model catalog.",
          "To switch back, turn off `Show in Model Selector` or edit/remove the provider under `Settings` → `Model Providers`, and revoke the dedicated key if unused.",
        ],
        verification: {
          version: "Msty Studio 3.x docs (not Msty Go)",
          reviewed: "2026-12-23",
          sources: [
            {
              label: "Msty Studio v3 External Model Servers",
              url: "https://docs.msty.ai/studio/v3/managing-models/external-servers",
            },
            {
              label: "Msty Studio v3 Online Providers",
              url: "https://docs.msty.ai/studio/v3/managing-models/online-providers",
            },
          ],
        },
      };
    case "github-copilot":
      return {
        illustrated: true,
        exampleModel: "gpt-4o-mini",
        intro:
          "Connect VS Code Chat (Copilot harness in VS Code `1.151.1` — not Copilot standalone, Desktop, CLI, or SDK) to Wanmo with the `Custom Endpoint` BYOK provider (`customendpoint`, `chat-completions`). Scoped strictly to a disposable local folder, plain chat, no tools, and no sign-in actions. `Custom Endpoint` was introduced in preview in VS Code `1.121`; do not assume older builds include the latest harness. Docs-verified only; no live paid inference was run here.",
        install: {
          label: "VS Code model providers docs",
          url: "https://code.visualstudio.com/docs/agent-customization/model-providers",
        },
        steps: [
          {
            title: "Check VS Code version, policy, and harness toggle",
            body: "Open a disposable local folder in VS Code `1.151.1` (keep remote SSH, dev tunnel, and WSL sessions closed). For the Copilot harness, `chat.agentHost.byokModels.enabled` is experimental and might change or be removed—enable it only if your build requires it. On Copilot Business or Enterprise, an admin must enable the `Bring Your Own Language Model Key in VS Code` policy; individual availability depends on your build and exact tier gating is not guaranteed here.",
          },
          {
            title: "Add a Custom Endpoint model in Chat: Manage Language Models",
            body: "Run `Chat: Manage Language Models` (or click the gear icon in the model picker), select `Add Models` → `Custom Endpoint`, enter a group name, display name, and paste a dedicated Wanmo API key (masked in the UI; VS Code stores entered credentials in secret storage), and choose `Chat Completions`. This replaces the legacy `OpenAI Compatible` (`customoai`) UI. Copy the exact full endpoint URL below; for non-Messages, non-Azure URLs, VS Code infers `Authorization: Bearer <apiKey>`.",
            code: { lang: "text", value: `${env.apiUrl}/v1/chat/completions` },
            ...photo(
              "github-copilot-1",
              960,
              360,
              "Illustration of VS Code Chat Add Models > Custom Endpoint showing vendor customendpoint, apiType chat-completions, full URL https://api.wanmo.ai/v1/chat/completions, and a masked UI-managed API key.",
            ),
          },
          {
            title: "Verify the saved model entry (optional manual JSON)",
            body: "Keep the UI-managed key created above—do not replace it with a hardcoded secret. When VS Code opens `chatLanguageModels.json`, verify `vendor` is `customendpoint`, `apiType` is `chat-completions`, and `url` is the exact full `/v1/chat/completions` address. The minimal snippet below uses `${input:wanmoApiKey}` only if you choose manual editor configuration instead of the UI prompt. Do not infer or invent token caps or tool flags for this plain-chat route. `gpt-4o-mini` is a paid example from the public Wanmo catalog—not an automatic default.",
            code: {
              lang: "json",
              value: `[
  {
    "name": "Wanmo",
    "vendor": "customendpoint",
    "apiKey": "\${input:wanmoApiKey}",
    "apiType": "chat-completions",
    "models": [
      {
        "id": "YOUR_MODEL_ID",
        "name": "YOUR_MODEL_ID",
        "url": "${env.apiUrl}/v1/chat/completions"
      }
    ]
  }
]`,
            },
            ...photo(
              "github-copilot-2",
              960,
              360,
              "Illustration of VS Code Chat harness and scope summary showing experimental chat.agentHost.byokModels.enabled, example paid model gpt-4o-mini, and local plain-chat scope with no inline completions.",
            ),
          },
          {
            title: "Run one optional local plain-chat check and verify Usage Logs",
            body: "Select the model in the Chat picker and optionally send `Reply OK` (may incur charges). Confirm the matching model ID, time, and usage or charge in your Wanmo Usage Logs. VS Code and GitHub Copilot licensing/policies are separate from Wanmo gateway billing.",
          },
        ],
        issues: [
          "Scope boundary: inline code completions, semantic search, and embeddings still require a GitHub account—BYOK applies to chat and utility tasks only. VS Code utility tasks (such as title generation or intent detection) may select another model and incur charges unless overridden.",
          "Remote key exposure warning: enabling experimental `chat.agentHost.byokModels.directEndpoints.enabled` shares eligible BYOK provider groups and keys (in memory) with remote agent hosts over SSH, dev tunnel, or WSL for public HTTPS endpoints. Leave it off to keep this route strictly local.",
          "To switch back, remove the `Wanmo` group in `Chat: Manage Language Models` (or choose another model in the picker), disable `chat.agentHost.byokModels.enabled` if you enabled it, and revoke the dedicated key if unused.",
        ],
        verification: {
          version: "VS Code 1.151.1 (5333c1dd) · Custom Endpoint since 1.121 preview",
          reviewed: "2026-12-23",
          sources: [
            {
              label: "VS Code model providers documentation",
              url: "https://code.visualstudio.com/docs/agent-customization/model-providers",
            },
            {
              label: "VS Code v1.121 release notes (Custom Endpoint preview)",
              url: "https://code.visualstudio.com/updates/v1_121",
            },
            {
              label: "GitHub Copilot BYOK concepts and policy",
              url: "https://docs.github.com/en/copilot/concepts/models/bring-your-own-key",
            },
            {
              label: "microsoft/vscode tag 1.151.1 (5333c1dd)",
              url: "https://github.com/microsoft/vscode/tree/5333c1dd678257d8b3d71cbd683e0923ad2d3d0d",
            },
          ],
        },
      };
    default:
      return standard;
  }
}
