"use client";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { useTranslations } from "next-intl";
import { useEffect, useState, type Ref } from "react";

export function AuthTurnstile({
  ref,
  siteKey,
  onToken,
}: {
  ref: Ref<TurnstileInstance>;
  siteKey: string;
  onToken: (token?: string) => void;
}) {
  const t = useTranslations();
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    if (state !== "loading") return;
    const timeout = setTimeout(() => setState("failed"), 15000);
    return () => clearTimeout(timeout);
  }, [state]);

  function fail() {
    onToken();
    setState("failed");
  }

  return (
    <div>
      <Turnstile
        ref={ref}
        siteKey={siteKey}
        scriptOptions={{ onError: fail }}
        onWidgetLoad={() => setState("ready")}
        onSuccess={(token) => {
          setState("ready");
          onToken(token);
        }}
        onExpire={() => onToken()}
        onTimeout={fail}
        onUnsupported={fail}
        onError={fail}
      />
      {state === "failed" && (
        <p role="alert" className="text-destructive text-center text-sm">
          {t("AUTH.VERIFICATION.UNAVAILABLE")}{" "}
          <button
            type="button"
            className="underline"
            onClick={() => window.location.reload()}
          >
            {t("MAIN.ACTIONS.TRY_AGAIN")}
          </button>
        </p>
      )}
    </div>
  );
}
