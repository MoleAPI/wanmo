"use client";

import { Icon } from "@/components/ui/icon";
import { useTranslations } from "next-intl";

export function DataWarning() {
  const t = useTranslations();
  return (
    <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm leading-relaxed text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
      <Icon name="triangle-alert" className="mt-0.5 size-4 shrink-0" />
      <p>{t("CHAT.DATA_WARNING")}</p>
    </div>
  );
}
