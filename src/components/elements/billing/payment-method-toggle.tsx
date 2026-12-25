"use client";

import { trackEvent } from "@/lib/analytics";
import { useId, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { PaymentBrand } from "./payment-brand";
import { useBillingActions } from "@/hooks/ui/use-billing-actions";
import { isPartnerMethod, supportsPartnerPayments } from "@/lib/api/payg";
import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";

const keys = {
  card: "BILLING.PAYMENT_METHOD.CARD",
  alipay: "BILLING.PAYMENT_METHOD.ALIPAY",
  wechat: "BILLING.PAYMENT_METHOD.WECHAT",
  crypto: "BILLING.PAYMENT_METHOD.CRYPTO",
  paypal: "BILLING.PAYMENT_METHOD.PAYPAL",
  digistore: "BILLING.PAYMENT_METHOD.DIGISTORE",
} as const;

const shortKeys = {
  card: "BILLING.PAYMENT_METHOD.CARD_SHORT",
  alipay: "BILLING.PAYMENT_METHOD.ALIPAY_SHORT",
  wechat: "BILLING.PAYMENT_METHOD.WECHAT_SHORT",
  crypto: "BILLING.PAYMENT_METHOD.CRYPTO_SHORT",
  paypal: "BILLING.PAYMENT_METHOD.PAYPAL_SHORT",
  digistore: "BILLING.PAYMENT_METHOD.DIGISTORE_SHORT",
} as const;

export function PaymentMethodToggle(props: {
  centered?: boolean;
  compact?: boolean;
}) {
  const t = useTranslations();
  const statusId = useId();
  const locale = useLocale();
  const billing = useBillingActions();
  const pathname = usePathname();
  const [notice, setNotice] = useState(false);
  const methods = [
    ...new Set(
      pathname === "/billing"
        ? ([
            "card",
            "alipay",
            "wechat",
            "crypto",
            ...billing.availableMethods,
          ] as const)
        : ([
            "card",
            "crypto",
            ...billing.availableMethods,
            "alipay",
            "wechat",
          ] as const),
    ),
  ];
  return (
    <div
      className={cn(
        "min-w-0 space-y-2",
        props.centered && "flex flex-col items-center",
      )}
    >
      {!props.compact && (
        <p className="text-muted-foreground text-xs font-medium">
          {t("BILLING.PAYMENT_METHOD.LABEL")}
        </p>
      )}
      <div
        role="group"
        aria-label={t("BILLING.PAYMENT_METHOD.LABEL")}
        className="grid w-full grid-cols-2 gap-x-1.5 gap-y-2.5 sm:flex sm:flex-wrap sm:items-stretch sm:gap-1.5"
      >
        {methods.map((method) => {
          const unconfigured =
            method === "alipay"
              ? !billing.enableAlipay
              : method === "wechat"
                ? !billing.enableWechat
                : !billing.availableMethods.includes(method);
          const localeRestricted =
            isPartnerMethod(method) && !supportsPartnerPayments(locale);
          const restricted = unconfigured || localeRestricted;
          if (props.compact && restricted) return null;
          // Reserve space above and inside the border for the half-height pill.
          return (
            <div key={method} className="min-w-0 pt-2">
              <button
                type="button"
                aria-label={
                  method === "crypto" && pathname === "/billing"
                    ? "NOWPayments · " + t(keys[method])
                    : t(keys[method])
                }
                aria-describedby={
                  unconfigured ? `${statusId}-${method}` : undefined
                }
                aria-pressed={!restricted && billing.paymentMethod === method}
                disabled={unconfigured}
                onClick={() => {
                  trackEvent("payment_method_select", {
                    method,
                    state: localeRestricted ? "locale_notice" : "ready",
                  });
                  if (localeRestricted) {
                    setNotice(true);
                    return;
                  }
                  setNotice(false);
                  billing.setPaymentMethod(method);
                }}
                className={cn(
                  "relative flex min-h-11 w-full min-w-0 cursor-pointer items-center justify-center border px-2 pt-3 pb-1 text-xs leading-5 transition-colors disabled:cursor-not-allowed sm:w-auto sm:px-3 sm:text-sm",
                  restricted
                    ? "border-border bg-muted text-muted-foreground"
                    : billing.paymentMethod === method
                      ? "border-(--mx-accent) bg-(--mx-soft) font-semibold text-(--mx-ink)"
                      : "border-border hover:bg-accent",
                )}
              >
                <span className="flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap">
                  <span
                    className={cn(
                      "inline-flex shrink-0",
                      unconfigured && "opacity-45 grayscale",
                    )}
                  >
                    <PaymentBrand method={method} />
                  </span>
                  <span>
                    {method === "crypto" && pathname === "/billing"
                      ? "NOWPayments"
                      : t(shortKeys[method])}
                  </span>
                </span>
                {unconfigured && (
                  <>
                    <span
                      aria-hidden
                      className="border-border bg-muted text-muted-foreground absolute -top-2 right-2 flex h-4 max-w-[calc(100%-1rem)] items-center justify-center rounded-full border px-1.5 text-[10px] leading-none font-normal whitespace-nowrap"
                    >
                      {t("BILLING.PAYMENT_METHOD.SOON")}
                    </span>
                    <span id={`${statusId}-${method}`} className="sr-only">
                      {t("PRICING.TOPUP.OPENING_SOON")}
                    </span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
      {notice && (
        <div
          role="status"
          className="border-border bg-muted space-y-2 border p-3 text-sm"
        >
          <p>{t("BILLING.PAYMENT_METHOD.PARTNER_NOTICE")}</p>
          <Link
            href={pathname === "/billing" ? "/billing" : "/pricing"}
            locale="zh-CN"
            className="matrix-link inline-flex min-h-9 items-center font-medium"
          >
            {t("BILLING.PAYMENT_METHOD.SWITCH_ZH")}
          </Link>
        </div>
      )}
    </div>
  );
}
