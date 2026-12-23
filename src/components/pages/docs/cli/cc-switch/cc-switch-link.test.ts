import { expect, test } from "bun:test";
import { env } from "@/lib/config/env";
import { ccSwitchApps, ccSwitchLink } from "./cc-switch-link";

test("client imports use the selected key and the correct endpoint", () => {
  expect(ccSwitchApps.map((a) => a.app)).toEqual([
    "claude",
    "codex",
    "gemini",
    "opencode",
    "openclaw",
  ]);
  for (const app of ccSwitchApps) {
    const link = new URL(ccSwitchLink(app, "example+&"));
    expect(link.protocol).toBe("ccswitch:");
    expect(link.searchParams.get("apiKey")).toBe("example+&");
    expect(link.searchParams.get("app")).toBe(app.app);
    expect(link.searchParams.get("endpoint")).toBe(
      env.apiUrl + (["claude", "gemini"].includes(app.app) ? "" : "/v1"),
    );
    expect(new URL(ccSwitchLink(app)).searchParams.has("apiKey")).toBe(false);
  }
});
