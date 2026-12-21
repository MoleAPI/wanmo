"use client";

import { onVisible, trackEvent } from "@/lib/analytics";
import { Icon } from "@/components/ui/icon";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useSubscriptionSelfQuery } from "@/hooks/billing/billing-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { Link } from "@/i18n/navigation";
import { quotaToDollars } from "@/lib/utils/format/number";
import { chatAgentModeAtom } from "@/store/chat-store";
import { useAtomValue } from "jotai";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

const SEEN_KEY = "agent-plan-nudge-seen";
const LOW_BALANCE_USD = 1;

// Per-tab session flag; storage can throw (private mode, blocked site data),
// in which case the nudge simply may show again.
function readSeen(): boolean {
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function writeSeen() {
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Ignored: see readSeen.
  }
}

/**
 * Inline, at most once per session: a signed-in user with no active plan and
 * under $1 of balance turns Agent Mode on. No modal, dismissible.
 */
export function AgentModeNudge() {
  const t = useTranslations();
  const hydrated = useHydrated();
  const on = useAtomValue(chatAgentModeAtom).on;
  const user = useAuthQuery().data;
  const subscription = useSubscriptionSelfQuery().data;
  // Read once per mount: a nudge seen earlier this session never returns.
  const [seenBefore] = useState(readSeen);
  const [dismissed, setDismissed] = useState(false);

  const hasPlan = (subscription?.subscriptions ?? []).some(
    (s) => s.subscription?.status === "active",
  );
  const show =
    hydrated &&
    on &&
    !!user &&
    subscription !== undefined &&
    !hasPlan &&
    quotaToDollars(user.quota ?? 0) < LOW_BALANCE_USD &&
    !seenBefore &&
    !dismissed;

  useEffect(() => {
    if (show) writeSeen();
  }, [show]);

  if (!show) return null;
  return (
    <div className="text-muted-foreground mt-1.5 flex items-center justify-center gap-2 text-xs">
      <Link
        ref={onVisible("paywall_view", { surface: "agent_nudge" })}
        onClick={() => trackEvent("paywall_click", { surface: "agent_nudge" })}
        href="/pricing"
        className="text-primary hover:underline"
      >
        {t("CHAT.AGENT.NUDGE")}
      </Link>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label={t("CHAT.AGENT.NUDGE_DISMISS")}
        className="hover:text-foreground rounded-none p-0.5 transition-colors"
      >
        <Icon name="x" className="size-3" />
      </button>
    </div>
  );
}
