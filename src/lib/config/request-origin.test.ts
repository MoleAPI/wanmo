import { describe, expect, test } from "bun:test";
import { env } from "@/lib/config/env";
import {
  getRequestSiteOrigin,
  resolveSiteOriginFromHeaders,
} from "./request-origin";

const PROD = "https://wanmo.ai";
const resolve = (headers: Record<string, string>, fallback = PROD) =>
  resolveSiteOriginFromHeaders(new Headers(headers), fallback);

describe("v2.5 item 4: resolveSiteOriginFromHeaders", () => {
  test("the test site resolves to itself", () => {
    expect(
      resolve({
        "x-forwarded-host": "test.wanmo.ai",
        "x-forwarded-proto": "https",
      }),
    ).toBe("https://test.wanmo.ai");
    expect(resolve({ host: "test.wanmo.ai" })).toBe("https://test.wanmo.ai");
  });

  test("production resolves to the apex", () => {
    expect(resolve({ host: "wanmo.ai" })).toBe("https://wanmo.ai");
    expect(resolve({ host: "WANMO.AI" })).toBe("https://wanmo.ai");
  });

  test("the first entry of a proxy chain wins", () => {
    expect(
      resolve({
        "x-forwarded-host": "test.wanmo.ai, 10.0.0.12:3000",
        "x-forwarded-proto": "https, http",
      }),
    ).toBe("https://test.wanmo.ai");
  });

  test("an internal Host falls through to X-Forwarded-Host", () => {
    expect(
      resolve({
        host: "10.42.0.17:3000",
        "x-forwarded-host": "test.wanmo.ai",
      }),
    ).toBe("https://test.wanmo.ai");
    expect(
      resolve({
        host: "wanmo-web.default.svc.cluster.local:3000",
        "x-forwarded-host": "wanmo.ai",
      }),
    ).toBe("https://wanmo.ai");
  });

  test("Host is the edge cache key, so a forwarded host cannot override it", () => {
    // A spoofed X-Forwarded-Host on production must not repoint the cached
    // llms.txt at the test site (or anywhere else).
    expect(
      resolve({ host: "wanmo.ai", "x-forwarded-host": "test.wanmo.ai" }),
    ).toBe("https://wanmo.ai");
    expect(resolve({ host: "wanmo.ai", "x-forwarded-host": "evil.com" })).toBe(
      "https://wanmo.ai",
    );
  });

  test("public hosts are always https; http only for localhost", () => {
    expect(resolve({ host: "wanmo.ai", "x-forwarded-proto": "http" })).toBe(
      "https://wanmo.ai",
    );
    expect(resolve({ host: "localhost:3000" })).toBe("http://localhost:3000");
    expect(resolve({ host: "127.0.0.1:3000" })).toBe("http://127.0.0.1:3000");
    expect(
      resolve({ host: "localhost:3000", "x-forwarded-proto": "https" }),
    ).toBe("https://localhost:3000");
    expect(resolve({ host: "[::1]:3000" })).toBe("http://[::1]:3000");
  });

  test("default ports are dropped, others kept", () => {
    expect(resolve({ host: "wanmo.ai:443" })).toBe("https://wanmo.ai");
    expect(resolve({ host: "test.wanmo.ai:8443" })).toBe(
      "https://test.wanmo.ai:8443",
    );
  });

  test("foreign, malformed or injected hosts fall back to the configured origin", () => {
    for (const host of [
      "evil.com",
      "wanmo.ai.evil.com",
      "evilwanmo.ai",
      "wanmo.ai/llms.txt",
      "user@wanmo.ai",
      "https://wanmo.ai",
      "wanmo.ai\r\nSet-Cookie: x=1",
      "wanmo.ai\\evil.com",
      "wanmo.ai:99999",
      "wanmo.ai:0",
      "wanmo..ai",
      "-wanmo.ai",
      "wan mo.ai",
      "",
      " ",
      "a".repeat(300) + ".wanmo.ai",
    ]) {
      // Headers refuses CR/LF itself, so feed those through a plain reader.
      const reader = { get: (name: string) => (name === "host" ? host : null) };
      expect(resolveSiteOriginFromHeaders(reader, PROD)).toBe(PROD);
      expect(
        resolveSiteOriginFromHeaders(
          { get: (n: string) => (n === "x-forwarded-host" ? host : null) },
          PROD,
        ),
      ).toBe(PROD);
    }
  });

  test("no host at all keeps the fallback, without a trailing slash", () => {
    expect(resolve({})).toBe(PROD);
    expect(resolve({}, "https://wanmo.ai/")).toBe(PROD);
  });

  test("a test deployment configured as test.wanmo.ai still accepts the apex", () => {
    expect(resolve({ host: "wanmo.ai" }, "https://test.wanmo.ai")).toBe(
      "https://wanmo.ai",
    );
  });

  test("the default fallback is env.siteOrigin", () => {
    expect(resolveSiteOriginFromHeaders(new Headers())).toBe(env.siteOrigin);
  });

  test("outside a request, getRequestSiteOrigin falls back instead of throwing", async () => {
    expect(await getRequestSiteOrigin()).toBe(env.siteOrigin);
  });
});
