import { expect, test } from "bun:test";
import {
  parse,
  type MessageFormatElement,
} from "@formatjs/icu-messageformat-parser";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const directory = join(import.meta.dir, "../../../../../public/i18n");
const read = (file: string) =>
  JSON.parse(readFileSync(join(directory, file), "utf8"));
const reference = read("en.json");
const english = reference.CHAT;
function argumentsIn(nodes: MessageFormatElement[]): string[] {
  return nodes.flatMap((node) => {
    const args =
      node.type !== 0 && node.type !== 7 && node.type !== 8 ? [node.value] : [];
    if ("options" in node)
      for (const option of Object.values(node.options))
        args.push(...argumentsIn(option.value));
    if ("children" in node) args.push(...argumentsIn(node.children));
    return args;
  });
}

test("all 18 locales have matching conversation management keys and ICU arguments", () => {
  const files = readdirSync(directory).filter((name) => name.endsWith(".json"));
  expect(files).toHaveLength(18);
  const keys = Object.keys(english.WEBDAV).sort();
  for (const file of files) {
    const messages = read(file);
    const chat = messages.CHAT;
    expect(Object.keys(chat.WEBDAV).sort()).toEqual(keys);
    for (const key of keys) {
      expect(chat.WEBDAV[key].trim().length).toBeGreaterThan(0);
      expect(argumentsIn(parse(chat.WEBDAV[key])).sort()).toEqual(
        argumentsIn(parse(english.WEBDAV[key])).sort(),
      );
    }
    for (const key of [
      "DATA_WARNING",
      "BACKUP_NOTICE_NEVER",
      "BACKUP_NOTICE_LOCAL_ONLY",
      "BACKUP_NOTICE_NOT_PERSISTED",
      "BACKUP_NOTICE_LAST",
    ]) {
      expect(argumentsIn(parse(chat[key])).sort()).toEqual(
        argumentsIn(parse(english[key])).sort(),
      );
    }
    expect(argumentsIn(parse(chat.MORE.LOCAL_DB))).toEqual(
      argumentsIn(parse(english.MORE.LOCAL_DB)),
    );
    for (const key of ["PERSISTENT_YES", "PERSISTENT_NO"]) {
      expect(argumentsIn(parse(messages.SETTINGS.BACKUP[key]))).toEqual(
        argumentsIn(parse(reference.SETTINGS.BACKUP[key])),
      );
    }
  }
});
