"use client";

import { useSignupStart } from "./use-signup-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassAuthCard } from "@/components/ui/glass-auth-card";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import { useMarkDirtyForm } from "@/hooks/ui/use-rp-form";
import { getPathname, Link } from "@/i18n/navigation";
import { errorCategory, trackEvent } from "@/lib/analytics";
import { rpc } from "@/lib/rpc";
import { extractErrorDetail } from "@/lib/utils/client";
import { deleteCookie, getCookie } from "cookies-next/client";
import { retrySeconds } from "./retry-seconds";
import { AFF_CODE_KEY, RESEND_COOLDOWN_SECONDS } from "@/lib/config/constants";
import { finishLogin } from "./auth-redirect-capture";
import type { VerificationMethod } from "@/lib/validation/auth";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { OAuthButtons } from "./oauth-buttons";
import { AuthTurnstile } from "./auth-turnstile";
import { TwoFAForm } from "./twofa-form";
import { TermsNotice, useTermsShown } from "./terms-notice";
import type { EarlyEmail } from "../sidebar/chat/early-send";

const CHAT_FLOW = "chat-email-flow";
const api = rpc.api.auth.account.login["email-link"];
export function EmailLinkForm({
  initialEmail = "",
  earlyEmail,
  landing = false,
  onPassword,
  onChatVerified,
}: {
  initialEmail?: string;
  earlyEmail?: EarlyEmail;
  landing?: boolean;
  onPassword?: () => void;
  onChatVerified?: (userId?: number) => Promise<boolean>;
}) {
  const startSignup = useSignupStart("email_link");
  const t = useTranslations();
  const locale = useLocale();
  const { data: status, isError } = useStatusQuery();
  const [email, setEmail] = useState(initialEmail);
  // The server-rendered input can be filled before the form hydrates.
  const captureEmail = useCallback((input: HTMLInputElement | null) => {
    if (input?.value) setEmail(input.value);
  }, []);
  const [sent, setSent] = useState(!!earlyEmail?.sentAt);
  const [chatVerified, setChatVerified] = useState(false);
  // Returning from the inbox must not apply a pending update mid-verification.
  useMarkDirtyForm(email.length > 0 || sent);
  const [seconds, setSeconds] = useState(() =>
    earlyEmail?.sentAt
      ? Math.max(
          0,
          RESEND_COOLDOWN_SECONDS -
            Math.floor((Date.now() - earlyEmail.sentAt) / 1000),
        )
      : 0,
  );
  const [verifyLimited, setVerifyLimited] = useState(false);
  const [oauthPending, setOauthPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(earlyEmail?.error ?? "");
  const [challenge, setChallenge] = useState<{
    flow_token: string;
    methods?: VerificationMethod[];
  }>();
  const [captcha, setCaptcha] = useState<string>();
  const [queued, setQueued] = useState(earlyEmail?.queued);
  useEffect(() => {
    if (!queued) return;
    const timer = setTimeout(
      () => {
        setQueued(undefined);
        setError("code_not_sent");
      },
      Math.max(0, queued.until - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [queued]);
  const ref = useRef<TurnstileInstance>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const started = useRef(false);
  const link = useRef<string | null>(null);
  const notice =
    (initialEmail && !onChatVerified) || status?.register_enabled === false
      ? "login"
      : "register";
  const terms = useTermsShown(notice);
  const required = status?.turnstile_check;
  const [invited, setInvited] = useState(false);
  useEffect(() => {
    queueMicrotask(() => setInvited(!!getCookie(AFF_CODE_KEY)));
  }, []);
  const enabled = status?.email_link_login === true;
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  // Only the requesting tab holds this id in memory. A link in a new tab
  // completes the same browser-bound flow without inheriting permission to send.
  const chatFlow = useRef<string | null>(null);
  function requested() {
    try {
      if (onChatVerified) {
        chatFlow.current = crypto.randomUUID();
        localStorage.setItem(CHAT_FLOW, chatFlow.current);
      } else localStorage.removeItem(CHAT_FLOW);
    } catch {
      /* Code verification in this tab still works. */
    }
    trackEvent("email_link_requested", {});
  }
  const resumeRequest = useEffectEvent(requested);
  const showPassword = useEffectEvent(() => onPassword?.());
  useEffect(() => {
    if (earlyEmail?.sentAt || earlyEmail?.error) startSignup();
    if (earlyEmail?.error)
      trackEvent("auth_error", {
        flow: "email_link",
        category: errorCategory({ message: earlyEmail.error }),
      });
    if (earlyEmail?.password) showPassword();
    if (earlyEmail?.sentAt && !chatFlow.current) resumeRequest();
  }, [earlyEmail, startSignup]);
  useEffect(() => {
    if (!onChatVerified) return;
    const verified = (event: StorageEvent) => {
      if (
        event.key === "wanmo-session-changed" &&
        chatFlow.current &&
        event.newValue === chatFlow.current
      ) {
        chatFlow.current = null;
        void onChatVerified();
      }
    };
    window.addEventListener("storage", verified, true);
    return () => window.removeEventListener("storage", verified, true);
  }, [onChatVerified]);

  async function finish(userId?: number) {
    deleteCookie(AFF_CODE_KEY);
    trackEvent(landing ? "email_link_login_link" : "email_link_login_code", {});
    let emailFlow = null;
    try {
      if (landing) emailFlow = localStorage.getItem(CHAT_FLOW);
      localStorage.removeItem(CHAT_FLOW);
    } catch {
      /* Cross-tab notification is optional. */
    }
    if (emailFlow) setChatVerified(true);
    const resumed = await onChatVerified?.(userId);
    finishLogin(locale, { reload: !!onChatVerified, emailFlow, resumed });
  }
  const canQueue = !!(onChatVerified && required && status.turnstile_site_key);
  function requestCode(address: string) {
    if (busy || seconds || queued) return;
    if (canQueue && !captcha) {
      setError("");
      setQueued({ address, until: Date.now() + 60000 });
      return;
    }
    void submit(undefined, captcha, address);
  }

  async function submit(
    proof?: { link_secret: string } | { code: string },
    verification = captcha,
    address = email.trim(),
  ) {
    if (
      submitting.current ||
      (proof && verifyLimited && seconds > 0) ||
      !enabled ||
      (!proof && (seconds || (required && !verification)))
    )
      return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      if (!proof) {
        const result = await api.post({
          email: address,
          locale,
          ...terms,
          turnstile: verification,
        });
        if (!result.data?.success) throw result;
        setVerifyLimited(false);
        requested();
        setSent(true);
        if (codeInput.current) codeInput.current.value = "";
        setSeconds(RESEND_COOLDOWN_SECONDS);
      } else {
        const result = await api.verify.post(proof);
        if (!result.data?.success) throw result;
        if (result.data.challenge) setChallenge(result.data.challenge);
        else await finish(result.data.userId);
      }
    } catch (e) {
      const detail = extractErrorDetail(e);
      trackEvent("auth_error", {
        flow: "email_link",
        category: errorCategory(detail),
      });
      const { code, status } = detail;
      if (code === "missing_flow" && landing)
        trackEvent("email_link_wrong_browser", {});
      const retry = retrySeconds(e);
      if (retry) {
        setSeconds(retry);
        setVerifyLimited(!!proof);
        return;
      }
      setError(status === 429 ? "rate_limit_exceeded" : code || "unknown");
    } finally {
      if (!proof) {
        ref.current?.reset();
        setCaptcha(undefined);
      }
      submitting.current = false;
      setBusy(false);
    }
  }

  const submitLink = useEffectEvent((link_secret: string | null) => {
    if (link_secret) void submit({ link_secret });
    else {
      trackEvent("auth_error", { flow: "email_link", category: "other" });
      setError("email_link_invalid");
    }
  });
  useLayoutEffect(() => {
    if (!landing || started.current) return;
    if (location.hash) {
      link.current = new URLSearchParams(location.hash.slice(1)).get("l");
      history.replaceState(history.state, "", location.pathname);
    }
    if (!enabled) return;
    started.current = true;
    const secret = link.current;
    link.current = null;
    queueMicrotask(() => submitLink(secret));
  }, [landing, enabled]);

  if (chatVerified)
    return (
      <GlassAuthCard
        title={t("SETTINGS.SECURITY.VERIFY.OAUTH_DONE")}
        description={t("SETTINGS.SECURITY.VERIFY.OAUTH_CLOSE_WINDOW")}
      >
        <a
          className="block text-center text-sm underline"
          href={getPathname({ locale, href: "/chat" })}
        >
          {t("HOME.CTA.CHAT")}
        </a>
      </GlassAuthCard>
    );

  if (challenge)
    return (
      <TwoFAForm
        flowToken={challenge.flow_token}
        methods={challenge.methods}
        onSuccess={finish}
      />
    );
  const wrong = landing && error === "missing_flow";
  const failed =
    error === "email_link_expired" ||
    error === "email_link_code_attempts" ||
    (!landing && error === "missing_flow");
  const message =
    error === "code_not_sent"
      ? t("AUTH.VERIFICATION.FAILED")
      : wrong
        ? t("AUTH.EMAIL_LINK.RETURN")
        : failed
          ? t("AUTH.EMAIL_LINK.EXPIRED")
          : error === "email_link_invalid"
            ? t("AUTH.EMAIL_LINK.INVALID")
            : error === "email_link_disabled" || error === "turnstile_failed"
              ? t("AUTH.VERIFICATION.UNAVAILABLE")
              : error === "rate_limit_exceeded"
                ? t("ERRORS.RATE_LIMITED")
                : t("ERRORS.REQUEST_FAILED");
  if (landing)
    return (
      <GlassAuthCard title={t("AUTH.LOGIN.TITLE")}>
        <p className="text-center text-sm" role="status">
          {!enabled && (status || isError)
            ? t("AUTH.VERIFICATION.UNAVAILABLE")
            : error
              ? message
              : t("AUTH.LOGGING_IN")}
        </p>
        {(error || !enabled) && (
          <Link
            href="/login"
            className="mt-4 block text-center text-sm underline"
          >
            {t("NAV.LOG_IN")}
          </Link>
        )}
      </GlassAuthCard>
    );
  const firstScreen =
    onPassword &&
    !sent &&
    status &&
    (status.google_oauth || status.github_oauth);
  return (
    <GlassAuthCard
      className={
        firstScreen
          ? "px-4 py-5 max-[350px]:-mx-2 max-[350px]:w-[calc(100%+1rem)] sm:px-8 sm:py-7 [&>div:first-child]:mb-5"
          : undefined
      }
      title={t(
        sent
          ? "AUTH.EMAIL_LINK.CHECK"
          : firstScreen
            ? "AUTH.LOGIN.TITLE"
            : "AUTH.EMAIL_LINK.CONTINUE",
      )}
      description={
        sent ? (
          <bdi className="wrap-anywhere">{email}</bdi>
        ) : (!initialEmail || onChatVerified) &&
          invited &&
          status?.register_enabled !== false ? (
          <span className="text-primary">
            {t("CONSOLE.INVITE")}
            {status?.quota_for_invitee && status.quota_per_unit
              ? " +$" + status.quota_for_invitee / status.quota_per_unit
              : ""}
          </span>
        ) : undefined
      }
    >
      {firstScreen && (
        <OAuthButtons
          beforeEmail
          status={status}
          termsVariant={notice}
          turnstileToken={captcha}
          disabled={busy || !!queued}
          onPending={(pending) => {
            setOauthPending(pending);
            if (pending) setCaptcha(undefined);
          }}
          onTurnstileSpent={() => {
            setCaptcha(undefined);
            ref.current?.reset();
          }}
        />
      )}
      <form
        onInputCapture={startSignup}
        onSubmitCapture={startSignup}
        className={firstScreen ? "grid min-w-0 gap-3" : "grid min-w-0 gap-4"}
        onSubmit={(e) => {
          e.preventDefault();
          if (oauthPending) return;
          const fields = new FormData(e.currentTarget);
          if (sent) {
            setQueued(undefined);
            return void submit({ code: String(fields.get("code")) });
          }
          // Autofill during hydration may not dispatch a change event.
          const address = String(fields.get("email") ?? "").trim();
          if (!address) return;
          setEmail(address);
          requestCode(address);
        }}
      >
        {sent ? (
          <>
            <p className="text-muted-foreground text-center text-sm">
              {t("AUTH.EMAIL_LINK.HINT")}
            </p>
            <Input
              ref={codeInput}
              onInput={() => setQueued(undefined)}
              defaultValue={
                email === initialEmail ? earlyEmail?.code : undefined
              }
              key="code"
              name="code"
              spellCheck={false}
              autoCapitalize="none"
              placeholder="000000"
              aria-label={t("AUTH.FORM.VERIFICATION_CODE")}
              required
              autoComplete="one-time-code"
              inputMode="numeric"
              maxLength={6}
              pattern="[0-9]{6}"
              className="h-12 text-center font-mono text-lg tracking-widest"
              dir="ltr"
            />
            <Button
              type="submit"
              disabled={busy || failed || (verifyLimited && seconds > 0)}
            >
              {t("AUTH.LOGIN.BUTTON")}
            </Button>
          </>
        ) : (
          <Input
            key="email"
            readOnly={!!queued}
            name="email"
            spellCheck={false}
            autoCapitalize="none"
            type="email"
            autoComplete="email"
            defaultValue={initialEmail}
            ref={captureEmail}
            onChange={(e) => {
              setEmail(e.target.value);
              if (firstScreen && !e.target.value.trim()) setCaptcha(undefined);
            }}
            maxLength={254}
            required
            aria-label={t("AUTH.FORM.EMAIL")}
            placeholder={t("AUTH.FORM.EMAIL_PLACEHOLDER")}
            className="h-11"
          />
        )}
        {required &&
          (!firstScreen ||
            !status.turnstile_site_key ||
            (!oauthPending && !!email.trim())) &&
          (!sent || (!seconds && (!onChatVerified || queued))) &&
          (status.turnstile_site_key ? (
            <div className="flex justify-center">
              <AuthTurnstile
                ref={ref}
                siteKey={status.turnstile_site_key}
                background={!!onChatVerified}
                onToken={(token) => {
                  setCaptcha(token);
                  if (token && error === "code_not_sent") setError("");
                  if (!queued) return;
                  setQueued(undefined);
                  if (!token) {
                    if (sent) setError("code_not_sent");
                    return;
                  }
                  if (
                    onChatVerified &&
                    queued.address === email.trim() &&
                    queued.until > Date.now()
                  )
                    void submit(undefined, token);
                }}
              />
            </div>
          ) : (
            <p role="alert">{t("AUTH.VERIFICATION.UNAVAILABLE")}</p>
          ))}
        {error && (
          <p className="text-destructive text-center text-sm" role="alert">
            {message}
          </p>
        )}
        {sent ? (
          <div className="flex flex-wrap justify-center gap-3 text-sm">
            <button
              type="button"
              disabled={
                busy ||
                !!seconds ||
                !!queued ||
                (required && !captcha && !canQueue)
              }
              className="disabled:opacity-60"
              onClick={() => requestCode(email.trim())}
            >
              {queued
                ? t("CHAT.CODE_PENDING")
                : seconds
                  ? t("CONSOLE.RESEND", { seconds })
                  : t("AUTH.VERIFICATION.RESEND")}
            </button>
            <button
              type="button"
              disabled={busy}
              className="underline"
              onClick={() => {
                chatFlow.current = null;
                setQueued(undefined);
                setSent(false);
                setSeconds(0);
                setEmail("");
                setError("");
                setCaptcha(undefined);
                ref.current?.reset();
              }}
            >
              {t("AUTH.EMAIL_LINK.CHANGE")}
            </button>
          </div>
        ) : (
          <>
            {onChatVerified && status?.register_enabled !== false && (
              <p className="text-muted-foreground text-center text-sm">
                {t("CHAT.NEW_EMAIL_ACCOUNT")}
              </p>
            )}
            <Button
              type="submit"
              disabled={
                busy ||
                oauthPending ||
                !!queued ||
                seconds > 0 ||
                (!onChatVerified && !email.trim()) ||
                (required && !captcha && !canQueue)
              }
              className="h-11"
            >
              {queued
                ? t("CHAT.CODE_PENDING")
                : seconds
                  ? t("CONSOLE.RESEND", { seconds })
                  : t("AUTH.VERIFICATION.SEND_CODE")}
            </Button>
            {queued && (
              <button
                type="button"
                className="text-sm underline"
                onClick={() => setQueued(undefined)}
              >
                {t("COMMON.CANCEL")}
              </button>
            )}
            <TermsNotice variant={notice} />
            {onChatVerified && status?.register_enabled === false && (
              <Link href="/register" className="text-center text-sm underline">
                {t("AUTH.WAITLIST.JOIN")}
              </Link>
            )}
            {onPassword ? (
              <button
                type="button"
                disabled={busy || oauthPending}
                className="min-h-11 text-center text-sm underline"
                onClick={() => {
                  setQueued(undefined);
                  onPassword();
                }}
              >
                {t("AUTH.EMAIL_LINK.PASSWORD")}
              </button>
            ) : (
              <Link
                href={{ pathname: "/login", query: { mode: "password" } }}
                className="text-center text-sm underline"
              >
                {t("AUTH.EMAIL_LINK.PASSWORD")}
              </Link>
            )}
          </>
        )}
      </form>
    </GlassAuthCard>
  );
}
