import { rec, safeJsonParse, webStorage } from "@/lib/utils/base";
import type { StudioMediaType } from "./demo-manifest";

type Receipt = { scope: string; id: string; sourceConvId?: string };
const storageKey = (kind: StudioMediaType) => "studio-last-task:" + kind;

export function readMediaReceipt(
  kind: StudioMediaType,
  scope: string,
): Receipt | null {
  const storage = webStorage("sessionStorage");
  try {
    const row = rec(safeJsonParse(storage?.getItem(storageKey(kind)), null));
    if (
      !row ||
      row.scope !== scope ||
      typeof row.id !== "string" ||
      !row.id ||
      row.id.length > 256
    )
      return null;
    return {
      scope,
      id: row.id,
      ...(typeof row.sourceConvId === "string" && {
        sourceConvId: row.sourceConvId,
      }),
    };
  } catch {
    return null;
  }
}

export function writeMediaReceipt(kind: StudioMediaType, receipt: Receipt) {
  try {
    webStorage("sessionStorage")?.setItem(
      storageKey(kind),
      JSON.stringify(receipt),
    );
  } catch {
    /* A tab that disables storage can still complete its current run. */
  }
}
