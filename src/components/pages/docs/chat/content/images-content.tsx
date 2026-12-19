import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";
import { docKey } from "../../doc-template";
import { DocSection } from "@/components/pages/docs/doc-parts";

const P = "DOCS_CHAT.IMAGES";

export async function ImagesContent() {
  const t = await getTranslations();
  const k = (leaf: string) => t(docKey(P, leaf), APP_VALUES);

  return (
    <>
      <DocSection id="workspace" title={k("H_WORKSPACE")}>
        <p>{k("P_WORKSPACE")}</p>
      </DocSection>
      <DocSection id="refs" title={k("H_REFS")}>
        <p>{k("P_REFERENCES")}</p>
      </DocSection>
      <DocSection id="size" title={k("H_SIZE")}>
        <p>{k("P_SIZE")}</p>
      </DocSection>
      <DocSection id="optimize" title={k("H_OPTIMIZE")}>
        <p>{k("P_OPTIMIZE")}</p>
      </DocSection>
      <DocSection id="results" title={k("H_RESULTS")}>
        <p>{k("P_RESULTS")}</p>
        <p>{k("P_COST")}</p>
      </DocSection>
    </>
  );
}
