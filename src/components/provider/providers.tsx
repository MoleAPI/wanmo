import type { ChatState } from "@/store/chat-store";
import { ChatTaskHost } from "./app/chat-task-host";
import { ConfirmProvider } from "@/components/ui/confirm";
import { TriggerAlertProvider } from "@/components/ui/trigger-alert";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ReactNode } from "react";
import { LanguageProvider } from "./app/language-provider";
import { ThemeProvider } from "./app/theme-provider";
import { UserThemeProvider } from "@/components/provider/app/user-theme-provider";
import type { UserTheme } from "@/lib/theme/theme-types";
import { WebMcpProvider } from "./app/webmcp-provider";
import { JotaiProvider } from "./state/jotai-provider";
import { UserThemeStoreProvider } from "./state/user-theme-store-provider";
import { QueryProvider } from "./state/query-provider";
import {
  DbTransferDialogLoader,
  WebDavDialogLoader,
} from "@/components/pages/sidebar/chat/chat-actions-menu/db-transfer-dialog-loader";

export function Providers(props: {
  children: ReactNode;
  userTheme?: UserTheme;
  chatState?: ChatState;
}) {
  return (
    <QueryProvider>
      <JotaiProvider>
        <UserThemeStoreProvider data={props.userTheme}>
          <LanguageProvider>
            <ThemeProvider>
              <UserThemeProvider>
                <WebMcpProvider />
                <ConfirmProvider />
                <DbTransferDialogLoader />
                <WebDavDialogLoader />
                <TriggerAlertProvider />
                <TooltipProvider>
                  <ChatTaskHost data={props.chatState}>
                    {props.children}
                  </ChatTaskHost>
                </TooltipProvider>
              </UserThemeProvider>
            </ThemeProvider>
          </LanguageProvider>
        </UserThemeStoreProvider>
      </JotaiProvider>
    </QueryProvider>
  );
}
