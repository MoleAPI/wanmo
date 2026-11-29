"use client";

import { Icon } from "@/components/ui/icon";
import { usePricingCountsQuery } from "@/hooks/models/pricing-hook";
import { Link } from "@/i18n/navigation";
import type { LinkHref } from "@/i18n/routing";
import { showFreeSurfaces } from "@/lib/api/pricing";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

export function HeroStatsGrid() {
  const t = useTranslations();
  const data = usePricingCountsQuery().data;
  const vendorDisplay = data
    ? data.vendors > 1
      ? `${data.vendors}+`
      : String(data.vendors)
    : "-";
  // No :free models in the catalog: drop the cell rather than show "Free 0".
  // Three cells then share the row (never a 2+1 gap).
  const showFree = showFreeSurfaces(data?.free);

  // Compact strip at the foot of the hero's left column, never full width.
  return (
    <div
      className={cn(
        "matrix-hud-card w-full",
        showFree ? "max-w-xl" : "max-w-md",
      )}
    >
      <div
        className={cn(
          "bg-border grid gap-px",
          showFree ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3",
        )}
      >
        <StatCard
          href="/models"
          label={t("HOME.STATS.MODELS")}
          value={data ? String(data.models) : "-"}
          indicator={t("HOME.STATS.INDICATOR.GLOBAL")}
        />
        <StatCard
          href="/models"
          label={t("HOME.STATS.PROVIDERS")}
          value={vendorDisplay}
          indicator={t("HOME.STATS.INDICATOR.INTEGRATED")}
        />
        <StatCard
          href={{ pathname: "/models", query: { paid: "true" } }}
          label={t("HOME.STATS.PAID")}
          value={data ? String(data.paid) : "-"}
          indicator={t("HOME.STATS.INDICATOR.PAID")}
        />
        {/* Demoted: the evaluation path, never the headline cell. */}
        {showFree && data && (
          <StatCard
            href={{ pathname: "/models", query: { free: "true" } }}
            label={t("HOME.STATS.FREE")}
            value={String(data.free)}
            indicator={t("HOME.STATS.INDICATOR.FREE")}
          />
        )}
      </div>
    </div>
  );
}

function StatCard(props: {
  href: LinkHref;
  label: string;
  value: string;
  indicator: string;
}) {
  return (
    <Link
      href={props.href}
      className="group bg-card/90 hover:bg-accent flex min-w-0 flex-col justify-between px-3 py-2.5 text-left transition-colors duration-200"
    >
      <div className="flex min-h-4 items-center justify-between gap-1.5">
        <span className="truncate font-mono text-[10px] font-medium tracking-[0.14em] text-(--wm-text-secondary) uppercase">
          {props.label}
        </span>
        <Icon
          name="arrow-right"
          className="text-muted-foreground h-3 w-3 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:text-(--mx-ink)"
        />
      </div>

      {/* Counts come from the 5min pricing snapshot, which can refresh between
          the server render and hydration, so the two legitimately differ.
          Suppress the hydration text mismatch (React error 418) - the live client
          value wins. */}
      <span
        suppressHydrationWarning
        className="matrix-readout mt-1 text-xl leading-none font-bold tracking-tight sm:text-2xl"
      >
        {props.value}
      </span>

      <span className="mt-1.5 flex min-w-0 items-center gap-1.5">
        <span className="bg-primary h-1 w-1 shrink-0 rounded-full" />
        <span className="text-muted-foreground truncate font-mono text-[10px]">
          {props.indicator}
        </span>
      </span>
    </Link>
  );
}
