import { DavSync } from "../../src/lib/db/client/webdav/client";

declare global {
  interface Window {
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
