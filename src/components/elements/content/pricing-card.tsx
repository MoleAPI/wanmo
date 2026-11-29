"use client";

import { Icon } from "@/components/ui/icon";
import { InfoPopover } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

/** A computed figure with the formula behind an info button. */
export type PricingFigure = { label: string; tooltip?: string };

type Props = {
  /** Anchor target for `/pricing#plan-{tier}`; omitted for an unmapped row. */
  anchorId?: string;
  name: string;
  price: number;
  perLabel: string;
  credit?: PricingFigure;
  equivalence?: PricingFigure;
  outcome?: string;
  /** At most four, outcomes not parameters. */
  lines: string[];
  foot?: { refill?: string; rollover?: string; overflow?: string };
  /** Rate-limit perk read from the plan row. */
  perk?: PricingFigure;
  popular?: boolean;
  cta: string;
  onSubscribe?: () => void;
  disabled?: boolean;
  talk?: { href: string; label: string };
};

export function PricingCard(props: Props) {
  const t = useTranslations();
  const foot = props.foot;

  return (
    <div
      id={props.anchorId}
      className={cn(
        "matrix-hud-card group relative flex scroll-mt-24 flex-col rounded-[2px] border p-5 transition-all",
        props.popular
          ? "border-t-2 border-(--mx-accent)/60 border-t-(--mx-accent)"
          : "border-border hover:border-(--mx-line-strong)",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-muted-foreground font-mono text-[11px] tracking-widest uppercase">
          {props.name}
        </h2>
        {props.popular && (
          <span className="rounded-[2px] border border-(--mx-accent)/50 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-(--mx-ink) uppercase">
            {t("PRICING.CARD.POPULAR")}
          </span>
        )}
      </div>

      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="text-foreground font-mono text-4xl font-bold tracking-tight tabular-nums">
          ${props.price}
        </span>
        <span className="text-muted-foreground font-mono text-xs">
          {props.perLabel}
        </span>
      </div>

      {props.credit && (
        <p className="mt-2 flex items-center gap-1 font-mono text-sm font-semibold text-(--mx-accent)">
          <span>{props.credit.label}</span>
          {props.credit.tooltip ? (
            <InfoPopover text={props.credit.tooltip} />
          ) : null}
        </p>
      )}
      {props.equivalence && (
        <p className="text-muted-foreground mt-0.5 flex items-center gap-1 font-mono text-[11px]">
          <span className="truncate">{props.equivalence.label}</span>
          {props.equivalence.tooltip ? (
            <InfoPopover text={props.equivalence.tooltip} />
          ) : null}
        </p>
      )}

      <div className="border-border mt-4 border-t pt-4">
        {props.outcome && (
          <p className="text-foreground mb-3 font-sans text-sm font-semibold">
            {props.outcome}
          </p>
        )}
        <ul className="space-y-2">
          {props.lines.slice(0, 4).map((line) => (
            <li
              key={line}
              className="flex items-start gap-2 font-sans text-xs leading-snug"
            >
              <Icon
                name="check"
                className="matrix-ink mt-0.5 h-3.5 w-3.5 shrink-0"
              />
              <span className="text-foreground">{line}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto space-y-2 pt-5">
        <button
          type="button"
          onClick={props.onSubscribe}
          disabled={props.disabled}
          className={cn(
            "flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[2px] font-mono text-xs font-bold tracking-widest uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-50",
            props.popular ? "matrix-cta" : "matrix-cta-ghost",
          )}
        >
          {props.popular && <Icon name="zap" className="h-3.5 w-3.5" />}
          {props.cta}
        </button>
        {props.talk && (
          <a
            href={props.talk.href}
            className="matrix-link block text-center font-mono text-[11px]"
          >
            {props.talk.label}
          </a>
        )}
        {foot && (foot.refill || foot.rollover || foot.overflow) && (
          <p className="text-muted-foreground font-mono text-[10px] leading-relaxed">
            {[
              foot.refill,
              foot.rollover ? (
                <span key="rollover" className="text-(--wm-warn)">
                  {foot.rollover}
                </span>
              ) : null,
              foot.overflow,
            ]
              .filter(Boolean)
              .map((part, i) => (
                <span key={i}>
                  {i > 0 ? " · " : null}
                  {part}
                </span>
              ))}
          </p>
        )}
        {props.perk && (
          <p className="text-muted-foreground flex items-center gap-1 font-mono text-[10px]">
            <span>{props.perk.label}</span>
            {props.perk.tooltip ? (
              <InfoPopover text={props.perk.tooltip} />
            ) : null}
          </p>
        )}
      </div>
    </div>
  );
}
