/**
 * The public model count every module on the enterprise page quotes (hero,
 * models heading, FAQ, meta description): one value, read once per render.
 *
 * "87+" is the confirmed product baseline. It is printed only while the live
 * catalog still has at least that many models; a smaller catalog shows its
 * real number, and an unreadable one drops the number ("multiple models").
 * A stale lower bound is never shown.
 */
export const ENTERPRISE_MODEL_BASELINE = 87;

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
  return {
    countKind: "known",
    count:
      live >= ENTERPRISE_MODEL_BASELINE
        ? `${ENTERPRISE_MODEL_BASELINE}+`
        : String(live),
  };
}
