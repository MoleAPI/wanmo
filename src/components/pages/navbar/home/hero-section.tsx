import { GetStartedLink } from "@/components/elements/brand/get-started-link";
import { HeroClientStrip } from "@/components/pages/navbar/home/hero-client-strip";
import { HeroStatsGrid } from "@/components/pages/navbar/home/hero-stats-grid";
import { HeroSubtitle } from "@/components/pages/navbar/home/hero-subtitle";
import { HeroValueStrip } from "@/components/pages/navbar/home/hero-value-strip";
import { QuickConnectCard } from "@/components/pages/navbar/home/quick-connect-card";
import { StatsPanel } from "@/components/pages/navbar/home/stats-panel";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";

/** Charter 4.3/4.5: both CTA buttons are 48px, full width stacked on mobile
 *  with the primary on top, side by side from `sm`. */
const HERO_CTA_CLASS =
  "inline-flex h-12 w-full items-center justify-center gap-2 px-6 text-base font-semibold sm:w-auto";

export async function HeroSection() {
  const t = await getTranslations();

  return (
    <section className="relative z-10 mx-auto max-w-[1200px] overflow-x-clip px-5 pt-12 pb-12 lg:px-10 lg:pt-20 lg:pb-16">
      {/* Charter 4 + spec v2.3: left 7fr (H1, subtitle with the product
          slot, the one-line tagline, two CTAs, three counts), right 5fr (live
          card, then Quick Connect), right column centred. The floating client
          band runs full width under both. One column on mobile, so the DOM
          order is the 375px stack order. */}
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
        <div className="hero-copy min-w-0 text-left">
          <h1 className="font-display text-foreground text-4xl font-semibold tracking-tight md:text-5xl md:leading-[1.05] lg:text-6xl">
            <span className="block">{t("HOME.HERO.TITLE_LINE1")}</span>
            <span className="hero-accent block">
              {t("HOME.HERO.TITLE_END")}
            </span>
          </h1>

          <HeroSubtitle />

          <HeroValueStrip />

          {/* Spec v2.3 §6.7: primary Get API key, secondary Explore models,
              then Playground as a light text link, never a third button. */}
          <div className="mt-8 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:items-center">
            <GetStartedLink
              ctaLocation="hero"
              className={`matrix-cta ${HERO_CTA_CLASS}`}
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
              className="matrix-link inline-flex h-11 items-center justify-center gap-1.5 px-2 text-base font-medium sm:justify-start"
            >
              {t("HOME.HERO.CTA_WORKSPACE")}
            </Link>
          </div>

          <HeroStatsGrid />
        </div>

        <div className="min-w-0 space-y-3">
          <StatsPanel />
          <QuickConnectCard />
        </div>
      </div>

      <div className="mt-10 lg:mt-14">
        <HeroClientStrip />
      </div>
    </section>
  );
}
