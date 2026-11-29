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
  it("both tracks render above the plan cards", () => {
    const tracks = page.indexOf("{tracks}");
    expect(tracks).toBeGreaterThan(-1);
    expect(tracks).toBeLessThan(page.indexOf("{planRow}"));
    expect(page).toContain('href="#payg"');
    expect(page).toContain('href="#plans"');
    expect(page).toContain('id="plans"');
    expect(page).toContain('id="payg"');
  });

  it("the pay-as-you-go track is never gated on plans or payment rails", () => {
    const start = page.indexOf("const tracks = (");
    const payg = page.indexOf('href="#payg"', start);
    const gate = page.indexOf("{hasPlans && anchors.length > 0 && (", start);
    expect(payg).toBeGreaterThan(start);
    expect(gate).toBeGreaterThan(payg);
  });

  it("subscription anchors and the period come from the DTOs", () => {
    expect(page).toContain("planCreditAnchors(plans)");
    expect(page).toContain("sharedResetPeriod(plans)");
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
