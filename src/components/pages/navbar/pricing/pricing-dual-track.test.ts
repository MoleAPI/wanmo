import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createTranslator } from "next-intl";
import en from "../../../../../public/i18n/en.json";
import zh from "../../../../../public/i18n/zh-CN.json";

const page = readFileSync(join(import.meta.dir, "pricing.tsx"), "utf8");
const card = readFileSync(
  join(import.meta.dir, "../../../elements/content/pricing-card.tsx"),
  "utf8",
);

describe("/pricing dual track (P0-3)", () => {
  it("PAYG leads; the subscription heading precedes its bridge and cards", () => {
    expect(page.indexOf("{topUpBlock}")).toBeLessThan(
      page.indexOf("{planRow}"),
    );
    expect(page.indexOf("PRICING.TRACKS.SUB_TITLE")).toBeLessThan(
      page.indexOf("PRICING.BRIDGE.TITLE"),
    );
    expect(page.indexOf("PRICING.BRIDGE.DESCRIPTION")).toBeLessThan(
      page.indexOf("<PricingCard"),
    );
    expect(page).toContain('id="plans"');
    expect(page).toContain('id="payg"');
  });

  it("both pages share amount, bonus and invoice choices", () => {
    expect(page).toContain("<TopUpAmountPicker");
    expect(page).toContain("<LantuPaymentDialog");
    const billing = readFileSync(
      join(import.meta.dir, "../../sidebar/billing/topup-section.tsx"),
      "utf8",
    );
    expect(billing).toContain("<TopUpAmountPicker");
  });

  it("the H1 clears the fixed h-14 navbar on its own (critic v2 P1-1)", () => {
    // The (navbar) layout adds no top padding: ContentBoundary's className
    // only reaches its error fallback.
    const boundary = readFileSync(
      join(import.meta.dir, "../../../elements/feedback/content-boundary.tsx"),
      "utf8",
    );
    expect(boundary).toContain("className={props.className}");
    expect(boundary).toMatch(
      /<ErrorFallback[\s\S]*className=\{props\.className\}/,
    );
    const root = page.match(
      /<section className="relative z-10 ([^"]*)">\s*<TopUpQuoteDialog/,
    );
    expect(root).not.toBeNull();
    const classes = root?.[1] ?? "";
    const pt = (prefix: string) =>
      Number(classes.match(new RegExp(`(?:^| )${prefix}pt-(\\d+)`))?.[1] ?? 0);
    // Navbar is h-14 (3.5rem); keep at least 2.5rem of air below it.
    expect(pt("")).toBeGreaterThanOrEqual(24);
    expect(pt("sm:")).toBeGreaterThanOrEqual(pt(""));
  });

  it("free-model wait perks depend on the plan, including an empty catalog", () => {
    expect(page).not.toContain("hasFreeModels");
    expect(page).toMatch(/perk:\s*pct > 0/);
    expect(page).toContain('"PRICING.FEATURE.FREE_WAIT_NOTE"');
  });

  it("one footnote line in text-sm, no micro mono footnotes", () => {
    expect(page).not.toMatch(/text-\[\d+px\]/);
    expect(page).not.toContain("matrix-kicker");
  });
});

describe("subscription card anatomy (Charter §5.4)", () => {
  it("name, one big price, one credit band, rules, bullets, full-width button", () => {
    expect(card).toContain("text-lg font-semibold");
    expect(card).toContain("sm:text-5xl");
    expect(card).toContain("tabular-nums");
    expect(card).toContain("props.credit.refill, ...props.rules");
    expect(card).toContain("MAX_BULLETS = 3");
    expect(card).toContain("size-4 shrink-0 text-(--mx-accent)");
    expect(card).toContain("h-11 w-full");
    expect(card).not.toMatch(/text-\[\d+px\]|uppercase|tracking-/);
  });

  it("the popular plan gets a 2px accent border and a single text-xs badge", () => {
    expect(card).toContain("border-2 border-(--mx-accent)");
    expect(card.match(/PRICING\.CARD\.POPULAR/g)).toHaveLength(1);
    expect(card).toContain("rounded-none");
  });

  it("the credit band states monthly total, refill and dynamic purchase amounts", () => {
    const zhT = createTranslator({ locale: "zh-CN", messages: zh });
    const enT = createTranslator({ locale: "en", messages: en });
    expect(zhT("PRICING.CARD.CREDIT_MONTH")).toBe("API 额度 / 月");
    expect(zhT("PRICING.CARD.REFILL", { amount: "$10", period: "周" })).toBe(
      "每周补充 $10",
    );
    expect(
      zhT("PRICING.CARD.MULTIPLIER", { paid: "$20", credit: "$40", mult: "2" }),
    ).toBe("支付 $20 得 $40 额度（2 倍）");
    expect(enT("PRICING.CARD.CREDIT_MONTH")).toBe("API credit / month");
    expect(zhT("PRICING.TRACKS.SUB_RULE", { period: "weekly" })).toBe(
      "每周补充 · 不结转",
    );
    expect(zhT("PRICING.TRACKS.PAYG_RULE")).toContain("余额永不过期");
    expect(
      [
        zhT("PRICING.CARD.RULE_NO_ROLLOVER"),
        zhT("PRICING.CARD.RULE_OVERFLOW"),
        zhT("PRICING.CARD.RULE_FAILED_FREE"),
      ].join(" · "),
    ).toBe("不结转 · 超出扣余额 · 失败不扣费");
    expect(enT("PRICING.CARD.POPULAR")).toBe("Popular");
    expect(zhT("PRICING.CARD.POPULAR")).toBe("推荐");
  });
});

describe("monthly credit contrast", () => {
  const css = readFileSync(
    join(
      import.meta.dir,
      "../../../../app/[locale]/(navbar)/pricing/pricing.css",
    ),
    "utf8",
  );
  function luminance(hex: string) {
    const rgb = hex.match(/\w\w/g)!.map((channel) => {
      const value = parseInt(channel, 16) / 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  }
  it("uses opaque tokens with at least 4.5:1 contrast in both themes", () => {
    for (const theme of css.split("}").slice(0, 2)) {
      const ink = luminance(theme.match(/--mx-ink: #([a-f0-9]{6})/)![1]);
      const soft = luminance(theme.match(/--mx-soft: #([a-f0-9]{6})/)![1]);
      expect(
        (Math.max(ink, soft) + 0.05) / (Math.min(ink, soft) + 0.05),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
