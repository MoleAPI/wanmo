import {
  billingMethod,
  EMPTY_METADATA,
  fixedPriceUnitLabel,
} from "@/lib/api/model-modality";
import { CopyButton } from "@/components/elements/code/copy-button";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import {
  findContextTag,
  findSimilarModels,
  modelDisplayName,
  resolveModelPricing,
  vendorDisplayName,
} from "@/lib/api/pricing";
import { deriveOutputModality } from "@/lib/api/model-modality";
import type { PricingCatalogModel } from "@/openapi";
import type { ModelDetailData } from "@/lib/validation/data-policy";
import { getVendorTheme } from "@/lib/config/vendor-registry";
import { env } from "@/lib/config/env";
import type { TranslationKey } from "@/lib/config/constants";
import { modelHref } from "@/lib/utils/base";
import {
  discountPercent,
  formatPrice,
  formatTokenCount,
} from "@/lib/utils/format/number";
import { formatMsDate, formatYearMonth } from "@/lib/utils/format/date";
import { cn } from "@/lib/utils";
import { getDocsApiKey } from "@/lib/api/page-data";
import {
  defaultStudioParams,
  estimateStudioCost,
  studioCapabilities,
  studioParamPills,
} from "@/lib/studio/studio-params";
import { usesInputsForOwnPurposes } from "@/lib/api/own-purpose";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { AtCapacityBanner } from "./header/at-capacity-banner";
import { OwnPurposeNotice } from "./header/own-purpose-notice";
import { ModelDescription } from "./header/model-description";
import { ModelFaq } from "./header/model-faq";
import { ModelHeaderChips, ModelMetaStats } from "./header/model-header-chips";
import { ModelLiveStats } from "./header/model-live-stats";
import { GridPricingTable } from "./pricing/grid-pricing-table";
import { GroupPricingSection } from "./pricing/group-pricing-section";
import { PriceHistory } from "./pricing/price-history";
import { hasAnyParameter } from "./header/capability-helpers";
import { ModelBreadcrumb } from "./header/model-breadcrumb";
import { BenchmarksSection } from "./tabs/benchmarks-section";
import { ModelConsentSection } from "./model-consent-section";
import { ModelCrossLinks } from "./model-cross-links";
import { ModelQuickGeneratePanel } from "./model-quick-generate-panel";
import { SectionHeading } from "./shared/section-heading";
import { ModelRankingSection } from "./tabs/model-ranking-section";
import { PerfUptimePanel } from "./tabs/perf-uptime-panel";
import { SupportedParameters } from "./tabs/supported-parameters";
import { TryInChatButton } from "./header/try-in-chat-button";
import { WatchModelButton } from "./header/watch-model-button";
import { CompareSiblingsSection } from "./seo/compare-siblings-section";
import { HowToCallSection } from "./seo/how-to-call-section";
import {
  modelApiTarget,
  modelSeoFaqItems,
  pickSiblingModels,
  SEO_CAPABILITY_LABEL,
  seoCapabilities,
} from "./seo/model-seo";
import { OfficialReference } from "./seo/official-reference";
import { SeoHeading } from "./seo/seo-heading";
import { UseCasesSection } from "./seo/use-cases-section";
import { WhyWanmoSection } from "./seo/why-wanmo-section";

interface ModelDetailProps {
  model: ModelDetailData;
  // Sibling selection, similar models and cross links read the full catalog.
  models: PricingCatalogModel[];
  groupRatioMap: Record<string, number>;
  offline: boolean;
  vendorHref: string;
}

const MODALITY_LABEL: Record<
  ReturnType<typeof deriveOutputModality>,
  TranslationKey
> = {
  text: "MODELS.MODALITY.TEXT",
  image: "MODELS.MODALITY.IMAGE",
  audio: "MODELS.MODALITY.AUDIO",
  video: "MODELS.MODALITY.VIDEO",
  embeddings: "MODELS.MODALITY.EMBEDDINGS",
  decisions: "MODELS.MODALITY.DECISIONS",
};

// Capability chips the SEO row already shows; the full chip list skips them.
const SEO_COVERED_CAPS: readonly TranslationKey[] = [
  "MODELS.CAPABILITY.VISION",
  "MODELS.CAPABILITY.STREAMING",
  "MODELS.CAPABILITY.CACHE",
  "MODELS.CAPABILITY.TOOLS",
];

const CTA =
  "matrix-cta-ghost inline-flex h-10 items-center gap-2 rounded-md px-4 text-sm font-medium transition-colors";

// Section order is the SEO spec: hero, pricing, use cases, how to call, why,
// siblings, performance, FAQ. Every value comes from the catalog row.
export async function ModelDetail(props: ModelDetailProps) {
  const m = props.model;
  const t = await getTranslations();
  const locale = await getLocale();
  const docs = await getDocsApiKey();
  const meta = m.metadata ?? EMPTY_METADATA;
  const name = modelDisplayName(m);
  const contextTag = findContextTag(m);
  // Strikethrough reads a verified official list price only, never original_*.
  const official = resolveModelPricing(m);
  const siblings = pickSiblingModels(m, props.models);
  const similar = findSimilarModels(props.models, {
    model_name: m.model_name,
    vendor_id: m.vendor_id,
    tags: m.tags,
  });
  const faqItems = modelSeoFaqItems(t, {
    model: m,
    siblings,
    apiUrl: env.apiUrl,
    locale,
  });

  const theme = getVendorTheme(m.vendor);
  const endpointsDisplay = (m.supported_endpoint_types ?? []).join(", ") || "-";

  const released = m.release_ts;
  const releaseDateLabel = released ? formatMsDate(released) : "";
  const lastUpdatedMs = m.created_time ? m.created_time * 1000 : released;
  const lastUpdatedLabel = lastUpdatedMs ? formatMsDate(lastUpdatedMs) : "";
  const knowledgeCutoff = formatYearMonth(meta.knowledgeCutoff) ?? "";
  const releaseRow = (
    [
      ["calendar", t("MODEL_PAGE.RELEASE_DATE"), releaseDateLabel],
      ["clock", t("MODEL_PAGE.KNOWLEDGE_CUTOFF"), knowledgeCutoff],
      ["refresh-cw", t("MODEL_PAGE.LAST_UPDATED"), lastUpdatedLabel],
    ] as const
  )
    .filter((row) => row[2])
    .map((row) => ({ icon: row[0], label: row[1], value: row[2] }));

  const ctx = meta.contextWindow ?? meta.maxInputTokens;
  // Missing fields are left out, never estimated.
  const specs = [
    { label: t("MODEL_SEO.SPEC_VENDOR"), value: vendorDisplayName(m.vendor) },
    {
      label: t("MODEL_SEO.SPEC_MODALITY"),
      value: t(MODALITY_LABEL[deriveOutputModality(m)]),
    },
    ctx
      ? {
          label: t("MODEL_SEO.SPEC_CONTEXT"),
          value: formatTokenCount(ctx, locale),
        }
      : null,
    meta.maxOutputTokens
      ? {
          label: t("MODEL_SEO.SPEC_MAX_OUTPUT"),
          value: formatTokenCount(meta.maxOutputTokens, locale),
        }
      : null,
  ].filter((row) => row !== null);

  // Image and video models get the Quick Generate panel, by the catalog's
  // own modality. An offline model cannot be run, so it gets none.
  const studio = props.offline ? null : studioCapabilities(m);
  const studioDefaults = studio && defaultStudioParams(studio);

  const glow = theme.primary ?? "var(--muted-foreground)";
  const apiTarget = modelApiTarget(m);
  // The headline price with its unit, right in the hero (P0-2). Tiered and
  // grid models have no single figure, so only the billing line shows.
  const heroPrice =
    m.is_tiered || m.grid_pricing
      ? null
      : m.is_fixed_price || m.is_free
        ? m.is_fixed_price
          ? {
              value: formatPrice(m.is_free ? 0 : m.fixed_price),
              unit: t(FIXED_UNIT[fixedPriceUnitLabel(m)]),
            }
          : {
              value: `${formatPrice(0)} / ${formatPrice(0)}`,
              unit: t("MODEL_PAGE.PER_MILLION_IN_OUT_UNIT"),
            }
        : {
            value: `${formatPrice(m.input_price)} / ${formatPrice(m.output_price)}`,
            unit: t("MODEL_PAGE.PER_MILLION_IN_OUT_UNIT"),
          };
  // Rendered twice: above the title on phones, beside it from sm up.
  const actions = (
    <>
      <TryInChatButton
        modelName={m.model_name}
        label={t("MODEL_SEO.CTA_TRY")}
        disabled={props.offline}
      />
      <a href="#how-to-call" className={CTA}>
        <Icon name="code" className="size-4" />
        {t("MODEL_SEO.CTA_CODE")}
      </a>
      {siblings.length > 0 && (
        <a href="#compare-siblings" className={CTA}>
          <Icon name="chart-column" className="size-4" />
          {t("MODEL_SEO.CTA_COMPARE")}
        </a>
      )}
      <WatchModelButton modelName={m.model_name} />
    </>
  );

  return (
    <div className="relative mx-auto max-w-5xl px-6 pt-20 pb-16">
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 left-1/2 -z-10 h-150 w-screen -translate-x-1/2 opacity-25 dark:opacity-[0.12]"
        style={{
          background: [
            `radial-gradient(ellipse 45% 45% at 20% 12%, color-mix(in oklab, ${glow} 80%, transparent) 0%, transparent 70%)`,
            `radial-gradient(ellipse 40% 40% at 78% 10%, color-mix(in oklab, ${glow} 55%, transparent) 0%, transparent 70%)`,
            `radial-gradient(ellipse 35% 35% at 50% 50%, color-mix(in oklab, ${glow} 35%, transparent) 0%, transparent 70%)`,
          ].join(", "),
          maskImage: "linear-gradient(to bottom, black 40%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, black 40%, transparent 100%)",
        }}
      />
      <ModelBreadcrumb
        vendorName={m.vendor}
        vendorHref={props.vendorHref}
        modelName={name}
      />
      <section className="pt-8 pb-6">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={cn(
              "flex size-12 shrink-0 items-center justify-center rounded-lg border",
              theme.bg,
              theme.border,
            )}
          >
            <VendorIcon vendor={m.icon ?? m.vendor} size={28} />
          </div>
          <div className="min-w-0">
            <p className={cn("text-sm font-medium", theme.text)}>
              {vendorDisplayName(m.vendor)}
            </p>
            <h1 className="text-2xl font-semibold tracking-tight wrap-break-word sm:text-3xl">
              {t("MODEL_SEO.H1", { name })}
            </h1>
          </div>
        </div>

        <dl className="text-muted-foreground mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
          {specs.map((spec) => (
            <div key={spec.label} className="inline-flex items-center gap-1.5">
              <dt>{spec.label}</dt>
              <dd className="text-foreground/90">{spec.value}</dd>
            </div>
          ))}
          <div className="inline-flex items-center gap-1">
            <dt>{t("MODEL_SEO.SPEC_MODEL_ID")}</dt>
            <dd className="text-foreground/90 flex items-center gap-1">
              <code className="font-mono break-all">{m.model_name}</code>
              <CopyButton
                text={m.model_name}
                className="text-muted-foreground hover:text-foreground flex size-5 shrink-0 items-center justify-center transition-colors"
                iconSize="h-3 w-3"
              />
            </dd>
          </div>
        </dl>

        <ul className="mt-3 flex flex-wrap items-center gap-1.5">
          {seoCapabilities(m).map((cap) => (
            <li
              key={cap}
              className="border-border text-foreground inline-flex items-center rounded-sm border px-2 py-0.5 text-sm"
            >
              {t(SEO_CAPABILITY_LABEL[cap])}
            </li>
          ))}
        </ul>
        <div className="mt-2">
          <ModelHeaderChips
            metadata={meta}
            hideLimits
            omit={SEO_COVERED_CAPS}
          />
        </div>

        <div className="mt-5">
          {heroPrice && (
            <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-foreground font-mono text-2xl font-semibold tabular-nums">
                {heroPrice.value}
              </span>
              <span className="text-muted-foreground text-sm">
                {heroPrice.unit}
              </span>
            </p>
          )}
          <p className="text-muted-foreground mt-1 text-sm">
            <span className="text-foreground font-medium">
              {t("MODEL_PAGE.BILLING_LABEL")}
            </span>{" "}
            {t("MODEL_PAGE.BILLING_METHOD", { method: billingMethod(m) })} ·{" "}
            <code className="font-mono">{apiTarget.path}</code>
          </p>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">{actions}</div>

        {releaseRow.length > 0 && (
          <div className="text-muted-foreground mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
            {releaseRow.map((row) => (
              <span key={row.icon} className="inline-flex items-center gap-1.5">
                <Icon name={row.icon} className="size-4" />
                {row.label} {row.value}
              </span>
            ))}
          </div>
        )}

        {m.description && (
          <div className="mt-4">
            <ModelDescription text={m.description} />
          </div>
        )}

        <div className="mt-4">
          <ModelMetaStats metadata={meta} />
        </div>

        {props.offline && <AtCapacityBanner />}
        {usesInputsForOwnPurposes(m) && (
          <OwnPurposeNotice
            model={m.model_name}
            groupProviders={m.group_providers ?? {}}
          />
        )}
      </section>

      {studio && studioDefaults && (
        <ModelQuickGeneratePanel
          modelName={m.model_name}
          mediaType={studio.mediaType}
          modes={studio.modes}
          defaults={studioDefaults}
          pills={studioParamPills(studioDefaults)}
          price={estimateStudioCost(m)}
        />
      )}

      <ModelLiveStats
        modelName={m.model_name}
        providers={m.enable_groups.length}
        theme={theme}
      />

      <section id="pricing" className="mt-14 scroll-mt-24">
        <SeoHeading>{t("MODEL_SEO.PRICING_H2", { name })}</SeoHeading>
        <div className="flex flex-wrap items-stretch gap-2">
          {m.is_fixed_price ? (
            <PriceCell
              label={t("MODEL_PAGE.FIXED_PRICE")}
              value={m.fixed_price}
              original={official.comparisonFixed}
              unit={t(FIXED_UNIT[fixedPriceUnitLabel(m)])}
              theme={theme}
            />
          ) : (
            <>
              <PriceCell
                label={t("MODEL_PAGE.INPUT_PRICE")}
                value={m.input_price}
                original={official.comparisonInput}
                unit={t("MODEL_PAGE.PER_MILLION_UNIT")}
                theme={theme}
              />
              <PriceCell
                label={t("MODEL_PAGE.OUTPUT_PRICE")}
                value={m.output_price}
                original={official.comparisonOutput}
                unit={t("MODEL_PAGE.PER_MILLION_UNIT")}
                theme={theme}
              />
            </>
          )}
        </div>
        <OfficialReference model={m} />
        <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          {contextTag && (
            <span>
              {t("MODEL_PAGE.CONTEXT_WINDOW")}{" "}
              <span className="text-foreground/80">
                {t("MODEL_PAGE.CONTEXT_TOKENS", { count: contextTag })}
              </span>
            </span>
          )}
          <span>
            {t("MODEL_PAGE.ENDPOINTS")}{" "}
            <span className="text-foreground/80">{endpointsDisplay}</span>
          </span>
        </div>
        {m.grid_pricing && (
          <div className="mt-6">
            <h3 className="mb-3 text-sm font-semibold">
              {t("MODEL_PAGE.GRID_PRICING_TITLE")}
            </h3>
            <GridPricingTable
              rows={m.grid_pricing}
              priceLabel={t("MODEL_PAGE.GRID_PRICE_HEADER")}
              multiplier={m.grid_min_ratio}
            />
          </div>
        )}
        {!m.is_fixed_price && <PriceHistory model={m} theme={theme} />}
        {m.enable_groups.length > 0 && !m.is_tiered && (
          <GroupPricingSection
            model={m}
            groupRatioMap={props.groupRatioMap}
            groupProviders={m.group_providers ?? {}}
            theme={theme}
            // The consent section below names providers by account
            // ("open"); this table is where each lane's host shows.
            defaultOpen
          />
        )}
      </section>

      <ModelConsentSection model={m.model_name} theme={theme} />

      <UseCasesSection model={m} />

      <HowToCallSection
        model={m}
        apiUrl={docs.apiUrl}
        placeholder={docs.placeholder}
        supportedParameters={
          hasAnyParameter(meta) ? (
            <div
              className={cn(
                "overflow-hidden rounded-lg border",
                theme.border,
                theme.bg,
              )}
            >
              <SupportedParameters metadata={meta} />
            </div>
          ) : undefined
        }
      />

      <WhyWanmoSection model={m} />

      <CompareSiblingsSection model={m} siblings={siblings} />

      <section id="performance" className="mt-14 scroll-mt-24">
        <SeoHeading>{t("MODEL_SEO.PERFORMANCE_H2", { name })}</SeoHeading>
        <PerfUptimePanel modelName={m.model_name} theme={theme} />
        <div className="mt-12">
          <ModelRankingSection modelName={m.model_name} vendorName={m.vendor} />
        </div>
        <div className="mt-12">
          <BenchmarksSection modelName={m.model_name} vendorName={m.vendor} />
        </div>
      </section>

      <ModelFaq title={t("MODEL_SEO.FAQ_H2", { name })} items={faqItems} />

      <ModelCrossLinks
        modelName={m.model_name}
        available={new Set(props.models.map((x) => x.model_name))}
        theme={theme}
      />

      {similar.sameTag.length > 0 && (
        <section className="mt-12">
          <SectionHeading theme={theme}>
            {t("MODEL_PAGE.SIMILAR_TITLE")}
          </SectionHeading>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {similar.sameTag.map((sim) => {
              const simTheme = getVendorTheme(sim.vendor);
              return (
                <Link
                  key={sim.model_name}
                  href={modelHref(sim.model_name, sim.vendor)}
                  prefetch={false}
                  className={cn(
                    "group flex items-center gap-3 rounded-lg border p-4 transition-all hover:-translate-y-0.5",
                    simTheme.bg,
                    simTheme.border,
                  )}
                >
                  <div
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-md border",
                      simTheme.tagBg,
                      simTheme.tagBorder,
                    )}
                  >
                    <VendorIcon vendor={sim.icon ?? sim.vendor} size={24} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{sim.model_name}</div>
                    <div className={cn("truncate text-sm", simTheme.text)}>
                      {sim.vendor}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

const FIXED_UNIT = {
  second: "MODEL_PAGE.PER_SECOND_UNIT",
  image: "MODEL_PAGE.PER_IMAGE_UNIT",
  request: "MODEL_PAGE.PER_REQUEST_UNIT",
} as const;

function PriceCell(props: {
  label: string;
  value: number;
  original: number | null;
  unit: string;
  theme: ReturnType<typeof getVendorTheme>;
}) {
  const t = useTranslations();
  const pct = discountPercent(props.value, props.original);
  return (
    <div className="border-border bg-card min-w-36 flex-1 rounded-lg border px-4 py-3">
      <div className="text-muted-foreground text-sm">{props.label}</div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
        <span
          className={cn("font-mono text-lg font-semibold", props.theme.text)}
        >
          {formatPrice(props.value)}
        </span>
        <span className="text-muted-foreground text-sm">{props.unit}</span>
        {pct > 0 && props.original !== null && (
          <span className="rounded-sm bg-(--wm-discount-bg) px-1.5 text-xs text-(--wm-discount-text)">
            {t("MODELS.TABLE.OFF", { pct })}
          </span>
        )}
      </div>
    </div>
  );
}
