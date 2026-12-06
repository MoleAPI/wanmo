"use client";
import { useAtomValue } from "jotai";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { runningTasksAtom } from "@/store/chat-tasks";
export function AgentRunningBadge() {
  const t = useTranslations();
  const task = Object.values(useAtomValue(runningTasksAtom)).find(
    (item) => item.agent,
  );
  return task ? (
    <Link
      href={{ pathname: "/chat/[convId]", params: { convId: task.convId } }}
      prefetch={false}
      className="border-primary/40 bg-primary/5 text-primary inline-flex min-h-8 items-center gap-1 border px-2 text-xs font-medium"
      aria-live="polite"
    >
      <span aria-hidden className="bg-primary size-1.5 rounded-full" />
      {t("CHAT.EXTENSIONS.BADGE")}
    </Link>
  ) : null;
}
