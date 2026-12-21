"use client";

import { errorCategory, quoteMethods, trackEvent } from "@/lib/analytics";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { matchesTopUp } from "@/lib/api/payment-checkout";
import { useTopUpQuote } from "@/hooks/billing/billing-hook";
import type { useBillingActions } from "@/hooks/ui/use-billing-actions";
import type { TranslationKey } from "@/lib/config/constants";
import { extractErrorDetail } from "@/lib/utils/client";
import { useTranslations } from "next-intl";

export function TopUpQuoteDialog({
  billing,
}: {
  billing: Pick<
    ReturnType<typeof useBillingActions>,
    "topUpQuote" | "closeTopUpQuote" | "confirmTopUp" | "isTopUpMutating"
  >;
}) {
  const t = useTranslations();
  const { topUpQuote, closeTopUpQuote, confirmTopUp, isTopUpMutating } =
    billing;
  const quote = useTopUpQuote(topUpQuote);
  const submitted = useRef<typeof topUpQuote>(null);
  const direct =
    topUpQuote &&
    quote.isSuccess &&
    !quote.isFetching &&
    matchesTopUp(topUpQuote, quote.data);
  useEffect(() => {
    if (direct && !isTopUpMutating && submitted.current !== topUpQuote) {
      submitted.current = topUpQuote;
      confirmTopUp();
    }
  }, [direct, isTopUpMutating, topUpQuote, confirmTopUp]);
  const visible =
    !!topUpQuote &&
    !direct &&
    !(
      quote.isPending &&
      topUpQuote.currency === "USD" &&
      !topUpQuote.needInvoice
    );
  const method = quoteMethods[topUpQuote?.provider ?? "stripe"];
  useEffect(() => {
    if (visible) trackEvent("checkout_quote", { result: "shown", method });
  }, [visible, method, topUpQuote]);
  useEffect(() => {
    if (!quote.error || !topUpQuote) return;
    trackEvent("checkout_quote", { result: "error", method });
    trackEvent("checkout_error", {
      mode: "credit_pack",
      stage: "quote",
      method,
      category: errorCategory(extractErrorDetail(quote.error)),
    });
  }, [quote.error, topUpQuote, method]);
  if (!visible) return null;
  const error =
    quote.error && (extractErrorDetail(quote.error).message as TranslationKey);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isTopUpMutating) {
          trackEvent("checkout_quote", { method, result: "dismiss" });
          closeTopUpQuote();
        }
      }}
    >
      <DialogContent showCloseButton={!isTopUpMutating}>
        <DialogTitle>{t("BILLING.TOPUP.ACTUAL_PAYMENT")}</DialogTitle>
        <DialogDescription aria-live="polite">
          {error
            ? t.has(error)
              ? t(error)
              : error
            : quote.data
              ? `${quote.data} ${topUpQuote.currency}`
              : t("BILLING.TOPUP.FETCHING_QUOTE")}
        </DialogDescription>
        <DialogFooter>
          {quote.isError ? (
            <Button
              onClick={() => {
                trackEvent("checkout_quote", { method, result: "refresh" });
                void quote.refetch();
              }}
              disabled={quote.isFetching}
            >
              {t("CHAT.ACTION.REFRESH")}
            </Button>
          ) : (
            <Button
              disabled={!quote.data || quote.isFetching || isTopUpMutating}
              onClick={() => {
                trackEvent("checkout_quote", { method, result: "confirm" });
                confirmTopUp();
              }}
            >
              {t("BILLING.TOPUP.PAY")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
