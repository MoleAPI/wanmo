import { parseSetCookie } from "cookie";
import { Context } from "elysia";
import type { CookieOptions } from "elysia/cookies";
import {
  ACCESS_TOKEN_COOKIE,
  ACCESS_TOKEN_FALLBACK_MAX_AGE,
  COOKIE_MAX_AGE,
  EDGE_SESSION_COOKIE,
  USER_ID_COOKIE,
} from "../config/constants";
import { serverEnv } from "@/server/env";
import { env } from "../config/env";
import { edgeSessionValue, signUserId } from "../utils/session-cookie";
import { authResponseChecker, type AuthResponseData } from "../validation/auth";

function parseAuthResponse(raw: unknown): AuthResponseData | undefined {
  return authResponseChecker.Check(raw) ? raw : undefined;
}

export const secureAuthCookies =
  process.env.NODE_ENV === "production" || env.siteOrigin.startsWith("https:");

export async function setSessionCookies(
  cookie: Context["cookie"],
  userId: string | number,
  accessToken: string,
  accessExpiresAt?: number,
): Promise<void> {
  const base: CookieOptions = {
    path: "/",
    sameSite: "lax",
    secure: secureAuthCookies,
  };
  cookie[USER_ID_COOKIE].set({
    ...base,
    value: await signUserId(userId),
    maxAge: COOKIE_MAX_AGE,
    httpOnly: true,
  });
  const remaining = accessExpiresAt
    ? accessExpiresAt - Math.floor(Date.now() / 1000)
    : 0;
  cookie[ACCESS_TOKEN_COOKIE].set({
    ...base,
    value: accessToken,
    maxAge: accessExpiresAt
      ? Math.max(remaining, 60)
      : ACCESS_TOKEN_FALLBACK_MAX_AGE,
    httpOnly: true,
  });
  setEdgeSessionCookie(cookie, userId);
}

export function setEdgeSessionCookie(
  cookie: Context["cookie"],
  userId: string | number,
): void {
  if (!serverEnv.edgeSessionSecret) return;
  cookie[EDGE_SESSION_COOKIE].set({
    path: "/",
    secure: secureAuthCookies,
    sameSite: "lax",
    value: edgeSessionValue(userId),
    maxAge: COOKIE_MAX_AGE,
    httpOnly: true,
  });
}

export const refreshName = "new_api_refresh";
const refreshScope = {
  path: "/api/auth/account/logout",
  secure: true,
  httpOnly: true,
  sameSite: "strict",
} as const;

// The gateway's cookie path doesn't cover the web logout route.
export function keepLogoutCookie(cookie: Context["cookie"], headers: Headers) {
  const raw = headers
    .getSetCookie()
    .find((value) => value.startsWith(refreshName + "="));
  const refresh = raw ? parseSetCookie(raw) : undefined;
  cookie[refreshName].set({
    ...refreshScope,
    value: refresh?.value ?? "",
    maxAge: refresh?.value ? refresh.maxAge : 0,
  });
}

export function clearSessionCookies(cookie: Context["cookie"]): void {
  cookie[refreshName].set({ ...refreshScope, value: "", maxAge: 0 });
  // .remove() skips cookies missing from this request.
  for (const name of [
    ACCESS_TOKEN_COOKIE,
    USER_ID_COOKIE,
    EDGE_SESSION_COOKIE,
    "local-user-id",
  ]) {
    cookie[name].set({ value: "", path: "/", maxAge: 0, sameSite: "lax" });
  }
}

export async function handleAuthResponse(
  res: { data: unknown; headers: Headers },
  cookie: Context["cookie"],
  set: Context["set"],
) {
  const body = parseAuthResponse(res.data);
  const data = body?.data;
  const id = data?.user?.id;
  if (data?.access_token && id) {
    // Multiple cookies turn Elysia's headers into a Headers instance before JSON detection.
    set.headers["content-type"] = "application/json";
    keepLogoutCookie(cookie, res.headers);
    await setSessionCookies(
      cookie,
      id,
      data.access_token,
      data.access_expires_at,
    );
  }
  return body;
}
