export type PlanItem = { text: string; done: boolean };

const TASK_LINE = /^\s*(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s+(.+?)\s*$/;
const FENCE = /^\s*(```|~~~)/;

function cleanText(text: string): string {
  return text
    .replace(/~~(.+?)~~/g, "$1")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

/**
 * The plan checklist in an assistant reply: markdown task-list items
 * (`- [ ] step`, `1. [x] step`). Returns the LAST list of two or more items,
 * because Agent Mode restates the plan with steps ticked as it goes, so the
 * latest list is the current state. Lists inside code fences are ignored.
 */
export function parsePlanChecklist(markdown: string): PlanItem[] | null {
  const blocks: PlanItem[][] = [];
  let current: PlanItem[] = [];
  let inFence = false;

  const close = () => {
    if (current.length > 0) blocks.push(current);
    current = [];
  };

  for (const line of markdown.split(/\r?\n/)) {
    if (FENCE.test(line)) {
      close();
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = TASK_LINE.exec(line);
    if (match) {
      const text = cleanText(match[2] ?? "");
      if (text) current.push({ text, done: match[1] !== " " });
      continue;
    }
    // A blank line may sit between loose list items; prose ends the list.
    if (line.trim() !== "") close();
  }
  close();

  for (let i = blocks.length - 1; i >= 0; i--) {
    const block = blocks[i];
    if (block && block.length >= 2) return block;
  }
  return null;
}
