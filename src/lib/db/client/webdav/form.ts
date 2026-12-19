import { validateDavConfig, type DavConfig } from "./client";

export function readDavForm(form: HTMLFormElement) {
  const values = new FormData(form);
  const config: DavConfig = {
    url: String(values.get("url") ?? ""),
    directory: String(values.get("directory") ?? ""),
    username: String(values.get("username") ?? ""),
    password: String(values.get("password") ?? ""),
    passphrase: String(values.get("passphrase") ?? ""),
    media: values.get("media") === "on",
  };
  let destination = { url: "", directory: "wanmo", username: "" };
  let valid = false;
  try {
    destination = validateDavConfig(config);
    valid = true;
  } catch {
    /* The controller publishes only its fixed error category. */
  }
  for (const name of valid
    ? ["password", "passphrase"]
    : ["url", "directory", "username", "password", "passphrase"]) {
    const input = form.elements.namedItem(name);
    if (input instanceof HTMLInputElement) input.value = "";
  }
  return { config, destination };
}
