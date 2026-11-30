import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  capabilityTags,
  fnv1a32,
  MODEL_COVER_ORDER,
  modelCoverSlug,
  multimodalPriceUnit,
  proceduralArt,
  proceduralSignature,
  resolveMultimodalCover,
  type MultimodalModality,
} from "./multimodal-cover";

const PUBLIC = join(import.meta.dir, "../../../public");
const COVER_DIR = join(PUBLIC, "images/models");

// The live image / video / audio catalog (2026-11-29). Each one ships its own
// cover; adding a model here without its files fails the asset tests below.
const LIVE: [string, MultimodalModality][] = [
  ["doubao-seedream-5-5-261028", "image"],
  ["gemini-2.5-flash-image", "image"],
  ["gemini-3-pro-image", "image"],
  ["gemini-3-pro-image-preview", "image"],
  ["gemini-3.1-flash-image", "image"],
  ["gemini-3.1-flash-image-preview", "image"],
  ["gemini-3.1-flash-lite-image", "image"],
  ["gemini-nano-banana-2.1", "image"],
  ["veo-3.0-fast-generate-001", "video"],
  ["veo-3.0-generate-001", "video"],
  ["veo-3.1-fast-generate-preview", "video"],
  ["veo-3.1-generate-preview", "video"],
  ["gpt-4o-mini-transcribe", "audio"],
  ["gpt-4o-transcribe-diarize", "audio"],
  ["gpt-audio", "audio"],
  ["gpt-audio-1.5", "audio"],
  ["gpt-image-1.5", "image"],
  ["gpt-image-2", "image"],
  ["gpt-image-2.5-flare", "image"],
  ["gpt-image-2.5-sunburst", "image"],
  ["gpt-image-2.6-flare", "image"],
  ["gpt-image-2.6-sunburst", "image"],
];

/** Width x height read from the file itself (WebP VP8/VP8L/VP8X, AVIF ispe). */
function dimensions(file: string): [number, number] {
  const b = readFileSync(file);
  if (b.toString("ascii", 8, 12) === "WEBP") {
    const chunk = b.toString("ascii", 12, 16);
    if (chunk === "VP8 ")
      return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (chunk === "VP8L") {
      const bits = b.readUInt32LE(21);
      return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
    }
    return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  }
  const ispe = b.indexOf("ispe");
  if (ispe < 0) throw new Error(`no ispe box in ${file}`);
  return [b.readUInt32BE(ispe + 8), b.readUInt32BE(ispe + 12)];
}

describe("one model, one cover (spec v2.3 §6.9)", () => {
  it("the live catalog is exactly the cover list", () => {
    expect(LIVE.map(([name]) => name)).toEqual([...MODEL_COVER_ORDER]);
  });

  for (const [name, modality] of LIVE)
    it(`${name} -> its own file`, () => {
      expect(resolveMultimodalCover(name, modality)).toEqual({
        kind: "raster",
        slug: MODEL_COVER_ORDER.find((s) => s === name)!,
        avif: `/images/models/${name}.avif`,
        webp: `/images/models/${name}.webp`,
      });
    });

  it("22 models, 22 distinct files, 0 collisions", () => {
    const covers = LIVE.map(([name, modality]) =>
      resolveMultimodalCover(name, modality),
    );
    const webp = covers.map((c) => (c.kind === "raster" ? c.webp : ""));
    const avif = covers.map((c) => (c.kind === "raster" ? c.avif : ""));
    expect(new Set(webp).size).toBe(LIVE.length);
    expect(new Set(avif).size).toBe(LIVE.length);
    expect(webp).not.toContain("");
  });

  it("matches the trimmed, lowercased id and nothing looser", () => {
    expect(modelCoverSlug("  GPT-Image-2 ")).toBe("gpt-image-2");
    // A variant or routed id is another model: it never borrows the file.
    expect(modelCoverSlug("gpt-image-2:free")).toBe(null);
    expect(modelCoverSlug("openai/gpt-image-2")).toBe(null);
    expect(modelCoverSlug("gpt-image-2-mini")).toBe(null);
  });

  it("the vendor never picks the picture", () => {
    const a = resolveMultimodalCover("gpt-image-2", "image");
    expect(a.kind).toBe("raster");
    expect(resolveMultimodalCover("gpt-image-3", "image").kind).toBe(
      "procedural",
    );
  });
});

describe("cover assets", () => {
  it("every slug ships a 480x270 AVIF + WebP pair inside the budget", () => {
    for (const slug of MODEL_COVER_ORDER) {
      const avif = join(COVER_DIR, `${slug}.avif`);
      const webp = join(COVER_DIR, `${slug}.webp`);
      expect(existsSync(avif)).toBe(true);
      expect(existsSync(webp)).toBe(true);
      expect(statSync(avif).size).toBeLessThanOrEqual(14 * 1024);
      expect(statSync(webp).size).toBeLessThanOrEqual(22 * 1024);
      expect(dimensions(avif)).toEqual([480, 270]);
      expect(dimensions(webp)).toEqual([480, 270]);
    }
  });

  it("no orphan or shared file in images/models", () => {
    const expected = new Set(
      MODEL_COVER_ORDER.flatMap((s) => [`${s}.avif`, `${s}.webp`]),
    );
    const files = readdirSync(COVER_DIR);
    expect(new Set(files)).toEqual(expected);
    let total = 0;
    for (const file of files) total += statSync(join(COVER_DIR, file)).size;
    expect(total).toBeLessThanOrEqual(400 * 1024);
  });

  it("distinct bytes too, not 22 names for one picture", () => {
    for (const ext of ["avif", "webp"]) {
      const hashes = MODEL_COVER_ORDER.map((s) =>
        new Bun.CryptoHasher("sha256")
          .update(readFileSync(join(COVER_DIR, `${s}.${ext}`)))
          .digest("hex"),
      );
      expect(new Set(hashes).size).toBe(MODEL_COVER_ORDER.length);
    }
  });
});

describe("procedural cover for a model without artwork", () => {
  const SIBLINGS: [string, string, MultimodalModality][] = [
    ["kling-1.6", "kling-2.0", "video"],
    ["flux-schnell", "flux-pro", "image"],
    ["sora-2", "sora-2-pro", "video"],
    ["minimax-video-01", "minimax-video-02", "video"],
    ["suno-v4", "suno-v5", "audio"],
    ["gpt-image-2:free", "gpt-image-3", "image"],
  ];

  it("FNV-1a matches the reference vectors", () => {
    expect(fnv1a32("")).toBe(0x811c9dc5);
    expect(fnv1a32("a")).toBe(0xe40c292c);
    expect(fnv1a32("foobar")).toBe(0xbf9cf968);
  });

  for (const [a, b, modality] of SIBLINGS)
    it(`${a} and ${b} (same vendor and modality) draw different covers`, () => {
      const ca = resolveMultimodalCover(a, modality);
      const cb = resolveMultimodalCover(b, modality);
      expect(ca.kind).toBe("procedural");
      expect(cb.kind).toBe("procedural");
      if (ca.kind !== "procedural" || cb.kind !== "procedural") return;
      expect(proceduralSignature(ca.art)).not.toBe(proceduralSignature(cb.art));
      // Visibly different, not only a different seed.
      const visible = (art: typeof ca.art) =>
        proceduralSignature(art).split(":").slice(1).join(":");
      expect(visible(ca.art)).not.toBe(visible(cb.art));
    });

  it("is deterministic and ignores case and padding", () => {
    expect(proceduralArt("Kling-2.0 ", "video")).toEqual(
      proceduralArt("kling-2.0", "video"),
    );
  });

  it("100 future ids yield 100 distinct signatures across all six patterns", () => {
    const arts = Array.from({ length: 100 }, (_, i) =>
      proceduralArt(`future-model-${i}`, "image"),
    );
    expect(new Set(arts.map(proceduralSignature)).size).toBe(100);
    expect(new Set(arts.map((a) => a.pattern)).size).toBe(6);
  });

  it("parameters stay in range and colours are theme variables", () => {
    for (let i = 0; i < 200; i++) {
      const modality = (["image", "video", "audio"] as const)[i % 3];
      const art = proceduralArt(`m-${i}`, modality);
      expect(art.angle).toBeGreaterThanOrEqual(0);
      expect(art.angle).toBeLessThan(360);
      expect(art.scale).toBeGreaterThanOrEqual(0.8);
      expect(art.scale).toBeLessThanOrEqual(1.4);
      expect(Math.abs(art.dx)).toBeLessThanOrEqual(48);
      expect(Math.abs(art.dy)).toBeLessThanOrEqual(27);
      expect(art.density).toBeGreaterThanOrEqual(5);
      expect(art.density).toBeLessThanOrEqual(10);
      expect(art.opacity).toBeGreaterThanOrEqual(0.2);
      expect(art.opacity).toBeLessThanOrEqual(0.45);
      expect(art.tint).toBe(`var(--wm-mod-${modality})`);
    }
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
    expect(tags("wan-2.5-i2v", "video", ["text", "image"])).toEqual([
      "video-generation",
      "image-to-video",
    ]);
    expect(tags("gpt-image-1")).toEqual(["image-generation"]);
    expect(tags("seedream-4.0")).toEqual(["image-generation"]);
    expect(tags("qwen-image-edit", "image", ["text", "image"])).toEqual([
      "image-generation",
      "image-edit",
    ]);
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
