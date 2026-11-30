import { getTranslations } from "next-intl/server";
import { HeroProductRotator } from "./hero-product-rotator";

/** "One key for [icon Claude Code] and your production code." The product
 *  slot is the `<product>` tag in HOME.HERO.SUBTITLE. */
export async function HeroSubtitle() {
  const t = await getTranslations();

  return (
    <p className="mt-6 max-w-[34em] text-base text-(--wm-text-secondary) md:text-lg">
      {t.rich("HOME.HERO.SUBTITLE", {
        product: () => <HeroProductRotator />,
      })}
    </p>
  );
}
