import { expect, test } from "bun:test";
import { reloadAfterLogout } from "./session-navigation";

test("logout leaves private chats and preserves localized public pages", () => {
  for (const [pathname, expected] of [
    ["/zh-CN/chat/demo", "/zh-CN/chat"],
    ["/tr/sohbet/demo/", "/tr/sohbet"],
    [encodeURI("/ru/чат/demo"), encodeURI("/ru/чат")],
    ["/en/chat/cards", "reload"],
    ["/de/chat/karten", "reload"],
    ["/en/chat/presets", "reload"],
    ["/en/chat/providers", "reload"],
    ["/en/chat", "reload"],
    ["/en/docs/chat", "reload"],
    ["//chat/demo", "reload"],
  ]) {
    const calls: string[] = [];
    reloadAfterLogout({
      pathname,
      replace: (to) => calls.push(String(to)),
      reload: () => calls.push("reload"),
    });
    expect(calls).toEqual([expected]);
  }
});
