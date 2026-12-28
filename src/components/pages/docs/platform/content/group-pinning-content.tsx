import {
  DocAppLink,
  DocCode,
  DocPageLink,
  DocSection,
} from "@/components/pages/docs/doc-parts";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";
import { docKey } from "../../doc-template";

const P = "DOCS_PLATFORM.GROUP_PINNING";

const HEADER_OVERRIDE_CURL = `curl ${APP_VALUES.apiUrl}/v1/chat/completions \\
  -H "Authorization: Bearer $WANMO_API_KEY" \\
  -H "Content-Type: application/json" \\
  -H "X-Group: lane-a-glm-5.4" \\
  -d '{
    "model": "glm-5.4",
    "messages": [{ "role": "user", "content": "Hello" }]
  }'`;

const PINNED_ERROR = `{
  "error": {
    "message": "This API key is pinned to a billing group that currently has no available provider for \\"glm-5.4\\" - the model itself is online and served by other groups. This is a problem with the key, not the model: open your token settings and set its group to \\"auto\\" (or delete the pin), then retry.",
    "type": "new_api_error",
    "code": "get_channel_failed"
  }
}`;

export async function GroupPinningContent() {
  const t = await getTranslations();
  const k = (leaf: string) => t(docKey(P, leaf), APP_VALUES);

  return (
    <>
      <DocSection id="overview" title={k("H_OVERVIEW")}>
        <p>{k("P_OVERVIEW_1")}</p>
        <p>{k("P_OVERVIEW_2")}</p>
      </DocSection>
      <DocSection id="prices" title={k("H_PRICES")}>
        <p>{k("P_PRICES_1")}</p>
      </DocSection>
      <DocSection id="pinning" title={k("H_PINNING")}>
        <p>
          {k("P_PINNING_1_PRE")}
          <DocAppLink href="/token">{k("P_PINNING_1_LINK")}</DocAppLink>
          {k("P_PINNING_1_POST")}
        </p>
        <p>{k("P_PINNING_2")}</p>
      </DocSection>
      <DocSection id="price-band" title={k("H_PRICE_BAND")}>
        <p>{k("P_PRICE_BAND_1")}</p>
        <p>{k("P_PRICE_BAND_2")}</p>
        <p>{k("P_PRICE_BAND_3")}</p>
      </DocSection>
      <DocSection id="fallback-order" title={k("H_ORDER")}>
        <p>{k("P_ORDER_1")}</p>
        <p>{k("P_ORDER_2")}</p>
        <p>{k("P_ORDER_3")}</p>
      </DocSection>
      <DocSection id="blocking" title={k("H_BLOCKING")}>
        <p>{k("P_BLOCKING_1")}</p>
        <p>{k("P_BLOCKING_2")}</p>
      </DocSection>
      <DocSection id="routing" title={k("H_ROUTING")}>
        <p>{k("P_ROUTING_1")}</p>
        <p>
          {k("P_SEE_NOTIFY")}{" "}
          <DocPageLink slug="notifications">
            {t("DOCS_PLATFORM.NOTIFICATIONS.TITLE")}
          </DocPageLink>
        </p>
      </DocSection>
      <DocSection id="header-override" title={k("H_HEADER_OVERRIDE")}>
        <p>{k("P_HEADER_1")}</p>
        <DocCode code={HEADER_OVERRIDE_CURL} lang="bash" />
        <p>{k("P_HEADER_2")}</p>
      </DocSection>
      <DocSection id="errors" title={k("H_ERRORS")}>
        <p>{k("P_ERRORS_1")}</p>
        <DocCode code={PINNED_ERROR} lang="json" />
        <p>{k("P_ERRORS_2")}</p>
      </DocSection>
    </>
  );
}
