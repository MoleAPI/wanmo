"use client";

import { Icon } from "@/components/ui/icon";
import { useBillingActions } from "@/hooks/ui/use-billing-actions";
import { Link, usePathname } from "@/i18n/navigation";
import { isPartnerMethod, supportsPartnerPayments } from "@/lib/api/payg";
import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { IconBrandAlipay, IconBrandWechat } from "@tabler/icons-react";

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
  const pathname = usePathname();
  const billing = useBillingActions();
  const [notice, setNotice] = useState(false);
  if (billing.availableMethods.length < 2) return null;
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
        className="flex max-w-full flex-wrap gap-2"
      >
        {billing.availableMethods.map((method) => {
          const restricted =
            isPartnerMethod(method) && !supportsPartnerPayments(locale);
          return (
            <button
              key={method}
              type="button"
              aria-pressed={!restricted && billing.paymentMethod === method}
              onClick={() => {
                if (restricted) {
                  setNotice(true);
                  return;
                }
                setNotice(false);
                billing.setPaymentMethod(method);
              }}
              className={cn(
                "flex min-h-10 max-w-full cursor-pointer items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors",
                restricted
                  ? "border-border bg-muted text-muted-foreground hover:border-primary/40"
                  : billing.paymentMethod === method
                    ? "border-primary bg-accent text-primary font-semibold"
                    : "border-border hover:bg-accent",
              )}
            >
              {method === "alipay" ? (
                <IconBrandAlipay aria-hidden className="size-4 shrink-0" />
              ) : method === "wechat" ? (
                <IconBrandWechat aria-hidden className="size-4 shrink-0" />
              ) : (
                <Icon name="credit-card" className="size-4 shrink-0" />
              )}
              {t(keys[method])}
            </button>
          );
        })}
      </div>
      {notice && (
        <div
          role="status"
          className="border-border bg-muted space-y-2 rounded-md border p-3 text-sm"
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
