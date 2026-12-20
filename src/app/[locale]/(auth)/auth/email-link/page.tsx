import { EmailLinkForm } from "@/components/pages/auth/email-link-form";
import { getTranslations } from "next-intl/server";
export async function generateMetadata() {
  const t = await getTranslations();
  return {
    title: t("AUTH.LOGIN.TITLE"),
    robots: { index: false, follow: false, noarchive: true },
  };
}
export default function EmailLinkPage() {
  return <EmailLinkForm landing />;
}
