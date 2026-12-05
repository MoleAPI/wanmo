import { msg } from "@/lib/config/constants";

const MAX_TEXT_CHARS = 2_000_000;
const SKIP_PATH = /(^|\/)(__MACOSX|\.git|node_modules|\.DS_Store)(\/|$)/;

function decodeText(bytes: Uint8Array): string | null {
  if (bytes.subarray(0, 8000).includes(0)) return null;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

// One text file: every readable entry under a path header, binaries listed by name.
export async function zipToText(file: File): Promise<File> {
  const { unzipSync } = await import("fflate");
  const entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const sections: string[] = [];
  const skipped: string[] = [];
  let size = 0;
  for (const [path, bytes] of Object.entries(entries)) {
    if (path.endsWith("/") || SKIP_PATH.test(path)) continue;
    const text = decodeText(bytes);
    if (text === null || size + text.length > MAX_TEXT_CHARS) {
      skipped.push(path);
      continue;
    }
    size += text.length;
    sections.push(`--- ${path} ---\n${text}`);
  }
  if (sections.length === 0)
    throw new Error(msg("CHAT.ATTACHMENT.ZIP_NO_TEXT"));
  if (skipped.length)
    sections.push(
      `--- not included (binary or too large) ---\n${skipped.join("\n")}`,
    );
  return new File([sections.join("\n\n")], file.name, { type: "text/plain" });
}

function decodeQuotedPrintable(s: string): Uint8Array {
  const out: number[] = [];
  const body = s.replace(/=\r?\n/g, "");
  for (let i = 0; i < body.length; i++) {
    const hex = body[i] === "=" ? body.slice(i + 1, i + 3) : "";
    if (/^[0-9A-Fa-f]{2}$/.test(hex)) {
      out.push(parseInt(hex, 16));
      i += 2;
    } else out.push(body.charCodeAt(i) & 0xff);
  }
  return new Uint8Array(out);
}

// A saved page: keep the HTML part, drop the inlined images, fonts, scripts and styles.
export async function mhtmlToHtml(file: File): Promise<File> {
  const raw = await file.text();
  const boundary = /boundary="?([^";\r\n]+)"?/i.exec(raw)?.[1];
  const parts = boundary ? raw.split(`--${boundary}`) : [raw];
  let html = raw;
  for (const part of parts) {
    const split = part.search(/\r?\n\r?\n/);
    if (split < 0) continue;
    const head = part.slice(0, split);
    if (!/content-type:\s*text\/html/i.test(head)) continue;
    const body = part.slice(split).trim();
    const encoding = /content-transfer-encoding:\s*([\w-]+)/i.exec(head)?.[1];
    const bytes =
      encoding?.toLowerCase() === "quoted-printable"
        ? decodeQuotedPrintable(body)
        : encoding?.toLowerCase() === "base64"
          ? Uint8Array.from(atob(body.replace(/\s+/g, "")), (c) =>
              c.charCodeAt(0),
            )
          : new TextEncoder().encode(body);
    html = new TextDecoder().decode(bytes);
    break;
  }
  const cleaned = html
    .replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/(src|href)="data:[^"]*"/gi, '$1=""');
  return new File([cleaned], file.name, { type: "text/html" });
}

const MAX_OFFICE_BYTES = 16 * 1024 * 1024;
const elements = (node: Document | Element, name: string) =>
  Array.from(node.querySelectorAll("*")).filter(
    (el) => el.localName.split(":").pop() === name,
  );

// Office archives are read locally; only bounded document XML is inflated.
export async function officeToText(file: File): Promise<File> {
  try {
    if (file.size > MAX_OFFICE_BYTES) throw new Error("Archive too large");
    const { unzipSync, strFromU8 } = await import("fflate");
    let total = 0;
    const entries = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (entry) => {
        if (
          !/^(word\/document\.xml|xl\/sharedStrings\.xml|xl\/worksheets\/sheet\d+\.xml)$/.test(
            entry.name,
          )
        )
          return false;
        total += entry.originalSize;
        if (total > MAX_OFFICE_BYTES)
          throw new Error("Expanded archive too large");
        return true;
      },
    });
    const xml = (name: string) => {
      if (!entries[name]) throw new Error("Missing document XML");
      const source = strFromU8(entries[name]);
      if (/<!DOCTYPE|<!ENTITY/i.test(source))
        throw new Error("Unsupported XML");
      const doc = new DOMParser().parseFromString(source, "application/xml");
      if (doc.getElementsByTagName("parsererror").length)
        throw new Error("Invalid XML");
      return doc;
    };
    const textRuns = (node: Document | Element) =>
      elements(node, "t")
        .map((t) => t.textContent ?? "")
        .join("");
    let text: string;
    if (/\.docx$/i.test(file.name)) {
      const doc = xml("word/document.xml");
      text = elements(doc, "p")
        .map((p) => textRuns(p))
        .join("\n");
    } else {
      const shared = entries["xl/sharedStrings.xml"]
        ? elements(xml("xl/sharedStrings.xml"), "si").map(textRuns)
        : [];
      const sheets = Object.keys(entries)
        .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      if (!sheets.length) throw new Error("Missing worksheets");
      text = sheets
        .map((name) => {
          const rows = elements(xml(name), "row").map((row) => {
            const cells: string[] = [];
            for (const cell of elements(row, "c")) {
              const ref = /^([A-Z]+)\d+$/.exec(cell.getAttribute("r") ?? "");
              const index = ref
                ? Array.from(ref[1]).reduce(
                    (n, c) => n * 26 + c.charCodeAt(0) - 64,
                    0,
                  ) - 1
                : cells.length;
              if (index < 0 || index >= 16384)
                throw new Error("Invalid cell reference");
              const value = elements(cell, "v")[0]?.textContent ?? "";
              const type = cell.getAttribute("t");
              if (
                type === "s" &&
                (!/^\d+$/.test(value) || shared[Number(value)] === undefined)
              )
                throw new Error("Invalid shared string");
              cells[index] =
                type === "s"
                  ? shared[Number(value)]
                  : type === "inlineStr"
                    ? textRuns(cell)
                    : value;
            }
            return Array.from(cells, (c) => c ?? "").join("\t");
          });
          if (!rows.some((row) => row.trim()))
            throw new Error("Empty worksheet");
          return `--- ${name.split("/").pop()} ---\n${rows.join("\n")}`;
        })
        .join("\n\n");
    }
    if (!text.trim() || text.length > MAX_TEXT_CHARS)
      throw new Error("No readable text or text too large");
    return new File([text], file.name, { type: "text/plain" });
  } catch {
    throw new Error(msg("CHAT.ATTACHMENT.OFFICE_FAILED"));
  }
}
