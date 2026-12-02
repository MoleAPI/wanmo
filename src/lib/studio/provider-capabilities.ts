import type { ImageParams, PricingCatalogModel } from "@/openapi";

export type ProviderModel = Pick<
  PricingCatalogModel,
  "model_name" | "metadata"
>;
export const IMAGE_RATIOS = [
  "1:1",
  "3:2",
  "2:3",
  "4:3",
  "3:4",
  "16:9",
  "9:16",
  "21:9",
] as const;

/** Explicit catalog capabilities win; family defaults cover an absent or empty block. */
export function providerImageParams(
  model: ProviderModel,
): Partial<ImageParams> {
  const published = model.metadata?.imageParams;
  if (published && Object.keys(published).length) return published;
  const name = model.model_name.toLowerCase();
  const openai = /gpt-image-/.test(name);
  const gemini = /gemini.*(?:image|nano-banana)/.test(name);
  const seedream = /seedream/.test(name);
  const imagen = /imagen/.test(name);
  const diffusion = /flux|diffusion|sdxl/.test(name);
  return {
    endpoint: gemini ? "openai" : "image-generation",
    supportsSize: true,
    supportsReferences: !imagen,
    supportsSeedImage: !imagen,
    maxReferenceImages: imagen
      ? 0
      : openai
        ? 10
        : gemini
          ? 10
          : seedream
            ? 4
            : 1,
    supportsMaskImage: openai || diffusion,
    supportsStrength: diffusion,
    supportsSeed: diffusion || seedream,
    qualityChoices: openai ? ["auto", "low", "medium", "high"] : undefined,
    backgroundChoices: openai ? ["auto", "transparent", "opaque"] : undefined,
    outputFormatChoices: openai ? ["png", "webp", "jpeg"] : undefined,
  };
}

export function providerCapabilities(model: ProviderModel, video = false) {
  const name = model.model_name.toLowerCase();
  const image = providerImageParams(model);
  const videoFamily = /veo|sora|kling|seedance|hailuo|wan[-\d]/.test(name);
  const videoImages =
    model.metadata?.inputModalities?.includes("image") ?? videoFamily;
  return {
    image,
    aspectRatios: video ? ["16:9", "9:16", "1:1"] : IMAGE_RATIOS,
    resolutions: video
      ? ["720p", "1080p"]
      : /seedream/.test(name)
        ? ["1K", "1.5K", "2K"]
        : /gemini|imagen/.test(name)
          ? ["1K", "2K", "4K"]
          : ["1024px", "2K"],
    durations: video ? [4, 5, 6, 8, 10] : [],
    referenceImages: video
      ? videoImages
        ? /veo|seedance/.test(name)
          ? 3
          : 1
        : 0
      : image.supportsReferences
        ? Math.min(10, Math.max(1, image.maxReferenceImages ?? 1))
        : image.supportsSeedImage
          ? 1
          : 0,
    customPixels: !video && !!image.supportsSize,
    pixelStep: 16,
    minEdge: 256,
    maxEdge: /seedream/.test(name) ? 4096 : 4096,
  };
}

export type SizeConfig = {
  mode: "auto" | "ratio" | "custom";
  width: number;
  height: number;
};

export function normalizePixels(
  width: number,
  height: number,
  model: ProviderModel,
) {
  const caps = providerCapabilities(model);
  const edge = (value: number) =>
    Math.min(
      caps.maxEdge,
      Math.max(
        caps.minEdge,
        Math.round((Number.isFinite(value) ? value : 1024) / caps.pixelStep) *
          caps.pixelStep,
      ),
    );
  const w = edge(width),
    h = edge(height);
  return { width: Math.min(w, h * 4), height: Math.min(h, w * 4) };
}

export function ratioPixels(ratio: string | null, resolution: string | null) {
  const [w, h] = (ratio ?? "1:1").split(":").map(Number);
  const edge =
    resolution === "4K"
      ? 4096
      : resolution === "2K"
        ? 2048
        : resolution === "1.5K"
          ? 1536
          : 1024;
  return {
    width: Math.round((edge * w) / Math.max(w, h) / 16) * 16,
    height: Math.round((edge * h) / Math.max(w, h) / 16) * 16,
  };
}
