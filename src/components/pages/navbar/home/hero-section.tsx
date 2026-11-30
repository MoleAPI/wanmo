import { SilkBackdrop } from "@/components/elements/fx/silk-backdrop";
import { GetStartedLink } from "@/components/elements/brand/get-started-link";
import { rotateWords } from "@/components/elements/fx/rotate-words";
import { ScrambleRotate } from "@/components/elements/fx/scramble-rotate";
import { CallReceiptPrinter } from "@/components/pages/navbar/home/call-receipt-printer";
import { HeroClientStrip } from "@/components/pages/navbar/home/hero-client-strip";
import { HeroStatsGrid } from "@/components/pages/navbar/home/hero-stats-grid";
import { HeroSubtitle } from "@/components/pages/navbar/home/hero-subtitle";
import { HeroValueStrip } from "@/components/pages/navbar/home/hero-value-strip";
import { StatsPanel } from "@/components/pages/navbar/home/stats-panel";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";

/** Spec v2.4 §3: all three hero CTAs are 48px with square corners
 *  (`--radius`), full width stacked on mobile with the primary on top, side
 *  by side from `sm` (wrapping in long locales). */
const HERO_CTA_CLASS =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-(--radius) px-6 text-base font-semibold whitespace-nowrap sm:w-auto";

export async function HeroSection() {
  const t = await getTranslations();
  const rotate = rotateWords(t("HOME.HERO.TITLE_ROTATE"));

  return (
    <section className="relative z-10 mx-auto max-w-[1200px] overflow-x-clip px-5 pt-24 pb-12 sm:pt-28 lg:px-10 lg:pt-32 lg:pb-16 xl:pt-36">
      <SilkBackdrop />
      <div className="relative">
        {/* Spec v2.4: left 7fr (the two-line display H1 with its rotating
          second line, subtitle with the product slot, the one-line tagline,
          three CTAs, three counts), right 5fr (the live card with the receipt
          printer docked under it). v2.5 item 1: the right column is
          top-aligned (lg:items-start), so the card's top edge sits level with
          the top of the H1 instead of floating centred. The two-row client
          band runs full width under both. One column on mobile, so the DOM
          order is the 375px stack order. */}
        <div className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-16">
          <div className="hero-copy min-w-0 text-left">
            <h1 className="font-display text-foreground text-4xl leading-[1.08] font-bold tracking-tight sm:text-5xl md:text-6xl xl:text-7xl">
              <span className="block">{t("HOME.HERO.TITLE_LINE1")}</span>
              {/* Fixed line box: a word switch never moves the subtitle. */}
              <span className="hero-accent block min-h-[1.15em]">
                <ScrambleRotate words={rotate} />
              </span>
            </h1>

            <HeroSubtitle />

            <HeroValueStrip />

            {/* Spec v2.4 §3, v2.5 item 2: Get Started (solid), Explore
              models (outline) and Playground (outline with the chat icon),
              three equal buttons. */}
            <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:flex sm:flex-wrap sm:items-center">
              <GetStartedLink
                ctaLocation="hero"
                className={`matrix-cta col-span-2 ${HERO_CTA_CLASS}`}
                icon={<Icon name="arrow-right" className="order-last size-4" />}
              />
              <Link
                href="/models"
                className={`matrix-cta-ghost ${HERO_CTA_CLASS}`}
              >
                {t("HOME.HERO.CTA_MODELS")}
              </Link>
              <Link
                href="/chat"
                className={`matrix-cta-ghost ${HERO_CTA_CLASS}`}
              >
                <Icon name="message-circle" className="size-4" />
                {t("HOME.HERO.CTA_WORKSPACE")}
              </Link>
            </div>

            <HeroStatsGrid />
          </div>

          {/* The live card, then the receipt printer docked to its foot. */}
          <div className="min-w-0">
            <StatsPanel />
            <CallReceiptPrinter />
          </div>
        </div>

        <div className="mt-10 lg:mt-14">
          <HeroClientStrip />
        </div>
      </div>
    </section>
  );
}
