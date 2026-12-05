import "./docs.css";
import { SidebarLayout } from "@/components/layout/sidebar/sidebar-layout";
import { AuthHydration } from "@/components/provider/state/auth-hydration";

interface DocsLayoutProps {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}

export default async function DocsLayout(props: DocsLayoutProps) {
  return (
    <AuthHydration>
      <SidebarLayout navConfig="docs" showSearch>
        <div className="flex w-full min-w-0 flex-col">{props.children}</div>
      </SidebarLayout>
    </AuthHydration>
  );
}
