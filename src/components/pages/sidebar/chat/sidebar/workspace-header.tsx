"use client";

import { Icon } from "@/components/ui/icon";
import { openRpTabAtom } from "@/components/pages/sidebar/chat/rp/rp-dialogs";
import { Link } from "@/i18n/navigation";
import { useSetAtom } from "jotai";
import { useTranslations } from "next-intl";

export function WorkspaceSidebarHeader() {
  const t = useTranslations();
  const open = useSetAtom(openRpTabAtom);
  return (
    <div className="px-4 pt-3 pb-1.5 group-data-[collapsible=icon]:hidden">
      <div className="text-foreground text-base leading-snug font-semibold">
        {t("CHAT.AGENT.TOGGLE")}
      </div>
      <nav className="text-foreground/80 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
        <button
          type="button"
          className="hover:text-foreground inline-flex items-center gap-1 font-medium"
          onClick={() => open("characters")}
        >
          <Icon name="users" className="size-3.5" />
          {t("RP.SIDEBAR_TAB_CHARACTERS")}
        </button>
        <span aria-hidden>·</span>
        <Link href="/chat/cards" className="hover:text-foreground font-medium">
          {t("RP.SIDEBAR_TAB_CARDS")}
        </Link>
      </nav>
    </div>
  );
}
