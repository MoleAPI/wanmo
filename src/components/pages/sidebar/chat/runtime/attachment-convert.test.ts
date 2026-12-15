import { expect, test } from "bun:test";
import { zipSync, strToU8 } from "fflate";
import { DOMParser as XmlParser } from "linkedom";
import { officeToText } from "./attachment-convert";

// The production parser is the browser DOMParser.
globalThis.DOMParser = XmlParser as unknown as typeof DOMParser;
const archive = (name: string, entries: Record<string, string>) =>
  new File(
    [
      zipSync(
        Object.fromEntries(
          Object.entries(entries).map(([k, v]) => [k, strToU8(v)]),
        ),
      ),
    ],
    name,
  );

test("Word paragraphs decode entities and rich text locally", async () => {
  const file = archive("notes.docx", {
    "word/document.xml":
      '<w:document xmlns:w="urn:word"><w:body><w:p><w:r><w:t>Hello &amp; </w:t></w:r><w:r><w:t>世界</w:t></w:r></w:p><w:p><w:r><w:t>Next</w:t></w:r></w:p></w:body></w:document>',
  });
  const result = await officeToText(file);
  expect(result.type).toStartWith("text/plain");
  expect(await result.text()).toBe("Hello & 世界\nNext");
});
test("Excel resolves shared and inline strings and preserves empty columns", async () => {
  const file = archive("table.xlsx", {
    "xl/sharedStrings.xml": "<sst><si><t>Name &amp; value</t></si></sst>",
    "xl/worksheets/sheet1.xml":
      '<worksheet><sheetData><row><c r="A1" t="s"><v>0</v></c><c r="C1"><v>42</v></c><c r="D1" t="inlineStr"><is><t>你好</t></is></c></row></sheetData></worksheet>',
  });
  expect(await (await officeToText(file)).text()).toContain(
    "Name & value\t\t42\t你好",
  );
});
test("unreadable, oversized and invalid Office files report the friendly error", async () => {
  for (const file of [
    new File(["broken"], "bad.docx"),
    archive("bad.xlsx", {}),
    archive("empty.docx", { "word/document.xml": "<document/>" }),
    archive("bad.xlsx", {
      "xl/worksheets/sheet1.xml":
        '<worksheet><row><c t="s"><v>9</v></c></row></worksheet>',
    }),
    archive("large.docx", {
      "word/document.xml": "x".repeat(17 * 1024 * 1024),
    }),
  ]) {
    await expect(officeToText(file)).rejects.toThrow(
      "CHAT.ATTACHMENT.OFFICE_FAILED",
    );
  }
});
