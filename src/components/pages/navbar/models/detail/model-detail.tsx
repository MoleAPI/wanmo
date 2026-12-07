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
  findSimilarModels,
  modelDisplayName,
  resolveModelPricing,
  vendorDisplayName,
} from "@/lib/api/pricing";
import { deriveOutputModality } from "@/lib/api/model-modality";
import type { PricingCatalogModel } from "@/openapi";
import type { ModelDetailData } from "@/lib/validation/data-policy";
import { env } from "@/lib/config/env";
import type { TranslationKey } from "@/lib/config/constants";
import { modelHref } from "@/lib/utils/base";
import {
  discountPercent,
  formatPrice,
  formatTokenCount,
} from "@/lib/utils/format/number";
import { formatYearMonth } from "@/lib/utils/format/date";
import { getDocsApiKey } from "@/lib/api/page-data";
import {
  defaultStudioParams,
  studioCapabilities,
  studioParamPills,
} from "@/lib/studio/studio-params";
import { usesInputsForOwnPurposes } from "@/lib/api/own-purpose";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { formatModelReleaseDate } from "./header/release-date";
import { AtCapacityBanner } from "./header/at-capacity-banner";
import { OwnPurposeNotice } from "./header/own-purpose-notice";
import { ModelDescription } from "./header/model-description";
import { ModelFaq } from "./header/model-faq";
import { ModelHeaderChips, ModelMetaStats } from "./header/model-header-chips";
import { ModelLiveStats } from "./header/model-live-stats";
import { GridPricingTable } from "./pricing/grid-pricing-table";
import { GroupPricingSection } from "./pricing/group-pricing-section";
import { PriceHistory } from "./pricing/price-history";
import {
  hasAnyParameter,
  modelContextTokens,
  positiveTokenLimit,
} from "./header/capability-helpers";
import { ModelBreadcrumb } from "./header/model-breadcrumb";
import { ModelConsentSection } from "./model-consent-section";
import { ModelCrossLinks } from "./model-cross-links";
import { ModelQuickGeneratePanel } from "./model-quick-generate-panel";
import { SectionHeading } from "./shared/section-heading";
import { PerfUptimePanel } from "./tabs/perf-uptime-panel";
import { SupportedParameters } from "./tabs/supported-parameters";
import { TryInChatButton } from "./header/try-in-chat-button";
import { WatchModelButton } from "./header/watch-model-button";
import { CompareSiblingsSection } from "./seo/compare-siblings-section";
import { HowToCallSection } from "./seo/how-to-call-section";
import { modelSeoFaqItems, pickSiblingModels } from "./seo/model-seo";
import { OfficialReference } from "./seo/official-reference";
import { getModelDescription } from "@/data/model-descriptions";
import { StudioEntryLink } from "../../studio/studio-entry-link";
import { CTA as STUDIO_CTA } from "../../studio/studio-style";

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

const CTA =
  "matrix-cta-ghost inline-flex h-10 items-center gap-2 rounded-md px-4 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring";

export async function ModelDetail(props: ModelDetailProps) {
  const m = props.model;
  const t = await getTranslations();
  const locale = await getLocale();
  const docs = await getDocsApiKey();
  const description = await getModelDescription(m, locale);
  const meta = m.metadata ?? EMPTY_METADATA;
  const name = modelDisplayName(m);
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

  const releaseDateLabel = formatModelReleaseDate(m.release_ts, locale);
  const knowledgeCutoff = formatYearMonth(meta.knowledgeCutoff) ?? "";
  const releaseRow = (
    [
      ["calendar", t("MODEL_PAGE.RELEASE_DATE"), releaseDateLabel],
      ["clock", t("MODEL_PAGE.KNOWLEDGE_CUTOFF"), knowledgeCutoff],
    ] as const
  )
    .filter((row) => row[2])
    .map((row) => ({ icon: row[0], label: row[1], value: row[2] }));

  const ctx = modelContextTokens(meta, m.tags);
  // Missing fields are left out, never estimated.
  const specs = [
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
    positiveTokenLimit(meta.maxOutputTokens)
      ? {
          label: t("MODEL_SEO.SPEC_MAX_OUTPUT"),
          value: formatTokenCount(meta.maxOutputTokens, locale),
        }
      : null,
    ...releaseRow,
  ].filter((row) => row !== null);

  // Image and video models get the Quick Generate panel, by the catalog's
  // own modality. An offline model cannot be run, so it gets none.
  const studio = studioCapabilities(m);
  const studioDefaults = studio && defaultStudioParams(studio);

  const liveStats = await ModelLiveStats({
    modelName: m.model_name,
    providers: m.enable_groups.length,
  });
  const actions = (
    <>
      {studio ? (
        !props.offline && (
          <StudioEntryLink
            data={{ kind: studio.mediaType, model: m.model_name }}
            className={`${STUDIO_CTA} focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2`}
          >
            {t("STUDIO.COMMON.OPEN_IN_STUDIO")}
          </StudioEntryLink>
        )
      ) : (
        <TryInChatButton
          modelName={m.model_name}
          label={t("MODEL_SEO.CTA_TRY")}
          disabled={props.offline}
        />
      )}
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
      <ModelBreadcrumb
        vendorName={m.vendor}
        vendorHref={props.vendorHref}
        modelName={name}
      />
      <section className="flex min-w-0 flex-col gap-6 pt-6 pb-4 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-start gap-3">
            <div
              className="bg-card border-border mt-0.5 flex size-12 shrink-0 items-center justify-center rounded-lg border"
              aria-hidden="true"
            >
              <VendorIcon vendor={m.icon ?? m.vendor} size={28} />
            </div>
            <div className="min-w-0">
              <p className="text-muted-foreground text-sm font-medium wrap-anywhere">
                <a
                  href={props.vendorHref}
                  className="focus-visible:ring-ring rounded-sm focus-visible:ring-2"
                >
                  {vendorDisplayName(m.vendor)}
                </a>
              </p>
              <h1 className="text-2xl leading-tight font-semibold tracking-tight wrap-anywhere sm:text-3xl">
                {name}
              </h1>
            </div>
          </div>

          <dl className="text-muted-foreground mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
            {specs.map((spec) => (
              <div
                key={spec.label}
                className="inline-flex max-w-full min-w-0 items-center gap-1.5"
              >
                <dt className="shrink-0">{spec.label}</dt>
                <dd className="text-foreground/90 min-w-0 wrap-anywhere">
                  {spec.value}
                </dd>
              </div>
            ))}
            <div className="inline-flex max-w-full min-w-0 items-center gap-1">
              <dt className="shrink-0">{t("MODEL_SEO.SPEC_MODEL_ID")}</dt>
              <dd className="text-foreground/90 flex min-w-0 items-center gap-1">
                <code className="min-w-0 font-mono break-all">
                  {m.model_name}
                </code>
                <CopyButton
                  text={m.model_name}
                  className="text-muted-foreground hover:text-foreground flex size-5 shrink-0 items-center justify-center transition-colors"
                  iconSize="h-3 w-3"
                />
              </dd>
            </div>
          </dl>

          {description.text && (
            <div className="mt-4">
              <ModelDescription
                text={description.text}
                lang={description.lang}
              />
            </div>
          )}

          <div className="mt-3">
            <ModelHeaderChips
              metadata={meta}
              tags={m.tags}
              endpoints={m.supported_endpoint_types}
              hideLimits
            />
          </div>

          <div className="mt-5 flex flex-wrap gap-2">{actions}</div>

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
        </div>
        <aside
          id="pricing"
          aria-label={t("MODELS.DETAIL.PRICING")}
          className="border-border/60 bg-card w-full min-w-0 scroll-mt-24 rounded-lg border p-4 lg:w-88 lg:shrink-0"
        >
          <h2 className="mb-3 text-sm font-semibold">
            {t("MODELS.DETAIL.PRICING")}
          </h2>
          {m.grid_pricing || m.is_tiered ? (
            <p className="text-muted-foreground text-sm">
              {t(
                m.grid_pricing
                  ? "MODEL_PAGE.GRID_PRICING_TITLE"
                  : "MODEL_PAGE.FAQ_COST_TIERED_A",
                { name },
              )}
            </p>
          ) : m.is_fixed_price ? (
            <PriceCell
              label={t("MODEL_PAGE.FIXED_PRICE")}
              value={m.is_free ? 0 : m.fixed_price}
              original={official.comparisonFixed}
              unit={t(FIXED_UNIT[fixedPriceUnitLabel(m)])}
            />
          ) : (
            <div className="space-y-3">
              <PriceCell
                label={t("MODEL_PAGE.INPUT_PRICE")}
                value={m.is_free ? 0 : m.input_price}
                original={official.comparisonInput}
                unit={t("MODEL_PAGE.PER_MILLION_UNIT")}
              />
              <PriceCell
                label={t("MODEL_PAGE.OUTPUT_PRICE")}
                value={m.is_free ? 0 : m.output_price}
                original={official.comparisonOutput}
                unit={t("MODEL_PAGE.PER_MILLION_UNIT")}
              />
            </div>
          )}
          <OfficialReference model={m} />
          <p className="text-muted-foreground mt-3 text-sm">
            {t("MODEL_PAGE.BILLING_METHOD", { method: billingMethod(m) })}
          </p>
        </aside>
      </section>

      {!props.offline && studio && studioDefaults && (
        <ModelQuickGeneratePanel
          modelName={m.model_name}
          mediaType={studio.mediaType}
          modes={studio.modes}
          defaults={studioDefaults}
          pills={studioParamPills(studioDefaults)}
        />
      )}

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
      {!m.is_fixed_price && <PriceHistory model={m} />}
      {m.enable_groups.length > 0 && !m.is_tiered && (
        <GroupPricingSection
          model={m}
          groupRatioMap={props.groupRatioMap}
          groupProviders={m.group_providers ?? {}}
          defaultOpen={false}
        />
      )}

      <ModelConsentSection model={m.model_name} />

      <HowToCallSection
        model={m}
        apiUrl={docs.apiUrl}
        placeholder={docs.placeholder}
        supportedParameters={
          hasAnyParameter(meta) ? (
            <SupportedParameters metadata={meta} />
          ) : undefined
        }
      />

      <CompareSiblingsSection model={m} siblings={siblings} />

      <PerfUptimePanel modelName={m.model_name} liveStats={liveStats} />

      <ModelFaq title={t("MODEL_SEO.FAQ_H2", { name })} items={faqItems} />

      <ModelCrossLinks
        modelName={m.model_name}
        available={new Set(props.models.map((x) => x.model_name))}
      />

      {similar.sameTag.length > 0 && (
        <section className="mt-12">
          <SectionHeading
            icon={<Icon name="layers" className="size-4 shrink-0" />}
          >
            {t("MODEL_PAGE.SIMILAR_TITLE")}
          </SectionHeading>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {similar.sameTag.slice(0, 3).map((sim) => {
              return (
                <Link
                  key={sim.model_name}
                  href={modelHref(sim.model_name, sim.vendor)}
                  prefetch={false}
                  className="group bg-card border-border flex items-center gap-3 rounded-lg border p-4 transition-all hover:-translate-y-0.5"
                >
                  <div
                    className="bg-muted/40 border-border flex size-10 shrink-0 items-center justify-center rounded-md border"
                    aria-hidden="true"
                  >
                    <VendorIcon vendor={sim.icon ?? sim.vendor} size={24} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{sim.model_name}</div>
                    <div className="text-muted-foreground truncate text-sm">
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
}) {
  const t = useTranslations();
  const pct = discountPercent(props.value, props.original);
  return (
    <div className="min-w-0">
      <div className="text-muted-foreground text-sm">{props.label}</div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
        <span className="text-foreground font-mono text-lg font-semibold tabular-nums">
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
