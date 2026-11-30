import { MODEL_COVER_ORDER } from "@/lib/api/multimodal-cover";
import { describe, expect, test } from "bun:test";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  buildSafeStudioHref,
  DEMO_SCENES,
  demosFor,
  normalizeDemoCdnOrigin,
  resolveDemoMediaUrl,
  resolveStudioTemplate,
  sanitizeStudioModelId,
  STUDIO_DEMOS,
  type StudioDemo,
} from "./demo-manifest";
import { studioApiSnippets } from "./snippets";
import { IMAGE_SIZES, VIDEO_DURATIONS } from "./studio-params";

const PUBLIC = join(import.meta.dir, "../../../public");
const SAMPLE = STUDIO_DEMOS[0];
const VIDEO = demosFor("video")[0];

describe("demo manifest", () => {
  test("six scenes, each with both languages and an icon", () => {
    expect(DEMO_SCENES.map((scene) => scene.id)).toEqual([
      "ecommerce",
      "poster",
      "portrait",
      "ui-concept",
      "storyboard",
      "social-video",
    ]);
    for (const scene of DEMO_SCENES) {
      expect(scene.icon.length).toBeGreaterThan(0);
      expect(scene.label.en.length).toBeGreaterThan(0);
      expect(scene.label["zh-CN"]).toMatch(/[一-鿿]/);
    }
  });

  test("12 image demos and 6 video demos, ids unique", () => {
    expect(demosFor("image")).toHaveLength(12);
    expect(demosFor("video")).toHaveLength(6);
    expect(STUDIO_DEMOS).toHaveLength(18);
    expect(new Set(STUDIO_DEMOS.map((entry) => entry.id)).size).toBe(18);
  });

  test("every scene has a demo on both pages", () => {
    for (const mediaType of ["image", "video"] as const)
      for (const scene of DEMO_SCENES)
        expect(
          demosFor(mediaType).some((entry) => entry.scene === scene.id),
        ).toBe(true);
  });

  test("every entry is complete and its mode matches its media type", () => {
    for (const entry of STUDIO_DEMOS) {
      expect(entry.id).toMatch(/^(img|vid)-[a-z0-9-]+$/);
      expect(entry.version).toBeGreaterThanOrEqual(1);
      expect(entry.mode.endsWith(entry.mediaType)).toBe(true);
      for (const text of [entry.title, entry.alt, entry.prompt]) {
        expect(text.en.trim().length).toBeGreaterThan(0);
        expect(text["zh-CN"]).toMatch(/[一-鿿]/);
      }
      expect(entry.width).toBeGreaterThan(0);
      expect(entry.height).toBeGreaterThan(0);
      expect(entry.params.aspectRatio).toMatch(/^\d+:\d+$/);
      const [w, h] = entry.params.aspectRatio.split(":").map(Number);
      expect(Math.abs(entry.width / entry.height - w / h)).toBeLessThan(0.01);
    }
  });

  test("image demos use a workspace size, video demos a workspace duration", () => {
    for (const entry of demosFor("image")) {
      expect(entry.params.aspectRatio in IMAGE_SIZES).toBe(true);
      expect(entry.params.durationSeconds).toBeUndefined();
      expect(entry.durationSeconds).toBeUndefined();
    }
    for (const entry of demosFor("video")) {
      expect(VIDEO_DURATIONS).toContain(entry.params.durationSeconds!);
      expect(entry.durationSeconds).toBe(entry.params.durationSeconds);
      expect(entry.params.resolution).toMatch(/^(720|1080)p$/);
    }
  });

  test("the model id is the cover's own model, a known cover slug", () => {
    const slugs: readonly string[] = MODEL_COVER_ORDER;
    for (const entry of STUDIO_DEMOS) {
      expect(slugs).toContain(entry.modelId);
      expect(entry.localFallback).toBe(`/images/models/${entry.modelId}`);
    }
  });

  test("the twelve image demos show twelve different pictures", () => {
    const covers = demosFor("image").map((entry) => entry.localFallback);
    expect(new Set(covers).size).toBe(12);
  });

  test("no manifest text carries a price or a key", () => {
    const text = JSON.stringify(STUDIO_DEMOS);
    expect(text).not.toMatch(/\$\s?\d|¥\s?\d|\bUSD\b|sk-[A-Za-z0-9]/);
  });
});

describe("resolveDemoMediaUrl", () => {
  test("all 18 local fallbacks are real, non-empty files", () => {
    for (const entry of STUDIO_DEMOS) {
      const media = resolveDemoMediaUrl(entry, undefined);
      for (const path of [media.posterAvif, media.posterWebp]) {
        const file = join(PUBLIC, path);
        expect(existsSync(file)).toBe(true);
        expect(statSync(file).size).toBeGreaterThan(1000);
      }
    }
  });

  test("unset: local AVIF + WebP, no video URL, no external host", () => {
    for (const cdn of [undefined, null, "", "   "]) {
      for (const entry of STUDIO_DEMOS) {
        const media = resolveDemoMediaUrl(entry, cdn);
        expect(media.source).toBe("local");
        expect(media.posterAvif).toBe(`${entry.localFallback}.avif`);
        expect(media.posterWebp).toBe(`${entry.localFallback}.webp`);
        expect(media.previewVideoUrl).toBeNull();
        expect(media.width).toBe(480);
        expect(media.height).toBe(270);
        expect(JSON.stringify(media)).not.toContain("http");
      }
    }
  });

  test("configured: every URL is rooted at the CDN origin", () => {
    const media = resolveDemoMediaUrl(SAMPLE, "https://media.wanmo.ai");
    expect(media).toEqual({
      source: "cdn",
      posterAvif: `https://media.wanmo.ai/studio/demos/${SAMPLE.id}/v1/poster.avif`,
      posterWebp: `https://media.wanmo.ai/studio/demos/${SAMPLE.id}/v1/poster.webp`,
      previewVideoUrl: null,
      width: SAMPLE.width,
      height: SAMPLE.height,
    });
    const video = resolveDemoMediaUrl(VIDEO, "https://media.wanmo.ai");
    expect(video.previewVideoUrl).toBe(
      `https://media.wanmo.ai/studio/demos/${VIDEO.id}/v1/preview.mp4`,
    );
  });

  test("a trailing slash is stripped", () => {
    expect(normalizeDemoCdnOrigin("https://media.wanmo.ai/")).toBe(
      "https://media.wanmo.ai",
    );
    expect(normalizeDemoCdnOrigin("  https://media.wanmo.ai  ")).toBe(
      "https://media.wanmo.ai",
    );
    expect(
      resolveDemoMediaUrl(SAMPLE, "https://media.wanmo.ai/").posterAvif,
    ).toStartWith("https://media.wanmo.ai/studio/");
  });

  test("invalid, non-HTTPS and script values fall back to local files", () => {
    const rejected = [
      "http://media.wanmo.ai",
      "javascript:alert(1)",
      "JAVASCRIPT:alert(1)",
      "data:text/html,x",
      "//media.wanmo.ai",
      "media.wanmo.ai",
      "ftp://media.wanmo.ai",
      "https://",
      "https://user:pass@media.wanmo.ai",
      "https://media.wanmo.ai/some/path",
      "https://media.wanmo.ai/?x=1",
      "https://media.wanmo.ai/#frag",
      "https://media.wanmo.ai\\@evil.com/x",
      "not a url",
    ];
    for (const value of rejected) {
      expect(normalizeDemoCdnOrigin(value)).toBeNull();
      const media = resolveDemoMediaUrl(VIDEO, value);
      expect(media.source).toBe("local");
      expect(media.posterAvif).toStartWith("/images/models/");
      expect(media.previewVideoUrl).toBeNull();
    }
  });

  test("the default argument reads NEXT_PUBLIC_DEMO_CDN_ORIGIN", () => {
    const previous = process.env.NEXT_PUBLIC_DEMO_CDN_ORIGIN;
    try {
      delete process.env.NEXT_PUBLIC_DEMO_CDN_ORIGIN;
      expect(resolveDemoMediaUrl(SAMPLE).source).toBe("local");
      process.env.NEXT_PUBLIC_DEMO_CDN_ORIGIN = "https://cdn.example.com/";
      expect(resolveDemoMediaUrl(SAMPLE).posterAvif).toStartWith(
        "https://cdn.example.com/studio/demos/",
      );
      process.env.NEXT_PUBLIC_DEMO_CDN_ORIGIN = "http://cdn.example.com";
      expect(resolveDemoMediaUrl(SAMPLE).source).toBe("local");
    } finally {
      if (previous === undefined)
        delete process.env.NEXT_PUBLIC_DEMO_CDN_ORIGIN;
      else process.env.NEXT_PUBLIC_DEMO_CDN_ORIGIN = previous;
    }
  });
});

describe("resolveStudioTemplate", () => {
  test("a known id resolves, with or without its version", () => {
    expect(resolveStudioTemplate(SAMPLE.id)).toEqual({
      demo: SAMPLE,
      stale: false,
    });
    expect(resolveStudioTemplate(SAMPLE.id, "1")?.stale).toBe(false);
    expect(resolveStudioTemplate(SAMPLE.id, 1)?.stale).toBe(false);
    expect(resolveStudioTemplate([SAMPLE.id, "x"], ["1"])?.demo).toBe(SAMPLE);
  });

  test("another version loads the current preset and says so", () => {
    expect(resolveStudioTemplate(SAMPLE.id, "7")).toEqual({
      demo: SAMPLE,
      stale: true,
    });
  });

  test("a malformed version is ignored, never trusted", () => {
    for (const version of ["abc", "-1", "1.5", "0", "1e3", "", {}, null])
      expect(resolveStudioTemplate(SAMPLE.id, version)?.stale).toBe(false);
  });

  test("unknown and tampered ids resolve to nothing", () => {
    const hostile = [
      "",
      "nope",
      "IMG-ECOM-SNEAKER",
      `${SAMPLE.id} `,
      `${SAMPLE.id}/../x`,
      "../../etc/passwd",
      "<script>alert(1)</script>",
      "javascript:alert(1)",
      "https://evil.com",
      "__proto__",
      "constructor",
      "a".repeat(200),
      42,
      null,
      undefined,
      { id: SAMPLE.id },
    ];
    for (const value of hostile)
      expect(resolveStudioTemplate(value)).toBeNull();
  });
});

describe("buildSafeStudioHref", () => {
  const flat = (href: ReturnType<typeof buildSafeStudioHref>) =>
    JSON.stringify(href);

  test("a template link carries the id and the manifest version only", () => {
    expect(buildSafeStudioHref({ templateId: SAMPLE.id })).toEqual({
      pathname: "/create",
      query: { tab: SAMPLE.mediaType, template: SAMPLE.id, v: "1" },
    });
    // The manifest's version wins over whatever the caller passed.
    expect(
      buildSafeStudioHref({ templateId: SAMPLE.id, version: 99 }).query,
    ).toEqual({ tab: SAMPLE.mediaType, template: SAMPLE.id, v: "1" });
  });

  test("a model link carries the model id only", () => {
    expect(buildSafeStudioHref({ model: "gpt-image-2" })).toEqual({
      pathname: "/create",
      query: { model: "gpt-image-2" },
    });
    expect(
      buildSafeStudioHref({ model: "doubao-seedream-5-5-261028:free" }).query,
    ).toEqual({ model: "doubao-seedream-5-5-261028:free" });
  });

  test("an unknown template or a hostile model degrades to plain /create", () => {
    expect(buildSafeStudioHref({ templateId: "nope" })).toEqual({
      pathname: "/create",
    });
    expect(buildSafeStudioHref()).toEqual({ pathname: "/create" });
    for (const model of [
      "a b",
      "x?prompt=secret",
      "x&key=sk-123",
      "https://evil.com/x y",
      "<img>",
      "a".repeat(200),
      "",
      null,
    ]) {
      expect(sanitizeStudioModelId(model)).toBeNull();
      expect(buildSafeStudioHref({ model })).toEqual({ pathname: "/create" });
    }
  });

  test("no link ever carries a prompt, an asset URL or a key", () => {
    const extra = {
      prompt: "my private prompt",
      apiKey: "sk-secret",
      image: "https://private.example.com/a.png",
    };
    for (const entry of STUDIO_DEMOS) {
      const href = buildSafeStudioHref({
        ...extra,
        templateId: entry.id,
        version: entry.version,
        model: entry.modelId,
      } as Parameters<typeof buildSafeStudioHref>[0]);
      expect(Object.keys(href.query ?? {}).sort()).toEqual([
        "tab",
        "template",
        "v",
      ]);
      const text = flat(href);
      expect(text).not.toContain(entry.prompt.en.slice(0, 24));
      expect(text).not.toContain(entry.prompt["zh-CN"].slice(0, 8));
      expect(text).not.toMatch(/sk-|private|https?:|prompt|api.?key/i);
    }
  });
});

describe("studioApiSnippets", () => {
  const input = (entry: StudioDemo) => ({
    mediaType: entry.mediaType,
    model: entry.modelId,
    prompt: entry.prompt.en,
    aspectRatio: entry.params.aspectRatio,
    apiUrl: "https://api.wanmo.ai/",
    siteOrigin: "https://staging.example.com/",
    keyVar: "WANMO_API_KEY",
  });

  test("three samples, on the request's own site, key from the environment", () => {
    for (const entry of [SAMPLE, VIDEO]) {
      const snippets = studioApiSnippets(input(entry));
      expect(snippets.map((snippet) => snippet.id)).toEqual([
        "curl",
        "typescript",
        "python",
      ]);
      for (const snippet of snippets) {
        expect(snippet.code).toContain("https://staging.example.com/token");
        expect(snippet.code).toContain("WANMO_API_KEY");
        expect(snippet.code).toContain(entry.modelId);
        expect(snippet.code).not.toMatch(/sk-[A-Za-z0-9]{6}/);
        expect(snippet.code).not.toContain("//v1");
      }
    }
  });

  test("an image sample posts a size, a video sample only model and prompt", () => {
    const image = studioApiSnippets(input(SAMPLE))[0].code;
    expect(image).toContain("https://api.wanmo.ai/v1/images/generations");
    expect(image).toContain('"size": "1024x1024"');
    const video = studioApiSnippets(input(VIDEO))[0].code;
    expect(video).toContain("https://api.wanmo.ai/v1/video/generations");
    expect(video).not.toMatch(/"size"|"seconds"|"duration"/);
  });
});
