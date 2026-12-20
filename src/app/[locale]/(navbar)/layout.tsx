import { ContentBoundary } from "@/components/elements/feedback/content-boundary";
import { SkipLink } from "@/components/layout/skip-link";
import { Footer } from "@/components/layout/nav/footer";
import { NavAuth } from "@/components/layout/nav/nav-auth";
import { Navbar } from "@/components/layout/nav/navbar";
import getQueryClient from "@/lib/react-query/client";
import { queryKeys } from "@/lib/react-query/keys";
import { prefetchElysia } from "@/lib/react-query/prefetch";
import { rpc } from "@/lib/rpc";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function NavbarLayout(props: Props) {
  // Registration links in both the navbar and page need the same first render.
  const client = getQueryClient();
  await prefetchElysia(
    client,
    queryKeys.status(),
    () =>
      rpc.api.auth.account.status.get({
        fetch: { signal: AbortSignal.timeout(1500) },
      }),
    { public: true },
  );
  const state = dehydrate(client, {
    shouldDehydrateQuery: (q) =>
      q.queryKey[0] === queryKeys.status()[0] && q.state.status === "success",
  });
  return (
    <HydrationBoundary state={state}>
      <div className="wanmo-shell flex min-h-svh flex-col">
        <SkipLink />
        <Navbar authSlot={<NavAuth />} />
        {/* bg-background is what the wallpaper theme tints down to panelOpacity.
          Without it these pages have no surface at all and the image runs
          straight behind the tables. SidebarInset gives the other groups theirs. */}
        <main id="main-content" tabIndex={-1} className="bg-background flex-1">
          {/* The className pads the error fallback only. A page pads itself
            past the fixed 56px navbar (pt-24 sm:pt-28 on its first block);
            padding here would double the home hero's. */}
          <ContentBoundary className="pt-24 pb-24">
            {props.children}
          </ContentBoundary>
        </main>
        {/* The footer paints bg-muted/30, and the theme's tint rule matches the
          bare .bg-muted class, not the /30 opacity variant, so it never gets a
          surface of its own and the wallpaper runs through it. */}
        <div className="bg-background">
          <Footer />
        </div>
      </div>
    </HydrationBoundary>
  );
}
