/**
 * `wanmo-client-setup/1`: the machine-readable recipes /llms.txt hands to an
 * agent told "read <site>/llms.txt and configure <client>". Four clients,
 * four different address rules, so each recipe states its own suffix and the
 * request path it must end up calling. Pure: the API origin is passed in.
 */

export const CLIENT_SETUP_FORMAT = "wanmo-client-setup/1";
export const CLIENT_SETUP_SECRET_ENV = "WANMO_API_KEY";

export type ClientSetupRecipe = {
  id: "dsh" | "workbuddy" | "claude-code" | "codex";
  recipe:
    "dsh-profile" | "workbuddy-model" | "claude-process-env" | "codex-provider";
  request_path: string;
  [field: string]: string | boolean;
};

export type ClientSetupManifest = {
  format: typeof CLIENT_SETUP_FORMAT;
  api_origin: string;
  secret_env: typeof CLIENT_SETUP_SECRET_ENV;
  model_catalog: "/v1/models";
  clients: ClientSetupRecipe[];
};

function origin(apiUrl: string): string {
  return apiUrl.replace(/\/+$/, "");
}

/**
 * The protocol rules /llms.txt and /llms-full.txt both print. Responses is
 * the first choice for OpenAI SDK code; Chat Completions stays listed because
 * several clients speak nothing else. Anthropic and Gemini keep their own
 * native routes.
 */
export function protocolRuleLines(apiUrl: string): string[] {
  const root = origin(apiUrl);
  return [
    `- OpenAI-compatible (\`/v1/responses\`, \`/v1/chat/completions\`, \`/v1/images/generations\`, \`/v1/audio/*\`, \`/v1/embeddings\`): base URL \`${root}/v1\`, header \`Authorization: Bearer $WANMO_API_KEY\`.`,
    "- OpenAI SDK and raw HTTP: use `POST /v1/responses` first. `/v1/chat/completions` remains supported for legacy clients and for clients that only speak Chat Completions; keep those on it.",
    `- Anthropic Messages native (\`/v1/messages\`): base URL \`${root}\` (root host, do NOT append \`/v1\`), header \`x-api-key: $WANMO_API_KEY\`.`,
    `- Google Gemini native (\`/v1beta/models/{model}:generateContent\`): base URL \`${root}\`, header \`x-goog-api-key: $WANMO_API_KEY\`.`,
  ];
}

export function clientSetupManifest(apiUrl: string): ClientSetupManifest {
  return {
    format: CLIENT_SETUP_FORMAT,
    api_origin: origin(apiUrl),
    secret_env: CLIENT_SETUP_SECRET_ENV,
    model_catalog: "/v1/models",
    clients: [
      {
        id: "dsh",
        recipe: "dsh-profile",
        profile: "web",
        adapter: "openai-completions",
        base_suffix: "/v1",
        request_path: "/v1/chat/completions",
      },
      {
        id: "workbuddy",
        recipe: "workbuddy-model",
        resolve_file: "model_settings_displayed_path",
        requires_matching_local_schema: true,
        gui_fallback: true,
        request_path: "/v1/chat/completions",
      },
      {
        id: "claude-code",
        recipe: "claude-process-env",
        base_suffix: "",
        request_path: "/v1/messages",
      },
      {
        id: "codex",
        recipe: "codex-provider",
        base_suffix: "/v1",
        wire_api: "responses",
        request_path: "/v1/responses",
      },
    ],
  };
}

/** One native config template per recipe, keyed by the manifest's `recipe`. */
export function clientSetupTemplates(
  apiUrl: string,
): Record<ClientSetupRecipe["recipe"], { lang: string; body: string }> {
  const root = origin(apiUrl);
  return {
    "dsh-profile": {
      lang: "yaml",
      body: `- id: llm-pi-ai
  config:
    providers:
      wanmo:
        apiKeyEnv: ${CLIENT_SETUP_SECRET_ENV}
        api: openai-completions
        baseURL: ${root}/v1
        models:
          - id: "<MODEL_ID>"`,
    },
    "workbuddy-model": {
      lang: "json",
      body: JSON.stringify(
        {
          models: [
            {
              id: "<MODEL_ID>",
              name: "<MODEL_ID>",
              vendor: "OpenAI",
              url: `${root}/v1/chat/completions`,
              apiKey: "<LOCAL_SECRET>",
            },
          ],
        },
        null,
        2,
      ),
    },
    "claude-process-env": {
      lang: "json",
      body: JSON.stringify(
        {
          ANTHROPIC_BASE_URL: root,
          ANTHROPIC_API_KEY: "<LOCAL_SECRET>",
          ANTHROPIC_MODEL: "<MODEL_ID>",
        },
        null,
        2,
      ),
    },
    "codex-provider": {
      lang: "toml",
      body: `model = "<MODEL_ID>"
model_provider = "wanmo"

[model_providers.wanmo]
name = "Wanmo"
base_url = "${root}/v1"
env_key = "${CLIENT_SETUP_SECRET_ENV}"
wire_api = "responses"`,
    },
  };
}

const RECIPE_NOTES: Record<ClientSetupRecipe["recipe"], string> = {
  "dsh-profile":
    "Merge into the active DSH Web profile, `$DSH_HOME/profiles/web/cordis.patch.yml`. Keep at most one `id: llm-pi-ai` entry and merge its existing `config` and `providers`; a new override replaces that entry's whole config, so read the effective config first or use Settings > Models instead. DSH Desktop (`profiles/desktop`, inside the app's own data directory) and dsh-TUI (`dsh-tui` profile) do not share it.",
  "workbuddy-model":
    "Structure from the China edition manual. Read the path shown on the model settings page (international `~/.workbuddy-ai/models.json`, China `~/.workbuddy/models.json`), copy the field names from an entry that the same build created in its GUI, and merge by model ID. If that template is missing or the schema differs, use the GUI: avatar > System settings > Models > Add model > Custom. In the GUI, Custom protocol off takes the base URL ending in `/v1`; on takes the full `/v1/chat/completions` URL.",
  "claude-process-env":
    "Set in the process that starts Claude Code, or in the `env` block of `~/.claude/settings.json`. The base URL is the bare origin: the client appends `/v1/messages`, so never add `/v1`.",
  "codex-provider":
    "Merge into `~/.codex/config.toml` (or `$CODEX_HOME`). `model` and `model_provider` are top-level keys and go above any table. The model must support streaming on the Responses API; a listing in `/v1/models` does not prove that.",
};

/** The Markdown block /llms.txt embeds under Quick Connect. */
export function clientSetupMarkdown(apiUrl: string): string[] {
  const manifest = clientSetupManifest(apiUrl);
  const templates = clientSetupTemplates(apiUrl);
  return [
    `### Machine-readable setup (${CLIENT_SETUP_FORMAT})`,
    "",
    `Apply the recipe whose \`id\` matches the client the user named. Replace \`<MODEL_ID>\` with a model the user picks from \`GET ${manifest.api_origin}/v1/models\` and \`<LOCAL_SECRET>\` with the value of \`$${CLIENT_SETUP_SECRET_ENV}\` read on the user's machine. Show the target file, address and model first; stop at that preview while a placeholder is unresolved. Merge, never overwrite other providers, and never print, log or upload the key. Afterwards make one real request and report the model, path and status.`,
    "",
    "```json",
    JSON.stringify(manifest),
    "```",
    "",
    ...manifest.clients.flatMap((client) => {
      const template = templates[client.recipe];
      return [
        `**${client.recipe}** (${client.id}, ends at \`POST ${client.request_path}\`). ${RECIPE_NOTES[client.recipe]}`,
        "",
        "```" + template.lang,
        template.body,
        "```",
        "",
      ];
    }),
  ];
}

export function illustratedClientInstructions(apiUrl: string) {
  const root = origin(apiUrl);
  return [
    `- Claude Code: set ANTHROPIC_BASE_URL to ${root} (no /v1), ANTHROPIC_MODEL to a compatible Claude ID and ANTHROPIC_API_KEY in the current shell. Verify /status. Close the terminal to revert.`,
    `- Codex: back up ~/.codex/config.toml. Put model and model_provider = "wanmo" before all tables. Merge [model_providers.wanmo] with name = "Wanmo", base_url = "${root}/v1", wire_api = "responses", env_key = "WANMO_API_KEY". Use a streaming Responses model. Enter the key privately in the same shell. Restore the backup to revert.`,
    `- Open WebUI: as admin open Settings > Connections, add OpenAI-Compatible (Chat Completions) with ${root}/v1 and Bearer authentication. Limit workspace access. Model discovery alone does not verify a chat. Disable the connection to revert.`,
    `- CC Switch: back up settings. In Claude Code use Direct > Add Provider > Custom Configuration, API Endpoint ${root}, Anthropic Messages, Full URL off. Codex uses a separate provider with ${root}/v1 and Responses. Switch back to the previous provider to revert.`,
    `- OpenClaw: use a fresh --profile wanmo. In ~/.openclaw-wanmo/openclaw.json add models.providers.wanmo with baseUrl ${root}/v1, api openai-completions and apiKey "\${WANMO_API_KEY}". Set agents.defaults.model.primary to wanmo/YOUR_MODEL_ID and use the bare ID in the provider models list. Validate before a local agent turn.`,
    `- Pi: back up ~/.pi/agent/models.json and merge providers.wanmo. Set baseUrl ${root}/v1, apiKey "$WANMO_API_KEY", and api openai-responses or openai-completions according to the model. Verify with /model and a reply.`,
    `- Cherry Studio 2.2.9: Set up another provider → Add Provider. Enter ${root}/v1 under OpenAI. Expect /v1/chat/completions. Adding selected models can send paid verification requests. Use Select Model for one chat.`,
    `- AnythingLLM: in LLM Preference select Generic OpenAI. Set Base URL to ${root}/v1 and choose a Chat Completions ID. Check context and reply limits, then save. Changing the default affects shared workspaces. Leave embeddings unchanged.`,
    `- Jan: add an OpenAI-compatible provider with Base URL ${root}/v1. Use + under Models to add an exact Chat Completions ID if missing. Cloud messages leave the device. Select a local model to switch back.`,
    `- Chatbox Web: add a custom OpenAI API Compatible provider. Set API Host to ${root} and API Path to /v1/chat/completions. Save one chat model under New. Check can send multiple paid requests.`,
    `- Page Assist: add a Custom provider under OpenAI Compatible API. Set Base URL to ${root}/v1. Save one Chat Model from Model List and select it in New Chat.`,
    `- SillyTavern: choose Chat Completion and Custom (OpenAI-compatible). Set Custom Endpoint to ${root}/v1. Supply a key even though the field says optional. Connect, select or enter the model ID, then use Test Message.`,
    `- Aider: use OPENAI_API_BASE=${root}/v1 and enter OPENAI_API_KEY privately in the same terminal. Start aider --model openai/YOUR_MODEL_ID --chat-mode ask --no-git in an empty folder.`,
    `- Gemini CLI 0.74.1: back up ~/.gemini/settings.json, set security.auth.selectedType to gemini-api-key and use GOOGLE_GEMINI_BASE_URL=${root} without /v1. Enter GEMINI_API_KEY privately. Check for background charges. Restore the original sign-in method afterwards.`,
    "- Never share a key or use a placeholder model ID. Check the price, send a short test, then match the reply to its time, model and charge in Usage Logs.",
  ];
}

export function openCodeInstructions(apiUrl: string) {
  return [
    `- OpenCode: set baseURL to \`${origin(apiUrl)}/v1\`. Back up the file and merge only the new provider. Never print secrets. Use WANMO_API_KEY.`,
    '- OpenCode 2.x: in `opencode.jsonc`, set `providers.wanmo.settings.baseURL`, `env: ["WANMO_API_KEY"]` and `models` keyed by an exact model ID. For `POST /v1/chat/completions` use package `@opencode/ai/providers/openai-compatible`. For `POST /v1/responses` use `@opencode/ai/providers/openai-compatible/responses`.',
    "- OpenCode 1.x: in `opencode.json`, set `provider.wanmo-live.options.baseURL` and `npm` to `@ai-sdk/openai-compatible` for Chat Completions or `@ai-sdk/openai` for Responses.",
    "- Stop if YOUR_MODEL_ID remains. `opencode models` reads local settings. It does not verify access. Check the price before sending a test, then confirm the reply, model and charge in Usage Logs.",
  ];
}
