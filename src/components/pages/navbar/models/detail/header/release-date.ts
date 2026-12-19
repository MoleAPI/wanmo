export function formatModelReleaseDate(
  ms: number | undefined,
  locale: string,
): string {
  // Reject seconds, sentinel dates and future dates rather than invent a release.
  if (
    typeof ms !== "number" ||
    !Number.isSafeInteger(ms) ||
    ms < Date.UTC(2000, 0, 1) ||
    ms > Date.now()
  )
    return "";
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(ms);
}
