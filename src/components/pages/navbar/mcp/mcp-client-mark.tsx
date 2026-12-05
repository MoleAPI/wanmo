"use client";

import { ClientMark } from "@/components/pages/navbar/skills/client-marks";
import type { WanmoClientId } from "@/lib/ecosystem/mcp-config";
import Claude from "@lobehub/icons/es/Claude";
import OpenAI from "@lobehub/icons/es/OpenAI";

/*
 * The seven client marks of the MCP pages. Five are the Skill Hub's; Claude
 * and ChatGPT (which no skill tab lists) are drawn here. Decorative: the
 * caller always prints the client's name next to the mark.
 */
export function McpClientMark(props: { id: WanmoClientId; size?: number }) {
  const size = props.size ?? 16;
  if (props.id === "claude" || props.id === "chatgpt") {
    const Mark = props.id === "claude" ? Claude : OpenAI;
    return (
      <span aria-hidden className="inline-flex shrink-0 items-center">
        <Mark size={size} />
      </span>
    );
  }
  return <ClientMark id={props.id} size={size} />;
}
