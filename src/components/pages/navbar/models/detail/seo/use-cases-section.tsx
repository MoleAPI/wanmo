import { CopyButton } from "@/components/elements/code/copy-button";
import { Icon } from "@/components/ui/icon";
import { modelDisplayName } from "@/lib/api/pricing";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";
import { modelUseCases, type SeoModel } from "./model-seo";
import { SeoHeading } from "./seo-heading";

export async function UseCasesSection(props: { model: SeoModel }) {
  const t = await getTranslations();
  const name = modelDisplayName(props.model);
  const cases = modelUseCases(props.model);

  return (
    <section id="use-cases" className="mt-14 scroll-mt-24">
      <SeoHeading description={t("MODEL_SEO.USE_CASES_NOTE", APP_VALUES)}>
        {t("MODEL_SEO.USE_CASES_H2", { name })}
      </SeoHeading>
      <div className="grid gap-3 md:grid-cols-3">
        {cases.map((c) => {
          const prompt = t(c.promptKey, { name });
          return (
            <article
              key={c.id}
              className="border-border bg-card flex flex-col gap-3 rounded-md border p-4"
            >
              <div className="flex items-center gap-2">
                <Icon name={c.icon} className="text-muted-foreground size-4" />
                <h3 className="text-foreground text-sm font-semibold">
                  {t(c.titleKey)}
                </h3>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {t(c.descKey, { name })}
              </p>
              <div className="border-border bg-muted/30 mt-auto rounded-[2px] border">
                <div className="border-border flex items-center justify-between border-b px-3 py-1.5">
                  <span className="text-muted-foreground font-mono text-[10px] tracking-wider uppercase">
                    {t("MODEL_SEO.PROMPT_LABEL")}
                  </span>
                  <CopyButton text={prompt} label={t("COMMON.COPY")} />
                </div>
                <p className="text-foreground/90 px-3 py-2 font-mono text-xs leading-relaxed whitespace-pre-line">
                  {prompt}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
