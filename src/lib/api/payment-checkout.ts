import type { EpayCheckout, LantuCheckout, TopUpInfoData } from "@/openapi";

export const CHECKOUT_POLL_MS = 2_000;
export const CHECKOUT_TIMEOUT_MS = 120_000;

const independentMethods = new Set([
  "balance",
  "stripe",
  "creem",
  "lantu",
  "waffo",
  "waffo_pancake",
  "nowpayments",
  "delopay",
  "freemius",
  "digistore",
]);

export function epayMethods(
  info?: Pick<TopUpInfoData, "enable_online_topup" | "pay_methods">,
) {
  if (!info?.enable_online_topup) return [];
  const methods = new Map<string, TopUpInfoData["pay_methods"][number]>();
  for (const method of info.pay_methods ?? []) {
    const type = method.type;
    if (
      type?.trim() &&
      !independentMethods.has(type.trim().toLowerCase()) &&
      !methods.has(type)
    ) {
      methods.set(type, method);
    }
  }
  return [...methods.values()];
}

export function topUpMinimum(...values: (number | string | undefined)[]) {
  return Math.max(1, ...values.map(Number).filter(Number.isFinite));
}

export function matchesTopUp(
  quote: { currency: string; amount: number; needInvoice?: boolean },
  price: unknown,
) {
  return (
    quote.currency === "USD" &&
    !quote.needInvoice &&
    isPaymentAmount(price) &&
    Number(price) === quote.amount
  );
}

export function isPaymentAmount(amount: unknown): amount is string {
  return (
    typeof amount === "string" &&
    /^\d+(\.\d+)?$/.test(amount) &&
    Number.isFinite(Number(amount)) &&
    Number(amount) > 0
  );
}

function httpsCheckoutUrl(value?: string) {
  try {
    if (typeof value === "string") {
      const url = new URL(value);
      if (url.protocol === "https:" && !url.username && !url.password)
        return url.href;
    }
  } catch {}
  throw new Error("ERRORS.UNEXPECTED_RESPONSE");
}

export function lantuClient(userAgent: string, touchPoints: number) {
  return /android|iphone|ipad|ipod|mobile|micromessenger/i.test(userAgent) ||
    (/macintosh/i.test(userAgent) && touchPoints > 1)
    ? "h5"
    : "native";
}

export function validateLantuCheckout(
  checkout: LantuCheckout,
  client: LantuCheckout["client"],
) {
  if (
    checkout?.client !== client ||
    typeof checkout.trade_no !== "string" ||
    !checkout.trade_no ||
    typeof checkout.pay_link !== "string" ||
    !isPaymentAmount(checkout.pay_money)
  )
    throw new Error("ERRORS.UNEXPECTED_RESPONSE");

  if (
    (client === "h5" && checkout.pay_link_kind === "url") ||
    (client === "native" && checkout.pay_link_kind === "qr_image")
  )
    httpsCheckoutUrl(checkout.pay_link);
  else if (client === "native" && checkout.pay_link_kind === "qr_text") {
    if (!checkout.pay_link.startsWith("weixin://"))
      httpsCheckoutUrl(checkout.pay_link);
  } else throw new Error("ERRORS.UNEXPECTED_RESPONSE");

  return checkout;
}

export function submitEpayCheckout(checkout: EpayCheckout) {
  const url = httpsCheckoutUrl(checkout?.url);
  const params = checkout.params;
  if (!params || typeof params !== "object" || Array.isArray(params))
    throw new Error("ERRORS.UNEXPECTED_RESPONSE");
  const fields = Object.entries(params);
  if (!fields.length || fields.some(([, value]) => typeof value !== "string"))
    throw new Error("ERRORS.UNEXPECTED_RESPONSE");

  const form = document.createElement("form");
  form.action = url;
  form.method = "POST";
  form.hidden = true;
  for (const [name, value] of fields) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  try {
    // A signed field can shadow form.submit.
    HTMLFormElement.prototype.submit.call(form);
  } finally {
    form.remove();
  }
}

const lantuResumeKey = "billing:lantu-resume";

export function rememberLantuOrder(tradeNo?: string) {
  try {
    if (tradeNo) {
      sessionStorage.setItem(
        lantuResumeKey,
        JSON.stringify({ tradeNo, time: Date.now() }),
      );
    } else {
      sessionStorage.removeItem(lantuResumeKey);
    }
  } catch {}
}

export function getLantuResumeOrder(): string | undefined {
  try {
    const raw = sessionStorage.getItem(lantuResumeKey);
    if (!raw) return;
    const { tradeNo, time } = JSON.parse(raw);
    if (
      typeof tradeNo === "string" &&
      tradeNo &&
      typeof time === "number" &&
      time <= Date.now() &&
      Date.now() - time < 30 * 60_000
    )
      return tradeNo;
  } catch {}
}
