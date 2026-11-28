import { GetStartedLink } from "@/components/elements/brand/get-started-link";
import { CopyButton } from "@/components/elements/code/copy-button";
import { ScrambleRotate } from "@/components/elements/fx/scramble-rotate";
import { HeroSubtitle } from "@/components/pages/navbar/home/hero-subtitle";
import { HeroTerminalPreview } from "@/components/pages/navbar/home/hero-terminal-preview";
import { TrustStrip } from "@/components/pages/navbar/home/trust-strip";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { env } from "@/lib/config/env";
import { getTranslations } from "next-intl/server";

export async function HeroSection() {
  const t = await getTranslations();
  const baseUrl = `${env.apiUrl}/v1`;

  return (
    <section className="relative z-10 mx-auto max-w-[1280px] px-4 pt-24 pb-12 sm:px-6 lg:px-8 lg:pt-30 lg:pb-16">
      <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="space-y-6 text-center lg:col-span-7 lg:text-left">
          <div className="space-y-4">
            <Link
              href="/status"
              className="matrix-badge inline-flex items-center gap-2.5 border px-3 py-1 font-mono text-[10px] font-medium tracking-[0.16em] uppercase transition-colors hover:border-(--mx-accent)"
            >
              <span className="matrix-pulse" />
              <span>{t("HOME.HERO.BADGE")}</span>
            </Link>

            <p className="matrix-kicker font-mono text-xs tracking-[0.1em] uppercase">
              {t("HOME.HERO.SEO_HEADING")}
            </p>

            <h1 className="font-display text-[2.25rem] leading-[1.08] font-bold tracking-tight text-foreground sm:text-5xl lg:text-[3.6rem]">
              <span className="block">{t("HOME.HERO.TITLE_LINE1")}</span>
              <span className="mt-1 inline-flex min-h-[1.15em] items-baseline">
                <ScrambleRotate
                  words={t("HOME.HERO.TITLE_ROTATE")
                    .split(",")
                    .map((w) => w.trim())
                    .filter((w) => w.length > 0)}
                  className="matrix-decode font-mono tracking-wider"
                />
                <span className="matrix-ink">{t("HOME.HERO.TITLE_END")}</span>
              </span>
            </h1>

            <HeroSubtitle />
          </div>

          <div className="flex flex-col items-center gap-3 font-mono text-xs sm:flex-row lg:justify-start">
            <GetStartedLink
              className="matrix-cta flex h-11 w-full items-center justify-center gap-2 px-7 font-bold tracking-[0.14em] uppercase sm:w-auto"
              icon={<Icon name="zap" className="h-3.5 w-3.5" />}
            />
            <Link
              href="/models"
              className="matrix-cta-ghost group flex h-11 w-full items-center justify-center gap-2 px-7 font-bold tracking-[0.14em] uppercase sm:w-auto"
            >
              {t("HOME.HERO.CTA_SECONDARY")}
              <Icon
                name="chevron-right"
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
              />
            </Link>
          </div>

          <div className="mx-auto max-w-lg space-y-1.5 lg:mx-0">
            <div className="border-border bg-card/95 flex items-center justify-between gap-3 rounded-[2px] border px-3.5 py-2 font-mono text-xs">
              <span className="shrink-0 text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                {t("HOME.HERO.ENDPOINT_LABEL")}
              </span>
              <code className="truncate text-foreground">{baseUrl}</code>
              <CopyButton
                text={baseUrl}
                className="text-muted-foreground hover:text-(--mx-accent) flex size-7 shrink-0 items-center justify-center rounded-[2px] transition-colors"
              />
            </div>
            <p className="font-mono text-[11px] text-muted-foreground">
              {t("HOME.HERO.ENDPOINT_HINT")}
            </p>
          </div>
        </div>

        <div className="lg:col-span-5">
          <HeroTerminalPreview />
        </div>
      </div>

      <TrustStrip />
    </section>
  );
}
