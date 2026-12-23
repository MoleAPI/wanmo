import { expect, test } from "bun:test";
import { env } from "@/lib/config/env";
import { getSetupGuide } from "../../setup-guides";
import {
  desktopApps,
  desktopLink,
  ccSwitchApps,
  ccSwitchLink,
} from "./cc-switch-link";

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

test("desktop import URLs preserve the selected key and API address", () => {
  const key = "demo+&/测试";
  const cherry = new URL(desktopLink("cherry-studio", key));
  const chatbox = new URL(desktopLink("chatbox", key));
  expect(cherry.protocol).toBe("cherrystudio:");
  expect(chatbox.protocol).toBe("chatbox:");
  const decode = (value: string | null) =>
    JSON.parse(Buffer.from(value!, "base64").toString());
  expect(decode(cherry.searchParams.get("data"))).toMatchObject({
    baseUrl: env.apiUrl + "/v1",
    apiKey: key,
    type: "openai",
  });
  expect(decode(chatbox.searchParams.get("config")).settings).toMatchObject({
    apiHost: env.apiUrl,
    apiKey: key,
  });
});

test("every local import maps to a unique guide with an icon", () => {
  const slugs = [
    "cc-switch",
    ...desktopApps.map((a) => a.slug),
    ...ccSwitchApps.map((a) => a.slug ?? a.app),
  ];
  expect(new Set(slugs).size).toBe(slugs.length);
  for (const slug of slugs) expect(getSetupGuide(slug)?.iconKey).toBeTruthy();
});
