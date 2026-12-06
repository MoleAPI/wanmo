import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import type { Locale } from "next-intl";
import type { ModelMetadata, PricingCatalogDetail } from "@/openapi";
import { EMPTY_METADATA } from "@/lib/api/model-modality";
import { modelDisplayName } from "@/lib/api/pricing";
import { getPageMetadata } from "@/lib/seo/metadata";
import {
  buildModelSchema,
  getPublicModelPricing,
} from "@/lib/seo/structured-data";
import { modelMetaText } from "./model-meta";
import { modelSeoFaqItems } from "./seo/model-seo";
import {
  deriveCapabilityChips,
  modelContextTokens,
  normalizedModalities,
  positiveTokenLimit,
} from "./header/capability-helpers";
import { ModelHeaderChips } from "./header/model-header-chips";
import { formatModelReleaseDate } from "./header/release-date";

const labels = (
  meta: ModelMetadata,
  tags: string[] = [],
  modalitiesShown = false,
) =>
  deriveCapabilityChips(meta, tags, modalitiesShown).map(
    (chip) => chip.labelKey,
  );
const cap = (name: string) => `MODELS.CAPABILITY.${name}`;
const messages = JSON.parse(readFileSync("public/i18n/en.json", "utf8"));
const t = createTranslator({ locale: "en", messages });

// Synthetic catalog fixtures carry no live catalog data or credentials.
const tagsOnly = [
  "Text",
  "Image",
  "Audio",
  "Video",
  "Reasoning",
  "Tools",
  "ParallelTools",
  "Files",
  "Vision",
  "Cache",
  "StructuredOutput",
  "WebSearch",
  "ComputerUse",
  "CodeExecution",
  "FileSearch",
  "Streaming",
  "AudioInput",
  "AudioOutput",
  "VideoInput",
  "VideoOutput",
  "128K",
];
const fixture = {
  model_name: "synthetic-CAPIbara-API",
  vendor: "synthetic",
  tags: tagsOnly,
  release_ts: Date.UTC(2024, 0, 2),
  is_free: false,
  is_tiered: false,
  is_fixed_price: false,
  input_price: 1,
  output_price: 2,
  fixed_price: 0,
} as PricingCatalogDetail;

function renderChips(metadata: ModelMetadata, tags: string[] = []) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      <ModelHeaderChips metadata={metadata} tags={tags} />
    </NextIntlClientProvider>,
  );
}

describe("trusted model capabilities", () => {
  test("tags-only catalog rows show supported capabilities without typed flags", () => {
    const result = labels(EMPTY_METADATA, tagsOnly);
    for (const name of [
      "REASONING",
      "TOOLS",
      "PARALLEL_TOOLS",
      "FILES",
      "VISION",
      "CACHE",
      "STRUCTURED",
      "WEB_SEARCH",
      "COMPUTER_USE",
      "CODE_EXEC",
      "FILE_SEARCH",
      "STREAMING",
      "AUDIO_IN",
      "AUDIO_OUT",
      "VIDEO_IN",
      "VIDEO_OUT",
    ])
      expect(result).toContain(cap(name));
    expect(result).toContain("MODELS.MODALITY.TEXT");
    expect(result).toContain("MODELS.MODALITY.IMAGE");
    expect(result).not.toContain("MODELS.MODALITY.AUDIO");
    expect(result).not.toContain("MODELS.MODALITY.VIDEO");
    const html = renderChips(EMPTY_METADATA, tagsOnly);
    expect(html).toContain("Reasoning");
    expect(html).toContain("128K");
    expect(html).toContain("support varies by protocol and provider");
  });
  test("explicit false beats conflicting tags, without treating absence as false", () => {
    const metadata: ModelMetadata = {
      releaseTs: 0,
      supportsTools: false,
      supportsVision: false,
      supportsPdf: false,
      supportsAudio: false,
      supportsAudioOutput: false,
      supportsVideo: false,
      isReasoning: false,
      supportsCache: false,
      supportsResponseFormat: false,
      supportsWebSearch: false,
      supportsComputerUse: false,
      supportsCodeExecution: false,
      supportsFileSearch: false,
      supportsNativeStreaming: false,
      supportsParallelTools: false,
    };
    const result = labels(metadata, tagsOnly);
    for (const name of [
      "TOOLS",
      "VISION",
      "FILES",
      "AUDIO_IN",
      "AUDIO_OUT",
      "VIDEO_IN",
      "REASONING",
      "CACHE",
      "STRUCTURED",
      "WEB_SEARCH",
      "COMPUTER_USE",
      "CODE_EXEC",
      "FILE_SEARCH",
      "STREAMING",
      "PARALLEL_TOOLS",
    ])
      expect(result).not.toContain(cap(name));
    expect(result).not.toContain("MODELS.MODALITY.AUDIO");
    expect(result).toContain(cap("VIDEO_OUT"));
    expect(result).toContain("MODELS.MODALITY.IMAGE"); // Image does not mean image understanding.
  });
  test("stable order, exact trusted vocabulary, deduplication and no name inference", () => {
    expect(labels(EMPTY_METADATA)).toEqual([]);
    expect(
      labels(EMPTY_METADATA, [
        "vision",
        "PDF",
        "file",
        "Unknown",
        fixture.model_name,
      ]),
    ).toEqual([]);
    const meta = {
      releaseTs: 0,
      supportsTools: true,
      supportsNativeStructuredOutput: true,
      supportsResponseFormat: true,
    };
    const first = labels(meta, tagsOnly);
    expect(labels(meta, [...tagsOnly].reverse().concat(tagsOnly))).toEqual(
      first,
    );
    expect(new Set(first).size).toBe(first.length);
    expect(first).not.toContain(cap("STRUCTURED"));
    expect(first).toContain(cap("NATIVE_JSON"));
    expect(renderChips(EMPTY_METADATA)).toBe("");
  });
  test("normalizes typed modalities, hides unknowns and merges PDF/file", () => {
    const metadata = {
      releaseTs: 0,
      inputModalities: [
        "pdf",
        "file",
        "PDF",
        "Image",
        "audio",
        "video",
        "text",
        "unknown",
      ],
      outputModalities: ["video", "image", "audio", "text", "unknown"],
      supportsVision: true,
      supportsAudio: true,
      supportsAudioOutput: true,
      supportsVideo: true,
      supportsPdf: true,
    };
    expect(normalizedModalities(metadata, "input")).toEqual([
      "text",
      "image",
      "audio",
      "video",
      "file",
    ]);
    expect(labels(metadata, tagsOnly, true)).not.toContain(cap("VISION"));
    expect(labels(metadata, tagsOnly, true)).not.toContain(cap("FILES"));
    expect(labels(metadata, tagsOnly, true)).not.toContain(cap("VIDEO_OUT"));
    const html = renderChips(metadata, tagsOnly);
    expect(html).toContain("Input: Image");
    expect(html).toContain("Output: Video");
    expect(html).not.toContain("unknown");
    expect(html.match(/<span>Input: File<\/span>/g)?.length).toBe(1);
    expect(
      normalizedModalities(
        { ...metadata, supportsVision: false, supportsPdf: false },
        "input",
      ),
    ).not.toContain("file");
    expect(
      normalizedModalities({ ...metadata, supportsVision: false }, "input"),
    ).not.toContain("image");
    expect(renderChips({ releaseTs: 0, outputModalities: ["unknown"] })).toBe(
      "",
    );
  });
  test("keeps general audio/video only when there is no known direction", () => {
    expect(labels(EMPTY_METADATA, ["Audio", "Video"])).toEqual([
      "MODELS.MODALITY.AUDIO",
      "MODELS.MODALITY.VIDEO",
    ]);
    expect(
      labels({ releaseTs: 0, inputModalities: ["audio"] }, ["Audio"], true),
    ).toEqual([]);
    expect(labels(EMPTY_METADATA, ["Vision"])).toEqual([cap("VISION")]);
  });
  test("explicit false also suppresses conflicting general audio/video tags", () => {
    expect(
      labels({ releaseTs: 0, supportsAudio: false }, ["Audio", "AudioInput"]),
    ).toEqual([]);
    expect(
      labels({ releaseTs: 0, supportsVideo: false }, ["Video", "VideoInput"]),
    ).toEqual([]);
  });
  test("every locale renders the tags-only and typed modality fixtures", () => {
    for (const file of readdirSync("public/i18n").filter((name) =>
      name.endsWith(".json"),
    )) {
      const errors: unknown[] = [];
      const locale = file.slice(0, -5) as Locale;
      const messages = JSON.parse(readFileSync(`public/i18n/${file}`, "utf8"));
      for (const metadata of [
        EMPTY_METADATA,
        {
          releaseTs: 0,
          inputModalities: ["text", "pdf", "file", "unknown"],
          outputModalities: ["image", "audio", "video"],
          imageParams: { maxReferenceImages: 3 },
        },
      ]) {
        const html = renderToStaticMarkup(
          <NextIntlClientProvider
            locale={locale}
            messages={messages}
            timeZone="UTC"
            onError={(error) => errors.push(error)}
          >
            <ModelHeaderChips metadata={metadata} tags={tagsOnly} />
          </NextIntlClientProvider>,
        );
        expect(html).not.toContain("unknown");
        expect(html).toContain(messages.MODEL_PAGE.CAPABILITY_SCOPE);
      }
      expect(errors).toEqual([]);
    }
  });
  test("conflicting context tags stay hidden while equivalent values and typed limits remain stable", () => {
    const conflicting = ["128K", "1M", "128K"];
    expect(modelContextTokens(EMPTY_METADATA, conflicting)).toBeUndefined();
    expect(
      modelContextTokens(EMPTY_METADATA, [...conflicting].reverse()),
    ).toBeUndefined();
    expect(modelContextTokens(EMPTY_METADATA, ["128K", "128K", "128.0K"])).toBe(
      128000,
    );
    expect(modelContextTokens(EMPTY_METADATA, ["1M", "1000K", "1.0M"])).toBe(
      1000000,
    );
    expect(
      modelContextTokens({ releaseTs: 0, contextWindow: 64000 }, conflicting),
    ).toBe(64000);
    expect(
      modelContextTokens({ releaseTs: 0, maxInputTokens: 32000 }, conflicting),
    ).toBe(32000);
    expect(renderChips(EMPTY_METADATA, conflicting)).toBe("");
    expect(
      modelSeoFaqItems(t, {
        model: { ...fixture, tags: conflicting },
        siblings: [],
        apiUrl: "https://synthetic.invalid",
        locale: "en",
      }).some((item) => /context window/i.test(item.q)),
    ).toBe(false);
  });
  test("context tags use the agreed positive K/M format and limits", () => {
    for (const tag of [
      "0K",
      "-1K",
      "1e3K",
      "1.25M",
      "10.1M",
      "11M",
      "128k",
      "128K context",
      " 128K",
      "InfinityM",
    ])
      expect(modelContextTokens(EMPTY_METADATA, [tag])).toBeUndefined();
    for (const [tag, value] of [
      ["128K", 128000],
      ["1.5M", 1500000],
      ["10M", 10000000],
    ] as const)
      expect(modelContextTokens(EMPTY_METADATA, [tag])).toBe(value);
    expect(modelContextTokens(EMPTY_METADATA, ["1M", "128K"])).toBeUndefined();
    expect(
      modelContextTokens({ releaseTs: 0, contextWindow: 64000 }, ["1M"]),
    ).toBe(64000);
    for (const value of [0, -1, NaN, Infinity, 1.5])
      expect(positiveTokenLimit(value)).toBeUndefined();
    expect(
      modelContextTokens({
        releaseTs: 0,
        contextWindow: -1,
        maxInputTokens: 32000,
      }),
    ).toBe(32000);
    expect(renderChips({ releaseTs: 0, maxOutputTokens: -1 }, ["0K"])).toBe("");
  });
});

test("retains the dev spec-bar deduplication and new model page sections", () => {
  expect(
    renderToStaticMarkup(
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <ModelHeaderChips
          metadata={{
            releaseTs: 0,
            contextWindow: 128000,
            supportsTools: true,
          }}
          hideLimits
          omit={["MODELS.CAPABILITY.TOOLS"]}
        />
      </NextIntlClientProvider>,
    ),
  ).toBe("");
  const source = readFileSync(
    new URL("./model-detail.tsx", import.meta.url),
    "utf8",
  );
  for (const name of [
    "ModelQuickGeneratePanel",
    "UseCasesSection",
    "HowToCallSection",
    "WhyWanmoSection",
    "CompareSiblingsSection",
    "OfficialReference",
    "ModelFaq",
  ])
    expect(source).toContain(`<${name}`);
});

describe("official release dates", () => {
  test("rejects missing, seconds, sentinel, invalid and future timestamps", () => {
    for (const value of [
      undefined,
      0,
      -1,
      NaN,
      Infinity,
      1700000000,
      1.2,
      8640000000000001,
      Date.now() + 86400000,
    ])
      expect(formatModelReleaseDate(value, "en")).toBe("");
    expect(formatModelReleaseDate(fixture.release_ts, "en")).toBe(
      "Jan 2, 2024",
    );
    expect(formatModelReleaseDate(fixture.release_ts, "zh-CN")).toBe(
      "2024年1月2日",
    );
  });
  test("no record-created or fabricated listing/updated date remains in the detail", () => {
    const source = readFileSync(
      new URL("./model-detail.tsx", import.meta.url),
      "utf8",
    );
    expect(source).not.toContain("created_time");
    expect(source).not.toContain("LAST_UPDATED");
    expect(source).not.toContain("listed_at");
    expect(source).toContain("MODEL_PAGE.KNOWLEDGE_CUTOFF");
    expect(source).toMatch(/formatModelReleaseDate\(\s*m.release_ts/);
  });
});

describe("localized model titles", () => {
  test("all 18 locales keep names, descriptions, keywords and metadata relationships", () => {
    const files = readdirSync("public/i18n").filter((name) =>
      name.endsWith(".json"),
    );
    expect(files).toHaveLength(18);
    for (const file of files) {
      const locale = file.slice(0, -5) as Locale;
      const messages = JSON.parse(readFileSync(`public/i18n/${file}`, "utf8"));
      const errors: unknown[] = [];
      const translate = createTranslator({
        locale,
        messages,
        onError: (error) => errors.push(error),
      });
      for (const [name, free] of [
        [fixture.model_name, false],
        ["synthetic-CAPIbara-API:free", true],
        ["synthetic-" + "LongName".repeat(32), false],
      ] as const) {
        const model = { ...fixture, model_name: name, is_free: free };
        const text = modelMetaText(translate, {
          model,
          models: [],
          atCapacity: false,
        });
        expect(text.title).toContain(modelDisplayName(model));
        expect(text.title).not.toContain(`${modelDisplayName(model)} API`);
        expect(text.description).toContain("API");
        expect(text.keywords).toContain("API");
        const metadata = getPageMetadata({ ...text, locale, href: "/models" });
        expect(metadata.openGraph?.title).toEqual(metadata.title);
        expect(metadata.twitter?.title).toEqual(metadata.title);
        expect(metadata.alternates).toEqual(
          getPageMetadata({
            ...text,
            title: text.title + " API",
            locale,
            href: "/models",
          }).alternates,
        );
        expect(metadata.alternates?.languages).toBeDefined();
        const schema = buildModelSchema({
          name,
          url: "/models",
          vendorName: model.vendor,
          image: "/images/synthetic.svg",
          pricing: getPublicModelPricing(model),
          description: text.description,
        });
        if (free) expect(schema).toBeNull();
        else expect(schema?.name).toBe(name);
      }
      for (const key of Object.keys(messages.MODEL_PAGE).filter((key) =>
        key.startsWith("META_TITLE"),
      )) {
        expect(
          translate(`MODEL_PAGE.${key}`, {
            name: fixture.model_name,
            fixed: "yes",
            kind: "fixed",
            price: "$1",
            input: "$1",
            appName: "Synthetic",
          }),
        ).not.toContain(`${fixture.model_name} API`);
      }
      expect(translate("MODEL_SEO.H1", { name: fixture.model_name })).toBe(
        fixture.model_name,
      );
      expect(formatModelReleaseDate(fixture.release_ts, locale)).not.toBe("");
      expect(errors).toEqual([]);
    }
  });
  test("FAQ context and explicit false follow the same trusted rules", () => {
    const items = modelSeoFaqItems(t, {
      model: {
        ...fixture,
        tags: ["1e3K"],
        metadata: {
          releaseTs: 0,
          isReasoning: false,
          reasoningEfforts: ["high"],
          maxOutputTokens: -1,
        },
      },
      siblings: [],
      apiUrl: "https://synthetic.invalid",
      locale: "en",
    });
    expect(
      items.some((item) => /context window|reasoning|max output/i.test(item.q)),
    ).toBe(false);
  });
});
