"use client";

import { Icon } from "@/components/ui/icon";
import { usePricingCountsQuery } from "@/hooks/models/pricing-hook";
import { Link } from "@/i18n/navigation";
import type { LinkHref } from "@/i18n/routing";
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

  return (
    <div className="matrix-hud-card w-full">
      <div className="bg-border grid grid-cols-2 gap-px md:grid-cols-4">
        <StatCard
          href="/models"
          label={t("HOME.STATS.MODELS")}
          value={data ? String(data.models) : "-"}
          indicator={t("HOME.STATS.INDICATOR.GLOBAL")}
        />
        <StatCard
          href={{ pathname: "/models", query: { free: "true" } }}
          label={t("HOME.STATS.FREE")}
          value={data ? String(data.free) : "-"}
          indicator={t("HOME.STATS.INDICATOR.FREE")}
          badge=":free · $0"
          highlight
        />
        <StatCard
          href={{ pathname: "/models", query: { paid: "true" } }}
          label={t("HOME.STATS.PAID")}
          value={data ? String(data.paid) : "-"}
          indicator={t("HOME.STATS.INDICATOR.PAID")}
        />
        <StatCard
          href="/models"
          label={t("HOME.STATS.PROVIDERS")}
          value={vendorDisplay}
          indicator={t("HOME.STATS.INDICATOR.INTEGRATED")}
        />
      </div>
    </div>
  );
}

function StatCard(props: {
  href: LinkHref;
  label: string;
  value: string;
  indicator: string;
  badge?: string;
  highlight?: boolean;
}) {
  return (
    <Link
      href={props.href}
      className={cn(
        "group flex flex-col justify-between p-4 text-left transition-colors duration-200 sm:px-5 sm:py-4",
        props.highlight
          ? "hover:bg-accent bg-(--wm-bg-elevated)/90"
          : "bg-card/90 hover:bg-accent",
      )}
    >
      <div className="flex min-h-5 items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-(--wm-text-secondary) uppercase">
          {props.label}
        </span>
        {props.badge ? (
          <span className="rounded-[2px] bg-(--wm-free-bg) px-1.5 py-0.5 font-mono text-[10px] font-semibold text-(--wm-free-text)">
            {props.badge}
          </span>
        ) : null}
      </div>

      {/* Counts come from the 5min pricing snapshot, which can refresh between
          the server render and hydration, so the two legitimately differ.
          Suppress the hydration text mismatch (React #418) - the live client
          value wins. */}
      <span
        suppressHydrationWarning
        className="matrix-readout mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl"
      >
        {props.value}
      </span>

      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span className="bg-primary h-1.5 w-1.5 rounded-full" />
          <span className="text-muted-foreground font-mono text-[11px]">
            {props.indicator}
          </span>
        </span>
        <Icon
          name="arrow-right"
          className={cn(
            "h-3 w-3 transition-transform group-hover:translate-x-0.5",
            props.highlight
              ? "text-(--wm-free-text)"
              : "text-muted-foreground group-hover:text-(--mx-ink)",
          )}
        />
      </div>
    </Link>
  );
}
