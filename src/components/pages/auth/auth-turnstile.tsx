"use client";

import {
  DEFAULT_SCRIPT_ID,
  Turnstile,
  type TurnstileInstance,
} from "@marsidev/react-turnstile";
import { useTranslations } from "next-intl";
import { useEffect, useState, useCallback, type Ref } from "react";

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
    if (state !== "loading" && state !== "interactive") return;
    const timeout = setTimeout(() => setState("slow"), 8000);
    return () => clearTimeout(timeout);
  }, [state, attempt]);

  function fail() {
    onToken();
    setState("failed");
  }

  const retry = useCallback(() => {
    // A failed script tag prevents the loader from injecting a replacement.
    if (!window.turnstile) document.getElementById(DEFAULT_SCRIPT_ID)?.remove();
    setState("loading");
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    // A throttled background challenge can stop reporting callbacks.
    if (state !== "failed" && state !== "slow") return;
    function resume() {
      if (document.visibilityState === "visible") retry();
    }
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    return () => {
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
    };
  }, [state, retry]);

  return (
    <div>
      <Turnstile
        key={attempt}
        ref={ref}
        siteKey={siteKey}
        options={{
          appearance: background ? "interaction-only" : "always",
          retry: "auto",
          retryInterval: 4000,
          refreshTimeout: "auto",
        }}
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
          <button
            type="button"
            className="min-h-11 px-2 underline"
            onClick={retry}
          >
            {t("MAIN.ACTIONS.TRY_AGAIN")}
          </button>
        </p>
      )}
    </div>
  );
}
