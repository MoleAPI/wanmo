"use client";

import { usePricingCountsQuery } from "@/hooks/models/pricing-hook";
import { useTranslations } from "next-intl";

export function HeroStatsGrid() {
  const t = useTranslations();
  const data = usePricingCountsQuery().data;

  return (
    <div className="matrix-hud-card w-full">
      <div className="bg-border grid grid-cols-2 gap-px md:grid-cols-4">
        <StatCard
          label={t("HOME.STATS.MODELS")}
          value={data ? String(data.models) : "-"}
          indicator={t("HOME.STATS.INDICATOR.GLOBAL")}
        />
        <StatCard
          label={t("HOME.STATS.PROVIDERS")}
          value={data ? `${data.vendors}+` : "-"}
          indicator={t("HOME.STATS.INDICATOR.INTEGRATED")}
        />
        <StatCard
          label={t("HOME.STATS.FREE")}
          value={data ? String(data.free) : "-"}
          indicator={t("HOME.STATS.INDICATOR.FREE")}
        />
        <StatCard
          label={t("HOME.STATS.PAID")}
          value={data ? String(data.paid) : "-"}
          indicator={t("HOME.STATS.INDICATOR.PAID")}
        />
      </div>
    </div>
  );
}

function StatCard(props: { label: string; value: string; indicator: string }) {
  return (
    <div className="bg-card/85 hover:bg-accent flex cursor-default flex-col p-5 text-left transition-colors duration-300">
      <span className="text-foreground/70 mb-3 font-mono text-[10px] tracking-widest uppercase">
        {props.label}
      </span>
      {/* Counts come from the 5min pricing snapshot, which can refresh between
          the server render and hydration, so the two legitimately differ.
          Suppress the hydration text mismatch (React #418) - the live client
          value wins. */}
      <span
        suppressHydrationWarning
        className="matrix-readout text-2xl font-bold tracking-tight"
      >
        {props.value}
      </span>
      <div className="mt-2 flex items-center gap-2">
        <div className="bg-primary h-1 w-1 rounded-full" />
        <span className="text-muted-foreground font-mono text-[10px]">
          {props.indicator}
        </span>
      </div>
    </div>
  );
}
