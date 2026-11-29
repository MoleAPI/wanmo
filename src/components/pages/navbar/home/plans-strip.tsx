"use client";

import { Icon } from "@/components/ui/icon";
import { useSubscriptionPlansQuery } from "@/hooks/billing/subscription-hook";
import { Link } from "@/i18n/navigation";
import {
  isAnnualPlan,
  PLAN_TIER_COPY,
  POPULAR_PLAN_TIER,
  planMonthlyPrice,
  resolvePlanTierKey,
  sortPlansByMonthlyPrice,
} from "@/lib/api/subscription";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

// Conversion bridge to /pricing. Renders nothing while the gateway publishes
// no plans (payment compliance unconfirmed returns []), never an empty row.
export function PlansStrip() {
  const t = useTranslations();
  const plans = useSubscriptionPlansQuery().data ?? [];
  const monthly = sortPlansByMonthlyPrice(
    plans.filter((plan) => !isAnnualPlan(plan)),
  );
  const tiles = monthly.flatMap((plan, index) => {
    const tier = resolvePlanTierKey(plan, index);
    const price = planMonthlyPrice(plan);
    return tier && price !== null ? [{ plan, tier, price }] : [];
  });

  if (tiles.length === 0) return null;

  return (
    <section className="matrix-rule relative z-10 py-12 lg:py-16">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-2">
            <span className="matrix-kicker font-mono text-[11px] font-medium tracking-[0.18em] uppercase">
              {t("HOME.PLANS.KICKER")}
            </span>
            <h2 className="font-display text-foreground text-2xl font-bold tracking-tight sm:text-3xl">
              {t("PRICING.TITLE")}
            </h2>
          </div>
          <Link
            href="/pricing"
            className="matrix-link inline-flex items-center gap-1.5 font-mono text-xs"
          >
            {t("HOME.PLANS.COMPARE")}
            <Icon name="arrow-right" className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {tiles.map(({ plan, tier, price }) => {
            const copy = PLAN_TIER_COPY[tier];
            const popular = tier === POPULAR_PLAN_TIER;
            return (
              <Link
                key={plan.plan.id}
                href={{ pathname: "/pricing", hash: `plan-${tier}` }}
                className={cn(
                  "matrix-hud-card matrix-hover group flex flex-col gap-2 rounded-[2px] border p-5 transition-colors",
                  popular
                    ? "border-border border-t-2 border-t-(--mx-accent)"
                    : "border-border hover:border-(--mx-line-strong)",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground font-mono text-[11px] tracking-[0.14em] uppercase">
                    {t(copy.name)}
                  </span>
                  {popular && (
                    <span className="font-mono text-[10px] tracking-[0.14em] text-(--mx-ink) uppercase">
                      {t("PRICING.CARD.POPULAR")}
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-foreground font-mono text-2xl font-bold tabular-nums">
                    ${Math.round(price * 100) / 100}
                  </span>
                  <span className="text-muted-foreground font-mono text-xs">
                    {t("PRICING.CARD.PER_MONTH")}
                  </span>
                </div>
                <p className="font-sans text-sm leading-snug text-(--wm-text-secondary)">
                  {t(copy.outcome)}
                </p>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
