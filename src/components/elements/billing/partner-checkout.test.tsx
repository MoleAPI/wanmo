import { pruneClientMessages } from "@/i18n/client-messages";
import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import zh from "../../../../public/i18n/zh-CN.json";
import type { useBillingActions } from "@/hooks/ui/use-billing-actions";
import { PartnerInvoiceOptions } from "./partner-invoice-options";
import { TopUpAmountPicker } from "./topup-amount-picker";

const invoice = (verified: boolean, amount: number) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="zh-CN" messages={zh} timeZone="UTC">
      <PartnerInvoiceOptions
        amount={amount}
        needInvoice
        verified={verified}
        fee={0.05}
        waiveMin={1000}
        onChange={() => {}}
      />
    </NextIntlClientProvider>,
  );

test("invoice choices render both the fee and verified-business waiver honestly", () => {
  expect(invoice(false, 1000)).toContain("含 5% 开票服务费");
  expect(invoice(false, 1000)).toContain("预计支付 $1,050");
  expect(invoice(true, 1000)).toContain("企业认证满 $1,000 免收 5%");
  expect(invoice(true, 1000)).toContain("预计支付 $1,000");
  expect(invoice(true, 999)).toContain("含 5% 开票服务费");
});

function renderPicker(
  billing: Partial<ReturnType<typeof useBillingActions>>,
  guest = false,
  compact = false,
) {
  const client = new QueryClient();
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider
        locale="zh-CN"
        messages={pruneClientMessages(zh) as typeof zh}
        timeZone="UTC"
      >
        <TopUpAmountPicker
          guest={guest}
          compact={compact}
          billing={billing as ReturnType<typeof useBillingActions>}
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  client.clear();
  return html;
}

test("only guest Stripe presets respect a positive guest cap", () => {
  const render = (guest: boolean, guest_topup_max_usd?: number) =>
    renderPicker(
      {
        paymentMethod: "card",
        enableStripe: true,
        stripeMin: 5,
        topUpInfo: { amount_options: [5, 20, 50], guest_topup_max_usd },
      } as ReturnType<typeof useBillingActions>,
      guest,
    );
  expect(render(true, 20)).toContain('aria-haspopup="dialog"');
  expect(render(true, 20)).not.toContain('type="email"');
  expect(render(true, 20)).toContain("$20");
  expect(render(true, 20)).not.toContain("$50");
  expect(render(true, 0)).toContain("$50");
  expect(render(true)).toContain("$50");
  expect(render(false, 20)).toContain("$50");
});

test("repeated preset amounts show once, in ascending order, with policy links", () => {
  const html = renderPicker({
    paymentMethod: "card",
    enableStripe: true,
    stripeMin: 5,
    topUpInfo: { amount_options: [50, 10, 10, 5] },
  } as ReturnType<typeof useBillingActions>);
  expect(html.match(/role="radio"/g)).toHaveLength(3);
  expect(html.indexOf(">$5<")).toBeGreaterThan(-1);
  expect(html.indexOf(">$5<")).toBeLessThan(html.indexOf(">$50<"));
  expect(html).toContain(zh.FOOTER.REFUND);
});

for (const paymentMethod of ["paypal", "digistore"] as const) {
  test(`${paymentMethod} requires a purchasable fixed amount`, () => {
    const render = (amounts: number[]) =>
      renderPicker({
        paymentMethod,
        enablePayPal: true,
        enableDigistore: true,
        payPalAmounts: amounts,
        digistoreAmounts: amounts,
      });
    expect(render([])).toContain('disabled=""');
    expect(render([0, 10001])).toContain('disabled=""');
    expect(render([5])).not.toContain('disabled=""');
  });
}

test("an unconfigured partner still has bonus and invoice previews with payment disabled", () => {
  const html = renderPicker({
    paymentMethod: "alipay",
    alipayMin: 5,
    enableAlipay: false,
    amountBonus: { "1000": 0.03, "10000": 0.05 },
    partnerInvoiceFeePercent: 0.05,
    partnerInvoiceWaiveMinUsd: 1000,
    topUpInfo: { amount_options: [5, 1000, 10000, 10001], creemProducts: [] },
  } as ReturnType<typeof useBillingActions>);
  expect(html).toContain("+3%");
  expect(html).toContain("+5%");
  expect(html).toContain("下单后无法补开");
  expect(html).toContain("该合作方收款通道配置中");
  expect(html).toMatch(/<button[^>]+disabled=""/);
  expect(html).not.toContain("$10,001");
  expect(html).toContain('max="10000"');
  expect(html).toContain('step="1"');
});

test("wallet presets open checkout but pricing presets remain choices", () => {
  const config = {
    paymentMethod: "card",
    enableStripe: true,
    stripeMin: 5,
    topUpInfo: { amount_options: [5, 10, 20] },
  } as Partial<ReturnType<typeof useBillingActions>>;
  const wallet = renderPicker(config, false, true);
  expect(wallet).not.toContain('role="radio"');
  expect(wallet).toContain(zh.BILLING.TOPUP.PAY + " $20");
  expect(renderPicker(config)).toContain('role="radio"');
});

test("wallet shows every eligible preset and a disabled custom checkout until edited", () => {
  const html = renderPicker(
    {
      paymentMethod: "card",
      enableStripe: true,
      stripeMin: 5,
      amountBonus: { "1000": 0.03, "10000": 0.05 },
      topUpInfo: {
        amount_options: [
          1, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000,
        ],
      },
    } as ReturnType<typeof useBillingActions>,
    false,
    true,
  );
  expect(html.match(/aria-label="支付 [$]/g)).toHaveLength(11);
  expect(html.match(/>\+3%/g)).toHaveLength(3);
  expect(html).toContain("+5%");
  expect(html).toContain('name="amount"');
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>支付<\/button>/);
  expect(html).toContain(zh.REFUND.ELIGIBILITY_WINDOW);
  expect(html).not.toContain(zh.CONSOLE.MORE);
});
