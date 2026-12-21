import { ApiKeyCodeBlock } from "@/components/elements/code/api-key-code-block";
import { highlightCode } from "@/components/elements/code/code-block";
import { Callout } from "@/components/elements/content/callout";
import { DocImage, DocKbd } from "./doc-parts";
import { OpenCodeConfig } from "./opencode-config";
import { guideModels } from "./guide-models";
import { getCatalog } from "@/server/models/pricing/pricing.service";
import { GetStartedButton } from "@/components/elements/brand/get-started-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TOCLayout } from "@/components/layout/docs/toc";
import { createTOC } from "@/components/layout/docs/toc-utils";
import { OSTabs } from "@/components/pages/docs/os/os-tabs";
import { OSCodeBlock } from "@/components/pages/docs/os/os-code-block";
import { buildOSVariants } from "@/components/pages/docs/os/os-code-helpers";
import { GuideIcon } from "@/components/pages/docs/guide-icon";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { modelHref } from "@/lib/utils/base";
import { getModelTokenLimits } from "@/lib/api/page-data";
import { APP_VALUES } from "@/lib/config/constants";
import { dayjs } from "@/lib/utils/format/date";
import { serverLocale } from "@/lib/utils/server";
import { OS } from "@/lib/types/enums";
import type { TranslationKey } from "@/lib/config/constants";
import type { TOCItemType } from "fumadocs-core/toc";
import { getTranslations } from "next-intl/server";
import { getRequestSiteOrigin } from "@/lib/config/request-origin";
import {
  getGuideRelatedPosts,
  translated,
} from "@/components/pages/blog/posts";
import { docKey } from "./doc-template";
import {
  getSetupGuide,
  type SetupCompatibility,
  type SetupGuide,
  type SetupStep,
} from "./setup-guides";
import {
  guideAddressLines,
  guideProtocolNoteKey,
  setupPromptValues,
} from "./setup-prompt";
import type { GuideContent } from "./guide-content";
import { SetupPromptCopy } from "./setup-prompt-copy";

function inlineCode(text: string) {
  return text
    .split(/(`[^`]+`)/g)
    .map((part, i) =>
      i % 2 ? <DocKbd key={i}>{part.slice(1, -1)}</DocKbd> : part,
    );
}

function StepInstructions({ body }: { body: string }) {
  return (
    <div className="mt-3 max-w-prose space-y-3 [&_code]:text-[0.9em]">
      {body.split("\n").map((paragraph, i) => (
        <p key={i}>{inlineCode(paragraph)}</p>
      ))}
    </div>
  );
}

type CompatRow = { key: keyof SetupCompatibility; labelKey: TranslationKey };

const COMPAT_ROWS: CompatRow[] = [
  {
    key: "chatCompletions",
    labelKey: "DOCS.SETUP_GUIDE.COMPAT_CHAT_COMPLETIONS",
  },
  { key: "messages", labelKey: "DOCS.SETUP_GUIDE.COMPAT_MESSAGES" },
  { key: "responses", labelKey: "DOCS.SETUP_GUIDE.COMPAT_RESPONSES" },
  { key: "gemini", labelKey: "DOCS.SETUP_GUIDE.COMPAT_GEMINI" },
  { key: "streaming", labelKey: "DOCS.SETUP_GUIDE.COMPAT_STREAMING" },
  { key: "toolCalling", labelKey: "DOCS.SETUP_GUIDE.COMPAT_TOOL_CALLING" },
  { key: "images", labelKey: "DOCS.SETUP_GUIDE.COMPAT_IMAGES" },
];

export async function SetupGuideTemplate(props: {
  guide: SetupGuide;
  content: GuideContent;
  children?: React.ReactNode;
}) {
  const { guide, content } = props;
  const { steps, issues, verification } = content;
  const t = await getTranslations();
  const locale = await serverLocale();
  const siteOrigin = await getRequestSiteOrigin();
  const placeholder = "YOUR_API_KEY";
  const catalog = await getCatalog().catch(() => null);
  const models = guideModels(
    catalog?.models ?? [],
    guide,
    content.exampleModel,
  );

  const hasSteps = steps.length > 0;
  const hasCompat = COMPAT_ROWS.some((row) => guide.compatibility[row.key]);
  const hasGotchas = issues.length > 0;
  const faq = guide.faq ?? [];
  const relatedPosts = getGuideRelatedPosts(guide.slug);

  const quickConfigCode = [
    ...guideAddressLines(guide).map(
      (line) =>
        `${line.label ?? t("DOCS.SETUP_GUIDE.BASE_URL_LABEL")}: ${line.value}`,
    ),
    `${t("DOCS.SETUP_GUIDE.API_KEY_LABEL")}: ${placeholder}`,
  ].join("\n");

  const clientName = t(guide.badgeKey, APP_VALUES);
  const isOpenCode = guide.slug === "opencode";
  const compact = isOpenCode || content.illustrated;
  const protocolNoteKey = compact ? null : guideProtocolNoteKey(guide);
  const promptValues = setupPromptValues(
    { ...guide, verification, steps },
    locale,
    clientName,
    siteOrigin,
  );
  const aiPrompt = t("DOCS.SETUP_GUIDE.AI_PROMPT", promptValues);

  const sections = [
    ...(guide.install ? [{ id: "install", ...guide.install }] : []),
    ...(guide.sections ?? []),
  ];
  const troubleshooting = guide.troubleshooting ?? [];
  const fixValues = {
    ...APP_VALUES,
    endpoint: guide.compatibility.responses
      ? "Responses → /v1/responses · Chat Completions → /v1/chat/completions"
      : "/v1/chat/completions",
  };
  const linkedGuides = (slugs: string[] | undefined) =>
    (slugs ?? [])
      .map((slug) => getSetupGuide(slug))
      .filter((g): g is SetupGuide => g !== undefined);
  const relatedGuides = linkedGuides(guide.relatedGuides);
  const noticeGuides = linkedGuides(guide.notice?.guides);
  const reviewedDate = verification
    ? new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      }).format(dayjs(verification.reviewed).toDate())
    : null;

  const overviewKey = docKey(guide.i18nPrefix, "OVERVIEW_DESC");
  const overview =
    content.intro ?? (t.has(overviewKey) ? t(overviewKey, APP_VALUES) : null);

  const h2 = (title: string, url: string): TOCItemType => ({
    title,
    url,
    depth: 2,
  });
  const tocItems: TOCItemType[] = [
    h2(t("DOCS.SETUP_GUIDE.TOC_QUICK_CONFIG"), "#quick-config"),

    ...(!compact ? [h2(t("DOCS.SETUP_GUIDE.TOC_MODELS"), "#models")] : []),
    ...(hasSteps
      ? [
          h2(t("DOCS.SETUP_GUIDE.TOC_STEPS"), "#steps"),
          ...steps.map((step, idx) => ({
            title: step.title,
            url: `#step-${idx + 1}`,
            depth: 3,
          })),
        ]
      : []),
    ...sections.map((section) =>
      h2(t(section.titleKey, APP_VALUES), `#${section.id}`),
    ),
    ...(hasGotchas ? [h2(t("DOCS.SETUP_GUIDE.TOC_GOTCHAS"), "#gotchas")] : []),
    ...(troubleshooting.length > 0
      ? [h2(t("DOCS.SETUP_GUIDE.TROUBLESHOOTING"), "#troubleshooting")]
      : []),
    ...(faq.length > 0 ? [h2(t("DOCS.SETUP_GUIDE.TOC_FAQ"), "#faq")] : []),
    ...(verification
      ? [h2(t("DOCS.SETUP_GUIDE.VERIFIED_TITLE"), "#verified")]
      : []),
  ];

  const toc = createTOC(tocItems, t("DOCS.TOC_TITLE"));

  const osVariants =
    !content.illustrated && guide.quickStart
      ? await buildOSVariants({
          windows: {
            code: guide.quickStart[OS.WINDOWS],
            language: "powershell",
          },
          macos: { code: guide.quickStart[OS.MACOS], language: "bash" },
          linux: { code: guide.quickStart[OS.LINUX], language: "bash" },
        })
      : null;

  // Only prefill free Responses models in the v1 sample. Preserve known limits.
  const freeIds = models
    .filter(
      (m) =>
        m.is_free && m.supported_endpoint_types?.includes("openai-response"),
    )
    .map((m) => m.model_name);
  const limits =
    isOpenCode && freeIds.length
      ? await getModelTokenLimits(freeIds).catch(() => null)
      : null;
  const fillCode = (value: string) =>
    value.replace("__FREE_MODEL_KEYS__", () =>
      (freeIds.length ? freeIds : ["YOUR_MODEL_ID"])
        .map((id) => {
          const limit = limits?.get(id);
          if (!limit) return `        "${id}": {}`;
          const output = limit.output ?? Math.min(limit.context, 32768);
          return `        "${id}": { "limit": { "context": ${limit.context}, "output": ${output} } }`;
        })
        .join(",\n"),
    );

  const stepCodeHtml = await Promise.all(
    steps.map((step) =>
      step.code && !step.code.chatValue
        ? highlightCode(fillCode(step.code.value), step.code.lang)
        : null,
    ),
  );

  const osInput = (c: { lang: string; value: string }) => ({
    code: c.value,
    language: c.lang,
  });
  const osVariantsFor = (steps: Pick<SetupStep, "osCode">[]) =>
    Promise.all(
      steps.map((step) =>
        step.osCode
          ? buildOSVariants({
              windows: osInput(step.osCode[OS.WINDOWS]),
              macos: osInput(step.osCode[OS.MACOS]),
              linux: osInput(step.osCode[OS.LINUX]),
            })
          : null,
      ),
    );
  const stepOsVariants = await osVariantsFor(steps);

  const sectionCode = await Promise.all(
    sections.map(async (section) => ({
      html: await Promise.all(
        section.steps.map((step) =>
          step.code
            ? highlightCode(fillCode(step.code.value), step.code.lang)
            : null,
        ),
      ),
      os: await osVariantsFor(section.steps),
    })),
  );

  const modelList = models.length ? (
    <ul className="mt-2 flex flex-wrap gap-2 text-sm">
      {models.map((model) => (
        <li key={model.model_name} className="min-w-0">
          <Link
            className="border-border hover:border-primary inline-flex max-w-full flex-wrap items-center gap-x-2 rounded-md border px-2.5 py-1.5"
            href={modelHref(model.model_name, model.vendor || model.model_name)}
            prefetch={false}
          >
            <code className="break-all">{model.model_name}</code>
            <span className="text-muted-foreground text-xs">
              {model.is_free ? t("BADGE.FREE") : t("BADGE.PAID")}
            </span>
            {guide.responsesFirst && (
              <span className="text-muted-foreground text-xs">
                {t(
                  model.supported_endpoint_types?.includes("openai-response")
                    ? "DOCS.SETUP_GUIDE.COMPAT_RESPONSES"
                    : "DOCS.SETUP_GUIDE.COMPAT_CHAT_COMPLETIONS",
                )}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  ) : (
    <p className="text-muted-foreground mt-2 text-sm">
      {catalog
        ? t("STUDIO.CREATE.NO_MODELS")
        : t("DOCS.SETUP_GUIDE.MODELS_UNAVAILABLE")}{" "}
      <Link href="/models" className="underline">
        {t("DOCS_INDEX.FALLBACK_MODELS")}
      </Link>
    </p>
  );
  return (
    <TOCLayout toc={toc} aiPrompt={aiPrompt}>
      <div className="mx-auto max-w-3xl px-5 py-5 [overflow-wrap:anywhere] sm:px-7 sm:py-9 [&_h2]:scroll-mt-20 [&_li]:scroll-mt-20">
        <nav
          aria-label="Breadcrumb"
          className="text-muted-foreground mb-6 flex items-center gap-1.5 text-sm"
        >
          <Link
            href="/docs/integrations"
            className="hover:text-foreground transition-colors"
          >
            {t("DOCS_INDEX.TITLE")}
          </Link>
          <Icon name="chevron-right" className="h-3 w-3 shrink-0" />
          <span className="text-foreground">{t(guide.badgeKey)}</span>
        </nav>
        <div className="flex items-center gap-3">
          <span aria-hidden className="shrink-0">
            <GuideIcon
              iconKey={guide.iconKey}
              logoSrc={guide.logoSrc}
              logoBg={guide.logoBg}
              logoMono={guide.logoMono}
              accentClass={guide.color.accent}
              size={30}
            />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {t(guide.titleKey, APP_VALUES)}
          </h1>
        </div>
        <p
          className="text-muted-foreground mt-3 max-w-prose leading-relaxed"
          id="overview"
        >
          {inlineCode(t(guide.subtitleKey, APP_VALUES))}
        </p>

        {guide.notice ? (
          <Callout
            type={guide.notice.type}
            title={t(guide.notice.titleKey, APP_VALUES)}
            className="mt-8"
          >
            <p>{t(guide.notice.bodyKey, APP_VALUES)}</p>
            {noticeGuides.length > 0 ? (
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {noticeGuides.map((g) => (
                  <Link
                    key={g.slug}
                    href={g.href}
                    className="text-foreground underline underline-offset-4"
                  >
                    {t(g.titleKey, APP_VALUES)}
                  </Link>
                ))}
              </p>
            ) : null}
          </Callout>
        ) : null}

        {!compact && (
          <nav
            aria-label={t("DOCS.SETUP_GUIDE.TOC_STEPS")}
            className="text-primary mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium"
          >
            {hasSteps && (
              <a href="#step-1" className="py-1 hover:underline">
                {t("DOCS.SETUP_GUIDE.TOC_STEPS")} ↓
              </a>
            )}
            <Link href="/token" className="py-1 hover:underline">
              {t("DOCS_PLATFORM.QUICKSTART.H_API_KEY")} →
            </Link>
            {troubleshooting.length > 0 && (
              <a href="#troubleshooting" className="py-1 hover:underline">
                {t("DOCS.SETUP_GUIDE.TROUBLESHOOTING")} ↓
              </a>
            )}
          </nav>
        )}
        <section
          className={
            compact
              ? "mt-9 sm:mt-12"
              : "bg-muted border-primary/60 mt-4 rounded-md border-s-2 px-4 py-3"
          }
        >
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="text-lg font-semibold" id="quick-config">
              {t("DOCS.SETUP_GUIDE.QUICK_CONFIG")}
            </h2>
            {content.install && (
              <a
                className="text-muted-foreground hover:text-primary scroll-mt-20 py-1 text-sm underline underline-offset-4"
                id="installation"
                href={content.install.url}
              >
                {content.install.label} ↗
              </a>
            )}
            {isOpenCode && (
              <a
                className="text-muted-foreground hover:text-primary py-1 text-sm underline underline-offset-4"
                href="https://opencode.ai/docs/providers"
              >
                opencode.ai ↗
              </a>
            )}
          </div>
          {overview && (
            <p className="text-muted-foreground mb-4 max-w-prose text-[15px] leading-7">
              {inlineCode(overview)}
            </p>
          )}
          {compact ? (
            <>
              <p className="text-muted-foreground flex flex-wrap items-baseline gap-x-3 text-sm">
                {guide.quickConfig?.[0]?.label ??
                  t("DOCS.SETUP_GUIDE.BASE_URL_LABEL")}
                <code className="text-foreground select-all">
                  {guide.baseUrl}
                </code>
              </p>
              <div className="mt-3 flex flex-wrap items-start gap-x-4 text-sm font-medium sm:gap-x-6">
                {content.illustrated && (
                  <details className="min-w-0 open:w-full">
                    <summary className="hover:text-primary cursor-pointer py-2">
                      {t("NAV.MODELS")}
                    </summary>
                    <div className="scroll-mt-32" id="models">
                      {modelList}
                    </div>
                  </details>
                )}
                <Link
                  href="/token"
                  className="text-primary py-2 underline underline-offset-4"
                >
                  {t("DOCS_PLATFORM.QUICKSTART.H_API_KEY")}
                </Link>
                {isOpenCode && (
                  <a
                    href="#opencode-v1"
                    className="hover:text-primary py-2 underline underline-offset-4"
                  >
                    OpenCode 1.x
                  </a>
                )}
                {content.illustrated && (
                  <Link
                    href="/pricing"
                    className="hover:text-primary py-2 underline underline-offset-4"
                  >
                    {t("NAV.PRICING")}
                  </Link>
                )}
              </div>
            </>
          ) : (
            <ApiKeyCodeBlock
              html={await highlightCode(quickConfigCode, "text")}
              code={quickConfigCode}
              language="text"
              placeholder={placeholder}
            />
          )}
        </section>

        {hasCompat && !compact ? (
          <section className="mt-4">
            <h2 className="sr-only" id="compatibility">
              {t("DOCS.SETUP_GUIDE.COMPATIBILITY")}
            </h2>
            <div className="flex flex-wrap gap-2">
              {COMPAT_ROWS.filter((row) => guide.compatibility[row.key]).map(
                (row) => (
                  <Badge key={row.key} variant="secondary">
                    {t(row.labelKey)}
                  </Badge>
                ),
              )}
            </div>
            {protocolNoteKey ? (
              <p
                className="text-muted-foreground mt-3 text-sm"
                data-protocol-note
              >
                {t(protocolNoteKey, { client: clientName })}
              </p>
            ) : null}
          </section>
        ) : null}

        {!compact && (
          <section className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold" id="models">
                {t("DOCS.SETUP_GUIDE.MODELS_TITLE", { app: clientName })}
              </h2>
              <Link
                href="/models"
                className="text-primary text-sm underline-offset-4 hover:underline"
              >
                {t("NAV.MODELS")} →
              </Link>
            </div>
            {modelList}
          </section>
        )}
        <div className="text-muted-foreground mt-1 flex flex-wrap gap-x-5 text-sm lg:hidden">
          {compact && (
            <details className="open:w-full">
              <summary className="hover:text-primary cursor-pointer py-2">
                {toc.title}
              </summary>
              <nav aria-label={toc.title} className="mb-3 flex flex-col">
                {toc.items.map((item) => (
                  <a
                    key={item.url}
                    href={item.url}
                    className={
                      item.depth === 3
                        ? "py-2 ps-4 hover:underline"
                        : "text-foreground py-2 font-medium hover:underline"
                    }
                  >
                    {item.title}
                  </a>
                ))}
              </nav>
            </details>
          )}
          <details className="min-w-0 open:w-full">
            <summary className="hover:text-primary cursor-pointer py-2">
              {t("DOCS.SETUP_GUIDE.AI_COPY_TITLE")}
            </summary>
            <SetupPromptCopy prompt={aiPrompt} />
          </details>
        </div>

        {hasSteps ? (
          <section
            id="steps"
            className="border-border mt-7 scroll-mt-20 border-t pt-9 sm:mt-10 sm:pt-12 [&_pre]:break-normal! [&_pre]:wrap-anywhere"
          >
            <h2 className={compact ? "sr-only" : "mb-4 text-xl font-semibold"}>
              {t("DOCS.SETUP_GUIDE.STEPS")}
            </h2>
            <ol className="space-y-12 text-[15px] leading-7 sm:space-y-16 sm:text-base sm:leading-7">
              {steps.map((step, idx) => (
                <li
                  key={step.title}
                  id={`step-${idx + 1}`}
                  className="relative sm:flex sm:gap-4"
                >
                  <span
                    aria-hidden
                    className="bg-primary/10 text-primary absolute top-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-sm font-semibold sm:relative"
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3
                      id={step.anchor}
                      className="text-foreground scroll-mt-20 ps-9 text-lg font-semibold sm:ps-0 sm:text-xl"
                    >
                      {step.title}
                    </h3>
                    {!step.code?.chatValue && (
                      <StepInstructions body={step.body} />
                    )}
                    {step.code?.chatValue ? (
                      <>
                        {!models.length && (
                          <p className="text-foreground mt-3 text-sm font-medium">
                            {catalog
                              ? t("STUDIO.CREATE.NO_MODELS")
                              : t("DOCS.SETUP_GUIDE.MODELS_UNAVAILABLE")}
                          </p>
                        )}
                        <OpenCodeConfig
                          models={models.map((m) => ({
                            id: m.model_name,
                            vendor: m.vendor || m.model_name,
                            free: !!m.is_free,
                            chat: !!m.supported_endpoint_types?.includes(
                              "openai",
                            ),
                            responses:
                              !!m.supported_endpoint_types?.includes(
                                "openai-response",
                              ),
                          }))}
                          chat={step.code.chatValue}
                          responses={step.code.value}
                        >
                          <StepInstructions body={step.body} />
                        </OpenCodeConfig>
                      </>
                    ) : step.code && stepCodeHtml[idx] ? (
                      <div className="mt-5">
                        <ApiKeyCodeBlock
                          html={stepCodeHtml[idx]}
                          code={fillCode(step.code.value)}
                          language={step.code.lang}
                          placeholder={placeholder}
                        />
                      </div>
                    ) : null}
                    {compact && idx === steps.length - 1 && (
                      <Link
                        href="/logs"
                        className="text-primary mt-2 inline-block py-1 text-sm underline underline-offset-4"
                      >
                        {t("SIDEBAR.LOGS")} →
                      </Link>
                    )}
                    {stepOsVariants[idx] && (
                      <div className="mt-5">
                        <OSCodeBlock
                          variants={stepOsVariants[idx]}
                          placeholder={placeholder}
                        />
                      </div>
                    )}
                    {step.image && (
                      <div className="mt-5">
                        <DocImage
                          {...step.image}
                          alt={step.alt ?? step.title}
                        />
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>

            {/* CLI shell quickstart (OS tabs) when present */}
            {osVariants ? (
              <div className="mt-8">
                <OSCodeBlock variants={osVariants} placeholder={placeholder} />
              </div>
            ) : null}
          </section>
        ) : osVariants ? (
          <section className="mt-6">
            <h2
              className="border-border mb-4 border-t pt-5 text-xl font-semibold"
              id="steps"
            >
              {t("DOCS.SETUP_GUIDE.STEPS")}
            </h2>
            <OSTabs
              windowsContent={
                <ApiKeyCodeBlock
                  html={osVariants[OS.WINDOWS].html}
                  code={osVariants[OS.WINDOWS].code}
                  language="powershell"
                  placeholder={placeholder}
                />
              }
              macosContent={
                <ApiKeyCodeBlock
                  html={osVariants[OS.MACOS].html}
                  code={osVariants[OS.MACOS].code}
                  language="bash"
                  placeholder={placeholder}
                />
              }
              linuxContent={
                <ApiKeyCodeBlock
                  html={osVariants[OS.LINUX].html}
                  code={osVariants[OS.LINUX].code}
                  language="bash"
                  placeholder={placeholder}
                />
              }
            />
          </section>
        ) : null}

        {sections.map((section, sectionIdx) => {
          const title = (
            <h2 className="inline text-lg font-semibold" id={section.id}>
              {t(section.titleKey, APP_VALUES)}
            </h2>
          );
          const body = (
            <>
              <p className="text-muted-foreground mt-2 mb-5 text-sm leading-relaxed">
                {inlineCode(t(section.descKey, APP_VALUES))}
              </p>
              <ol className="space-y-12 text-[15px] leading-7 sm:space-y-16 sm:text-base sm:leading-7">
                {section.steps.map((step, idx) => {
                  const html = sectionCode[sectionIdx].html[idx];
                  const os = sectionCode[sectionIdx].os[idx];
                  return (
                    <li
                      key={step.titleKey}
                      id={
                        step.titleKey === "DOCS.OPENCODE.LEGACY_STEP_TITLE"
                          ? "legacy-chat-completions"
                          : undefined
                      }
                      className="relative sm:flex sm:gap-4"
                    >
                      <span
                        aria-hidden
                        className="bg-primary/10 text-primary absolute top-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-sm font-semibold sm:relative"
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-foreground ps-9 text-lg font-semibold sm:ps-0 sm:text-xl">
                          {t(step.titleKey, APP_VALUES)}
                        </h3>
                        <p className="mt-3 max-w-prose">
                          {inlineCode(t(step.bodyKey, APP_VALUES))}
                        </p>
                        {step.code && html ? (
                          <div className="mt-3">
                            <ApiKeyCodeBlock
                              html={html}
                              code={fillCode(step.code.value)}
                              language={step.code.lang}
                              placeholder={placeholder}
                            />
                          </div>
                        ) : null}
                        {os ? (
                          <div className="mt-3">
                            <OSCodeBlock
                              variants={os}
                              placeholder={placeholder}
                            />
                          </div>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </>
          );
          return compact ? (
            <details
              key={section.id}
              className="border-border mt-12 border-y py-5"
            >
              <summary className="hover:text-primary cursor-pointer">
                {title}
              </summary>
              {body}
            </details>
          ) : (
            <section className="mt-9" key={section.id}>
              {title}
              {body}
            </section>
          );
        })}

        {props.children}
        {hasGotchas ? (
          <section className="mt-14">
            <h2 className="mb-4 text-xl font-semibold" id="gotchas">
              {t("DOCS.SETUP_GUIDE.GOTCHAS")}
            </h2>
            <ul className="text-muted-foreground max-w-prose space-y-5 text-[15px] leading-7">
              {issues.map((issue) => (
                <li key={issue} className="flex gap-2">
                  <span className="text-foreground" aria-hidden>
                    !
                  </span>
                  <span>{inlineCode(issue)}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {troubleshooting.length > 0 ? (
          <section className="mt-14">
            <h2 className="mb-4 text-xl font-semibold" id="troubleshooting">
              {t("DOCS.SETUP_GUIDE.TROUBLESHOOTING")}
            </h2>
            <div className="divide-border divide-y sm:hidden">
              {troubleshooting.map((row) => (
                <details
                  className="py-3 text-sm leading-relaxed [overflow-wrap:anywhere]"
                  key={row.symptomKey}
                >
                  <summary className="cursor-pointer font-medium">
                    {t(row.symptomKey, APP_VALUES)}
                  </summary>
                  <p className="text-muted-foreground mt-2">
                    {t(row.checkKey, APP_VALUES)}
                  </p>
                  <p className="mt-2">{t(row.fixKey, fixValues)}</p>
                </details>
              ))}
            </div>
            <div className="hidden sm:block">
              <table className="border-border w-full table-fixed border-collapse text-sm [overflow-wrap:anywhere]">
                <thead>
                  <tr className="border-border border-b">
                    {(
                      [
                        "DOCS.SETUP_GUIDE.TS_COL_SYMPTOM",
                        "DOCS.SETUP_GUIDE.TS_COL_CHECK",
                        "DOCS.SETUP_GUIDE.TS_COL_FIX",
                      ] as const
                    ).map((key) => (
                      <th
                        key={key}
                        scope="col"
                        className="text-muted-foreground px-3 py-3 text-left font-semibold"
                      >
                        {t(key)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {troubleshooting.map((row) => (
                    <tr key={row.symptomKey} className="align-top">
                      <th
                        scope="row"
                        className="text-foreground px-3 py-3 text-left font-medium"
                      >
                        {t(row.symptomKey, APP_VALUES)}
                      </th>
                      <td className="text-muted-foreground px-3 py-3">
                        {t(row.checkKey, APP_VALUES)}
                      </td>
                      <td className="text-muted-foreground px-3 py-3">
                        {t(row.fixKey, fixValues)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {faq.length > 0 ? (
          <section className="mt-14">
            <h2 className="mb-4 text-xl font-semibold" id="faq">
              {t("DOCS.SETUP_GUIDE.FAQ")}
            </h2>
            <dl className="space-y-5 text-sm">
              {faq.map((item) => (
                <div key={item.questionKey}>
                  <dt className="text-foreground font-medium">
                    {t(item.questionKey, APP_VALUES)}
                  </dt>
                  <dd className="text-muted-foreground mt-1">
                    {t(item.answerKey, APP_VALUES)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        {verification ? (
          <section className="mt-14">
            <h2 className="mb-4 text-xl font-semibold" id="verified">
              {t("DOCS.SETUP_GUIDE.VERIFIED_TITLE")}
            </h2>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-[auto_1fr]">
              {verification.version ? (
                <>
                  <dt className="text-muted-foreground">
                    {t("DOCS.SETUP_GUIDE.VERIFIED_VERSION")}
                  </dt>
                  <dd className="text-foreground">{verification.version}</dd>
                </>
              ) : null}
              <dt className="text-muted-foreground">
                {t("DOCS.SETUP_GUIDE.VERIFIED_PROTOCOL")}
              </dt>
              <dd className="text-foreground">{promptValues.protocol}</dd>
              <dt className="text-muted-foreground">
                {t("DOCS.SETUP_GUIDE.VERIFIED_REVIEWED")}
              </dt>
              <dd className="text-foreground">
                <time dateTime={verification.reviewed}>{reviewedDate}</time>
              </dd>
              <dt className="text-muted-foreground">
                {t("DOCS.SETUP_GUIDE.VERIFIED_SOURCES")}
              </dt>
              <dd>
                <ul className="space-y-1">
                  {verification.sources.map((source) => (
                    <li key={source.url}>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-foreground underline underline-offset-4"
                      >
                        {source.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </dd>
            </dl>
            <p className="text-muted-foreground mt-4 text-sm">
              {t("DOCS.SETUP_GUIDE.STATUS_DOCS_ONLY", APP_VALUES)}
            </p>
          </section>
        ) : null}

        {relatedGuides.length > 0 ? (
          <section className="mt-14">
            <h2 className="mb-4 text-lg font-semibold">
              {t("DOCS.SETUP_GUIDE.RELATED_GUIDES")}
            </h2>
            <ul className="space-y-2 text-sm">
              {relatedGuides.map((g) => (
                <li key={g.slug}>
                  <Link href={g.href} className="underline underline-offset-4">
                    {t(g.titleKey, APP_VALUES)}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {relatedPosts.length > 0 ? (
          <section className="mt-14">
            <h2 className="mb-4 text-lg font-semibold">{t("BLOG.RELATED")}</h2>
            <ul className="space-y-2 text-sm">
              {relatedPosts.map((post) => (
                <li key={post.slug}>
                  <Link
                    href={{
                      pathname: "/blog/[slug]",
                      params: { slug: post.slug },
                    }}
                    className="underline underline-offset-4"
                  >
                    {translated(t, post).title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="border-border mt-16 border-t pt-12 text-center">
          <GetStartedButton
            translationKey="DOCS.GENERATE_API_KEY"
            authedTranslationKey="DOCS.GENERATE_API_KEY"
          />
          <Button
            nativeButton={false}
            variant="outline"
            className="ml-3"
            render={<Link href="/models" />}
          >
            {t("NAV.MODELS")}
          </Button>
        </section>
      </div>
    </TOCLayout>
  );
}
