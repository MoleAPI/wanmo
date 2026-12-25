"use client";

import { errorCategory, trackEvent } from "@/lib/analytics";
import {
  useTermsShown,
  type TermsNoticeVariant,
} from "@/components/pages/auth/terms-notice";
import { Icon } from "@/components/ui/icon";
import { AFF_CODE_KEY, type TranslationKey } from "@/lib/config/constants";
import type { IconName } from "@/lib/config/icon-map";
import { env } from "@/lib/config/env";
import {
  readAttributionCookie,
  serializeAttributionForQuery,
} from "@/lib/attribution";
import { rpc } from "@/lib/rpc";
import { handleElysia } from "@/lib/utils/base";
import { logChatDebug } from "@/lib/utils/chat-debug-log";
import { extractErrorDetail, handleError } from "@/lib/utils/client";
import type { CustomerType } from "@/lib/validation/auth";
import type { StatusData } from "@/openapi";
import { getCookie } from "cookies-next/client";
import { useTranslations } from "next-intl";
import { AuthTurnstile } from "./auth-turnstile";
import { useRef, useState } from "react";

type OAuthButtonsProps = {
  status: StatusData;
  beforeEmail?: boolean;
  disabled?: boolean;
  onPending?: (pending: boolean) => void;
  /** The parent form's Turnstile token; the gateway challenges every anonymous OAuth start. */
  turnstileToken?: string;
  /** Called when a start failed after spending the token, so the parent can reissue it. */
  onTurnstileSpent?: () => void;
  /** Set on the signup page: the gateway stores the customer type on an account this login creates. */
  signup?: { customerType: CustomerType };
  /** Rendered above the buttons, so it is read before an account gets created. */
  notice?: React.ReactNode;
  /** The terms notice the page shows, recorded on an account this login creates. */
  termsVariant: TermsNoticeVariant;
};

type OAuthProvider = { key: string; label: string; icon: IconName };

const BUILTIN_PROVIDERS = [
  ["google", "google_oauth", "AUTH.OAUTH.GOOGLE", "brand-google"],
  ["github", "github_oauth", "AUTH.OAUTH.GITHUB", "brand-github"],
  ["discord", "discord_oauth", "AUTH.OAUTH.DISCORD", "brand-discord"],
  ["oidc", "oidc_enabled", "AUTH.OAUTH.OIDC", "log-in"],
  ["linuxdo", "linuxdo_oauth", "AUTH.OAUTH.LINUXDO", "log-in"],
] as const satisfies readonly [
  string,
  keyof StatusData,
  TranslationKey,
  IconName,
][];

// redirect_uri must stay the BARE ${server}/oauth/<provider>: new-api's SPA owns
// that route, and pointing it at the /api Go handler breaks the round-trip.
export function buildOAuthAuthorizeUrl(
  provider: string,
  status: StatusData,
  state: string,
): string | null {
  const serverAddress = status.server_address || env.apiUrl;
  const redirectUri = `${serverAddress}/oauth/${provider}`;
  const encodedRedirect = encodeURIComponent(redirectUri);
  switch (provider) {
    case "github":
      return `https://github.com/login/oauth/authorize?client_id=${status.github_client_id}&state=${state}&scope=user:email&redirect_uri=${encodedRedirect}`;
    case "discord":
      return `https://discord.com/api/oauth2/authorize?client_id=${status.discord_client_id}&state=${state}&response_type=code&scope=identify+email&redirect_uri=${encodedRedirect}`;
    case "google":
      return `https://accounts.google.com/o/oauth2/v2/auth?client_id=${status.google_client_id}&state=${state}&response_type=code&scope=openid+email+profile&redirect_uri=${encodedRedirect}`;
    case "oidc":
      return `${status.oidc_authorization_endpoint}?client_id=${status.oidc_client_id}&state=${state}&response_type=code&scope=openid+profile+email&redirect_uri=${encodedRedirect}`;
    case "linuxdo":
      return `https://connect.linux.do/oauth2/authorize?client_id=${status.linuxdo_client_id}&state=${state}&response_type=code&redirect_uri=${encodedRedirect}`;
  }
  const custom = (status.custom_oauth_providers ?? []).find(
    (p) => p.slug === provider,
  );
  if (!custom) return null;
  const params = new URLSearchParams({
    client_id: custom.client_id,
    state,
    response_type: "code",
    scope: custom.scopes || "openid profile email",
    redirect_uri: redirectUri,
  });
  return `${custom.authorization_endpoint}?${params.toString()}`;
}

export function OAuthButtons(props: OAuthButtonsProps) {
  const t = useTranslations();
  const [loading, setLoading] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<OAuthProvider>();
  const waiting = useRef<OAuthProvider | null>(null);
  const termsShown = useTermsShown(props.termsVariant);

  const providers: OAuthProvider[] = [
    ...BUILTIN_PROVIDERS.filter((p) => props.status[p[1]]).map((p) => ({
      key: p[0],
      label: t(p[2]),
      icon: p[3],
    })),
    ...(props.status.custom_oauth_providers ?? []).map((custom) => ({
      key: custom.slug,
      label: custom.name,
      icon: "log-in" as const,
    })),
  ];

  if (providers.length === 0) return null;

  const awaitingTurnstile =
    props.status.turnstile_check === true && !props.turnstileToken;

  function select(provider: OAuthProvider) {
    if (!awaitingTurnstile)
      return void handleOAuth(provider, props.turnstileToken);
    waiting.current = provider;
    setChallenge(provider);
    props.onPending?.(true);
  }

  async function handleOAuth(provider: OAuthProvider, token?: string) {
    trackEvent("signup_start", { method: "oauth" });
    setLoading(provider.key);
    props.onPending?.(true);
    logChatDebug("auth.oauth.start", { provider: provider.key });
    try {
      const callbackUrl = `${window.location.origin}/api/auth/account/oauth/callback`;
      const affCode = getCookie(AFF_CODE_KEY);
      const state = handleElysia(
        await rpc.api.auth.account.oauth.state.get({
          query: {
            provider: provider.key,
            redirect: callbackUrl,
            aff: typeof affCode === "string" ? affCode : undefined,
            customer_type: props.signup?.customerType,
            turnstile: token,
            attr: serializeAttributionForQuery(readAttributionCookie()),
            ...termsShown,
          },
        }),
      );
      const url = buildOAuthAuthorizeUrl(provider.key, props.status, state);
      if (!url) {
        trackEvent("auth_error", {
          flow: "oauth",
          category: "unexpected_response",
        });
        logChatDebug("auth.oauth.no_url", { provider: provider.key });
        return;
      }
      logChatDebug("auth.oauth.redirect", {
        provider: provider.key,
        host: new URL(url).host,
        hasClientId: !url.includes("client_id=undefined"),
      });
      window.location.assign(url);
    } catch (e) {
      trackEvent("auth_error", {
        flow: "oauth",
        category: errorCategory(extractErrorDetail(e)),
      });
      logChatDebug("auth.oauth.error", {
        provider: provider.key,
        error: extractErrorDetail(e),
      });
      props.onTurnstileSpent?.();
      handleError(e, t);
    } finally {
      setLoading(null);
      props.onPending?.(false);
    }
  }

  return (
    <div
      className={
        props.beforeEmail ? "mb-3 flex flex-col-reverse gap-3" : "space-y-4"
      }
    >
      <div className="relative flex items-center gap-4">
        <div className="bg-border/60 h-px flex-1" />
        <span className="text-muted-foreground text-xs tracking-wider uppercase">
          {t(
            props.beforeEmail
              ? "AUTH.EMAIL_LINK.CONTINUE"
              : "AUTH.OR_CONTINUE_WITH",
          )}
        </span>
        <div className="bg-border/60 h-px flex-1" />
      </div>

      {challenge && props.status.turnstile_site_key && (
        <div className="flex flex-col items-center">
          <AuthTurnstile
            ref={null}
            siteKey={props.status.turnstile_site_key}
            onToken={(token) => {
              if (!token || waiting.current !== challenge) return;
              waiting.current = null;
              setChallenge(undefined);
              void handleOAuth(challenge, token);
            }}
          />
          <button
            type="button"
            className="min-h-11 text-sm underline"
            onClick={() => {
              waiting.current = null;
              setChallenge(undefined);
              props.onPending?.(false);
            }}
          >
            {t("COMMON.CANCEL")}
          </button>
        </div>
      )}
      {props.notice}

      <div
        className={
          props.beforeEmail && providers.length === 2
            ? "grid grid-cols-2 gap-2"
            : "grid gap-2"
        }
      >
        {providers.map((provider) => (
          <button
            key={provider.key}
            type="button"
            aria-label={provider.label}
            aria-busy={
              loading === provider.key || challenge?.key === provider.key
            }
            onClick={() => select(provider)}
            disabled={
              props.disabled ||
              loading !== null ||
              !!challenge ||
              (awaitingTurnstile &&
                (!props.beforeEmail || !props.status.turnstile_site_key))
            }
            className="border-border/60 bg-background/60 hover:bg-accent text-foreground aria-busy:border-primary flex min-h-11 w-full min-w-0 items-center justify-center gap-2 rounded-2xl border px-2 text-sm font-medium wrap-anywhere transition-colors disabled:opacity-50 aria-busy:opacity-100!"
          >
            {loading === provider.key ? (
              <span className="text-muted-foreground text-xs">...</span>
            ) : (
              <>
                <Icon name={provider.icon} className="h-4 w-4 shrink-0" />
                {provider.label}
              </>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
