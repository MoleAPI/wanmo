"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { usePricingVendorsQuery } from "@/hooks/models/pricing-hook";
import { useLiveStats } from "@/hooks/ui/use-live-stats";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { modelHref } from "@/lib/utils/base";
import { useTranslations } from "next-intl";

type Props = {
  className?: string;
};

export function ModelTicker(props: Props) {
  const t = useTranslations();
  const data = usePricingVendorsQuery().data;
  const tps = useLiveStats().tps;
  const models = (data?.model_vendors ?? []).filter((m) => m.chat);

  if (models.length === 0) return null;

  return (
    <div
      className={cn(
        "border-border bg-background matrix-rule matrix-surface relative z-10 hidden border-t py-4 md:flex",
        props.className,
      )}
    >
      <div className="mx-auto flex w-full max-w-[1280px] items-center gap-6 px-4 sm:px-6 lg:px-8">
        <div className="text-foreground border-border bg-secondary matrix-badge flex shrink-0 items-center gap-2.5 border px-3 py-1 font-mono text-[11px] font-medium tracking-[0.16em] uppercase">
          <div className="matrix-pulse" />
          <span>{t("HOME.TICKER.LIVE_INFERENCE")}</span>
        </div>

        <div className="marquee-row relative flex-1 overflow-hidden">
          <div className="animate-marquee flex w-max gap-6 font-mono text-xs whitespace-nowrap">
            {[false, true].map((isDup) => (
              <div
                key={String(isDup)}
                className={cn(
                  "flex shrink-0 items-center gap-6",
                  isDup && "marquee-dup",
                )}
                aria-hidden={isDup || undefined}
                inert={isDup}
              >
                {models.map((model, i) => (
                  <Link
                    key={`${model.model_name}-${i}`}
                    href={modelHref(model.model_name, model.vendor)}
                    prefetch={false}
                    tabIndex={isDup ? -1 : undefined}
                    className="hover:text-(--mx-accent) flex items-center gap-2.5 text-(--wm-text-secondary) transition-colors"
                  >
                    <VendorIcon
                      vendor={model.vendor}
                      size={16}
                      className="shrink-0"
                    />
                    <span className="text-[11px] font-medium tracking-wide uppercase">
                      {model.model_name}
                    </span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
          <div className="from-background pointer-events-none absolute inset-y-0 left-0 w-10 bg-linear-to-r to-transparent" />
          <div className="from-background pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l to-transparent" />
        </div>

        {Number.parseFloat(tps) > 0 && (
          <div className="text-muted-foreground shrink-0 font-mono text-xs font-medium">
            <span>{t("HOME.TICKER.TPS")}</span>:{" "}
            <span className="matrix-readout font-bold">{tps}</span>
          </div>
        )}
      </div>
    </div>
  );
}
