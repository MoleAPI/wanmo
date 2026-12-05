import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Provider, createStore } from "jotai";
import { useBillingActions } from "@/hooks/ui/use-billing-actions";
import { queryKeys } from "@/lib/react-query/keys";
import { PaymentMethodToggle } from "./payment-method-toggle";
import messages from "../../../../public/i18n/zh-CN.json";

function render(info: Record<string, unknown>, locale = "zh-CN") {
  const client = new QueryClient();
  client.setQueryData(queryKeys.topUpInfo(), info);
  let methods: string[] = [];
  function Probe() {
    methods = useBillingActions().availableMethods;
    return <PaymentMethodToggle />;
  }
  const html = renderToStaticMarkup(
    <Provider store={createStore()}>
      <NextIntlClientProvider
        locale={locale}
        messages={messages}
        timeZone="UTC"
      >
        <QueryClientProvider client={client}>
          <Probe />
        </QueryClientProvider>
      </NextIntlClientProvider>
    </Provider>,
  );
  client.clear();
  return { methods, html };
}

describe("shared payment capabilities", () => {
  it("offers card first and crypto only when configured, with disabled partner buttons", () => {
    const { methods, html } = render({
      enable_stripe_topup: true,
      enable_nowpayments_topup: true,
    });
    expect(methods).toEqual(["card", "crypto"]);
    expect(html.match(/disabled=""/g)).toHaveLength(2);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toContain("<svg");
  });
  it("cannot select any unconfigured rail or an empty card product catalog", () => {
    const { methods, html } = render({
      enable_creem_topup: true,
      creem_products: "[]",
    });
    expect(methods).toEqual([]);
    expect(html.match(/disabled=""/g)).toHaveLength(4);
    expect(html).not.toContain('aria-pressed="true"');
  });
  it("accepts configured partner rails only in supported locales", () => {
    const info = {
      enable_online_topup: true,
      pay_methods: [{ type: "alipay" }],
      enable_lantu_topup: true,
    };
    expect(render(info).methods).toEqual(["alipay", "wechat"]);
    expect(render(info, "en").methods).toEqual([]);
    expect(
      render({ ...info, enable_online_topup: false, enable_lantu_topup: false })
        .methods,
    ).toEqual([]);
  });
  it("accepts card products while keeping unavailable crypto disabled", () => {
    const { methods, html } = render({
      enable_creem_topup: true,
      creem_products: JSON.stringify([{ productId: "sample", price: 20 }]),
    });
    expect(methods).toEqual(["card"]);
    expect(html.match(/disabled=""/g)).toHaveLength(3);
  });
});
