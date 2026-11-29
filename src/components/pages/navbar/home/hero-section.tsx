import { GetStartedLink } from "@/components/elements/brand/get-started-link";
import { HeroClientMarquee } from "@/components/pages/navbar/home/hero-client-marquee";
import { HeroProductRotator } from "@/components/pages/navbar/home/hero-product-rotator";
import { HeroStatsGrid } from "@/components/pages/navbar/home/hero-stats-grid";
import { HeroSubtitle } from "@/components/pages/navbar/home/hero-subtitle";
import { HeroValueStrip } from "@/components/pages/navbar/home/hero-value-strip";
import { QuickConnectCard } from "@/components/pages/navbar/home/quick-connect-card";
import { StatsPanel } from "@/components/pages/navbar/home/stats-panel";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";

export async function HeroSection() {
  const t = await getTranslations();

  return (
    <section className="relative z-10 mx-auto max-w-[1280px] px-4 pt-20 pb-6 sm:px-6 lg:px-8 lg:pt-24 lg:pb-8">
      {/* Left: H1, one sentence, exactly two CTAs, the product line, the
          three-anchor value strip and compact counts. Right: live telemetry,
          Quick Connect and the client strip. Plans live on /pricing only. */}
      <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="space-y-6 text-left lg:col-span-7">
          <div className="space-y-4">
            <h1 className="font-display text-foreground text-4xl leading-[1.08] font-bold tracking-[-0.02em] sm:text-5xl lg:text-[3.25rem] xl:text-[3.5rem]">
              <span className="block">{t("HOME.HERO.TITLE_LINE1")}</span>
              <span className="matrix-decode mt-1 block">
                {t("HOME.HERO.TITLE_END")}
              </span>
            </h1>

            <HeroSubtitle />
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
              <GetStartedLink
                ctaLocation="hero"
                className="matrix-cta inline-flex h-10 items-center justify-center gap-2 px-5 font-bold tracking-[0.12em] uppercase"
                icon={<Icon name="zap" className="h-3.5 w-3.5" />}
              />
              <Link
                href="/chat"
                className="matrix-cta-ghost group inline-flex h-10 items-center justify-center gap-2 px-5 font-bold tracking-[0.12em] uppercase"
              >
                <span>{t("HOME.HERO.CTA_WORKSPACE")}</span>
                <Icon
                  name="chevron-right"
                  className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                />
              </Link>
            </div>
            <HeroProductRotator />
          </div>

          <HeroValueStrip />

          <HeroStatsGrid />
        </div>

        <div className="space-y-3 lg:col-span-5">
          <StatsPanel />
          <QuickConnectCard />
          <HeroClientMarquee />
        </div>
      </div>
    </section>
  );
}
