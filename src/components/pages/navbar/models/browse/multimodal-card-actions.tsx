"use client";

import { chatHrefForModel } from "@/components/pages/sidebar/chat/model-from-url";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { modelHref } from "@/lib/utils/base";
import { copyText } from "@/lib/utils/client";
import { useTranslations } from "next-intl";
import { useState } from "react";

const ACTION =
  "text-muted-foreground hover:text-foreground hover:bg-muted/60 inline-flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--mx-accent)";

/**
 * The three fixed next steps under every multimodal card: copy the model id,
 * open it in chat (`/chat?model=<id>` preselects it), read its call docs.
 * The home gallery passes `docs={false}` and keeps the first two.
 * A sibling of the card's detail link, never inside it, so no interactive
 * element nests in another.
 */
export function MultimodalCardActions(props: {
  modelName: string;
  vendor: string;
  docs?: boolean;
}) {
  const t = useTranslations();
  const [copied, setCopied] = useState(false);

  function copyId() {
    void copyText(t, props.modelName).then((ok) => {
      if (!ok) return;
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <div className="border-border flex items-center gap-1 border-t p-1.5">
      <button
        type="button"
        onClick={copyId}
        className={ACTION}
        aria-label={`${t("MODELS.MULTIMODAL.ACTION_COPY_ID")}: ${props.modelName}`}
      >
        <Icon name={copied ? "check" : "copy"} className="size-3.5 shrink-0" />
        <span aria-live="polite" className="truncate">
          {copied
            ? t("MODELS.MULTIMODAL.ACTION_COPIED")
            : t("MODELS.MULTIMODAL.ACTION_COPY_ID")}
        </span>
      </button>
      <Link
        href={chatHrefForModel(props.modelName)}
        prefetch={false}
        className={ACTION}
      >
        <Icon name="message-square" className="size-3.5 shrink-0" />
        <span className="truncate">{t("MODELS.MULTIMODAL.ACTION_TRY")}</span>
      </Link>
      {props.docs !== false && (
        <Link
          href={{
            ...modelHref(props.modelName, props.vendor),
            hash: "how-to-call",
          }}
          prefetch={false}
          className={ACTION}
        >
          <Icon name="code" className="size-3.5 shrink-0" />
          <span className="truncate">{t("MODELS.MULTIMODAL.ACTION_DOCS")}</span>
        </Link>
      )}
    </div>
  );
}
