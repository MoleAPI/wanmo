import { describe, expect, it } from "bun:test";
import {
  countByOutputModality,
  deriveOutputModality,
  inferModalityFromName,
} from "./model-modality";

describe("inferModalityFromName", () => {
  const cases: [string, string][] = [
    ["veo-3.0-generate-001", "video"],
    ["veo-3-fast", "video"],
    ["sora-2", "video"],
    ["kling-v2.1", "video"],
    ["seedance-1-pro", "video"],
    ["wan2.5-t2v-preview", "video"],
    ["minimax-video-01", "video"],
    ["hunyuan-video", "video"],
    ["gpt-4o-image", "image"],
    ["gemini-2.5-flash-image-preview", "image"],
    ["seedream-4.0", "image"],
    ["imagen-4.0-generate", "image"],
    ["dall-e-3", "image"],
    ["gpt-image-1", "image"],
    ["flux-2-dev:free", "image"],
    ["qwen-image-edit", "image"],
    ["nano-banana", "image"],
    // Vendor-prefixed brand ids, as the live catalog ships them.
    ["doubao-seedream-5-5-261028", "image"],
    ["gemini-nano-banana-2.1", "image"],
    ["doubao-seedance-1-0-pro", "video"],
    ["text-embedding-3-small", "embedding"],
    ["gemini-embedding-001", "embedding"],
    ["bge-m3", "embedding"],
    ["jina-embeddings-v3", "embedding"],
    ["embed-english-v3.0", "embedding"],
    ["gpt-4o-audio-preview", "audio"],
    ["gpt-4o-transcribe", "audio"],
    ["gpt-4o-mini-transcribe", "audio"],
    ["whisper-1", "audio"],
    ["tts-1-hd", "audio"],
    ["gpt-4o-mini-tts", "audio"],
    ["gemini-2.5-flash-preview-tts", "audio"],
    ["openai/whisper-large-v3", "audio"],
  ];
  for (const [name, expected] of cases) {
    it(`${name} -> ${expected}`, () => {
      expect(inferModalityFromName(name, "text")).toBe(expected);
      expect(inferModalityFromName(name, undefined)).toBe(expected);
    });
  }

  it("keeps ordinary LLMs as text", () => {
    for (const name of [
      "claude-sonnet-4-5",
      "gpt-5",
      "deepseek-v4.1-flash-1017:free",
      "glm-5.3",
      "qwen3-coder-480b",
      "gemini-2.5-pro",
      "minimax-m2",
      "kimi-k2",
      "wan-chat",
    ])
      expect(inferModalityFromName(name, "text")).toBe("text");
  });

  it("never overrides an explicit non-text type from the gateway", () => {
    expect(inferModalityFromName("gpt-5", "image")).toBe("image");
    expect(inferModalityFromName("veo-3", "audio")).toBe("audio");
    expect(inferModalityFromName("whisper-1", "embedding")).toBe("embedding");
  });

  it("treats an unknown type like a missing one", () => {
    expect(inferModalityFromName("veo-3", "")).toBe("video");
    expect(inferModalityFromName("veo-3", "weird")).toBe("video");
    expect(inferModalityFromName(undefined, "text")).toBe("text");
  });
});

describe("deriveOutputModality with the name fallback", () => {
  it("files mistyped media models under their real modality", () => {
    const models = [
      { model_name: "veo-3", type: "text" },
      { model_name: "seedream-4.0", type: "text" },
      { model_name: "text-embedding-3-large", type: "text" },
      { model_name: "gpt-4o-transcribe", type: "text" },
      { model_name: "claude-opus-4-5", type: "text" },
    ];
    expect(models.map(deriveOutputModality)).toEqual([
      "video",
      "image",
      "embeddings",
      "audio",
      "text",
    ]);
    expect(countByOutputModality(models)).toEqual({
      text: 1,
      image: 1,
      audio: 1,
      video: 1,
      embeddings: 1,
      decisions: 0,
    });
  });

  it("still honours metadata output modalities", () => {
    expect(
      deriveOutputModality({
        model_name: "some-model",
        type: "text",
        metadata: { releaseTs: 0, outputModalities: ["image"] },
      }),
    ).toBe("image");
  });
});
