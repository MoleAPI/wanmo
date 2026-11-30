"use client";

import { TopUpQuoteDialog } from "@/components/elements/billing/topup-quote-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useBillingActions } from "@/hooks/ui/use-billing-actions";
import { topUpMinimum } from "@/lib/api/payment-checkout";
import type { TopUpInfoData } from "@/openapi";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { LantuPaymentDialog, LantuPaymentResume } from "./lantu-payment-dialog";

// Mirrors Creem's custom_price bounds in the upstream handler.
const CUSTOM_MIN = 1;
const CUSTOM_MAX = 100000;
// PayPal is the chargeback-prone rail: preset amounts only, capped (gateway enforces it too).

function CustomAmountField(props: {
  disabled: boolean;
  min?: number;
  max?: number;
  integer?: boolean;
  quote?: boolean;
  chargedAmount?: (amount: number) => number;
  onPay: (amount: number) => void;
}) {
  const t = useTranslations();
  const [value, setValue] = useState("");

  const min = props.min ?? CUSTOM_MIN;
  const max = props.max ?? CUSTOM_MAX;
  const parsed = Number(value);
  const valid =
    value.trim() !== "" &&
    Number.isFinite(parsed) &&
    (!props.integer || Number.isSafeInteger(parsed)) &&
    parsed >= min &&
    parsed <= max;

  return (
    <div className="border-border space-y-3 border p-4">
      <span className="text-muted-foreground font-mono text-[10px] tracking-widest uppercase">
        {t("BILLING.TOPUP.CUSTOM_AMOUNT")}
      </span>
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <Input
          type="number"
          inputMode={props.integer ? "numeric" : "decimal"}
          aria-label={t("BILLING.TOPUP.CUSTOM_AMOUNT")}
          min={min}
          max={max}
          step={props.integer ? "1" : "0.01"}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={Number.isInteger(min) ? String(min) : min.toFixed(2)}
          className="max-w-40"
        />
        {props.quote ? (
          <span className="text-muted-foreground text-xs">
            {t("BILLING.TOPUP.MIN_AMOUNT", { amount: min })}
          </span>
        ) : (
          <span className="text-muted-foreground shrink-0 font-mono text-[10px]">
            {t("BILLING.TOPUP.ACTUAL_PAYMENT")}{" "}
            <span className="text-foreground tabular-nums">
              $
              {valid
                ? (props.chargedAmount?.(parsed) ?? parsed).toFixed(2)
                : "0.00"}
            </span>
          </span>
        )}
        <Button
          size="sm"
          className="ml-auto"
          disabled={!valid || props.disabled}
          onClick={() => props.onPay(parsed)}
        >
          {t(props.quote ? "BILLING.TOPUP.VIEW_QUOTE" : "BILLING.TOPUP.PAY")}
        </Button>
      </div>
    </div>
  );
}

function TopUpTile(props: {
  price: number;
  actual?: number;
  disabled: boolean;
  onPay: () => void;
}) {
  const t = useTranslations();
  return (
    <button
      onClick={props.onPay}
      disabled={props.disabled}
      className="border-border hover:border-primary/50 focus-visible:border-primary focus-visible:ring-ring/50 flex flex-col items-center gap-1 border p-4 transition-colors focus-visible:ring-[3px] focus-visible:outline-none disabled:opacity-50"
    >
      <span className="text-foreground text-2xl font-bold tracking-tight tabular-nums">
        ${props.price}
      </span>
      <span className="text-muted-foreground font-mono text-[10px]">
        {props.actual === undefined
          ? t("BILLING.TOPUP.VIEW_QUOTE")
          : `${t("BILLING.TOPUP.ACTUAL_PAYMENT")} $${props.actual.toFixed(2)}`}
      </span>
    </button>
  );
}

export function TopUpSection() {
  const t = useTranslations();
  const billing = useBillingActions();
  const topUpInfo = billing.topUpInfo;
  const [localMethodType, setLocalMethodType] = useState<string | null>(null);
  const localMethods: TopUpInfoData["pay_methods"] = [
    ...(billing.enableLantu
      ? [{ type: "lantu", name: t("BILLING.TOPUP.LANTU") }]
      : []),
    ...billing.epayMethods,
  ];
  const localMethod =
    localMethods.find((method) => method.type === localMethodType) ??
    localMethods[0];

  const amountOptions = topUpInfo?.amount_options ?? [];
  const creemProducts = topUpInfo?.creemProducts ?? [];
  const cheapestCreemProductId =
    creemProducts
      .filter((p) => p.price > 0)
      .sort((a, b) => a.price - b.price)[0]?.productId ?? "";

  const showCrypto =
    billing.paymentMethod === "crypto" && billing.enableNowPayments;
  const showPayPal = billing.paymentMethod === "paypal" && billing.enablePayPal;
  const showDigistore =
    billing.paymentMethod === "digistore" && billing.enableDigistore;
  const showCard = billing.paymentMethod === "card" && billing.enableCard;
  const grid = "grid grid-cols-2 gap-3 md:grid-cols-4";

  return (
    <div className="space-y-6">
      <TopUpQuoteDialog billing={billing} />
      {billing.lantuCheckout && (
        <LantuPaymentDialog
          tradeNo={billing.lantuCheckout.trade_no}
          checkout={billing.lantuCheckout}
          onClose={billing.closeLantuCheckout}
        />
      )}
      <LantuPaymentResume />
      {showCard && billing.enableStripe && amountOptions.length > 0 && (
        <div className={grid}>
          {amountOptions
            .filter((amount) => amount >= billing.stripeMin)
            .map((amount) => (
              <TopUpTile
                key={amount}
                price={amount}
                disabled={billing.isTopUpMutating}
                onPay={() => billing.payStripe(amount)}
              />
            ))}
        </div>
      )}

      {showCard && billing.enableCreem && creemProducts.length > 0 && (
        <div className="space-y-3">
          <div className={grid}>
            {creemProducts.map((product, index) => (
              <TopUpTile
                key={product.productId ?? index}
                price={product.price}
                actual={product.price}
                disabled={billing.isTopUpMutating}
                onPay={() => billing.payCreem(product.productId, product.price)}
              />
            ))}
          </div>
          <CustomAmountField
            chargedAmount={billing.creemChargedAmount}
            disabled={billing.isTopUpMutating}
            onPay={(amount) =>
              billing.payCreem(cheapestCreemProductId, amount, true)
            }
          />
        </div>
      )}

      {showCrypto && (
        <div
          className="space-y-3"
          role="group"
          aria-label={t("BILLING.PAYMENT_METHOD.CRYPTO")}
        >
          <div className={grid}>
            {amountOptions
              .filter((amount) => amount >= billing.nowPaymentsMin)
              .map((amount) => (
                <TopUpTile
                  key={amount}
                  price={amount}
                  disabled={billing.isTopUpMutating}
                  onPay={() => billing.payNowPayments(amount)}
                />
              ))}
          </div>
          <CustomAmountField
            integer
            quote
            min={billing.nowPaymentsMin}
            disabled={billing.isTopUpMutating}
            onPay={(amount) => billing.payNowPayments(amount)}
          />
        </div>
      )}

      {showPayPal && (
        <div className="space-y-3">
          <div className={grid}>
            {billing.payPalAmounts.map((amount) => (
              <TopUpTile
                key={amount}
                price={amount}
                actual={amount}
                disabled={billing.isTopUpMutating}
                onPay={() => billing.payPayPal(amount)}
              />
            ))}
          </div>
        </div>
      )}

      {showDigistore && (
        <div className="space-y-3">
          <div className={grid}>
            {billing.digistoreAmounts.map((amount) => (
              <TopUpTile
                key={amount}
                price={amount}
                actual={amount}
                disabled={billing.isTopUpMutating}
                onPay={() => billing.payDigistore(amount)}
              />
            ))}
          </div>
          <p className="text-muted-foreground font-mono text-[10px]">
            {t("BILLING.TOPUP.DIGISTORE_VAT")}
          </p>
        </div>
      )}
      {localMethod && (
        <div
          className="space-y-3"
          role="group"
          aria-label={localMethod.name || localMethod.type}
        >
          {localMethods.length === 1 ? (
            <p className="text-sm font-medium">
              {localMethod.name || localMethod.type}
            </p>
          ) : (
            <Select value={localMethod.type} onValueChange={setLocalMethodType}>
              <SelectTrigger
                aria-label={t("BILLING.PAYMENT_METHOD.LABEL")}
                className="w-fit max-w-full"
              >
                <SelectValue>
                  {localMethod.name || localMethod.type}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {localMethods.map((method) => (
                  <SelectItem key={method.type} value={method.type}>
                    {method.name || method.type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <CustomAmountField
            key={localMethod.type}
            integer
            quote
            min={
              localMethod.type === "lantu"
                ? billing.lantuMin
                : topUpMinimum(topUpInfo?.min_topup, localMethod.min_topup)
            }
            max={Number.MAX_SAFE_INTEGER}
            disabled={billing.isTopUpMutating}
            onPay={(amount) => {
              if (localMethod.type === "lantu") billing.payLantu(amount);
              else
                billing.payEpay(
                  amount,
                  localMethod.type,
                  localMethod.price_currency || "CNY",
                );
            }}
          />
        </div>
      )}
    </div>
  );
}
