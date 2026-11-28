import { highlightCode } from "@/components/elements/code/code-block";
import { CopyButton } from "@/components/elements/code/copy-button";
import { Link } from "@/i18n/navigation";
import { env } from "@/lib/config/env";
import { getDocsApiKey } from "@/lib/api/page-data";
import { getTranslations } from "next-intl/server";
import { Icon } from "@/components/ui/icon";

export async function CodeSection() {
  const t = await getTranslations();
  const docs = await getDocsApiKey();
  const code = `curl -X POST ${env.apiUrl}/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -d '{
    "model": "${docs.anthropicModel}",
    "messages": [
      {"role": "user", "content": "Hello!"}
    ],
    "stream": true
  }'`;
  const html = await highlightCode(code, "bash");

  return (
    <section className="matrix-rule matrix-surface relative z-10 py-16 lg:py-32">
      <div className="mx-auto flex max-w-360 flex-col gap-10 px-6 lg:flex-row lg:gap-20">
        <div className="flex-1 space-y-6 lg:space-y-10">
          <h2 className="text-foreground text-3xl leading-[1.1] font-bold tracking-tight md:text-5xl">
            {t("HOME.CODE.TITLE_1")}
            <br />
            <span className="text-muted-foreground">
              {t("HOME.CODE.TITLE_2")}
            </span>
          </h2>
          <p className="text-muted-foreground max-w-md font-mono text-sm leading-relaxed">
            {t("HOME.CODE.DESCRIPTION")}
          </p>

          <div className="space-y-4 pt-4">
            <div className="text-foreground group flex items-center gap-4 text-sm">
              <div className="border-primary/40 bg-primary/10 group-hover:border-primary flex h-6 w-6 items-center justify-center border transition-colors">
                <Icon name="check" className="matrix-ink h-3 w-3" />
              </div>
              <span className="font-mono text-xs tracking-wide uppercase">
                {t("HOME.CODE.FEATURE_1")}
              </span>
            </div>
            <div className="text-foreground group flex items-center gap-4 text-sm">
              <div className="border-primary/40 bg-primary/10 group-hover:border-primary flex h-6 w-6 items-center justify-center border transition-colors">
                <Icon name="check" className="matrix-ink h-3 w-3" />
              </div>
              <span className="font-mono text-xs tracking-wide uppercase">
                {t("HOME.CODE.FEATURE_2")}
              </span>
            </div>
            <div className="text-foreground group flex items-center gap-4 text-sm">
              <div className="border-primary/40 bg-primary/10 group-hover:border-primary flex h-6 w-6 items-center justify-center border transition-colors">
                <Icon name="check" className="matrix-ink h-3 w-3" />
              </div>
              <span className="font-mono text-xs tracking-wide uppercase">
                {t("HOME.CODE.FEATURE_3")}
              </span>
            </div>
            <div className="text-foreground group flex items-center gap-4 text-sm">
              <div className="border-primary/40 bg-primary/10 group-hover:border-primary flex h-6 w-6 items-center justify-center border transition-colors">
                <Icon name="check" className="matrix-ink h-3 w-3" />
              </div>
              <span className="font-mono text-xs tracking-wide uppercase">
                {t("HOME.CODE.FEATURE_4")}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-center sm:gap-6">
            <Link
              href="/docs/integrations/claude-code"
              className="matrix-link flex w-fit items-center gap-2 font-mono text-xs font-bold tracking-widest uppercase"
            >
              {t("HOME.CODE.READ_DOCS")}
              <Icon name="arrow-right" className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/chat"
              className="matrix-link flex w-fit items-center gap-2 font-mono text-xs font-bold tracking-widest uppercase"
            >
              <Icon name="message-circle" className="h-3.5 w-3.5" />
              {t("HOME.CODE.NO_CODE_CHAT_LINK")}
            </Link>
          </div>
        </div>

        <div className="relative flex-1 pt-8 lg:pt-0">
          {/* Same highlighter and copy control as CodeBlock, inside a
              terminal window instead of its plain frame. */}
          <div className="matrix-hud-card matrix-hover w-full font-mono text-sm">
            <div className="matrix-term-bar">
              <span className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden className="flex shrink-0 gap-1">
                  <span className="bg-primary/40 size-1.5" />
                  <span className="bg-primary/70 size-1.5" />
                  <span className="bg-primary size-1.5" />
                </span>
                <span aria-hidden className="truncate">
                  {`${env.appName.toLowerCase()}@matrix:~$`}
                </span>
                <span aria-hidden className="matrix-caret" />
              </span>
              <CopyButton
                text={code}
                className="hover:bg-primary/10 -my-1 flex size-6 shrink-0 items-center justify-center transition-colors"
              />
            </div>
            <div
              className="p-5 sm:p-8 [&_code]:bg-transparent! [&_pre]:bg-transparent! [&_pre]:font-mono [&_pre]:text-xs [&_pre]:leading-relaxed [&_pre]:break-all [&_pre]:whitespace-pre-wrap md:[&_pre]:text-sm"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
