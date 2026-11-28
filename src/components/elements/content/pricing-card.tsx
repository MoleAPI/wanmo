"use client";

import { Icon } from "@/components/ui/icon";
import { InfoPopover } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

export type PricingFeature = {
  label: string;
  /** Caveat behind an info button, for a claim that would otherwise oversell. */
  note?: string;
};

type Props = {
  name: string;
  price: number;
  value: number;
  deliveryLabel?: string;
  resetNote?: string;
  features: PricingFeature[];
  popular?: boolean;
  cta: string;
  onSubscribe?: () => void;
  disabled?: boolean;
};

export function PricingCard(props: Props) {
  const t = useTranslations();

  return (
    <div
      className={cn(
        "matrix-hud-card group relative flex flex-col rounded-[2px] border p-6 transition-all",
        props.popular
          ? "border-(--mx-accent)/60 border-t-2 border-t-(--mx-accent)"
          : "border-border hover:border-(--mx-line-strong)",
      )}
    >
      {props.popular && (
        <div className="bg-card absolute -top-3.5 left-1/2 z-10 -translate-x-1/2 rounded-[2px] border border-(--mx-accent)/50 px-3 py-0.5">
          <span className="font-mono text-[10px] font-semibold tracking-[0.2em] text-(--mx-ink) uppercase">
            {t("PRICING.CARD.POPULAR")}
          </span>
        </div>
      )}

      <h2 className="text-muted-foreground font-mono text-[10px] tracking-widest uppercase">
        {props.name}
      </h2>

      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="text-foreground font-mono text-4xl font-bold tracking-tight tabular-nums">
          ${props.price}
        </span>
        <span className="text-muted-foreground font-mono text-xs">
          {t("PRICING.CARD.PER_MONTH")}
        </span>
      </div>

      <div className="mt-4 flex items-baseline gap-2.5 rounded-[2px] border border-emerald-500/30 bg-(--mx-soft) px-3 py-2">
        <span className="font-mono text-3xl font-bold tracking-tight text-(--mx-accent) tabular-nums">
          ${props.value}
        </span>
        <span className="font-mono text-[11px] leading-tight tracking-wide text-(--mx-ink) uppercase">
          {t("PRICING.CARD.VALUE_HERO")}
        </span>
      </div>

      <p className="text-(--wm-text-secondary) mt-3 font-sans text-xs leading-relaxed">
        {t("PRICING.CARD.VALUE_EXPLAIN", {
          paid: `$${props.price}`,
          credit: `$${props.value}`,
        })}
      </p>

      {props.deliveryLabel && (
        <p className="text-muted-foreground mt-1 font-mono text-[10px] tracking-wide">
          {props.deliveryLabel}
        </p>
      )}
      {props.resetNote && (
        <p className="mt-1 font-mono text-[10px] tracking-wide text-amber-700 dark:text-amber-400">
          {props.resetNote}
        </p>
      )}

      <div className="border-border mt-6 border-t pt-6">
        <ul className="space-y-3">
          {props.features.map((feature) => (
            <li
              key={feature.label}
              className="flex items-center gap-2.5 font-sans text-xs"
            >
              <Icon
                name="check"
                className="matrix-ink h-3.5 w-3.5 shrink-0"
              />
              <span className="text-foreground">{feature.label}</span>
              {feature.note ? <InfoPopover text={feature.note} /> : null}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto pt-6">
        <button
          type="button"
          onClick={props.onSubscribe}
          disabled={props.disabled}
          className={cn(
            "flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[2px] font-mono text-xs font-bold tracking-widest uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-50",
            props.popular ? "matrix-cta" : "matrix-cta-ghost",
          )}
        >
          {props.popular && <Icon name="zap" className="h-3.5 w-3.5" />}
          {props.cta}
        </button>
      </div>
    </div>
  );
}
