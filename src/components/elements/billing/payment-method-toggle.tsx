"use client";

import { useState } from "react";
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

export function PaymentMethodToggle(props: {
  centered?: boolean;
  compact?: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const billing = useBillingActions();
  const pathname = usePathname();
  const [notice, setNotice] = useState(false);
  const methods = [
    ...new Set([
      "card",
      "crypto",
      ...billing.availableMethods,
      "alipay",
      "wechat",
    ] as const),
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
          return (
            <button
              key={method}
              type="button"
              aria-label={method === "card" ? t(keys.card) : undefined}
              aria-pressed={!restricted && billing.paymentMethod === method}
              disabled={unconfigured}
              onClick={() => {
                if (localeRestricted) {
                  setNotice(true);
                  return;
                }
                setNotice(false);
                billing.setPaymentMethod(method);
              }}
              className={cn(
                "flex h-auto min-h-9 max-w-full min-w-0 cursor-pointer flex-col items-center justify-start gap-0.5 border px-2 py-1.5 text-sm transition-colors disabled:cursor-not-allowed",
                restricted
                  ? "border-border bg-muted text-muted-foreground"
                  : billing.paymentMethod === method
                    ? "border-(--mx-accent) bg-(--mx-soft) font-semibold text-(--mx-ink)"
                    : "border-border hover:bg-accent",
              )}
            >
              <span className="flex max-w-full min-w-0 items-center justify-center gap-1.5">
                <PaymentBrand method={method} />
                <span className="min-w-0 text-center wrap-anywhere">
                  {method === "card" ? (
                    <>
                      <span className="sm:hidden">
                        {t("BILLING.PAYMENT_METHOD.CARD_SHORT")}
                      </span>
                      <span className="hidden sm:inline">{t(keys.card)}</span>
                    </>
                  ) : (
                    t(keys[method])
                  )}
                </span>
              </span>
              {unconfigured && (
                <span className="text-muted-foreground max-w-full text-center text-[11px] leading-snug font-normal wrap-anywhere">
                  {t("PRICING.TOPUP.OPENING_SOON")}
                </span>
              )}
            </button>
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
