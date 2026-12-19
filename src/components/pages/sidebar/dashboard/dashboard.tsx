"use client";

import { SidebarPageHeader } from "@/components/elements/content/sidebar-page-header";
import { PageContent } from "@/components/layout/sidebar/sidebar-layout";
import { Icon } from "@/components/ui/icon";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUserDisplay } from "@/hooks/ui/user-display-hook";
import type { TimeRange } from "@/store/dashboard-store";
import { dashboardStoreAtom } from "@/store/dashboard-store";
import { dayjs } from "@/lib/utils/format/date";
import { useSetAtom } from "jotai";
import { useTranslations } from "next-intl";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { Starter } from "./starter";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { trackEvent } from "@/lib/analytics";
import { useEffect, useRef, useState } from "react";
import { AnalyticsSection } from "./analytics-section";
import { FlowSection } from "./flow-section";
import { OverviewSection } from "./overview-section";
import { upper } from "@/lib/utils/base";

type DashboardProps = {
  serverTimestamps: TimeRange;
};

const SECTIONS = [
  { value: "analytics", Component: AnalyticsSection },
  { value: "overview", Component: OverviewSection },
  { value: "flow", Component: FlowSection },
] as const;
const SECTION_VALUES = SECTIONS.map((section) => section.value);

export function Dashboard(props: DashboardProps) {
  const setDashboardStore = useSetAtom(dashboardStoreAtom);
  const hydrated = useRef<boolean | null>(null);
  if (hydrated.current == null) {
    hydrated.current = true;
    setDashboardStore(props.serverTimestamps);
  }
  const t = useTranslations();
  const user = useAuthQuery().data;
  // Keep the working configuration visible when the first success refreshes usage.
  const [testedBy, setTestedBy] = useState<number>();
  useEffect(() => {
    if (!user?.id || user.request_count == null) return;
    const flag = "first-request:" + user.id;
    try {
      if (user.request_count === 0 && !localStorage.getItem(flag))
        localStorage.setItem(flag, "waiting");
      if (user.request_count > 0 && localStorage.getItem(flag) === "waiting") {
        localStorage.setItem(flag, "sent");
        trackEvent("first_request_success", {});
      }
    } catch {
      /* Storage can be disabled. */
    }
  }, [user?.id, user?.request_count]);
  const displayName = useUserDisplay().displayName;
  const [activeSection, setActiveSection] = useQueryState(
    "section",
    parseAsStringLiteral(SECTION_VALUES).withDefault("overview"),
  );

  function setSection(next: string) {
    const section =
      SECTION_VALUES.find((value) => value === next) ?? "overview";
    if (section !== "overview") setTestedBy(undefined);
    setActiveSection(section);
  }

  const hours = dayjs().hour();
  const greetingKey =
    hours >= 5 && hours < 12
      ? "DASHBOARD.GREETING.MORNING"
      : hours >= 12 && hours < 18
        ? "DASHBOARD.GREETING.AFTERNOON"
        : "DASHBOARD.GREETING.EVENING";
  const greeting = t(greetingKey);

  return (
    <PageContent>
      <div className="mb-6 flex items-center justify-between">
        <SidebarPageHeader
          eyebrow={t("SIDEBAR.DASHBOARD")}
          title={`${greeting}, ${displayName}`}
        />
        <div className="text-muted-foreground hidden items-center gap-1.5 md:flex">
          <Icon name="activity" className="h-3 w-3" />
          <span
            className="font-mono text-[10px] tracking-widest uppercase"
            suppressHydrationWarning
          >
            {dayjs().format("MMM D, YYYY")}
          </span>
        </div>
      </div>

      {user?.id &&
      (user.request_count === 0 || testedBy === user.id) &&
      activeSection === "overview" ? (
        <Starter
          key={user.id}
          id={user.id}
          onTested={() => setTestedBy(user.id)}
        />
      ) : null}
      <Tabs value={activeSection} onValueChange={setSection} className="gap-6">
        <TabsList variant="line">
          {SECTIONS.map((section) => (
            <TabsTrigger
              key={section.value}
              value={section.value}
              className="font-mono text-xs"
            >
              {t(`DASHBOARD.SECTION.${upper(section.value)}`)}
            </TabsTrigger>
          ))}
        </TabsList>

        {SECTIONS.map((section) => (
          <TabsContent key={section.value} value={section.value}>
            <section.Component />
          </TabsContent>
        ))}
      </Tabs>
    </PageContent>
  );
}
