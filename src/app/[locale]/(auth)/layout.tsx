import { LightRibbonsCanvasLazy } from "@/components/elements/fx/light-ribbons-canvas-lazy";
import { MatrixRainCanvasLazy } from "@/components/elements/fx/matrix-rain-canvas-lazy";
import { BrandLockup } from "@/components/elements/brand/brand";
import { Link } from "@/i18n/navigation";
import getQueryClient from "@/lib/react-query/client";
import { queryKeys } from "@/lib/react-query/keys";
import { prefetchAuth, prefetchElysia } from "@/lib/react-query/prefetch";
import { rpc } from "@/lib/rpc";
import { redirectFromAuth } from "@/lib/utils/server";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations } from "next-intl/server";
import { AuthCardSkeleton } from "@/components/ui/glass-auth-card";
import { ReactNode, Suspense } from "react";

type Props = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function AuthLayout(props: Props) {
  const t = await getTranslations();
  const queryClient = getQueryClient();

  await prefetchAuth(queryClient);
  if (queryClient.getQueryData(queryKeys.auth())) await redirectFromAuth();

  return (
    <main className="wanmo-matrix-home bg-background relative flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <div
        aria-hidden
        className="matrix-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <LightRibbonsCanvasLazy />
        <MatrixRainCanvasLazy />
        <div className="matrix-veil absolute inset-0" />
      </div>
      <div className="relative z-10 flex w-full flex-col items-center has-[[data-terms-notice]]:[&>footer]:hidden">
        <div className="animate-slide-up mb-8 flex items-center gap-2">
          <Link href="/" className="flex items-center">
            <BrandLockup size={36} priority />
          </Link>
        </div>

        <Suspense fallback={<AuthCardSkeleton />}>
          <AuthContent>{props.children}</AuthContent>
        </Suspense>

        <footer className="text-muted-foreground animate-fade-in mt-8 text-center text-xs">
          <Link
            href="/terms"
            className="hover:text-foreground transition-colors"
          >
            {t("FOOTER.LEGAL_TERMS")}
          </Link>
          {" / "}
          <Link
            href="/privacy"
            className="hover:text-foreground transition-colors"
          >
            {t("FOOTER.LEGAL_PRIVACY")}
          </Link>
        </footer>
      </div>
    </main>
  );
}

async function AuthContent({ children }: { children: ReactNode }) {
  const queryClient = getQueryClient();
  await prefetchElysia(queryClient, queryKeys.status(), () =>
    rpc.api.auth.account.status.get(),
  );
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      {children}
    </HydrationBoundary>
  );
}
