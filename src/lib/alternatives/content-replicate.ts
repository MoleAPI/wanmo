import { env } from "@/lib/config/env";
import type { AlternativeContent, AltLocale } from "./types";

const W = env.appName;

/**
 * /alternatives/replicate-alternative (spec 08 section 5.3). The page turns
 * on one fork: calling hosted models (where another API can fit) versus
 * running your own weights (which stays where it is).
 */
export function replicateContent(locale: AltLocale): AlternativeContent {
  const t = (en: string, zh: string) => (locale === "en" ? en : zh);
  return {
    competitor: "Replicate",
    breadcrumb: t("Replicate Alternative", "Replicate 替代方案"),
    h1: t(
      "Replicate Alternative: Hosted APIs or Custom Deployments",
      "Replicate 替代方案：托管模型还是自定义部署",
    ),
    description: t(
      `Separate output-based and runtime billing, compare shared models and review migration work. Inspect original outputs, dated sources and current ${W} prices.`,
      `区分 Replicate 的按产出和按运行时间计费，对比可共同调用的模型与迁移工作。查看真实输出、来源日期和 ${W} 当前报价。`,
    ),
    lead: t(
      "Calling hosted models only: another API may fit. Need your own weights, training or deployment control? Verify those first.",
      "调用已托管的模型，可以比较另一家 API。需要自有权重、训练或部署控制，先核对替代方案是否覆盖。",
    ),
    scope: [
      { icon: "server", text: t("Hosted inference", "托管推理") },
      { icon: "tag", text: t("Per-output prices", "按产出计价") },
      {
        icon: "cpu",
        text: t("No custom weights", "不含自定义权重"),
      },
    ],
    migration: {
      notes: [
        {
          icon: "git-branch",
          text: t("Hosted models only", "仅限已托管型号"),
        },
        {
          icon: "wrench",
          text: t("Prediction IDs do not carry over", "Prediction ID 不能沿用"),
        },
        {
          icon: "clock",
          text: t("Webhooks: not assumed", "Webhook：不作默认假设"),
        },
      ],
      workflow: {
        beforeLabel: t("Provider SDK", "供应商 SDK"),
        before: [
          t("submit", "提交任务"),
          t("track", "状态查询"),
          t("fetch result", "读取输出"),
        ],
        afterLabel: t(`${W} API`, `${W} API`),
        after: [
          t("map inputs", "映射请求参数"),
          t("submit", "提交"),
          t("handle actual response", "按实际响应处理"),
          t("save output", "保存输出"),
        ],
      },
      sectionTitle: t(
        "Migrating prediction workflows",
        "Prediction 工作流如何迁移",
      ),
      steps: [
        {
          title: t("Check the overlap", "核对交集"),
          body: t(
            "Is the model and version in the catalog?",
            "目录里有没有同型号、同版本？",
          ),
        },
        {
          title: t("Map the prediction", "映射 Prediction"),
          body: t(
            "Inputs, status and outputs, with the checklist below.",
            "按下方清单映射输入、状态与输出。",
          ),
        },
        {
          title: t("Run one job", "跑通一个任务"),
          body: t(
            "Cover failure, timeout and cancel before switching.",
            "切换前覆盖失败、超时与取消。",
          ),
        },
      ],
      mappingTitle: t("Field mapping checklist", "字段映射清单"),
      mapping: [
        {
          from: t("Model and version hash", "模型与版本哈希"),
          to: t("Catalog model ID", "目录模型 ID"),
          note: t("Pin the same version", "固定同一版本"),
        },
        {
          from: t("Prediction input", "Prediction 输入"),
          to: t("Request body fields", "请求体字段"),
          note: t("Per model page", "以模型页为准"),
        },
        {
          from: t("Prediction status", "Prediction 状态"),
          to: t("The actual response", "实际响应"),
          note: t("No polling if it is sync", "同步返回则无需轮询"),
        },
        {
          from: t("Output URLs", "输出 URL"),
          to: t("Your own storage", "自有存储"),
          note: t("Save the output yourself", "自行保存输出"),
        },
        {
          from: t("Webhook", "Webhook"),
          to: t("Not assumed", "不作默认假设"),
          note: t("Confirm before relying on it", "依赖前先确认"),
        },
        {
          from: t("Cancel, timeout", "取消、超时"),
          to: t("Your own handling", "自行处理"),
          note: t("Test each case", "逐项测试"),
        },
      ],
      rollbackTitle: t("Roll back", "回退"),
      rollback: [
        t("Keep the Replicate token and code", "保留 Replicate Token 与代码"),
        t("Switch per model, not all at once", "逐模型切换，不一次全切"),
        t("Route the job back on failure", "失败时把任务切回原路径"),
      ],
    },
    reasons: {
      title: t("Why consider an alternative", "为什么考虑替代"),
      cards: [
        {
          art: "catalog",
          title: t("Fixed popular models", "固定热门模型"),
          claim: t(
            "Hosted models are called by ID, with no deployment to manage.",
            "托管模型按 ID 调用，无需管理部署。",
          ),
          limit: t(
            "Only models in the catalog today.",
            "仅限当前目录在列型号。",
          ),
          href: "/models",
          link: t("Find your model", "查看你要用的模型"),
        },
        {
          art: "units",
          title: t("Simpler cost math", "计费核算"),
          claim: t(
            "Prices are per token, image or call. No hardware time.",
            "按 token、张或次计价，不含硬件时间。",
          ),
          limit: t(
            "Run-time prices cannot be converted to per-image.",
            "运行秒价不能直接换算成按张价。",
          ),
          href: "/pricing",
          link: t(
            "View current rates and billing rules",
            "查看当前单价与计费规则",
          ),
        },
        {
          art: "fork",
          title: t("A clear boundary", "边界清楚"),
          claim: t(
            "Hosted calls can move. Custom deployments stay.",
            "托管调用可以迁移，自定义部署留在原处。",
          ),
          limit: t(
            `${W} does not run your own weights.`,
            `${W} 不运行你的自有权重。`,
          ),
          href: "/docs/integrations",
          link: t("Verify your first API request", "按步骤验证首次调用"),
        },
      ],
      keepTitle: t("When to keep Replicate", "何时继续使用 Replicate"),
      keep: [
        t(
          "You need your own weights, training or containers",
          "需要自有权重、训练或容器",
        ),
        t(
          `The model or its license is not in the ${W} catalog`,
          `所需型号或许可不在 ${W} 目录内`,
        ),
        t(
          "Your workflow depends on prediction webhooks",
          "工作流依赖 Prediction Webhook",
        ),
      ],
    },
    architecture: {
      title: t(
        "Hosted inference versus custom deployment",
        "托管推理与自部署有什么不同",
      ),
      svgTitle: t(
        "Two paths: hosted inference and custom deployment",
        "两条路径：托管推理与自定义部署",
      ),
      svgDesc: t(
        `Your app forks into two paths. Top: hosted inference, where the app calls the ${W} API, which forwards to the model provider and returns the output. This documented path is solid. Bottom: custom deployment, where your own weights run on a Replicate deployment billed by hardware time. ${W} does not cover this path, so it is dashed and stays on Replicate.`,
        `应用分成两条路径。上方为托管推理：应用调用 ${W} API，由其转发到模型提供商并返回输出，这条文档记载的路径为实线。下方为自定义部署：自有权重运行在按硬件时间计费的 Replicate 部署上，${W} 不覆盖这条路径，因此为虚线并保留在 Replicate。`,
      ),
      lanes: [
        { y: 70, label: t("Hosted inference", "托管推理") },
        {
          y: 318,
          label: t(
            "Custom deployment (stays on Replicate)",
            "自定义部署（保留在 Replicate）",
          ),
        },
      ],
      nodes: [
        {
          id: "app",
          x: 30,
          y: 200,
          w: 170,
          label: t("Your app", "你的应用"),
          tone: "client",
        },
        {
          id: "wanmo",
          x: 300,
          y: 82,
          w: 220,
          label: t(`${W} API`, `${W} API`),
          sub: t("catalog model ID", "目录模型 ID"),
          tone: "wanmo",
        },
        {
          id: "provider",
          x: 600,
          y: 82,
          w: 220,
          label: t("Model provider", "模型提供商"),
          sub: t("hosted model", "已托管模型"),
          tone: "provider",
        },
        {
          id: "out-a",
          x: 900,
          y: 82,
          w: 200,
          label: t("Output", "输出"),
          sub: t("priced per output", "按产出计价"),
          tone: "result",
        },
        {
          id: "weights",
          x: 300,
          y: 330,
          w: 220,
          label: t("Your weights", "自有权重"),
          sub: t("container, training", "容器、训练"),
          tone: "other",
        },
        {
          id: "deploy",
          x: 600,
          y: 330,
          w: 220,
          label: t("Replicate deployment", "Replicate 部署"),
          sub: t("hardware time", "按硬件时间"),
          tone: "other",
        },
        {
          id: "out-b",
          x: 900,
          y: 330,
          w: 200,
          label: t("Output", "输出"),
          sub: t("per official terms", "以官方条款为准"),
          tone: "result",
        },
      ],
      edges: [
        { from: "app", to: "wanmo", verified: true },
        { from: "wanmo", to: "provider", verified: true },
        { from: "provider", to: "out-a", verified: true },
        { from: "app", to: "weights", verified: false },
        { from: "weights", to: "deploy", verified: false },
        { from: "deploy", to: "out-b", verified: false },
      ],
      evidence: {
        endpoint: `${env.apiUrl}/v1`,
        protocol: t(
          "OpenAI Chat Completions and Images",
          "OpenAI Chat Completions 与 Images",
        ),
        boundary: t(
          "Predictions and webhooks are not translated",
          "不转换 Prediction 与 Webhook",
        ),
        tested: t(
          "Hosted calls only. Custom weights: not covered",
          "仅托管调用；自定义权重不在范围内",
        ),
      },
    },
    pricing: {
      title: t("Per-model task costs", "逐型号任务成本"),
      assumption: t(
        "Per-output prices only. Hardware-time prices are never converted.",
        "仅比较按产出价格；硬件时间价不作换算。",
      ),
    },
    matrix: {
      title: t("Compare other alternatives", "其他替代方案横评"),
      rows: [
        {
          provider: "wanmo",
          workload: {
            status: "verified",
            text: t("Hosted LLM, image, video", "托管 LLM、图片、视频"),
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
            text: t("Webhooks, prediction IDs", "Webhook、Prediction ID"),
          },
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
        {
          provider: "fal",
          workload: {
            status: "verified",
            text: t("Media model APIs", "媒体模型 API"),
          },
          billing: {
            status: "verified",
            text: t(
              "Model API and GPU priced apart",
              "模型 API 与 GPU 分开计价",
            ),
          },
          protocol: {
            status: "unverified",
            text: t("Own SDK and queue", "自有 SDK 与队列"),
          },
          deployment: {
            status: "verified",
            text: t("GPU deployment pricing", "提供 GPU 部署价格"),
          },
          limits: { status: "unverified", text: "—" },
        },
        {
          provider: "vendor-direct",
          workload: {
            status: "unverified",
            text: t("One vendor's own models", "单一厂商自家模型"),
          },
          billing: {
            status: "unverified",
            text: t("Per the chosen model", "按所选型号记录"),
          },
          protocol: {
            status: "unverified",
            text: t("Vendor's native API", "厂商原生 API"),
          },
          deployment: { status: "unverified", text: "—" },
          limits: { status: "unverified", text: "—" },
        },
      ],
    },
    strengths: {
      title: t("Verified strengths and limits", `${W} 已验证的优势与边界`),
      cards: [
        {
          mock: "catalog",
          capability: t("Prices you can look up", "目录可查价"),
          scope: t("Every listed model", "目录在列的全部型号"),
          evidence: t("Public catalog", "公开目录"),
          evidenceHref: "/models",
          limit: t("Not every Replicate model", "不覆盖全部 Replicate 模型"),
        },
        {
          mock: "request",
          capability: t("Documented protocols", "已测协议"),
          scope: t("Chat Completions and Images", "Chat Completions 与 Images"),
          evidence: t("Integration guides", "接入文档"),
          evidenceHref: "/docs/integrations",
          limit: t("No Predictions API", "不提供 Predictions API"),
        },
        {
          mock: "bill",
          capability: t("Usage and cost log", "用量与费用记录"),
          scope: t("Cost per request", "逐请求费用"),
          evidence: t("Billing rules", "计费规则"),
          evidenceHref: "/pricing",
          limit: t(
            "Custom weights and training: not covered",
            "自定义权重与训练不在范围内",
          ),
        },
      ],
    },
    teams: {
      title: t("Which teams should test it", "哪些团队值得试"),
      rows: [
        {
          icon: "code",
          team: t("Product teams", "产品团队"),
          job: t("Call popular hosted models", "调用热门托管模型"),
          fit: t(
            "Model and version are in the catalog",
            "目录内有同型号同版本",
          ),
          keep: t("You rely on prediction webhooks", "依赖 Prediction Webhook"),
          href: "/models",
          link: t("Model catalog", "模型目录"),
        },
        {
          icon: "image",
          team: t("Content teams", "内容团队"),
          job: t("Images and short video", "图片与短视频"),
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
          icon: "cpu",
          team: t("Research teams", "研究团队"),
          job: t("Custom weights and training", "自有权重、训练"),
          fit: t("Only for calls to hosted models", "仅调用已托管模型的部分"),
          keep: t("You need any-weights deployment", "需要任意权重部署"),
          href: "/docs/integrations",
          link: t("Integration guides", "接入文档"),
        },
        {
          icon: "server",
          team: t("Ops teams", "运维团队"),
          job: t("Capacity and cost control", "容量与成本控制"),
          fit: t("Per-output billing is enough", "按产出计费即可满足"),
          keep: t(
            "You must control hardware or cold starts",
            "必须控制硬件或冷启动",
          ),
          href: "/enterprise",
          link: t("Enterprise", "企业服务"),
        },
      ],
    },
    faq: [
      {
        question: t(
          `Can ${W} replace every Replicate model?`,
          `${W} 能替代所有 Replicate 模型吗？`,
        ),
        answer: t(
          "No. Only models that both catalogs list. Check the overlap before planning a switch.",
          "不能。仅限两边目录都有的型号，切换前请先核对交集。",
        ),
      },
      {
        question: t(
          "How do runtime and per-image prices compare?",
          "如何比较运行秒价与按张价？",
        ),
        answer: t(
          "They cannot be converted without measured run time. This page compares per-output prices only and never turns hardware seconds into a per-image price.",
          "没有实测运行时间就不能换算。本页只比较按产出价格，不把硬件秒价换成按张价。",
        ),
      },
      {
        question: t(
          "Can custom weights and training migrate?",
          "自定义权重和训练能迁移吗？",
        ),
        answer: t(
          `No. ${W} does not run your own weights or training, so they are outside what this page replaces.`,
          `不能。${W} 不运行自有权重与训练，因此不在本页的替换范围内。`,
        ),
      },
      {
        question: t(
          "Can prediction IDs and webhooks carry over?",
          "Prediction ID 和 webhook 能沿用吗？",
        ),
        answer: t(
          "Do not assume so. Use the field mapping above and plan the status and callback handling as migration work.",
          "不要假定兼容。请按上方字段映射，把状态与回调处理计入迁移工作。",
        ),
      },
      {
        question: t(
          "How are cold starts and idle resources billed?",
          "冷启动和闲置资源如何算费？",
        ),
        answer: t(
          "It depends on the deployment type. Read Replicate's official terms. This page does not estimate them.",
          "取决于具体部署类型，请查阅 Replicate 官方条款，本页不作估算。",
        ),
      },
      {
        question: t("When should I avoid switching?", "什么时候不建议切换？"),
        answer: t(
          "When the target model, its license, a key workflow or deployment control is missing. Keep the current service first.",
          "缺少目标型号、许可、关键工作流或部署控制时，先保留原服务。",
        ),
      },
      {
        question: t("How current are these prices?", "这些价格有多新？"),
        answer: t(
          `${W} prices are read from the public catalog, with up to about 6 minutes of cache delay. Replicate prices are not copied here: follow the dated link to its official page.`,
          `${W} 价格读自公开目录，缓存延迟最长约 6 分钟。本页不转抄 Replicate 价格，请通过带日期的链接到其官方页面核对。`,
        ),
      },
    ],
  };
}
