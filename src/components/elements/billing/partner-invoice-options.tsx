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
    <fieldset className="border-border space-y-3 rounded-md border p-4 text-sm">
      <legend className="px-1 font-semibold">
        {t("BILLING.PARTNER.SELECT")}
      </legend>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {[false, true].map((value) => (
          <label
            key={String(value)}
            className="flex cursor-pointer items-start gap-2"
          >
            <input
              type="radio"
              checked={props.needInvoice === value}
              onChange={() => props.onChange(value)}
              className="accent-primary mt-1 size-4 shrink-0"
            />
            {t(value ? "BILLING.PARTNER.WITH" : "BILLING.PARTNER.WITHOUT", {
              percent,
            })}
          </label>
        ))}
      </div>
      <p className="text-primary font-medium">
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
