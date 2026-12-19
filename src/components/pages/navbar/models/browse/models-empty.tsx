"use client";

import { Waitlist } from "@/components/pages/auth/waitlist";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { env } from "@/lib/config/env";
import { useTranslations } from "next-intl";

export function ModelsEmpty(props: { filtered: boolean; onReset: () => void }) {
  const t = useTranslations();
  return (
    <div className="text-muted-foreground flex flex-col items-center gap-4 py-24 text-center text-base">
      {props.filtered ? (
        <>
          <p>{t("MODELS.EMPTY_FILTERED")}</p>
          <Button
            variant="outline"
            onClick={props.onReset}
            className="h-11 rounded-md px-5"
          >
            <Icon name="filter-x" className="mr-1.5 h-4 w-4" />
            {t("MODELS.CLEAR_FILTERS")}
          </Button>
        </>
      ) : (
        <>
          <p>{t("AUTH.WAITLIST.MODELS")}</p>
          <Waitlist source="models" />
          {env.discordUrl && (
            <a
              href={env.discordUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground inline-flex items-center gap-1.5 text-sm transition-colors"
            >
              <Icon name="brand-discord" className="h-4 w-4" />
              {t("MODELS.DISCORD")}
            </a>
          )}
        </>
      )}
    </div>
  );
}
