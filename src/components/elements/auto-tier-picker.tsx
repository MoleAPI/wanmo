"use client";
import { autoTiers, tierOffer, isAutoTier } from "@/lib/api/auto-tiers";
import { useTranslations } from "next-intl";

export function AutoTierPicker({
  models,
  value,
  onChange,
  compact = false,
  legacy = false,
  all = false,
}: {
  models: readonly unknown[];
  value: string;
  onChange: (v: string) => void;
  compact?: boolean;
  legacy?: boolean;
  all?: boolean;
}) {
  const t = useTranslations("AUTO_TIER");
  const options = autoTiers
    .map((tier) => ({
      tier,
      available: models.some((m) => tierOffer(m, tier)),
    }))
    // No free models, no free tier on screen, unless it is already selected.
    .filter((o) => o.tier !== "auto-free" || o.available || o.tier === value);
  const unavailable =
    isAutoTier(value) && !options.some((o) => o.tier === value && o.available);
  const label = all
    ? t("ALL")
    : compact && value && !isAutoTier(value) && value !== "auto"
      ? value
      : t("LEGACY");
  if (compact)
    return (
      <select
        aria-label={t("LABEL")}
        className="bg-background h-11 max-w-32 rounded-lg border px-2 text-xs"
        value={isAutoTier(value) ? value : ""}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{label}</option>
        {options.map(({ tier, available }) => (
          <option key={tier} value={tier} disabled={!available}>
            {t(tier)}
            {available ? "" : " · " + t("UNAVAILABLE")}
          </option>
        ))}
      </select>
    );
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-sm font-medium">{t("LABEL")}</legend>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {(all || legacy) && (
          <button
            type="button"
            aria-pressed={!isAutoTier(value)}
            className="aria-pressed:border-primary aria-pressed:bg-primary/10 col-span-2 min-h-11 rounded-lg border px-3 py-2 text-sm"
            onClick={() => onChange("")}
          >
            {label}
          </button>
        )}
        {options.map(({ tier, available }) => (
          <button
            type="button"
            key={tier}
            disabled={!available}
            aria-pressed={value === tier}
            className="aria-pressed:border-primary aria-pressed:bg-primary/10 disabled:text-muted-foreground flex min-h-11 flex-1 flex-col items-start rounded-lg border px-3 py-2 text-sm"
            onClick={() => onChange(tier)}
          >
            {t(tier)}
            {!available && <span className="text-xs">{t("UNAVAILABLE")}</span>}
          </button>
        ))}
      </div>
      {!all && (
        <p className="text-muted-foreground text-xs">
          {unavailable
            ? t("UNAVAILABLE")
            : isAutoTier(value)
              ? t("GUARD")
              : t("KEEP")}
        </p>
      )}
    </fieldset>
  );
}
