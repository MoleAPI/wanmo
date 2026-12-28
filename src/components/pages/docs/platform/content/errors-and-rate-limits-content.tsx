import {
  DocCode,
  DocKbd,
  DocPageLink,
  DocSection,
  DocTable,
} from "@/components/pages/docs/doc-parts";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";
import { docKey } from "../../doc-template";

const P = "DOCS_PLATFORM.ERRORS_AND_RATE_LIMITS";

const ENVELOPE_EXAMPLE = `{
  "error": {
    "message": "Model \\"gpt-5.5-typo\\" is not offered here. Check the model name for typos, or switch to a model from our supported list. (request id: 20260705...)",
    "type": "new_api_error",
    "code": "model_not_found"
  }
}`;

const BUSY_EXAMPLE = `HTTP/1.1 503 Service Unavailable

{
  "error": {
    "message": "All providers for model \\"glm-5.4\\" are busy right now (they hit their rate limit). This is not a spelling error. Please try again in a little while, or switch to another model. (request id: 20260705...)",
    "type": "new_api_error",
    "code": "get_channel_failed"
  }
}`;

const RATE_LIMIT_HEADERS = `HTTP/1.1 429 Too Many Requests
Retry-After: <seconds>
X-RateLimit-Limit-Requests: <requests per minute>
X-RateLimit-Remaining-Requests: <requests left>
X-RateLimit-Limit-Tokens: <tokens per minute>
X-RateLimit-Remaining-Tokens: <tokens left>`;

export async function ErrorsAndRateLimitsContent() {
  const t = await getTranslations();
  const k = (leaf: string) => t(docKey(P, leaf), APP_VALUES);

  const statusRows = (
    [
      ["400", "R_400"],
      ["401", "R_401"],
      ["402", "R_402"],
      ["403", "R_403"],
      ["404", "R_404"],
      ["413", "R_413"],
      ["429", "R_429"],
      ["500", "R_500"],
      ["503", "R_503"],
    ] as const
  ).map(([code, leaf]) => [
    <DocKbd key={code}>{code}</DocKbd>,
    k(`${leaf}_MEANING`),
    k(`${leaf}_ACTION`),
  ]);

  return (
    <>
      <DocSection id="rate-limits" title={k("H_RATE_LIMITS")}>
        <p>{k("P_RATE_LIMITS_1")}</p>
        <DocCode code={RATE_LIMIT_HEADERS} lang="text" />
        <p>{k("P_RATE_LIMITS_2")}</p>
      </DocSection>
      <DocSection id="envelope" title={k("H_ENVELOPE")}>
        <p>{k("P_ENVELOPE_1")}</p>
        <DocCode code={ENVELOPE_EXAMPLE} lang="json" />
        <p>{k("P_ENVELOPE_2")}</p>
        <p>
          {k("P_ENVELOPE_SETUP")}{" "}
          <DocPageLink slug="quickstart">
            {t("DOCS_PLATFORM.QUICKSTART.TITLE")}
          </DocPageLink>
        </p>
      </DocSection>
      <DocSection id="status-codes" title={k("H_STATUS_CODES")}>
        <p>{k("P_STATUS_CODES_1")}</p>
        <DocTable
          headers={[k("T_CODE"), k("T_MEANING"), k("T_ACTION")]}
          rows={statusRows}
        />
      </DocSection>
      <DocSection id="busy-vs-unknown" title={k("H_BUSY_VS_UNKNOWN")}>
        <p>{k("P_BUSY_VS_UNKNOWN_1")}</p>
        <DocCode code={BUSY_EXAMPLE} lang="text" />
        <p>{k("P_BUSY_VS_UNKNOWN_2")}</p>
        <p>{k("P_BUSY_VS_UNKNOWN_3")}</p>
        <p>
          {k("P_BUSY_WATCH")}{" "}
          <DocPageLink slug="notifications">
            {t("DOCS_PLATFORM.NOTIFICATIONS.TITLE")}
          </DocPageLink>
        </p>
        <p>
          {k("P_BUSY_PINNED")}{" "}
          <DocPageLink slug="group-pinning">
            {t("DOCS_PLATFORM.GROUP_PINNING.TITLE")}
          </DocPageLink>
        </p>
      </DocSection>
      <DocSection id="retries" title={k("H_RETRIES")}>
        <p>{k("P_RETRIES_1")}</p>
        <p>
          {k("P_RETRIES_2")}{" "}
          <DocPageLink slug="account-and-billing">
            {t("DOCS_PLATFORM.ACCOUNT_AND_BILLING.TITLE")}
          </DocPageLink>
        </p>
      </DocSection>
    </>
  );
}
