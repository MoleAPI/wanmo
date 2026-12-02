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
  /** ONE credit sentence ("$25 credit every week, $100 a month (2×)"). */
  credit?: PricingFigure;
  /** Billing rules shown as one readable line (no rollover, overflow, $0 failed). */
  rules: string[];
  /** Outcomes, not parameters. At most five bullets including the perk. */
  lines: string[];
  /** Rate-limit perk read from the plan row. */
  perk?: PricingFigure;
  popular?: boolean;
  bestValue?: boolean;
  cta: string;
  onSubscribe?: () => void;
  disabled?: boolean;
  talk?: { href: string; label: string };
};

const MAX_BULLETS = 5;

/** Subscription card, Design Charter §5.4: name, one price, one credit line,
 *  the billing rules, at most five outcome bullets and a full-width button. */
export function PricingCard(props: Props) {
  const t = useTranslations();
  const lines = props.lines.slice(0, MAX_BULLETS - (props.perk ? 1 : 0));

  return (
    <div
      id={props.anchorId}
      className={cn(
        "bg-card relative flex scroll-mt-24 flex-col rounded-lg p-6 sm:p-8",
        props.popular
          ? "border-2 border-(--mx-accent)"
          : "border-border border",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-foreground text-lg font-semibold">{props.name}</h3>
        {(props.popular || props.bestValue) && (
          <span className="rounded-sm bg-(--mx-soft) px-2 py-0.5 text-xs font-medium text-(--mx-ink)">
            {props.popular
              ? t("PRICING.CARD.POPULAR")
              : t("PRICING.CARD.BEST_VALUE")}
          </span>
        )}
      </div>

      <div className="mt-4 flex items-baseline gap-1">
        <span className="text-foreground text-4xl font-semibold tabular-nums sm:text-5xl">
          ${props.price}
        </span>
        <span className="text-muted-foreground text-base">
          {props.perLabel}
        </span>
      </div>

      {props.credit && (
        <p className="text-foreground mt-3 flex items-center gap-1 text-base">
          <span>{props.credit.label}</span>
          {props.credit.tooltip ? (
            <InfoPopover text={props.credit.tooltip} />
          ) : null}
        </p>
      )}
      {props.rules.length > 0 && (
        <p className="mt-1 text-sm text-(--wm-text-secondary)">
          {props.rules.join(" · ")}
        </p>
      )}

      <ul className="border-border mt-6 space-y-3 border-t pt-6">
        {lines.map((line) => (
          <li key={line} className="flex items-start gap-2 text-sm">
            <Icon
              name="check"
              className="mt-0.5 size-4 shrink-0 text-(--mx-accent)"
            />
            <span className="text-foreground">{line}</span>
          </li>
        ))}
        {props.perk && (
          <li className="flex items-start gap-2 text-sm">
            <Icon
              name="check"
              className="mt-0.5 size-4 shrink-0 text-(--mx-accent)"
            />
            <span className="text-foreground">{props.perk.label}</span>
            {props.perk.tooltip ? (
              <InfoPopover text={props.perk.tooltip} />
            ) : null}
          </li>
        )}
      </ul>

      <div className="mt-auto space-y-3 pt-8">
        <button
          type="button"
          onClick={props.onSubscribe}
          disabled={props.disabled}
          className={cn(
            "flex h-11 w-full cursor-pointer items-center justify-center rounded-md text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
            props.popular ? "matrix-cta" : "matrix-cta-ghost",
          )}
        >
          {props.cta}
        </button>
        {props.talk && (
          <a
            href={props.talk.href}
            className="matrix-link block text-center text-sm"
          >
            {props.talk.label}
          </a>
        )}
      </div>
    </div>
  );
}
