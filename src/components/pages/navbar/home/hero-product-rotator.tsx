import { GuideIcon } from "@/components/pages/docs/guide-icon";
import { getTranslations } from "next-intl/server";
import { HERO_ROTATOR_STEP_S, heroRotatorClients } from "./featured-clients";

/**
 * "Works with [icon] Claude Code" with the product stepping through
 * HERO_ROTATOR_SLUGS. Pure CSS (globals.css `.hero-rotator`): every item sits
 * in the same grid cell, so the row is as wide as the longest name and nothing
 * shifts. The keyframe is timed for five items of HERO_ROTATOR_STEP_S each.
 * Reduced motion pins the first one. Screen readers get the full list once,
 * the visual track is hidden.
 */
export async function HeroProductRotator() {
  const t = await getTranslations();
  const clients = heroRotatorClients();
  if (clients.length === 0) return null;

  return (
    <p className="flex items-center gap-2 text-sm text-(--wm-text-secondary)">
      <span>{t("HOME.CLIENTS.WORKS_WITH")}</span>
      <span className="sr-only">{clients.map((c) => c.name).join(", ")}</span>
      <span aria-hidden className="hero-rotator text-foreground font-medium">
        {clients.map(({ name, guide }, i) => (
          <span
            key={guide.slug}
            className="inline-flex items-center gap-1.5 whitespace-nowrap"
            style={{ animationDelay: `${i * HERO_ROTATOR_STEP_S}s` }}
          >
            <GuideIcon
              iconKey={guide.iconKey}
              logoSrc={guide.logoSrc}
              logoMono={guide.logoMono}
              mono
              size={15}
            />
            {name}
          </span>
        ))}
      </span>
    </p>
  );
}
