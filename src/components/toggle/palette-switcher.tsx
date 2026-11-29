"use client";

import { useHydrated } from "@/hooks/ui/use-hydrated";
import { PALETTE_ANALYTICS, trackEvent } from "@/lib/analytics";
import { useWanmoPalette, type WanmoPalette } from "@/lib/theme/wanmo-palette";
import { cn } from "@/lib/utils";
import { useLocale } from "next-intl";

export const PALETTE_META: readonly {
  id: WanmoPalette;
  en: string;
  zhCN: string;
  zhTW: string;
  swatchStyle: React.CSSProperties;
}[] = [
  {
    id: "mono",
    en: "Default B/W",
    zhCN: "默认黑白",
    zhTW: "預設黑白",
    swatchStyle: {
      background: "linear-gradient(135deg, #09090b 50%, #fafafa 50%)",
    },
  },
  {
    id: "blue",
    en: "Wanmo Blue",
    zhCN: "万模蓝",
    zhTW: "萬模藍",
    swatchStyle: { backgroundColor: "#005efa" },
  },
  {
    id: "green",
    en: "Terminal Green",
    zhCN: "终端绿",
    zhTW: "終端綠",
    swatchStyle: { backgroundColor: "#10b981" },
  },
];

/** Applies a palette and reports the switch (only when it changes). */
export function switchPalette(
  current: WanmoPalette,
  next: WanmoPalette,
  apply: (palette: WanmoPalette) => void,
) {
  if (current !== next)
    trackEvent("palette_switch", { palette: PALETTE_ANALYTICS[next] });
  apply(next);
}

export function paletteLabel(
  item: (typeof PALETTE_META)[number],
  locale: string,
): string {
  if (locale === "zh-TW") return item.zhTW;
  if (locale.startsWith("zh")) return item.zhCN;
  return item.en;
}

export function PaletteSwitcher(props: { className?: string }) {
  const locale = useLocale();
  const hydrated = useHydrated();
  const [palette, setPalette] = useWanmoPalette();
  const groupLabel =
    locale === "zh-TW"
      ? "主題配色"
      : locale.startsWith("zh")
        ? "主题配色"
        : "Accent palette";

  return (
    <div
      role="radiogroup"
      aria-label={groupLabel}
      className={cn(
        "border-border/80 bg-card/65 inline-flex items-center gap-1 rounded-[2px] border p-1",
        props.className,
      )}
    >
      {PALETTE_META.map((item) => {
        const active = hydrated && palette === item.id;
        const label = paletteLabel(item, locale);
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => switchPalette(palette, item.id, setPalette)}
            className={cn(
              "border-foreground/25 relative size-3.5 rounded-full border transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent,var(--ring))",
              active &&
                "ring-foreground ring-offset-background scale-105 ring-2 ring-offset-1",
            )}
            style={item.swatchStyle}
          />
        );
      })}
    </div>
  );
}
