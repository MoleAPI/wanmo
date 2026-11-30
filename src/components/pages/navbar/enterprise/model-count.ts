/**
 * The public model count every module on the enterprise page quotes (hero,
 * models heading, FAQ, meta description): one value, read once per render.
 *
 * It is the live catalog's own number, so a new channel changes every
 * mention at once. An unreadable or empty catalog drops the number and the
 * copy says "leading multimodal models". No baseline is typed in here.
 */
export type EnterpriseModelCount = {
  /** ICU select key: "known" prints `count`, "multiple" prints no number. */
  countKind: "known" | "multiple";
  count: string;
};

export function enterpriseModelCount(
  live: number | null | undefined,
): EnterpriseModelCount {
  if (typeof live !== "number" || !Number.isInteger(live) || live <= 0)
    return { countKind: "multiple", count: "" };
  return { countKind: "known", count: String(live) };
}
