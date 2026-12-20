import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

export function BillingFlow() {
  const t = useTranslations();
  return (
    <div className="border-border flex flex-wrap items-center justify-between gap-3 border-t pt-4">
      <div className="min-w-0 grow basis-96">
        <h3 className="text-foreground font-semibold">{t("PRICING.FAQ.Q2")}</h3>
        <p className="text-muted-foreground mt-1 text-sm">
          {t("PRICING.FAQ.A2")}
        </p>
      </div>
      <Link
        href={{ pathname: "/billing", hash: "billing-preference" }}
        className="matrix-link inline-flex min-h-11 items-center gap-1 text-sm"
      >
        {t("PRICING.BILLING_FLOW.PREFERENCE")}
        <Icon name="arrow-right" className="size-4" />
      </Link>
    </div>
  );
}
