import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { fill } from "@/lib/alternatives/fill";
import {
  ALTERNATIVES_CHECKED_AT,
  type AlternativeContent,
} from "@/lib/alternatives/types";
import type { AlternativeUi } from "@/lib/alternatives/ui";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { CheckedBadge, CTA, CTA_GHOST, Pill, WRAP } from "./shared";

/**
 * C01. Breadcrumb, disclosure and check date, the page's only h1, scope
 * chips and two anchors. The migration diff (C02) sits beside it at 5:7.
 */
export function AlternativeHero(props: {
  content: AlternativeContent;
  ui: AlternativeUi;
  /** C02, rendered in the wider right column. */
  diff: ReactNode;
}) {
  const { content, ui } = props;
  return (
    <section
      id="overview"
      className={cn(WRAP, "scroll-mt-20 pt-24 pb-14 sm:pt-28 lg:pb-20")}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <nav aria-label="Breadcrumb">
          <ol className="text-muted-foreground flex items-center gap-2 text-sm">
            <li>
              <Link href="/" className="matrix-link">
                {ui.home}
              </Link>
            </li>
            <li aria-hidden>
              <Icon name="chevron-right" className="size-3.5" />
            </li>
            <li aria-current="page" className="text-foreground">
              {content.breadcrumb}
            </li>
          </ol>
        </nav>
        <Pill tone="accent" icon="shield-check">
          {ui.disclosure}
        </Pill>
        <CheckedBadge
          date={ALTERNATIVES_CHECKED_AT}
          label={fill(ui.checked, { date: ALTERNATIVES_CHECKED_AT })}
        />
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-5">
          <h1 className="font-display text-foreground text-4xl leading-tight font-bold tracking-tight">
            {content.h1}
          </h1>
          <p className="mt-5 text-base text-(--wm-text-secondary) md:text-lg">
            {content.lead}
          </p>
          <ul className="mt-6 flex flex-wrap gap-2">
            {content.scope.map((chip) => (
              <li key={chip.text}>
                <Pill icon={chip.icon} className="px-2.5 py-1 text-sm">
                  {chip.text}
                </Pill>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href="#migrate" className={CTA}>
              {ui.ctaMigrate}
              <Icon name="arrow-right" className="size-4" aria-hidden />
            </a>
            <a href="#pricing" className={CTA_GHOST}>
              {ui.ctaPricing}
            </a>
          </div>
        </div>
        <div className="min-w-0 lg:col-span-7">{props.diff}</div>
      </div>
    </section>
  );
}
