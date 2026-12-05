import { EcosystemDoc } from "@/components/pages/docs/ecosystem-doc";
import { pageMetadata } from "@/lib/seo/metadata";

type Props = { params: Promise<{ locale: string }> };
export function generateMetadata(props: Props) {
  return pageMetadata({
    props,
    namespace: "DOCS_ECOSYSTEM.SKILLS",
    href: "/docs/skills",
    badge: "hero",
  });
}
export default function Page(props: Props) {
  return <EcosystemDoc params={props.params} section="skills" />;
}
