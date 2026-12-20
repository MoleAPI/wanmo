import { GetStartedButton } from "@/components/elements/brand/get-started-link";
import { GuideDirectory } from "./guide-directory";
import { GuideIcon } from "./guide-icon";
import {
  CATEGORY_DESCRIPTIONS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  SETUP_GUIDES,
  setupGuidesByCategory,
} from "@/components/pages/docs/setup-guides";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import NextLink from "next/link";
import { getTranslations } from "next-intl/server";

export async function DocsIndexContent() {
  const t = await getTranslations();
  const byCategory = setupGuidesByCategory();
  const orderedCategories = CATEGORY_ORDER.filter(
    (category) => byCategory[category].length > 0,
  );

  return (
    <GuideDirectory
      tocTitle={t("DOCS.TOC_TITLE")}
      searchLabel={t("DOCS_INDEX.PATHS_TITLE")}
      fallbackTitle={t("DOCS_INDEX.FALLBACK_TITLE")}
      startTitle={t("DOCS_INDEX.CTA_TITLE")}
      heading={
        <>
          <h1 className="text-3xl font-semibold tracking-tight">
            {t("DOCS_INDEX.TITLE")}
          </h1>
          <p className="text-muted-foreground mt-2 mb-5">
            {t("DOCS_INDEX.SUBTITLE", {
              ...APP_VALUES,
              count: SETUP_GUIDES.length,
            })}
          </p>
        </>
      }
      groups={orderedCategories.map((category) => ({
        id: category,
        title: t(CATEGORY_LABELS[category], APP_VALUES),
        description: t(CATEGORY_DESCRIPTIONS[category]),
        guides: byCategory[category].map((guide) => ({
          slug: guide.slug,
          name: t(guide.badgeKey, APP_VALUES),
          link: (
            <Link
              href={guide.href}
              id={guide.slug}
              className="border-border hover:border-primary/50 hover:bg-muted group flex h-full items-center gap-3 rounded-lg border p-4 transition-colors"
            >
              <span className="shrink-0">
                <GuideIcon
                  iconKey={guide.iconKey}
                  logoSrc={guide.logoSrc}
                  logoBg={guide.logoBg}
                  logoMono={guide.logoMono}
                  accentClass={guide.color.accent}
                  size={24}
                />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold">
                  {t(guide.badgeKey, APP_VALUES)}
                </h3>
                <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
                  {t(guide.subtitleKey, APP_VALUES)}
                </p>
              </div>
              <Icon
                name="arrow-right"
                className="text-muted-foreground group-hover:text-primary size-4 shrink-0"
              />
            </Link>
          ),
        })),
      }))}
    >
      <section id="fallback" className="border-border mt-20 border-t pt-12">
        <h2 className="text-muted-foreground mb-1 font-mono text-xs tracking-widest uppercase">
          {t("DOCS_INDEX.FALLBACK_EYEBROW")}
        </h2>
        <p className="text-2xl font-semibold">
          {t("DOCS_INDEX.FALLBACK_TITLE")}
        </p>
        <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
          {t("DOCS_INDEX.FALLBACK_DESC", APP_VALUES)}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            nativeButton={false}
            variant="outline"
            render={<Link href="/models" />}
          >
            {t("DOCS_INDEX.FALLBACK_MODELS")}
          </Button>
          {env.discordUrl ? (
            <Button
              nativeButton={false}
              variant="outline"
              render={
                <NextLink
                  href={env.discordUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              {t("DOCS_INDEX.FALLBACK_DISCORD")}
            </Button>
          ) : null}
        </div>
      </section>

      <section className="border-border mt-20 border-t pt-12 text-center">
        <h2 className="text-2xl font-semibold" id="get-started">
          {t("DOCS_INDEX.CTA_TITLE")}
        </h2>
        <p className="text-muted-foreground mt-2">
          {t("DOCS_INDEX.CTA_DESC", APP_VALUES)}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <GetStartedButton
            translationKey="DOCS_INDEX.CTA_SIGNUP"
            authedTranslationKey="DOCS_INDEX.CTA_DASHBOARD"
          />
          <Button
            nativeButton={false}
            variant="outline"
            render={<Link href="/models" />}
          >
            {t("DOCS_INDEX.CTA_MODELS")}
          </Button>
        </div>
      </section>
    </GuideDirectory>
  );
}
