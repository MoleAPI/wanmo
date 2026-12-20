"use client";

import { usePricingCountsQuery } from "@/hooks/models/pricing-hook";
import { useTranslations } from "next-intl";

/** Below this the catalog is cold-starting, so the line drops the count. */
export const COLD_START_MIN_MODELS = 10;

/**
 * The message carries its own " · " separators, which
 * render as small accent squares; the line wraps between phrases, never
 * inside one.
 */
export function HeroValueStrip() {
  const t = useTranslations();
  const modelCount = usePricingCountsQuery().data?.models ?? 0;

  const line =
    modelCount >= COLD_START_MIN_MODELS
      ? t("HOME.HERO.TAGLINE", { modelCount: String(modelCount) })
      : t("HOME.HERO.TAGLINE_COLD");
  const phrases = line
    .split("·")
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <p
      suppressHydrationWarning
      className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-base text-(--wm-text-secondary)"
    >
      {phrases.map((phrase, i) => (
        <span key={i} className="inline-flex items-center gap-3">
          {i > 0 && (
            <>
              <span aria-hidden className="size-1 shrink-0 bg-(--mx-accent)" />
              {/* Keeps the separator in copied text and screen-reader output. */}
              <span className="sr-only"> · </span>
            </>
          )}
          <span className="whitespace-nowrap">{phrase}</span>
        </span>
      ))}
    </p>
  );
}
