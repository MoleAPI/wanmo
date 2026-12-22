"use client";

import { useSignupStart } from "./use-signup-start";
import { errorCategory, trackEvent } from "@/lib/analytics";
import { useHydrated } from "@/hooks/ui/use-hydrated";

import { safeJsonParse } from "@/lib/utils/base";
import { MyFormInput } from "@/components/elements/form/my-form-input";
import { OAuthButtons } from "@/components/pages/auth/oauth-buttons";
import { TermsNotice } from "@/components/pages/auth/terms-notice";
import { EmailLinkForm } from "./email-link-form";
import { TwoFAForm } from "@/components/pages/auth/twofa-form";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import {
  AuthCardSkeleton,
  GlassAuthCard,
} from "@/components/ui/glass-auth-card";
import { useLoginMutation } from "@/hooks/auth/auth-hook";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import { Link } from "@/i18n/navigation";
import { finishLogin } from "./auth-redirect-capture";
import {
  APP_VALUES,
  LOGIN_CHALLENGE_COOKIE,
  OAUTH_ERROR_QUERY,
} from "@/lib/config/constants";
import {
  loginChallengeChecker,
  loginChecker,
  loginSchema,
  type LoginSchema,
  type VerificationMethod,
} from "@/lib/validation/auth";
import { formDefaults, safeParse } from "@/lib/validation/helpers";
import { logChatDebug } from "@/lib/utils/chat-debug-log";
import { extractErrorDetail } from "@/lib/utils/client";
import { typeboxResolver } from "@hookform/resolvers/typebox";
import { AuthTurnstile } from "./auth-turnstile";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { deleteCookie, getCookie } from "cookies-next/client";
import { useQueryState } from "nuqs";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

export function LoginForm() {
  const startSignup = useSignupStart("password");
  const t = useTranslations();
  const locale = useLocale();
  const loginMutation = useLoginMutation();
  const statusQuery = useStatusQuery();
  const hydrated = useHydrated();

  const form = useForm({
    resolver: typeboxResolver(loginSchema),
    defaultValues: formDefaults(loginSchema),
  });

  const [mode, setMode] = useQueryState("mode");
  const passwordMode = mode === "password";
  const [show2FA, setShow2FA] = useState(false);
  const [twoFAFlowToken, setTwoFAFlowToken] = useState<string | undefined>();
  const [challengeMethods, setChallengeMethods] = useState<
    VerificationMethod[] | undefined
  >();
  const [oauthError, setOauthError] = useQueryState(OAUTH_ERROR_QUERY);
  const [formError, setFormError] = useState(oauthError ?? undefined);
  const [turnstileToken, setTurnstileToken] = useState<string | undefined>();
  const turnstileRef = useRef<TurnstileInstance>(null);

  useEffect(() => {
    if (oauthError) {
      trackEvent("auth_error", {
        flow: "oauth",
        category: errorCategory({ message: oauthError }),
      });
      void setOauthError(null);
    }
  }, [oauthError, setOauthError]);

  // An OAuth login whose account has 2FA lands here with the challenge it still owes.
  useEffect(() => {
    const raw = getCookie(LOGIN_CHALLENGE_COOKIE);
    if (typeof raw !== "string") return;
    deleteCookie(LOGIN_CHALLENGE_COOKIE, { path: "/" });
    const challenge = safeJsonParse<unknown>(raw, null);
    if (!loginChallengeChecker.Check(challenge)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the cookie is only readable after hydration
    setTwoFAFlowToken(challenge.flow_token);
    setChallengeMethods(challenge.methods);
    setShow2FA(true);
  }, []);

  const username = useWatch({ control: form.control, name: "username" });
  const password = useWatch({ control: form.control, name: "password" });
  const isValid = safeParse(loginChecker, { username, password }).success;

  async function onSubmit(data: LoginSchema) {
    if (statusQuery.data?.turnstile_check && !turnstileToken) return;
    setFormError(undefined);
    try {
      const result = await loginMutation.mutateAsync({
        body: {
          username: data.username.trim(),
          password: data.password,
          turnstile: turnstileToken,
        },
      });
      if (
        result &&
        "require_verification" in result &&
        result.require_verification
      ) {
        logChatDebug("auth.verification_required", {
          hasFlowToken:
            "flow_token" in result && typeof result.flow_token === "string",
        });
        if ("flow_token" in result && typeof result.flow_token === "string") {
          setTwoFAFlowToken(result.flow_token);
        }
        if ("methods" in result && Array.isArray(result.methods)) {
          setChallengeMethods(result.methods);
        }
        setShow2FA(true);
        return;
      }

      // No session and no challenge means the response contract moved under us.
      // Navigating here is what turned the require_2fa rename into a silent
      // bounce: the redirect cookie gets eaten and the auth gate sends the user
      // straight back with nothing on screen.
      if (!result || !("access_token" in result) || !result.access_token) {
        trackEvent("auth_error", {
          flow: "login",
          category: "unexpected_response",
        });
        logChatDebug("auth.login_no_session", {});
        setFormError(t("ERRORS.UNEXPECTED_ERROR"));
        return;
      }

      logChatDebug("auth.login_done", { via: "password" });
      finishLogin(locale);
    } catch (e) {
      const error = extractErrorDetail(e);
      trackEvent("auth_error", {
        flow: "login",
        category: errorCategory(error),
      });
      logChatDebug("auth.login_error", { error });
      turnstileRef.current?.reset();
      setTurnstileToken(undefined);
    }
  }

  if (show2FA) {
    return (
      <TwoFAForm
        flowToken={twoFAFlowToken}
        methods={challengeMethods}
        onSuccess={() => {
          logChatDebug("auth.login_done", { via: "2fa" });
          finishLogin(locale);
        }}
      />
    );
  }

  if (!hydrated || statusQuery.isPending) return <AuthCardSkeleton />;
  if (!statusQuery.data)
    return <p role="alert">{t("ERRORS.REQUEST_FAILED")}</p>;
  const notice =
    statusQuery.data.register_enabled === false ? "login" : "oauth";
  if (
    !passwordMode &&
    !formError &&
    statusQuery.data?.email_link_login === true
  )
    return <EmailLinkForm onPassword={() => void setMode("password")} />;
  const showPasswordForm = statusQuery.data?.password_login_enabled !== false;
  const emailAsUsername = statusQuery.data?.email_verification === true;

  return (
    <GlassAuthCard
      title={t("AUTH.LOGIN.TITLE")}
      description={t("AUTH.LOGIN.DESCRIPTION", APP_VALUES)}
    >
      <div className="space-y-6">
        {passwordMode && statusQuery.data?.email_link_login === true && (
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => void setMode(null)}
          >
            {t("AUTH.EMAIL_LINK.CONTINUE")}
          </Button>
        )}
        {showPasswordForm && (
          <Form {...form}>
            <form
              onInputCapture={startSignup}
              onSubmitCapture={startSignup}
              onSubmit={(e) => {
                form.handleSubmit(onSubmit)(e);
              }}
              className="space-y-4"
            >
              <div className="space-y-3">
                <MyFormInput
                  control={form.control}
                  name="username"
                  spellCheck={false}
                  autoCapitalize="none"
                  schema={loginSchema}
                  label={
                    emailAsUsername
                      ? t("AUTH.FORM.USERNAME_OR_EMAIL")
                      : t("AUTH.FORM.USERNAME")
                  }
                  type="text"
                  autoComplete="username"
                  placeholder={
                    emailAsUsername
                      ? t("AUTH.FORM.USERNAME_OR_EMAIL_PLACEHOLDER")
                      : t("AUTH.FORM.USERNAME_PLACEHOLDER")
                  }
                  className="border-border/60 bg-background/60 h-11 rounded-2xl px-4"
                />
                <MyFormInput
                  control={form.control}
                  name="password"
                  schema={loginSchema}
                  label={t("AUTH.FORM.PASSWORD")}
                  type="password"
                  autoComplete="current-password"
                  placeholder={t("AUTH.FORM.PASSWORD_PLACEHOLDER")}
                  className="border-border/60 bg-background/60 h-11 rounded-2xl px-4"
                />
                <div className="flex justify-end">
                  <Link
                    href="/forgot-password"
                    className="text-muted-foreground hover:text-foreground text-xs hover:underline"
                  >
                    {t("AUTH.FORGOT_PASSWORD.LINK")}
                  </Link>
                </div>
              </div>

              {statusQuery.data?.turnstile_check &&
                statusQuery.data.turnstile_site_key && (
                  <div className="flex justify-center">
                    <AuthTurnstile
                      ref={turnstileRef}
                      siteKey={statusQuery.data.turnstile_site_key}
                      onToken={setTurnstileToken}
                    />
                  </div>
                )}

              {formError && (
                <p className="text-destructive text-center text-xs font-medium">
                  {formError}
                </p>
              )}

              <Button
                type="submit"
                disabled={
                  !isValid ||
                  loginMutation.isPending ||
                  (statusQuery.data?.turnstile_check && !turnstileToken)
                }
                className="h-11 w-full font-mono text-xs font-bold tracking-widest uppercase"
              >
                {loginMutation.isPending
                  ? t("AUTH.LOGGING_IN")
                  : t("AUTH.LOGIN.BUTTON")}
              </Button>
            </form>
          </Form>
        )}

        {!showPasswordForm &&
          statusQuery.data?.turnstile_check &&
          statusQuery.data.turnstile_site_key && (
            <div className="flex justify-center">
              <AuthTurnstile
                ref={turnstileRef}
                siteKey={statusQuery.data.turnstile_site_key}
                onToken={setTurnstileToken}
              />
            </div>
          )}

        {statusQuery.data && (
          <OAuthButtons
            status={statusQuery.data}
            notice={<TermsNotice variant={notice} />}
            termsVariant={notice}
            turnstileToken={turnstileToken}
            onTurnstileSpent={() => {
              turnstileRef.current?.reset();
              setTurnstileToken(undefined);
            }}
          />
        )}

        <p className="text-muted-foreground text-center text-sm">
          {t("AUTH.DONT_HAVE_ACCOUNT")}{" "}
          <Link
            href="/register"
            className="text-foreground font-medium hover:underline"
          >
            {t("AUTH.REGISTER.BUTTON")}
          </Link>
        </p>
      </div>
    </GlassAuthCard>
  );
}
