import { Icon } from "@/components/ui/icon";
import type { AlternativeUi } from "@/lib/alternatives/ui";
import type { MatrixStatus } from "@/lib/alternatives/types";
import type { IconName } from "@/lib/config/icon-map";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/*
 * Alternative pages, shared pieces. The house rule for every component in
 * this folder: an icon, an arrow, a number or a tag before a sentence. No
 * card cell runs past two short lines.
 */

export const WRAP = "mx-auto max-w-[1200px] px-5 lg:px-10";
export const SECTION = "border-border/70 scroll-mt-20 border-t py-14 lg:py-20";
export const H2 =
  "font-display text-foreground text-2xl font-semibold tracking-tight md:text-3xl";
export const CARD = "border-border bg-card border";
export const CARD_TITLE = "text-foreground text-base font-semibold";
export const CELL_TEXT = "text-sm leading-snug text-(--wm-text-secondary)";
export const CTA =
  "matrix-cta flex h-11 items-center justify-center gap-2 px-5 text-sm font-semibold";
export const CTA_GHOST =
  "matrix-cta-ghost flex h-11 items-center justify-center gap-2 px-5 text-sm font-semibold";
export const TH =
  "text-muted-foreground px-4 py-3 text-left text-sm font-medium whitespace-nowrap";
export const TD = "px-4 py-3 align-top text-sm";
export const SCROLL_REGION =
  "border-border bg-card overflow-x-auto border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent)";

/** A bordered tag with an optional icon. The text carries the meaning; the
 *  colour only repeats it. */
export function Pill(props: {
  icon?: IconName;
  tone?: "neutral" | "ok" | "warn" | "down" | "accent";
  className?: string;
  children: ReactNode;
}) {
  const tone = {
    neutral: "border-border text-(--wm-text-secondary)",
    ok: "border-(--wm-ok) text-(--wm-ok)",
    warn: "border-(--wm-warn) text-(--wm-warn)",
    down: "border-(--wm-down) text-(--wm-down)",
    accent: "border-(--mx-accent) text-(--mx-ink)",
  }[props.tone ?? "neutral"];
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        tone,
        props.className,
      )}
    >
      {props.icon && (
        <Icon name={props.icon} className="size-3.5" aria-hidden />
      )}
      {props.children}
    </span>
  );
}

const STATUS_PILL = {
  verified: { tone: "ok", icon: "check" },
  unsupported: { tone: "down", icon: "x" },
  unverified: { tone: "neutral", icon: "circle-help" },
} as const;

/** "Verified / Unsupported / Not verified", always in words. Unknown is a
 *  question mark, never a cross. */
export function StatusTag(props: { status: MatrixStatus; ui: AlternativeUi }) {
  const style = STATUS_PILL[props.status];
  return (
    <Pill tone={style.tone} icon={style.icon}>
      {props.ui[props.status]}
    </Pill>
  );
}

/** The dated source badge every competitor figure or link carries. */
export function CheckedBadge(props: { date: string; label: string }) {
  return (
    <Pill icon="calendar">
      <time dateTime={props.date}>{props.label}</time>
    </Pill>
  );
}

export function NumberBadge(props: { n: number }) {
  return (
    <span
      aria-hidden
      className="flex size-7 shrink-0 items-center justify-center border border-(--mx-accent) font-mono text-sm font-semibold text-(--mx-ink) tabular-nums"
    >
      {props.n}
    </span>
  );
}
