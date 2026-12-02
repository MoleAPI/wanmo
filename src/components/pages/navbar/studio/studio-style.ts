import type { TranslationKey } from "@/lib/config/constants";
import type { StudioMode } from "@/lib/studio/demo-manifest";

/*
 * Class strings and label keys shared by the studio's server and client
 * components. Deliberately NOT a "use client" module: a server component
 * that imports a string from a client module gets a client reference, not
 * the string.
 */

export const WRAP = "mx-auto max-w-[1200px] px-5 lg:px-10";
export const SECTION = "border-border/70 scroll-mt-20 border-t py-12 lg:py-16";
export const H2 =
  "font-display text-foreground text-2xl font-semibold tracking-tight md:text-3xl";
export const CTA =
  "matrix-cta inline-flex h-11 items-center justify-center gap-2 px-5 text-sm font-semibold";
export const CTA_GHOST =
  "matrix-cta-ghost inline-flex h-10 items-center justify-center gap-2 px-4 text-sm font-semibold";
export const PILL =
  "border-border inline-flex h-6 items-center gap-1 border px-2 font-mono text-xs whitespace-nowrap text-muted-foreground";
export const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export const MODE_LABEL: Record<StudioMode, TranslationKey> = {
  "text-to-image": "STUDIO.COMMON.MODE_TEXT_TO_IMAGE",
  "image-edit": "STUDIO.V2.EDIT",
  "image-to-image": "STUDIO.COMMON.MODE_IMAGE_TO_IMAGE",
  "text-to-video": "STUDIO.COMMON.MODE_TEXT_TO_VIDEO",
  "image-to-video": "STUDIO.COMMON.MODE_IMAGE_TO_VIDEO",
};
