import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";
import { categoryPaths } from "./featured-clients";

/** Compact heading plus the four client category paths. The per-client
 *  icons live in the hero strip, so no icon wall here. */
export async function IntegrationBanner() {
  const t = await getTranslations();
  const paths = categoryPaths();

  return (
    <section className="matrix-rule relative z-10 py-10 lg:py-14">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <span className="matrix-kicker font-mono text-[11px] font-medium tracking-[0.18em] uppercase">
              {t("DOCS_INDEX.PATHS_TITLE")}
            </span>
            <h2 className="font-display text-foreground text-2xl leading-[1.15] font-bold tracking-tight sm:text-3xl">
              {t("HOME.INTEGRATION.PICK_TITLE", APP_VALUES)}
            </h2>
            <p className="font-sans text-sm leading-relaxed text-(--wm-text-secondary)">
              {t("HOME.INTEGRATION.PICK_DESC", APP_VALUES)}
            </p>
          </div>
          <Link
            href="/docs/integrations"
            className="matrix-link inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-semibold"
          >
            <span>{t("HOME.CLIENTS.VIEW_ALL")}</span>
            <Icon name="arrow-right" className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {paths.map((path) => (
            <Link
              key={path.category}
              href={{
                pathname: "/docs/integrations",
                hash: `category-${path.category}`,
              }}
              className="matrix-hud-card matrix-hover group flex flex-col gap-3 p-5"
            >
              <div className="flex items-center gap-3">
                <span className="border-primary/30 bg-primary/10 flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border">
                  <Icon name={path.icon} className="matrix-ink h-4 w-4" />
                </span>
                <h3 className="font-display text-foreground text-base leading-tight font-bold">
                  {t(path.titleKey, APP_VALUES)}
                </h3>
              </div>
              <p className="font-sans text-xs leading-relaxed text-(--wm-text-secondary) sm:text-sm">
                {t(path.descKey, APP_VALUES)}
              </p>
              <div className="mt-auto flex items-center gap-1.5 pt-1 font-mono text-xs">
                <span className="matrix-ink font-medium">
                  {t("HOME.INTEGRATION.VIEW_GUIDE")}
                </span>
                <Icon
                  name="arrow-right"
                  className="matrix-ink h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
