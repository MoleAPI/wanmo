import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import {
  CATEGORY_ORDER,
  type SetupCategory,
} from "@/components/pages/docs/setup-guides";
import { APP_VALUES, type TranslationKey } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";

const CATEGORY_CARDS: Record<
  SetupCategory,
  { titleKey: TranslationKey; descKey: TranslationKey }
> = {
  coding: {
    titleKey: "DOCS_INDEX.PATH_CODING_TITLE",
    descKey: "DOCS_INDEX.PATH_CODING_DESC",
  },
  roleplay: {
    titleKey: "DOCS_INDEX.PATH_ROLEPLAY_TITLE",
    descKey: "DOCS_INDEX.PATH_ROLEPLAY_DESC",
  },
  general: {
    titleKey: "DOCS_INDEX.PATH_GENERAL_TITLE",
    descKey: "DOCS_INDEX.PATH_GENERAL_DESC",
  },
  cli: {
    titleKey: "DOCS_INDEX.PATH_CLI_TITLE",
    descKey: "DOCS_INDEX.PATH_CLI_DESC",
  },
};

const CATEGORY_ICON: Record<SetupCategory, string> = {
  coding: "code",
  roleplay: "drama",
  general: "message-circle",
  cli: "terminal",
};

export async function IntegrationBanner() {
  const t = await getTranslations();

  return (
    <section className="matrix-rule relative py-12">
      <div className="mx-auto max-w-360 px-6">
        <div className="mb-8 text-center">
          <span className="matrix-kicker font-mono text-[10px] tracking-[0.3em] uppercase">
            {t("DOCS_INDEX.PATHS_TITLE")}
          </span>
          <h2 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">
            {t("HOME.INTEGRATION.PICK_TITLE", APP_VALUES)}
          </h2>
          <p className="text-muted-foreground mx-auto mt-2 max-w-2xl text-sm">
            {t("HOME.INTEGRATION.PICK_DESC", APP_VALUES)}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {CATEGORY_ORDER.map((category, index) => {
            const card = CATEGORY_CARDS[category];
            return (
              <Link
                key={category}
                href={{
                  pathname: "/docs/integrations",
                  hash: `category-${category}`,
                }}
                className="matrix-hud-card matrix-hover group flex flex-col gap-3 px-6 py-5 backdrop-blur-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="border-primary/30 bg-primary/10 flex h-10 w-10 shrink-0 items-center justify-center border">
                    <Icon
                      name={CATEGORY_ICON[category]}
                      className="matrix-ink h-5 w-5"
                    />
                  </div>
                  <h3 className="text-foreground text-base leading-tight font-bold tracking-tight md:text-lg">
                    {t(card.titleKey, APP_VALUES)}
                  </h3>
                  <span
                    aria-hidden
                    className="text-muted-foreground ml-auto self-start font-mono text-[10px] tracking-widest"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <p className="text-muted-foreground font-mono text-sm leading-relaxed">
                  {t(card.descKey, APP_VALUES)}
                </p>
                <div className="mt-auto flex items-center gap-2 pt-2">
                  <span className="matrix-ink font-mono text-sm">
                    {t("HOME.INTEGRATION.VIEW_GUIDE")}
                  </span>
                  <Icon
                    name="arrow-right"
                    className="matrix-ink h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
