import { ApiKeyCodeBlock } from "@/components/elements/code/api-key-code-block";
import { highlightCode } from "@/components/elements/code/code-block";
import { Callout } from "@/components/elements/content/callout";
import { PageHeader } from "@/components/elements/content/page-header";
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
import {
  getCachedFreeChatModels,
  getCachedPaidChatModels,
  getDocsApiKey,
  getModelTokenLimits,
} from "@/lib/api/page-data";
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
  guideProtocol,
  guideProtocolNoteKey,
  setupPromptValues,
} from "./setup-prompt";
import { SetupPromptCopy } from "./setup-prompt-copy";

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

export async function SetupGuideTemplate(props: { guide: SetupGuide }) {
  const guide = props.guide;
  const t = await getTranslations();
  const locale = await serverLocale();
  const siteOrigin = await getRequestSiteOrigin();
  const docs = await getDocsApiKey();
  const freeList = await getCachedFreeChatModels(5);
  // An empty free tier must not leave a "best free models" heading over
  // nothing: fall back to recent paid models under a neutral heading.
  const hasFree = freeList.length > 0;
  const modelList = hasFree ? freeList : await getCachedPaidChatModels(5);
  const listed = modelList.map((m) => m.name);
  const models = listed.length > 0 ? listed : guide.recommendedModels;
  const vendorOf = new Map(modelList.map((m) => [m.name, m.vendor]));

  const hasSteps = guide.steps.length > 0;
  const hasCompat = COMPAT_ROWS.some((row) => guide.compatibility[row.key]);
  const hasGotchas = (guide.gotchaKeys?.length ?? 0) > 0;
  const faq = guide.faq ?? [];
  const relatedPosts = getGuideRelatedPosts(guide.slug);

  const quickConfigCode = [
    ...guideAddressLines(guide).map(
      (line) =>
        `${line.label ?? t("DOCS.SETUP_GUIDE.BASE_URL_LABEL")}: ${line.value}`,
    ),
    `${t("DOCS.SETUP_GUIDE.API_KEY_LABEL")}: ${docs.placeholder}`,
  ].join("\n");

  const clientName = t(guide.badgeKey, APP_VALUES);
  const protocolNoteKey = guideProtocolNoteKey(guide);
  const aiPrompt = t(
    "DOCS.SETUP_GUIDE.AI_PROMPT",
    setupPromptValues(guide, locale, clientName, siteOrigin),
  );

  const sections = [
    ...(guide.install ? [{ id: "install", ...guide.install }] : []),
    ...(guide.sections ?? []),
  ];
  const troubleshooting = guide.troubleshooting ?? [];
  const linkedGuides = (slugs: string[] | undefined) =>
    (slugs ?? [])
      .map((slug) => getSetupGuide(slug))
      .filter((g): g is SetupGuide => g !== undefined);
  const relatedGuides = linkedGuides(guide.relatedGuides);
  const noticeGuides = linkedGuides(guide.notice?.guides);
  const reviewedDate = guide.verification
    ? new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      }).format(dayjs(guide.verification.reviewed).toDate())
    : null;

  const hasOverview = t.has(docKey(guide.i18nPrefix, "OVERVIEW_DESC"));

  const h2 = (title: string, url: string): TOCItemType => ({
    title,
    url,
    depth: 2,
  });
  const tocItems: TOCItemType[] = [
    ...(hasOverview
      ? [h2(t("DOCS.SETUP_GUIDE.TOC_OVERVIEW"), "#overview")]
      : []),
    h2(t("DOCS.SETUP_GUIDE.TOC_QUICK_CONFIG"), "#quick-config"),
    ...(hasCompat
      ? [h2(t("DOCS.SETUP_GUIDE.TOC_COMPATIBILITY"), "#compatibility")]
      : []),
    ...(hasSteps
      ? [
          h2(t("DOCS.SETUP_GUIDE.TOC_STEPS"), "#steps"),
          ...guide.steps.map((step, idx) => ({
            title: t(step.titleKey, APP_VALUES),
            url: `#step-${idx + 1}`,
            depth: 3,
          })),
        ]
      : []),
    ...sections.map((section) =>
      h2(t(section.titleKey, APP_VALUES), `#${section.id}`),
    ),
    h2(t("DOCS.SETUP_GUIDE.TOC_MODELS"), "#models"),
    ...(hasGotchas ? [h2(t("DOCS.SETUP_GUIDE.TOC_GOTCHAS"), "#gotchas")] : []),
    ...(troubleshooting.length > 0
      ? [h2(t("DOCS.SETUP_GUIDE.TROUBLESHOOTING"), "#troubleshooting")]
      : []),
    ...(faq.length > 0 ? [h2(t("DOCS.SETUP_GUIDE.TOC_FAQ"), "#faq")] : []),
    ...(guide.verification
      ? [h2(t("DOCS.SETUP_GUIDE.VERIFIED_TITLE"), "#verified")]
      : []),
  ];

  const toc = createTOC(tocItems, t("DOCS.TOC_TITLE"));

  const osVariants = guide.quickStart
    ? await buildOSVariants({
        windows: { code: guide.quickStart[OS.WINDOWS], language: "powershell" },
        macos: { code: guide.quickStart[OS.MACOS], language: "bash" },
        linux: { code: guide.quickStart[OS.LINUX], language: "bash" },
      })
    : null;

  // OpenCode needs every model spelled out in its config, so the sample block
  // is filled with real ids rather than a placeholder. Without a limit it
  // assumes a small window and compacts the session long before the real one.
  const limits = guide.steps.some((s) =>
    s.code?.value.includes("__FREE_MODEL_KEYS__"),
  )
    ? await getModelTokenLimits(models)
    : new Map<string, { context: number; output?: number }>();
  const freeModelKeys = models
    .map((id) => {
      const limit = limits.get(id);
      if (!limit) return `        "${id}": {}`;
      const output = limit.output ?? Math.min(limit.context, 32768);
      return `        "${id}": { "limit": { "context": ${limit.context}, "output": ${output} } }`;
    })
    .join(",\n");
  const fillCode = (value: string) =>
    value.replace("__FREE_MODEL_KEYS__", freeModelKeys);

  const stepCodeHtml = await Promise.all(
    guide.steps.map((step) =>
      step.code
        ? highlightCode(fillCode(step.code.value), step.code.lang)
        : null,
    ),
  );

  const osInput = (c: { lang: string; value: string }) => ({
    code: c.value,
    language: c.lang,
  });
  const osVariantsFor = (steps: SetupStep[]) =>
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
  const stepOsVariants = await osVariantsFor(guide.steps);

  const sectionCode = await Promise.all(
    sections.map(async (section) => ({
      html: await Promise.all(
        section.steps.map((step) =>
          step.code ? highlightCode(step.code.value, step.code.lang) : null,
        ),
      ),
      os: await osVariantsFor(section.steps),
    })),
  );

  return (
    <TOCLayout toc={toc} aiPrompt={aiPrompt}>
      <div className="mx-auto max-w-3xl px-6 py-16">
        <nav
          aria-label="Breadcrumb"
          className="text-muted-foreground mb-8 flex items-center justify-center gap-1.5 font-mono text-[11px] tracking-wide"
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
        <div className="mb-6 flex justify-center">
          <div className="relative">
            <div
              className={`absolute inset-0 ${guide.color.glow} rounded-full blur-xl`}
            />
            <GuideIcon
              iconKey={guide.iconKey}
              logoSrc={guide.logoSrc}
              logoBg={guide.logoBg}
              logoMono={guide.logoMono}
              accentClass={guide.color.accent}
              size={64}
            />
          </div>
        </div>
        <PageHeader
          badge={t(guide.badgeKey, APP_VALUES)}
          title={t(guide.titleKey, APP_VALUES)}
          subtitle={t(guide.subtitleKey, APP_VALUES)}
          color={
            guide.color.accent.startsWith("text-")
              ? undefined
              : guide.color.accent
          }
        />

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

        {/* Overview (only when the guide defines a description) */}
        {hasOverview && (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="overview">
              {t("DOCS.SETUP_GUIDE.OVERVIEW")}
            </h2>
            <p className="text-muted-foreground text-sm">
              {t(docKey(guide.i18nPrefix, "OVERVIEW_DESC"), APP_VALUES)}
            </p>
          </section>
        )}

        <section className="mt-12">
          <SetupPromptCopy prompt={aiPrompt} />
        </section>

        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-semibold" id="quick-config">
            {t("DOCS.SETUP_GUIDE.QUICK_CONFIG")}
          </h2>
          <p className="text-muted-foreground mb-4 text-sm">
            {t("DOCS.SETUP_GUIDE.QUICK_CONFIG_DESC")}
          </p>
          <ApiKeyCodeBlock
            html={await highlightCode(quickConfigCode, "text")}
            code={quickConfigCode}
            language="text"
            placeholder={docs.placeholder}
          />
        </section>

        {hasCompat ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="compatibility">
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

        {hasSteps ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="steps">
              {t("DOCS.SETUP_GUIDE.STEPS")}
            </h2>
            <ol className="text-muted-foreground space-y-6 text-sm">
              {guide.steps.map((step, idx) => (
                <li
                  key={step.titleKey}
                  id={`step-${idx + 1}`}
                  className="flex gap-3"
                >
                  <span className="bg-muted text-foreground inline-flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <strong className="text-foreground">
                      {t(step.titleKey, APP_VALUES)}
                    </strong>
                    <p className="mt-1">{t(step.bodyKey, APP_VALUES)}</p>
                    {step.code && stepCodeHtml[idx] ? (
                      <div className="mt-3">
                        <ApiKeyCodeBlock
                          html={stepCodeHtml[idx]}
                          code={fillCode(step.code.value)}
                          language={step.code.lang}
                          placeholder={docs.placeholder}
                        />
                      </div>
                    ) : null}
                    {stepOsVariants[idx] ? (
                      <div className="mt-3">
                        <OSCodeBlock
                          variants={stepOsVariants[idx]}
                          placeholder={docs.placeholder}
                        />
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>

            {/* CLI shell quickstart (OS tabs) when present */}
            {osVariants ? (
              <div className="mt-8">
                <OSCodeBlock
                  variants={osVariants}
                  placeholder={docs.placeholder}
                />
              </div>
            ) : null}
          </section>
        ) : osVariants ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="steps">
              {t("DOCS.SETUP_GUIDE.STEPS")}
            </h2>
            <OSTabs
              windowsContent={
                <ApiKeyCodeBlock
                  html={osVariants[OS.WINDOWS].html}
                  code={osVariants[OS.WINDOWS].code}
                  language="powershell"
                  placeholder={docs.placeholder}
                />
              }
              macosContent={
                <ApiKeyCodeBlock
                  html={osVariants[OS.MACOS].html}
                  code={osVariants[OS.MACOS].code}
                  language="bash"
                  placeholder={docs.placeholder}
                />
              }
              linuxContent={
                <ApiKeyCodeBlock
                  html={osVariants[OS.LINUX].html}
                  code={osVariants[OS.LINUX].code}
                  language="bash"
                  placeholder={docs.placeholder}
                />
              }
            />
          </section>
        ) : null}

        {sections.map((section, sectionIdx) => (
          <section className="mt-12" key={section.id}>
            <h2 className="mb-4 text-2xl font-semibold" id={section.id}>
              {t(section.titleKey, APP_VALUES)}
            </h2>
            <p className="text-muted-foreground mb-6 text-sm">
              {t(section.descKey, APP_VALUES)}
            </p>
            <ol className="text-muted-foreground space-y-6 text-sm">
              {section.steps.map((step, idx) => {
                const html = sectionCode[sectionIdx].html[idx];
                const os = sectionCode[sectionIdx].os[idx];
                return (
                  <li key={step.titleKey} className="flex gap-3">
                    <span className="bg-muted text-foreground inline-flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <strong className="text-foreground">
                        {t(step.titleKey, APP_VALUES)}
                      </strong>
                      <p className="mt-1">{t(step.bodyKey, APP_VALUES)}</p>
                      {step.code && html ? (
                        <div className="mt-3">
                          <ApiKeyCodeBlock
                            html={html}
                            code={step.code.value}
                            language={step.code.lang}
                            placeholder={docs.placeholder}
                          />
                        </div>
                      ) : null}
                      {os ? (
                        <div className="mt-3">
                          <OSCodeBlock
                            variants={os}
                            placeholder={docs.placeholder}
                          />
                        </div>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}

        {/* Recommended models (runtime free-model list) */}
        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-semibold" id="models">
            {t(
              hasFree
                ? "DOCS.SETUP_GUIDE.BEST_FREE_MODELS"
                : "DOCS.SETUP_GUIDE.MODELS_TITLE",
              { app: clientName },
            )}
          </h2>
          <p className="text-muted-foreground mb-4 text-sm">
            {t(
              hasFree
                ? "DOCS.SETUP_GUIDE.RECOMMENDED_MODELS_DESC"
                : "DOCS.SETUP_GUIDE.MODELS_DESC",
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {models.map((model) => (
              <Badge
                key={model}
                variant="outline"
                className="hover:bg-muted/50 font-mono"
                render={
                  <Link
                    href={modelHref(model, vendorOf.get(model))}
                    prefetch={false}
                  />
                }
              >
                {model}
              </Badge>
            ))}
          </div>
        </section>

        {hasGotchas ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="gotchas">
              {t("DOCS.SETUP_GUIDE.GOTCHAS")}
            </h2>
            <ul className="text-muted-foreground space-y-3 text-sm">
              {guide.gotchaKeys!.map((key) => (
                <li key={key} className="flex gap-2">
                  <span className="text-foreground" aria-hidden>
                    !
                  </span>
                  <span>{t(key, APP_VALUES)}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {troubleshooting.length > 0 ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="troubleshooting">
              {t("DOCS.SETUP_GUIDE.TROUBLESHOOTING")}
            </h2>
            <div className="overflow-x-auto">
              <table className="border-border w-full border-collapse text-sm">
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
                        {t(row.fixKey, APP_VALUES)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {faq.length > 0 ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="faq">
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

        {guide.verification ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="verified">
              {t("DOCS.SETUP_GUIDE.VERIFIED_TITLE")}
            </h2>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-[auto_1fr]">
              {guide.verification.version ? (
                <>
                  <dt className="text-muted-foreground">
                    {t("DOCS.SETUP_GUIDE.VERIFIED_VERSION")}
                  </dt>
                  <dd className="text-foreground">
                    {guide.verification.version}
                  </dd>
                </>
              ) : null}
              <dt className="text-muted-foreground">
                {t("DOCS.SETUP_GUIDE.VERIFIED_PROTOCOL")}
              </dt>
              <dd className="text-foreground">
                {guideProtocol(guide.compatibility, guide.responsesFirst)}
              </dd>
              <dt className="text-muted-foreground">
                {t("DOCS.SETUP_GUIDE.VERIFIED_REVIEWED")}
              </dt>
              <dd className="text-foreground">
                <time dateTime={guide.verification.reviewed}>
                  {reviewedDate}
                </time>
              </dd>
              <dt className="text-muted-foreground">
                {t("DOCS.SETUP_GUIDE.VERIFIED_SOURCES")}
              </dt>
              <dd>
                <ul className="space-y-1">
                  {guide.verification.sources.map((source) => (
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
          <section className="mt-12">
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
          <section className="mt-12">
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
