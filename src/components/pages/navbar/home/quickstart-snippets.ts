export type QuickstartSnippet = {
  id: string;
  label: string;
  filename: string;
  lang: string;
  code: string;
  /** The same call on `/v1/chat/completions`, for code written against the
   *  older OpenAI API. Only the OpenAI-protocol tabs carry one. */
  legacy?: string;
};

/** Home "three steps" code tabs. OpenAI-style clients take `<host>/v1`,
 *  Anthropic-style clients take the root host (they append /v1 themselves).
 *  OpenAI tabs call the Responses API first; Chat Completions stays as the
 *  `legacy` variant because both routes are served. */
export function quickstartSnippets(input: {
  apiUrl: string;
  textModel: string;
  anthropicModel: string;
  /** Env var holding the user's key, e.g. WANMO_API_KEY. */
  keyVar: string;
}): QuickstartSnippet[] {
  const key = input.keyVar;
  const host = input.apiUrl.replace(/\/+$/, "");
  const baseUrl = `${host}/v1`;
  return [
    {
      id: "curl",
      label: "cURL",
      filename: "bash · first request",
      lang: "bash",
      code: `curl ${baseUrl}/responses \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $${key}" \\
  -d '{
    "model": "${input.textModel}",
    "input": "Hello!"
  }'`,
      legacy: `curl ${baseUrl}/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $${key}" \\
  -d '{
    "model": "${input.textModel}",
    "messages": [{ "role": "user", "content": "Hello!" }]
  }'`,
    },
    {
      id: "python",
      label: "Python",
      filename: "python · OpenAI SDK",
      lang: "python",
      code: `import os

from openai import OpenAI

client = OpenAI(
    base_url="${baseUrl}",
    api_key=os.environ["${key}"],
)

res = client.responses.create(
    model="${input.textModel}",
    input="Hello!",
)
print(res.output_text)`,
      legacy: `import os

from openai import OpenAI

client = OpenAI(
    base_url="${baseUrl}",
    api_key=os.environ["${key}"],
)

res = client.chat.completions.create(
    model="${input.textModel}",
    messages=[{"role": "user", "content": "Hello!"}],
)
print(res.choices[0].message.content)`,
    },
    {
      id: "typescript",
      label: "TypeScript",
      filename: "typescript · OpenAI SDK",
      lang: "typescript",
      code: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${baseUrl}",
  apiKey: process.env.${key},
});

const res = await client.responses.create({
  model: "${input.textModel}",
  input: "Hello!",
});
console.log(res.output_text);`,
      legacy: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${baseUrl}",
  apiKey: process.env.${key},
});

const res = await client.chat.completions.create({
  model: "${input.textModel}",
  messages: [{ role: "user", content: "Hello!" }],
});
console.log(res.choices[0].message.content);`,
    },
    {
      id: "anthropic-sdk",
      label: "Anthropic SDK",
      filename: "typescript · Anthropic SDK (root host, no /v1)",
      lang: "typescript",
      code: `import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({
  baseURL: "${host}",
  apiKey: process.env.${key},
});

const msg = await client.messages.create({
  model: "${input.anthropicModel}",
  max_tokens: 1024,
  messages: [{ role: "user", content: "Hello!" }],
});`,
    },
    {
      id: "claude-code",
      label: "Claude Code",
      filename: "bash · Claude Code (root host, no /v1)",
      lang: "bash",
      code: `export ANTHROPIC_BASE_URL="${host}"
export ANTHROPIC_AUTH_TOKEN="$${key}"

claude`,
    },
    {
      id: "codex",
      label: "Codex",
      filename: "bash · Codex CLI",
      lang: "bash",
      code: `export OPENAI_BASE_URL="${baseUrl}"
export OPENAI_API_KEY="$${key}"

codex`,
    },
  ];
}
