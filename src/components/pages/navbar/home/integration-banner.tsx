import { tintClass } from "@/components/elements/brand/tint";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { getRequestSiteOrigin } from "@/lib/config/request-origin";
import { cn } from "@/lib/utils";
import { getTranslations } from "next-intl/server";
import { categoryPaths } from "./featured-clients";
import { QuickConnectCard } from "./quick-connect-card";

/**
 * Spec v2.4 §6: a short heading, the four client category paths, each in its
 * own colour (icon tile, hairline and top bar from the `--wm-cat-*` tokens),
 * and Quick Connect (the one prompt you paste into your agent) directly under
 * them. The per-client icons live in the hero band, so no icon wall here.
 */
export async function IntegrationBanner({
  pricing = false,
}: { pricing?: boolean } = {}) {
  const t = await getTranslations();
  const paths = categoryPaths();
  // The prompt's llms.txt link follows the host being served (v2.5 item 4).
  const siteOrigin = await getRequestSiteOrigin();

  return (
    <section
      className={cn(
        "relative z-10 py-16",
        pricing ? "pricing-scope pricing-integrations" : "lg:py-24",
      )}
    >
      <div className="mx-auto max-w-[1200px] px-5 lg:px-10">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-display text-foreground text-2xl font-semibold tracking-tight md:text-3xl">
              {t("HOME.INTEGRATION.PICK_TITLE", APP_VALUES)}
            </h2>
            <p className="text-base text-(--wm-text-secondary) md:text-lg">
              {t("HOME.INTEGRATION.PICK_DESC", APP_VALUES)}
            </p>
          </div>
          <Link
            href="/docs/integrations"
            className="matrix-link inline-flex shrink-0 items-center gap-1.5 text-sm font-medium"
          >
            <span>{t("HOME.CLIENTS.VIEW_ALL")}</span>
            <Icon name="arrow-right" className="h-3.5 w-3.5 rtl:rotate-180" />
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
              data-category={path.category}
              className={cn(
                tintClass(path.tint),
                "wm-glow wm-bar wm-cat-card bg-card group flex flex-col gap-3 rounded-(--radius) border p-5 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent) motion-reduce:hover:translate-y-0",
              )}
            >
              <div className="flex items-center gap-3">
                <span className="wm-pill flex size-10 shrink-0 items-center justify-center rounded-(--radius)">
                  <Icon name={path.icon} className="size-5 text-(--wm-tint)" />
                </span>
                <h3 className="font-display text-foreground text-base leading-tight font-semibold">
                  {t(path.titleKey, APP_VALUES)}
                </h3>
              </div>
              <p className="text-sm text-(--wm-text-secondary)">
                {t(path.descKey, APP_VALUES)}
              </p>
              <div className="mt-auto flex items-center gap-1.5 pt-1 text-sm">
                <span className="font-medium text-(--wm-tint)">
                  {t("HOME.INTEGRATION.VIEW_GUIDE")}
                </span>
                <Icon
                  name="arrow-right"
                  className="h-3.5 w-3.5 text-(--wm-tint) transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1"
                />
              </div>
            </Link>
          ))}
        </div>

        {/* Quick Connect sits right under the paths (spec v2.4 §6), which
            leaves the hero's right column to the live card and receipt. */}
        <div className="mt-6">
          <QuickConnectCard siteOrigin={siteOrigin} />
        </div>
      </div>
    </section>
  );
}
