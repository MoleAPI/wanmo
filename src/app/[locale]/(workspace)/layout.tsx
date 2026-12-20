import { AuthRedirectCleanup } from "@/components/provider/app/auth-redirect-cleanup";
import { PullToRefresh } from "@/components/pages/sidebar/chat/layout/pull-to-refresh";
import { PriceWatch } from "@/components/pages/sidebar/chat/layout/price-watch";
import { SidebarLayout } from "@/components/layout/sidebar/sidebar-layout";
import { RpDialogs } from "@/components/pages/sidebar/chat/rp/rp-dialogs";
import { ViewportFixes } from "@/components/pages/sidebar/chat/layout/viewport-fixes";
import { ConversationList } from "@/components/pages/sidebar/chat/sidebar/conversation-list";
import { AuthHydration } from "@/components/provider/state/auth-hydration";
import getQueryClient from "@/lib/react-query/client";
import { queryKeys } from "@/lib/react-query/keys";
import { prefetchAuth, prefetchElysia } from "@/lib/react-query/prefetch";
import { rpc } from "@/lib/rpc";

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
  const [{ locale }, siteOrigin] = await Promise.all([
    props.params,
    getRequestSiteOrigin(),
    prefetchAuth(queryClient),
    prefetchElysia(
      queryClient,
      queryKeys.status(),
      () => rpc.api.auth.account.status.get(),
      { public: true },
    ),
    prefetchElysia(
      queryClient,
      queryKeys.pricingCatalog(),
      () => rpc.api.models.pricing.catalog.get(),
      { public: true },
    ),
    prefetchElysia(
      queryClient,
      queryKeys.modelStatusComponents(),
      () => rpc.api.models["model-status"].components.get(),
      { public: true },
    ),
  ]);

  return (
    <AuthHydration withBestKey>
      <ViewportFixes />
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
    </AuthHydration>
  );
}
