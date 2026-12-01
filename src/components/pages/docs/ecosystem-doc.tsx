import { getTranslations } from "next-intl/server";
import { DocAppLink, DocCode, DocSection, DocWarning } from "./doc-parts";
import { docKey } from "./doc-template";
import { DocPageSchema } from "@/lib/seo/json-ld";
import { buildWanmoClientConfigs } from "@/lib/ecosystem/mcp-config";
import { SKILL_CLIENTS } from "@/lib/ecosystem/skills-registry";
import { env } from "@/lib/config/env";
import { getRequestSiteOrigin } from "@/lib/config/request-origin";
import { serverLocale } from "@/lib/utils/server";

export async function EcosystemDoc(props: {
  params: Promise<{ locale: string }>;
  section: "skills" | "mcp";
}) {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  const prefix = `DOCS_ECOSYSTEM.${props.section.toUpperCase()}`;
  const text = (leaf: string) => t(docKey(prefix, leaf));
  const isSkills = props.section === "skills";
  const configs = isSkills
    ? []
    : buildWanmoClientConfigs(
        { siteOrigin: await getRequestSiteOrigin(), apiUrl: env.apiUrl },
        env.siteOrigin,
      );
  return (
    <article className="mx-auto w-full max-w-3xl px-6 py-12">
      <DocPageSchema
        slug={`docs/${props.section}`}
        title={text("TITLE")}
        description={text("SUBTITLE")}
      />
      <h1 className="text-4xl font-bold tracking-tight">{text("TITLE")}</h1>
      <p className="text-muted-foreground mt-4 text-sm leading-relaxed">
        {text("SUBTITLE")}
      </p>
      <DocSection id="overview" title={text("H_OVERVIEW")}>
        <p>{text("OVERVIEW")}</p>
      </DocSection>
      <DocSection id="connect" title={text("H_CONNECT")}>
        <p>{text("CONNECT")}</p>
        {isSkills ? (
          <>
            <p>
              {SKILL_CLIENTS.slice(0, 2)
                .map((client) => client.name)
                .join(" / ")}{" "}
              / OpenCode
            </p>
            <DocAppLink href="/skills">{text("LINK")}</DocAppLink>
          </>
        ) : (
          <>
            <DocWarning>
              <p>Preview - {text("PREVIEW")}</p>
            </DocWarning>
            <DocCode
              lang="json"
              code={configs.find((config) => config.format === "json")!.code.en}
            />
            <DocAppLink href="/mcp/wanmo">{text("LINK")}</DocAppLink>
          </>
        )}
      </DocSection>
      <DocSection id="usage" title={text("H_USAGE")}>
        <p>{text("USAGE")}</p>
        {isSkills ? (
          <DocCode
            lang="markdown"
            code={`---\nname: review-notes\ndescription: ${text("EXAMPLE")}\n---\n\n# ${text("H_USAGE")}\n\n${text("EXAMPLE")}`}
          />
        ) : (
          <DocAppLink href="/mcp">{text("DIRECTORY")}</DocAppLink>
        )}
      </DocSection>
      <DocSection id="faq" title={text("H_FAQ")}>
        <p>{text("FAQ")}</p>
      </DocSection>
    </article>
  );
}
