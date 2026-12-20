import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "./keys";

const page = { p: 2, page_size: 20 };
for (const [prefix, filtered] of [
  [queryKeys.topUpHistory(), queryKeys.topUpHistory(page)],
  [queryKeys.partnerGiftCards(), queryKeys.partnerGiftCards(page)],
  [queryKeys.conversations(), queryKeys.conversations("draft")],
  [queryKeys.tokens(), queryKeys.tokens({ p: 1, page_size: 50 })],
] as const) {
  test(`refreshing ${prefix[0]} includes filtered results`, async () => {
    const client = new QueryClient();
    client.setQueryData(filtered, []);
    client.setQueryData(queryKeys.status(), {});
    await client.invalidateQueries({ queryKey: prefix });
    expect(client.getQueryState(filtered)?.isInvalidated).toBe(true);
    expect(client.getQueryState(queryKeys.status())?.isInvalidated).toBe(false);
    client.clear();
  });
}
