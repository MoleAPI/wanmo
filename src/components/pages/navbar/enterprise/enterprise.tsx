import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { cn } from "@/lib/utils";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { EnterpriseContactForm } from "./enterprise-contact-form";
import {
  ContactCta,
  ENTERPRISE_CONTACT_HEADING_ID,
  ENTERPRISE_CONTACT_ID,
  EnterpriseInquiryProvider,
} from "./inquiry-context";
import type { EnterpriseModelCount } from "./model-count";
import { PriceGlance } from "./price-glance";

/*
 * Enterprise service page, modules E01 to E09 of the enterprise PRD. Copy is
 * the PRD's; what is live, planned or still to be confirmed is always said in
 * words next to the claim, never by colour alone.
 *
 * Everything here is server-rendered. The three interactive parts (CTA links,
 * the price table, the inquiry form) are client components nested inside.
 */

type Status = "available" | "planned" | "confirm";

const STATUS_STYLE: Record<Status, string> = {
  available: "border-(--wm-ok) text-(--wm-ok)",
  planned: "border-(--wm-warn) text-(--wm-warn)",
  confirm: "border-border text-(--wm-text-secondary)",
};

const SECTION = "border-border/70 scroll-mt-20 border-t py-14 lg:py-20";
const WRAP = "mx-auto max-w-[1200px] px-5 lg:px-10";
const H2 =
  "font-display text-foreground text-2xl font-semibold tracking-tight md:text-3xl";
const LEAD = "mt-4 max-w-3xl text-base text-(--wm-text-secondary)";
const CARD = "border-border bg-card flex flex-col border p-6";
const CARD_TITLE = "text-foreground text-lg font-semibold";
const CARD_BODY = "text-sm leading-relaxed text-(--wm-text-secondary)";
const CTA =
  "matrix-cta flex h-11 items-center justify-center px-5 text-sm font-semibold";
const CTA_GHOST =
  "matrix-cta-ghost flex h-11 items-center justify-center px-5 text-sm font-semibold";

function StatusBadge(props: { status: Status; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center border px-2 py-0.5 text-xs font-medium",
        STATUS_STYLE[props.status],
      )}
    >
      {props.children}
    </span>
  );
}

const FAQ_ENTRIES = ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const).map((n) => ({
  q: `ENTERPRISE.FAQ.Q${n}` as const,
  a: `ENTERPRISE.FAQ.A${n}` as const,
}));

export async function Enterprise(props: { modelCount: EnterpriseModelCount }) {
  const t = await getTranslations();
  // One value set for every message: the brand name and the model count.
  const values = { ...APP_VALUES, ...props.modelCount };

  return (
    <EnterpriseInquiryProvider>
      <div className="relative">
        {/* E01 */}
        <section
          id="overview"
          className={cn(WRAP, "scroll-mt-20 pt-24 pb-14 sm:pt-28 lg:pb-20")}
        >
          <p className="text-sm font-medium text-(--mx-ink)">
            {t("ENTERPRISE.HERO.EYEBROW", values)}
          </p>
          <h1 className="font-display text-foreground mt-3 max-w-4xl text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
            {t("ENTERPRISE.HERO.TITLE")}
          </h1>
          <p className="mt-5 max-w-3xl text-base text-(--wm-text-secondary) md:text-lg">
            {t("ENTERPRISE.HERO.BODY", values)}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <ContactCta cta="hero" interest="volume_pricing" className={CTA}>
              {t("ENTERPRISE.HERO.CTA_PRIMARY")}
            </ContactCta>
            <Link href="/pricing" className={CTA_GHOST}>
              {t("ENTERPRISE.HERO.CTA_SECONDARY")}
            </Link>
          </div>
          <ul className="text-foreground divide-border mt-10 flex flex-col gap-2 text-sm font-medium sm:flex-row sm:gap-0 sm:divide-x">
            {(
              [
                "ENTERPRISE.HERO.FACT_ROUTING",
                "ENTERPRISE.HERO.FACT_PAYG",
                "ENTERPRISE.HERO.FACT_LICENSE",
              ] as const
            ).map((key) => (
              <li key={key} className="sm:px-5 sm:first:pl-0">
                {t(key)}
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground mt-4 text-sm">
            {t("ENTERPRISE.HERO.NOTE")}
          </p>
        </section>

        {/* E02 */}
        <section id="pricing-glance" className={SECTION}>
          <div className={WRAP}>
            <h2 className={H2}>{t("ENTERPRISE.GLANCE.TITLE")}</h2>
            <p className={LEAD}>{t("ENTERPRISE.GLANCE.BODY")}</p>
            <div className="mt-8">
              <PriceGlance />
            </div>
            <p className="text-muted-foreground mt-4 max-w-3xl text-sm">
              {t("ENTERPRISE.GLANCE.FOOTNOTE")}
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link href="/models" className={CTA_GHOST}>
                {t("ENTERPRISE.GLANCE.CTA")}
              </Link>
              <Link href="/pricing" className="matrix-link text-sm">
                {t("ENTERPRISE.HERO.CTA_SECONDARY")}
              </Link>
            </div>
          </div>
        </section>

        {/* E03. No discount tiers or thresholds: enterprise prices exist only
            in a written quote. */}
        <section id="enterprise-pricing" className={SECTION}>
          <div className={WRAP}>
            <h2 className={H2}>{t("ENTERPRISE.PRICING.TITLE")}</h2>
            <p className={LEAD}>{t("ENTERPRISE.PRICING.BODY")}</p>
            <div className="mt-8 grid gap-5 lg:grid-cols-3">
              <article className={CARD}>
                <h3 className={CARD_TITLE}>
                  {t("ENTERPRISE.PRICING.SELF_TITLE")}
                </h3>
                <p className={cn(CARD_BODY, "mt-3 flex-1")}>
                  {t("ENTERPRISE.PRICING.SELF_BODY")}
                </p>
                <Link href="/pricing" className={cn(CTA_GHOST, "mt-6")}>
                  {t("ENTERPRISE.PRICING.SELF_CTA")}
                </Link>
              </article>
              <article className={CARD}>
                <h3 className={CARD_TITLE}>
                  {t("ENTERPRISE.PRICING.USAGE_TITLE")}
                </h3>
                <div className="mt-3">
                  <StatusBadge status="confirm">
                    {t("ENTERPRISE.PRICING.USAGE_STATUS")}
                  </StatusBadge>
                </div>
                <p className={cn(CARD_BODY, "mt-3 flex-1")}>
                  {t("ENTERPRISE.PRICING.USAGE_BODY")}
                </p>
                <ContactCta
                  cta="pricing"
                  interest="volume_pricing"
                  className={cn(CTA, "mt-6")}
                >
                  {t("ENTERPRISE.PRICING.CTA")}
                </ContactCta>
              </article>
              <article className={CARD}>
                <h3 className={CARD_TITLE}>
                  {t("ENTERPRISE.PRICING.DEDICATED_TITLE")}
                </h3>
                <div className="mt-3">
                  <StatusBadge status="planned">
                    {t("ENTERPRISE.PRICING.DEDICATED_STATUS")}
                  </StatusBadge>
                </div>
                <p className={cn(CARD_BODY, "mt-3 flex-1")}>
                  {t("ENTERPRISE.PRICING.DEDICATED_BODY")}
                </p>
                <ContactCta
                  cta="pricing"
                  interest="dedicated_pool"
                  className={cn(CTA, "mt-6")}
                >
                  {t("ENTERPRISE.PRICING.CTA")}
                </ContactCta>
              </article>
            </div>
          </div>
        </section>

        {/* E04. Statements, not measurements: no throughput, latency or
            availability figure appears here. */}
        <section id="scale" className={SECTION}>
          <div className={WRAP}>
            <h2 className={H2}>{t("ENTERPRISE.SCALE.TITLE")}</h2>
            <div className="mt-8 grid gap-5 lg:grid-cols-3">
              <article className={CARD}>
                <StatusBadge status="available">
                  {t("ENTERPRISE.STATUS.AVAILABLE")}
                </StatusBadge>
                <p className={cn(CARD_BODY, "mt-4")}>
                  {t("ENTERPRISE.SCALE.AVAILABLE_BODY")}
                </p>
              </article>
              <article className={CARD}>
                <StatusBadge status="confirm">
                  {t("ENTERPRISE.STATUS.CONFIRM")}
                </StatusBadge>
                <p className={cn(CARD_BODY, "mt-4")}>
                  {t("ENTERPRISE.SCALE.ASSESS_BODY")}
                </p>
              </article>
              <article className={CARD}>
                <StatusBadge status="planned">
                  {t("ENTERPRISE.STATUS.PLANNED")}
                </StatusBadge>
                <p className={cn(CARD_BODY, "mt-4")}>
                  {t("ENTERPRISE.SCALE.PLANNED_BODY")}
                </p>
              </article>
            </div>
            <p className="text-muted-foreground mt-6 max-w-3xl text-sm">
              {t("ENTERPRISE.SCALE.BOUNDARY")}
            </p>
          </div>
        </section>

        {/* E05. A planned item is marked inside its own card. */}
        <section id="teams" className={SECTION}>
          <div className={WRAP}>
            <h2 className={H2}>{t("ENTERPRISE.TEAMS.TITLE")}</h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              <article className={CARD}>
                <h3 className={CARD_TITLE}>
                  {t("ENTERPRISE.TEAMS.ENGINEERING_TITLE")}
                </h3>
                <p className={cn(CARD_BODY, "mt-3")}>
                  {t("ENTERPRISE.TEAMS.ENGINEERING_BODY")}
                </p>
              </article>
              <article className={CARD}>
                <h3 className={CARD_TITLE}>
                  {t("ENTERPRISE.TEAMS.FINANCE_TITLE")}
                </h3>
                <p className={cn(CARD_BODY, "mt-3")}>
                  {t("ENTERPRISE.TEAMS.FINANCE_BODY")}
                </p>
                <p className={cn(CARD_BODY, "mt-3")}>
                  <StatusBadge status="planned">
                    {t("ENTERPRISE.STATUS.PLANNED")}
                  </StatusBadge>{" "}
                  {t("ENTERPRISE.TEAMS.FINANCE_PLANNED")}
                </p>
              </article>
              <article className={CARD}>
                <h3 className={CARD_TITLE}>
                  {t("ENTERPRISE.TEAMS.SECURITY_TITLE")}
                </h3>
                <p className={cn(CARD_BODY, "mt-3")}>
                  {t("ENTERPRISE.TEAMS.SECURITY_BODY")}
                </p>
              </article>
              <article className={CARD}>
                <h3 className={CARD_TITLE}>
                  {t("ENTERPRISE.TEAMS.PROCUREMENT_TITLE")}
                </h3>
                <p className={cn(CARD_BODY, "mt-3")}>
                  <StatusBadge status="confirm">
                    {t("ENTERPRISE.STATUS.CONFIRM")}
                  </StatusBadge>{" "}
                  {t("ENTERPRISE.TEAMS.PROCUREMENT_BODY")}
                </p>
              </article>
            </div>
            <div className="mt-8 flex">
              <ContactCta cta="teams" className={CTA}>
                {t("ENTERPRISE.TEAMS.CTA")}
              </ContactCta>
            </div>
          </div>
        </section>

        {/* E06 */}
        <section id="models" className={SECTION}>
          <div className={WRAP}>
            <h2 className={H2}>{t("ENTERPRISE.MODELS.TITLE", values)}</h2>
            <p className={LEAD}>{t("ENTERPRISE.MODELS.BODY")}</p>
            <ul className="text-foreground mt-6 flex flex-wrap gap-2 text-sm font-medium">
              {["OpenAI", "Anthropic", "Gemini"].map((protocol) => (
                <li key={protocol} className="border-border border px-3 py-1.5">
                  {protocol}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link href="/models" className={CTA}>
                {t("ENTERPRISE.MODELS.CTA_MODELS")}
              </Link>
              <Link href="/docs/integrations" className={CTA_GHOST}>
                {t("ENTERPRISE.MODELS.CTA_DOCS")}
              </Link>
            </div>
            {/* Image and video workloads have their own pages: presets,
                live unit prices and request samples. */}
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
              <Link href="/ai-image" className="matrix-link">
                {t("FOOTER.AI_IMAGE")}
              </Link>
              <Link href="/ai-video" className="matrix-link">
                {t("FOOTER.AI_VIDEO")}
              </Link>
            </div>
            <p className="text-muted-foreground mt-6 max-w-3xl text-sm">
              {t("ENTERPRISE.MODELS.NOTE", values)}
            </p>
          </div>
        </section>

        {/* E07. Licence, data path and process only: no certification badge,
            retention promise or customer figure. */}
        <section id="security" className={SECTION}>
          <div className={WRAP}>
            <h2 className={H2}>{t("ENTERPRISE.SECURITY.TITLE")}</h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              {(
                [
                  ["SOURCE_TITLE", "SOURCE_BODY"],
                  ["DATA_TITLE", "DATA_BODY"],
                  ["COMPLIANCE_TITLE", "COMPLIANCE_BODY"],
                  ["SUPPORT_TITLE", "SUPPORT_BODY"],
                ] as const
              ).map(([title, body]) => (
                <article key={title} className={CARD}>
                  <h3 className={CARD_TITLE}>
                    {t(`ENTERPRISE.SECURITY.${title}`)}
                  </h3>
                  <p className={cn(CARD_BODY, "mt-3")}>
                    {t(`ENTERPRISE.SECURITY.${body}`, values)}
                  </p>
                </article>
              ))}
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {env.githubUrl && (
                <li>
                  <a
                    href={env.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="matrix-link inline-flex items-center gap-1.5"
                  >
                    {t("ENTERPRISE.SECURITY.LINK_SOURCE")}
                    <Icon name="external-link" className="size-3.5" />
                  </a>
                </li>
              )}
              <li>
                <Link href="/privacy" className="matrix-link">
                  {t("ENTERPRISE.SECURITY.LINK_PRIVACY")}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="matrix-link">
                  {t("ENTERPRISE.SECURITY.LINK_TERMS")}
                </Link>
              </li>
            </ul>
          </div>
        </section>

        {/* E08. Native <details>: keyboard operable, and every answer is in
            the server HTML whether or not it is open. */}
        <section id="faq" className={SECTION}>
          <div className={cn(WRAP, "max-w-4xl")}>
            <h2 className={H2}>{t("ENTERPRISE.FAQ.TITLE")}</h2>
            <div className="divide-border/70 border-border/70 mt-8 divide-y border-y">
              {FAQ_ENTRIES.map((entry) => (
                <details key={entry.q} className="group">
                  <summary className="text-foreground flex cursor-pointer list-none items-start justify-between gap-4 py-4 text-left text-sm font-semibold transition-colors hover:text-(--mx-ink) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent) sm:py-5 sm:text-base [&::-webkit-details-marker]:hidden">
                    <span className="leading-snug">{t(entry.q, values)}</span>
                    <Icon
                      name="chevron-down"
                      className="text-muted-foreground mt-0.5 size-4 shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
                    />
                  </summary>
                  <p className="pr-6 pb-5 text-sm leading-relaxed text-(--wm-text-secondary) sm:pr-10 sm:text-base">
                    {t(entry.a, values)}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* E09 */}
        <section id={ENTERPRISE_CONTACT_ID} className={SECTION}>
          <div className={cn(WRAP, "max-w-4xl")}>
            <h2
              id={ENTERPRISE_CONTACT_HEADING_ID}
              tabIndex={-1}
              className={cn(H2, "scroll-mt-24 outline-none")}
            >
              {t("ENTERPRISE.CONTACT.TITLE")}
            </h2>
            <p className={LEAD}>{t("ENTERPRISE.CONTACT.BODY")}</p>
            <div className="mt-8">
              <EnterpriseContactForm />
            </div>
          </div>
        </section>
      </div>
    </EnterpriseInquiryProvider>
  );
}
