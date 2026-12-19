"use client";

import { trackEvent } from "@/lib/analytics";
import { useApiMutation, useElysiaQuery } from "@/lib/react-query/hooks";

import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { queryKeys } from "@/lib/react-query/keys";
import { rpc } from "@/lib/rpc";
import type { EdenArgs, EdenQuery } from "@/lib/types/eden";
import { DataTableId } from "@/lib/types/enums";
import { handleElysia } from "@/lib/utils/base";
import { createTableAtoms } from "@/store/data-table-store";
import { useAtomValue } from "jotai";

type TokenRoute = typeof rpc.api.billing.token;

const tokenTableAtoms = createTableAtoms(DataTableId.TOKENS);

function useTokenTableQueryKey() {
  const store = useAtomValue(tokenTableAtoms.baseAtom);
  return queryKeys.tokens({
    p: store.pagination.pageIndex + 1,
    keyword: store.globalFilter || undefined,
  });
}

export function useBestKeyQuery() {
  const authQuery = useAuthQuery();
  return useElysiaQuery(
    queryKeys.bestKey(),
    () => rpc.api.billing.token["best-key"].get(),
    {
      enabled: !!authQuery.data,
      select: (data) => (data?.key ? `sk-${data.key}` : null),
    },
  );
}

export function useTokensQuery(query?: EdenQuery<TokenRoute["search"]>) {
  const authQuery = useAuthQuery();
  return useElysiaQuery(
    queryKeys.tokens(query),
    () => rpc.api.billing.token.search.get({ query }),
    { enabled: !!authQuery.data },
  );
}

export function useUserGroupsQuery() {
  const authQuery = useAuthQuery();
  return useElysiaQuery(
    queryKeys.userGroups(),
    () => rpc.api.billing.token.groups.get(),
    { enabled: !!authQuery.data },
  );
}

export function useCreateTokenMutation() {
  const queryKey = useTokenTableQueryKey();
  return useApiMutation({
    mutationFn: async (args: EdenArgs<TokenRoute, "post">) =>
      handleElysia(await rpc.api.billing.token.post(args.body)),
    onSuccess: () => trackEvent("key_created", {}),
    invalidates: [queryKey, queryKeys.bestKey()],
  });
}

export function useUpdateTokenMutation() {
  const queryKey = useTokenTableQueryKey();
  return useApiMutation({
    mutationFn: async (args: EdenArgs<TokenRoute, "put">) =>
      handleElysia(await rpc.api.billing.token.put(args.body)),
    invalidates: [queryKey],
  });
}

export function useToggleTokenStatusMutation() {
  const queryKey = useTokenTableQueryKey();
  return useApiMutation({
    mutationFn: async (args: EdenArgs<TokenRoute["status"], "put">) =>
      handleElysia(await rpc.api.billing.token.status.put(args.body)),
    invalidates: [queryKey],
  });
}

export function useFetchTokenKeyMutation() {
  return useApiMutation({
    mutationFn: async (args: { id: string | number }) =>
      handleElysia(await rpc.api.billing.token(args).key.post()),
  });
}

export function useDeleteTokenMutation() {
  const queryKey = useTokenTableQueryKey();
  return useApiMutation({
    mutationFn: async (args: { id: string | number }) =>
      handleElysia(await rpc.api.billing.token(args).delete()),
    invalidates: [queryKey],
  });
}

/**
 * Creates a capped key for one coding client and returns it in `sk-` form.
 * The create call answers without the key, so the newest token by that name
 * is read back and its key fetched. Lane preset `auto` carries no band:
 * group "auto" with an empty mapping.
 */
export function useCreateScopedKeyMutation() {
  const queryKey = useTokenTableQueryKey();
  return useApiMutation({
    mutationFn: async (args: { name: string; capQuota: number }) => {
      handleElysia(
        await rpc.api.billing.token.post({
          name: args.name,
          remain_quota: args.capQuota,
          unlimited_quota: false,
          expired_time: -1,
          model_limits_enabled: false,
          model_limits: "",
          allow_ips: "",
          group: "auto",
          group_mapping: "",
          cross_group_retry: true,
        }),
      );
      trackEvent("key_created", {});
      return readCreatedKey(args.name);
    },
    invalidates: [queryKey, queryKeys.bestKey()],
  });
}

export async function readCreatedKey(name: string) {
  const page = handleElysia(
    await rpc.api.billing.token.search.get({
      query: { keyword: name, page_size: 20 },
    }),
  );
  const newest = (page.items ?? [])
    .filter((token) => token.name === name)
    .sort((a, b) => b.id - a.id)[0];
  if (!newest) return null;
  const key = handleElysia(
    await rpc.api.billing.token({ id: newest.id }).key.post(),
  );
  return key.key ? `sk-${key.key}` : null;
}
