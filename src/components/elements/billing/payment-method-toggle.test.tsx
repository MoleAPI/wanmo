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
  let charge = 0;
  function Probe() {
    const billing = useBillingActions();
    methods = billing.availableMethods;
    charge = billing.creemChargedAmount(100);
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
  return { methods, html, charge };
}

describe("shared payment capabilities", () => {
  it("rounds up fractional cents without adding a cent to exact fees", () => {
    expect(render({ creem_fee_percent: 0.1 }).charge).toBe(110);
    expect(render({ creem_fee_percent: 0.10001 }).charge).toBe(110.01);
    expect(
      render({ creem_fee_percent: 0.1, creem_fee_threshold: 50 }).charge,
    ).toBe(100);
  });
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
  it("ignores malformed card products and preserves usable ones", () => {
    const methods = (products: unknown) =>
      render({
        enable_creem_topup: true,
        creem_products: JSON.stringify(products),
      }).methods;
    expect(methods([null, {}, { productId: "", price: 5 }])).toEqual([]);
    expect(methods([null, { productId: "sample", price: 5 }])).toEqual([
      "card",
    ]);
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
          assert.equal(!!button.querySelector(".grayscale"), !${configured});
          assert.equal(!!button.querySelector(".absolute"), !${configured});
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

it("uses compact single-line names with full accessible names in all 18 locales", () => {
  const dir = join(import.meta.dir, "../../../../public/i18n");
  const locales = readdirSync(dir).filter((name) => name.endsWith(".json"));
  expect(locales).toHaveLength(18);
  for (const file of locales) {
    const copy = JSON.parse(readFileSync(join(dir, file), "utf8"));
    for (const compact of [false, true]) {
      const { document } = parseHTML(
        render({ enable_stripe_topup: true }, file.replace(".json", ""), copy, {
          compact,
        }).html,
      );
      const buttons = [...document.querySelectorAll("button")];
      expect(buttons).toHaveLength(compact ? 1 : 4);
      for (const [index, method] of (compact
        ? ["CARD"]
        : ["CARD", "CRYPTO", "ALIPAY", "WECHAT"]
      ).entries()) {
        const button = buttons[index];
        expect(button.getAttribute("aria-label")).toBe(
          copy.BILLING.PAYMENT_METHOD[method],
        );
        expect(
          [
            ...new Intl.Segmenter(file.replace(".json", ""), {
              granularity: "grapheme",
            }).segment(copy.BILLING.PAYMENT_METHOD[method + "_SHORT"]),
          ].length,
        ).toBeLessThanOrEqual(10);
        expect(button.firstElementChild?.lastElementChild?.textContent).toBe(
          copy.BILLING.PAYMENT_METHOD[method + "_SHORT"],
        );
        expect(
          button.firstElementChild?.classList.contains("whitespace-nowrap"),
        ).toBe(true);
        expect(button.firstElementChild?.querySelector("svg")).not.toBeNull();
        expect(
          button.querySelector(
            ".truncate, .wrap-anywhere, [role=tooltip], [title]",
          ),
        ).toBeNull();
        expect(button.classList.contains("flex-col")).toBe(false);
        expect(button.parentElement?.classList.contains("pt-2")).toBe(true);
        for (const cls of [
          "relative",
          "min-h-11",
          "pt-3",
          "pb-1",
          "leading-5",
          "min-w-0",
          "w-full",
        ])
          expect(button.classList.contains(cls)).toBe(true);
      }
      expect(buttons[0].querySelectorAll("svg")).toHaveLength(3);
      expect(
        document
          .querySelector('[role="group"]')
          ?.classList.contains("grid-cols-2"),
      ).toBe(true);
    }
  }
});

describe("compact payment status", () => {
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
    "only disables and desaturates unconfigured methods: $unavailable",
    ({ info, unavailable }) => {
      const { document } = parseHTML(render(info).html);
      const names = messages.BILLING.PAYMENT_METHOD;
      for (const method of ["card", "crypto", "alipay", "wechat"] as const) {
        const button = [...document.querySelectorAll("button")].find(
          (b) =>
            b.getAttribute("aria-label") ===
            names[
              method.toUpperCase() as "CARD" | "CRYPTO" | "ALIPAY" | "WECHAT"
            ],
        )!;
        const unconfigured = unavailable.includes(method);
        expect(button.hasAttribute("disabled")).toBe(unconfigured);
        expect(!!button.querySelector(".grayscale")).toBe(unconfigured);
        expect(!!button.querySelector(".opacity-45")).toBe(unconfigured);
        expect(button.children.length).toBe(unconfigured ? 3 : 1);
        if (unconfigured) {
          const badge = button.querySelector('[aria-hidden="true"].absolute')!;
          expect(badge.textContent).toBe(names.SOON);
          for (const cls of [
            "-top-2",
            "right-2",
            "h-4",
            "max-w-[calc(100%-1rem)]",
            "whitespace-nowrap",
          ])
            expect(badge.classList.contains(cls)).toBe(true);
          expect(badge.classList.contains("right-0")).toBe(false);
          const status = document.getElementById(
            button.getAttribute("aria-describedby")!,
          );
          expect(status?.textContent).toBe(messages.PRICING.TOPUP.OPENING_SOON);
          expect(status?.classList.contains("sr-only")).toBe(true);
        } else {
          expect(button.hasAttribute("aria-describedby")).toBe(false);
          expect(button.querySelector(".absolute")).toBeNull();
        }
      }
    },
  );

  it("keeps long full status copy off the visible line, with a bounded short pill", () => {
    const dir = join(import.meta.dir, "../../../../public/i18n");
    for (const file of readdirSync(dir).filter((name) =>
      name.endsWith(".json"),
    )) {
      const copy = JSON.parse(readFileSync(join(dir, file), "utf8"));
      const short = copy.BILLING.PAYMENT_METHOD.SOON;
      expect(
        [
          ...new Intl.Segmenter(file.replace(".json", ""), {
            granularity: "grapheme",
          }).segment(short),
        ].length,
      ).toBeLessThanOrEqual(7);
      const full = copy.PRICING.TOPUP.OPENING_SOON.repeat(12);
      copy.PRICING.TOPUP.OPENING_SOON = full;
      for (const compact of [false, true]) {
        const { document } = parseHTML(
          render(
            { enable_stripe_topup: true },
            file.replace(".json", ""),
            copy,
            { compact },
          ).html,
        );
        for (const button of document.querySelectorAll("button[disabled]")) {
          expect(button.querySelector(".absolute")?.textContent).toBe(short);
          expect(
            document.getElementById(button.getAttribute("aria-describedby")!)
              ?.textContent,
          ).toBe(full);
        }
      }
    }
  });
});
