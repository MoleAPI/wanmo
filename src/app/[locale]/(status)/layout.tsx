import { ContentBoundary } from "@/components/elements/feedback/content-boundary";

import { SkipLink } from "@/components/layout/skip-link";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function StatusLayout(props: Props) {
  return (
    <>
      <SkipLink />
      <main
        id="main-content"
        tabIndex={-1}
        className="wanmo-shell bg-background flex-1"
      >
        <ContentBoundary>{props.children}</ContentBoundary>
      </main>
    </>
  );
}
