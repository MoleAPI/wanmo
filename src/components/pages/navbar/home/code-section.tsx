import { highlightCode } from "@/components/elements/code/code-block";
import { CopyButton } from "@/components/elements/code/copy-button";
import { GetStartedLink } from "@/components/elements/brand/get-started-link";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { getDocsApiKey } from "@/lib/api/page-data";
import { API_KEY_ENV_VAR, APP_VALUES } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { getTranslations } from "next-intl/server";
import { CodeTabsClient, type CodeTabItem } from "./code-tabs-client";
import { quickstartSnippets } from "./quickstart-snippets";

export async function CodeSection() {
  const t = await getTranslations();
  const docs = await getDocsApiKey().catch(() => ({
    anthropicModel: "claude-sonnet-4-5",
    topTextModel: "gpt-5.2",
  }));

  const baseUrl = `${env.apiUrl}/v1`;
  const snippets = quickstartSnippets({
    apiUrl: env.apiUrl,
    textModel: docs.topTextModel,
    anthropicModel: docs.anthropicModel,
    keyVar: API_KEY_ENV_VAR,
  });

  const tabs: CodeTabItem[] = await Promise.all(
    snippets.map(async (tab) => ({
      id: tab.id,
      label: tab.label,
      filename: tab.filename,
      code: tab.code,
      html: await highlightCode(tab.code, tab.lang),
    })),
  );

  const agentPrompt = t("HOME.AGENT_PROMPT.SNIPPET", {
    ...APP_VALUES,
    siteOrigin: env.siteOrigin,
  });

  return (
    <section className="matrix-rule relative z-10 py-12 lg:py-16">
      <div className="mx-auto grid max-w-[1280px] gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        <div className="space-y-6 lg:col-span-5">
          <div className="space-y-2">
            <span className="matrix-kicker font-mono text-[11px] font-medium tracking-[0.18em] uppercase">
              {t("HOME.HOW_IT_WORKS.LABEL")}
            </span>
            <h2 className="font-display text-foreground text-2xl leading-[1.15] font-bold tracking-tight sm:text-3xl">
              {t("HOME.HOW_IT_WORKS.TITLE")}{" "}
              <span className="text-(--wm-text-secondary)">
                {t("HOME.HOW_IT_WORKS.SUBTITLE")}
              </span>
            </h2>
          </div>

          <ol className="space-y-4">
            <li className="flex gap-4">
              <StepNumber n={1} />
              <div className="min-w-0 space-y-1.5">
                <h3 className="font-display text-foreground text-base font-bold">
                  {t("HOME.QUICKSTART.STEP1_TITLE")}
                </h3>
                <p className="font-sans text-sm leading-relaxed text-(--wm-text-secondary)">
                  {t("HOME.QUICKSTART.STEP1_DESC", APP_VALUES)}
                </p>
                <GetStartedLink
                  translationKey="HOME.QUICKSTART.STEP1_CTA"
                  icon={<Icon name="key" className="h-3.5 w-3.5" />}
                  className="matrix-link inline-flex items-center gap-1.5 font-mono text-xs font-semibold"
                />
              </div>
            </li>
            <li className="flex gap-4">
              <StepNumber n={2} />
              <div className="min-w-0 space-y-1.5">
                <h3 className="font-display text-foreground text-base font-bold">
                  {t("HOME.QUICKSTART.STEP2_TITLE", APP_VALUES)}
                </h3>
                <p className="font-sans text-sm leading-relaxed text-(--wm-text-secondary)">
                  {t("HOME.QUICKSTART.STEP2_DESC")}
                </p>
                <div className="matrix-hud-card flex items-center justify-between gap-2 px-3 py-2">
                  <span className="min-w-0 truncate font-mono text-xs">
                    <span className="text-muted-foreground">
                      {t("HOME.QUICKSTART.BASE_URL_LABEL")}{" "}
                    </span>
                    <span className="text-foreground">{baseUrl}</span>
                  </span>
                  <CopyButton
                    text={baseUrl}
                    label={t("COMMON.COPY")}
                    className="shrink-0"
                  />
                </div>
              </div>
            </li>
            <li className="flex gap-4">
              <StepNumber n={3} />
              <div className="min-w-0 space-y-1.5">
                <h3 className="font-display text-foreground text-base font-bold">
                  {t("HOME.QUICKSTART.STEP3_TITLE")}
                </h3>
                <p className="font-sans text-sm leading-relaxed text-(--wm-text-secondary)">
                  {t("HOME.QUICKSTART.STEP3_DESC")}
                </p>
              </div>
            </li>
          </ol>

          <div className="flex flex-wrap items-center gap-5 font-mono text-xs">
            <Link
              href="/docs/integrations"
              className="matrix-link inline-flex items-center gap-1.5 font-bold tracking-wider uppercase"
            >
              <span>{t("HOME.CODE.READ_DOCS")}</span>
              <Icon name="arrow-right" className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/chat"
              className="matrix-link inline-flex items-center gap-1.5 font-bold tracking-wider uppercase"
            >
              <Icon name="message-circle" className="h-3.5 w-3.5" />
              <span>{t("HOME.CODE.NO_CODE_CHAT_LINK")}</span>
            </Link>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-7">
          <CodeTabsClient tabs={tabs} agentPrompt={agentPrompt} />
        </div>
      </div>
    </section>
  );
}

function StepNumber(props: { n: number }) {
  return (
    <span
      aria-hidden
      className="border-primary/40 bg-primary/10 matrix-ink flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border font-mono text-sm font-bold"
    >
      {props.n}
    </span>
  );
}
