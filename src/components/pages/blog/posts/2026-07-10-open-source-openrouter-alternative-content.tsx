import { PostSections } from "@/components/pages/blog/post-sections";
import { SOURCE_CODE_URL } from "@/lib/config/constants";

export function OpenSourceOpenrouterAlternativeContent() {
  return (
    <PostSections
      slug="open-source-openrouter-alternative"
      chunks={{
        gh: (chunks) => (
          <a href={SOURCE_CODE_URL} target="_blank" rel="noopener noreferrer">
            {chunks}
          </a>
        ),
      }}
    />
  );
}
