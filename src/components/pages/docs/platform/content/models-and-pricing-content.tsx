import {
  DocAppLink,
  DocPageLink,
  DocSection,
} from "@/components/pages/docs/doc-parts";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";
import { docKey } from "../../doc-template";

type DocHref = React.ComponentProps<typeof DocAppLink>["href"];

const P = "DOCS_PLATFORM.MODELS_AND_PRICING";

export async function ModelsAndPricingContent() {
  const t = await getTranslations();
  const k = (leaf: string) => t(docKey(P, leaf), APP_VALUES);
  const kLink = (leaf: string, href: DocHref) =>
    t.rich(docKey(P, leaf), {
      ...APP_VALUES,
      a: (chunks) => <DocAppLink href={href}>{chunks}</DocAppLink>,
    });

  return (
    <>
      <DocSection id="catalog" title={k("H_CATALOG")}>
        <p>{kLink("P_CATALOG_1", "/models")}</p>
        <p>{kLink("P_CATALOG_2", "/rankings")}</p>
        <p>
          {k("P_CATALOG_SETUP")}{" "}
          <DocPageLink slug="quickstart">
            {t("DOCS_PLATFORM.QUICKSTART.TITLE")}
          </DocPageLink>
        </p>
      </DocSection>
      <DocSection id="discounts" title={k("H_DISCOUNTS")}>
        <p>{k("P_DISCOUNTS_1")}</p>
        <p>
          {k("P_DISCOUNTS_PIN")}{" "}
          <DocPageLink slug="group-pinning">
            {t("DOCS_PLATFORM.GROUP_PINNING.TITLE")}
          </DocPageLink>
        </p>
      </DocSection>
      <DocSection id="pricing" title={k("H_PRICING")}>
        <p>{k("P_PRICING_1")}</p>
        <p>{kLink("P_PRICING_2", "/pricing")}</p>
      </DocSection>
      <DocSection id="prompt-cache" title={k("H_PROMPT_CACHE")}>
        <p>{k("P_PROMPT_CACHE_1")}</p>
        <p>{k("P_PROMPT_CACHE_2")}</p>
      </DocSection>
      <DocSection id="availability" title={k("H_AVAILABILITY")}>
        <p>{k("P_AVAILABILITY_1")}</p>
        <p>{k("P_AVAILABILITY_2")}</p>
        <p>
          {k("P_AVAILABILITY_PIN")}{" "}
          <DocPageLink slug="group-pinning">
            {t("DOCS_PLATFORM.GROUP_PINNING.TITLE")}
          </DocPageLink>
        </p>
        <p>
          {k("P_AVAILABILITY_WATCH")}{" "}
          <DocPageLink slug="notifications">
            {t("DOCS_PLATFORM.NOTIFICATIONS.TITLE")}
          </DocPageLink>
        </p>
      </DocSection>
    </>
  );
}
