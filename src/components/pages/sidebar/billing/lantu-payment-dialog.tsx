"use client";

import { trackEvent } from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLantuOrderStatus } from "@/hooks/billing/billing-hook";
import { useAuthUser } from "@/hooks/auth/auth-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import {
  getLantuResumeOrder,
  rememberLantuOrder,
} from "@/lib/api/payment-checkout";
import type { TranslationKey } from "@/lib/config/constants";
import { extractErrorDetail } from "@/lib/utils/client";
import type { LantuCheckout } from "@/openapi";
import { useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";

const statusLabels = {
  pending: "BILLING.TRANSACTIONS.STATUS_PENDING",
  success: "BILLING.TRANSACTIONS.STATUS_SUCCESS",
  failed: "BILLING.TRANSACTIONS.STATUS_FAILED",
  expired: "BILLING.TRANSACTIONS.STATUS_EXPIRED",
} as const;

export function LantuPaymentDialog({
  tradeNo,
  checkout,
  onClose,
}: {
  tradeNo: string;
  checkout?: LantuCheckout;
  onClose: () => void;
}) {
  const t = useTranslations();
  const status = useLantuOrderStatus(tradeNo);
  useEffect(() => {
    const result = status.data;
    if (
      result === "pending" ||
      result === "failed" ||
      result === "expired" ||
      result === "success"
    )
      trackEvent("checkout_return", {
        mode: "credit_pack",
        surface: "qr",
        method: "wechat",
        result: result === "success" ? "paid" : result,
      });
    if (result === "success")
      trackEvent("payment_success", { mode: "credit_pack", method: "wechat" });
  }, [tradeNo, status.data]);
  const terminal = !!status.data && status.data !== "pending";
  const error =
    status.error &&
    (extractErrorDetail(status.error).message as TranslationKey);
  const statusLabel =
    status.data && Object.hasOwn(statusLabels, status.data)
      ? statusLabels[status.data as keyof typeof statusLabels]
      : status.data
        ? "ERRORS.UNEXPECTED_RESPONSE"
        : "BILLING.TRANSACTIONS.STATUS_PENDING";

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogTitle>{t("BILLING.TOPUP.LANTU")}</DialogTitle>
        <DialogDescription aria-live="polite">
          {checkout && (
            <span className="mr-2 tabular-nums">{checkout.pay_money} CNY </span>
          )}
          {error ? (t.has(error) ? t(error) : error) : t(statusLabel)}
        </DialogDescription>
        {checkout && !terminal && (
          <div className="mx-auto w-fit rounded bg-white p-3">
            {checkout.pay_link_kind === "qr_image" ? (
              // Provider-hosted HTTPS QR images can use a merchant-configured host.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={checkout.pay_link}
                alt={t("BILLING.TOPUP.SCAN_TO_PAY")}
                width={200}
                height={200}
                referrerPolicy="no-referrer"
              />
            ) : (
              <QRCodeSVG
                value={checkout.pay_link}
                title={t("BILLING.TOPUP.SCAN_TO_PAY")}
                size={224}
                marginSize={4}
              />
            )}
          </div>
        )}
        {checkout && !terminal && (
          <p className="text-muted-foreground text-center">
            {t("BILLING.TOPUP.SCAN_TO_PAY")}
          </p>
        )}
        {!terminal && (
          <DialogFooter>
            <Button
              variant="outline"
              disabled={status.isFetching}
              onClick={() => void status.refetch()}
            >
              {t("CHAT.ACTION.REFRESH")}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ResumeOrder() {
  const [tradeNo, setTradeNo] = useState(getLantuResumeOrder);
  if (!tradeNo) return null;
  return (
    <LantuPaymentDialog
      tradeNo={tradeNo}
      onClose={() => {
        rememberLantuOrder();
        setTradeNo(undefined);
      }}
    />
  );
}

export function LantuPaymentResume() {
  const hydrated = useHydrated();
  const user = useAuthUser();
  return hydrated && user ? <ResumeOrder key={user.id} /> : null;
}
