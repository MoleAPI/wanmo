/**
 * Type size for the hero live card's numbers (spec v2.5 item 1), stepped by
 * the length of the FORMATTED string, separators included, so a
 * trillion-scale count like 2,133,666,907,763 (17 chars) shrinks a step
 * instead of overflowing or being truncated. Standard Tailwind steps only
 * (charter R1 bans arbitrary `text-[...]` sizes in home/).
 *
 * `px` mirrors each class at the three breakpoints that matter (base < 640,
 * sm 640-1023, lg >= 1024) so stats-size.test.ts can check the widest string
 * of every step against the card's real column width at 375, 1024 and 1280.
 * Change a class here and its `px` together.
 *
 * Hydration (React #418): the server and the first client render format the
 * same prefetched snapshot with the same page locale, so they pick the same
 * step. A later tick that crosses a step only re-renders on the client.
 */
export type StatTier = "primary" | "secondary";

export type StatStep = {
  /** Longest formatted string (separators included) this step takes. */
  maxChars: number;
  className: string;
  px: { base: number; sm: number; lg: number };
};

export const STAT_STEPS: Record<StatTier, readonly StatStep[]> = {
  // Tokens served, the full-width headline number.
  primary: [
    {
      maxChars: 11,
      className: "text-3xl sm:text-4xl lg:text-5xl",
      px: { base: 30, sm: 36, lg: 48 },
    },
    {
      maxChars: 15,
      className: "text-2xl sm:text-3xl lg:text-4xl",
      px: { base: 24, sm: 30, lg: 36 },
    },
    {
      // Trillions in en-style grouping: 2,133,666,907,763.
      maxChars: 17,
      className: "text-xl sm:text-2xl lg:text-3xl",
      px: { base: 20, sm: 24, lg: 30 },
    },
    {
      // Quadrillions, or trillions in Indian grouping (2,13,36,66,90,77,63).
      maxChars: Infinity,
      className: "text-lg sm:text-xl lg:text-2xl",
      px: { base: 18, sm: 20, lg: 24 },
    },
  ],
  // Requests and Tokens / min, side by side in half-width cells.
  secondary: [
    {
      maxChars: 9,
      className: "text-xl sm:text-2xl",
      px: { base: 20, sm: 24, lg: 24 },
    },
    {
      maxChars: 11,
      className: "text-lg sm:text-xl",
      px: { base: 18, sm: 20, lg: 20 },
    },
    {
      maxChars: 13,
      className: "text-base sm:text-lg",
      px: { base: 16, sm: 18, lg: 18 },
    },
    {
      maxChars: 15,
      className: "text-sm sm:text-base lg:text-sm",
      px: { base: 14, sm: 16, lg: 14 },
    },
    {
      maxChars: Infinity,
      className: "text-xs sm:text-sm lg:text-xs",
      px: { base: 12, sm: 14, lg: 12 },
    },
  ],
};

/** The step a formatted number falls in. */
export function statStep(formatted: string, tier: StatTier): StatStep {
  const steps = STAT_STEPS[tier];
  const length = [...formatted].length;
  return steps.find((step) => length <= step.maxChars) ?? steps.at(-1)!;
}

/** Size classes for a formatted number, never wrapping or truncating. */
export function statNumberClass(formatted: string, tier: StatTier): string {
  return `${statStep(formatted, tier).className} min-w-0 max-w-full whitespace-nowrap tabular-nums`;
}
