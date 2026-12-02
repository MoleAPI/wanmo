import { AuthHydration } from "@/components/provider/state/auth-hydration";
import { AuthRedirectCleanup } from "@/components/provider/app/auth-redirect-cleanup";
import { ContentBoundary } from "@/components/elements/feedback/content-boundary";

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthHydration>
      <AuthRedirectCleanup />
      <main className="bg-background h-svh overflow-hidden">
        <ContentBoundary>{children}</ContentBoundary>
      </main>
    </AuthHydration>
  );
}
