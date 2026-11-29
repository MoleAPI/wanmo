"use client";

import { Icon } from "@/components/ui/icon";
import { useStatusComponents } from "@/hooks/models/model-status-hook";
import { Link } from "@/i18n/navigation";
import {
  deriveLiveFailover,
  ILLUSTRATIVE_LANES,
  type LaneHealth,
} from "@/lib/api/failover-lanes";
import { APP_VALUES } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { formatRelativeUnix } from "@/lib/utils/format/date";
import { useLocale, useTranslations } from "next-intl";
import { RoutingLatticeArt } from "./marketing-art";

const HEALTH_VAR: Record<LaneHealth, string> = {
  ok: "var(--wm-ok)",
  warn: "var(--wm-warn)",
  down: "var(--wm-down)",
};

const LANE_NAMES = ["A", "B", "C"] as const;

// Lane node centres for 2 or 3 drawn lanes.
const LANE_Y: Record<number, number[]> = {
  2: [74, 146],
  3: [46, 110, 174],
};

const ROUTER_RIGHT = 312;
const LANE_LEFT = 404;

function laneCurve(y: number) {
  return `C356 110 360 ${y} ${LANE_LEFT} ${y}`;
}

function lanePath(y: number) {
  return `M${ROUTER_RIGHT} 110 ${laneCurve(y)}`;
}

export function FailoverSection() {
  const t = useTranslations();
  const locale = useLocale();
  const status = useStatusComponents();
  // Fewer than two reporting lanes is never drawn as live.
  const live = deriveLiveFailover(status.data);
  const lanes = live?.lanes ?? [...ILLUSTRATIVE_LANES];
  const ys = LANE_Y[lanes.length] ?? LANE_Y[3];
  const activeIndex = lanes.indexOf("ok");

  return (
    <section className="matrix-rule matrix-surface relative z-10 overflow-hidden py-14 lg:py-20">
      <RoutingLatticeArt />
      <div className="relative mx-auto grid max-w-[1280px] gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8">
        <div className="space-y-5 lg:col-span-5">
          <div className="space-y-3">
            <span className="matrix-kicker font-mono text-[11px] font-medium tracking-[0.18em] uppercase">
              {t("HOME.FAILOVER.KICKER")}
            </span>
            <h2 className="font-display text-foreground text-2xl leading-[1.15] font-bold tracking-tight sm:text-3xl">
              {t("HOME.FAILOVER.TITLE")}
            </h2>
            <p className="font-sans text-sm leading-relaxed text-(--wm-text-secondary) sm:text-base">
              {t("HOME.FAILOVER.SUBTITLE")}
            </p>
          </div>

          <ul className="space-y-2.5 font-sans text-sm">
            <li className="flex items-start gap-2.5">
              <Icon
                name="chevron-right"
                className="matrix-ink mt-0.5 h-4 w-4 shrink-0"
              />
              <span className="text-foreground">{t("HOME.FAILOVER.P1")}</span>
            </li>
            <li className="flex flex-wrap items-start gap-x-2.5 gap-y-1">
              <Icon
                name="chevron-right"
                className="matrix-ink mt-0.5 h-4 w-4 shrink-0"
              />
              <span className="text-foreground">
                {t("HOME.FAILOVER.P2", APP_VALUES)}
              </span>
              <Link href="/consents" className="matrix-link font-mono text-xs">
                {t("FOOTER.CONSENTS")} ↗
              </Link>
            </li>
            <li className="flex flex-wrap items-start gap-x-2.5 gap-y-1">
              <Icon
                name="chevron-right"
                className="matrix-ink mt-0.5 h-4 w-4 shrink-0"
              />
              <span className="text-foreground">{t("HOME.FAILOVER.P3")}</span>
              <span className="flex gap-3 font-mono text-xs">
                <Link href="/status" className="matrix-link">
                  {t("FOOTER.STATUS")} ↗
                </Link>
                <Link href="/ai-api-model-tester" className="matrix-link">
                  {t("NAV.MODEL_TESTER")} ↗
                </Link>
              </span>
            </li>
          </ul>
        </div>

        <div className="matrix-hud-card bg-card/90 p-4 sm:p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-3 font-mono text-[11px]">
            <span className="matrix-ink tracking-[0.14em] uppercase">
              failover_router
            </span>
            {live ? (
              <span
                suppressHydrationWarning
                className="text-muted-foreground inline-flex items-center gap-1.5"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-(--wm-ok)" />
                {t("HOME.FAILOVER.LIVE", {
                  ago: live.sampledAt
                    ? formatRelativeUnix(live.sampledAt, locale)
                    : formatRelativeUnix(
                        Math.floor(status.dataUpdatedAt / 1000),
                        locale,
                      ),
                })}
              </span>
            ) : (
              <span className="border-border text-muted-foreground rounded-[2px] border px-1.5 py-0.5 tracking-wider uppercase">
                {t("HOME.FAILOVER.ILLUSTRATIVE")}
              </span>
            )}
          </div>

          <div className="border-border bg-background/80 overflow-x-auto rounded-[2px] border p-3">
            <svg
              viewBox="0 0 560 220"
              role="img"
              aria-label={t("HOME.FAILOVER.TITLE")}
              className="h-auto w-full min-w-[440px] font-mono"
            >
              <g fill="none" strokeWidth="1.25">
                {lanes.map((health, i) =>
                  i === activeIndex ? null : (
                    <path
                      key={i}
                      d={lanePath(ys[i])}
                      stroke={
                        health === "down"
                          ? HEALTH_VAR.down
                          : "var(--mx-line-strong)"
                      }
                      strokeDasharray={health === "down" ? "3 5" : undefined}
                    />
                  ),
                )}
                <g className="text-(--mx-accent)" stroke="currentColor">
                  <path d="M120 110 H184" strokeWidth="2" />
                  {activeIndex >= 0 && (
                    <path d={lanePath(ys[activeIndex])} strokeWidth="2" />
                  )}
                  {activeIndex >= 0 && (
                    <path
                      d={`M120 110 H${ROUTER_RIGHT} ${laneCurve(ys[activeIndex])}`}
                      strokeWidth="3"
                      strokeLinecap="round"
                      className="wm-route-flow"
                    />
                  )}
                </g>
              </g>

              <Node x={12} y={90} w={108} label="your app" />
              <Node
                x={184}
                y={90}
                w={128}
                label={`${env.appName.toLowerCase()} router`}
                strong
              />

              {lanes.map((health, i) => (
                <g key={i}>
                  <rect
                    x={LANE_LEFT}
                    y={ys[i] - 16}
                    width="144"
                    height="32"
                    rx="2"
                    fill="var(--card)"
                    stroke={
                      health === "down"
                        ? HEALTH_VAR.down
                        : "var(--mx-line-strong)"
                    }
                  />
                  <text
                    x={LANE_LEFT + 14}
                    y={ys[i] + 4}
                    fontSize="11"
                    fill="currentColor"
                    className="text-foreground"
                  >
                    {`lane ${LANE_NAMES[i]}`}
                  </text>
                  <circle
                    cx={LANE_LEFT + 92}
                    cy={ys[i]}
                    r="4"
                    fill={HEALTH_VAR[health]}
                  />
                  <text
                    x={LANE_LEFT + 102}
                    y={ys[i] + 4}
                    fontSize="11"
                    fill={HEALTH_VAR[health]}
                  >
                    {health === "down" ? "down ↺" : health}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <p className="text-muted-foreground mt-3 font-mono text-[11px]">
            {live
              ? t("HOME.FAILOVER.LANES_UP", {
                  up: live.up,
                  total: live.total,
                  model: live.model,
                })
              : t("HOME.FAILOVER.REROUTED", { ms: "0.4s" })}
          </p>
        </div>
      </div>
    </section>
  );
}

function Node(props: {
  x: number;
  y: number;
  w: number;
  label: string;
  strong?: boolean;
}) {
  return (
    <g>
      <rect
        x={props.x}
        y={props.y}
        width={props.w}
        height="40"
        rx="2"
        fill={props.strong ? "var(--mx-soft)" : "var(--card)"}
        stroke={props.strong ? "var(--mx-accent)" : "var(--mx-line-strong)"}
      />
      <text
        x={props.x + props.w / 2}
        y={props.y + 24}
        textAnchor="middle"
        fontSize="11"
        fill="currentColor"
        className="text-foreground"
      >
        {props.label}
      </text>
    </g>
  );
}
