import { ApiKeyCodeBlock } from "@/components/elements/code/api-key-code-block";
import { highlightCode } from "@/components/elements/code/code-block";
import {
  DocImage,
  DocKbd,
  DocPageLink,
  DocSection,
  DocTable,
} from "@/components/pages/docs/doc-parts";
import { Link } from "@/i18n/navigation";
import { getCatalog } from "@/server/models/pricing/pricing.service";
import { env } from "@/lib/config/env";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";
import { isAvailableTextModel } from "../../guide-models";
import { docKey } from "../../doc-template";

const P = "DOCS_PLATFORM.QUICKSTART";
const KEY = "YOUR_API_KEY";

export async function QuickstartContent() {
  const t = await getTranslations();
  const catalog = await getCatalog().catch(() => null);
  const example = (endpoint: string) =>
    catalog?.models.find(
      (m) =>
        isAvailableTextModel(m, Date.now()) &&
        m.is_free &&
        m.supported_endpoint_types?.includes(endpoint),
    )?.model_name ?? "YOUR_MODEL_ID";
  const model = example("openai-response");
  const chatModel = example("openai");
  const k = (leaf: string) => t(docKey(P, leaf), APP_VALUES);

  // Responses API first. The Chat Completions forms of the same three calls
  // sit in their own section below, for code written against the older API.
  const curl = `curl ${env.apiUrl}/v1/responses \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${KEY}" \\
  -d '{
    "model": "${model}",
    "input": "Hello!"
  }'`;

  const legacyCurl = `curl ${env.apiUrl}/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${KEY}" \\
  -d '{
    "model": "${chatModel}",
    "messages": [{ "role": "user", "content": "Hello!" }]
  }'`;

  const python = `from openai import OpenAI

client = OpenAI(
    base_url="${env.apiUrl}/v1",
    api_key="${KEY}",
)

response = client.responses.create(
    model="${model}",
    input="Hello!",
)
print(response.output_text)`;

  const legacyPython = `from openai import OpenAI

client = OpenAI(
    base_url="${env.apiUrl}/v1",
    api_key="${KEY}",
)

completion = client.chat.completions.create(
    model="${chatModel}",
    messages=[{"role": "user", "content": "Hello!"}],
)
print(completion.choices[0].message.content)`;

  const node = `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${env.apiUrl}/v1",
  apiKey: "${KEY}",
});

const response = await client.responses.create({
  model: "${model}",
  input: "Hello!",
});
console.log(response.output_text);`;

  const legacyNode = `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${env.apiUrl}/v1",
  apiKey: "${KEY}",
});

const completion = await client.chat.completions.create({
  model: "${chatModel}",
  messages: [{ role: "user", content: "Hello!" }],
});
console.log(completion.choices[0].message.content);`;

  return (
    <>
      <DocSection id="overview" title={k("H_OVERVIEW")}>
        <p>{k("P_OVERVIEW_1")}</p>
        <p>{k("P_OVERVIEW_2")}</p>
      </DocSection>
      <DocSection id="base-url" title={k("H_BASE_URL")}>
        <p>{k("P_BASE_URL_1")}</p>
        <DocTable
          headers={[k("T_VARIABLE"), k("T_VALUE")]}
          rows={[
            [
              <DocKbd key="b">BASE_URL</DocKbd>,
              <DocKbd key="bv">{`${env.apiUrl}/v1`}</DocKbd>,
            ],
            [<DocKbd key="k">API_KEY</DocKbd>, k("T_API_KEY_VALUE")],
          ]}
        />
        <p>{k("P_BASE_URL_2")}</p>
      </DocSection>
      <DocSection id="api-key" title={k("H_API_KEY")}>
        <p>{k("P_API_KEY_1")}</p>
        <DocImage
          src="/images/docs/quickstart-create-key.webp"
          alt={k("ALT_CREATE_KEY")}
          width={640}
          height={825}
        />
        <p>
          {k("P_API_KEY_SCOPES")}{" "}
          <DocPageLink slug="account-and-billing">
            {t("DOCS_PLATFORM.ACCOUNT_AND_BILLING.TITLE")}
          </DocPageLink>
        </p>
        <p>{k("P_API_KEY_2")}</p>
      </DocSection>
      <DocSection id="first-request" title={k("H_FIRST_REQUEST")}>
        <p>
          {k("P_FIRST_REQUEST_1")}{" "}
          <Link href="/models" className="text-primary underline">
            {t("NAV.MODELS")}
          </Link>
        </p>
        <ApiKeyCodeBlock
          html={await highlightCode(curl, "bash")}
          code={curl}
          language="bash"
          placeholder={KEY}
        />
        <p>{k("P_FIRST_REQUEST_2")}</p>
      </DocSection>
      <DocSection id="sdks" title={k("H_SDKS")}>
        <p>{k("P_SDKS_1")}</p>
        <ApiKeyCodeBlock
          html={await highlightCode(python, "python")}
          code={python}
          language="python"
          placeholder={KEY}
          label="Python"
        />
        <ApiKeyCodeBlock
          html={await highlightCode(node, "typescript")}
          code={node}
          language="typescript"
          placeholder={KEY}
          label="Node.js"
        />
      </DocSection>
      <DocSection id="legacy-chat-completions" title={k("H_LEGACY")}>
        <p>{k("P_LEGACY_1")}</p>
        <ApiKeyCodeBlock
          html={await highlightCode(legacyCurl, "bash")}
          code={legacyCurl}
          language="bash"
          placeholder={KEY}
          label="cURL"
        />
        <ApiKeyCodeBlock
          html={await highlightCode(legacyPython, "python")}
          code={legacyPython}
          language="python"
          placeholder={KEY}
          label="Python"
        />
        <ApiKeyCodeBlock
          html={await highlightCode(legacyNode, "typescript")}
          code={legacyNode}
          language="typescript"
          placeholder={KEY}
          label="Node.js"
        />
      </DocSection>
      <DocSection id="next" title={k("H_NEXT")}>
        <p>{k("P_NEXT_1")}</p>
        <p>
          {k("P_NEXT_2")}{" "}
          <DocPageLink slug="models-and-pricing">
            {t("DOCS_PLATFORM.MODELS_AND_PRICING.TITLE")}
          </DocPageLink>
        </p>
        <p>
          {k("P_NEXT_ERRORS")}{" "}
          <DocPageLink slug="errors-and-rate-limits">
            {t("DOCS_PLATFORM.ERRORS_AND_RATE_LIMITS.TITLE")}
          </DocPageLink>
        </p>
      </DocSection>
    </>
  );
}
