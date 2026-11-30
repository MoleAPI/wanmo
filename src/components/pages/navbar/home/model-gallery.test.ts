import { describe, expect, test } from "bun:test";
import {
  proceduralSignature,
  resolveMultimodalCover,
} from "@/lib/api/multimodal-cover";
import { resolveModelPricing } from "@/lib/api/pricing";
import {
  GALLERY_FLAGSHIP_POOL,
  GALLERY_ROW_MAX,
  galleryPrice,
  mediaTag,
  pickFlagship,
  selectGallery,
  textTag,
  verifiedSavingsPct,
  type GalleryModel,
} from "./model-gallery";

const DAY = 86_400;

const model = (over: Partial<GalleryModel>): GalleryModel => ({
  model_name: "x",
  vendor: "OpenAI",
  vendor_id: 1,
  type: "text",
  tags: [],
  release_ts: 0,
  is_free: false,
  online: true,
  input_price: 1,
  output_price: 2,
  fixed_price: 0,
  is_fixed_price: false,
  chat: true,
  supported_endpoint_types: [],
  ...over,
});

const CATALOG: GalleryModel[] = [
  // Multimodal
  model({
    model_name: "gemini-3-pro-image",
    vendor: "Google",
    release_ts: 5 * DAY,
  }),
  model({
    model_name: "gemini-2-image",
    vendor: "Google",
    release_ts: 1 * DAY,
  }),
  model({ model_name: "gpt-image-2", vendor: "OpenAI", release_ts: 4 * DAY }),
  model({
    model_name: "doubao-seedream-5-5-261028",
    vendor: "Unknown",
    release_ts: 3 * DAY,
  }),
  model({
    model_name: "veo-3.1",
    vendor: "Unknown",
    type: "video",
    is_fixed_price: true,
    fixed_price: 0.4,
    release_ts: 2 * DAY,
  }),
  model({ model_name: "gpt-audio-2", vendor: "OpenAI", release_ts: 2 * DAY }),
  model({
    model_name: "kling-v3",
    vendor: "Kling",
    type: "video",
    is_fixed_price: true,
    fixed_price: 0.3,
    release_ts: 9 * DAY,
  }),
  model({
    model_name: "free-image:free",
    vendor: "Google",
    type: "image",
    is_free: true,
    release_ts: 99 * DAY,
  }),
  // Text
  model({
    model_name: "claude-sonnet-5",
    vendor: "Anthropic",
    input_price: 3,
    output_price: 15,
    release_ts: 6 * DAY,
  }),
  model({
    model_name: "claude-haiku-5",
    vendor: "Anthropic",
    input_price: 1,
    output_price: 5,
    release_ts: 8 * DAY,
  }),
  model({
    model_name: "claude-opus-5",
    vendor: "Anthropic",
    input_price: 15,
    output_price: 75,
    release_ts: 6 * DAY,
  }),
  model({
    model_name: "gpt-6",
    vendor: "OpenAI",
    input_price: 2,
    output_price: 8,
    release_ts: 7 * DAY,
  }),
  model({
    model_name: "gpt-6-mini",
    vendor: "OpenAI",
    input_price: 0.2,
    output_price: 0.8,
    release_ts: 9 * DAY,
  }),
  model({
    model_name: "gemini-3-pro",
    vendor: "Google",
    input_price: 2,
    output_price: 12,
    release_ts: 6 * DAY,
  }),
  model({
    model_name: "gemini-3-flash",
    vendor: "Google",
    input_price: 0.3,
    output_price: 2.5,
    release_ts: 9 * DAY,
  }),
  model({
    model_name: "deepseek-v4",
    vendor: "DeepSeek",
    input_price: 0.3,
    output_price: 1.2,
    release_ts: 6 * DAY,
  }),
  model({
    model_name: "deepseek-v4:free",
    vendor: "DeepSeek",
    is_free: true,
    input_price: 0,
    output_price: 0,
    release_ts: 9 * DAY,
  }),
  model({
    model_name: "qwen-4",
    vendor: "Alibaba",
    input_price: 1,
    output_price: 3,
    release_ts: 9 * DAY,
  }),
  model({
    model_name: "unpriced-gpt",
    vendor: "OpenAI",
    input_price: 0,
    output_price: 0,
    release_ts: 99 * DAY,
  }),
];

describe("home gallery v2.4: video & image row", () => {
  const { media } = selectGallery(CATALOG);

  test("up to six, video and image in turn, new vendors first, never audio", () => {
    expect(media).toHaveLength(GALLERY_ROW_MAX);
    expect(media.map((c) => [c.model.model_name, c.modality])).toEqual([
      // video: no video has artwork, so the newest one
      ["kling-v3", "video"],
      // image: artwork first, newest, from a vendor not shown yet
      ["gemini-3-pro-image", "image"],
      // then an unseen vendor x modality pair for each modality
      ["veo-3.1", "video"],
      ["gpt-image-2", "image"],
      ["doubao-seedream-5-5-261028", "image"],
      // then whatever is left
      ["gemini-2-image", "image"],
    ]);
    expect(media.map((c) => c.model.model_name)).not.toContain("gpt-audio-2");
    for (const c of media) expect(["video", "image"]).toContain(c.modality);
  });

  test("no two cards ever show the same picture (spec v2.3 §6.9)", () => {
    const pictures = media.map(({ model: m, modality }) => {
      const cover = resolveMultimodalCover(m.model_name, modality);
      return cover.kind === "raster"
        ? cover.webp
        : proceduralSignature(cover.art);
    });
    expect(new Set(pictures).size).toBe(pictures.length);
  });

  test("'Unknown' vendors are resolved from the id before anything renders", () => {
    const { media: picked } = selectGallery(
      CATALOG.filter((m) =>
        ["doubao-seedream-5-5-261028", "veo-3.1"].includes(m.model_name),
      ),
    );
    expect(picked.map((c) => [c.model.model_name, c.model.vendor])).toEqual([
      ["veo-3.1", "Google"],
      ["doubao-seedream-5-5-261028", "ByteDance"],
    ]);
  });

  test("free and unpriced models never appear", () => {
    const names = media.map((c) => c.model.model_name);
    expect(names).not.toContain("free-image:free");
  });

  test("each card's one-line tag is read off the model (≤ 3 lines per card)", () => {
    expect(
      Object.fromEntries(media.map((c) => [c.model.model_name, c.tag])),
    ).toEqual({
      "kling-v3": "HOME.GALLERY.TAG.CINEMA_VIDEO",
      "gemini-3-pro-image": "HOME.GALLERY.TAG.NATIVE_IMAGE",
      "veo-3.1": "HOME.GALLERY.TAG.CINEMA_VIDEO",
      "gpt-image-2": "HOME.GALLERY.TAG.NATIVE_IMAGE",
      "doubao-seedream-5-5-261028": "HOME.GALLERY.TAG.IMAGE_GEN",
      "gemini-2-image": "HOME.GALLERY.TAG.NATIVE_IMAGE",
    });
    expect(mediaTag(model({ model_name: "wan-2.5-i2v" }), "video")).toBe(
      "HOME.GALLERY.TAG.IMAGE_TO_VIDEO",
    );
    expect(
      mediaTag(
        model({
          model_name: "flux-kontext-edit",
          type: "image",
          metadata: { inputModalities: ["text", "image"] },
        }),
        "image",
      ),
    ).toBe("HOME.GALLERY.TAG.IMAGE_EDIT");
  });
});

describe("home gallery v2.4: flagship text row", () => {
  const { text } = selectGallery(CATALOG);

  test("one flagship per coloured vendor, then other vendors, then runners-up, six at most", () => {
    expect(text.map((t) => [t.model.model_name, t.tint])).toEqual([
      ["claude-opus-5", "anthropic"],
      ["gpt-6", "openai"],
      ["gemini-3-pro", "google"],
      ["deepseek-v4", "deepseek"],
      // a vendor without a colour of its own takes the accent
      ["qwen-4", "accent"],
      ["claude-sonnet-5", "anthropic"],
    ]);
    expect(text.length).toBeLessThanOrEqual(GALLERY_ROW_MAX);
  });

  test("a light tier never beats the full model, however new", () => {
    const names = text.map((t) => t.model.model_name);
    for (const light of ["claude-haiku-5", "gpt-6-mini", "gemini-3-flash"])
      expect(names).not.toContain(light);
  });

  test("a vendor without a priced paid model is left out", () => {
    const { text: partial } = selectGallery(
      CATALOG.filter(
        (m) => !m.model_name.startsWith("deepseek-v4") || m.is_free,
      ),
    );
    expect(partial.map((t) => t.model.vendor)).not.toContain("DeepSeek");
    expect(partial.map((t) => t.model.model_name)).not.toContain(
      "deepseek-v4:free",
    );
  });

  test("audience tags come from tier, vendor and the reasoning flag", () => {
    expect(text.map((t) => t.tag)).toEqual([
      "HOME.GALLERY.TAG.CLAUDE_CODE",
      "HOME.GALLERY.TAG.CODEX",
      "HOME.GALLERY.TAG.LONG_CONTEXT",
      "HOME.GALLERY.TAG.VALUE_REASONING",
      "HOME.GALLERY.TAG.GENERAL",
      "HOME.GALLERY.TAG.CLAUDE_CODE",
    ]);
    expect(
      textTag(model({ model_name: "claude-haiku-5", vendor: "Anthropic" })),
    ).toBe("HOME.GALLERY.TAG.FAST");
    expect(textTag(model({ model_name: "o5-pro", vendor: "OpenAI" }))).toBe(
      "HOME.GALLERY.TAG.REASONING",
    );
    expect(
      textTag(
        model({
          model_name: "kimi-k3",
          vendor: "Moonshot",
          metadata: { isReasoning: true, releaseTs: 0 },
        }),
      ),
    ).toBe("HOME.GALLERY.TAG.REASONING");
  });
});

describe("home gallery: determinism and empty catalog", () => {
  test("input order does not change the pick (server and client agree)", () => {
    const reversed = selectGallery([...CATALOG].reverse());
    expect(reversed).toEqual(selectGallery(CATALOG));
  });

  test("an empty catalog selects nothing", () => {
    expect(selectGallery([])).toEqual({ text: [], media: [] });
  });
});

describe("home gallery: Save X% only against provider_official", () => {
  const offer = (comparison: Record<string, unknown> | undefined) =>
    model({
      model_name: "claude-opus-5",
      vendor: "Anthropic",
      public_price: {
        tier: "default",
        ratio: 1,
        unit: "usd_per_million_tokens",
        rates: { input: 9, output: 45 },
        ...(comparison ? { comparison } : {}),
      },
    } as Partial<GalleryModel>);

  test("a verified official list price yields the rounded saving", () => {
    const price = resolveModelPricing(
      offer({
        kind: "provider_official",
        rates: { input: 15, output: 75 },
        source_url: "https://www.anthropic.com/pricing",
        source_checked_at: "2026-11-01",
      }),
    );
    expect(verifiedSavingsPct(price)).toBe(40);
  });

  test("no source, an internal baseline or no comparison yields nothing", () => {
    for (const comparison of [
      { kind: "provider_official", rates: { input: 15, output: 75 } },
      {
        kind: "wanmo_standard",
        rates: { input: 15, output: 75 },
        source_url: "https://wanmo.ai",
        source_checked_at: "2026-11-01",
      },
      undefined,
    ])
      expect(verifiedSavingsPct(resolveModelPricing(offer(comparison)))).toBe(
        null,
      );
  });

  test("a free model never shows a saving", () => {
    expect(
      verifiedSavingsPct({
        isFree: true,
        discountPct: 100,
        comparisonKind: "provider_official",
        comparisonSourceUrl: "https://example.com",
      }),
    ).toBe(null);
  });
});

/** A token-priced model with a provider_official list price next to ours. */
const tokenOffer = (
  over: Partial<GalleryModel>,
  rates: { input: number; output: number },
  list?: { input: number; output: number },
  comparison: Record<string, unknown> = {
    kind: "provider_official",
    source_url: "https://example.com/pricing",
    source_checked_at: "2026-11-01",
  },
) =>
  model({
    input_price: rates.input,
    output_price: rates.output,
    public_price: {
      tier: "default",
      ratio: 1,
      unit: "usd_per_million_tokens",
      rates,
      ...(list ? { comparison: { ...comparison, rates: list } } : {}),
    },
    ...over,
  } as Partial<GalleryModel>);

/** A fixed-price model (per image or per call) with an optional list price. */
const fixedOffer = (
  over: Partial<GalleryModel>,
  unit: "usd_per_image" | "usd_per_call",
  fixed: number,
  list?: number,
  comparison: Record<string, unknown> = {
    kind: "provider_official",
    source_url: "https://example.com/pricing",
    source_checked_at: "2026-11-01",
  },
) =>
  model({
    is_fixed_price: true,
    fixed_price: fixed,
    public_price: {
      tier: "default",
      ratio: 1,
      unit,
      rates: { fixed },
      ...(list !== undefined
        ? { comparison: { ...comparison, rates: { fixed: list } } }
        : {}),
    },
    ...over,
  } as Partial<GalleryModel>);

describe("Wave-4 1.2: the card price line, verified discount first", () => {
  test("a verified official list price above ours is the -XX% badge", () => {
    expect(
      galleryPrice(
        tokenOffer(
          { model_name: "claude-opus-5", vendor: "Anthropic" },
          { input: 9.75, output: 48.75 },
          { input: 15, output: 75 },
        ),
      ),
    ).toEqual({ kind: "discount", pct: 35 });
    expect(
      galleryPrice(
        tokenOffer(
          { model_name: "gpt-6", vendor: "OpenAI" },
          { input: 1.7, output: 6.8 },
          { input: 2, output: 8 },
        ),
      ),
    ).toEqual({ kind: "discount", pct: 15 });
    // Per image and per call, against the verified fixed list price.
    expect(
      galleryPrice(
        fixedOffer(
          { model_name: "seedream-5", vendor: "ByteDance", type: "image" },
          "usd_per_image",
          0.03,
          0.04,
        ),
      ),
    ).toEqual({ kind: "discount", pct: 25 });
    expect(
      galleryPrice(
        fixedOffer(
          { model_name: "kling-v3", vendor: "Kling", type: "video" },
          "usd_per_call",
          0.21,
          0.3,
        ),
      ),
    ).toEqual({ kind: "discount", pct: 30 });
  });

  test("no official price: the compact live price, per M / image / call / second", () => {
    // Token models quote the output rate, the dearer side of the pair.
    expect(
      galleryPrice(
        model({ model_name: "gpt-6", input_price: 0.5, output_price: 2.5 }),
      ),
    ).toEqual({ kind: "price", amount: 2.5, unit: "million" });
    // Priced on input alone: that rate, not a zero.
    expect(
      galleryPrice(
        model({ model_name: "embed-4", input_price: 0.13, output_price: 0 }),
      ),
    ).toEqual({ kind: "price", amount: 0.13, unit: "million" });
    expect(
      galleryPrice(
        fixedOffer(
          { model_name: "seedream-5", vendor: "ByteDance", type: "image" },
          "usd_per_image",
          0.04,
        ),
      ),
    ).toEqual({ kind: "price", amount: 0.04, unit: "image" });
    expect(
      galleryPrice(
        model({
          model_name: "search-agent-2",
          is_fixed_price: true,
          fixed_price: 0.2,
        }),
      ),
    ).toEqual({ kind: "price", amount: 0.2, unit: "request" });
    expect(
      galleryPrice(
        model({
          model_name: "kling-v3",
          vendor: "Kling",
          type: "video",
          is_fixed_price: true,
          fixed_price: 0.3,
        }),
      ),
    ).toEqual({ kind: "price", amount: 0.3, unit: "second" });
  });

  test("a percentage is never made up", () => {
    const rates = { input: 9, output: 45 };
    const list = { input: 15, output: 75 };
    const base = { model_name: "claude-opus-5", vendor: "Anthropic" };
    const price = { kind: "price", amount: 45, unit: "million" } as const;
    // provider_official without a source link is not verified.
    expect(
      galleryPrice(
        tokenOffer(base, rates, list, { kind: "provider_official" }),
      ),
    ).toEqual(price);
    // A plain http source is not accepted either.
    expect(
      galleryPrice(
        tokenOffer(base, rates, list, {
          kind: "provider_official",
          source_url: "http://example.com/pricing",
        }),
      ),
    ).toEqual(price);
    // Our own standard lane is not an official price.
    expect(
      galleryPrice(
        tokenOffer(base, rates, list, {
          kind: "wanmo_standard",
          source_url: "https://wanmo.ai",
          source_checked_at: "2026-11-01",
        }),
      ),
    ).toEqual(price);
    // Verified, but the official price is the same or lower: no badge.
    expect(galleryPrice(tokenOffer(base, rates, rates))).toEqual(price);
    expect(
      galleryPrice(tokenOffer(base, rates, { input: 8, output: 40 })),
    ).toEqual(price);
    // A saving that rounds to 0% is not a "-0%" badge.
    expect(
      galleryPrice(tokenOffer(base, { input: 14.97, output: 74.85 }, list)),
    ).toEqual({ kind: "price", amount: 74.85, unit: "million" });
    // Fixed prices follow the same rules.
    const image = {
      model_name: "seedream-5",
      vendor: "ByteDance",
      type: "image",
    };
    const flat = { kind: "price", amount: 0.04, unit: "image" } as const;
    expect(
      galleryPrice(fixedOffer(image, "usd_per_image", 0.04, 0.04)),
    ).toEqual(flat);
    expect(
      galleryPrice(fixedOffer(image, "usd_per_image", 0.04, 0.03)),
    ).toEqual(flat);
    expect(
      galleryPrice(
        fixedOffer(image, "usd_per_image", 0.04, 0.08, {
          kind: "provider_official",
        }),
      ),
    ).toEqual(flat);
    // No comparison at all, and a free model, never reach the badge.
    expect(galleryPrice(model({ model_name: "gpt-6" })).kind).toBe("price");
    expect(
      galleryPrice(
        model({
          model_name: "deepseek-v4:free",
          is_free: true,
          input_price: 0,
          output_price: 0,
        }),
      ).kind,
    ).toBe("price");
  });
});

describe("Wave-4 1.2: selectGallery prefers verified discounted flagships", () => {
  const discounted = (name: string) =>
    CATALOG.map((m) =>
      m.model_name === name
        ? tokenOffer(
            m,
            { input: m.input_price * 0.6, output: m.output_price * 0.6 },
            { input: m.input_price, output: m.output_price },
          )
        : m,
    );
  const names = (catalog: GalleryModel[]) =>
    selectGallery(catalog).text.map((t) => t.model.model_name);

  test("with no verified price the row is exactly what it was", () => {
    expect(names(CATALOG)).toEqual([
      "claude-opus-5",
      "gpt-6",
      "gemini-3-pro",
      "deepseek-v4",
      "qwen-4",
      "claude-sonnet-5",
    ]);
  });

  test("a verified sibling takes the vendor's slot inside the flagship pool", () => {
    // claude-sonnet-5 is as new as claude-opus-5 and loses only on price
    // rank; once it carries a verified saving it is Anthropic's card, and it
    // opens the row. Every vendor keeps exactly one first-pass card.
    const row = names(discounted("claude-sonnet-5"));
    expect(row[0]).toBe("claude-sonnet-5");
    expect(row.slice(1, 5)).toEqual([
      "gpt-6",
      "gemini-3-pro",
      "deepseek-v4",
      "qwen-4",
    ]);
    // The undiscounted flagship is still shown, as the runner-up.
    expect(row[5]).toBe("claude-opus-5");
    expect(
      galleryPrice(selectGallery(discounted("claude-sonnet-5")).text[0]!.model),
    ).toEqual({ kind: "discount", pct: 40 });
  });

  test("cards with a verified saving lead the row, vendor order kept in each group", () => {
    const catalog = discounted("deepseek-v4").map((m) =>
      m.model_name === "gemini-3-pro"
        ? tokenOffer(m, { input: 1.7, output: 10.2 }, { input: 2, output: 12 })
        : m,
    );
    expect(names(catalog)).toEqual([
      // verified, in vendor order (google before deepseek)
      "gemini-3-pro",
      "deepseek-v4",
      // then the rest, in vendor order
      "claude-opus-5",
      "gpt-6",
      "qwen-4",
      "claude-sonnet-5",
    ]);
    const kinds = selectGallery(catalog).text.map(
      (t) => galleryPrice(t.model).kind,
    );
    expect(kinds).toEqual([
      "discount",
      "discount",
      "price",
      "price",
      "price",
      "price",
    ]);
  });

  test("a verified light tier never displaces the full flagship", () => {
    for (const light of ["claude-haiku-5", "gpt-6-mini", "gemini-3-flash"])
      expect(names(discounted(light))).not.toContain(light);
  });

  test("a verified retired generation outside the pool does not displace the flagship", () => {
    expect(GALLERY_FLAGSHIP_POOL).toBe(3);
    const anthropic = (name: string, release: number) =>
      model({
        model_name: name,
        vendor: "Anthropic",
        input_price: 3,
        output_price: 15,
        release_ts: release * DAY,
      });
    const old = tokenOffer(
      { model_name: "claude-opus-3", vendor: "Anthropic", release_ts: 1 * DAY },
      { input: 9, output: 45 },
      { input: 15, output: 75 },
    );
    const line = [
      anthropic("claude-opus-5", 9),
      anthropic("claude-opus-4-5", 8),
      anthropic("claude-opus-4", 7),
      old,
    ];
    // Fourth by flagship order: out of the pool, the newest model stays.
    expect(pickFlagship(line)?.model_name).toBe("claude-opus-5");
    // Third by flagship order: in the pool, the verified saving wins.
    expect(pickFlagship(line.slice(1))?.model_name).toBe("claude-opus-3");
    expect(pickFlagship([])).toBe(undefined);
    // Two verified models in the pool: the higher-ranked flagship.
    const both = [
      tokenOffer(
        {
          model_name: "claude-opus-5",
          vendor: "Anthropic",
          release_ts: 9 * DAY,
        },
        { input: 9, output: 45 },
        { input: 15, output: 75 },
      ),
      old,
    ];
    expect(pickFlagship(both)?.model_name).toBe("claude-opus-5");
  });

  test("an uncoloured vendor with a verified saving comes before a newer one without", () => {
    const catalog = [
      ...CATALOG,
      tokenOffer(
        { model_name: "kimi-k3", vendor: "Moonshot", release_ts: 2 * DAY },
        { input: 0.6, output: 2.4 },
        { input: 1, output: 4 },
      ),
    ];
    const row = names(catalog);
    // qwen-4 is newer, kimi-k3 has the verified saving and opens the row.
    expect(row[0]).toBe("kimi-k3");
    expect(row).toContain("qwen-4");
    expect(row.indexOf("kimi-k3")).toBeLessThan(row.indexOf("qwen-4"));
    expect(row).toHaveLength(GALLERY_ROW_MAX);
    // Vendor diversity is intact: six cards, six vendors.
    expect(
      new Set(selectGallery(catalog).text.map((t) => t.model.vendor)).size,
    ).toBe(6);
  });

  test("the media row leads with verified savings and still alternates across vendors", () => {
    const catalog = CATALOG.map((m) =>
      m.model_name === "veo-3.1"
        ? fixedOffer(m, "usd_per_call", 0.28, 0.4)
        : m.model_name === "doubao-seedream-5-5-261028"
          ? fixedOffer({ ...m, type: "image" }, "usd_per_image", 0.03, 0.04)
          : m,
    );
    const { media } = selectGallery(catalog);
    expect(
      media.slice(0, 2).map((c) => [c.model.model_name, c.modality]),
    ).toEqual([
      ["veo-3.1", "video"],
      ["doubao-seedream-5-5-261028", "image"],
    ]);
    expect(media.slice(0, 2).map((c) => galleryPrice(c.model))).toEqual([
      { kind: "discount", pct: 30 },
      { kind: "discount", pct: 25 },
    ]);
    expect(media).toHaveLength(GALLERY_ROW_MAX);
    // Same six models as without the savings: only the order changed.
    expect(media.map((c) => c.model.model_name).sort()).toEqual(
      selectGallery(CATALOG)
        .media.map((c) => c.model.model_name)
        .sort(),
    );
    expect(media.map((c) => c.modality).slice(0, 4)).toEqual([
      "video",
      "image",
      "video",
      "image",
    ]);
  });

  test("the pick stays deterministic with savings in the catalog", () => {
    const catalog = discounted("claude-sonnet-5");
    expect(selectGallery([...catalog].reverse())).toEqual(
      selectGallery(catalog),
    );
  });
});
