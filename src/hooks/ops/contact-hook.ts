"use client";

import {
  parseEnterpriseContactResponse,
  type EnterpriseContactRequest,
  type EnterpriseContactResponse,
} from "@/lib/enterprise/contact-payload";
import { useApiMutation } from "@/lib/react-query/hooks";
import { rpc } from "@/lib/rpc";
import type { EdenArgs } from "@/lib/types/eden";
import { handleElysia } from "@/lib/utils/base";

export function useSendContactMutation() {
  return useApiMutation({
    mutationFn: async (args: EdenArgs<typeof rpc.api.ops.contact, "post">) =>
      handleElysia(await rpc.api.ops.contact.post(args.body)),
  });
}

/**
 * Posts an enterprise inquiry to the same contact route. Never throws: a
 * network failure or an answer that is not one of our envelopes is
 * "temporarily unavailable", so the form has exactly five outcomes to render.
 */
export async function submitEnterpriseContact(
  body: EnterpriseContactRequest,
): Promise<EnterpriseContactResponse> {
  const response = await rpc.api.ops.contact.post(body).catch(() => null);
  if (!response) return { result: "temporarily_unavailable" };
  return parseEnterpriseContactResponse(
    response.status,
    response.data ?? response.error?.value,
  );
}
