import { Icon } from "@/components/ui/icon";
import { msg } from "@/lib/config/constants";
import { cn } from "@/lib/utils";

export const STARTER_TILES = [
  { id: "agent", icon: "bot", label: msg("CHAT.WELCOME.AGENT") },
  {
    id: "compare",
    icon: "arrow-left-right",
    label: msg("CHAT.WELCOME.COMPARE"),
  },
  { id: "import", icon: "upload", label: msg("CHAT.WELCOME.IMPORT") },
] as const;

export type StarterTileId = (typeof STARTER_TILES)[number]["id"];

export const STARTER_TILE_CLASS =
  "border-border bg-card text-foreground hover:bg-accent hover:text-accent-foreground flex items-center gap-2.5 rounded-none border px-3.5 py-3 text-left text-sm font-medium transition-colors";

/** Tile body shared by the SSR placeholder and the live welcome. */
export function StarterTileContent(props: {
  icon: string;
  label: string;
  className?: string;
}) {
  return (
    <>
      <span className="bg-primary/10 text-primary flex size-7 shrink-0 items-center justify-center rounded-none">
        <Icon name={props.icon} className="size-4" />
      </span>
      <span className={cn("leading-snug", props.className)}>{props.label}</span>
    </>
  );
}
