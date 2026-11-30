import { expect, test } from "bun:test";
import {
  epayMethods,
  lantuClient,
  submitEpayCheckout,
  topUpMinimum,
  validateLantuCheckout,
} from "@/lib/api/payment-checkout";

test("only configured custom EPay methods are offered and the higher minimum wins", () => {
  const info = {
    enable_online_topup: true,
    pay_methods: [
      ...[
        "lantu",
        "stripe",
        "nowpayments",
        "creem",
        "freemius",
        "balance",
        "waffo",
        "waffo_pancake",
        "delopay",
        "digistore",
        "",
        " ",
      ].map((type) => ({ type })),
      { type: "alipay", name: "Alipay", min_topup: "15" },
    ],
  };
  expect(epayMethods({ ...info, enable_online_topup: false })).toEqual([]);
  expect(epayMethods(info)).toEqual([
    { type: "alipay", name: "Alipay", min_topup: "15" },
  ]);
  expect(topUpMinimum(10, epayMethods(info)[0].min_topup)).toBe(15);
  expect(topUpMinimum(10, "invalid")).toBe(10);
});

test("Lantu accepts only the expected HTTPS checkout or a scannable native payload", () => {
  expect(lantuClient("Mozilla/5.0 Windows", 0)).toBe("native");
  expect(lantuClient("Mozilla/5.0 iPhone", 1)).toBe("h5");
  expect(lantuClient("Mozilla/5.0 Macintosh", 5)).toBe("h5");
  const base = { trade_no: "trade", pay_money: "12.50" };
  const native = {
    ...base,
    client: "native",
    pay_link_kind: "qr_text",
    pay_link: "weixin://wxpay/fixture",
  } as const;
  const h5 = {
    ...base,
    client: "h5",
    pay_link_kind: "url",
    pay_link: "https://checkout.example/h5",
  } as const;
  const image = {
    ...native,
    pay_link_kind: "qr_image",
    pay_link: "https://checkout.example/qr.png",
  } as const;
  expect(validateLantuCheckout(native, "native")).toBe(native);
  expect(validateLantuCheckout(image, "native")).toBe(image);
  expect(validateLantuCheckout(h5, "h5")).toBe(h5);
  expect(() => validateLantuCheckout(h5, "native")).toThrow();
  expect(() =>
    validateLantuCheckout(
      { ...h5, pay_link: "http://checkout.example/h5" },
      "h5",
    ),
  ).toThrow();
  expect(() =>
    validateLantuCheckout(
      { ...image, pay_link: "data:image/png;base64,a" },
      "native",
    ),
  ).toThrow();
  expect(() =>
    validateLantuCheckout(
      { ...native, pay_link: "javascript:alert(1)" },
      "native",
    ),
  ).toThrow();
  expect(() =>
    validateLantuCheckout({ ...h5, pay_money: "0.00" }, "h5"),
  ).toThrow();
});

test("EPay submits every signed field as-is in a POST to HTTPS", () => {
  const params = {
    type: "wxpay",
    out_trade_no: "trade=1&2",
    name: "余额 & 充值",
    money: "012.50",
    sign: "raw+/==",
    sign_type: "RSA",
    notify_url: "https://gateway.example/notify",
    return_url: "https://site.example/billing",
    submit: "signed field named submit",
  };
  const fields: { type: string; name: string; value: string }[] = [];
  let submitted = 0;
  let attached = false;
  const form = {
    action: "",
    method: "",
    append: (field: (typeof fields)[number]) => fields.push(field),
    remove: () => {
      attached = false;
    },
  };
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const oldForm = Object.getOwnPropertyDescriptor(
    globalThis,
    "HTMLFormElement",
  );
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: (name: string) => (name === "form" ? form : {}),
      body: {
        append: () => {
          attached = true;
        },
      },
    },
  });
  Object.defineProperty(globalThis, "HTMLFormElement", {
    configurable: true,
    value: {
      prototype: {
        submit(this: typeof form) {
          expect(this).toBe(form);
          expect(attached).toBe(true);
          submitted++;
        },
      },
    },
  });
  try {
    const url = "https://checkout.example/pay";
    expect(() =>
      submitEpayCheckout({ url: "http://checkout.example/pay", params }),
    ).toThrow();
    expect(() => submitEpayCheckout({ url, params: {} })).toThrow();
    submitEpayCheckout({ url, params });
    expect(submitted).toBe(1);
    expect(attached).toBe(false);
    expect(form.action).toBe(url);
    expect(form.method).toBe("POST");
    expect(fields).toEqual(
      Object.entries(params).map(([name, value]) => ({
        name,
        value,
        type: "hidden",
      })),
    );
  } finally {
    if (oldDocument) Object.defineProperty(globalThis, "document", oldDocument);
    else Reflect.deleteProperty(globalThis, "document");
    if (oldForm) Object.defineProperty(globalThis, "HTMLFormElement", oldForm);
    else Reflect.deleteProperty(globalThis, "HTMLFormElement");
  }
});
