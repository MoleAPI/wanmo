"use client";
import { useAtomValue } from "jotai";
import { useTranslations } from "next-intl";
import { convIdAtom } from "@/store/chat-store";
import { approvalsAtom, resolveToolApproval } from "./extensions-store";
import { Button } from "@/components/ui/button";
export function ToolApprovalCards() {
  const t = useTranslations();
  const convId = useAtomValue(convIdAtom);
  const approvals = useAtomValue(approvalsAtom).filter(
    (item) => item.convId === convId,
  );
  return (
    <>
      {approvals.map((item) => (
        <section
          role="status"
          key={item.id}
          className="mx-auto my-3 w-full max-w-2xl space-y-2 border p-4"
          aria-label={t("CHAT.EXTENSIONS.APPROVAL")}
        >
          <h3 className="text-sm font-medium">
            {t("CHAT.EXTENSIONS.APPROVAL")} · {item.tool}
          </h3>
          <pre className="max-h-32 overflow-auto text-xs break-all whitespace-pre-wrap">
            {item.summary}
          </pre>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => resolveToolApproval(item.id, true)}
            >
              {t("CHAT.EXTENSIONS.APPROVE")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => resolveToolApproval(item.id, false)}
            >
              {t("CHAT.EXTENSIONS.DENY")}
            </Button>
          </div>
        </section>
      ))}
    </>
  );
}
