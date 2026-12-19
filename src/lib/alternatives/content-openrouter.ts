import { env } from "@/lib/config/env";
import type { AlternativeContent, AltLocale } from "./types";

const W = env.appName;

/**
 * /alternatives/openrouter-alternative (spec 08 section 5.1). English and
 * Simplified Chinese are written side by side from one fact base. Nothing
 * here is a price, and nothing claims a capability that is not documented.
 */
export function openrouterContent(locale: AltLocale): AlternativeContent {
  const t = (en: string, zh: string) => (locale === "en" ? en : zh);
  return {
    competitor: "OpenRouter",
    breadcrumb: t("OpenRouter Alternative", "OpenRouter 替代方案"),
    h1: t(
      "OpenRouter Alternative: Models, Costs and Migration",
      "OpenRouter 替代方案：比较模型、费用与迁移",
    ),
    description: t(
      `Compare model access, pricing and protocol differences across ${W}, OpenRouter and related APIs. Check sources and migration limits before testing one request.`,
      `比较 ${W}、OpenRouter 与相关 API 的模型、计价和协议差异。查看官方来源、当前 ${W} 报价与迁移限制，再验证一次调用。`,
    ),
    lead: t(
      `Compare the exact model, protocol and total cost first. ${W} fits where a verified path and the current catalog cover your app.`,
      `先核对具体模型、协议和总费用。${W} 是否适用，以已验证路径和当前目录为准。`,
    ),
    scope: [
      {
        icon: "code",
        text: t("Chat Completions path", "Chat Completions 路径"),
      },
      { icon: "tag", text: t("Live catalog prices", "目录实时报价") },
      {
        icon: "wrench",
        text: t("Routing fields: check each", "路由字段：逐项核对"),
      },
    ],
    migration: {
      notes: [
        {
          icon: "code",
          text: t("Chat Completions only", "仅演示 Chat Completions"),
        },
        {
          icon: "wrench",
          text: t(
            "Verify model IDs and provider params",
            "核对模型 ID 与 provider 参数",
          ),
        },
        {
          icon: "key",
          text: t(`Use a key issued by ${W}`, `使用 ${W} 签发的 Key`),
        },
      ],
      sectionTitle: t("Migrate and roll back", "如何迁移并回退"),
      steps: [
        {
          title: t("Pick the model", "选模型"),
          body: t(
            "Find the same model and version in the catalog.",
            "在目录里找到同型号、同版本。",
          ),
        },
        {
          title: t("Set three variables", "设置三个变量"),
          body: t(
            "Base URL, API key, model ID.",
            "Base URL、API Key、模型 ID。",
          ),
        },
        {
          title: t("Send one request", "发一次最小请求"),
          body: t(
            "Then check streaming, tools and the usage log.",
            "再核对流式、工具调用与用量记录。",
          ),
        },
      ],
      rollbackTitle: t("Roll back", "回退"),
      rollback: [
        t("Keep the OpenRouter key", "保留 OpenRouter Key"),
        t("Restore the old base URL", "恢复原 Base URL"),
        t("Restore the old model ID", "恢复原模型 ID"),
      ],
    },
    reasons: {
      title: t("Why consider switching", "为什么考虑切换"),
      cards: [
        {
          art: "catalog",
          title: t("Model choice", "模型选择"),
          claim: t(
            "One key reaches every model in the public catalog.",
            "一个 Key 调用公开目录里的全部模型。",
          ),
          limit: t(
            "Only models listed today. Check the exact version.",
            "仅限当前目录在列型号，版本需核对。",
          ),
          href: "/models",
          link: t("Find your model", "查看你要用的模型"),
        },
        {
          art: "protocol",
          title: t("Integration upkeep", "接入维护"),
          claim: t(
            "OpenAI, Anthropic and Gemini wire formats on one host.",
            "同一域名提供 OpenAI、Anthropic、Gemini 三种协议。",
          ),
          limit: t(
            "OpenRouter-only routing fields are not verified.",
            "OpenRouter 专有路由字段未验证。",
          ),
          href: "/docs/integrations",
          link: t("Verify your first API request", "按步骤验证首次调用"),
        },
        {
          art: "bill",
          title: t("Cost checks", "费用核查"),
          claim: t(
            "One public price per model, with its update date.",
            "每个模型一个公开价，并附更新日期。",
          ),
          limit: t(
            "Top-up fees and taxes are shown separately.",
            "充值手续费与税费另行展示。",
          ),
          href: "/pricing",
          link: t(
            "View current rates and billing rules",
            "查看当前单价与计费规则",
          ),
        },
      ],
      keepTitle: t("When to keep OpenRouter", "何时继续使用 OpenRouter"),
      keep: [
        t(
          "Production depends on its provider routing or fallbacks",
          "生产依赖其 provider 路由或回退",
        ),
        t(
          `A model you need is not in the ${W} catalog`,
          `所需模型不在 ${W} 目录内`,
        ),
        t(
          `A tool or streaming behavior is untested on ${W}`,
          `某项工具或流式行为在 ${W} 尚未测试`,
        ),
      ],
    },
    architecture: {
      title: t("Where requests go", "请求会经过哪里"),
      svgTitle: t(
        `Request path from your app through ${W} to the model provider`,
        `请求从应用经 ${W} 到模型提供商的路径`,
      ),
      svgDesc: t(
        `Your app calls the ${W} API endpoint. The endpoint handles the matching protocol, forwards to the model provider and returns the response, while usage is recorded for billing. Solid lines are the documented Chat Completions path. Dashed lines are OpenRouter-only routing fields and per-model tool or streaming behavior, which are pending or model-dependent.`,
        `应用调用 ${W} API 入口，入口按对应协议处理后转发给模型提供商并返回结果，同时记录用量用于计费。实线为文档记载的 Chat Completions 路径；虚线为 OpenRouter 专有路由字段以及随模型而异的工具与流式行为，属于待验证或因模型而异。`,
      ),
      nodes: [
        {
          id: "app",
          x: 30,
          y: 150,
          w: 170,
          label: t("App / SDK", "应用 / SDK"),
          sub: t("OpenAI SDK", "OpenAI SDK"),
          tone: "client",
        },
        {
          id: "wanmo",
          x: 260,
          y: 150,
          w: 200,
          label: t(`${W} API`, `${W} API 入口`),
          sub: "/v1/chat/completions",
          tone: "wanmo",
        },
        {
          id: "protocol",
          x: 520,
          y: 150,
          w: 200,
          label: t("Protocol handling", "对应协议处理"),
          sub: t("auth, model lookup", "鉴权、模型匹配"),
          tone: "wanmo",
        },
        {
          id: "provider",
          x: 780,
          y: 150,
          w: 190,
          label: t("Model provider", "模型提供商"),
          sub: t("per catalog model", "按目录型号"),
          tone: "provider",
        },
        {
          id: "result",
          x: 1030,
          y: 150,
          w: 140,
          label: t("Response", "返回结果"),
          sub: t("text", "文本"),
          tone: "result",
        },
        {
          id: "usage",
          x: 520,
          y: 330,
          w: 200,
          label: t("Usage record", "用量与计费记录"),
          sub: t("tokens, cost", "token、费用"),
          tone: "wanmo",
        },
        {
          id: "routing",
          x: 780,
          y: 330,
          w: 190,
          label: t("Routing fields", "路由字段"),
          sub: t("OpenRouter-only", "OpenRouter 专有"),
          tone: "other",
        },
        {
          id: "tools",
          x: 1030,
          y: 330,
          w: 140,
          label: t("Tools, stream", "工具、流式"),
          sub: t("per model", "因模型而异"),
          tone: "other",
        },
      ],
      edges: [
        { from: "app", to: "wanmo", verified: true },
        { from: "wanmo", to: "protocol", verified: true },
        { from: "protocol", to: "provider", verified: true },
        { from: "provider", to: "result", verified: true },
        { from: "protocol", to: "usage", verified: true, dir: "down" },
        { from: "provider", to: "routing", verified: false, dir: "down" },
        { from: "result", to: "tools", verified: false, dir: "down" },
      ],
      evidence: {
        endpoint: `${env.apiUrl}/v1/chat/completions`,
        protocol: t("OpenAI Chat Completions", "OpenAI Chat Completions"),
        boundary: t(
          "OpenRouter routing fields are not translated",
          "不转换 OpenRouter 路由字段",
        ),
        tested: t(
          "Quickstart request. Tools and streaming: per model",
          "快速开始请求；工具与流式因模型而异",
        ),
      },
    },
    pricing: {
      title: t("Compare the same workload", "同任务费用对比"),
      assumption: t(
        "No cache, no batch. Top-up and platform fees are listed apart.",
        "不含缓存与批处理；充值与平台费用单列。",
      ),
    },
    matrix: {
      title: t("Other options", "还有哪些选择"),
      rows: [
        {
          provider: "wanmo",
          workload: {
            status: "verified",
            text: t("LLM, image, video, audio", "LLM、图片、视频、音频"),
          },
          billing: {
            status: "verified",
            text: t("Per token, image or call", "按 token、张或次"),
          },
          protocol: {
            status: "verified",
            text: t(
              "OpenAI, Anthropic, Gemini native",
              "OpenAI、Anthropic、Gemini 原生",
            ),
          },
          deployment: {
            status: "unsupported",
            text: t("No custom weights", "不承接自定义权重"),
          },
          limits: {
            status: "unverified",
            text: t("OpenRouter routing fields", "OpenRouter 路由字段"),
          },
        },
        {
          provider: "openrouter",
          workload: {
            status: "verified",
            text: t("LLM routing", "LLM 路由"),
          },
          billing: {
            status: "verified",
            text: t(
              "Per-model rates, platform fees apart",
              "逐模型单价，平台费用分列",
            ),
          },
          protocol: {
            status: "unverified",
            text: t("OpenAI-compatible", "OpenAI 兼容"),
          },
          deployment: { status: "unverified", text: "—" },
          limits: { status: "unverified", text: "—" },
        },
        {
          provider: "anthropic",
          workload: {
            status: "verified",
            text: t("Claude models only", "仅 Claude 系列"),
          },
          billing: {
            status: "verified",
            text: t(
              "Input, output, cache, batch priced apart",
              "输入、输出、缓存、批处理分别计价",
            ),
          },
          protocol: {
            status: "unverified",
            text: t("Native Messages", "原生 Messages"),
          },
          deployment: { status: "unverified", text: "—" },
          limits: { status: "unverified", text: "—" },
        },
        {
          provider: "replicate",
          workload: {
            status: "verified",
            text: t("Hosted and custom models", "托管与自定义模型"),
          },
          billing: {
            status: "verified",
            text: t("By run time or by output", "按运行时间或按产出"),
          },
          protocol: {
            status: "unverified",
            text: t("Predictions API", "Predictions API"),
          },
          deployment: {
            status: "verified",
            text: t("Billed by hardware time", "按硬件时间计费"),
          },
          limits: { status: "unverified", text: "—" },
        },
      ],
    },
    strengths: {
      title: t(`What is verified on ${W}`, `${W} 哪些能力已验证`),
      cards: [
        {
          mock: "catalog",
          capability: t("Catalog and prices", "目录与报价"),
          scope: t("Every listed model", "目录在列的全部型号"),
          evidence: t("Public catalog", "公开目录"),
          evidenceHref: "/models",
          limit: t("No coverage count is promised", "不承诺覆盖数量"),
        },
        {
          mock: "request",
          capability: t("Chat Completions", "Chat Completions"),
          scope: t("Documented quickstart request", "文档中的快速开始请求"),
          evidence: t("Integration guides", "接入文档"),
          evidenceHref: "/docs/integrations",
          limit: t("Tools and streaming: per model", "工具与流式因模型而异"),
        },
        {
          mock: "bill",
          capability: t("Usage and cost log", "用量与费用记录"),
          scope: t("Tokens and cost per request", "逐请求 token 与费用"),
          evidence: t("Billing rules", "计费规则"),
          evidenceHref: "/pricing",
          limit: t("Not a forecast of future bills", "不代表未来账单"),
        },
      ],
    },
    teams: {
      title: t("Which teams fit", "哪些团队适用"),
      rows: [
        {
          icon: "code",
          team: t("App builders", "应用开发"),
          job: t("Chat and tools", "对话与工具调用"),
          fit: t("Model and protocol are tested", "所需模型与协议已测试"),
          keep: t(
            "You rely on uncovered routing or tools",
            "依赖未覆盖的路由或工具功能",
          ),
          href: "/docs/integrations",
          link: t("Integration guides", "接入文档"),
        },
        {
          icon: "image",
          team: t("Content and commerce", "内容电商"),
          job: t("Product images and covers", "商品图、封面"),
          fit: t(
            "Output, license and cost meet the need",
            "输出、许可和成本满足要求",
          ),
          keep: t(
            "Parameters or editing are not covered",
            "参数或编辑能力未覆盖",
          ),
          href: "/ai-image",
          link: t("AI image API", "AI 图像 API"),
        },
        {
          icon: "video",
          team: t("Video teams", "视频产品"),
          job: t("Short video production", "短视频生产"),
          fit: t(
            "Duration, audio and async are verified",
            "时长、音频、异步处理已验证",
          ),
          keep: t(
            "A model, callback or quota is missing",
            "特定模型、回调或配额未覆盖",
          ),
          href: "/ai-video",
          link: t("AI video API", "AI 视频 API"),
        },
        {
          icon: "cpu",
          team: t("Research and deployment", "研究与部署"),
          job: t("Custom weights and training", "自有权重、训练"),
          fit: t("Only for calls to hosted models", "仅调用已托管模型的部分"),
          keep: t(
            "You must control weights or hardware",
            "必须控制权重、容器或硬件",
          ),
          href: "/enterprise",
          link: t("Enterprise", "企业服务"),
        },
      ],
    },
    faq: [
      {
        question: t(`Is ${W} always cheaper?`, `${W} 一定更便宜吗？`),
        answer: t(
          "No. Compare the same model and workload in the table above. Top-up fees are listed separately.",
          "不保证。请按同型号、同任务在上方表格比较，手续费单独列出。",
        ),
      },
      {
        question: t(
          "Is changing the base URL enough?",
          "只改 Base URL 就行吗？",
        ),
        answer: t(
          "Only on the documented Chat Completions path. The key, model ID and routing fields still need a check.",
          "仅限文档记载的 Chat Completions 路径。Key、模型 ID 与路由字段仍需逐项核对。",
        ),
      },
      {
        question: t(
          "Can I reuse my OpenRouter key?",
          "可以沿用 OpenRouter Key 吗？",
        ),
        answer: t(
          `No. Use a key issued by ${W}, and never send another service's key to it.`,
          `不可以。请使用 ${W} 签发的 Key，不要把其他服务的 Key 发到 ${W}。`,
        ),
      },
      {
        question: t(
          "Are models and tool features identical?",
          "模型和工具能力一样吗？",
        ),
        answer: t(
          "Not guaranteed. Go by the catalog version and what you test. Untested features are not promised.",
          "不保证。以目录版本和你的实测为准，未测试的能力不作承诺。",
        ),
      },
      {
        question: t("Are free models available?", "是否有免费模型？"),
        answer: t(
          "Only where the current catalog lists one, under its own eligibility. There is no fixed free quota.",
          "仅以当前目录在列的免费型号及其资格为准，没有固定的免费额度。",
        ),
      },
      {
        question: t(
          "When should I keep OpenRouter?",
          "什么情况下保留 OpenRouter？",
        ),
        answer: t(
          `When production depends on a capability only it offers and ${W} has not verified. Keep the current path first.`,
          `当前生产依赖其独有能力、而 ${W} 尚未验证支持时，应先保留原路径。`,
        ),
      },
      {
        question: t("How current are these prices?", "这些价格有多新？"),
        answer: t(
          `${W} prices are read from the public catalog, with up to about 6 minutes of cache delay. OpenRouter prices are not copied here: follow the dated link to its official page.`,
          `${W} 价格读自公开目录，缓存延迟最长约 6 分钟。本页不转抄 OpenRouter 价格，请通过带日期的链接到其官方页面核对。`,
        ),
      },
    ],
  };
}
