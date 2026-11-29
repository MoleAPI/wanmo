import { GetStartedLink } from "@/components/elements/brand/get-started-link";
import { ScrambleRotate } from "@/components/elements/fx/scramble-rotate";
import { HeroStatsGrid } from "@/components/pages/navbar/home/hero-stats-grid";
import { HeroSubtitle } from "@/components/pages/navbar/home/hero-subtitle";
import { StatsPanel } from "@/components/pages/navbar/home/stats-panel";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";

export async function HeroSection() {
  const t = await getTranslations();
  const titleEnd = t("HOME.HERO.TITLE_END");

  return (
    <section className="relative z-10 mx-auto max-w-[1280px] px-4 pt-20 pb-6 sm:px-6 lg:px-8 lg:pt-24 lg:pb-8">
      <div className="grid items-center gap-6 lg:grid-cols-12 lg:gap-10">
        <div className="space-y-5 text-left lg:col-span-7">
          <div className="space-y-3.5">
            <Link
              href="/status"
              className="matrix-badge inline-flex items-center gap-2 border px-2.5 py-1 font-mono text-[10px] font-medium tracking-[0.14em] uppercase transition-colors hover:border-(--mx-accent)"
            >
              <span className="matrix-pulse" />
              <span>{t("HOME.HERO.BADGE")}</span>
            </Link>

            <h1 className="font-display text-foreground text-3xl leading-[1.14] font-bold tracking-[-0.015em] sm:text-4xl lg:text-[2.75rem] xl:text-[3rem]">
              <span className="block">{t("HOME.HERO.TITLE_LINE1")}</span>
              <span className="mt-1 inline-flex min-h-[1.15em] flex-wrap items-baseline">
                <ScrambleRotate
                  words={t("HOME.HERO.TITLE_ROTATE")
                    .split(",")
                    .map((w) => w.trim())
                    .filter((w) => w.length > 0)}
                  intervalMs={3200}
                  className="matrix-decode"
                />
                {titleEnd ? (
                  <span className="matrix-ink">{titleEnd}</span>
                ) : null}
              </span>
            </h1>

            <HeroSubtitle />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-0.5 font-mono text-xs">
            <GetStartedLink
              ctaLocation="hero"
              className="matrix-cta inline-flex h-10 items-center justify-center gap-2 px-5 font-bold tracking-[0.12em] uppercase"
              icon={<Icon name="zap" className="h-3.5 w-3.5" />}
            />
            <Link
              href="/pricing"
              className="matrix-cta-ghost group inline-flex h-10 items-center justify-center gap-2 px-5 font-bold tracking-[0.12em] uppercase"
            >
              <span>{t("HOME.HERO.CTA_SECONDARY")}</span>
              <Icon
                name="chevron-right"
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              />
            </Link>
            <Link
              href="/chat"
              className="matrix-link inline-flex h-10 items-center gap-1.5 px-2 font-medium"
            >
              <Icon name="message-circle" className="h-3.5 w-3.5" />
              <span>{t("HOME.HERO.CTA_WORKSPACE")}</span>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5">
          <StatsPanel />
        </div>
      </div>

      <div className="mt-6 lg:mt-7">
        <HeroStatsGrid />
      </div>
    </section>
  );
}
