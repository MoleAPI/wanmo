import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/lib/config/icon-map";

export function SidebarPageHeader({ title }: { title: string }) {
  return (
    <h1
      title={title}
      className="min-w-0 truncate text-base font-semibold tracking-tight md:text-lg"
    >
      {title}
    </h1>
  );
}

export function SectionTitle(props: { icon?: IconName; label: string }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      {props.icon && (
        <Icon name={props.icon} className="text-muted-foreground h-4 w-4" />
      )}
      <span className="text-muted-foreground font-mono text-[10px] tracking-widest uppercase">
        {props.label}
      </span>
    </div>
  );
}
