import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

const NODES = [
  {
    title: "PRICING.BILLING_FLOW.N1_TITLE",
    desc: "PRICING.BILLING_FLOW.N1_DESC",
  },
  {
    title: "PRICING.BILLING_FLOW.N2_TITLE",
    desc: "PRICING.BILLING_FLOW.N2_DESC",
  },
  {
    title: "PRICING.BILLING_FLOW.N3_TITLE",
    desc: "PRICING.BILLING_FLOW.N3_DESC",
  },
] as const;

// The order is backed by subscription_first (the gateway default) plus
// allow_wallet_overflow. A user on wallet_first still reads the plan-holder
// default here, and the preference link is where they change it.
export function BillingFlow() {
  const t = useTranslations();

  return (
    <div className="mb-12">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="matrix-kicker font-mono text-[11px] font-medium tracking-[0.18em] uppercase">
          {t("PRICING.BILLING_FLOW.KICKER")}
        </span>
        <Link
          href="/billing"
          className="matrix-link inline-flex items-center gap-1 font-mono text-xs"
        >
          {t("PRICING.BILLING_FLOW.PREFERENCE")}
          <Icon name="arrow-right" className="h-3.5 w-3.5" />
        </Link>
      </div>
      <ol className="grid grid-cols-1 items-stretch gap-2 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
        {NODES.map((node, i) => (
          <li key={node.title} className="contents">
            {i > 0 && (
              <div
                aria-hidden
                className="text-muted-foreground flex items-center justify-center gap-1.5 font-mono text-[10px] tracking-wider uppercase md:flex-col md:px-1"
              >
                {i === 1 ? (
                  <span>{t("PRICING.BILLING_FLOW.ARROW")}</span>
                ) : null}
                <svg
                  viewBox="0 0 40 10"
                  className="h-2.5 w-10 rotate-90 md:rotate-0"
                  fill="none"
                >
                  <path
                    d="M0 5 H36 M31 1 L36 5 L31 9"
                    stroke="var(--mx-line-strong)"
                    strokeWidth="1.25"
                  />
                </svg>
              </div>
            )}
            <div className="border-border bg-card/80 rounded-[2px] border px-4 py-3">
              <div className="text-foreground font-mono text-sm font-semibold">
                {t(node.title)}
              </div>
              <div className="mt-0.5 font-sans text-xs text-(--wm-text-secondary)">
                {t(node.desc)}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
