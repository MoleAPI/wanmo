import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { env } from "@/lib/config/env";
import { JsonLd } from "../json-ld";
import {
  buildAboutPageSchema,
  buildContactPageSchema,
  buildModelSchema,
  buildOrganizationSchema,
  buildSoftwareApplicationSchema,
  buildWebSiteSchema,
  getPublicModelPricing,
} from "../structured-data";

test("JSON-LD preserves text without emitting raw HTML delimiters", () => {
  const data = buildModelSchema({
    ...model,
    description: "Input < output",
    pricing: { kind: "tokens", input: 2, output: 5, updated: undefined },
  });
  const html = renderToStaticMarkup(createElement(JsonLd, { data }));
  const json = html.slice(html.indexOf(">") + 1, -"</script>".length);
  expect(json).not.toContain("<");
  expect(JSON.parse(json)).toEqual(data);
});

test("WebSite points SearchAction at every locale's model catalog", () => {
  for (const locale of routing.locales) {
    expect(buildWebSiteSchema(locale).potentialAction).toMatchObject({
      "@type": "SearchAction",
      target: {
        urlTemplate: `${env.siteOrigin}${getPathname({ locale, href: "/models" })}?q={search_term_string}`,
      },
    });
  }
  expect(buildWebSiteSchema("ja").potentialAction).toMatchObject({
    target: {
      urlTemplate: `${env.siteOrigin}/ja/moderu?q={search_term_string}`,
    },
  });
});

test("Organization uses public legal details only when configured", () => {
  const facts = {
    legalName: "Example Company",
    legalAddress: "Example Street",
    legalIncorpDate: "2025-01-02",
    legalRegNo: "EX-01",
  };
  const keys = Object.keys(facts) as (keyof typeof facts)[];
  const saved = keys.map((key) => env[key]);
  try {
    for (const key of keys) Reflect.set(env, key, "");
    const basic = buildOrganizationSchema();
    expect(basic).toMatchObject({
      "@id": `${env.siteOrigin}/#organization`,
      logo: {
        "@type": "ImageObject",
        url: `${env.siteOrigin}/images/logo/logo.png`,
      },
      contactPoint: {
        "@type": "ContactPoint",
        email: env.supportEmail,
        contactType: "customer support",
      },
    });
    for (const field of [
      "legalName",
      "address",
      "foundingDate",
      "identifier",
    ]) {
      expect(basic).not.toHaveProperty(field);
    }
    for (const key of keys) Reflect.set(env, key, facts[key]);
    expect(buildOrganizationSchema()).toMatchObject({
      legalName: facts.legalName,
      address: facts.legalAddress,
      foundingDate: facts.legalIncorpDate,
      identifier: { value: facts.legalRegNo },
    });
    expect(buildContactPageSchema("zh-TW")).toMatchObject({
      "@type": "ContactPage",
      url: `${env.siteOrigin}/zh-TW/contact`,
      mainEntity: { "@id": basic["@id"] },
    });
    expect(buildAboutPageSchema("fr")).toMatchObject({
      "@type": "AboutPage",
      url: `${env.siteOrigin}/fr/mentions-legales`,
      about: { "@id": basic["@id"] },
    });
  } finally {
    keys.forEach((key, index) => Reflect.set(env, key, saved[index]));
  }
});

test("platform schema lists distinct free and pay-as-you-go offers", () => {
  const schema = buildSoftwareApplicationSchema({
    locale: "zh-CN",
    description: "Wanmo",
  });
  expect(schema.offers).toMatchObject([
    { name: "Free tier (:free)", price: 0 },
    { name: "Pay-As-You-Go", url: `${env.siteOrigin}/zh-CN/pricing` },
  ]);
});

const model = {
  name: "example",
  description: "Example model",
  image: "/badge",
  url: "/en/models/example/model",
  vendorName: "Example",
};

test("model schema publishes only this model’s public unit rates", () => {
  const source = {
    is_free: false,
    is_fixed_price: false,
    input_price: 99,
    output_price: 98,
    public_price: {
      tier: "default" as const,
      ratio: 1,
      unit: "usd_per_million_tokens" as const,
      rates: { input: 2, output: 5 },
      group_ratio: { private: 0.01 },
    },
    price_updated_at: "2025-01-02T00:00:00Z",
  };
  const pricing = getPublicModelPricing(source);
  expect(pricing).toEqual({
    kind: "tokens",
    input: 2,
    output: 5,
    updated: "2025-01-02T00:00:00.000Z",
  });
  const schema = buildModelSchema({ ...model, pricing });
  expect(schema?.offers).toMatchObject([
    { name: "Input tokens", priceSpecification: { price: 2 } },
    { name: "Output tokens", priceSpecification: { price: 5 } },
  ]);
  expect(JSON.stringify(schema)).not.toContain('"price":0');
  expect(JSON.stringify(schema)).not.toContain("private");
});

test("tiered and grid models omit an unqualified product", () => {
  for (const variable of [
    { is_tiered: true },
    { grid_pricing: [{ Pricing: 1 }] },
  ]) {
    const pricing = getPublicModelPricing({
      ...variable,
      is_free: false,
      is_fixed_price: false,
      input_price: 99,
      output_price: 98,
    });
    const schema = buildModelSchema({ ...model, pricing });
    expect(schema).toBeNull();
  }
});

test("fixed public prices remain correct without assuming a token unit", () => {
  const source = {
    is_free: false,
    is_fixed_price: true,
    fixed_price: 99,
    public_offers: [
      {
        tier: "default" as const,
        ratio: 1,
        unit: "usd_per_call" as const,
        rates: { fixed: 0.84 },
      },
      {
        tier: "discount" as const,
        ratio: 0.5,
        unit: "usd_per_image" as const,
        rates: { fixed: 0.42 },
      },
    ],
  };
  const schema = buildModelSchema({
    ...model,
    pricing: getPublicModelPricing(source),
  });
  expect(getPublicModelPricing(source)).toMatchObject({
    kind: "fixed",
    price: 0.42,
    unit: "image",
  });
  expect(schema).toBeNull();
});

test("model products use typed public USD token rates without invented merchant fields", () => {
  const schema = buildModelSchema({
    ...model,
    pricing: { kind: "tokens", input: 0.15, output: 0.6, updated: undefined },
  });
  expect(schema).toMatchObject({
    "@type": "Product",
    brand: { "@type": "Brand", name: model.vendorName },
  });
  expect(schema?.offers).toMatchObject([
    {
      name: "Input tokens",
      priceCurrency: "USD",
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: 0.15,
        priceCurrency: "USD",
        referenceQuantity: { value: 1000000, unitText: "tokens" },
      },
    },
    {
      name: "Output tokens",
      priceCurrency: "USD",
      priceSpecification: {
        price: 0.6,
        referenceQuantity: { value: 1000000, unitText: "tokens" },
      },
    },
  ]);
  const text = JSON.stringify(schema);
  for (const key of [
    "SoftwareApplication",
    "aggregateRating",
    "review",
    "availability",
    "shippingDetails",
    "hasMerchantReturnPolicy",
  ])
    expect(text).not.toContain(key);
  for (const offer of schema?.offers as { price?: number }[])
    expect(offer).not.toHaveProperty("price");
  expect(
    buildModelSchema({
      ...model,
      pricing: { kind: "free", updated: undefined },
    }),
  ).toBeNull();
  expect(
    buildModelSchema({
      ...model,
      pricing: {
        kind: "tokens",
        input: undefined,
        output: undefined,
        updated: undefined,
      },
    }),
  ).toBeNull();
  expect(
    buildModelSchema({
      ...model,
      pricing: { kind: "tokens", input: -1, output: NaN, updated: undefined },
    }),
  ).toBeNull();
  expect(
    buildModelSchema({
      ...model,
      pricing: {
        kind: "tokens",
        input: 0,
        output: undefined,
        updated: undefined,
      },
    })?.offers,
  ).toMatchObject([{ name: "Input tokens", priceSpecification: { price: 0 } }]);
});
