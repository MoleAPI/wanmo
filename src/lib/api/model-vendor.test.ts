import { describe, expect, it } from "bun:test";
import { modelHref } from "@/lib/utils/base";
import {
  inferVendorFromName,
  resolveModelVendor,
  withResolvedVendor,
} from "./model-vendor";

describe("inferVendorFromName", () => {
  const cases: [string, string][] = [
    ["veo-3.0-generate-001", "Google"],
    ["veo-3-fast", "Google"],
    ["imagen-4.0-generate", "Google"],
    ["gemini-2.5-flash-image-preview", "Google"],
    ["google/veo-3", "Google"],
    ["doubao-seedream-4-0-250828", "ByteDance"],
    ["doubao-seed-1.6", "ByteDance"],
    ["seedream-4.0", "ByteDance"],
    ["seedance-1-pro", "ByteDance"],
    ["seedance-1-lite:free", "ByteDance"],
    ["gpt-image-1", "OpenAI"],
    ["dall-e-3", "OpenAI"],
    ["whisper-1", "OpenAI"],
    ["tts-1-hd", "OpenAI"],
    ["sora-2", "OpenAI"],
    ["o3-mini", "OpenAI"],
    ["o1", "OpenAI"],
    ["o4-mini", "OpenAI"],
    ["claude-opus-4-5", "Anthropic"],
    ["kling-v2.1", "Kling"],
    ["flux-2-dev", "Black Forest Labs"],
    ["minimax-video-01", "MiniMax"],
    ["hailuo-02", "MiniMax"],
    ["qwen-image-edit", "Alibaba"],
    ["wan-2.5-t2v", "Alibaba"],
    ["deepseek-v3.2", "DeepSeek"],
  ];
  for (const [name, vendor] of cases)
    it(`${name} -> ${vendor}`, () => {
      expect(inferVendorFromName(name)).toBe(vendor);
    });

  it("returns null when the id does not name its owner", () => {
    for (const name of ["", "my-custom-model", "wanx-v1", "omni-x", "o2-foo"])
      expect(inferVendorFromName(name)).toBeNull();
    expect(inferVendorFromName(undefined)).toBeNull();
  });
});

describe("resolveModelVendor", () => {
  it("fills an Unknown or empty vendor from the id", () => {
    expect(resolveModelVendor("Unknown", "veo-3")).toBe("Google");
    expect(resolveModelVendor("unknown", "doubao-seedream-4-0")).toBe(
      "ByteDance",
    );
    expect(resolveModelVendor("", "seedance-1-pro")).toBe("ByteDance");
    expect(resolveModelVendor(undefined, "seedream-4.0")).toBe("ByteDance");
    expect(resolveModelVendor(null, "veo-3")).toBe("Google");
  });

  it("never overrides a real vendor from the gateway", () => {
    expect(resolveModelVendor("Vertex", "veo-3")).toBe("Vertex");
    expect(resolveModelVendor("OpenRouter", "gpt-4o")).toBe("OpenRouter");
    expect(resolveModelVendor("Volcengine", "doubao-seedream-4-0")).toBe(
      "Volcengine",
    );
  });

  it("keeps Unknown when nothing can be inferred", () => {
    expect(resolveModelVendor("Unknown", "my-custom-model")).toBe("Unknown");
  });
});

describe("withResolvedVendor", () => {
  it("returns the same object when the vendor is already real", () => {
    const row = { model_name: "veo-3", vendor: "Google" };
    expect(withResolvedVendor(row)).toBe(row);
  });

  it("copies the row with the inferred vendor", () => {
    const row = { model_name: "veo-3", vendor: "Unknown", type: "video" };
    expect(withResolvedVendor(row)).toEqual({
      model_name: "veo-3",
      vendor: "Google",
      type: "video",
    });
    expect(row.vendor).toBe("Unknown");
  });
});

describe("modelHref with an Unknown vendor", () => {
  it("links under the inferred vendor instead of /models/unknown", () => {
    expect(modelHref("veo-3", "Unknown").params.slug[0]).toBe("google");
    expect(modelHref("doubao-seedream-4-0", "").params.slug[0]).toBe(
      "bytedance",
    );
    expect(modelHref("my-custom-model", "Unknown").params.slug[0]).toBe(
      "unknown",
    );
    expect(modelHref("gpt-4o", "OpenAI").params.slug[0]).toBe("openai");
  });
});
