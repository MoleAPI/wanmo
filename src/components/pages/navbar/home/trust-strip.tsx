import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/lib/config/icon-map";
import type { TranslationKey } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";

const TRUST_ITEMS: readonly { icon: IconName; key: TranslationKey }[] = [
  { icon: "gift", key: "HOME.TRUST_BAR.ITEM_1" },
  { icon: "wallet", key: "HOME.TRUST_BAR.ITEM_2" },
  { icon: "layers", key: "HOME.TRUST_BAR.ITEM_3" },
  { icon: "shield-check", key: "HOME.TRUST_BAR.ITEM_4" },
  { icon: "code", key: "HOME.TRUST_BAR.ITEM_5" },
];

export async function TrustStrip() {
  const t = await getTranslations();

  return (
    <div className="matrix-hud-card mt-10 w-full">
      <ul className="bg-border grid grid-cols-1 gap-px sm:grid-cols-2 lg:grid-cols-5">
        {TRUST_ITEMS.map((item) => (
          <li
            key={item.key}
            className="bg-card/95 flex items-center gap-2.5 px-4 py-3 text-left"
          >
            <Icon
              name={item.icon}
              className="matrix-ink h-4 w-4 shrink-0"
              aria-hidden
            />
            <span className="font-sans text-xs leading-snug font-medium text-(--wm-text-secondary)">
              {t(item.key)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
