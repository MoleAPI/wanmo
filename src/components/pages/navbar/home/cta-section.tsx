import { GetStartedLink } from "@/components/elements/brand/get-started-link";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";

export async function CtaSection() {
  const t = await getTranslations();

  return (
    // The one matrix-rule left on home: the seam above the footer (charter 2.2).
    <section className="matrix-rule relative z-10 py-16 lg:py-24">
      <div className="mx-auto max-w-[1200px] px-5 text-center lg:px-10">
        <div className="border-border bg-card space-y-6 rounded-lg border px-5 py-12 sm:px-10 lg:py-16">
          <h2 className="font-display text-foreground text-2xl font-semibold tracking-tight md:text-3xl">
            {t("HOME.CTA.TITLE_1", APP_VALUES)}{" "}
            <span className="matrix-accent">
              {t("HOME.CTA.TITLE_2", APP_VALUES)}
            </span>
            {t("HOME.CTA.TITLE_END")}
          </h2>
          <p className="mx-auto max-w-xl text-base text-(--wm-text-secondary) md:text-lg">
            {t("HOME.CTA.SUBTITLE")}
          </p>
          <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
            <GetStartedLink
              ctaLocation="footer"
              className="matrix-cta flex h-12 w-full items-center justify-center gap-2 px-6 text-base font-semibold sm:w-auto"
              translationKey="HOME.CTA.PRIMARY"
              icon={<Icon name="arrow-right" className="order-last size-4" />}
            />
            <Link
              href="/pricing"
              className="matrix-cta-ghost flex h-12 w-full items-center justify-center px-6 text-base font-semibold sm:w-auto"
            >
              {t("HOME.CTA.PRICING")}
            </Link>
          </div>
          <p className="text-muted-foreground text-sm">
            {t("HOME.CTA.FOOTNOTE")}
          </p>
        </div>
      </div>
    </section>
  );
}
