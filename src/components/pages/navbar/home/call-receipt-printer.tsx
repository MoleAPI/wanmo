"use client";

import { REDUCED_MOTION } from "@/components/elements/fx/rotate-words";
import { Icon } from "@/components/ui/icon";
import { usePricingBrowseQuery } from "@/hooks/models/pricing-hook";
import { useMediaQuery } from "@/hooks/ui/use-media-query";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { modelHref } from "@/lib/utils/base";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import {
  buildReceiptPool,
  formatReceiptUsd,
  RECEIPT_PRINT_MS,
  RECEIPT_ROW_REM,
  RECEIPT_VISIBLE,
  receiptSummary,
  receiptWindow,
  type ReceiptRow,
} from "./call-receipt";

/**
 * The receipt printer docked under the live card (spec v2.4 §4): a dark
 * printer slot, then a thermal receipt that feeds out of it, one call per
 * row, newest under the slot, a serrated tear-off edge at the foot.
 *
 * Rows and prices come from the live browse catalog the home page prefetches
 * (call-receipt.ts); the header says the token counts are an estimate. A
 * struck-through official price and the savings line appear ONLY for rows
 * whose model carries a verified provider_official list price; without any,
 * the footer shows the total billed instead of a saving.
 *
 * v2.5 item 1: flatter rows (RECEIPT_ROW_REM), a slimmer slot and tighter
 * caption and footer, so card plus printer stay level with the left column
 * above the fold at 1280x800. Still four rows and the savings footer.
 *
 * Hydration (React #418): the server and the first client render print the
 * same first four rows from the same prefetched catalog. Printing starts in
 * an effect, pauses while the pointer or keyboard focus is inside, and never
 * starts under reduced motion (useMediaQuery is false until hydrated).
 */
export function CallReceiptPrinter() {
  const t = useTranslations();
  const locale = useLocale();
  const models = usePricingBrowseQuery().data?.models;
  const pool = useMemo(() => buildReceiptPool(models ?? []), [models]);
  const reduced = useMediaQuery(REDUCED_MOTION);
  const [start, setStart] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const canPrint = pool.length > RECEIPT_VISIBLE && !reduced;
  const paused = hovered || focused;

  useEffect(() => {
    if (!canPrint || paused) return;
    const id = setInterval(() => {
      if (document.visibilityState === "hidden") return;
      setStart((s) => s - 1);
    }, RECEIPT_PRINT_MS);
    return () => clearInterval(id);
  }, [canPrint, paused]);

  const rows = receiptWindow(pool, start);
  const summary = receiptSummary(rows);
  // While printing, the row that is about to fall off stays in the list one
  // more step (clipped below the window, hidden from assistive tech), so the
  // feed slides it out instead of dropping it.
  const outgoing = canPrint
    ? receiptWindow(pool, start, RECEIPT_VISIBLE + 1)[RECEIPT_VISIBLE]
    : undefined;
  const number = (n: number) => n.toLocaleString(locale);

  return (
    <div
      className="wm-printer relative -mt-px"
      data-paused={paused ? "" : undefined}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setFocused(false);
      }}
    >
      {/* The printer's output slot: a dark recessed bezel the paper feeds
          out of. Decorative. */}
      <div aria-hidden className="wm-printer-slot">
        <span className="wm-printer-slit" />
        <span className="wm-printer-led" />
      </div>

      <figure className="wm-receipt wm-phosphor relative mx-3 sm:mx-5">
        <figcaption className="text-muted-foreground flex items-center gap-2 px-4 pt-3 pb-2 font-mono text-xs">
          <Icon name="scroll-text" className="size-3.5 shrink-0" />
          <span className="truncate">{t("HOME.RECEIPT.TITLE")}</span>
        </figcaption>
        <div aria-hidden className="wm-receipt-rule mx-4" />

        {rows.length > 0 ? (
          <div
            className="wm-receipt-window relative overflow-hidden"
            style={{ height: `${rows.length * RECEIPT_ROW_REM}rem` }}
          >
            {/* Keyed by the print position, so each step replays the feed:
                the list slides down one row out of the slot. No feed on the
                first paint, only after a step. */}
            <ul
              key={start}
              className="wm-receipt-feed px-4"
              data-feed={start !== 0 ? "" : undefined}
            >
              {rows.map((row) => (
                <ReceiptLine key={row.id} row={row} number={number} />
              ))}
              {outgoing && (
                <ReceiptLine
                  key={`out:${outgoing.id}`}
                  row={outgoing}
                  number={number}
                  hidden
                />
              )}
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
        <p
          suppressHydrationWarning
          className={cn(
            "flex min-h-10 items-center px-4 pt-2 pb-3 font-mono text-sm font-semibold tabular-nums",
            summary.verified > 0
              ? "text-(--wm-discount-text)"
              : "text-foreground",
          )}
        >
          {rows.length === 0
            ? t("HOME.RECEIPT.EMPTY")
            : summary.verified > 0 && summary.saved > 0
              ? t("HOME.RECEIPT.SAVED", {
                  count: summary.verified,
                  saved: formatReceiptUsd(summary.saved),
                  percent: summary.percent,
                })
              : t("HOME.RECEIPT.TOTAL", {
                  count: rows.length,
                  total: formatReceiptUsd(summary.billed),
                })}
        </p>
        {/* The serrated tear-off edge (globals.css .wm-receipt-edge). */}
        <div aria-hidden className="wm-receipt-edge" />
      </figure>
    </div>
  );
}

/** One call: model and price on the first line; client, tokens and the
 *  struck official price (verified rows only) on the second. */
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
      className="wm-receipt-row flex flex-col justify-center gap-0.5"
    >
      <div className="flex items-baseline gap-3">
        <Link
          href={modelHref(row.modelName, row.vendor)}
          prefetch={false}
          className="text-foreground min-w-0 truncate font-mono text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-(--mx-accent)"
        >
          {row.modelName}
        </Link>
        <span className="text-foreground ms-auto shrink-0 font-mono text-sm font-semibold tabular-nums">
          {formatReceiptUsd(row.paid)}
        </span>
      </div>
      <div className="text-muted-foreground flex items-center gap-2 text-xs">
        <span className="wm-pill inline-flex h-5 shrink-0 items-center rounded-(--radius) px-1.5 font-medium">
          {row.client}
        </span>
        <span
          suppressHydrationWarning
          className="truncate font-mono tabular-nums"
        >
          {t("HOME.RECEIPT.TOKENS", {
            input: props.number(row.input),
            output: props.number(row.output),
          })}
        </span>
        {row.official !== null && (
          <span className="ms-auto shrink-0 font-mono tabular-nums">
            <span className="sr-only">{t("HOME.RECEIPT.OFFICIAL")} </span>
            <s>{formatReceiptUsd(row.official)}</s>
          </span>
        )}
      </div>
    </li>
  );
}
