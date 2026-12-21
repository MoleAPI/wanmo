"use client";

import { trackEvent, type AnalyticsEventProps } from "@/lib/analytics";
import { EmailLinkForm } from "@/components/pages/auth/email-link-form";
import { Link, localeUrl } from "@/i18n/navigation";
import { AFF_CODE_KEY, AUTH_REDIRECT_COOKIE } from "@/lib/config/constants";
import { rpc } from "@/lib/rpc";
import { deleteCookie } from "cookies-next/client";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

const intervals = [3, 5, 8, 13, 20, 20, 20, 20];

export function GuestReturn({
  checkout,
  cancel,
  onCancel,
}: {
  checkout: string;
  cancel: boolean;
  onCancel: (draft: { email: string; amount: number }) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [login, setLogin] = useState<string>();
  const [failure, setFailure] = useState<
    "ERRORS.REQUEST_FAILED" | "CONSOLE.DELAYED"
  >();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let step = 0;
    function report(result: AnalyticsEventProps<"checkout_return">["result"]) {
      trackEvent("checkout_return", {
        mode: "credit_pack",
        surface: "guest",
        method: "card",
        result,
      });
    }
    async function poll() {
      try {
        const res = await rpc.api.billing.guest
          .claim({ ref: checkout })
          .post({ cancel });
        if (stopped) return;
        const data = res.data;
        if (data?.status === "cancel") {
          report("cancelled");
          onCancel(data);
          return;
        }
        if (data?.status === "ok") {
          report("paid");
          deleteCookie(AFF_CODE_KEY);
          deleteCookie(AUTH_REDIRECT_COOKIE);
          try {
            localStorage.setItem(
              "topup:" + data.id + ":" + checkout,
              JSON.stringify({ order: data.order }),
            );
          } catch {
            // Billing cannot match the settled order without the local reference.
            trackEvent("payment_success", {
              mode: "credit_pack",
              method: "card",
            });
          }
          try {
            localStorage.setItem("wanmo-session-changed", String(Date.now()));
          } catch {
            /* Storage is optional. */
          }
          window.location.replace(
            localeUrl(locale, "/billing") +
              "?topup=success&checkout=" +
              encodeURIComponent(checkout),
          );
          return;
        }
        if (data?.status === "login_required") {
          report("login_required");
          if (data.paid === true)
            trackEvent("payment_success", {
              mode: "credit_pack",
              method: "card",
            });
          setLogin(data.paid ? data.email : "");
          return;
        }
        if (data?.status === "pending" || res.status === 429) {
          if (step === 0) report("pending");
          if (step >= intervals.length) {
            report("timeout");
            setFailure("CONSOLE.DELAYED");
            return;
          }
          const delay = Math.max(
            intervals[step++],
            Number(res.response.headers.get("Retry-After")) || 0,
          );
          timer = setTimeout(poll, delay * 1000);
          return;
        }
      } catch {
        /* A failed claim does not establish payment. */
      }
      if (!stopped) {
        report("failed");
        setFailure("ERRORS.REQUEST_FAILED");
      }
    }
    // A one-time claim must not run twice during a development effect replay.
    timer = setTimeout(poll, 0);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [checkout, cancel, locale, onCancel, attempt]);
  return (
    <section className="mx-auto grid max-w-md justify-items-center gap-4 px-4 pt-24 pb-12">
      {login !== undefined ? (
        login ? (
          <>
            <p role="status" className="font-semibold text-emerald-600">
              {t("CONSOLE.PAID")}
            </p>
            <EmailLinkForm initialEmail={login} />
          </>
        ) : (
          <Link className="underline" href="/login">
            {t("NAV.LOG_IN")}
          </Link>
        )
      ) : failure ? (
        <>
          <p role="alert">{t(failure)}</p>
          <button
            type="button"
            className="underline"
            onClick={() => {
              setFailure(undefined);
              retry((v) => v + 1);
            }}
          >
            {t("MAIN.ACTIONS.TRY_AGAIN")}
          </button>
        </>
      ) : (
        <p role="status">
          {t(cancel ? "STARTER.CANCELLED" : "CONSOLE.PENDING")}
        </p>
      )}
    </section>
  );
}
