import { useTranslations } from "next-intl";

export function SkipLink() {
  const t = useTranslations();
  return (
    <a
      href="#main-content"
      className="focus-visible:bg-background focus-visible:text-foreground focus-visible:outline-primary sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:start-2 focus-visible:top-2 focus-visible:z-[100] focus-visible:p-3 focus-visible:outline-2"
    >
      {t("COMMON.SKIP_TO_CONTENT")}
    </a>
  );
}
