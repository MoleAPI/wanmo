"use client";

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
        className="grid w-full grid-cols-2 gap-x-1.5 gap-y-2.5 sm:flex sm:flex-wrap sm:gap-1.5"
      >
        {methods.map((method) => {
          const restricted =
            !billing.availableMethods.includes(method) ||
            (isPartnerMethod(method) && !supportsPartnerPayments(locale));
          return (
            <button
              key={method}
              type="button"
              aria-pressed={!restricted && billing.paymentMethod === method}
              disabled={restricted}
              onClick={() => billing.setPaymentMethod(method)}
              className={cn(
                "relative flex h-9 max-w-full cursor-pointer items-center justify-center gap-1.5 border px-2 text-sm transition-colors disabled:cursor-not-allowed",
                restricted
                  ? "border-border bg-muted text-muted-foreground [&_svg]:grayscale"
                  : billing.paymentMethod === method
                    ? "border-(--mx-accent) bg-(--mx-soft) font-semibold text-(--mx-ink)"
                    : "border-border hover:bg-accent",
              )}
            >
              <PaymentBrand method={method} />
              {t(keys[method])}
              {restricted && (
                <span className="border-border bg-card absolute -top-2 right-0 border px-1 text-xs leading-4 text-(--wm-text-secondary)">
                  {t("PRICING.TOPUP.OPENING_SOON")}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
