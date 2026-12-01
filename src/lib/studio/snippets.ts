import type { StudioMediaType } from "./demo-manifest";
import type { DraftRequest } from "./text-batch";
import { studioApiPath, studioRequestBody } from "./studio-params";

export type StudioSnippet = {
  id: "curl" | "typescript" | "python";
  label: string;
  lang: "bash" | "typescript" | "python";
  code: string;
};

/**
 * cURL / TypeScript / Python for one image or video request, in the same
 * shape the model page documents. The key is read from the environment in
 * every sample, so no snippet ever holds a key. `siteOrigin` is the origin
 * of the request being served (request-origin.ts), resolved on the server
 * and passed in: the samples point the reader at the site they are on.
 */
export function studioApiSnippets(input: {
  mediaType: StudioMediaType | "text";
  textRequest?: DraftRequest;
  model: string;
  prompt: string;
  aspectRatio?: string | null;
  resolution?: string | null;
  durationSeconds?: number | null;
  reference?: string | null;
  apiUrl: string;
  siteOrigin: string;
  /** Env var holding the caller's key, e.g. WANMO_API_KEY. */
  keyVar: string;
}): StudioSnippet[] {
  const host = input.apiUrl.replace(/\/+$/, "");
  const site = input.siteOrigin.replace(/\/+$/, "");
  const url = `${host}${input.mediaType === "text" ? "/v1/responses" : studioApiPath(input.mediaType, !!input.reference)}`;
  const body =
    input.mediaType === "text"
      ? (input.textRequest ?? { model: input.model, input: input.prompt })
      : studioRequestBody({ ...input, mediaType: input.mediaType });
  const json = JSON.stringify(body, null, 2);
  const keyNote = `Create a key: ${site}/token`;
  const key = input.keyVar;

  const curl = `# ${keyNote}
curl ${url} \\
  -H "Authorization: Bearer $${key}" \\
  -H "Content-Type: application/json" \\
  -d '${json.replace(/'/g, "'\\''").replace(/\n/g, "\n  ")}'`;

  const typescript =
    input.mediaType === "text"
      ? `// ${keyNote}
const res = await fetch("${url}", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.${key}}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(${json}),
});
console.log(await res.json());`
      : input.mediaType === "image" && !input.reference
        ? `// ${keyNote}
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${host}/v1",
  apiKey: process.env.${key},
});

const img = await client.images.generate(${json});

console.log(img.data?.[0]?.url ?? img.data?.[0]?.b64_json?.slice(0, 32));`
        : `// ${keyNote}
const res = await fetch("${url}", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.${key}}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(${json.replace(/\n/g, "\n  ")}),
});

${input.mediaType === "video" ? `// The reply carries a task id. Poll GET ${url}/<task_id> until it is done.\n` : ""}
console.log(await res.json());`;

  const pythonArgs = Object.entries(body)
    .map(([name, value]) => `    ${name}=${JSON.stringify(value)},`)
    .join("\n");
  const python =
    input.mediaType === "text"
      ? `# ${keyNote}
import os
from openai import OpenAI

client = OpenAI(base_url="${host}/v1", api_key=os.environ["${key}"])
response = client.responses.create(
${pythonArgs}
)
print(response.output_text)`
      : input.mediaType === "image" && !input.reference
        ? `# ${keyNote}
import os

from openai import OpenAI

client = OpenAI(base_url="${host}/v1", api_key=os.environ["${key}"])

img = client.images.generate(
${pythonArgs}
)
print(img.data[0].url or img.data[0].b64_json[:32])`
        : `# ${keyNote}
import os

import requests

res = requests.post(
    "${url}",
    headers={"Authorization": f"Bearer {os.environ['${key}']}"},
    json=${json.replace(/\n/g, "\n    ")},
)
${input.mediaType === "video" ? `# The reply carries a task id. Poll GET ${url}/<task_id> until it is done.\n` : ""}
print(res.json())`;

  return [
    { id: "curl", label: "cURL", lang: "bash", code: curl },
    {
      id: "typescript",
      label: "TypeScript",
      lang: "typescript",
      code: typescript,
    },
    { id: "python", label: "Python", lang: "python", code: python },
  ];
}
