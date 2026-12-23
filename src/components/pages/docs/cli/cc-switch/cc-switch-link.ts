import { env } from "@/lib/config/env";
import { uint8ToBase64 } from "@/lib/utils/base";
export const ccSwitchApps = [
  { label: "Claude Code", app: "claude", slug: "claude-code", suffix: "" },
  { label: "Codex CLI", app: "codex", suffix: "/v1" },
  { label: "Gemini CLI", app: "gemini", slug: "gemini-cli", suffix: "" },
  { label: "OpenCode", app: "opencode", suffix: "/v1" },
  { label: "OpenClaw", app: "openclaw", suffix: "/v1" },
];

export function ccSwitchLink(
  app: (typeof ccSwitchApps)[number],
  key?: string | null,
) {
  const params = new URLSearchParams({
    resource: "provider",
    app: app.app,
    name: env.appName,
    endpoint: env.apiUrl + app.suffix,
  });
  if (key) params.set("apiKey", key);
  return `ccswitch://v1/import?${params}`;
}

export const desktopApps = [
  { label: "Cherry Studio", slug: "cherry-studio" },
  { label: "Chatbox", slug: "chatbox" },
] as const;

export function desktopLink(
  slug: (typeof desktopApps)[number]["slug"],
  apiKey: string,
) {
  const cherry = slug === "cherry-studio";
  const name = env.appName;
  const config = cherry
    ? {
        id: new URL(env.apiUrl).hostname,
        name,
        type: "openai",
        baseUrl: env.apiUrl + "/v1",
        apiKey,
      }
    : {
        id: new URL(env.apiUrl).hostname,
        name,
        type: "openai",
        iconUrl: new URL("/images/logo/logo.png", env.appUrl).href,
        urls: { website: env.appUrl },
        settings: { apiHost: env.apiUrl, apiKey, models: [] },
      };
  const data = encodeURIComponent(
    uint8ToBase64(new TextEncoder().encode(JSON.stringify(config))),
  );
  return (
    (cherry
      ? "cherrystudio://providers/api-keys?v=1&data="
      : "chatbox://provider/import?config=") + data
  );
}
