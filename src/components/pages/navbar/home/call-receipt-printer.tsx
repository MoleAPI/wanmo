"use client";

import { Waitlist } from "@/components/pages/auth/waitlist";
import { REDUCED_MOTION } from "@/components/elements/fx/rotate-words";
import { usePricingBrowseQuery } from "@/hooks/models/pricing-hook";
import { useAnimationActive } from "@/hooks/ui/use-animation-active";
import { useMediaQuery } from "@/hooks/ui/use-media-query";
import { Link } from "@/i18n/navigation";
import { modelHref } from "@/lib/utils/base";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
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
 * Sprint 2b: a centred two-line header, the paid price in the warm receipt
 * ink above the struck official one, and a footer that is a label on the
 * left and one large amount on the right. The pool draws only from models
 * with a verified discount whenever the catalog has any (call-receipt.ts).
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
  const ref = useRef<HTMLDivElement>(null);
  const active = useAnimationActive(ref);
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
    if (!canPrint || paused || !active) return;
    const id = setInterval(() => {
      if (document.visibilityState === "hidden") return;
      setStart((s) => s - 1);
    }, RECEIPT_PRINT_MS);
    return () => clearInterval(id);
  }, [canPrint, paused, active]);

  const rows = receiptWindow(pool, start);
  const summary = receiptSummary(rows);
  // While printing, the row that is about to fall off stays in the list one
  // more step (clipped below the window, hidden from assistive tech), so the
  // feed slides it out instead of dropping it.
  const outgoing = canPrint
    ? receiptWindow(pool, start, RECEIPT_VISIBLE + 1)[RECEIPT_VISIBLE]
    : undefined;
  const saving = summary.verified > 0 && summary.saved > 0;
  if (!models?.length) {
    return (
      <div className="border-border bg-card space-y-4 border px-4 py-8 text-center">
        <p>{t("AUTH.WAITLIST.MODELS")}</p>
        <Waitlist source="home" />
      </div>
    );
  }
  const number = (n: number) => n.toLocaleString(locale);

  return (
    <div
      ref={ref}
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
