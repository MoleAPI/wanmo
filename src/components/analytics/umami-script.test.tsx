import { describe, expect, test } from "bun:test";
import { env } from "@/lib/config/env";
import {
  UmamiScript,
  umamiScriptAttributes,
} from "@/components/analytics/umami-script";

describe("umamiScriptAttributes", () => {
  test("null unless both the script URL and the website id are set", () => {
    expect(umamiScriptAttributes({})).toBeNull();
    expect(
      umamiScriptAttributes({ scriptUrl: "https://u.example/s.js" }),
    ).toBeNull();
    expect(umamiScriptAttributes({ websiteId: "abc" })).toBeNull();
    expect(
      umamiScriptAttributes({ scriptUrl: "  ", websiteId: "abc" }),
    ).toBeNull();
    expect(
      umamiScriptAttributes({
        scriptUrl: "https://u.example/s.js",
        websiteId: " ",
      }),
    ).toBeNull();
  });

  test("minimal config sets src and installs the privacy hook", () => {
    expect(
      umamiScriptAttributes({
        scriptUrl: "https://u.example/s.js",
        websiteId: "site-1",
      }),
    ).toEqual({
      src: "https://u.example/s.js",
      "data-before-send": "wanmoBeforeSend",
      "data-website-id": "site-1",
    });
  });

  test("same-origin proxy: host url and domain allowlist", () => {
    expect(
      umamiScriptAttributes({
        scriptUrl: "/t/s.js",
        websiteId: "site-1",
        hostUrl: "https://wanmo.ai/t/",
        domains: " Wanmo.ai , ,www.wanmo.ai ",
      }),
    ).toEqual({
      src: "/t/s.js",
      "data-before-send": "wanmoBeforeSend",
      "data-website-id": "site-1",
      "data-host-url": "https://wanmo.ai/t",
      "data-domains": "wanmo.ai,www.wanmo.ai",
    });
  });

  test("rejects non-http script sources", () => {
    for (const scriptUrl of [
      "javascript:alert(1)",
      "//evil.example/s.js",
      "data:text/javascript,1",
      "s.js",
    ])
      expect(umamiScriptAttributes({ scriptUrl, websiteId: "x" })).toBeNull();
  });
});

describe("UmamiScript", () => {
  test("the script id leaves window.umami available to the tracker", () => {
    // A matching id creates window.umami, so the tracker skips installing its API.
    const result = Bun.spawnSync(
      [
        process.execPath,
        "--eval",
        `import { UmamiScript } from "./src/components/analytics/umami-script";
         console.log(UmamiScript().props.id);`,
      ],
      {
        env: {
          ...process.env,
          NEXT_PUBLIC_UMAMI_SCRIPT_URL: "/t/s.js",
          NEXT_PUBLIC_UMAMI_WEBSITE_ID: "site-1",
        },
      },
    );
    expect(result.exitCode).toBe(0);
    expect(result.stdout.toString().trim()).not.toBe("umami");
  });

  test("renders nothing when NEXT_PUBLIC_UMAMI_* is unset", () => {
    // .env.public ships without Umami, like an unconfigured deployment.
    expect(env.umamiScriptUrl).toBeUndefined();
    expect(env.umamiWebsiteId).toBeUndefined();
    expect(UmamiScript()).toBeNull();
  });
});
