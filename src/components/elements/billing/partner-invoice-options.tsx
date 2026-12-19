"use client";

import { partnerInvoiceEstimate } from "@/lib/api/payg";
import { useTranslations } from "next-intl";

export function PartnerInvoiceOptions(props: {
  amount: number;
  needInvoice: boolean;
  onChange: (value: boolean) => void;
  verified: boolean;
  fee: number;
  waiveMin: number;
}) {
  const t = useTranslations();
  const percent = Math.round(props.fee * 10000) / 100;
  const threshold = `$${props.waiveMin.toLocaleString("en-US")}`;
  const estimate = partnerInvoiceEstimate(
    props.amount,
    props.needInvoice,
    props.verified,
    props.fee,
    props.waiveMin,
  );
  return (
    <fieldset className="space-y-1 text-sm">
      <legend className="sr-only">{t("BILLING.PARTNER.SELECT")}</legend>
      <div className="flex flex-wrap gap-1.5">
        {[false, true].map((value) => (
          <label
            key={String(value)}
            className={`flex cursor-pointer items-center gap-2 border px-3 py-1.5 focus-within:outline-2 focus-within:outline-(--mx-accent) ${props.needInvoice === value ? "border-(--mx-accent) bg-(--mx-soft) text-(--mx-ink)" : "border-border text-foreground"}`}
          >
            <input
              type="radio"
              checked={props.needInvoice === value}
              onChange={() => props.onChange(value)}
              className="sr-only"
            />
            {t(value ? "BILLING.PARTNER.WITH" : "BILLING.PARTNER.WITHOUT", {
              percent,
            })}
          </label>
        ))}
      </div>
      <p className="text-xs text-(--wm-text-secondary)">
        {t("BILLING.PARTNER.RULE", { percent, threshold })}
      </p>
      {props.needInvoice && (
        <p role="status" className="font-medium">
          {t(
            estimate.waived ? "BILLING.PARTNER.WAIVED" : "BILLING.PARTNER.FEE",
            { percent, threshold },
          )}
          {" · "}
          {t("BILLING.PARTNER.TOTAL", {
            amount: `$${estimate.total.toLocaleString("en-US", { maximumFractionDigits: 2 })}`,
          })}
        </p>
      )}
    </fieldset>
  );
}
