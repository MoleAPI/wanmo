"use client";

import { GuideIcon } from "@/components/pages/docs/guide-icon";
import {
  SKILL_CLIENTS,
  type SkillClientId,
  type SkillClientStatus,
  type SkillEntry,
} from "@/lib/ecosystem/skills-registry";
import { cn } from "@/lib/utils";

/*
 * Client brand marks. Kept in their own client module: the mark components
 * come from an icon package that is only ever rendered from client code in
 * this app, and the badges in skills-ui.tsx are used by server components.
 */

/** One client's mark. Decorative: the caller supplies the words. */
export function ClientMark(props: { id: SkillClientId; size?: number }) {
  const client = SKILL_CLIENTS.find((entry) => entry.id === props.id);
  return (
    <span aria-hidden className="inline-flex shrink-0 items-center">
      <GuideIcon
        iconKey={props.id}
        logoSrc={client?.logoSrc}
        logoMono={Boolean(client?.logoSrc)}
        size={props.size ?? 16}
        mono
      />
    </span>
  );
}

/**
 * The five client marks of a card. A reviewed client is drawn at full
 * strength, an unverified one dimmed, and each says which it is to a screen
 * reader and on hover.
 */
export function ClientMarks(props: {
  clients: SkillEntry["clients"];
  label: (name: string, status: SkillClientStatus) => string;
}) {
  return (
    <ul className="flex items-center gap-1.5">
      {SKILL_CLIENTS.map((client) => {
        const status = props.clients[client.id].status;
        const text = props.label(client.name, status);
        return (
          <li
            key={client.id}
            title={text}
            data-client={client.id}
            data-status={status}
            className={cn(
              "inline-flex size-5 items-center justify-center",
              status === "reviewed"
                ? "text-foreground"
                : "text-muted-foreground opacity-45",
            )}
          >
            <ClientMark id={client.id} size={16} />
            <span className="sr-only">{text}</span>
          </li>
        );
      })}
    </ul>
  );
}
