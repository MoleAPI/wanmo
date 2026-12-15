import {
  altLocale,
  COMPETITOR_RECORDS,
  openrouterMigrationTabs,
  type AlternativePage as AlternativePageEntry,
} from "@/lib/alternatives/pages";
import { alternativeUi } from "@/lib/alternatives/ui";
import { API_KEY_ENV_VAR } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { AlternativeFaqSection } from "./alternative-faq-section";
import { AlternativeFooterCta } from "./alternative-footer-cta";
import { AlternativeHero } from "./alternative-hero";
import { ArchitectureDiagramSection } from "./architecture-diagram-section";
import { LivePriceComparisonSection } from "./live-price-comparison-section";
import { MigrationDiffCard } from "./migration-diff-card";
import { MigrationStepsSection } from "./migration-steps-section";
import { ProviderMatrixSection } from "./provider-matrix-section";
import { SwitchReasonsSection } from "./switch-reasons-section";
import { TeamFitMatrixSection } from "./team-fit-matrix-section";
import { ComparisonViewTracker } from "./tracking";
import { VerifiedStrengthsSection } from "./verified-strengths-section";

/**
 * One alternative page, sections in the order of spec 08 section 5. The
 * output gallery (C07) is absent on purpose: it opens only with real
 * two-sided outputs, and a synthetic stand-in would be a fake test.
 *
 * Server-rendered. Copy comes from the page's content module in the reader's
 * language (English for every locale but zh-CN).
 */
export function AlternativePage(props: {
  entry: AlternativePageEntry;
  locale: string;
  /** Server clock at render, for the price section's freshness checks. */
  renderedAt: number;
}) {
  const { entry } = props;
  const language = altLocale(props.locale);
  const content = entry.content(language);
  const ui = alternativeUi(language);
  const page = { slug: entry.slug, locale: props.locale };

  return (
    <div className="relative" lang={language}>
      <ComparisonViewTracker slug={page.slug} locale={page.locale} />
      <AlternativeHero
        content={content}
        ui={ui}
        diff={
          <MigrationDiffCard
            page={page}
            ui={ui}
            notes={content.migration.notes}
            workflow={content.migration.workflow}
            tabs={
              entry.slug === "openrouter-alternative"
                ? openrouterMigrationTabs({
                    baseUrl: `${env.apiUrl}/v1`,
                    keyVar: API_KEY_ENV_VAR,
                  })
                : undefined
            }
          />
        }
      />
      <SwitchReasonsSection page={page} content={content} ui={ui} />
      <ArchitectureDiagramSection content={content} ui={ui} />
      <LivePriceComparisonSection
        page={page}
        locale={language}
        ui={ui}
        title={content.pricing.title}
        assumption={content.pricing.assumption}
        mode={entry.priceMode}
        competitorName={content.competitor}
        record={COMPETITOR_RECORDS[entry.slug]}
        renderedAt={props.renderedAt}
      />
      <ProviderMatrixSection page={page} content={content} ui={ui} />
      <VerifiedStrengthsSection page={page} content={content} ui={ui} />
      <TeamFitMatrixSection page={page} content={content} ui={ui} />
      <MigrationStepsSection page={page} content={content} ui={ui} />
      <AlternativeFaqSection title={ui.faq} faq={content.faq} />
      <AlternativeFooterCta page={page} ui={ui} />
    </div>
  );
}
