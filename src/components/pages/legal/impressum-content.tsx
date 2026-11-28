import {
  LegalDoc,
  type LegalDocSection,
} from "@/components/pages/legal/legal-doc";
import { env } from "@/lib/config/env";

import { Link } from "@/i18n/navigation";
import { JsonLd } from "@/lib/seo/json-ld";
import { buildAboutPageSchema } from "@/lib/seo/structured-data";
import { getLocale, getTranslations } from "next-intl/server";

const SECTIONS: LegalDocSection[] = [
  ...(env.legalName
    ? [{ title: "PROVIDER_TITLE", para: "PROVIDER_CONTENT" }]
    : []),
  {
    title: "CONTACT_TITLE",
    para: "CONTACT_CONTENT",
    link: { href: "/contact", label: "CONTACT_FORM_LINK" },
  },
  ...(env.legalName && env.legalVatId
    ? [{ title: "VAT_TITLE", para: "VAT_CONTENT" }]
    : []),
];

export async function ImpressumContent() {
  const locale = await getLocale();
  const t = await getTranslations({ locale });
  return (
    <>
      <JsonLd id="about-jsonld" data={buildAboutPageSchema(locale)} />
      <LegalDoc ns="IMPRESSUM" sections={SECTIONS} />
      {!env.legalName && (
        <nav className="mx-auto flex max-w-3xl flex-wrap gap-4 px-6 pb-16">
          <a className="underline" href={`mailto:${env.supportEmail}`}>
            {env.supportEmail}
          </a>
          <Link className="underline" href="/privacy">
            {t("PRIVACY.SECURITY_TITLE")}
          </Link>
          <Link className="underline" href="/status">
            {t("NAV.STATUS")}
          </Link>
        </nav>
      )}
    </>
  );
}
