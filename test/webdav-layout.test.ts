import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(path, "utf8");

test("WebDAV reminders stay in active chat while the shared workspace keeps its dev shell", () => {
  const layout = read("src/app/[locale]/(workspace)/layout.tsx");
  expect(layout).not.toContain("BackupReminder");
  for (const component of [
    "SidebarLayout",
    "ChatStudioSplit",
    "RpDialogs",
    "AuthRedirectCleanup",
    "AuthHydration",
    "ViewportFixes",
    "PriceWatch",
    "PullToRefresh",
  ])
    expect(layout).toContain(`<${component}`);
  expect(layout).toContain("getRequestSiteOrigin()");
  const chat = read("src/components/pages/sidebar/chat/chat.tsx");
  expect(chat.match(/<BackupReminder \/>/g)).toHaveLength(3);
  expect(chat.match(/chat-shell-reveal/g)).toHaveLength(3);
  expect(chat).toContain("<RoleDropImport />");
  const thread = read("src/components/ui/assistant-ui/thread.tsx");
  expect(thread.match(/<BackupReminder \/>/g)).toHaveLength(1);
  expect(thread).toContain("<FirstUseGuide");
  const database = read(
    "src/components/pages/sidebar/chat/chat-actions-menu/database-submenu.tsx",
  );
  const panel = database.split("if (panel)")[1].split("\n  return (")[0];
  expect(panel).toContain("WebDAV");
  expect(panel).toContain("setDataOpen(false)");
  expect(panel).toContain("setWebDavOpen(true)");
});
