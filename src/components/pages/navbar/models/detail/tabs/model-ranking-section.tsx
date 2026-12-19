"use client";

import { useModelRankingQuery } from "@/hooks/models/model-ranking-hook";
import { cn } from "@/lib/utils";
import { formatTokenCount } from "@/lib/utils/format/number";
import { RANKING_PERIODS } from "@/components/pages/navbar/rankings/rankings-helpers";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import {
  CHART_ACCENT,
  CHART_AXIS_TICK,
  CHART_MARGIN,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
} from "../shared/chart-primitives";
import { SectionHeading } from "../shared/section-heading";
import { useLocale, useTranslations } from "next-intl";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Props = {
  modelName: string;
  hasAnyData: boolean;
};

export function ModelRankingSection(props: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const [period, setPeriod] = useQueryState(
    "period",
    parseAsStringLiteral(RANKING_PERIODS.map((p) => p.id)).withDefault("week"),
  );
  const query = useModelRankingQuery(props.modelName, period);
  const data = query.data;
  const series = data?.series ?? [];
  const growth = data?.growth_pct ?? 0;
  if (!props.hasAnyData && series.length === 0) return null;

  const selector = (
    <div
      role="group"
      aria-label={t("MODEL_PAGE.USAGE_TITLE")}
      className="flex items-center gap-1"
    >
      {RANKING_PERIODS.map((p) => {
        const isActive = period === p.id;
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => setPeriod(p.id)}
            className={cn(
              "focus-visible:ring-ring rounded-sm px-2 py-1 text-xs transition-colors focus-visible:ring-2",
              isActive
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t(p.labelKey)}
          </button>
        );
      })}
    </div>
  );

  return (
    <div>
      {series.length > 0 ? (
        <SectionHeading as="h3" action={selector}>
          {t("MODEL_PAGE.USAGE_TITLE")}
        </SectionHeading>
      ) : (
        selector
      )}

      {series.length > 0 && (
        <div className="border-border rounded-md border p-3">
          <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-1">
            <span className="font-mono text-sm">
              {data && data.rank > 0
                ? t("MODEL_PAGE.USAGE_RANKED", { rank: data.rank })
                : t("MODEL_PAGE.USAGE_UNRANKED")}
            </span>
            <span className="text-muted-foreground font-mono text-xs">
              {formatTokenCount(data?.total_tokens ?? 0, locale)}{" "}
              {t("MODEL_PAGE.USAGE_TOKENS_LABEL")}
            </span>
            {growth !== 0 && (
              <span
                className={cn(
                  "rounded px-1 font-mono text-xs",
                  growth > 0
                    ? "bg-(--wm-ok-bg) text-(--wm-ok)"
                    : "bg-(--wm-down-bg) text-(--wm-down)",
                )}
              >
                {growth > 0 ? "+" : ""}
                {growth.toFixed(1)}%
              </span>
            )}
          </div>
          <div className="h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={CHART_MARGIN}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  className="stroke-border"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={CHART_AXIS_TICK}
                  className="fill-muted-foreground"
                  minTickGap={16}
                />
                <YAxis
                  width={44}
                  tick={CHART_AXIS_TICK}
                  className="fill-muted-foreground"
                  allowDecimals={false}
                  tickFormatter={(value: number) =>
                    formatTokenCount(value, locale)
                  }
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)" }}
                  contentStyle={CHART_TOOLTIP_STYLE}
                  labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                  formatter={(value: number) => [
                    formatTokenCount(value, locale),
                    t("MODEL_PAGE.USAGE_TOKENS_LABEL"),
                  ]}
                />
                <Bar
                  dataKey="tokens"
                  fill={CHART_ACCENT}
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
