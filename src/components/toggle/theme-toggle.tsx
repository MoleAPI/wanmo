"use client";

import { ThemeCustomizerSheet } from "@/components/elements/theme/customizer-sheet";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import { applyThemeWithTransition } from "@/components/ui/theme-animations";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useRef, useState } from "react";

const THEME_OPTIONS = [
  { theme: "light", icon: "sun", label: "THEME.LIGHT" },
  { theme: "dark", icon: "moon", label: "THEME.DARK" },
  { theme: "system", icon: "monitor", label: "THEME.SYSTEM" },
] as const;

export function ThemeToggle() {
  const t = useTranslations();
  const hydrated = useHydrated();
  const { theme: activeMode, setTheme } = useTheme();
  const [sheetOpen, setSheetOpen] = useState(false);

  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              ref={triggerRef}
              variant="ghost"
              size="icon-sm"
              aria-label={t("COMMON.TOGGLE_THEME")}
            />
          }
        >
          <Icon
            name="sun"
            className="h-4 w-4 scale-100 rotate-0 transition-transform dark:scale-0 dark:-rotate-90"
          />
          <Icon
            name="moon"
            className="absolute h-4 w-4 scale-0 rotate-90 transition-transform dark:scale-100 dark:rotate-0"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          {THEME_OPTIONS.map((option) => {
            const isSelected = hydrated && activeMode === option.theme;
            return (
              <DropdownMenuItem
                key={option.theme}
                onClick={() =>
                  applyThemeWithTransition(
                    option.theme,
                    setTheme,
                    triggerRef.current,
                  )
                }
                className="cursor-pointer justify-between"
              >
                <span className="flex items-center gap-2">
                  <Icon name={option.icon} className="h-4 w-4" />
                  {t(option.label)}
                </span>
                {isSelected && <Icon name="check" className="h-3.5 w-3.5" />}
              </DropdownMenuItem>
            );
          })}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => setSheetOpen(true)}
            className="cursor-pointer"
          >
            <Icon name="paintbrush" className="h-4 w-4" />
            {t("THEME.CUSTOMIZE")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ThemeCustomizerSheet open={sheetOpen} onOpenChange={setSheetOpen} />
    </>
  );
}
