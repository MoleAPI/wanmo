export function docImageWidth(width: number, height: number): number | "100%" {
  if (width > 1200 || width / height >= 2) return "100%";
  if (width <= 640 || height / width > 1.15) return Math.min(width, 440);
  return 672;
}
