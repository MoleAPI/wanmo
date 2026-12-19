import { describe, expect, test } from "bun:test";
import { env } from "@/lib/config/env";
import {
  getRequestSiteOrigin,
  resolveSiteOriginFromHeaders,
} from "./request-origin";

const PROD = "https://example.com";
const resolve = (headers: Record<string, string>, fallback = PROD) =>
  resolveSiteOriginFromHeaders(new Headers(headers), fallback);

describe("v2.5 item 4: resolveSiteOriginFromHeaders", () => {
  test("production discovery ignores host and proxy overrides", () => {
    const origin = "https://wanmo.ai";
    for (const name of ["host", "x-forwarded-host"]) {
      expect(resolve({ [name]: "other.wanmo.ai" }, origin)).toBe(origin);
    }
  });

  test("the test site resolves to itself", () => {
    expect(
      resolve({
        "x-forwarded-host": "staging.example.com",
        "x-forwarded-proto": "https",
      }),
    ).toBe("https://staging.example.com");
    expect(resolve({ host: "staging.example.com" })).toBe("https://staging.example.com");
  });

  test("production resolves to the apex", () => {
    expect(resolve({ host: "example.com" })).toBe("https://example.com");
    expect(resolve({ host: "WANMO.AI" })).toBe("https://example.com");
  });

  test("the first entry of a proxy chain wins", () => {
    expect(
      resolve({
        "x-forwarded-host": "staging.example.com, 10.0.0.12:3000",
        "x-forwarded-proto": "https, http",
      }),
    ).toBe("https://staging.example.com");
  });

  test("an internal Host falls through to X-Forwarded-Host", () => {
    expect(
      resolve({
        host: "10.42.0.17:3000",
        "x-forwarded-host": "staging.example.com",
      }),
    ).toBe("https://staging.example.com");
    expect(
      resolve({
        host: "wanmo-web.default.svc.cluster.local:3000",
        "x-forwarded-host": "example.com",
      }),
    ).toBe("https://example.com");
  });

  test("Host is the edge cache key, so a forwarded host cannot override it", () => {
    // A spoofed X-Forwarded-Host on production must not repoint the cached
    // llms.txt at the test site (or anywhere else).
    expect(
      resolve({ host: "example.com", "x-forwarded-host": "staging.example.com" }),
    ).toBe("https://example.com");
    expect(resolve({ host: "example.com", "x-forwarded-host": "evil.com" })).toBe(
      "https://example.com",
    );
  });

  test("public hosts are always https; http only for localhost", () => {
    expect(resolve({ host: "example.com", "x-forwarded-proto": "http" })).toBe(
      "https://example.com",
    );
    expect(resolve({ host: "localhost:3000" })).toBe("http://localhost:3000");
    expect(resolve({ host: "127.0.0.1:3000" })).toBe("http://127.0.0.1:3000");
    expect(
      resolve({ host: "localhost:3000", "x-forwarded-proto": "https" }),
    ).toBe("https://localhost:3000");
    expect(resolve({ host: "[::1]:3000" })).toBe("http://[::1]:3000");
  });

  test("default ports are dropped, others kept", () => {
    expect(resolve({ host: "example.com:443" })).toBe("https://example.com");
    expect(resolve({ host: "staging.example.com:8443" })).toBe(
      "https://staging.example.com:8443",
    );
  });

  test("foreign, malformed or injected hosts fall back to the configured origin", () => {
    for (const host of [
      "evil.com",
      "example.com.evil.com",
      "evilexample.com",
      "example.com/llms.txt",
      "user@example.com",
      "https://example.com",
      "example.com\r\nSet-Cookie: x=1",
      "example.com\\evil.com",
      "example.com:99999",
      "example.com:0",
      "wanmo..ai",
      "-example.com",
      "wan mo.ai",
      "",
      " ",
      "a".repeat(300) + ".example.com",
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
    expect(resolve({}, "https://example.com/")).toBe(PROD);
  });

  test("a test deployment configured as staging.example.com still accepts the apex", () => {
    expect(resolve({ host: "example.com" }, "https://staging.example.com")).toBe(
      "https://example.com",
    );
  });

  test("the default fallback is env.siteOrigin", () => {
    expect(resolveSiteOriginFromHeaders(new Headers())).toBe(env.siteOrigin);
  });

  test("outside a request, getRequestSiteOrigin falls back instead of throwing", async () => {
    expect(await getRequestSiteOrigin()).toBe(env.siteOrigin);
  });
});
