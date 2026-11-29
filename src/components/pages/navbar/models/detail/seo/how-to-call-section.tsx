import { ApiKeyCodeBlock } from "@/components/elements/code/api-key-code-block";
import { highlightCode } from "@/components/elements/code/code-block";
import { CopyButton } from "@/components/elements/code/copy-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { modelDisplayName } from "@/lib/api/pricing";
import { API_KEY_ENV_VAR, APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { CodeExamplesTabs } from "../tabs/code-examples-tabs";
import {
  API_ERROR_CODES,
  modelApiSnippets,
  modelApiTarget,
  requestParams,
  responseFields,
  type SeoModel,
} from "./model-seo";
import { SeoHeading, SeoSubheading } from "./seo-heading";

const TH = "px-3 py-2 text-left font-medium";
const TD = "px-3 py-2.5 align-top";

export async function HowToCallSection(props: {
  model: SeoModel;
  apiUrl: string;
  placeholder: string;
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
  const params = requestParams(m);
  const endpoints = m.supported_endpoint_types ?? [];

  const refRows = [
    { label: t("MODEL_SEO.REF_BASE_URL"), value: baseUrl },
    { label: t("MODEL_SEO.REF_MODEL_ID"), value: m.model_name },
    { label: t("MODEL_SEO.REF_ENDPOINT"), value: `POST ${target.path}` },
    {
      label: t("MODEL_SEO.REF_AUTH"),
      value: `Authorization: Bearer <${API_KEY_ENV_VAR}>`,
    },
  ];

  return (
    <section id="how-to-call" className="mt-14 scroll-mt-24">
      <SeoHeading description={t("MODEL_PAGE.CODE_DESC", APP_VALUES)}>
        {t("MODEL_SEO.HOW_H2", { name })}
      </SeoHeading>

      <dl className="border-border bg-card divide-border mb-6 divide-y rounded-md border">
        {refRows.map((row) => (
          <div
            key={row.label}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5"
          >
            <dt className="text-muted-foreground w-32 shrink-0 font-mono text-[11px] tracking-wider uppercase">
              {row.label}
            </dt>
            <dd className="flex min-w-0 flex-1 items-center gap-2">
              <code className="text-foreground min-w-0 font-mono text-sm break-all">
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

      <CodeExamplesTabs tabs={tabs} />

      <div className="mt-8">
        <SeoSubheading>{t("MODEL_SEO.PARAMS_H3")}</SeoSubheading>
        <div className="border-border overflow-x-auto rounded-md border">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="bg-muted/30 text-muted-foreground font-mono text-[10px] tracking-wider uppercase">
              <tr>
                <th className={TH}>{t("MODEL_SEO.COL_PARAM")}</th>
                <th className={TH}>{t("MODEL_SEO.COL_TYPE")}</th>
                <th className={TH}>{t("MODEL_SEO.COL_REQUIRED")}</th>
                <th className={TH}>{t("MODEL_SEO.COL_DESC")}</th>
              </tr>
            </thead>
            <tbody>
              {params.map((p) => (
                <tr key={p.name} className="border-border border-t">
                  <td className={TD}>
                    <code className="text-foreground font-mono text-xs">
                      {p.name}
                    </code>
                  </td>
                  <td
                    className={`${TD} text-muted-foreground font-mono text-xs`}
                  >
                    {p.type}
                  </td>
                  <td className={`${TD} text-xs`}>
                    {p.required
                      ? t("MODEL_SEO.REQUIRED_YES")
                      : t("MODEL_SEO.REQUIRED_NO")}
                  </td>
                  <td className={`${TD} text-muted-foreground`}>
                    {t(p.descKey, { model: m.model_name })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {props.supportedParameters && (
        <div className="mt-8">
          <SeoSubheading>
            {t("MODELS.DETAIL.SUPPORTED_PARAMETERS")}
          </SeoSubheading>
          {props.supportedParameters}
        </div>
      )}

      <div className="mt-8">
        <SeoSubheading>{t("MODEL_SEO.RESPONSE_H3")}</SeoSubheading>
        <p className="text-muted-foreground mb-2 text-sm">
          {t("MODEL_SEO.RESPONSE_FIELDS")}
        </p>
        <div className="mb-4 flex flex-wrap gap-1.5">
          {responseFields(m).map((field) => (
            <code
              key={field}
              className="border-border bg-muted/30 rounded-[2px] border px-2 py-0.5 font-mono text-xs"
            >
              {field}
            </code>
          ))}
        </div>
        <div className="border-border overflow-x-auto rounded-md border">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="bg-muted/30 text-muted-foreground font-mono text-[10px] tracking-wider uppercase">
              <tr>
                <th className={TH}>{t("MODEL_SEO.COL_CODE")}</th>
                <th className={TH}>{t("MODEL_SEO.COL_MEANING")}</th>
                <th className={TH}>{t("MODEL_SEO.COL_ACTION")}</th>
              </tr>
            </thead>
            <tbody>
              {API_ERROR_CODES.map((e) => (
                <tr key={e.code} className="border-border border-t">
                  <td className={`${TD} font-mono text-xs font-semibold`}>
                    {e.code}
                  </td>
                  <td className={TD}>{t(e.meaningKey, APP_VALUES)}</td>
                  <td className={`${TD} text-muted-foreground`}>
                    {t(e.actionKey, APP_VALUES)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {endpoints.length > 0 && (
        <div className="mt-8">
          <SeoSubheading>{t("MODEL_PAGE.AVAILABLE_ENDPOINTS")}</SeoSubheading>
          <div className="flex flex-wrap gap-2">
            {endpoints.map((ep) => (
              <Badge key={ep} variant="outline" className="font-mono text-xs">
                {ep}
              </Badge>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        <Button
          nativeButton={false}
          variant="outline"
          render={<Link href="/docs/platform" />}
        >
          <Icon name="file-text" className="h-4 w-4" />
          {t("MODEL_PAGE.VIEW_DOCS")}
        </Button>
      </div>
    </section>
  );
}
