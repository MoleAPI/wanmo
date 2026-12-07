import { ApiKeyCodeBlock } from "@/components/elements/code/api-key-code-block";
import { highlightCode } from "@/components/elements/code/code-block";
import { CopyButton } from "@/components/elements/code/copy-button";
import { Link } from "@/i18n/navigation";
import { modelDisplayName } from "@/lib/api/pricing";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { CodeExamplesTabs } from "../tabs/code-examples-tabs";
import { modelApiSnippets, modelApiTarget, type SeoModel } from "./model-seo";
import { SeoHeading } from "./seo-heading";

export async function HowToCallSection(props: {
  model: SeoModel;
  apiUrl: string;
  placeholder: string;
  offline?: boolean;
  /** Catalog "supported parameters" panel, when the model lists any. */
  supportedParameters?: ReactNode;
}) {
  const t = await getTranslations();
  const m = props.model;
  const name = modelDisplayName(m);
  const host = props.apiUrl.replace(/\/+$/, "");
  const baseUrl = `${host}/v1`;
  const target = modelApiTarget(m);
  const snippets = modelApiSnippets({
    model: m,
    apiUrl: host,
    placeholder: props.placeholder,
  });
  const tabs = await Promise.all(
    snippets.map(async (s) => ({
      id: s.id,
      label: s.label,
      node: (
        <ApiKeyCodeBlock
          html={await highlightCode(s.code, s.lang)}
          code={s.code}
          language={s.lang}
          placeholder={props.placeholder}
        />
      ),
    })),
  );
  const connection = [
    { label: t("MODEL_SEO.REF_BASE_URL"), value: baseUrl },
    { label: t("MODEL_SEO.REF_ENDPOINT"), value: `POST ${target.path}` },
  ];

  return (
    <section id="how-to-call" className="mt-10 scroll-mt-24">
      <SeoHeading>{t("MODEL_SEO.HOW_H2", { name })}</SeoHeading>

      <div className="border-border/60 mb-4 flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-y py-2">
        <dl className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2">
          {connection.map((row) => (
            <div
              key={row.label}
              className="flex max-w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
            >
              <dt
                className={
                  row.value.startsWith("POST")
                    ? "sr-only"
                    : "text-muted-foreground shrink-0 text-sm"
                }
              >
                {row.label}
              </dt>
              <dd className="flex min-w-0 items-center gap-2">
                <code
                  dir="ltr"
                  className="text-foreground min-w-0 font-mono text-sm wrap-anywhere"
                >
                  {row.value}
                </code>
                <CopyButton
                  text={row.value}
                  className="text-muted-foreground hover:text-foreground flex size-6 shrink-0 items-center justify-center"
                  iconSize="h-3.5 w-3.5"
                />
              </dd>
            </div>
          ))}
        </dl>
        <Link
          href="/docs"
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring shrink-0 rounded-sm text-sm focus-visible:ring-2"
        >
          {t("MODEL_PAGE.VIEW_DOCS")} →
        </Link>
      </div>

      <CodeExamplesTabs tabs={tabs} model={m} offline={props.offline} />

      {props.supportedParameters && (
        <details className="border-border/60 mt-4 border-t pt-3">
          <summary className="focus-visible:ring-ring cursor-pointer rounded-sm text-sm font-medium focus-visible:ring-2">
            {t("MODELS.DETAIL.SUPPORTED_PARAMETERS")}
          </summary>
          <div className="mt-3">{props.supportedParameters}</div>
        </details>
      )}
    </section>
  );
}
