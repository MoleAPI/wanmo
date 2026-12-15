import type { BlogSlug } from "@/i18n/registry";

// Pure data: what each search guide renders. No server imports, so tests and
// the article component can both read it.

/**
 * Search guides: a post whose sections carry tables and checklists instead of
 * one paragraph each. Keys under the post's i18n prefix, per heading leaf X:
 * `P_X` / `P_X_2` paragraphs, `T_X_H<col>` / `T_X_R<row>_C<col>` table cells,
 * `L_X_<n>` list items.
 */
export type GuideBlock =
  | { kind: "p"; leaf: string }
  | { kind: "table"; leaf: string; cols: number; rows: number }
  | { kind: "list"; leaf: string; items: number };

export type GuideArticleConfig = {
  /** In-page jump links shown right under the intro: `JUMP_<n>` -> heading id. */
  jumps?: readonly string[];
  /** Blocks per heading id, in order. */
  sections: Readonly<Record<string, readonly GuideBlock[]>>;
  /** Setup guide whose "copy for your AI" prompt closes the article. */
  guide: string;
};

/** Official pages the guides cite. One place, so a moved URL is one edit. */
export const GUIDE_SOURCES = {
  x_codex_config: "https://developers.openai.com/codex/config-reference/",
  x_claude_gateway: "https://code.claude.com/docs/en/llm-gateway",
  x_dsh: "https://github.com/deepseek-ai/deepseek-harness",
  x_deepseek_pricing: "https://api-docs.deepseek.com/quick_start/pricing/",
  x_gemini_pricing: "https://ai.google.dev/gemini-api/docs/pricing",
} as const;

const p = (leaf: string) => ({ kind: "p", leaf }) as const;

// Search guides: tables and checklists per heading (see GuideArticle).
export const GUIDE_ARTICLES: Partial<Record<BlogSlug, GuideArticleConfig>> = {
  "codex-key-alternatives": {
    guide: "codex",
    sections: {
      choose: [
        p("P_CHOOSE"),
        { kind: "table", leaf: "T_CHOOSE", cols: 4, rows: 3 },
        p("P_CHOOSE_2"),
      ],
      verify: [
        p("P_VERIFY"),
        { kind: "list", leaf: "L_VERIFY", items: 3 },
        p("P_VERIFY_2"),
      ],
      bill: [p("P_BILL"), p("P_BILL_2")],
      safety: [
        p("P_SAFETY"),
        { kind: "table", leaf: "T_SAFETY", cols: 3, rows: 3 },
        p("P_SAFETY_2"),
      ],
    },
  },
  "dsh-api-cost": {
    guide: "dsh",
    // Free seekers, key holders and price comparers each get a direct exit.
    jumps: ["free", "verify", "paid"],
    sections: {
      need: [
        p("P_NEED"),
        { kind: "table", leaf: "T_NEED", cols: 3, rows: 3 },
        p("P_NEED_2"),
      ],
      free: [
        p("P_FREE"),
        { kind: "table", leaf: "T_FREE", cols: 4, rows: 3 },
        p("P_FREE_2"),
      ],
      paid: [p("P_PAID"), p("P_PAID_2")],
      verify: [
        p("P_VERIFY"),
        { kind: "list", leaf: "L_VERIFY", items: 4 },
        p("P_VERIFY_2"),
      ],
    },
  },
  "claude-native-gateway": {
    guide: "claude-code",
    sections: {
      what: [
        p("P_WHAT"),
        { kind: "table", leaf: "T_WHAT", cols: 3, rows: 3 },
        p("P_WHAT_2"),
      ],
      how: [
        p("P_HOW"),
        { kind: "list", leaf: "L_HOW", items: 4 },
        p("P_HOW_2"),
      ],
      read: [
        p("P_READ"),
        { kind: "table", leaf: "T_READ", cols: 7, rows: 2 },
        p("P_READ_2"),
      ],
      pay: [p("P_PAY"), p("P_PAY_2")],
    },
  },
};
