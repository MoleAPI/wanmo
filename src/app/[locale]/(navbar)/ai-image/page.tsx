import {
  StudioLandingPage,
  studioLandingPageMetadata,
} from "@/components/pages/navbar/studio/landing-page";
import type { Metadata } from "next";

type Props = { params: Promise<{ locale: string }> };

export function generateMetadata(props: Props): Promise<Metadata> {
  return studioLandingPageMetadata("image", props);
}

export default function AiImagePage(props: Props) {
  return <StudioLandingPage mediaType="image" params={props.params} />;
}
