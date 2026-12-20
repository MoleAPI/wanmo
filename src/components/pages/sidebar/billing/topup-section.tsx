"use client";

import { TopUpQuoteDialog } from "@/components/elements/billing/topup-quote-dialog";
import { TopUpAmountPicker } from "@/components/elements/billing/topup-amount-picker";
import { useBillingActions } from "@/hooks/ui/use-billing-actions";
import { LantuPaymentDialog, LantuPaymentResume } from "./lantu-payment-dialog";

export function TopUpSection() {
  const billing = useBillingActions();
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
      <TopUpAmountPicker billing={billing} compact />
    </div>
  );
}
