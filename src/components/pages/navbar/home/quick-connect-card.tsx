"use client";

import { Icon } from "@/components/ui/icon";
import { APP_VALUES } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { copyText } from "@/lib/utils/client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  quickConnectBaseUrl,
  quickConnectEnvSnippet,
  quickConnectSiteUrl,
} from "./quick-connect";

/**
 * Quick Connect (charter 4.4; spec v2.4 §6 moved it from the hero to right
 * under the four client category paths in IntegrationBanner): one prompt
 * the user pastes into their coding agent (it reads /llms.txt and configures
 * itself) and ONE Copy button. The prompt is clamped to four lines; the Base
 * URL and the manual env lines sit in a closed disclosure.
 *
 * `siteOrigin` is the request's origin, resolved on the SERVER
 * (getRequestSiteOrigin, spec v2.5 item 4), so the prompt says
 * staging.example.com/llms.txt on the test site and wanmo.ai/llms.txt in
 * production. Never derive it from the browser's location here: the first
 * client render must print the same string the server did (React #418).
 */
export function QuickConnectCard(props: { siteOrigin: string }) {
  const t = useTranslations();
  const [copied, setCopied] = useState(false);

  const prompt = t("HOME.QUICK_CONNECT.PROMPT", {
    ...APP_VALUES,
    siteUrl: quickConnectSiteUrl(props.siteOrigin),
  });

  function onCopy() {
    void copyText(t, prompt).then((ok) => {
      if (!ok) return;
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <div className="border-border bg-card w-full rounded-lg border">
      <div className="flex items-start gap-3 px-5 pt-3 pb-4">
        <div className="min-w-0 flex-1 pt-2">
          <p className="text-muted-foreground text-xs">
            {t("HOME.QUICK_CONNECT.TITLE")}
          </p>
          <p className="text-foreground mt-1 line-clamp-4 text-sm leading-relaxed break-words">
            {prompt}
          </p>
        </div>
        <button
          type="button"
          onClick={onCopy}
          aria-live="polite"
          className="text-muted-foreground hover:text-foreground -me-2 inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm transition-colors sm:h-9"
        >
          <Icon name={copied ? "check" : "copy"} className="size-4" />
          {copied
            ? t("HOME.QUICK_CONNECT.COPIED")
            : t("HOME.QUICK_CONNECT.COPY")}
        </button>
      </div>

      <details className="group border-border border-t">
        <summary className="text-muted-foreground hover:text-foreground flex h-11 cursor-pointer list-none items-center gap-1.5 px-5 text-sm transition-colors sm:h-10 [&::-webkit-details-marker]:hidden">
          <Icon
            name="chevron-right"
            className="size-4 shrink-0 transition-transform group-open:rotate-90"
          />
          {t("HOME.QUICK_CONNECT.MANUAL")}
        </summary>
        <div className="space-y-3 px-5 pb-4">
          <div>
            <p className="text-muted-foreground text-xs">
              {t("HOME.QUICK_CONNECT.BASE_URL")}
            </p>
            <p className="text-foreground mt-1 font-mono text-sm break-all select-all">
              {quickConnectBaseUrl(env.apiUrl)}
            </p>
          </div>
          <pre className="text-foreground bg-muted rounded-md px-3 py-2 font-mono text-sm leading-relaxed break-all whitespace-pre-wrap select-all">
            {quickConnectEnvSnippet(env.apiUrl)}
          </pre>
        </div>
      </details>
    </div>
  );
}
