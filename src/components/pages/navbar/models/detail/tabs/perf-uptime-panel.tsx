"use client";

import type { StatusBucket } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { SectionHeading } from "../shared/section-heading";
import { PerformanceSection } from "./performance-section";
import { UptimeSection } from "./uptime-section";
import { useModelStatusBucketsQuery } from "@/hooks/models/model-status-hook";
import { usePerfMetricsQuery } from "@/hooks/models/perf-metrics-hook";
import { useModelRankingQuery } from "@/hooks/models/model-ranking-hook";
import { useBenchmarksQuery } from "@/hooks/models/benchmarks-hook";
import { ModelRankingSection } from "./model-ranking-section";
import { BenchmarksSection } from "./benchmarks-section";
import { SeoHeading } from "../seo/seo-heading";
import type { ReactNode } from "react";

type Window = { hours: number; bucket: StatusBucket };
const WINDOW_KEYS = ["24h", "7d"] as const;
const WINDOWS: Record<(typeof WINDOW_KEYS)[number], Window> = {
  "24h": { hours: 24, bucket: "15m" },
  "7d": { hours: 168, bucket: "1h" },
};

// Owns the shared 24h/7d window toggle and renders BOTH the performance and
// uptime sections against it. Client-side so the toggle re-queries both.
export function PerfUptimePanel(props: {
  modelName: string;
  liveStats?: ReactNode;
}) {
  const t = useTranslations();
  const [key, setKey] = useQueryState(
    "window",
    parseAsStringLiteral(WINDOW_KEYS).withDefault("24h"),
  );
  const win = WINDOWS[key];
  // Discover alternate ranges through the same cached queries, without polling.
  const uptime24h = useModelStatusBucketsQuery(props.modelName, "15m", 24);
  const uptime7d = useModelStatusBucketsQuery(props.modelName, "1h", 168);
  const perf24h = usePerfMetricsQuery(props.modelName, 24);
  const perf7d = usePerfMetricsQuery(props.modelName, 168);
  const rankings = [
    useModelRankingQuery(props.modelName, "today"),
    useModelRankingQuery(props.modelName, "week"),
    useModelRankingQuery(props.modelName, "month"),
    useModelRankingQuery(props.modelName, "year"),
  ];
  const uptime = key === "24h" ? uptime24h : uptime7d;
  const perf = key === "24h" ? perf24h : perf7d;
  const benchmarks = useBenchmarksQuery(props.modelName);
  const hasUptime = (uptime.data?.length ?? 0) > 0;
  const hasPerf = (perf.data?.groups?.length ?? 0) > 0 && !!perf.data?.summary;
  const hasWindowData =
    [uptime24h, uptime7d].some((q) => (q.data?.length ?? 0) > 0) ||
    [perf24h, perf7d].some(
      (q) => (q.data?.groups?.length ?? 0) > 0 && !!q.data?.summary,
    );
  const hasRanking = rankings.some((q) => (q.data?.series?.length ?? 0) > 0);
  const bench = benchmarks.data;
  const hasBenchmarks =
    !!bench &&
    ((bench.lmarena?.length ?? 0) > 0 ||
      (bench.benchlm?.categories.length ?? 0) > 0 ||
      (bench.designArena?.length ?? 0) > 0);
  const liveStats = props.liveStats ? (
    <div className="mt-10">{props.liveStats}</div>
  ) : null;
  if (!hasWindowData && !hasRanking && !hasBenchmarks) return liveStats;

  const toggle = (
    <div
      role="group"
      aria-label={t("MODELS.DETAIL.STAT_WINDOW")}
      className="border-border inline-flex overflow-hidden rounded-md border"
    >
      {WINDOW_KEYS.map((k) => (
        <button
          key={k}
          type="button"
          aria-pressed={key === k}
          onClick={() => setKey(k)}
          className={cn(
            "focus-visible:ring-ring px-2 py-0.5 text-xs transition-colors focus-visible:ring-2",
            key === k
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {k === "24h"
            ? t("MODELS.DETAIL.WINDOW_24H")
            : t("MODELS.DETAIL.WINDOW_7D")}
        </button>
      ))}
    </div>
  );

  return (
    <>
      {liveStats}
      <section id="performance" className="mt-10 scroll-mt-24 space-y-6">
        <SeoHeading>
          {t("MODEL_SEO.PERFORMANCE_H2", { name: props.modelName })}
        </SeoHeading>
        {hasWindowData && !hasUptime && !hasPerf && toggle}
        {hasUptime && (
          <section>
            <SectionHeading as="h3" action={toggle}>
              {t("MODELS.DETAIL.UPTIME")}
            </SectionHeading>
            <UptimeSection
              model={props.modelName}
              bucket={win.bucket}
              hours={win.hours}
            />
          </section>
        )}
        {hasPerf && (
          <section>
            <SectionHeading as="h3" action={!hasUptime ? toggle : undefined}>
              {t("MODELS.DETAIL.PERFORMANCE")}
            </SectionHeading>
            <PerformanceSection modelName={props.modelName} hours={win.hours} />
          </section>
        )}
        {hasRanking && (
          <ModelRankingSection modelName={props.modelName} hasAnyData />
        )}
        {hasBenchmarks && <BenchmarksSection modelName={props.modelName} />}
      </section>
    </>
  );
}
