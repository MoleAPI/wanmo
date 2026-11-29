import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import type { GroupDataPolicy } from "@/openapi";
import { getTranslations } from "next-intl/server";

// Mirrors the gateway: only a provider recorded as using inputs just to answer
// ("none") stays routable once the user objects.
export async function OwnPurposeNotice(props: {
  groupProviders: Record<string, GroupDataPolicy>;
}) {
  const t = await getTranslations();
  const answerOnly = Object.values(props.groupProviders).filter(
    (p) => p.prompts === "none",
  ).length;
  // One expandable row, not a tall banner above the fold (critic P1-4): the
  // title is the risk label, the body opens on demand.
  return (
    <details className="group border-border bg-card mt-6 max-w-2xl rounded-lg border text-sm">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
        <Icon name="brain" className="size-4 shrink-0 text-(--wm-warn)" />
        <span className="text-foreground flex-1 font-medium">
          {t("MODEL_PAGE.OWN_PURPOSE_TITLE")}
        </span>
        <Icon
          name="chevron-down"
          className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="border-border space-y-2 border-t px-4 py-3">
        <p className="text-(--wm-text-secondary)">
          {t("MODEL_PAGE.OWN_PURPOSE_BODY")}
        </p>
        <p className="text-foreground">
          {answerOnly > 0
            ? t("MODEL_PAGE.OWN_PURPOSE_OBJECT_OK", { count: answerOnly })
            : t("MODEL_PAGE.OWN_PURPOSE_OBJECT_BLOCKED")}
        </p>
        <Link
          href="/privacy"
          className="matrix-link inline-flex items-center gap-1.5 font-medium"
        >
          {t("CONSENT.PRIVACY_LINK")}
        </Link>
      </div>
    </details>
  );
}
