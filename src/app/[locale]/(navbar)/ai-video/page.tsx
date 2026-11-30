import {
  StudioLandingPage,
  studioLandingPageMetadata,
} from "@/components/pages/navbar/studio/landing-page";
import type { Metadata } from "next";

type Props = { params: Promise<{ locale: string }> };

export function generateMetadata(props: Props): Promise<Metadata> {
  return studioLandingPageMetadata("video", props);
}

export default function AiVideoPage(props: Props) {
  return <StudioLandingPage mediaType="video" params={props.params} />;
}
