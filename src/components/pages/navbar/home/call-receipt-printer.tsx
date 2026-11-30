"use client";

import { usePricingBrowseQuery } from "@/hooks/models/pricing-hook";
import { Link } from "@/i18n/navigation";
import { modelHref } from "@/lib/utils/base";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  buildReceiptPool,
  formatReceiptUsd,
  RECEIPT_ROW_REM,
  RECEIPT_VISIBLE,
  receiptSummary,
  receiptWindow,
  type ReceiptRow,
} from "./call-receipt";

/** A stable example priced from the live public catalog, never a usage feed. */
export function CallReceiptPrinter() {
  const t = useTranslations();
  const locale = useLocale();
  const models = usePricingBrowseQuery().data?.models;
  const pool = useMemo(() => buildReceiptPool(models ?? []), [models]);
  const rows = receiptWindow(pool, 0);
  const summary = receiptSummary(rows);
  const saving = summary.verified > 0 && summary.saved > 0;
  const number = (n: number) => n.toLocaleString(locale);

  return (
    <div className="wm-printer relative" data-paused="">
      {/* The printer's output slot: a dark recessed bezel the paper feeds
          out of. Decorative. */}
      <div aria-hidden className="wm-printer-slot">
        <span className="wm-printer-slit" />
        <span className="wm-printer-led" />
      </div>

      <figure className="wm-receipt wm-phosphor relative mx-3 sm:mx-5">
        <figcaption className="flex flex-col items-center px-4 pt-3 pb-2 text-center">
          <span className="text-foreground max-w-full truncate text-sm font-bold">
            {t("HOME.RECEIPT.TITLE")}
          </span>
          <span className="text-muted-foreground max-w-full truncate text-xs">
            {t("HOME.RECEIPT.SUBTITLE")}
          </span>
        </figcaption>
        <div aria-hidden className="wm-receipt-rule mx-4" />

        {rows.length > 0 ? (
          <div
            className="wm-receipt-window relative overflow-hidden"
            style={{ height: `${rows.length * RECEIPT_ROW_REM}rem` }}
          >
            <ul className="wm-receipt-feed px-4">
              {rows.map((row) => (
                <ReceiptLine key={row.id} row={row} number={number} />
              ))}
            </ul>
          </div>
        ) : (
          <ul aria-hidden className="px-4">
            {Array.from({ length: RECEIPT_VISIBLE }, (_, i) => (
              <li key={i} className="wm-receipt-row flex items-center gap-3">
                <span className="bg-muted h-3 w-2/5" />
                <span className="bg-muted ms-auto h-3 w-1/6" />
              </li>
            ))}
          </ul>
        )}

        <div aria-hidden className="wm-receipt-rule mx-4" />
        <p className="text-foreground flex min-h-10 items-center justify-between gap-3 px-4 pt-2 pb-3 text-sm font-semibold">
          {rows.length === 0 ? (
            t("HOME.RECEIPT.EMPTY")
          ) : saving ? (
            <>
              <span className="min-w-0 truncate">
                {t("HOME.RECEIPT.SAVED", { count: summary.verified })}
              </span>
              <span className="flex shrink-0 items-center gap-2 font-mono tabular-nums">
                {summary.percent > 0 && (
                  <span className="wm-receipt-off px-1.5 py-0.5 text-xs font-semibold">
                    -{summary.percent}%
                  </span>
                )}
                <span className="text-lg font-bold text-(--wm-receipt-saved) sm:text-xl">
                  {formatReceiptUsd(summary.saved)}
                </span>
              </span>
            </>
          ) : (
            <>
              <span className="min-w-0 truncate">
                {t("HOME.RECEIPT.TOTAL", { count: rows.length })}
              </span>
              <span className="shrink-0 font-mono text-lg font-bold tabular-nums sm:text-xl">
                {formatReceiptUsd(summary.billed)}
              </span>
            </>
          )}
        </p>
        {/* The serrated tear-off edge (globals.css .wm-receipt-edge). */}
        <div aria-hidden className="wm-receipt-edge" />
      </figure>
    </div>
  );
}

/** One call. Left: the model, then client and tokens in to tokens out.
 *  Right: what it costs here, and under it the struck official price
 *  (verified rows only). */
function ReceiptLine(props: {
  row: ReceiptRow;
  number: (n: number) => string;
  /** The outgoing row: visible only while it slides off. */
  hidden?: boolean;
}) {
  const t = useTranslations();
  const { row } = props;

  return (
    <li
      aria-hidden={props.hidden || undefined}
      inert={props.hidden || undefined}
      className="wm-receipt-row flex items-center gap-3"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link
          href={modelHref(row.modelName, row.vendor)}
          prefetch={false}
          className="text-foreground truncate font-mono text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-(--mx-accent)"
        >
          {row.modelName}
        </Link>
        <div className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs">
          <span
            aria-hidden
            className="size-1.5 shrink-0 bg-(--wm-receipt-paid)"
          />
          <span className="shrink-0 font-medium">{row.client}</span>
          <span aria-hidden>·</span>
          {/* Numbers and the arrow stay left to right in RTL locales, so
              the arrow always points from tokens in to tokens out. */}
          <span
            dir="ltr"
            suppressHydrationWarning
            className="truncate font-mono tabular-nums"
          >
            {t("HOME.RECEIPT.TOKENS", {
              input: props.number(row.input),
              output: props.number(row.output),
            })}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5 font-mono tabular-nums">
        <span className="text-sm font-semibold text-(--wm-receipt-paid)">
          {formatReceiptUsd(row.paid)}
        </span>
        {row.official !== null && (
          <span className="text-muted-foreground text-xs">
            <span className="sr-only">{t("HOME.RECEIPT.OFFICIAL")} </span>
            <s>{formatReceiptUsd(row.official)}</s>
          </span>
        )}
      </div>
    </li>
  );
}
