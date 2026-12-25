import { ConsentsPage } from "@/components/pages/navbar/consents/consents-page";
import NavbarLayout from "../(navbar)/layout";
import DashboardLayout from "../(sidebar)/layout";
import getQueryClient from "@/lib/react-query/client";
import { prefetchAuth } from "@/lib/react-query/prefetch";
import { queryKeys } from "@/lib/react-query/keys";
import { pageMetadata } from "@/lib/seo/metadata";

export function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  return pageMetadata({
    props,
    namespace: "CONSENT",
    href: "/consents",
    robots: false,
  });
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const client = getQueryClient();
  await prefetchAuth(client);
  if (client.getQueryData(queryKeys.auth()))
    return (
      <DashboardLayout>
        <ConsentsPage embedded />
      </DashboardLayout>
    );
  return (
    <NavbarLayout params={params}>
      <ConsentsPage />
    </NavbarLayout>
  );
}
