"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useCustomProvidersQuery } from "@/hooks/ai/custom-providers-hook";
import { useJsPluginsQuery } from "@/hooks/ai/js-plugins-hook";
import { useCardsQuery } from "@/hooks/ai/rp/cards";
import { useCharactersQuery } from "@/hooks/ai/rp/characters";
import { useLorebooksQuery } from "@/hooks/ai/rp/lorebooks";
import { usePersonasQuery } from "@/hooks/ai/rp/personas";
import { usePresetsQuery } from "@/hooks/ai/rp/presets";
import { queryKeys } from "@/lib/react-query/keys";
import {
  backupAgeDays,
  backupIsDue,
  readBackupState,
  snoozeBackupReminder,
} from "@/lib/utils/backup-reminder";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

const RECHECK_MS = 30 * 60_000;

// Everything lives only in this browser, and a cleaner app or the browser itself
// can delete it while the app is closed. Only for users who built something of
// their own: a stock chat is cheap to lose, a lorebook is not.
export function BackupReminder() {
  const t = useTranslations();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const customCount = [
    useCharactersQuery().data,
    useLorebooksQuery().data,
    usePersonasQuery().data,
    usePresetsQuery().data,
    useCardsQuery().data,
    useCustomProvidersQuery().data,
    useJsPluginsQuery().data,
  ].reduce((n, rows) => n + (rows?.length ?? 0), 0);
  const stateQuery = useQuery({
    queryKey: queryKeys.backupReminder(),
    queryFn: () => ({ ...readBackupState(), now: Date.now() }),
    refetchInterval: RECHECK_MS,
  });

  const state = stateQuery.data;
  const due = !!state && customCount > 0 && backupIsDue(state, state.now);
  const ageDays = state ? backupAgeDays(state, state.now) : null;
  if (!due) return null;
  const refresh = () =>
    void qc.invalidateQueries({ queryKey: queryKeys.backupReminder() });
  const backUp = async () => {
    try {
      const { backupNow } =
        await import("@/lib/db/client/data/diagnostics/db-export");
      await backupNow();
    } catch (e) {
      toast.error(String(e));
    } finally {
      refresh();
    }
  };
  return (
    <section
      role="status"
      aria-label={t("CHAT.MORE.BACKUP_REMINDER")}
      className="bg-muted/60 mx-auto my-3 max-h-[35dvh] w-[calc(100%-2rem)] max-w-[600px] shrink-0 overflow-y-auto rounded-xl border p-4 text-sm"
    >
      <div className="flex items-start gap-3">
        <Icon
          name="database"
          className="text-muted-foreground mt-0.5 size-5 shrink-0"
        />
        <div className="min-w-0">
          <p className="font-medium">
            {ageDays === null
              ? t("CHAT.BACKUP_NOTICE_NEVER")
              : t("CHAT.BACKUP_NOTICE_LAST", { days: ageDays })}
          </p>
          <p className="text-muted-foreground mt-1 leading-relaxed">
            {t("CHAT.BACKUP_NOTICE_LOCAL_ONLY")}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 sm:pl-8">
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await backUp();
            } finally {
              setBusy(false);
            }
          }}
        >
          {t("CHAT.BACKUP_NOW")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            snoozeBackupReminder();
            refresh();
          }}
        >
          {t("CHAT.BACKUP_LATER")}
        </Button>
      </div>
    </section>
  );
}
