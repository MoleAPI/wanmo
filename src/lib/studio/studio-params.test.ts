import { describe, expect, test } from "bun:test";
import {
  baseCapabilities,
  defaultStudioParams,
  estimateStudioCost,
  parseStudioDraft,
  sanitizeStudioReturnPath,
  studioCapabilities,
  studioHrefToPath,
  studioParamPills,
  studioRequestBody,
  validateStudioParamsForModel,
  type StudioCapabilities,
  type StudioCatalogModel,
  type StudioParams,
} from "./studio-params";
import { buildSafeStudioHref, STUDIO_DEMOS } from "./demo-manifest";

/* Every price below is test input, not a quote from any provider. */

const model = (over: Partial<StudioCatalogModel>): StudioCatalogModel =>
  ({
    model_name: "x",
    vendor: "OpenAI",
    vendor_id: 1,
    type: "text",
    tags: [],
    release_ts: 1,
    is_free: false,
    online: true,
    input_price: 0,
    output_price: 0,
    fixed_price: 0,
    is_fixed_price: false,
    chat: false,
    supported_endpoint_types: [],
    ...over,
  }) as StudioCatalogModel;

const price = (unit: string, rates: object) =>
  ({
    tier: "default",
    ratio: 1,
    unit,
    rates,
  }) as StudioCatalogModel["public_price"];

const IMAGE_FIXED = model({
  model_name: "gpt-image-2",
  type: "image",
  is_fixed_price: true,
  fixed_price: 0.04,
  public_price: price("usd_per_image", { fixed: 0.04 }),
  metadata: { releaseTs: 1, inputModalities: ["text", "image"] },
});
const IMAGE_TEXT_ONLY = model({
  model_name: "imagen-4",
  type: "image",
  is_fixed_price: true,
  fixed_price: 0.03,
  public_price: price("usd_per_image", { fixed: 0.03 }),
  metadata: { releaseTs: 1, inputModalities: ["text"] },
});
const IMAGE_TOKENS = model({
  model_name: "gemini-3-pro-image",
  type: "image",
  input_price: 2,
  output_price: 12,
  public_price: price("usd_per_million_tokens", { input: 2, output: 12 }),
});
const VIDEO_T2V = model({
  model_name: "veo-3.0-generate-001",
  type: "video",
  is_fixed_price: true,
  fixed_price: 0.4,
  public_price: price("usd_per_second", { fixed: 0.4 }),
  metadata: { releaseTs: 1, inputModalities: ["text"] },
});
const VIDEO_I2V = model({
  model_name: "veo-3.1-generate-preview",
  type: "video",
  is_fixed_price: true,
  fixed_price: 0.4,
  public_price: price("usd_per_call", { fixed: 0.4 }),
  metadata: { releaseTs: 1, inputModalities: ["text", "image"] },
});

const caps = (m: StudioCatalogModel): StudioCapabilities => {
  const result = studioCapabilities(m);
  if (!result) throw new Error("not a studio model");
  return result;
};

const I2V: StudioParams = {
  mode: "image-to-video",
  aspectRatio: "9:16",
  resolution: "1080p",
  durationSeconds: 8,
  hasReference: true,
};

describe("studioCapabilities", () => {
  test("modality and image input come from the catalog row", () => {
    expect(caps(IMAGE_FIXED).modes).toEqual([
      "text-to-image",
      "image-to-image",
      "image-edit",
    ]);
    expect(caps(IMAGE_TEXT_ONLY).modes).toEqual(["text-to-image"]);
    expect(caps(IMAGE_TEXT_ONLY).referenceImages).toBe(0);
    expect(caps(VIDEO_T2V).modes).toEqual(["text-to-video"]);
    expect(caps(VIDEO_I2V).modes).toEqual(["text-to-video", "image-to-video"]);
    expect(caps(IMAGE_FIXED).durations).toEqual([]);
    expect(caps(VIDEO_T2V).durations.length).toBeGreaterThan(0);
  });

  test("a text, audio or embedding model is not a studio model", () => {
    expect(studioCapabilities(model({ model_name: "gpt-6" }))).toBeNull();
    expect(
      studioCapabilities(model({ model_name: "gpt-audio", type: "audio" })),
    ).toBeNull();
  });

  test("the catalog's reference limit and fixed size are honoured", () => {
    const strict = model({
      model_name: "some-image",
      type: "image",
      metadata: {
        releaseTs: 1,
        imageParams: {
          supportsReferences: true,
          maxReferenceImages: 4,
          supportsSize: false,
        },
      } as StudioCatalogModel["metadata"],
    });
    expect(caps(strict).referenceImages).toBe(4);
    expect(caps(strict).aspectRatios).toBeNull();
  });
});

describe("validateStudioParamsForModel", () => {
  test("compatible parameters pass through with no change reported", () => {
    const result = validateStudioParamsForModel(I2V, caps(VIDEO_I2V));
    expect(result.params).toEqual(I2V);
    expect(result.changes).toEqual([]);
  });

  test("image-to-video on a text-only video model is reported, not silent", () => {
    const result = validateStudioParamsForModel(I2V, caps(VIDEO_T2V));
    expect(result.params.mode).toBe("text-to-video");
    expect(result.params.hasReference).toBe(false);
    expect(result.changes).toContainEqual({
      field: "mode",
      action: "adjusted",
      from: "image-to-video",
      to: "text-to-video",
    });
    expect(result.changes).toContainEqual({
      field: "reference",
      action: "removed",
      from: "1",
      to: null,
    });
    // Ratio, resolution and duration are valid for this model: untouched.
    expect(result.params.aspectRatio).toBe("9:16");
    expect(result.params.durationSeconds).toBe(8);
    expect(result.changes).toHaveLength(2);
  });

  test("video to image: duration and resolution are named as removed or adjusted", () => {
    const result = validateStudioParamsForModel(I2V, caps(IMAGE_FIXED));
    expect(result.params).toEqual({
      mode: "image-to-image",
      aspectRatio: "9:16",
      resolution: "1024px",
      durationSeconds: null,
      hasReference: true,
    });
    expect(
      result.changes.map((c) => [c.field, c.action, c.from, c.to]),
    ).toEqual([
      ["mode", "adjusted", "image-to-video", "image-to-image"],
      ["resolution", "adjusted", "1080p", "1024px"],
      ["durationSeconds", "removed", "8s", null],
    ]);
  });

  test("image-to-image on a text-only image model drops the reference out loud", () => {
    const result = validateStudioParamsForModel(
      {
        ...I2V,
        mode: "image-to-image",
        durationSeconds: null,
        resolution: "1K",
      },
      caps(IMAGE_TEXT_ONLY),
    );
    expect(result.params.mode).toBe("text-to-image");
    expect(result.changes.map((c) => c.field)).toEqual(["mode", "reference"]);
  });

  test("an unsupported ratio or duration moves to a supported one and says so", () => {
    const result = validateStudioParamsForModel(
      {
        mode: "text-to-video",
        aspectRatio: "2:1",
        resolution: "4k",
        durationSeconds: 7,
        hasReference: false,
      },
      caps(VIDEO_T2V),
    );
    expect(result.params.aspectRatio).toBe("16:9");
    expect(result.params.resolution).toBe("720p");
    expect(result.params.durationSeconds).toBe(6);
    expect(result.changes).toEqual([
      { field: "aspectRatio", action: "adjusted", from: "2:1", to: "16:9" },
      { field: "resolution", action: "adjusted", from: "4k", to: "720p" },
      { field: "durationSeconds", action: "adjusted", from: "7s", to: "6s" },
    ]);
  });

  test("a model with a fixed frame removes the ratio and reports it", () => {
    const fixed: StudioCapabilities = {
      ...baseCapabilities("image"),
      aspectRatios: null,
    };
    const result = validateStudioParamsForModel(
      {
        ...defaultStudioParams(baseCapabilities("image")),
        aspectRatio: "16:9",
      },
      fixed,
    );
    expect(result.params.aspectRatio).toBeNull();
    expect(result.changes).toEqual([
      { field: "aspectRatio", action: "removed", from: "16:9", to: null },
    ]);
  });

  test("an empty value takes the model default without a change entry", () => {
    const result = validateStudioParamsForModel(
      {
        mode: "text-to-video",
        aspectRatio: null,
        resolution: null,
        durationSeconds: null,
        hasReference: false,
      },
      caps(VIDEO_T2V),
    );
    expect(result.params).toEqual(defaultStudioParams(caps(VIDEO_T2V)));
    expect(result.changes).toEqual([]);
  });

  test("every value that differs afterwards has a change entry", () => {
    const all = [
      IMAGE_FIXED,
      IMAGE_TEXT_ONLY,
      IMAGE_TOKENS,
      VIDEO_T2V,
      VIDEO_I2V,
    ];
    const starts: StudioParams[] = [
      I2V,
      { ...I2V, mode: "image-to-image" },
      { ...I2V, mode: "text-to-image", hasReference: false },
      { ...I2V, aspectRatio: "4:3", durationSeconds: 30 },
    ];
    for (const target of all)
      for (const start of starts) {
        const { params, changes } = validateStudioParamsForModel(
          start,
          caps(target),
        );
        const fields = new Set(changes.map((change) => change.field));
        expect(fields.has("mode")).toBe(params.mode !== start.mode);
        expect(fields.has("aspectRatio")).toBe(
          params.aspectRatio !== start.aspectRatio,
        );
        expect(fields.has("resolution")).toBe(
          params.resolution !== start.resolution,
        );
        expect(fields.has("durationSeconds")).toBe(
          params.durationSeconds !== start.durationSeconds,
        );
        expect(fields.has("reference")).toBe(
          params.hasReference !== start.hasReference,
        );
        expect(caps(target).modes).toContain(params.mode);
      }
  });

  test("pills print ratio, resolution and duration", () => {
    expect(studioParamPills(I2V)).toEqual(["9:16", "1080p", "8s"]);
    expect(studioParamPills({ aspectRatio: "1:1" })).toEqual(["1:1"]);
  });
});

describe("estimateStudioCost", () => {
  test("per image: unit price times the count", () => {
    expect(estimateStudioCost(IMAGE_FIXED)).toEqual({
      kind: "fixed",
      unit: "image",
      billingUnit: "image",
      unitPrice: 0.04,
      quantity: 1,
      total: 0.04,
    });
    expect(estimateStudioCost(IMAGE_FIXED, { images: 3 })).toMatchObject({
      quantity: 3,
      total: 0.12,
    });
  });

  test("per million tokens: both rates and no invented total", () => {
    expect(estimateStudioCost(IMAGE_TOKENS)).toEqual({
      kind: "tokens",
      input: 2,
      output: 12,
    });
  });

  test("a per-second video price needs a duration for its total", () => {
    expect(estimateStudioCost(VIDEO_T2V)).toEqual({
      kind: "fixed",
      unit: "second",
      billingUnit: "second",
      unitPrice: 0.4,
      quantity: 1,
      total: null,
    });
  });

  test("video totals follow the selected seconds and reject invalid durations", () => {
    expect(estimateStudioCost(VIDEO_T2V, { durationSeconds: 4 })).toMatchObject(
      { quantity: 4, total: 1.6 },
    );
    expect(estimateStudioCost(VIDEO_T2V, { durationSeconds: 8 })).toMatchObject(
      { quantity: 8, total: 3.2 },
    );
    for (const durationSeconds of [0, -1, NaN, Infinity])
      expect(estimateStudioCost(VIDEO_T2V, { durationSeconds })).toMatchObject({
        total: null,
      });
    const perCall = {
      ...VIDEO_T2V,
      model_name: "text-fixed",
      type: "text",
      public_price: {
        tier: "default",
        ratio: 1,
        unit: "usd_per_call",
        rates: { fixed: 0.4 },
      },
    } as StudioCatalogModel;
    expect(estimateStudioCost(perCall, { durationSeconds: 8 })).toMatchObject({
      quantity: 1,
      total: 0.4,
    });
  });

  test("unknown is unknown, never $0", () => {
    expect(estimateStudioCost(null)).toEqual({ kind: "unknown" });
    expect(estimateStudioCost(undefined)).toEqual({ kind: "unknown" });
    expect(
      estimateStudioCost(
        model({
          model_name: "gpt-image-9",
          type: "image",
          is_fixed_price: true,
        }),
      ),
    ).toEqual({ kind: "unknown" });
    expect(
      estimateStudioCost(model({ model_name: "veo-9", type: "video" })),
    ).toEqual({ kind: "unknown" });
  });

  test("a free model says free", () => {
    expect(
      estimateStudioCost(
        model({ model_name: "gpt-image-2:free", type: "image", is_free: true }),
      ),
    ).toEqual({ kind: "free" });
  });
});

describe("studioRequestBody", () => {
  test("image: n and a size from the ratio", () => {
    expect(
      studioRequestBody({
        mediaType: "image",
        model: "gpt-image-2",
        prompt: "p",
        aspectRatio: "16:9",
      }),
    ).toEqual({ model: "gpt-image-2", prompt: "p", n: 1, size: "1024x576" });
    expect(
      studioRequestBody({ mediaType: "image", model: "m", prompt: "p" }),
    ).toEqual({ model: "m", prompt: "p", n: 1 });
  });

  test("video: size and duration accompany an explicit resolution", () => {
    expect(
      studioRequestBody({
        mediaType: "video",
        model: "veo-3.0-generate-001",
        prompt: "p",
        aspectRatio: "16:9",
      }),
    ).toEqual({ model: "veo-3.0-generate-001", prompt: "p" });
    expect(
      studioRequestBody({
        mediaType: "video",
        model: "v",
        prompt: "p",
        aspectRatio: "9:16",
        resolution: "1080p",
        durationSeconds: 6,
      }),
    ).toEqual({ model: "v", prompt: "p", size: "1080x1920", duration: 6 });
  });
});

describe("sanitizeStudioReturnPath", () => {
  test("the studio's own paths pass", () => {
    expect(sanitizeStudioReturnPath("/create")).toBe("/create");
    expect(sanitizeStudioReturnPath("/create?model=gpt-image-2")).toBe(
      "/create?model=gpt-image-2",
    );
    const id = STUDIO_DEMOS[0].id;
    expect(
      sanitizeStudioReturnPath(`/create?tab=image&template=${id}&v=1`),
    ).toBe(`/create?tab=image&template=${id}&v=1`);
    expect(
      sanitizeStudioReturnPath(
        studioHrefToPath(buildSafeStudioHref({ templateId: id })),
      ),
    ).toBe(`/create?tab=image&template=${id}&v=1`);
  });

  test("external and script targets are rejected", () => {
    const hostile = [
      "https://evil.com",
      "https://evil.com/create",
      "http://evil.com/create",
      "//evil.com",
      "//evil.com/create",
      "/\\evil.com",
      "/\\/evil.com/create",
      "\\\\evil.com",
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "/create\n//evil.com",
      "/create\u0000",
      "create",
      "",
      " /create",
      "/login",
      "/dashboard",
      "/create/../dashboard",
      "/createx",
      "/en/create",
      null,
      undefined,
      42,
      { path: "/create" },
    ];
    for (const target of hostile)
      expect(sanitizeStudioReturnPath(target)).toBeNull();
  });

  test("anything outside the allow-list is stripped from the query", () => {
    expect(
      sanitizeStudioReturnPath(
        "/create?prompt=secret&key=sk-123&next=https://evil.com#x",
      ),
    ).toBe("/create");
    expect(
      sanitizeStudioReturnPath(
        "/create?model=gpt-image-2&redirect=//evil.com&prompt=hi",
      ),
    ).toBe("/create?model=gpt-image-2");
    expect(sanitizeStudioReturnPath("/create?template=nope&v=1")).toBe(
      "/create",
    );
    expect(sanitizeStudioReturnPath("/create?model=a%20b")).toBe("/create");
  });
});

describe("parseStudioDraft", () => {
  const draft = {
    mediaType: "video",
    model: "veo-3.0-generate-001",
    mode: "image-to-video",
    prompt: "a quiet harbour",
    aspectRatio: "16:9",
    resolution: "720p",
    durationSeconds: 6,
    templateId: STUDIO_DEMOS[12].id,
  };

  test("a stored draft round-trips", () => {
    expect(parseStudioDraft(JSON.stringify(draft))).toEqual(draft);
  });

  test("broken or hostile storage yields nothing or safe fields", () => {
    for (const raw of [null, undefined, "", "{", "[]", "null", '"x"', "{}"])
      expect(parseStudioDraft(raw)).toBeNull();
    const parsed = parseStudioDraft(
      JSON.stringify({
        ...draft,
        model: "x?key=sk-1",
        mode: "text-to-image",
        prompt: "p".repeat(9000),
        aspectRatio: "x".repeat(40),
        durationSeconds: -3,
        templateId: "../../etc",
        apiKey: "sk-secret",
        reference: "data:image/png;base64,AAAA",
      }),
    );
    expect(parsed).toEqual({
      mediaType: "video",
      model: null,
      mode: "text-to-video",
      prompt: "p".repeat(8000),
      aspectRatio: null,
      resolution: "720p",
      durationSeconds: null,
      templateId: null,
    });
    expect(JSON.stringify(parsed)).not.toMatch(/sk-|data:image/);
  });
});

test("batch estimates multiply both per-call and per-second prices", () => {
  expect(estimateStudioCost(IMAGE_FIXED, { count: 4 }).kind).toBe("fixed");
  expect(estimateStudioCost(IMAGE_FIXED, { count: 4 })).toMatchObject({
    total: 0.16,
    quantity: 4,
  });
  expect(estimateStudioCost(VIDEO_I2V, { count: 2 })).toMatchObject({
    total: 0.8,
  });
  const seconds = model({
    ...VIDEO_I2V,
    fixed_price: 0.1,
    public_price: price("usd_per_second", { fixed: 0.1 }),
  });
  expect(
    estimateStudioCost(seconds, { count: 2, durationSeconds: 4 }),
  ).toMatchObject({ total: 0.8, quantity: 8 });
});

test("video display follows cardPrice while per-call totals never multiply duration", () => {
  for (const durationSeconds of [undefined, 4, 8]) {
    expect(
      estimateStudioCost(VIDEO_I2V, { count: 2, durationSeconds }),
    ).toMatchObject({
      kind: "fixed",
      unit: "second",
      billingUnit: "request",
      unitPrice: 0.4,
      quantity: 2,
      total: 0.8,
    });
  }
});
