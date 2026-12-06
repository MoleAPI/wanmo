import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseHTML } from "linkedom";
import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Provider, createStore } from "jotai";
import { useBillingActions } from "@/hooks/ui/use-billing-actions";
import { queryKeys } from "@/lib/react-query/keys";
import { PaymentMethodToggle } from "./payment-method-toggle";
import messages from "../../../../public/i18n/zh-CN.json";

function render(
  info: Record<string, unknown>,
  locale = "zh-CN",
  copy = messages,
  props: { compact?: boolean } = {},
) {
  const client = new QueryClient();
  client.setQueryData(queryKeys.topUpInfo(), info);
  let methods: string[] = [];
  function Probe() {
    methods = useBillingActions().availableMethods;
    return <PaymentMethodToggle {...props} />;
  }
  const html = renderToStaticMarkup(
    <Provider store={createStore()}>
      <NextIntlClientProvider locale={locale} messages={copy} timeZone="UTC">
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

it.each([true, false])(
  "partner clicks distinguish configured=%s from language restrictions",
  (configured) => {
    const result = Bun.spawnSync(
      [
        process.execPath,
        "--eval",
        `
    import {mock} from "bun:test";
    import {strict as assert} from "node:assert";
    import React, {act} from "react";
    import {createRoot} from "react-dom/client";
    import {parseHTML} from "linkedom";
    const {window} = parseHTML("<html><body><div id='root'></div></body></html>");
    Object.assign(globalThis, {window, document:window.document, IS_REACT_ACT_ENVIRONMENT:true});
    let locale = "en", pathname = "/pricing", chosen = "card", calls = 0;
    const billing = {enableAlipay:${configured}, enableWechat:${configured}, availableMethods:["card"],
      get paymentMethod(){return chosen}, setPaymentMethod(method){chosen = method; calls++}};
    mock.module("@/hooks/ui/use-billing-actions", () => ({useBillingActions:()=>billing}));
    mock.module("next-intl", () => ({useLocale:()=>locale, useTranslations:()=>key=>key}));
    mock.module("@/i18n/navigation", () => ({usePathname:()=>pathname, Link:({href,locale,...props})=>React.createElement("a",{...props,href:"/"+locale+href})}));
    const {PaymentMethodToggle} = await import("./src/components/elements/billing/payment-method-toggle");
    const root = createRoot(document.getElementById("root"));
    const render = (key) => act(async()=>root.render(React.createElement(PaymentMethodToggle,{key})));
    const partner = method => [...document.querySelectorAll("button")].find(b=>b.textContent.includes("BILLING.PAYMENT_METHOD."+method));
    const notice = () => document.querySelector('[role="status"]');
    for (const path of ["/pricing","/billing"]) {
      pathname = path;
      for (const language of ["en","zh-CN","zh-TW"]) {
        locale = language;
        for (const method of ["ALIPAY","WECHAT"]) {
          chosen = "card"; calls = 0;
          await render(path+language+method);
          const button = partner(method);
          assert.equal(button.disabled, !${configured});
          assert.equal(button.getAttribute("aria-pressed"),"false");
          assert.equal(button.textContent.includes("PRICING.TOPUP.OPENING_SOON"), !${configured});
          assert.equal(notice(),null);
          await act(async()=>button.click());
          if (${configured} && language === "en") {
            assert.equal(chosen,"card"); assert.equal(calls,0);
            assert.equal(button.getAttribute("aria-pressed"),"false");
            assert.ok(notice().textContent.includes("BILLING.PAYMENT_METHOD.PARTNER_NOTICE"));
            assert.equal(notice().querySelector("a").getAttribute("href"),"/zh-CN"+path);
            assert.ok(notice().querySelector("a").textContent.includes("BILLING.PAYMENT_METHOD.SWITCH_ZH"));
            await act(async()=>[...document.querySelectorAll("button")].find(b=>b.textContent.includes("BILLING.PAYMENT_METHOD.CARD")).click());
            assert.equal(notice(),null);
          } else if (${configured}) {
            assert.equal(chosen,method.toLowerCase()); assert.equal(calls,1); assert.equal(notice(),null);
          } else {
            assert.equal(chosen,"card"); assert.equal(calls,0); assert.equal(notice(),null);
          }
        }
      }
    }
    await act(async()=>root.unmount());
  `,
      ],
      { cwd: process.cwd(), env: process.env },
    );
    expect(result.stderr.toString()).toBe("");
    expect(result.exitCode).toBe(0);
  },
);

it("localizes compact card labels while retaining the full accessible name and all marks", () => {
  const dir = join(import.meta.dir, "../../../../public/i18n");
  const locales = readdirSync(dir).filter((name) => name.endsWith(".json"));
  expect(locales).toHaveLength(18);
  for (const file of locales) {
    const copy = JSON.parse(readFileSync(join(dir, file), "utf8"));
    const labels = copy.BILLING.PAYMENT_METHOD;
    const { document } = parseHTML(
      render({ enable_stripe_topup: true }, file.replace(".json", ""), copy)
        .html,
    );
    const card = document.querySelector("button")!;
    expect(card.getAttribute("aria-label")).toBe(labels.CARD);
    expect(card.querySelector(".sm\\:hidden")?.textContent).toBe(
      labels.CARD_SHORT,
    );
    expect(card.querySelector(".hidden")?.textContent).toBe(labels.CARD);
    expect(card.querySelectorAll("svg")).toHaveLength(3);
    for (const token of ["min-h-9", "h-auto", "min-w-0", "flex-col"])
      expect(card.classList.contains(token)).toBe(true);
    expect(
      card.querySelector(".wrap-anywhere")?.classList.contains("min-w-0"),
    ).toBe(true);
    expect(
      document
        .querySelector('[role="group"]')
        ?.classList.contains("grid-cols-2"),
    ).toBe(true);
  }
});

describe("payment method status flow (§12)", () => {
  it.each([
    { info: {}, unavailable: ["card", "crypto", "alipay", "wechat"] },
    {
      info: { enable_stripe_topup: true },
      unavailable: ["crypto", "alipay", "wechat"],
    },
    {
      info: {
        enable_nowpayments_topup: true,
        enable_online_topup: true,
        pay_methods: [{ type: "alipay" }],
      },
      unavailable: ["card", "wechat"],
    },
    {
      info: {
        enable_stripe_topup: true,
        enable_nowpayments_topup: true,
        enable_online_topup: true,
        pay_methods: [{ type: "alipay" }],
        enable_lantu_topup: true,
      },
      unavailable: [],
    },
  ])(
    "keeps only unconfigured methods disabled with a separate status row: $unavailable",
    ({ info, unavailable }) => {
      const { document } = parseHTML(render(info).html);
      const names = messages.BILLING.PAYMENT_METHOD;
      for (const method of ["card", "crypto", "alipay", "wechat"] as const) {
        const button = [...document.querySelectorAll("button")].find(
          (button) =>
            method === "card"
              ? button.getAttribute("aria-label") === names.CARD
              : button.firstElementChild?.textContent.includes(
                  names[method.toUpperCase() as "CRYPTO" | "ALIPAY" | "WECHAT"],
                ),
        )!;
        expect(button).toBeDefined();
        const unconfigured = unavailable.includes(method);
        expect(button.hasAttribute("disabled")).toBe(unconfigured);
        expect(button.children.length).toBe(unconfigured ? 2 : 1);
        expect(button.firstElementChild?.querySelector("svg")).not.toBeNull();
        expect(button.className).not.toContain("grayscale");
        if (unconfigured) {
          const status = button.lastElementChild!;
          expect(status.textContent).toBe(messages.PRICING.TOPUP.OPENING_SOON);
          expect(status.classList.contains("text-[11px]")).toBe(true);
          expect(status.classList.contains("wrap-anywhere")).toBe(true);
          expect(status.className).not.toMatch(
            /absolute|truncate|whitespace-nowrap/,
          );
        }
      }
    },
  );

  it("wraps full long status copy in normal flow for all locales and compact modes", () => {
    const dir = join(import.meta.dir, "../../../../public/i18n");
    const locales = readdirSync(dir).filter((name) => name.endsWith(".json"));
    expect(locales).toHaveLength(18);
    for (const file of locales) {
      const copy = JSON.parse(readFileSync(join(dir, file), "utf8"));
      const longStatus = copy.PRICING.TOPUP.OPENING_SOON.repeat(12);
      copy.PRICING.TOPUP.OPENING_SOON = longStatus;
      for (const compact of [false, true]) {
        const { document } = parseHTML(
          render(
            { enable_stripe_topup: true },
            file.replace(".json", ""),
            copy,
            { compact },
          ).html,
        );
        const group = document.querySelector('[role="group"]')!;
        expect(group.classList.contains("grid-cols-2")).toBe(true);
        expect(group.classList.contains("sm:items-stretch")).toBe(true);
        const buttons = [...group.querySelectorAll("button")];
        expect(
          buttons.filter((button) => button.hasAttribute("disabled")),
        ).toHaveLength(3);
        expect(buttons[0].getAttribute("aria-label")).toBe(
          copy.BILLING.PAYMENT_METHOD.CARD,
        );
        for (const button of buttons) {
          for (const token of ["h-auto", "min-w-0", "max-w-full", "flex-col"])
            expect(button.classList.contains(token)).toBe(true);
          expect(button.className).not.toMatch(/sm:h-9|absolute|truncate/);
          expect(button.querySelector('[role="tooltip"], [title]')).toBeNull();
          if (button.hasAttribute("disabled")) {
            expect(button.lastElementChild?.textContent).toBe(longStatus);
            expect(
              button.lastElementChild?.classList.contains("max-w-full"),
            ).toBe(true);
            expect(
              button.lastElementChild?.classList.contains("wrap-anywhere"),
            ).toBe(true);
          }
        }
      }
    }
  });
});
