import { GuideIcon } from "@/components/pages/docs/guide-icon";
import { HERO_ROTATOR_STEP_S, heroRotatorClients } from "./featured-clients";

/**
 * The subtitle's product slot: [icon] Claude Code, stepping through
 * HERO_ROTATOR_SLUGS. Pure CSS (globals.css `.hero-rotator`): every item sits
 * in the same grid cell, so the slot is as wide as the longest name and
 * nothing shifts. The keyframe is timed for five items of HERO_ROTATOR_STEP_S
 * each. Reduced motion pins the first one. Screen readers get the full list
 * once, the visual track is hidden.
 */
export function HeroProductRotator() {
  const clients = heroRotatorClients();
  if (clients.length === 0) return null;

  return (
    <>
      <span className="sr-only">{clients.map((c) => c.name).join(", ")}</span>
      <span aria-hidden className="hero-rotator text-foreground font-semibold">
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
              size={18}
            />
            {name}
          </span>
        ))}
      </span>
    </>
  );
}
