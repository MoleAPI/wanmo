import {
  ACCESS_TOKEN_COOKIE,
  GUEST_USER_ID,
  msg,
  NEW_API_USER,
  USER_ID_COOKIE,
} from "@/lib/config/constants";
import { verifyUserId } from "@/lib/utils/session-cookie";
import { addToken, getTokenKey, searchTokens } from "@/openapi";
import {
  bffServiceHeader,
  upstreamApiUrl,
  cookieString,
  clientStoreApiKey,
} from "@/server/constants";
import { serverEnv } from "@/server/env";
import { getModelByName } from "@/server/models/pricing/pricing.service";
import { status, type Cookie } from "elysia";

// Of the key resolutions, only the chat path carries the service secret. The
// dashboard's own reveal route (billing/token/route.ts) must keep producing an
// audit row, since that one is a person choosing to see a key.
function resolveHeaders(headers: Record<string, string>) {
  return { ...headers, ...bffServiceHeader() };
}

export async function assertGuestFreeModel(userId: number, model?: string) {
  if (userId !== GUEST_USER_ID || !model) return;
  if (!(await getModelByName(model))?.is_free)
    throw status(401, msg("ERRORS.UNAUTHORIZED"));
}

function isGuestToken(maskedKey: string | undefined): boolean {
  const prefix = (maskedKey ?? "").replace(/\*+$/, "");
  if (prefix.length < 4 || !serverEnv.guestApiKey) return false;
  return serverEnv.guestApiKey.startsWith(`sk-${prefix}`);
}

export async function resolveBestKey(headers: Record<string, string>) {
  return (await selectKey(headers, false)).key;
}

// Concurrent dashboard mounts must share the empty-list check and creation.
const starters = new Map<string, ReturnType<typeof starterSetup>>();

async function starterSetup(headers: Record<string, string>) {
  const token = await selectKey(headers, true);
  const models = token.key
    ? await listKeyModels(token.key).catch(() => null)
    : null;
  return { ...token, models };
}

async function listKeyModels(key: string): Promise<string[] | null> {
  // The public catalog cannot tell which models this key may call.
  const res = await fetch(new URL("/v1/models", upstreamApiUrl), {
    headers: { Authorization: "Bearer sk-" + key },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) return null;
  const { data } = await res.json();
  if (!Array.isArray(data) || !data.every((m) => typeof m?.id === "string"))
    return null;
  return data.map((m) => m.id);
}

export function starterKey(headers: Record<string, string>) {
  const id = headers[NEW_API_USER];
  if (!id || !headers.Authorization)
    throw status(401, msg("ERRORS.UNAUTHORIZED"));
  const pending = starters.get(id);
  if (pending) return pending;
  const task = starterSetup(headers).finally(() => starters.delete(id));
  starters.set(id, task);
  return task;
}

async function selectKey(headers: Record<string, string>, starter: boolean) {
  const res = await searchTokens({ p: 1, page_size: 100 }, { headers });
  const tokens = res.data?.data?.items;
  if (!res.data?.success || !Array.isArray(tokens))
    throw new Error(msg("ERRORS.UNEXPECTED_RESPONSE"));
  if (!tokens.length && !res.data.data?.total) {
    const key = await createAutoToken(headers);
    return { key, created: !!key };
  }

  // Group-pinned tokens are NEVER eligible: when that group's channel churns
  // away every request dies with get_channel_failed, writing no usage rows.
  // The guest key is a token on the admin account: picked here it would put
  // that account on free models only. The list masks keys to a prefix.
  const enabled = tokens.filter(
    (tok) => tok && tok.status === 1 && !isGuestToken(tok.key),
  );
  const unpinned = (group?: string | null) =>
    !group || group === "auto" || group === "default";
  const best =
    enabled.find(
      (tok) =>
        tok.unlimited_quota &&
        tok.group === "auto" &&
        !tok.model_limits_enabled,
    ) ??
    enabled.find((tok) => unpinned(tok.group) && !tok.model_limits_enabled) ??
    enabled.find((tok) => unpinned(tok.group));

  if (!best)
    return {
      key: starter ? null : await createAutoToken(headers),
      created: false,
    };

  const keyRes = await getTokenKey(String(best.id), {
    headers: resolveHeaders(headers),
  });
  return {
    key: keyRes.data?.data?.key ?? null,
    created: false,
    ...(!starter && best.prompt_cache === "off"
      ? { disablePromptCache: true }
      : {}),
  };
}

async function createAutoToken(
  headers: Record<string, string>,
): Promise<string | null> {
  const created = await addToken(
    {
      name: "Wanmo Chat",
      group: "auto",
      expired_time: -1,
      remain_quota: 0,
      unlimited_quota: true,
      model_limits: "",
      model_limits_enabled: false,
      cross_group_retry: false,
      default_reasoning_effort: null,
      allow_ips: null,
      group_mapping: "",
      auto_groups: null,
      allow_user_quota_query: null,
      prompt_cache: null,
    },
    { headers },
  );
  if (!created.data?.success) return null;
  const res = await searchTokens({ p: 1, page_size: 100 }, { headers });
  const fresh = res.data?.data?.items?.find(
    (tok) => tok && tok.status === 1 && tok.name === "Wanmo Chat",
  );
  if (!fresh) return null;
  const keyRes = await getTokenKey(String(fresh.id), {
    headers: resolveHeaders(headers),
  });
  return keyRes.data?.data?.key ?? null;
}

export async function authedUpstreamHeaders(
  cookie: Record<string, Cookie<unknown>>,
): Promise<Record<string, string> | null> {
  const accessToken = cookieString(cookie[ACCESS_TOKEN_COOKIE]?.value);
  const signedUserId = cookieString(cookie[USER_ID_COOKIE]?.value);
  const userId = await verifyUserId(signedUserId);
  if (!accessToken || userId === null) return null;
  return { Authorization: accessToken, [NEW_API_USER]: String(userId) };
}

export async function resolveChatCredentials(
  cookie: Record<string, Cookie<unknown>>,
): Promise<{ apiKey: string; disablePromptCache?: boolean }> {
  const ownKey = clientStoreApiKey(cookie);
  if (ownKey) return { apiKey: ownKey, disablePromptCache: true };

  const headers = await authedUpstreamHeaders(cookie);
  if (headers) {
    const selected = await selectKey(headers, false);
    if (selected.key)
      return {
        apiKey: `sk-${selected.key}`,
        disablePromptCache:
          "disablePromptCache" in selected &&
          selected.disablePromptCache === true,
      };
  }

  if (serverEnv.guestApiKey) return { apiKey: serverEnv.guestApiKey };
  throw status(401, msg("ERRORS.UNAUTHORIZED"));
}
