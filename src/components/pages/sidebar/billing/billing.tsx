"use client";

import {
  SectionTitle,
  SidebarPageHeader,
} from "@/components/elements/content/sidebar-page-header";
import { PaymentMethodToggle } from "@/components/elements/billing/payment-method-toggle";
import { SectionBoundary } from "@/components/elements/feedback/section-boundary";
import { PageContent } from "@/components/layout/sidebar/sidebar-layout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import {
  useHasActiveSubscription,
  useSubscriptionSelfQuery,
  useUpdateBillingPreferenceMutation,
} from "@/hooks/billing/billing-hook";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BILLING_PREFERENCE_OPTIONS } from "@/lib/api/subscription";
import { Link } from "@/i18n/navigation";
import { env } from "@/lib/config/env";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Invitation } from "../affiliate/affiliate";
import { AccountStats } from "./account-stats";
import { RedeemSection } from "./redeem-section";
import { SubscriptionSection } from "./subscription-section";
import { TopUpSection } from "./topup-section";
import {
  SubscriptionTransactions,
  TopUpTransactions,
} from "./transactions-section";

export function Billing() {
  const hasPlan = useHasActiveSubscription();
  const [tab, setTab] = useState("buy");
  const partner = (useAuthQuery().data?.topup_bonus_percent ?? 0) > 0;
  const t = useTranslations();

  return (
    <PageContent>
      <SidebarPageHeader
        className="mb-6"
        eyebrow={t("SIDEBAR.BILLING")}
        title={t("DASHBOARD.PANEL.TOP_UP")}
      />

      <div className="mb-6">
        <SectionBoundary>
          <AccountStats onHistory={() => setTab("topup-transactions")} />
        </SectionBoundary>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mb-6">
        <TabsList className="max-w-full flex-wrap group-data-horizontal/tabs:h-auto">
          <TabsTrigger value="buy">{t("BILLING.TABS.BUY")}</TabsTrigger>
          <TabsTrigger value="topup-transactions">
            {t("BILLING.TABS.TOPUP_TRANSACTIONS")}
          </TabsTrigger>
          <TabsTrigger value="subscription-transactions">
            {t("BILLING.TABS.SUBSCRIPTION_TRANSACTIONS")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="buy" className="space-y-4">
          <BuySection
            title={t("BILLING.SECTIONS.QUOTA_TOPUP")}
            hint={t("BILLING.SECTIONS.QUOTA_TOPUP_HINT")}
            action={<PaymentMethodToggle compact />}
          >
            <TopUpSection />
          </BuySection>
          <SectionBoundary>
            <BillingPreference />
          </SectionBoundary>

          <details
            id="subscription"
            open={hasPlan}
            className="scroll-mt-20 rounded-lg border p-4"
          >
            <summary className="cursor-pointer">
              {t("BILLING.SECTIONS.SUBSCRIPTION_PLANS")} ·{" "}
              {t("BILLING.PORTAL.MANAGE")}
            </summary>
            <SectionBoundary>
              <p className="text-muted-foreground my-3 text-sm">
                {t("CONSOLE.RENEWAL")}
              </p>
              <SubscriptionSection />
            </SectionBoundary>
          </details>
          <details className="rounded-lg border p-4">
            <summary className="cursor-pointer">
              {t("BILLING.SECTIONS.REDEEM")}
            </summary>
            <SectionBoundary>
              <RedeemSection />
              {partner && (
                <Link href="/gift-cards" className="text-primary underline">
                  {t("SIDEBAR.GIFT_CARDS")}
                </Link>
              )}
            </SectionBoundary>
          </details>
          <Invitation compact />
        </TabsContent>

        <TabsContent value="topup-transactions">
          <SectionBoundary>
            <TopUpTransactions />
          </SectionBoundary>
        </TabsContent>

        <TabsContent value="subscription-transactions">
          <SectionBoundary>
            <SubscriptionTransactions />
          </SectionBoundary>
        </TabsContent>
      </Tabs>

      <div className="mb-6">
        <SectionTitle icon="mail" label={t("BILLING.SUPPORT_TITLE")} />
        <p className="text-muted-foreground text-sm">
          {t("BILLING.SUPPORT_TEXT", { supportEmail: env.supportEmail })}
        </p>
        <a
          href={`mailto:${env.supportEmail}`}
          className="text-foreground hover:text-muted-foreground mt-1 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
        >
          {env.supportEmail}
        </a>
      </div>
    </PageContent>
  );
}

function BillingPreference() {
  const t = useTranslations();
  const self = useSubscriptionSelfQuery();
  const change = useUpdateBillingPreferenceMutation();
  const [draft, setDraft] = useState<string | null>(null);
  const current = self.data?.billing_preference;
  const selected = BILLING_PREFERENCE_OPTIONS.find(
    (o) => o.value === (draft ?? current),
  );
  const pending = change.isPending || self.isFetching;
  return (
    <section
      id="billing-preference"
      className="flex scroll-mt-20 flex-wrap items-center gap-3 border p-4"
    >
      <h2 id="preference-label" className="grow text-sm font-semibold">
        {t("PRICING.BILLING_FLOW.PREFERENCE")}
      </h2>
      {self.isError || (!selected && !self.isPending) ? (
        <Button
          variant="outline"
          disabled={pending}
          onClick={() => self.refetch()}
        >
          {t("MAIN.ACTIONS.TRY_AGAIN")}
        </Button>
      ) : (
        selected && (
          <>
            <Select
              value={selected.value}
              onValueChange={setDraft}
              disabled={pending}
            >
              <SelectTrigger
                aria-labelledby="preference-label"
                className="min-h-11 max-w-full"
              >
                <SelectValue>{t(selected.key)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {BILLING_PREFERENCE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {t(o.key)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              disabled={pending || selected.value === current}
              className="h-11"
              onClick={() =>
                change.mutate(
                  { body: { billing_preference: selected.value } },
                  { onSuccess: () => setDraft(null) },
                )
              }
            >
              {t("COMMON.SAVE")}
            </Button>
            <p className="text-muted-foreground w-full text-sm">
              {t("PRICING.FAQ.A2")}
            </p>
          </>
        )
      )}
    </section>
  );
}

function BuySection(props: {
  title: string;
  hint: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-border border">
      <header className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <div className="flex items-baseline gap-3">
          <span className="text-sm font-semibold">{props.title}</span>
          <span className="text-muted-foreground text-sm">{props.hint}</span>
        </div>
        {props.action}
      </header>
      <div className="p-4">
        <SectionBoundary>{props.children}</SectionBoundary>
      </div>
    </section>
  );
}
