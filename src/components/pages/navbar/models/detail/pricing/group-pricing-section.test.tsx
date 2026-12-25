import { TierHint } from "@/components/elements/pricing/tier-hint";
import type {
  ModelWithPublicPricing,
  PublicPriceTier,
} from "@/lib/api/pricing";
import type { PricingCatalogDetail } from "@/openapi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it } from "bun:test";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import zh from "../../../../../../../public/i18n/zh-CN.json";
import { GroupPricingSection } from "./group-pricing-section";

const tier = (over: Partial<PublicPriceTier>): PublicPriceTier => ({
  label: "",
  time_based: false,
  standard: false,
  rates: { input: 1, output: 2 },
  ...over,
});

function tierNames(tiers: PublicPriceTier[]) {
  const html = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="zh-CN" messages={zh} timeZone="UTC">
        <GroupPricingSection
          model={
            {
              model_name: "tiered",
              enable_groups: ["lane"],
              is_tiered: true,
              public_tiers: tiers,
            } as unknown as ModelWithPublicPricing<PricingCatalogDetail>
          }
          groupRatioMap={{ lane: 1 }}
          groupProviders={{}}
          defaultOpen
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  return [...html.matchAll(/<tr[^>]*><td[^>]*>([^<]*)</g)].map((m) =>
    m[1].replace("&gt;", ">"),
  );
}

it("translates the known time labels and shows others as sent", () => {
  expect(
    tierNames([
      tier({ label: "peak", time_based: true }),
      tier({ label: "off_peak", time_based: true }),
      tier({ label: "week_end", time_based: true }),
    ]),
  ).toEqual(["高峰", "低谷", "week_end"]);
});

it("names an unlabelled tier by its range, else by its position", () => {
  expect(
    tierNames([
      tier({ max_len: 272000 }),
      tier({}),
      tier({ time_based: true }),
    ]),
  ).toEqual(["≤ 27.2万", "第 2 档", "第 3 档"]);
});

it("keeps one row per tier when a label repeats", () => {
  const peak = { label: "peak", time_based: true };
  expect(
    tierNames([
      tier({ ...peak, max_len: 272000 }),
      tier({ ...peak, min_len: 272000 }),
    ]),
  ).toEqual(["≤ 27.2万 · 高峰", "> 27.2万 · 高峰"]);
});

it("shows the public context boundary only for adjoining tiers", () => {
  const hint = (min: number) =>
    renderToStaticMarkup(
      <NextIntlClientProvider locale="zh-CN" messages={zh} timeZone="UTC">
        <TierHint
          model={{
            public_price: {
              tier: "relay",
              ratio: 1,
              unit: "usd_per_million_tokens",
              rates: { input: 1, output: 2 },
            },
            public_tiers: [
              tier({ standard: true, max_len: 272000 }),
              tier({ min_len: min }),
            ],
          }}
        />
      </NextIntlClientProvider>,
    );
  expect(hint(272000)).toContain("&gt; 27.2万");
  expect(hint(300000)).not.toContain("27.2万");
});
