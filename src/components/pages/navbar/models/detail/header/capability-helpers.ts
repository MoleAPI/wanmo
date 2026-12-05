import type { ModelMetadata } from "@/openapi";
import type { TranslationKey } from "@/lib/config/constants";
import type { IconName } from "@/lib/config/icon-map";

const CAPABILITY_ORDER: [keyof ModelMetadata, TranslationKey, IconName][] = [
  ["isReasoning", "MODELS.CAPABILITY.REASONING", "brain"],
  ["supportsTools", "MODELS.CAPABILITY.TOOLS", "wrench"],
  ["supportsParallelTools", "MODELS.CAPABILITY.PARALLEL_TOOLS", "wrench"],
  ["supportsVision", "MODELS.CAPABILITY.VISION", "eye"],
  ["supportsAudio", "MODELS.CAPABILITY.AUDIO_IN", "mic"],
  ["supportsAudioOutput", "MODELS.CAPABILITY.AUDIO_OUT", "music"],
  ["supportsVideo", "MODELS.CAPABILITY.VIDEO_IN", "video"],
  ["supportsPdf", "MODELS.CAPABILITY.FILES", "file-text"],
  ["supportsCache", "MODELS.CAPABILITY.CACHE", "database"],
  ["supportsResponseFormat", "MODELS.CAPABILITY.STRUCTURED", "code"],
  ["supportsWebSearch", "MODELS.CAPABILITY.WEB_SEARCH", "globe"],
  ["supportsComputerUse", "MODELS.CAPABILITY.COMPUTER_USE", "monitor"],
  ["supportsAssistantPrefill", "MODELS.CAPABILITY.PREFILL", "pencil"],
  ["supportsCodeExecution", "MODELS.CAPABILITY.CODE_EXEC", "terminal"],
  ["supportsFileSearch", "MODELS.CAPABILITY.FILE_SEARCH", "search"],
  ["supportsServiceTier", "MODELS.CAPABILITY.SERVICE_TIER", "layers"],
  ["supportsUrlContext", "MODELS.CAPABILITY.URL_CONTEXT", "link"],
  ["supportsNativeStreaming", "MODELS.CAPABILITY.STREAMING", "activity"],
  ["supportsNativeStructuredOutput", "MODELS.CAPABILITY.NATIVE_JSON", "code"],
  ["supportsSystemMessages", "MODELS.CAPABILITY.SYSTEM_MSG", "message-square"],
];

export type CapabilityChip = {
  labelKey: TranslationKey;
  icon: IconName;
  count?: number;
};

// Only the catalog's agreed vocabulary is evidence; arbitrary tags are not.
const CAPABILITY_TAGS: Partial<Record<keyof ModelMetadata, string>> = {
  isReasoning: "Reasoning",
  supportsTools: "Tools",
  supportsParallelTools: "ParallelTools",
  supportsVision: "Vision",
  supportsAudio: "AudioInput",
  supportsAudioOutput: "AudioOutput",
  supportsVideo: "VideoInput",
  supportsPdf: "Files",
  supportsCache: "Cache",
  supportsResponseFormat: "StructuredOutput",
  supportsWebSearch: "WebSearch",
  supportsComputerUse: "ComputerUse",
  supportsCodeExecution: "CodeExecution",
  supportsFileSearch: "FileSearch",
  supportsNativeStreaming: "Streaming",
};

export const MODALITY_INFO: Record<
  string,
  { icon: IconName; label: TranslationKey }
> = {
  text: { icon: "type", label: "MODELS.MODALITY.TEXT" },
  image: { icon: "image", label: "MODELS.MODALITY.IMAGE" },
  audio: { icon: "mic", label: "MODELS.MODALITY.AUDIO" },
  video: { icon: "video", label: "MODELS.MODALITY.VIDEO" },
  file: { icon: "file", label: "MODELS.MODALITY.FILE" },
  embeddings: { icon: "brain", label: "MODELS.MODALITY.EMBEDDINGS" },
  decisions: { icon: "git-branch", label: "MODELS.MODALITY.DECISIONS" },
};

export function normalizedModalities(
  metadata: ModelMetadata,
  side: "input" | "output",
): string[] {
  const values = new Set(
    (metadata[side === "input" ? "inputModalities" : "outputModalities"] ?? [])
      .map((value) => value.trim().toLowerCase())
      .map((value) => (value === "pdf" ? "file" : value)),
  );
  const flags =
    side === "input"
      ? {
          image: metadata.supportsVision,
          audio: metadata.supportsAudio,
          video: metadata.supportsVideo,
          file: metadata.supportsPdf,
        }
      : { audio: metadata.supportsAudioOutput };
  return Object.keys(MODALITY_INFO).filter(
    (value) =>
      values.has(value) && flags[value as keyof typeof flags] !== false,
  );
}

export function positiveTokenLimit(
  value: number | undefined,
): number | undefined {
  return value != null && Number.isSafeInteger(value) && value > 0
    ? value
    : undefined;
}

export function modelContextTokens(
  metadata: ModelMetadata,
  tags: readonly string[] = [],
): number | undefined {
  const typed =
    positiveTokenLimit(metadata.contextWindow) ??
    positiveTokenLimit(metadata.maxInputTokens);
  if (typed) return typed;
  const limits = tags.flatMap((tag) => {
    const match = /^(\d+(?:\.\d)?)([KM])$/.exec(tag);
    const value = match
      ? Number(match[1]) * (match[2] === "M" ? 1_000_000 : 1_000)
      : 0;
    return value > 0 && value <= 10_000_000 ? [value] : [];
  });
  return new Set(limits).size === 1 ? limits[0] : undefined;
}

export function deriveCapabilityChips(
  metadata: ModelMetadata,
  tags: readonly string[] = [],
  modalitiesShown = false,
): CapabilityChip[] {
  const trusted = new Set(tags);
  const inputs = normalizedModalities(metadata, "input");
  const outputs = normalizedModalities(metadata, "output");
  const represented: Partial<Record<keyof ModelMetadata, boolean>> = {
    supportsVision: inputs.includes("image"),
    supportsAudio: inputs.includes("audio"),
    supportsAudioOutput: outputs.includes("audio"),
    supportsVideo: inputs.includes("video"),
    supportsPdf: inputs.includes("file"),
  };
  const boolChips: CapabilityChip[] = CAPABILITY_ORDER.filter(
    ([field]) =>
      (!modalitiesShown || !represented[field]) &&
      (metadata[field] === true ||
        (metadata[field] !== false &&
          trusted.has(CAPABILITY_TAGS[field] ?? ""))),
  ).map(([, labelKey, icon]) => ({ labelKey, icon }));
  const has = (label: TranslationKey) =>
    boolChips.some((chip) => chip.labelKey === label);
  if (has("MODELS.CAPABILITY.NATIVE_JSON")) {
    const index = boolChips.findIndex(
      (chip) => chip.labelKey === "MODELS.CAPABILITY.STRUCTURED",
    );
    if (index !== -1) boolChips.splice(index, 1);
  }
  for (const [tag, modality] of [
    ["Text", "text"],
    ["Image", "image"],
    ["Audio", "audio"],
    ["Video", "video"],
  ]) {
    const directional =
      modality === "audio"
        ? has("MODELS.CAPABILITY.AUDIO_IN") ||
          has("MODELS.CAPABILITY.AUDIO_OUT")
        : modality === "video"
          ? has("MODELS.CAPABILITY.VIDEO_IN") || trusted.has("VideoOutput")
          : false;
    if (
      trusted.has(tag) &&
      !(
        modality === "audio" &&
        (metadata.supportsAudio === false ||
          metadata.supportsAudioOutput === false)
      ) &&
      !(modality === "video" && metadata.supportsVideo === false) &&
      !inputs.includes(modality) &&
      !outputs.includes(modality) &&
      !directional
    ) {
      boolChips.push({
        labelKey: MODALITY_INFO[modality].label,
        icon: MODALITY_INFO[modality].icon,
      });
    }
  }
  if (trusted.has("VideoOutput") && !outputs.includes("video")) {
    boolChips.push({ labelKey: "MODELS.CAPABILITY.VIDEO_OUT", icon: "video" });
  }
  // The provider's published limit, not a configured guess.
  const refs = metadata.imageParams?.maxReferenceImages ?? 0;
  if (
    Number.isSafeInteger(refs) &&
    refs > 1 &&
    metadata.supportsVision !== false
  ) {
    boolChips.push({
      labelKey: "MODELS.CAPABILITY.IMAGE_INPUTS",
      icon: "image",
      count: refs,
    });
  }
  return boolChips;
}

export function hasAnyParameter(metadata: ModelMetadata): boolean {
  return (
    (metadata.supportedParametersAll ?? []).length > 0 ||
    (metadata.supportedParameters ?? []).length > 0 ||
    Object.keys(metadata.defaultParameters ?? {}).length > 0
  );
}
