import {
  LegalDoc,
  type LegalDocSection,
} from "@/components/pages/legal/legal-doc";
import { env } from "@/lib/config/env";

const SECTIONS: LegalDocSection[] = [
  {
    title: "PROVIDER_TITLE",
    para: env.legalName ? "PROVIDER_CONTENT" : "PROVIDER_PENDING",
  },
  {
    title: "CONTACT_TITLE",
    para: "CONTACT_CONTENT",
    link: { href: "/contact", label: "CONTACT_FORM_LINK" },
  },
  ...(env.legalVatId ? [{ title: "VAT_TITLE", para: "VAT_CONTENT" }] : []),
];

export function ImpressumContent() {
  return <LegalDoc ns="IMPRESSUM" sections={SECTIONS} />;
}
