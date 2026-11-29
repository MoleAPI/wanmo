"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import {
  usePricingBrowseQuery,
  usePricingVendorsQuery,
} from "@/hooks/models/pricing-hook";
import { useLiveStats } from "@/hooks/ui/use-live-stats";
import { Link } from "@/i18n/navigation";
import { compactUnitPrice } from "@/lib/api/model-modality";
import { cn } from "@/lib/utils";
import { modelHref } from "@/lib/utils/base";
import { useTranslations } from "next-intl";

type Props = {
  className?: string;
};

/**
 * Home live strip: every chat model scrolls past with its 16px vendor icon,
 * its id and an explicit unit price (`compactUnitPrice`, never a bare "$0.26").
 * Prices join from the browse catalog the home page already prefetches; a
 * model without a priced catalog row is left out rather than shown unpriced.
 * 56px tall; hover pauses and reduced motion stops it (globals.css
 * `.marquee-row`).
 */
export function ModelTicker(props: Props) {
  const t = useTranslations();
  const data = usePricingVendorsQuery().data;
  const browse = usePricingBrowseQuery().data;
  const tps = useLiveStats().tps;
  const prices = new Map(
    (browse?.models ?? []).map((m) => [m.model_name, compactUnitPrice(m)]),
  );
  const models = (data?.model_vendors ?? []).flatMap((m) => {
    const price = m.chat ? prices.get(m.model_name) : undefined;
    return price && price !== "-" ? [{ ...m, price }] : [];
  });

  if (models.length === 0) return null;

  return (
    <div
      className={cn(
        "border-border bg-background matrix-surface relative z-10 hidden h-14 items-center border-t md:flex",
        props.className,
      )}
    >
      <div className="mx-auto flex w-full max-w-[1200px] items-center gap-6 px-5 lg:px-10">
        <div className="text-foreground flex shrink-0 items-center gap-2 text-sm font-medium">
          <span
            aria-hidden
            className="size-1.5 shrink-0 rounded-full bg-(--mx-accent)"
          />
          <span>{t("HOME.TICKER.LIVE_INFERENCE")}</span>
        </div>

        <div className="marquee-row relative flex-1 overflow-hidden">
          <div className="animate-marquee flex w-max gap-6 font-mono text-sm whitespace-nowrap">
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
                    className="flex items-center gap-2.5 text-(--wm-text-secondary) transition-colors hover:text-(--mx-accent)"
                  >
                    <VendorIcon
                      vendor={model.vendor}
                      size={16}
                      className="shrink-0"
                    />
                    <span>{model.model_name}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {model.price}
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
          <div className="text-muted-foreground shrink-0 text-sm">
            <span>{t("HOME.TICKER.TPS")}</span>:{" "}
            <span className="text-foreground font-mono font-semibold tabular-nums">
              {tps}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
