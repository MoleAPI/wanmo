"use client";

import { PaymentMethodToggle } from "@/components/elements/billing/payment-method-toggle";
import { TopUpQuoteDialog } from "@/components/elements/billing/topup-quote-dialog";
import { TopUpAmountPicker } from "@/components/elements/billing/topup-amount-picker";
import { StripeCheckoutDialog } from "@/components/elements/billing/guest-payment";
import { useBillingActions } from "@/hooks/ui/use-billing-actions";
import { LantuPaymentDialog, LantuPaymentResume } from "./lantu-payment-dialog";

export function TopUpSection() {
  const billing = useBillingActions();
  return (
    <div className="space-y-6">
      <StripeCheckoutDialog billing={billing} />
      <TopUpQuoteDialog billing={billing} />
      {billing.lantuCheckout && (
        <LantuPaymentDialog
          tradeNo={billing.lantuCheckout.trade_no}
          checkout={billing.lantuCheckout}
          onClose={billing.closeLantuCheckout}
        />
      )}
      <LantuPaymentResume />
      <TopUpAmountPicker
        billing={billing}
        compact
        paymentMethods={<PaymentMethodToggle />}
      />
    </div>
  );
}
