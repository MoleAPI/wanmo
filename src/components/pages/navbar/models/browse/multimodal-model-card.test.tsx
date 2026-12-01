import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import zh from "../../../../../../public/i18n/zh-CN.json";
import type { PricingCatalogModel } from "@/openapi";
import { ModelFilters } from "@/components/elements/model/model-filters";
import { ModelCard } from "@/components/elements/model/model-card";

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
      <ModelCard model={m} />
    </NextIntlClientProvider>,
  );

describe("shared model card", () => {
  test("media has one trial link into Create and one model detail link", () => {
    const out = render(model({ type: "image" }));
    expect(out).toContain(
      'href="/zh-CN/create?model=gpt-image-2&amp;tab=image"',
    );
    expect(out).toContain('href="/zh-CN/models/openai/gpt-image-2"');
    expect(out).toContain(zh.MODELS.MULTIMODAL.TRY);
    expect(out).not.toContain("<img");
  });
  test("text has explicit input and output prices, a chat CTA and no cover", () => {
    const out = render(model({ model_name: "text-model", type: "text" }));
    expect(out).toContain('href="/zh-CN/chat?model=text-model"');
    expect(out).toContain("输入");
    expect(out).toContain("输出");
    expect(out).not.toContain("<picture");
    expect(out).not.toContain(zh.STUDIO.COMMON.RECREATE);
  });
  test("badges reflect catalog inputs and omit unknown capabilities", () => {
    const plain = render(model({ type: "image" }));
    const edit = render(
      model({
        type: "image",
        metadata: { inputModalities: ["text", "image"] },
      }),
    );
    expect(plain).not.toContain(zh.MODELS.MULTIMODAL.TAG_IMAGE_EDIT);
    expect(edit).toContain(zh.MODELS.MULTIMODAL.TAG_IMAGE_EDIT);
    const endpoint = render(
      model({ type: "image", supported_endpoint_types: ["image2image"] }),
    );
    expect(endpoint).toContain(zh.MODELS.MULTIMODAL.TAG_IMAGE_EDIT);
    const video = render(
      model({ type: "video", supported_endpoint_types: ["image2video"] }),
    );
    expect(video).toContain(zh.MODELS.MULTIMODAL.TAG_IMAGE_TO_VIDEO);
  });
  test("each interactive link is a sibling, never nested", () => {
    for (const chunk of render(model({})).split("<a ").slice(1))
      expect(chunk.slice(0, chunk.indexOf("</a>"))).not.toContain("<a ");
  });
});

test("the crawlable model directory keeps server translations on the server", () => {
  const source = readFileSync(
    new URL("../directory/model-directory-section.tsx", import.meta.url),
    "utf8",
  );
  expect(source).toContain('from "next-intl/server"');
  expect(source).not.toContain('"use client"');
});

test("shared media filters omit empty option rows", () => {
  const renderFilters = (models: PricingCatalogModel[]) =>
    renderToStaticMarkup(
      <NextIntlClientProvider locale="zh-CN" messages={zh} timeZone="UTC">
        <ModelFilters
          models={models}
          kind="image"
          filter={{
            models,
            vendors: [],
            purposes: [],
            setVendors: () => {},
            setPurposes: () => {},
          }}
        />
      </NextIntlClientProvider>,
    );
  expect(renderFilters([])).not.toContain('role="group"');
  const plain = renderFilters([model({ type: "image" })]);
  expect(plain).not.toContain(zh.MODELS.FILTER.CATEGORIES);
  expect(plain).toContain(zh.MODELS.FILTER.PROVIDERS);
  const known = renderFilters([
    model({ type: "image", metadata: { categories: ["product"] } }),
  ]);
  expect(known).toContain(zh.STUDIO.PURPOSE.product);
});
