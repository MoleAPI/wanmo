import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createTranslator } from "next-intl";
import { buildShellCss, SHELL_THEMES } from "@/lib/theme/shell-themes";
import en from "../../../../../public/i18n/en.json";
import zh from "../../../../../public/i18n/zh-CN.json";

const page = readFileSync(join(import.meta.dir, "pricing.tsx"), "utf8");
const card = readFileSync(
  join(import.meta.dir, "../../../elements/content/pricing-card.tsx"),
  "utf8",
);

describe("/pricing dual track (P0-3)", () => {
  it("PAYG leads; subscriptions have one visible heading and a short intro", () => {
    expect(page.indexOf("{topUpBlock}")).toBeLessThan(
      page.indexOf("{planRow}"),
    );
    expect(page).toContain('aria-labelledby="subscription-plans-heading"');
    expect(page).toMatch(
      /<h2\s+id="subscription-plans-heading"[^>]*>\s*\{t\("PRICING\.TRACKS\.SUB_TITLE"\)\}/,
    );
    expect(page.match(/PRICING\.TRACKS\.SUB_INTRO/g)).toHaveLength(1);
    expect(page.indexOf('id="subscription-plans-heading"')).toBeLessThan(
      page.indexOf("{hasAnnual &&"),
    );
    expect(page).toMatch(/const planRow = hasPlans && \(/);
    expect(page.match(/PRICING\.TRACKS\.SUB_TITLE/g)).toHaveLength(1);
    expect(page).not.toContain("PRICING.BRIDGE.TITLE");
    expect(page).not.toContain("PRICING.BRIDGE.DESCRIPTION");
    expect(page).toContain('id="plans"');
    expect(page).toContain('id="payg"');
    expect(page).toContain('data-tour="pricing-subscriptions"');
  });

  it("annual controls and their spacing only exist when annual plans exist", () => {
    expect(page).toMatch(/\{hasAnnual && \(\s*<div className="mb-6/);
    expect(page).toContain('role="radiogroup"');
    expect(page).toContain('aria-label={t("PRICING.INTERVAL.LABEL")}');
    expect(page).toContain('(["month", "year"] as const).map');
    expect(page).toContain("aria-checked={billingInterval === value}");
  });

  it("does not expose checkout or credential inputs before hydration", () => {
    expect(page).toContain("const ready = hydrated && !billing.topUpPending");
    expect(page).toMatch(
      /!ready \? \([\s\S]+?role="status"[\s\S]+?: canPay \? \([\s\S]+?<TopUpAmountPicker/,
    );
    expect(page).toContain("disabled={!hydrated || billing.isSubMutating}");
    for (const form of ["login", "register"]) {
      const source = readFileSync(
        join(import.meta.dir, "../../auth", form + "-form.tsx"),
        "utf8",
      );
      expect(source).toContain(
        "if (!hydrated || statusQuery.isPending) return <AuthCardSkeleton />",
      );
    }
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

  it("sells no free-model perk or link while the catalog has none", () => {
    const route = readFileSync(
      join(
        import.meta.dir,
        "../../../../app/[locale]/(navbar)/pricing/page.tsx",
      ),
      "utf8",
    );
    for (const source of [page, card, route])
      expect(source).not.toMatch(/free_rate_limit|FREE_WAIT|FOOTNOTE_FREE/);
  });

  it("one footnote line in text-sm, no micro mono footnotes", () => {
    expect(page).not.toMatch(/text-\[\d+px\]/);
    expect(page).not.toContain("matrix-kicker");
  });
});

describe("pricing plan jump (§11)", () => {
  const css = readFileSync(
    join(
      import.meta.dir,
      "../../../../app/[locale]/(navbar)/pricing/pricing.css",
    ),
    "utf8",
  );
  const jump = page.match(
    /\{hasPlans && \(\s*<div[^>]*>\s*(<a[\s\S]*?<\/a>)\s*<\/div>\s*\)\}/,
  );

  it("only offers a native, labelled plan anchor when plans exist, after PAYG", () => {
    expect(jump).not.toBeNull();
    const anchor = jump?.[1] ?? "";
    expect(anchor).toContain('href="#plans"');
    expect(anchor).toContain('aria-label={t("PRICING.TRACKS.SUB_CTA")}');
    expect(anchor).toContain('<Icon name="chevron-down"');
    expect(anchor).toContain("aria-hidden");
    expect(page.match(/href="#plans"/g)).toHaveLength(1);
    expect(page.indexOf("{topUpBlock}")).toBeLessThan(jump?.index ?? 0);
    expect(jump?.index ?? 0).toBeLessThan(page.indexOf("{planRow}"));
    expect(page).toMatch(/id="plans"[\s\S]*?className="mb-16 scroll-mt-24"/);
    expect(jump?.[0]).not.toMatch(
      /onClick|onKeyDown|tabIndex|disabled|fixed|sticky|h-screen|min-h|[sd]vh/,
    );
  });

  it("keeps keyboard focus and preference-gated scrolling and hover motion", () => {
    const anchor = jump?.[1] ?? "";
    expect(anchor).toContain("inline-flex size-11");
    expect(anchor).toContain("text-(--mx-ink)");
    expect(anchor).toContain("focus-visible:outline-2");
    expect(anchor).toContain("focus-visible:outline-offset-4");
    expect(anchor).toContain("focus-visible:outline-(--mx-ink)");
    const motion = css.match(
      /@media \(prefers-reduced-motion: no-preference\) \{([\s\S]*?)\n\}/,
    );
    expect(motion).not.toBeNull();
    expect(motion?.[1]).toContain("transition: transform 150ms ease;");
    expect(motion?.[1]).toContain(
      ".pricing-plan-jump:is(:hover, :focus-visible) svg",
    );
    expect(motion?.[1]).toContain("transform: translateY(2px);");
    const withoutMotion = css.replace(motion?.[0] ?? "", "");
    expect(withoutMotion).toMatch(
      /html:has\(\.pricing-plan-jump\) \{\s*scroll-behavior: auto;/,
    );
    expect(motion?.[1]).toMatch(
      /html:has\(\.pricing-plan-jump\) \{\s*scroll-behavior: smooth;/,
    );
    expect(withoutMotion).not.toMatch(
      /transition:|transform:|animation:|scroll-behavior: smooth/,
    );
    expect(withoutMotion).not.toMatch(/@keyframes|animation:|translate:/);
    expect(page).not.toMatch(
      /scrollIntoView|scrollTo\(|scrollBy\(|requestAnimationFrame|useEffect|setTimeout|setInterval|scroll-smooth/,
    );
  });

  it("runs a small two-cycle intro only without reduced motion, then rests", () => {
    const motion =
      css.match(
        /@media \(prefers-reduced-motion: no-preference\) \{([\s\S]*?)\n\}/,
      )?.[1] ?? "";
    const icon = motion.match(/\.pricing-plan-jump svg \{([^}]+)\}/)?.[1] ?? "";
    const intro = icon.match(/animation: ([\w-]+) (\d+)ms ease-in-out (\d+);/);
    expect(intro).not.toBeNull();
    expect(Number(intro?.[2])).toBeGreaterThanOrEqual(700);
    expect(Number(intro?.[2])).toBeLessThanOrEqual(900);
    expect(Number(intro?.[3])).toBe(2);
    expect(icon).not.toMatch(
      /infinite|forwards|backwards|both|animation-fill-mode/,
    );
    const frames = motion.match(/@keyframes ([\w-]+) \{([\s\S]+)\n  \}/);
    expect(frames?.[1]).toBe(intro?.[1]);
    expect(frames?.[2]).toMatch(/0%,\s*100% \{\s*translate: 0 0;/);
    const movement = frames?.[2].match(/50% \{\s*translate: 0 (\d+)px;/);
    expect(Number(movement?.[1])).toBeGreaterThanOrEqual(2);
    expect(Number(movement?.[1])).toBeLessThanOrEqual(3);
    expect(frames?.[2]).not.toContain("transform:");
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
  ).replaceAll("\r\n", "\n");
  const globalCss = readFileSync(
    join(import.meta.dir, "../../../../app/globals.css"),
    "utf8",
  ).replaceAll("\r\n", "\n");

  function block(source: string, selector: string) {
    const start = source.indexOf(`${selector} {`);
    if (start === -1) return "";
    const open = source.indexOf("{", start);
    return source.slice(open + 1, source.indexOf("}", open));
  }
  function variables(source: string): Record<string, string> {
    return Object.fromEntries(
      [...source.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((match) => [
        match[1],
        match[2].trim(),
      ]),
    );
  }
  function resolve(
    tokens: Record<string, string>,
    name: string,
    seen: string[] = [],
  ): string {
    if (seen.includes(name)) throw new Error(`Circular theme token: ${name}`);
    const value = tokens[name];
    if (!value) throw new Error(`Missing theme token: ${name}`);
    const reference = value.match(/^var\((--[\w-]+)\)$/);
    return reference ? resolve(tokens, reference[1], [...seen, name]) : value;
  }
  function rgba(value: string): number[] {
    if (/^#[a-f0-9]{6}$/i.test(value))
      return [
        ...value
          .slice(1)
          .match(/../g)!
          .map((channel) => parseInt(channel, 16)),
        1,
      ];
    const match = value.match(
      /^rgb\(([\d.]+) ([\d.]+) ([\d.]+) \/ ([\d.]+)\)$/,
    );
    if (!match) throw new Error(`Unsupported theme color: ${value}`);
    return match.slice(1).map(Number);
  }
  function over(foreground: number[], background: number[]): number[] {
    return foreground
      .slice(0, 3)
      .map(
        (channel, index) =>
          channel * foreground[3] + background[index] * (1 - foreground[3]),
      );
  }
  function luminance(rgb: number[]) {
    const linear = rgb.map((channel) => {
      const value = channel / 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });
    return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  }

  it("inherits the central palette and keeps local no-glow behavior", () => {
    expect(variables(block(css, ".pricing-scope"))).toEqual({
      "--mx-accent": "var(--primary)",
      "--mx-phosphor-glow": "transparent",
    });
    expect(css).not.toContain(".dark .pricing-scope");
    expect(css).toContain("--wm-tint: var(--mx-ink)");
    expect(css).toContain("box-shadow: none");
    expect(css).toContain("display: none");
    expect(card).toContain('"bg-card relative');
    expect(card).toContain("bg-(--mx-soft) px-4 py-3 text-(--mx-ink)");
  });

  for (const mode of ["light", "dark"] as const) {
    it(`${mode}: credit ink contrasts at least 4.5:1 with soft fill over the actual card`, () => {
      const [lightRegistry, darkRegistry] = buildShellCss().split("}");
      const registry = variables(
        mode === "dark" ? darkRegistry : lightRegistry,
      );
      expect(registry["--primary"]).toBe(SHELL_THEMES[mode].accent);
      expect(registry["--primary"]).not.toContain("--mx-accent");
      const tokens = {
        ...variables(block(globalCss, ".wanmo-shell,\n.wanmo-matrix-home")),
        ...(mode === "dark"
          ? variables(
              block(globalCss, ".dark .wanmo-shell,\n.dark .wanmo-matrix-home"),
            )
          : {}),
        ...registry,
        ...variables(block(css, ".pricing-scope")),
        ...(mode === "dark"
          ? variables(block(css, ".dark .pricing-scope"))
          : {}),
      };
      expect(resolve(tokens, "--mx-accent")).toBe(SHELL_THEMES[mode].accent);
      const cardColor = rgba(resolve(tokens, "--card"));
      const soft = rgba(resolve(tokens, "--mx-soft"));
      const ink = rgba(resolve(tokens, "--mx-ink"));
      expect(cardColor[3]).toBe(1);
      expect(soft[3]).toBeGreaterThan(0);
      expect(soft[3]).toBeLessThan(1);
      // The band is translucent over bg-card, not an opaque local blue swatch.
      const background = over(soft, cardColor);
      const foreground = over(ink, background);
      const a = luminance(foreground),
        b = luminance(background);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      console.info(`Credit band ${mode}: ${ratio.toFixed(6)}:1`);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });
  }
});
