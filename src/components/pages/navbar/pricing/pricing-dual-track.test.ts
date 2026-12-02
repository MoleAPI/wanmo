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
  it("PAYG leads, followed by the subscription bridge and plans", () => {
    const payg = page.indexOf("{topUpBlock}");
    expect(payg).toBeGreaterThan(-1);
    expect(payg).toBeLessThan(page.indexOf("PRICING.BRIDGE.TITLE"));
    expect(page.indexOf("PRICING.BRIDGE.DESCRIPTION")).toBeLessThan(
      page.indexOf("{planRow}"),
    );
    expect(page).not.toContain("const tracks");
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
  it("name, one big price, one credit line, rules, bullets, full-width button", () => {
    expect(card).toContain("text-lg font-semibold");
    expect(card).toContain("sm:text-5xl");
    expect(card).toContain("tabular-nums");
    expect(card).toContain('props.rules.join(" · ")');
    expect(card).toContain("MAX_BULLETS = 5");
    expect(card).toContain("size-4 shrink-0 text-(--mx-accent)");
    expect(card).toContain("h-11 w-full");
    expect(card).not.toMatch(/text-\[\d+px\]|uppercase|tracking-/);
  });

  it("the popular plan gets a 2px accent border and a single text-xs badge", () => {
    expect(card).toContain("border-2 border-(--mx-accent)");
    expect(card.match(/PRICING\.CARD\.POPULAR/g)).toHaveLength(1);
    expect(card).toContain("rounded-sm");
  });

  it("the credit sentence states refill, monthly total and multiplier once", () => {
    const zhT = createTranslator({ locale: "zh-CN", messages: zh });
    const enT = createTranslator({ locale: "en", messages: en });
    expect(
      zhT("PRICING.CARD.CREDIT_SENTENCE", {
        refill: "$25",
        period: "周",
        credit: "$100",
        mult: "2",
      }),
    ).toBe("每周 $25 额度，每月共 $100（2×）");
    expect(
      enT("PRICING.CARD.CREDIT_SENTENCE", {
        refill: "$25",
        period: "week",
        credit: "$100",
        mult: "none",
      }),
    ).toBe("$25 credit every week, $100 a month");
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
