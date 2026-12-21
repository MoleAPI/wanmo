"use client";

import {
  DEFAULT_SCRIPT_ID,
  Turnstile,
  type TurnstileInstance,
} from "@marsidev/react-turnstile";
import { useTranslations } from "next-intl";
import { useEffect, useState, type Ref } from "react";

export function AuthTurnstile({
  ref,
  siteKey,
  background,
  onToken,
}: {
  ref: Ref<TurnstileInstance>;
  siteKey: string;
  background?: boolean;
  onToken: (token?: string) => void;
}) {
  const t = useTranslations();
  const [state, setState] = useState<
    "loading" | "slow" | "interactive" | "ready" | "failed"
  >("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (state !== "loading") return;
    const timeout = setTimeout(() => setState("slow"), 15000);
    return () => clearTimeout(timeout);
  }, [state]);

  function fail() {
    onToken();
    setState("failed");
  }

  function retry() {
    // A failed script tag prevents the loader from injecting a replacement.
    if (!window.turnstile) document.getElementById(DEFAULT_SCRIPT_ID)?.remove();
    setState("loading");
    setAttempt((current) => current + 1);
  }

  return (
    <div>
      <Turnstile
        key={attempt}
        ref={ref}
        siteKey={siteKey}
        options={background ? { appearance: "interaction-only" } : undefined}
        scriptOptions={{ onError: fail }}
        onBeforeInteractive={() => setState("interactive")}
        onAfterInteractive={() =>
          setState((current) =>
            current === "interactive" ? "loading" : current,
          )
        }
        onSuccess={(token) => {
          setState("ready");
          onToken(token);
        }}
        onExpire={() => {
          onToken();
          setState("loading");
        }}
        onTimeout={fail}
        onUnsupported={fail}
        onError={fail}
      />
      {(state === "failed" || state === "slow") && (
        <p
          role={state === "failed" ? "alert" : "status"}
          className={
            state === "failed"
              ? "text-destructive text-center text-sm"
              : "text-muted-foreground text-center text-sm"
          }
        >
          {state === "failed"
            ? t("AUTH.VERIFICATION.UNAVAILABLE")
            : t("AUTH.TWO_FA.VERIFYING")}{" "}
          <button type="button" className="underline" onClick={retry}>
            {t("MAIN.ACTIONS.TRY_AGAIN")}
          </button>
        </p>
      )}
    </div>
  );
}
