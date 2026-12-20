"use client";

import { SidebarPageHeader } from "@/components/elements/content/sidebar-page-header";
import { BadgeGenerator } from "@/components/elements/badge/badge-generator";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import { Link } from "@/i18n/navigation";
import { PageContent } from "@/components/layout/sidebar/sidebar-layout";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthQuery } from "@/hooks/auth/auth-hook";

import { renderQuota } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { copyText } from "@/lib/utils/client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CommissionsTab } from "./commissions-tab";
import { InviteesTab } from "./invitees-tab";
import { commissionRate } from "./commission-rate";
import { TransferDialog } from "./transfer-dialog";

export function Invitation({ compact = false }: { compact?: boolean }) {
  const t = useTranslations();
  const user = useAuthQuery().data;
  const status = useStatusQuery().data;
  const affCode = user?.aff_code;
  const rate = commissionRate(
    user?.aff_commission_rate,
    status?.referral_commission_percent,
  );
  const unit = status?.quota_per_unit;
  const inviter = status?.quota_for_inviter;
  const invitee = status?.quota_for_invitee;
  const money = (value: number) =>
    "$" + Number((value / (unit || 1)).toFixed(8));
  if (!affCode) return null;
  const inviteLink = affCode
    ? `${env.appUrl}/register?aff=${encodeURIComponent(affCode)}`
    : "";

  function handleCopyLink() {
    if (!inviteLink) return;
    void copyText(t, inviteLink, t("AFFILIATE.LINK_COPIED"));
  }

  return (
    <section id="invite" className="space-y-2 rounded-lg border p-4">
      <h2 className="font-semibold">{t("CONSOLE.REFER")}</h2>
      {!!unit &&
        unit > 0 &&
        inviter != null &&
        invitee != null &&
        inviter > 0 &&
        invitee > 0 && (
          <p>
            {t("CONSOLE.BONUS", {
              inviter: money(inviter),
              invitee: money(invitee),
            })}
          </p>
        )}
      {rate != null && (
        <p className="text-sm">
          {t("CONSOLE.RATE", { rate: rate + "%" })}
          {!!user?.aff_commission_max_recharges &&
            " · " +
              t("AFFILIATE.MAX_RECHARGES") +
              " " +
              user.aff_commission_max_recharges}
        </p>
      )}
      <div className="flex items-center gap-2">
        <div className="bg-muted flex min-w-0 flex-1 items-center overflow-hidden px-3 py-2">
          <code className="text-foreground truncate font-mono text-xs">
            {compact ? affCode : inviteLink}
          </code>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleCopyLink}
          disabled={!inviteLink}
        >
          <Icon name="copy" data-icon="inline-start" className="h-3.5 w-3.5" />
          {t("AFFILIATE.COPY_LINK")}
        </Button>
      </div>

      {compact && (
        <Link
          href="/affiliate"
          className="inline-flex min-h-11 items-center text-sm underline"
        >
          {t("AFFILIATE.TAB_INVITEES")} · {t("AFFILIATE.TRANSFER.SECTION")}
        </Link>
      )}
    </section>
  );
}
export function Affiliate() {
  const t = useTranslations();
  const user = useAuthQuery().data;
  const [transferOpen, setTransferOpen] = useState(false);
  const affCode = user?.aff_code ?? "";
  const pendingQuota = user?.aff_quota ?? 0;
  return (
    <PageContent>
      <SidebarPageHeader
        className="mb-5"
        eyebrow={t("CONSOLE.REFER")}
        title={t("AFFILIATE.TITLE")}
      />
      <Invitation />
      <div className="my-5">
        <span className="text-muted-foreground mb-3 block font-mono text-[10px] font-medium tracking-widest uppercase">
          {t("AFFILIATE.TRANSFER.SECTION")}
        </span>
        <p className="text-muted-foreground mb-3 text-xs">
          {t("AFFILIATE.TRANSFER.DESC")}
        </p>
        <div className="flex items-center gap-2">
          <span className="text-foreground font-mono text-sm font-bold tabular-nums">
            {renderQuota(pendingQuota)}
          </span>
          <span className="text-muted-foreground text-xs">
            {t("AFFILIATE.AVAILABLE")}
          </span>
        </div>
        <Button
          size="sm"
          className="mt-3"
          onClick={() => setTransferOpen(true)}
          disabled={pendingQuota <= 0}
        >
          <Icon
            name="arrow-right-left"
            data-icon="inline-start"
            className="h-3.5 w-3.5"
          />
          {t("AFFILIATE.TRANSFER.TO_BALANCE")}
        </Button>
      </div>
      <details className="mb-4">
        <summary className="cursor-pointer">
          {t("AFFILIATE.BADGE_GENERATOR.TITLE")}
        </summary>
        <BadgeGenerator defaultType="referral" refCode={affCode} />
      </details>
      <Tabs defaultValue="invitees">
        <TabsList variant="line">
          <TabsTrigger value="invitees">
            <Icon name="users" className="h-3.5 w-3.5" />
            {t("AFFILIATE.TAB_INVITEES")}
          </TabsTrigger>
          <TabsTrigger value="commissions">
            <Icon name="gift" className="h-3.5 w-3.5" />
            {t("AFFILIATE.TAB_COMMISSIONS")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="invitees">
          <InviteesTab />
        </TabsContent>
        <TabsContent value="commissions">
          <CommissionsTab />
        </TabsContent>
      </Tabs>

      <TransferDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        pendingQuota={pendingQuota}
      />
    </PageContent>
  );
}
