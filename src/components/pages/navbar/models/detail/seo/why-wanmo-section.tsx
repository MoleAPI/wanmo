import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { modelDisplayName } from "@/lib/api/pricing";
import { APP_VALUES, type TranslationKey } from "@/lib/config/constants";
import type { IconName } from "@/lib/config/icon-map";
import { getTranslations } from "next-intl/server";
import type { SeoModel } from "./model-seo";
import { SeoHeading } from "./seo-heading";

const PILLARS: readonly {
  icon: IconName;
  title: TranslationKey;
  desc: TranslationKey;
}[] = [
  { icon: "key", title: "MODEL_SEO.WHY_1_TITLE", desc: "MODEL_SEO.WHY_1_DESC" },
  {
    icon: "layers",
    title: "MODEL_SEO.WHY_2_TITLE",
    desc: "MODEL_SEO.WHY_2_DESC",
  },
  {
    icon: "code",
    title: "MODEL_SEO.WHY_3_TITLE",
    desc: "MODEL_SEO.WHY_3_DESC",
  },
  {
    icon: "message-square",
    title: "MODEL_SEO.WHY_4_TITLE",
    desc: "MODEL_SEO.WHY_4_DESC",
  },
];

export async function WhyWanmoSection(props: { model: SeoModel }) {
  const t = await getTranslations();
  const name = modelDisplayName(props.model);
  return (
    <section id="why" className="mt-14 scroll-mt-24">
      <SeoHeading>{t("MODEL_SEO.WHY_H2", { ...APP_VALUES, name })}</SeoHeading>
      <div className="grid gap-3 sm:grid-cols-2">
        {PILLARS.map((p) => (
          <div
            key={p.title}
            className="border-border bg-card flex gap-3 rounded-md border p-4"
          >
            <Icon
              name={p.icon}
              className="text-muted-foreground mt-0.5 size-4 shrink-0"
            />
            <div className="min-w-0">
              <h3 className="text-foreground text-sm font-semibold">
                {t(p.title, APP_VALUES)}
              </h3>
              <p className="text-muted-foreground mt-1 text-sm leading-relaxed wrap-anywhere">
                {t(p.desc, { ...APP_VALUES, name })}
              </p>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm">
        <Link href="/pricing" className="underline underline-offset-4">
          {t("MODEL_SEO.WHY_PRICING_LINK")}
        </Link>
      </p>
    </section>
  );
}
