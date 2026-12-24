import { providerCapabilities } from "./provider-capabilities";
import { deriveOutputModality } from "@/lib/api/model-modality";
import { cardPrice, type FixedPriceUnitKey } from "@/lib/api/multimodal-cover";
import {
  resolveModelPricing,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import { roundUsd } from "@/lib/utils/format/number";
import type { PricingCatalogModel } from "@/openapi";
import {
  buildSafeStudioHref,
  resolveStudioTemplate,
  sanitizeStudioModelId,
  type StudioHref,
  type StudioMediaType,
  type StudioMode,
} from "./demo-manifest";

/**
 * Pure rules of the /create workspace: what a model can take, what happens
 * to a parameter it cannot take, what a run is expected to cost, where the
 * login page may send the visitor back to, and what a local draft may hold.
 * No React, no storage access outside the three draft functions at the end.
 */

export type StudioCatalogModel = ModelWithPublicPricing<PricingCatalogModel>;

// ---------------------------------------------------------------------------
// Capabilities
// ---------------------------------------------------------------------------

/** Long edge 1024, both sides multiples of 64. */
export const IMAGE_SIZES = {
  "1:1": { width: 1024, height: 1024 },
  "4:3": { width: 1024, height: 768 },
  "3:4": { width: 768, height: 1024 },
  "16:9": { width: 1024, height: 576 },
  "9:16": { width: 576, height: 1024 },
} as const;

export const IMAGE_ASPECT_RATIOS = Object.keys(
  IMAGE_SIZES,
) as readonly string[];
export const IMAGE_RESOLUTIONS: readonly string[] = ["1024px"];

// The catalog does not publish per-model video limits yet, so these are the
// workspace's own option lists. The gateway validates the real limits at
// submit; nothing here is presented as a model's guaranteed range.
export const VIDEO_ASPECT_RATIOS: readonly string[] = ["16:9", "9:16"];
export const VIDEO_RESOLUTIONS: readonly string[] = ["720p", "1080p"];
export const VIDEO_DURATIONS: readonly number[] = [4, 6, 8];

export type StudioCapabilities = {
  mediaType: StudioMediaType;
  modes: readonly StudioMode[];
  /** null: the model sets its own frame, the ratio is not a parameter. */
  aspectRatios: readonly string[] | null;
  resolutions: readonly string[];
  /** Empty for a model with no duration parameter (every image model). */
  durations: readonly number[];
  /** How many reference images a request may carry. 0: text input only. */
  referenceImages: number;
};

type CapabilityModel = Pick<
  PricingCatalogModel,
  "model_name" | "type" | "metadata"
>;

/** Image or video, by the catalog's own modality. Anything else is null. */
export function studioMediaType(
  model: CapabilityModel,
): StudioMediaType | null {
  const modality = deriveOutputModality(model);
  return modality === "image" || modality === "video" ? modality : null;
}

/**
 * What the workspace may offer for a catalog model, read from the catalog
 * row: its modality, whether it takes an image as input, and whether its
 * image size is adjustable. Null for a model that is neither image nor video.
 */
export function studioCapabilities(
  model: CapabilityModel,
): StudioCapabilities | null {
  const mediaType = studioMediaType(model);
  if (!mediaType) return null;
  const defaults = providerCapabilities(model, mediaType === "video");
  const references = defaults.referenceImages;
  return {
    mediaType,
    modes:
      mediaType === "image"
        ? references
          ? ["text-to-image", "image-to-image", "image-edit"]
          : ["text-to-image"]
        : references
          ? ["text-to-video", "image-to-video"]
          : ["text-to-video"],
    aspectRatios:
      mediaType === "image" && defaults.image.supportsSize === false
        ? null
        : defaults.aspectRatios,
    resolutions: defaults.resolutions,
    durations: defaults.durations,
    referenceImages: references,
  };
}

/** The workspace's blank state for a media type, before any model is read. */
export function baseCapabilities(
  mediaType: StudioMediaType,
): StudioCapabilities {
  return mediaType === "image"
    ? {
        mediaType,
        modes: ["text-to-image", "image-to-image"],
        aspectRatios: IMAGE_ASPECT_RATIOS,
        resolutions: IMAGE_RESOLUTIONS,
        durations: [],
        referenceImages: 1,
      }
    : {
        mediaType,
        modes: ["text-to-video", "image-to-video"],
        aspectRatios: VIDEO_ASPECT_RATIOS,
        resolutions: VIDEO_RESOLUTIONS,
        durations: VIDEO_DURATIONS,
        referenceImages: 1,
      };
}

// ---------------------------------------------------------------------------
// Parameter validation on a model switch
// ---------------------------------------------------------------------------

export type StudioParams = {
  mode: StudioMode;
  aspectRatio: string | null;
  resolution: string | null;
  durationSeconds: number | null;
  /** A reference image is attached to the form. */
  hasReference: boolean;
};

export type StudioParamField =
  "mode" | "aspectRatio" | "resolution" | "durationSeconds" | "reference";

export type StudioParamChange = {
  field: StudioParamField;
  /** removed: the model has no such parameter. adjusted: moved to `to`. */
  action: "removed" | "adjusted";
  from: string;
  to: string | null;
};

export type StudioValidation = {
  params: StudioParams;
  /** Every value the visitor had that did not survive as it was. A value
   *  that changed without an entry here would be a silent drop. */
  changes: StudioParamChange[];
};

const usesImageInput = (mode: StudioMode) =>
  mode.startsWith("image-to-") || mode === "image-edit";

function textMode(mediaType: StudioMediaType): StudioMode {
  return mediaType === "image" ? "text-to-image" : "text-to-video";
}

function imageMode(mediaType: StudioMediaType): StudioMode {
  return mediaType === "image" ? "image-to-image" : "image-to-video";
}

function nearest(options: readonly number[], value: number): number {
  return options.reduce((best, option) =>
    Math.abs(option - value) < Math.abs(best - value) ? option : best,
  );
}

export function defaultStudioParams(caps: StudioCapabilities): StudioParams {
  return {
    mode: textMode(caps.mediaType),
    aspectRatio: caps.aspectRatios?.[0] ?? null,
    resolution: caps.resolutions[0] ?? null,
    durationSeconds: caps.durations[0] ?? null,
    hasReference: false,
  };
}

/**
 * Fit the current parameters to a model. Each value the model cannot take is
 * either moved to the closest value it does take or removed, and BOTH cases
 * are returned in `changes` for the inline notice. In particular an
 * image-to-video (or image-to-image) request on a model without image input
 * becomes text-to-* only together with a `mode` change and, when a reference
 * image was attached, a `reference` removal. A missing value just takes the
 * model's default, which is not a change.
 */
export function validateStudioParamsForModel(
  params: StudioParams,
  caps: StudioCapabilities,
): StudioValidation {
  const changes: StudioParamChange[] = [];

  const wantsImage = usesImageInput(params.mode);
  const preferred =
    params.mode === "image-edit" && caps.modes.includes("image-edit")
      ? "image-edit"
      : wantsImage
        ? imageMode(caps.mediaType)
        : textMode(caps.mediaType);
  const mode = caps.modes.includes(preferred)
    ? preferred
    : textMode(caps.mediaType);
  if (mode !== params.mode)
    changes.push({
      field: "mode",
      action: "adjusted",
      from: params.mode,
      to: mode,
    });

  const keepsReference = usesImageInput(mode) && caps.referenceImages > 0;
  if (params.hasReference && !keepsReference)
    changes.push({
      field: "reference",
      action: "removed",
      from: "1",
      to: null,
    });

  let aspectRatio = params.aspectRatio;
  if (caps.aspectRatios === null) {
    if (aspectRatio !== null)
      changes.push({
        field: "aspectRatio",
        action: "removed",
        from: aspectRatio,
        to: null,
      });
    aspectRatio = null;
  } else if (aspectRatio === null) {
    aspectRatio = caps.aspectRatios[0] ?? null;
  } else if (!caps.aspectRatios.includes(aspectRatio)) {
    const to = caps.aspectRatios[0] ?? null;
    changes.push({
      field: "aspectRatio",
      action: to === null ? "removed" : "adjusted",
      from: aspectRatio,
      to,
    });
    aspectRatio = to;
  }

  let resolution = params.resolution;
  if (resolution === null) {
    resolution = caps.resolutions[0] ?? null;
  } else if (!caps.resolutions.includes(resolution)) {
    const to = caps.resolutions[0] ?? null;
    changes.push({
      field: "resolution",
      action: to === null ? "removed" : "adjusted",
      from: resolution,
      to,
    });
    resolution = to;
  }

  let durationSeconds = params.durationSeconds;
  if (caps.durations.length === 0) {
    if (durationSeconds !== null)
      changes.push({
        field: "durationSeconds",
        action: "removed",
        from: `${durationSeconds}s`,
        to: null,
      });
    durationSeconds = null;
  } else if (
    durationSeconds === null ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds <= 0
  ) {
    durationSeconds = caps.durations[0];
  } else if (!caps.durations.includes(durationSeconds)) {
    const to = nearest(caps.durations, durationSeconds);
    changes.push({
      field: "durationSeconds",
      action: "adjusted",
      from: `${durationSeconds}s`,
      to: `${to}s`,
    });
    durationSeconds = to;
  }

  return {
    params: {
      mode,
      aspectRatio,
      resolution,
      durationSeconds,
      hasReference: params.hasReference && keepsReference,
    },
    changes,
  };
}

/** Compact pills for a parameter set: `16:9`, `720p`, `8s`. */
export function studioParamPills(input: {
  aspectRatio?: string | null;
  resolution?: string | null;
  durationSeconds?: number | null;
}): string[] {
  return [
    input.aspectRatio ?? null,
    input.resolution ?? null,
    input.durationSeconds ? `${input.durationSeconds}s` : null,
  ].filter((pill): pill is string => !!pill);
}

// ---------------------------------------------------------------------------
// Cost
// ---------------------------------------------------------------------------

export type StudioCostEstimate =
  | { kind: "free" }
  | {
      kind: "fixed";
      /** The unit the model page prints this price in. */
      unit: FixedPriceUnitKey;
      /** Billing can differ from the shared catalog's display label. */
      billingUnit: FixedPriceUnitKey;
      unitPrice: number;
      quantity: number;
      /** null: a per-second price without a chosen duration. */
      total: number | null;
    }
  | { kind: "tokens"; input: number; output: number }
  /** Billed by usage tier, with no single public price. */
  | { kind: "tiered" }
  /** No usable public price. Never rendered as a zero. */
  | { kind: "unknown" };

const positive = (value: number) => Number.isFinite(value) && value > 0;

/**
 * The expected cost of one run from the model's current public price.
 * - per image: unit price times the image count;
 * - per request: the one listed price;
 * - per second: multiply by the chosen duration when it is known;
 * - per million tokens: both rates, no total, since usage is only known
 *   after the run;
 * - a paid model with no positive rate, or no model at all: unknown.
 */
export function estimateStudioCost(
  model: StudioCatalogModel | null | undefined,
  options: {
    images?: number;
    count?: number;
    durationSeconds?: number | null;
    resolution?: string | null;
  } = {},
): StudioCostEstimate {
  if (!model) return { kind: "unknown" };
  const resolved = resolveModelPricing(model);
  if (resolved.isFree) return { kind: "free" };
  const price = cardPrice(model, resolved);
  if (price.kind === "tiered") return price;
  if (price.kind === "tokens") {
    if (!positive(price.input) && !positive(price.output))
      return { kind: "unknown" };
    return { kind: "tokens", input: price.input, output: price.output };
  }
  if (!positive(price.value)) return { kind: "unknown" };
  const unit = price.unit;
  // Display follows the shared card; totals still follow the actual billing unit.
  const billingUnit =
    resolved.hasExplicitOffers && resolved.unit === "usd_per_call"
      ? "request"
      : unit;
  const perSecond = billingUnit === "second";
  const count = Math.max(
    1,
    Math.floor(options.count ?? options.images ?? 1) || 1,
  );
  const quantity =
    count *
    (perSecond && positive(options.durationSeconds ?? 0)
      ? options.durationSeconds!
      : 1);
  return {
    kind: "fixed",
    unit,
    billingUnit,
    unitPrice: price.value,
    quantity,
    total:
      perSecond && !positive(options.durationSeconds ?? 0)
        ? null
        : roundUsd(price.value * quantity),
  };
}

// ---------------------------------------------------------------------------
// Request preview
// ---------------------------------------------------------------------------

/** The gateway accepts a pixel size and a duration in seconds. */
export function studioVideoOptions(
  aspect: string | null,
  resolution: string | null,
  duration: number | null,
) {
  const width = resolution === "1080p" ? 1920 : 1280;
  const height = resolution === "1080p" ? 1080 : 720;
  return {
    ...(aspect &&
      resolution && {
        size:
          aspect === "1:1"
            ? `${height}x${height}`
            : aspect === "9:16"
              ? `${height}x${width}`
              : `${width}x${height}`,
      }),
    ...(duration && { duration }),
  };
}

export function studioRequestBody(input: {
  mediaType: StudioMediaType;
  model: string;
  prompt: string;
  aspectRatio?: string | null;
  resolution?: string | null;
  durationSeconds?: number | null;
  reference?: string | null;
}): Record<string, unknown> {
  if (input.mediaType === "video")
    return {
      model: input.model,
      prompt: input.prompt,
      ...(input.reference ? { image: input.reference } : {}),
      ...studioVideoOptions(
        input.aspectRatio ?? null,
        input.resolution ?? null,
        input.durationSeconds ?? null,
      ),
    };
  const size =
    input.aspectRatio && input.aspectRatio in IMAGE_SIZES
      ? IMAGE_SIZES[input.aspectRatio as keyof typeof IMAGE_SIZES]
      : null;
  return {
    model: input.model,
    prompt: input.prompt,
    n: 1,
    ...(input.reference ? { images: [{ image_url: input.reference }] } : {}),
    ...(size ? { size: `${size.width}x${size.height}` } : {}),
  };
}

export function studioApiPath(
  mediaType: StudioMediaType,
  reference = false,
): string {
  return mediaType === "image"
    ? reference
      ? "/v1/images/edits"
      : "/v1/images/generations"
    : "/v1/video/generations";
}

// ---------------------------------------------------------------------------
// Login return path
// ---------------------------------------------------------------------------

const RETURN_BASE = "https://studio.invalid";

/**
 * The path the login page may return to, or null. Only this site's own
 * `/create` passes, and it is rebuilt from the template / model allow-list,
 * so `https://evil.com`, `//evil.com`, `/\evil.com`, `javascript:` and any
 * extra query parameter are all dropped rather than forwarded.
 */
export function sanitizeStudioReturnPath(target: unknown): string | null {
  if (typeof target !== "string") return null;
  if (!target.startsWith("/") || target.startsWith("//")) return null;
  // Backslashes and control characters are how a browser is talked into
  // reading a path as a host.
  if (/[\\\u0000-\u001f\u007f]/.test(target)) return null;
  let url: URL;
  try {
    url = new URL(target, RETURN_BASE);
  } catch {
    return null;
  }
  if (url.origin !== RETURN_BASE || url.pathname !== "/create") return null;
  return studioHrefToPath(
    buildSafeStudioHref({
      tab: url.searchParams.get("tab"),
      templateId: url.searchParams.get("template"),
      version: url.searchParams.get("v"),
      model: url.searchParams.get("model"),
    }),
  );
}

/** `/create?template=...&v=...`, locale-less, as the login redirect wants. */
export function studioHrefToPath(href: StudioHref): string {
  if (!href.query) return href.pathname;
  return `${href.pathname}?${new URLSearchParams(href.query).toString()}`;
}

// ---------------------------------------------------------------------------
// Local draft (sessionStorage)
// ---------------------------------------------------------------------------

export const STUDIO_DRAFT_KEY = "studio-draft-v1";
export const STUDIO_PROMPT_MAX = 8000;

/**
 * What survives a trip to the login page, in this tab only. It holds the
 * visitor's own form values and nothing else: no reference image, no key,
 * no account data. It never leaves the browser and never enters a URL.
 */
export type StudioDraft = {
  mediaType: StudioMediaType;
  model: string | null;
  mode: StudioMode;
  prompt: string;
  aspectRatio: string | null;
  resolution: string | null;
  durationSeconds: number | null;
  templateId: string | null;
};

const MODES: readonly StudioMode[] = [
  "text-to-image",
  "image-to-image",
  "image-edit",
  "text-to-video",
  "image-to-video",
];

const shortText = (value: unknown, max: number): string | null =>
  typeof value === "string" && value.length > 0 && value.length <= max
    ? value
    : null;

/** A stored draft, re-validated field by field. Anything off is dropped. */
export function parseStudioDraft(
  raw: string | null | undefined,
): StudioDraft | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const source = data as Record<string, unknown>;
  const mediaType =
    source.mediaType === "image" || source.mediaType === "video"
      ? source.mediaType
      : null;
  if (!mediaType) return null;
  const mode = MODES.find((candidate) => candidate === source.mode);
  const duration = source.durationSeconds;
  return {
    mediaType,
    model: sanitizeStudioModelId(source.model),
    mode: mode && mode.endsWith(mediaType) ? mode : textMode(mediaType),
    prompt:
      typeof source.prompt === "string"
        ? source.prompt.slice(0, STUDIO_PROMPT_MAX)
        : "",
    aspectRatio: shortText(source.aspectRatio, 8),
    resolution: shortText(source.resolution, 8),
    durationSeconds:
      typeof duration === "number" &&
      Number.isFinite(duration) &&
      duration > 0 &&
      duration <= 600
        ? duration
        : null,
    templateId: resolveStudioTemplate(source.templateId)?.demo.id ?? null,
  };
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function readStudioDraft(): StudioDraft | null {
  try {
    return parseStudioDraft(storage()?.getItem(STUDIO_DRAFT_KEY));
  } catch {
    return null;
  }
}

export function writeStudioDraft(draft: StudioDraft): void {
  try {
    storage()?.setItem(STUDIO_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Private mode or a full quota: the form still works, it just does not
    // survive the login round trip.
  }
}

export function clearStudioDraft(): void {
  try {
    storage()?.removeItem(STUDIO_DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
}
