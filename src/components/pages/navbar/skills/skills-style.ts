/*
 * Class strings shared by the Skill Hub's server and client components.
 * Deliberately NOT a "use client" module: a server component that imports a
 * string from a client module gets a client reference, not the string.
 *
 * House rule of this folder: an icon, a badge or an arrow before a
 * sentence. A skill card is three lines. Square corners, nothing under
 * 12px, no upper-cased labels.
 */

export const WRAP = "mx-auto max-w-[1200px] px-5 lg:px-10";
export const SECTION = "border-border/70 scroll-mt-20 border-t py-10 lg:py-14";
export const H2 =
  "font-display text-foreground text-xl font-semibold tracking-tight md:text-2xl";
export const CARD = "border-border bg-card border";
export const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent)";
export const CTA =
  "matrix-cta inline-flex h-11 items-center justify-center gap-2 px-5 text-sm font-semibold";
export const CTA_GHOST =
  "matrix-cta-ghost inline-flex h-10 items-center justify-center gap-2 px-4 text-sm font-semibold";
export const PILL =
  "inline-flex h-6 w-fit items-center gap-1 border px-2 text-xs font-medium whitespace-nowrap";
export const FILTER =
  "inline-flex h-9 shrink-0 items-center gap-1.5 border px-3 text-sm font-medium transition-colors";
export const FILTER_ON = "text-foreground border-(--mx-accent) bg-(--mx-soft)";
export const FILTER_OFF =
  "border-border hover:text-foreground text-(--wm-text-secondary)";
