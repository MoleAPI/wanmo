"use client";

import { trackEvent } from "@/lib/analytics";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import type { useBillingActions } from "@/hooks/ui/use-billing-actions";
import {
  isPartnerMethod,
  paygBonusRate,
  paygReferenceAmounts,
  supportsPartnerPayments,
} from "@/lib/api/payg";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useId, useRef, useState } from "react";
import { GuestPayment } from "./guest-payment";
import { PartnerInvoiceOptions } from "./partner-invoice-options";

type Billing = ReturnType<typeof useBillingActions>;
const usd = (amount: number) =>
  `$${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** Shared amount, bonus and invoice choices for both checkout entry points. */
export function TopUpAmountPicker({
  billing,
  compact = false,
  paymentMethods,
  guest = false,
  restored,
  onPay = (pay) => pay(),
}: {
  billing: Billing;
  compact?: boolean;
  paymentMethods?: ReactNode;
  guest?: boolean;
  restored?: { amount: number; email: string };
  onPay?: (pay: () => void) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const auth = useAuthQuery();
  const errorId = useId();
  const customInput = useRef<HTMLInputElement>(null);
  const [more, setMore] = useState(false);
  const [selected, setSelected] = useState<number | null>(
    restored?.amount ?? null,
  );
  const [custom, setCustom] = useState("");
  const [needInvoice, setNeedInvoice] = useState(false);
  const method = billing.paymentMethod;
  const partner = isPartnerMethod(method) && supportsPartnerPayments(locale);
  const stripe = method === "card" && billing.enableStripe;
  const creem = method === "card" && !stripe && billing.enableCreem;
  const crypto = method === "crypto" && billing.enableNowPayments;
  const products = billing.topUpInfo?.creemProducts ?? [];
  const min =
    method === "alipay"
      ? billing.alipayMin
      : method === "wechat"
        ? billing.wechatMin
        : stripe
          ? billing.stripeMin
          : crypto
            ? billing.nowPaymentsMin
            : 1;
  const amounts = creem
    ? products.map((p) => p.price)
    : method === "paypal"
      ? billing.payPalAmounts
      : method === "digistore"
        ? billing.digistoreAmounts
        : compact
          ? (billing.topUpInfo?.amount_options ?? [])
          : paygReferenceAmounts(billing.topUpInfo?.amount_options, min);
  const guestStripe = guest && stripe;
  const info = billing.topUpInfo;
  const cap =
    guestStripe && info && "guest_topup_max_usd" in info
      ? info.guest_topup_max_usd
      : 0;
  const max = typeof cap === "number" && cap > 0 ? Math.min(cap, 10000) : 10000;
  const options = [...new Set(amounts)].filter(
    (amount) => Number.isFinite(amount) && amount >= min && amount <= max,
  );
  options.sort((a, b) => a - b);
  const customAllowed = partner || stripe || creem || crypto;
  const useCustom = customAllowed && custom.trim() !== "";
  const amount = useCustom
    ? Number(custom)
    : selected !== null &&
        (options.includes(selected) ||
          (guestStripe && selected === restored?.amount))
      ? selected
      : (options[0] ?? min);
  const validAmount = (amount: number) =>
    (creem ? Number.isFinite(amount) : Number.isSafeInteger(amount)) &&
    amount >= min &&
    amount <= max;
  const valid = validAmount(amount);
  const direct = compact && !guest;
  const configured = partner
    ? method === "alipay"
      ? billing.enableAlipay
      : billing.enableWechat
    : stripe ||
      (creem && products.length > 0) ||
      crypto ||
      (method === "paypal" && billing.enablePayPal && options.length > 0) ||
      (method === "digistore" && billing.enableDigistore && options.length > 0);
  const rate = paygBonusRate(amount, billing.amountBonus);
  const bonus = Math.round(amount * rate * 100) / 100;
  const edited = useRef(false);
  function reportCustomAmount() {
    if (edited.current && useCustom && valid) {
      edited.current = false;
      trackEvent("topup_amount_select", { amount, kind: "custom", method });
    }
  }
  const pay = (amount: number, customPayment: boolean) => {
    if (
      !validAmount(amount) ||
      !configured ||
      !!billing.topUpQuote ||
      billing.isTopUpMutating
    )
      return;
    if (customPayment) reportCustomAmount();
    onPay(() => {
      if (partner && method === "wechat") billing.payLantu(amount, needInvoice);
      else if (partner && method === "alipay")
        billing.payEpay(
          amount,
          "alipay",
          billing.epayMethods.find((m) => m.type === "alipay")
            ?.price_currency || "CNY",
          needInvoice,
        );
      else if (stripe) billing.payStripe(amount);
      else if (crypto) billing.payNowPayments(amount);
      else if (method === "paypal") billing.payPayPal(amount);
      else if (method === "digistore") billing.payDigistore(amount);
      else if (creem) {
        const product = customPayment
          ? [...products].sort((a, b) => a.price - b.price)[0]
          : products.find((p) => p.price === amount);
        if (product) billing.payCreem(product.productId, amount, customPayment);
      }
    });
  };

  if (compact && !configured)
    return (
      <>
        {paymentMethods}
        <p role="status" className="text-muted-foreground text-sm">
          {t(
            billing.topUpInfo
              ? "AUTH.WAITLIST.PAYMENTS"
              : "BILLING.TOPUP.FETCHING_QUOTE",
          )}
        </p>
      </>
    );
  return (
    <div className="space-y-3">
      <div
        role={direct ? "group" : "radiogroup"}
        aria-label={t("PRICING.TOPUP.LABEL")}
        className={
          direct
            ? "grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6"
            : "grid grid-cols-3 gap-1.5 sm:grid-cols-6"
        }
      >
        {options.map((value) => {
          const tierRate = paygBonusRate(value, billing.amountBonus);
          return (
            <button
              key={value}
              type="button"
              role={direct ? undefined : "radio"}
              aria-label={
                direct
                  ? [
                      t("BILLING.TOPUP.PAY"),
                      usd(value),
                      tierRate > 0 &&
                        t("BILLING.TOPUP.BONUS_SUMMARY", {
                          percent: Math.round(tierRate * 10000) / 100,
                        }),
                    ]
                      .filter(Boolean)
                      .join(" ")
                  : undefined
              }
              disabled={
                direct &&
                (!validAmount(value) ||
                  !!billing.topUpQuote ||
                  billing.isTopUpMutating)
              }
              aria-checked={direct ? undefined : !useCustom && amount === value}
              onClick={() => {
                if (guestStripe) setMore(false);
                trackEvent("topup_amount_select", {
                  amount: value,
                  kind: "preset",
                  method,
                });
                setSelected(value);
                setCustom("");
                if (direct) pay(value, false);
              }}
              className={cn(
                "relative flex min-h-11 min-w-0 cursor-pointer flex-col flex-wrap items-center justify-center rounded-md border px-1 font-semibold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                direct
                  ? "min-h-20 gap-1 py-3 text-base tracking-tight min-[375px]:text-lg sm:text-2xl"
                  : "py-1 text-sm sm:flex-row sm:gap-1",
                !useCustom && (!direct || selected !== null) && amount === value
                  ? "border-(--mx-accent) bg-(--mx-soft) text-(--mx-ink)"
                  : "border-border hover:bg-accent",
              )}
            >
              {usd(value)}
              {tierRate > 0 ? (
                <span className="bg-primary text-primary-foreground rounded px-1.5 py-0.5 text-xs font-semibold">
                  +{Math.round(tierRate * 10000) / 100}%
                </span>
              ) : direct ? (
                <span className="text-muted-foreground text-xs font-normal tracking-normal">
                  {t("BILLING.TOPUP.PAY")}
                </span>
              ) : null}
            </button>
          );
        })}
        {direct && customAllowed && (
          <button
            type="button"
            className="border-border text-muted-foreground hover:bg-accent hover:text-foreground min-h-20 cursor-pointer rounded-md border border-dashed px-1 text-sm font-medium wrap-anywhere"
            onClick={() => customInput.current?.focus()}
          >
            {t("BILLING.TOPUP.CUSTOM_AMOUNT")}
          </button>
        )}
      </div>
      {paymentMethods}
      {valid && (!direct || selected !== null || useCustom) && rate > 0 && (
        <p role="status" className="text-primary text-sm font-semibold">
          {t("BILLING.TOPUP.BONUS_SUMMARY", {
            percent: Math.round(rate * 10000) / 100,
          })}
          {" · "}
          {usd(amount)} + {usd(bonus)} = {usd(amount + bonus)}
        </p>
      )}
      {creem && valid && (
        <p className="text-muted-foreground text-sm">
          {t("BILLING.TOPUP.ACTUAL_PAYMENT")}{" "}
          {usd(billing.creemChargedAmount(amount))}
        </p>
      )}
      {partner && (
        <PartnerInvoiceOptions
          amount={valid ? amount : 0}
          needInvoice={needInvoice}
          onChange={(enabled) => {
            trackEvent("invoice_toggle", { enabled, method });
            setNeedInvoice(enabled);
          }}
          verified={auth.data?.enterprise_verified === true}
          fee={billing.partnerInvoiceFeePercent}
          waiveMin={billing.partnerInvoiceWaiveMinUsd}
        />
      )}
      {!configured && (
        <p role="status" className="bg-muted rounded-md p-3 text-sm">
          {t(
            partner
              ? "BILLING.PARTNER.CONFIGURING"
              : "PRICING.TOPUP.PREVIEW_NOTICE",
          )}
        </p>
      )}
      <div
        className={cn(
          "flex flex-wrap items-center gap-3",
          !direct && "sm:justify-between",
        )}
      >
        {guestStripe && !more && (
          <button
            className="min-h-9 cursor-pointer text-sm underline"
            type="button"
            onClick={() => {
              if (selected !== null) setCustom(String(selected));
              setMore(true);
            }}
          >
            {t("BILLING.TOPUP.CUSTOM_AMOUNT")}
          </button>
        )}
        {customAllowed && (!guestStripe || more) && (
          <label className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
            <span>{t("BILLING.TOPUP.CUSTOM_AMOUNT")}</span>
            <span className="border-border focus-within:ring-primary flex h-11 items-center rounded-md border px-3 font-mono text-base focus-within:ring-2">
              $
              <input
                ref={customInput}
                autoFocus={guestStripe}
                type="number"
                inputMode={creem ? "decimal" : "numeric"}
                min={min}
                max={max}
                step={creem ? "0.01" : "1"}
                value={custom}
                onBlur={reportCustomAmount}
                onChange={(e) => {
                  edited.current = true;
                  setCustom(e.target.value);
                }}
                placeholder={direct ? undefined : String(min)}
                aria-label={t("BILLING.TOPUP.CUSTOM_AMOUNT")}
                aria-invalid={useCustom && !valid}
                aria-describedby={useCustom && !valid ? errorId : undefined}
                name="amount"
                autoComplete="off"
                className="placeholder:text-muted-foreground w-20 bg-transparent pl-1 outline-none"
              />
            </span>
            <span className="text-muted-foreground text-xs">
              {usd(min)}
              {max < 10000 ? "–" + usd(max) : "+"}
            </span>
            {useCustom && !valid && (
              <span
                id={errorId}
                role="alert"
                className="text-destructive w-full text-sm"
              >
                {t("CONSOLE.AMOUNT_RANGE", {
                  min: usd(min),
                  max: usd(max),
                  step: creem ? "$0.01" : "$1",
                })}
              </span>
            )}
          </label>
        )}
        {guestStripe ? (
          <GuestPayment
            amount={valid ? amount : 0}
            focus={!useCustom && !restored}
            initialEmail={restored?.email}
          />
        ) : direct && !customAllowed ? null : (
          <button
            type="button"
            disabled={
              (direct && !useCustom) ||
              !valid ||
              !configured ||
              !!billing.topUpQuote ||
              billing.isTopUpMutating
            }
            onClick={() => pay(amount, useCustom)}
            className={cn(
              "flex h-11 w-full cursor-pointer items-center justify-center rounded-md px-6 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50",
              compact
                ? "bg-primary text-primary-foreground hover:bg-primary/90 sm:w-auto"
                : "matrix-cta sm:w-auto",
            )}
          >
            {t(configured ? "BILLING.TOPUP.PAY" : "PRICING.TOPUP.OPENING_SOON")}
            {configured && valid && (!direct || useCustom)
              ? " " + usd(amount)
              : ""}
          </button>
        )}
      </div>
      {direct && (
        <p className="text-muted-foreground text-sm leading-relaxed">
          {t("REFUND.ELIGIBILITY_WINDOW")} {t("REFUND.ELIGIBILITY_USAGE")}{" "}
          {t("REFUND.ELIGIBILITY_COMPLIANCE")}
        </p>
      )}
      <div className="text-muted-foreground flex flex-wrap gap-x-5 text-sm">
        <Link href="/refund" className="py-1 underline">
          {t("FOOTER.REFUND")}
        </Link>
        <Link href="/contact" className="py-1 underline">
          {t("FOOTER.CONTACT_TITLE")}
        </Link>
      </div>
      {method === "digistore" && (
        <p className="text-muted-foreground text-sm">
          {t("BILLING.TOPUP.DIGISTORE_VAT")}
        </p>
      )}
    </div>
  );
}
