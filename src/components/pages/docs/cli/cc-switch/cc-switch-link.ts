import { env } from "@/lib/config/env";
export const ccSwitchApps = [
  { label: "Claude Code", app: "claude", suffix: "" },
  { label: "Codex CLI", app: "codex", suffix: "/v1" },
  { label: "Gemini CLI", app: "gemini", suffix: "" },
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
