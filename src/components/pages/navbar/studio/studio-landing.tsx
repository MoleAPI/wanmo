import { Icon } from "@/components/ui/icon";
import type { StudioLocale, StudioMediaType } from "@/lib/studio/demo-manifest";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { DemoGallery } from "./demo-gallery";
import { DemoModelLinks } from "./demo-model-links";
import { BILLING_UNITS, LANDING_KEYS, studioFaqItems } from "./landing-copy";
import { QuickPromptBar } from "./quick-prompt-bar";
import { SnippetTabs, type SnippetTab } from "./snippet-tabs";
import { H2, SECTION, WRAP } from "./studio-style";

/*
 * /ai-image and /ai-video. The house rule of this folder: an icon, a pill
 * or a number before a sentence, and no card past three lines of text.
 * The whole page is in the server HTML: hero, every demo link, the billing
 * units, the three code samples and the FAQ need neither login nor script.
 */
export function StudioLanding(props: {
  mediaType: StudioMediaType;
  locale: StudioLocale;
  /** Built on the server with the request's own origin (request-origin.ts). */
  snippets: SnippetTab[];
  /** The full endpoint URL the samples call. */
  endpoint: string;
}) {
  const t = useTranslations();
  const keys = LANDING_KEYS[props.mediaType];
  const faq = studioFaqItems(t, props.mediaType);

  return (
    <div className="relative">
      <section
        id="overview"
        className={cn(WRAP, "scroll-mt-20 pt-10 pb-12 sm:pt-14 lg:pb-16")}
      >
        <h1 className="font-display text-foreground max-w-4xl text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
          {t(keys.h1)}
        </h1>
        <p className="mt-4 max-w-3xl text-base text-(--wm-text-secondary) md:text-lg">
          {t(keys.lead)}
        </p>
        <div className="mt-8 max-w-4xl">
          <QuickPromptBar mediaType={props.mediaType} />
        </div>
      </section>

      <section id="demos" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t(keys.gallery)}</h2>
          <div className="mt-6">
            <DemoGallery mediaType={props.mediaType} locale={props.locale} />
          </div>
        </div>
      </section>

      <section id="billing" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("STUDIO.LANDING.PRICING_TITLE")}</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {BILLING_UNITS[props.mediaType].map((unit) => (
              <li
                key={unit.title}
                className="border-border bg-card flex items-start gap-3 border p-5"
              >
                <span className="bg-primary/10 flex size-9 shrink-0 items-center justify-center text-(--mx-ink)">
                  <Icon name={unit.icon} className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <h3 className="text-foreground text-base font-semibold">
                    {t(unit.title)}
                  </h3>
                  <p className="mt-1 text-sm leading-snug text-(--wm-text-secondary)">
                    {t(unit.body)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <p className="text-foreground mt-5 flex items-start gap-2 text-sm">
            <Icon
              name="shield-check"
              className="mt-0.5 size-4 shrink-0 text-(--wm-ok)"
              aria-hidden
            />
            {t("STUDIO.LANDING.SETTLE")}
          </p>
        </div>
      </section>

      <section id="api" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("STUDIO.LANDING.API_TITLE")}</h2>
          <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-(--wm-text-secondary)">
            <Icon name="terminal" className="size-4" aria-hidden />
            {t("STUDIO.LANDING.API_ENDPOINT")}
            <code className="text-foreground font-mono break-all">
              POST {props.endpoint}
            </code>
          </p>
          <div className="mt-5 max-w-4xl">
            <SnippetTabs
              tabs={props.snippets}
              label={t("STUDIO.LANDING.API_TITLE")}
            />
          </div>
        </div>
      </section>

      <section id="faq" className={SECTION}>
        <div className={cn(WRAP, "max-w-4xl")}>
          <h2 className={H2}>{t("STUDIO.LANDING.FAQ_TITLE")}</h2>
          <div className="divide-border/70 border-border/70 mt-6 divide-y border-y">
            {faq.map((entry) => (
              <details key={entry.question} className="group">
                <summary className="text-foreground flex cursor-pointer list-none items-center gap-3 py-4 text-left text-base font-semibold transition-colors hover:text-(--mx-ink) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent) [&::-webkit-details-marker]:hidden">
                  <Icon
                    name={entry.icon}
                    className="text-muted-foreground size-5 shrink-0 group-open:text-(--mx-ink)"
                    aria-hidden
                  />
                  <span className="flex-1 leading-snug">{entry.question}</span>
                  <Icon
                    name="chevron-down"
                    className="text-muted-foreground size-4 shrink-0 transition-transform duration-200 group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <p className="ps-8 pe-7 pb-5 text-sm leading-relaxed text-(--wm-text-secondary) sm:text-base">
                  {entry.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="models" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("STUDIO.LANDING.MODELS_TITLE")}</h2>
          <div className="mt-6">
            <DemoModelLinks mediaType={props.mediaType} />
          </div>
        </div>
      </section>
    </div>
  );
}
