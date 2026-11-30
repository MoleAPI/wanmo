import { AuthRedirectCleanup } from "@/components/provider/app/auth-redirect-cleanup";
import { PullToRefresh } from "@/components/pages/sidebar/chat/layout/pull-to-refresh";
import { BackupReminder } from "@/components/pages/sidebar/chat/layout/backup-reminder";
import { PriceWatch } from "@/components/pages/sidebar/chat/layout/price-watch";
import { SidebarLayout } from "@/components/layout/sidebar/sidebar-layout";
import { RpDialogs } from "@/components/pages/sidebar/chat/rp/rp-dialogs";
import { ChatRuntimeProvider } from "@/components/pages/sidebar/chat/runtime/chat-runtime-provider";
import { ViewportFixes } from "@/components/pages/sidebar/chat/layout/viewport-fixes";
import { ConversationList } from "@/components/pages/sidebar/chat/sidebar/conversation-list";
import { AuthHydration } from "@/components/provider/state/auth-hydration";
import { ChatStoreProvider } from "@/components/provider/state/chat-store-provider";
import getQueryClient from "@/lib/react-query/client";
import { queryKeys } from "@/lib/react-query/keys";
import { prefetchElysia } from "@/lib/react-query/prefetch";
import { rpc } from "@/lib/rpc";
import { getCookieValue } from "@/lib/utils/server";
import { CHAT_STORE_KEY, type ChatState } from "@/store/chat-store";

import { ChatStudioSplit } from "@/components/pages/sidebar/chat/layout/chat-studio-split";
import { API_KEY_ENV_VAR } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { getRequestSiteOrigin } from "@/lib/config/request-origin";
import { studioLocale } from "@/lib/studio/demo-manifest";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

// Prefetched into the request-scoped client that AuthHydration dehydrates
// below, so the chat shell renders with no post-mount round-trip. Only
// affordable because pricing arrives as curated slices; the full ~490KB
// pricing list stays out of here.
export default async function ChatLayout(props: Props) {
  const queryClient = getQueryClient();
  const [chatStoreCookie, { locale }, siteOrigin] = await Promise.all([
    getCookieValue<ChatState>(CHAT_STORE_KEY),
    props.params,
    getRequestSiteOrigin(),
    prefetchElysia(queryClient, queryKeys.pricingCatalog(), () =>
      rpc.api.models.pricing.catalog.get(),
    ),
    prefetchElysia(queryClient, queryKeys.modelStatusComponents(), () =>
      rpc.api.models["model-status"].components.get(),
    ),
  ]);

  return (
    <AuthHydration withBestKey>
      <ChatStoreProvider data={chatStoreCookie}>
        <ChatRuntimeProvider>
          <ViewportFixes />
          <BackupReminder />
          <PriceWatch />
          <PullToRefresh />
          <SidebarLayout
            before={<AuthRedirectCleanup />}
            navConfig="chat"
            chatContent={<ConversationList />}
          >
            <ChatStudioSplit
              locale={studioLocale(locale)}
              apiUrl={env.apiUrl}
              siteOrigin={siteOrigin}
              keyVar={API_KEY_ENV_VAR}
            >
              {props.children}
            </ChatStudioSplit>
          </SidebarLayout>
          <RpDialogs />
        </ChatRuntimeProvider>
      </ChatStoreProvider>
    </AuthHydration>
  );
}
