import { readDavForm } from "../../src/lib/db/client/webdav/form";
import { DavSync } from "../../src/lib/db/client/webdav/client";

declare global {
  interface Window {
    checkForm: (url: string, username?: string) => unknown;
    makeDevice: () => Promise<void>;
    sync: DavSync;
    config: {
      url: string;
      directory: string;
      username: string;
      password: string;
      passphrase: string;
      media: boolean;
    };
  }
}
window.config = {
  url: "https://dav.example.test/",
  directory: "conversations",
  username: "synthetic-account",
  password: "synthetic-app-password",
  passphrase: "synthetic-sync-passphrase",
  media: false,
};
window.makeDevice = async () => {
  let local = await (await fetch("/fixture")).arrayBuffer();
  window.sync = new DavSync(
    {
      export: async () => local.slice(0),
      merge: async (bytes) => {
        local = bytes.slice(0);
      },
    },
    () => {},
  );
};

window.checkForm = (url, username = "synthetic-account") => {
  const form = document.createElement("form");
  for (const [name, value] of Object.entries({
    ...window.config,
    url,
    username,
  })) {
    const input = document.createElement("input");
    input.name = name;
    input.value = String(value);
    form.append(input);
  }
  const { destination } = readDavForm(form);
  return {
    destination,
    fields: Object.fromEntries(
      Array.from(form.elements, (element) => [
        (element as HTMLInputElement).name,
        (element as HTMLInputElement).value,
      ]),
    ),
  };
};
