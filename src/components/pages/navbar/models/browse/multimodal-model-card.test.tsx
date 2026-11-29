import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import zh from "../../../../../../public/i18n/zh-CN.json";
import type { PricingCatalogModel } from "@/openapi";
import { MultimodalModelCard } from "./multimodal-model-card";

const model = (over: Partial<PricingCatalogModel>) =>
  ({
    model_name: "gpt-image-2",
    vendor: "OpenAI",
    vendor_id: 1,
    type: "text",
    tags: [],
    release_ts: 0,
    is_free: false,
    online: true,
    input_price: 4.25,
    output_price: 25.5,
    fixed_price: 0,
    is_fixed_price: false,
    chat: false,
    supported_endpoint_types: ["image-generation"],
    enable_groups: [],
    ...over,
  }) as PricingCatalogModel;

const render = (m: PricingCatalogModel) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="zh-CN" messages={zh} timeZone="UTC">
      <MultimodalModelCard model={m} />
    </NextIntlClientProvider>,
  );

describe("multimodal card (critic v2 P0)", () => {
  test("three quick actions: copy id, try in chat, call docs", () => {
    const out = render(model({}));
    const M = zh.MODELS.MULTIMODAL;
    for (const label of [M.ACTION_COPY_ID, M.ACTION_TRY, M.ACTION_DOCS])
      expect(out).toContain(label);
    expect(out).toContain('href="/zh-CN/chat?model=gpt-image-2"');
    expect(out).toContain(
      'href="/zh-CN/models/openai/gpt-image-2#how-to-call"',
    );
    expect(out).toContain('href="/zh-CN/models/openai/gpt-image-2"');
  });

  test("no interactive element nests inside another (React #418)", () => {
    const out = render(model({}));
    // Walk the anchors: none may contain another <a> or a <button>.
    for (const chunk of out.split("<a ").slice(1)) {
      const inner = chunk.slice(0, chunk.indexOf("</a>"));
      expect(inner).not.toContain("<a ");
      expect(inner).not.toContain("<button");
    }
    for (const chunk of out.split("<button").slice(1)) {
      const inner = chunk.slice(0, chunk.indexOf("</button>"));
      expect(inner).not.toContain("<a ");
    }
  });

  test("a token-priced image model says it is not billed per image", () => {
    const out = render(model({}));
    expect(out).toContain(zh.MODELS.MULTIMODAL.IMAGE_TOKEN_CUE);
    expect(out).toContain(zh.MODEL_PAGE.PER_MILLION_IN_OUT_UNIT);
  });

  test("a per-image price reads / 张 and carries no token cue", () => {
    const out = render(
      model({ is_fixed_price: true, fixed_price: 0.04, input_price: 0 }),
    );
    expect(out).toContain(zh.MODEL_PAGE.PER_IMAGE_UNIT);
    expect(out).not.toContain(zh.MODELS.MULTIMODAL.IMAGE_TOKEN_CUE);
  });

  test("each model renders its own cover file (spec v2.3 §6.9)", () => {
    const pairs: [Partial<PricingCatalogModel>, string][] = [
      [{}, "gpt-image-2"],
      [{ model_name: "gpt-image-1.5" }, "gpt-image-1.5"],
      [
        { model_name: "gemini-3-pro-image", vendor: "Google" },
        "gemini-3-pro-image",
      ],
      [
        { model_name: "gemini-3-pro-image-preview", vendor: "Google" },
        "gemini-3-pro-image-preview",
      ],
      [
        { model_name: "doubao-seedream-5-5-261028", vendor: "Unknown" },
        "doubao-seedream-5-5-261028",
      ],
    ];
    for (const [over, slug] of pairs) {
      const out = render(model(over));
      expect(out).toContain(`/images/models/${slug}.webp`);
      expect(out).toContain(`/images/models/${slug}.avif`);
      expect(out).toContain('loading="lazy"');
      expect(out).toContain('decoding="async"');
    }
  });

  test("a model without artwork gets its own procedural cover", () => {
    const seed = (name: string) =>
      render(model({ model_name: name, vendor: "Kling", type: "video" })).match(
        /data-cover-seed="([0-9a-f]+)"/,
      )?.[1];
    const a = seed("kling-1.6");
    const b = seed("kling-2.0");
    expect(a).toBeTruthy();
    expect(b).toBeTruthy();
    expect(a).not.toBe(b);
    const out = render(model({ model_name: "kling-2.0", vendor: "Kling" }));
    expect(out).not.toContain("/images/models/");
    // Theme variables only, never a literal colour.
    expect(out).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  test("vendor name on the cover corner and in the card body", () => {
    for (const [over, name] of [
      [{}, "OpenAI"],
      [{ model_name: "gemini-3-pro-image", vendor: "Google" }, "Google"],
      [
        { model_name: "doubao-seedream-5-5-261028", vendor: "Unknown" },
        "ByteDance",
      ],
      [{ model_name: "kling-2.0", vendor: "Kling" }, "Kling"],
    ] as const) {
      const out = render(model(over));
      const hits = out.split(`>${name}</span>`).length - 1;
      expect(hits).toBe(2);
      expect(out).not.toContain(">Unknown<");
    }
  });

  test("design charter: no arbitrary sizes, uppercase or wide tracking", () => {
    for (const file of [
      "multimodal-model-card.tsx",
      "multimodal-card-actions.tsx",
      "procedural-cover.tsx",
    ]) {
      const src = readFileSync(join(import.meta.dir, file), "utf8");
      expect(src).not.toMatch(/text-\[\d/);
      expect(src).not.toMatch(/\buppercase\b/);
      expect(src).not.toMatch(/tracking-\[/);
    }
  });
});
