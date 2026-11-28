import { GetStartedLink } from "@/components/elements/brand/get-started-link";
import { Link } from "@/i18n/navigation";

import { getTranslations } from "next-intl/server";
import { Icon } from "@/components/ui/icon";
import { env } from "@/lib/config/env";

export async function CtaSection() {
  const t = await getTranslations();

  return (
    <section className="matrix-rule relative py-16 lg:py-24">
      <div className="mx-auto max-w-360 px-6 text-center">
        <div className="matrix-hud-card matrix-outro space-y-8 px-5 py-12 sm:px-10 lg:py-20">
          <div
            aria-hidden
            className="matrix-ink flex items-center justify-center gap-2 font-mono text-xs tracking-widest"
          >
            {`${env.appName.toLowerCase()}@matrix:~$`}
            <span className="matrix-caret" />
          </div>
          <h2 className="text-4xl font-bold tracking-tighter md:text-5xl">
            {t("HOME.CTA.TITLE_1")}{" "}
            <span className="matrix-accent">{t("HOME.CTA.TITLE_2")}</span>
            {t("HOME.CTA.TITLE_END")}
          </h2>
          <p className="text-muted-foreground mx-auto max-w-xl font-mono text-sm">
            {t("HOME.CTA.SUBTITLE")}
          </p>
          <div className="flex flex-col items-center justify-center gap-4 pt-4 font-mono text-xs sm:flex-row">
            <GetStartedLink
              className="matrix-cta flex h-12 w-full items-center justify-center gap-2 px-10 font-bold tracking-widest uppercase sm:w-auto"
              translationKey="HOME.CTA.PRIMARY"
            />
            <Link
              href="/chat"
              className="matrix-cta-ghost flex h-12 w-full items-center justify-center gap-2 px-10 font-bold tracking-widest uppercase sm:w-auto"
            >
              <Icon name="message-circle" className="h-3.5 w-3.5" />
              {t("HOME.CTA.CHAT")}
            </Link>
            <Link
              href="/docs/integrations"
              className="matrix-cta-ghost group flex h-12 w-full items-center justify-center gap-2 px-10 font-bold tracking-widest uppercase sm:w-auto"
            >
              {t("HOME.CTA.SECONDARY")}
              <Icon
                name="chevron-right"
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
              />
            </Link>
            {env.discordUrl && (
              <a
                href={env.discordUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="matrix-cta-ghost flex h-12 w-full items-center justify-center gap-2 px-10 font-bold tracking-widest uppercase sm:w-auto"
              >
                <Icon name="brand-discord" className="h-3.5 w-3.5" />
                {t("HOME.CTA.DISCORD")}
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
