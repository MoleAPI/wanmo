import { guideContent } from "@/components/pages/docs/guide-content";
import {
  CCSwitchContent,
  CCSwitchImports,
} from "@/components/pages/docs/cli/cc-switch/cc-switch-content";
import { ClaudeCodeContent } from "@/components/pages/docs/cli/claude-code/claude-code-content";
import { docKey } from "@/components/pages/docs/doc-template";
import { SetupGuideTemplate } from "@/components/pages/docs/setup-guide-template";
import { getSetupGuide } from "@/components/pages/docs/setup-guides";
import { APP_VALUES } from "@/lib/config/constants";
import { DocPageSchema, JsonLd } from "@/lib/seo/json-ld";
import {
  buildFAQPageSchema,
  buildHowToSchema,
} from "@/lib/seo/structured-data";
import { getPageMetadata, notFoundMetadata, ogBadge } from "@/lib/seo/metadata";
import type { DocSlug } from "@/lib/types";
import { serverLocale } from "@/lib/utils/server";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

interface PageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata(props: PageProps) {
  const params = await props.params;
  const guide = getSetupGuide(params.slug);
  if (!guide) return notFoundMetadata();
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  return getPageMetadata({
    locale,
    href: guide.href,
    title: t(docKey(guide.i18nPrefix, "META.TITLE"), APP_VALUES),
    description: t(docKey(guide.i18nPrefix, "META.DESCRIPTION"), APP_VALUES),
    keywords: t(docKey(guide.i18nPrefix, "META.KEYWORDS"), APP_VALUES),
    ogImage: ogBadge("banner", locale),
  });
}

export default async function SetupGuidePage(props: PageProps) {
  const params = await props.params;
  const guide = getSetupGuide(params.slug);
  if (!guide) notFound();
  const t = await getTranslations();
  const content = guideContent(guide, params.locale, (key) =>
    t(key, APP_VALUES),
  );
  const custom = content.illustrated ? undefined : guide.customComponent;
  const displayGuide =
    content.illustrated && guide.slug === "cherry-studio"
      ? {
          ...guide,
          responsesFirst: false,
          compatibility: { ...guide.compatibility, responses: false },
          sections: [],
        }
      : content.illustrated && guide.slug === "cc-switch"
        ? {
            ...guide,
            baseUrl: APP_VALUES.apiUrl,
            compatibility: { messages: true },
            relatedGuides: ["claude-code", "codex"],
          }
        : content.illustrated && guide.slug === "pi"
          ? {
              ...guide,
              compatibility: { responses: true, chatCompletions: true },
            }
          : content.illustrated && guide.slug === "dsh"
            ? {
                ...guide,
                sections: [],
              }
            : content.illustrated && guide.slug === "workbuddy"
              ? {
                  ...guide,
                  sections: [],
                  quickConfig: [
                    {
                      label: "URL (Custom Protocol off)",
                      value: `${APP_VALUES.apiUrl}/v1`,
                    },
                    {
                      label: "URL (Custom Protocol on)",
                      value: `${APP_VALUES.apiUrl}/v1/chat/completions`,
                    },
                  ],
                }
              : content.illustrated && guide.slug === "github-copilot"
                ? {
                    ...guide,
                    baseUrl: `${APP_VALUES.apiUrl}/v1/chat/completions`,
                    apiPath: undefined,
                    compatibility: { chatCompletions: true, streaming: true },
                  }
                : guide;
  return (
    <>
      <DocPageSchema
        slug={`docs/integrations/${guide.slug}` as DocSlug}
        title={t(docKey(guide.i18nPrefix, "META.TITLE"), APP_VALUES)}
        description={t(
          docKey(guide.i18nPrefix, "META.DESCRIPTION"),
          APP_VALUES,
        )}
      />
      {!custom && content.steps.length > 0 && (
        <JsonLd
          id={`${guide.slug}-howto`}
          data={buildHowToSchema(
            t(docKey(guide.i18nPrefix, "TITLE"), APP_VALUES),
            t(docKey(guide.i18nPrefix, "META.DESCRIPTION"), APP_VALUES),
            `/${params.locale}/docs/integrations/${guide.slug}`,
            content.steps.map((step, index) => ({
              url: `/${params.locale}/docs/integrations/${guide.slug}#step-${index + 1}`,
              image: step.image?.src,
              name: step.title,
              text:
                step.body.replaceAll("`", "") +
                (step.code?.value.includes(displayGuide.baseUrl)
                  ? "\n" + displayGuide.baseUrl
                  : ""),
            })),
          )}
        />
      )}
      {guide.faq && guide.faq.length > 0 && (
        <JsonLd
          id={`${guide.slug}-faq`}
          data={buildFAQPageSchema(
            guide.faq.map((item) => ({
              question: t(item.questionKey, APP_VALUES),
              answer: t(item.answerKey, APP_VALUES),
            })),
          )}
        />
      )}
      {custom === "cc-switch" ? (
        <CCSwitchContent />
      ) : custom === "claude-code" ? (
        <ClaudeCodeContent />
      ) : (
        <SetupGuideTemplate guide={displayGuide} content={content}>
          {content.illustrated && guide.slug === "cc-switch" && (
            <details className="mt-5">
              <summary className="cursor-pointer font-medium">
                Import from Wanmo instead
              </summary>
              <div className="scroll-mt-32 pt-3" id="integration">
                <p className="mb-3 text-sm">
                  Choose the target client. If you have selected a key, the
                  import link passes it to the local app. Open it only on a
                  trusted device and never share the link.
                </p>
                <CCSwitchImports />
              </div>
            </details>
          )}
          {content.illustrated && guide.slug === "claude-code" && (
            <details className="mt-5">
              <summary className="cursor-pointer font-medium">
                Using CC Switch or Claude Desktop?
              </summary>
              <p id="cc-switch-setup" className="scroll-mt-32 pt-3 text-sm">
                For a saved provider,{" "}
                <a className="underline" href="./cc-switch#integration">
                  import Wanmo with CC Switch
                </a>{" "}
                instead of setting shell variables.
              </p>
              <p id="desktop-app" className="scroll-mt-32 pt-3 text-sm">
                Claude Desktop has its own{" "}
                <a
                  className="underline"
                  href="https://code.claude.com/docs/en/desktop"
                >
                  desktop settings
                </a>
                . The commands above apply to the CLI in this terminal.
              </p>
            </details>
          )}
        </SetupGuideTemplate>
      )}
    </>
  );
}
