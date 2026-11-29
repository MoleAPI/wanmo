import { GetStartedLink } from "@/components/elements/brand/get-started-link";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { getTranslations } from "next-intl/server";

export async function CtaSection() {
  const t = await getTranslations();

  return (
    <section className="matrix-rule relative z-10 py-12 lg:py-16">
      <div className="mx-auto max-w-[1280px] px-4 text-center sm:px-6 lg:px-8">
        <div className="matrix-hud-card matrix-outro space-y-5 px-5 py-10 sm:px-10 lg:py-12">
          <div
            aria-hidden
            className="matrix-ink flex items-center justify-center gap-2 font-mono text-xs tracking-widest"
          >
            {`${env.appName.toLowerCase()}@matrix:~$ init --key --protocol=all`}
            <span className="matrix-caret" />
          </div>
          <h2 className="font-display text-foreground text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            {t("HOME.CTA.TITLE_1", APP_VALUES)}{" "}
            <span className="matrix-accent">
              {t("HOME.CTA.TITLE_2", APP_VALUES)}
            </span>
            {t("HOME.CTA.TITLE_END")}
          </h2>
          <p className="mx-auto max-w-xl font-sans text-sm leading-relaxed text-(--wm-text-secondary) sm:text-base">
            {t("HOME.CTA.SUBTITLE")}
          </p>
          <div className="flex flex-col items-center justify-center gap-3 pt-2 font-mono text-xs sm:flex-row">
            <GetStartedLink
              ctaLocation="footer"
              className="matrix-cta flex h-12 w-full items-center justify-center gap-2 px-9 font-bold tracking-[0.14em] uppercase sm:w-auto"
              translationKey="HOME.CTA.PRIMARY"
              icon={<Icon name="zap" className="h-3.5 w-3.5" />}
            />
            <Link
              href="/pricing"
              className="matrix-cta-ghost group flex h-12 w-full items-center justify-center gap-2 px-9 font-bold tracking-[0.14em] uppercase sm:w-auto"
            >
              <span>{t("HOME.CTA.PRICING")}</span>
              <Icon
                name="chevron-right"
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
              />
            </Link>
          </div>
          <p className="text-muted-foreground font-mono text-[11px]">
            {t("HOME.CTA.FOOTNOTE")}
          </p>
        </div>
      </div>
    </section>
  );
}
