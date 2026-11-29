import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  capabilityTags,
  fallbackCoverStyle,
  FALLBACK_VARIANTS,
  multimodalPriceUnit,
  resolveMultimodalCover,
  SHARED_COVER_ORDER,
} from "./multimodal-cover";

const PUBLIC = join(import.meta.dir, "../../../public");
const COVER_DIR = join(PUBLIC, "images/models");

describe("resolveMultimodalCover", () => {
  const raster: [string, "image" | "video" | "audio", string][] = [
    ["OpenAI", "image", "openai-image"],
    ["openai", "audio", "openai-audio"],
    ["Google", "image", "google-image"],
    ["Vertex AI", "image", "google-image"],
    ["Google", "video", "google-video"],
    ["ByteDance", "image", "bytedance-image"],
    ["Volcengine", "image", "bytedance-image"],
  ];
  for (const [vendor, modality, key] of raster)
    it(`${vendor} ${modality} -> ${key}`, () => {
      const cover = resolveMultimodalCover(vendor, modality);
      expect(cover).toEqual({
        kind: "raster",
        key: SHARED_COVER_ORDER.find((k) => k === key)!,
        avif: `/images/models/${key}.avif`,
        webp: `/images/models/${key}.webp`,
      });
    });

  it("every other vendor x modality gets a deterministic CSS cover", () => {
    for (const [vendor, modality] of [
      ["Kling", "video"],
      ["MiniMax", "audio"],
      ["Black Forest Labs", "image"],
      ["Runway", "video"],
      ["ByteDance", "video"],
      ["OpenAI", "video"],
      ["Google", "audio"],
      ["Unknown", "image"],
      ["", "audio"],
    ] as const) {
      const a = resolveMultimodalCover(vendor, modality);
      const b = resolveMultimodalCover(vendor, modality);
      expect(a.kind).toBe("fallback");
      expect(a).toEqual(b);
      if (a.kind === "fallback") {
        expect(a.variant).toBeGreaterThanOrEqual(0);
        expect(a.variant).toBeLessThan(FALLBACK_VARIANTS);
      }
    }
  });

  it("fallback colours are theme tokens, never literals", () => {
    for (let v = 0; v < FALLBACK_VARIANTS; v++) {
      const style = fallbackCoverStyle(v);
      expect(style.from).toMatch(/^var\(--[a-z0-9-]+\)$/);
      expect(style.to).toMatch(/^var\(--[a-z0-9-]+\)$/);
    }
  });
});

describe("shared cover assets", () => {
  it("every shared key ships a 480x270 AVIF and WebP pair", () => {
    for (const key of SHARED_COVER_ORDER) {
      expect(existsSync(join(COVER_DIR, `${key}.avif`))).toBe(true);
      expect(existsSync(join(COVER_DIR, `${key}.webp`))).toBe(true);
    }
  });

  it("stays inside the byte budget (AVIF <= 18 KB, WebP <= 25 KB, 150 KB total)", () => {
    let total = 0;
    for (const file of readdirSync(COVER_DIR)) {
      const size = statSync(join(COVER_DIR, file)).size;
      total += size;
      if (file.endsWith(".avif")) expect(size).toBeLessThanOrEqual(18 * 1024);
      else if (file.endsWith(".webp"))
        expect(size).toBeLessThanOrEqual(25 * 1024);
      else throw new Error(`unexpected file in images/models: ${file}`);
    }
    expect(total).toBeLessThanOrEqual(150 * 1024);
  });
});

describe("capabilityTags", () => {
  const tags = (model_name: string, type = "text", inputs?: string[]) =>
    capabilityTags({
      model_name,
      type,
      metadata: inputs ? { releaseTs: 0, inputModalities: inputs } : undefined,
    });

  it("reads tags off the model id and catalog metadata only", () => {
    expect(tags("veo-3.0-generate-001")).toEqual(["video-generation"]);
    expect(tags("wan-2.5-i2v")).toEqual(["video-generation", "image-to-video"]);
    expect(tags("gpt-image-1")).toEqual(["image-generation"]);
    expect(tags("seedream-4.0")).toEqual(["image-generation"]);
    expect(tags("qwen-image-edit")).toEqual(["image-generation", "image-edit"]);
    expect(tags("gemini-2.5-flash-image", "image", ["text", "image"])).toEqual([
      "image-generation",
      "image-edit",
    ]);
    expect(tags("gpt-4o-transcribe")).toEqual(["speech-to-text"]);
    expect(tags("whisper-1")).toEqual(["speech-to-text"]);
    expect(tags("tts-1-hd")).toEqual(["text-to-speech"]);
    expect(tags("gpt-4o-mini-tts")).toEqual(["text-to-speech"]);
    expect(tags("gpt-4o-audio-preview")).toEqual(["native-audio"]);
  });

  it("text models carry no multimodal tags", () => {
    expect(tags("gpt-4o")).toEqual([]);
    expect(tags("claude-opus-4-5")).toEqual([]);
  });

  it("never fabricates resolution, frame-rate or quality claims", () => {
    const all = [
      "veo-3-4k-60fps",
      "imagen-4.0-ultra-hd",
      "sora-2-pro",
      "gpt-image-1",
    ].flatMap((name) => tags(name));
    for (const tag of all) expect(tag).not.toMatch(/4k|fps|hd|ultra|pro/i);
  });
});

describe("multimodalPriceUnit", () => {
  const model = (model_name: string, is_fixed_price: boolean) => ({
    model_name,
    type: "text",
    is_fixed_price,
  });
  it("token pricing quotes per 1M tokens", () => {
    expect(
      multimodalPriceUnit(
        model("gpt-image-1", false),
        "usd_per_million_tokens",
      ),
    ).toBe("million");
  });
  it("fixed pricing follows the offer, then the catalog convention", () => {
    expect(multimodalPriceUnit(model("dall-e-3", true), "usd_per_image")).toBe(
      "image",
    );
    expect(multimodalPriceUnit(model("veo-3", true), "usd_per_call")).toBe(
      "second",
    );
    expect(multimodalPriceUnit(model("tts-1", true), "usd_per_call")).toBe(
      "request",
    );
    expect(multimodalPriceUnit(model("tts-1", false), "usd_per_call")).toBe(
      "request",
    );
  });
});
