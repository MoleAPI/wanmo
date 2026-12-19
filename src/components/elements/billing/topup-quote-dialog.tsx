"use client";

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
  if (
    !topUpQuote ||
    direct ||
    (quote.isPending &&
      topUpQuote.currency === "USD" &&
      !topUpQuote.needInvoice)
  )
    return null;
  const error =
    quote.error && (extractErrorDetail(quote.error).message as TranslationKey);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isTopUpMutating) closeTopUpQuote();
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
              onClick={() => void quote.refetch()}
              disabled={quote.isFetching}
            >
              {t("CHAT.ACTION.REFRESH")}
            </Button>
          ) : (
            <Button
              disabled={!quote.data || quote.isFetching || isTopUpMutating}
              onClick={confirmTopUp}
            >
              {t("BILLING.TOPUP.PAY")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
