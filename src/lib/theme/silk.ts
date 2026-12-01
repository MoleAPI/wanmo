export const SILK_PALETTES = {
  home: ["#8EC5FF", "#6FD0F2", "#508FFC", "#9B8CFF", "#FFB48C"],
  pearl: ["#CBD5E1", "#93C5FD", "#7D8CFF", "#CBD5E1", "#E2E8F0"],
} as const;
export type SilkPalette = keyof typeof SILK_PALETTES;

export function silkRunMode(
  theme: string | undefined,
  reduced: boolean,
  visible: boolean,
  hidden: boolean,
) {
  if (theme !== "light" || !visible || hidden) return "paused";
  return reduced ? "static" : "animated";
}
