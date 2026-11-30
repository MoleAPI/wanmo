import { env } from "@/lib/config/env";
import type { AlternativeContent, AltLocale } from "./types";

const W = env.appName;

/**
 * /alternatives/fal-ai-alternative (spec 08 section 5.2). The first screen is
 * a workflow diff on purpose: a fal SDK integration is a task flow, and a
 * one-line base URL swap would be a false promise.
 */
export function falContent(locale: AltLocale): AlternativeContent {
  const t = (en: string, zh: string) => (locale === "en" ? en : zh);
  return {
    competitor: "fal.ai",
    breadcrumb: t("fal.ai Alternative", "fal.ai 替代方案"),
    h1: t(
      "fal.ai Alternative: Image and Video APIs Compared",
      "fal.ai 替代方案：图片与视频 API 对比",
    ),
    description: t(
      `Compare media API pricing, outputs and migration using matching models and settings. See fal.ai sources, ${W} catalog prices and reasons to keep your current setup.`,
      `用相同模型与生成设置比较媒体 API 的价格、效果和迁移流程。查看 fal.ai 官方价源、${W} 目录报价，以及仍适合保留原平台的场景。`,
    ),
    lead: t(
      "First decide: hosted image and video APIs, or custom model deployment. Prices compare only where both sides list the same model and settings.",
      "先确认：要现成的图片视频 API，还是自定义模型部署。两边都有的型号与设置，才进入价格对比。",
    ),
    scope: [
      { icon: "image", text: t("Hosted image models", "托管图片模型") },
      { icon: "video", text: t("Video: per model", "视频：因模型而异") },
      {
        icon: "cpu",
        text: t("No custom deployment", "不含自定义部署"),
      },
    ],
    migration: {
      notes: [
        {
          icon: "repeat",
          text: t(
            "A workflow change, not a URL swap",
            "是流程迁移，不是换 URL",
          ),
        },
        {
          icon: "wrench",
          text: t("fal SDK is not a drop-in", "fal SDK 不能直接沿用"),
        },
        {
          icon: "clock",
          text: t("Sync or async: per model", "同步或异步：因模型而异"),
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
        "Migrate from the SDK to a tested API",
        "从 SDK 迁移到已测接口",
      ),
      steps: [
        {
          title: t("Match the model", "对齐型号"),
          body: t(
            "Same model, version and settings in the catalog.",
            "目录中同型号、同版本、同设置。",
          ),
        },
        {
          title: t("Map the fields", "映射字段"),
          body: t(
            "Rewrite the request with the checklist below.",
            "按下方清单改写请求。",
          ),
        },
        {
          title: t("Run one task", "跑通一个任务"),
          body: t(
            "Handle timeout and failure, then save the file.",
            "处理超时与失败，再保存文件。",
          ),
        },
      ],
      mappingTitle: t("Field mapping checklist", "字段映射清单"),
      mapping: [
        {
          from: t("fal model endpoint", "fal 模型端点"),
          to: t("Catalog model ID", "目录模型 ID"),
          note: t("Check the version", "核对版本"),
        },
        {
          from: t("Prompt and image inputs", "提示词与图片输入"),
          to: t("Request body fields", "请求体字段"),
          note: t("Per model page", "以模型页为准"),
        },
        {
          from: t("Size, steps, seed", "尺寸、步数、seed"),
          to: t("Supported parameters", "已支持的参数"),
          note: t("Unsupported ones are dropped", "不支持的参数需去掉"),
        },
        {
          from: t("Request ID and status", "任务标识与状态"),
          to: t("The actual response", "实际响应"),
          note: t("No polling if it is sync", "同步返回则无需轮询"),
        },
        {
          from: t("Result URL", "结果 URL"),
          to: t("Your own storage", "自有存储"),
          note: t("Save the output yourself", "自行保存输出"),
        },
        {
          from: t("Webhook", "Webhook"),
          to: t("Not assumed", "不作默认假设"),
          note: t("Confirm before relying on it", "依赖前先确认"),
        },
      ],
      rollbackTitle: t("Roll back", "回退"),
      rollback: [
        t("Keep the fal key and SDK code", "保留 fal Key 与 SDK 代码"),
        t("Switch per model, not all at once", "逐模型切换，不一次全切"),
        t("Route the task back on failure", "失败时把任务切回原路径"),
      ],
    },
    reasons: {
      title: t("Why consider switching", "为什么考虑切换"),
      cards: [
        {
          art: "media",
          title: t("Frequent media jobs", "高频媒体任务"),
          claim: t(
            "Hosted image and video models sit next to your LLM calls.",
            "托管图片、视频模型与 LLM 调用用同一个 Key。",
          ),
          limit: t(
            "Only catalog models. No custom pipelines.",
            "仅限目录型号，不含自定义流程。",
          ),
          href: "/models",
          link: t("Find your model", "查看你要用的模型"),
        },
        {
          art: "units",
          title: t("Cost per job", "核对单次费用"),
          claim: t(
            "Each model shows one price in its own unit.",
            "每个模型按自己的单位给出一个价格。",
          ),
          limit: t(
            "Different units are never mixed on one chart.",
            "不同单位不在同一张图里混排。",
          ),
          href: "/pricing",
          link: t(
            "View current rates and billing rules",
            "查看当前单价与计费规则",
          ),
        },
        {
          art: "protocol",
          title: t("One integration", "一套接入"),
          claim: t(
            "Image generation uses the documented images endpoint.",
            "图片生成走文档记载的 images 接口。",
          ),
          limit: t("Video flow depends on the model.", "视频流程因模型而异。"),
          href: "/docs/integrations",
          link: t("Verify your first API request", "按步骤验证首次调用"),
        },
      ],
      keepTitle: t("When to keep fal.ai", "何时继续使用 fal.ai"),
      keep: [
        t(
          "You run custom deployments or LoRA training",
          "正在使用自定义部署或 LoRA 训练",
        ),
        t(
          `A model or setting is not in the ${W} catalog`,
          `所需型号或设置不在 ${W} 目录内`,
        ),
        t(
          "Your workflow depends on its queue or webhooks",
          "工作流依赖其队列或 Webhook",
        ),
      ],
    },
    architecture: {
      title: t("How generation requests flow", "生成任务如何流转"),
      svgTitle: t(
        `Media task flow with the fal SDK and with the ${W} API`,
        `使用 fal SDK 与使用 ${W} API 的媒体任务流程`,
      ),
      svgDesc: t(
        `Top lane: with the provider SDK your app submits a task, tracks it and fetches the result. This lane follows the provider's documentation and was not tested here, so it is dashed. Bottom lane: with the ${W} API your app maps inputs, calls the documented images endpoint, receives the response and saves the output, drawn solid. Video tasks branch off as a dashed line because their status handling depends on the model.`,
        `上方泳道：使用供应商 SDK 时，应用提交任务、查询状态并读取输出；该泳道依据供应商文档绘制，本页未测试，因此为虚线。下方泳道：使用 ${W} API 时，应用映射参数、调用文档记载的 images 接口、收到响应并保存输出，为实线。视频任务为虚线分支，因为其状态处理因模型而异。`,
      ),
      lanes: [
        {
          y: 70,
          label: t(
            "fal SDK (per its docs, not tested here)",
            "fal SDK（依据其文档，本页未测试）",
          ),
        },
        { y: 212, label: t(`${W} API`, `${W} API`) },
      ],
      nodes: [
        {
          id: "f-app",
          x: 30,
          y: 82,
          w: 170,
          label: t("App", "应用"),
          sub: "fal SDK",
          tone: "client",
        },
        {
          id: "f-submit",
          x: 260,
          y: 82,
          w: 200,
          label: t("Submit task", "提交任务"),
          sub: t("keep request ID", "保存任务标识"),
          tone: "provider",
        },
        {
          id: "f-track",
          x: 520,
          y: 82,
          w: 200,
          label: t("Track status", "状态查询"),
          tone: "provider",
        },
        {
          id: "f-fetch",
          x: 780,
          y: 82,
          w: 190,
          label: t("Fetch result", "读取输出"),
          tone: "provider",
        },
        {
          id: "f-out",
          x: 1030,
          y: 82,
          w: 140,
          label: t("Output", "输出"),
          tone: "result",
        },
        {
          id: "w-app",
          x: 30,
          y: 224,
          w: 170,
          label: t("App", "应用"),
          sub: "HTTP",
          tone: "client",
        },
        {
          id: "w-map",
          x: 260,
          y: 224,
          w: 200,
          label: t("Map inputs", "映射请求参数"),
          sub: t("model ID, fields", "模型 ID、字段"),
          tone: "client",
        },
        {
          id: "w-api",
          x: 520,
          y: 224,
          w: 200,
          label: t("Images API", "Images 接口"),
          sub: "/v1/images/generations",
          tone: "wanmo",
        },
        {
          id: "w-resp",
          x: 780,
          y: 224,
          w: 190,
          label: t("Response", "实际响应"),
          sub: t("image result", "图片结果"),
          tone: "wanmo",
        },
        {
          id: "w-save",
          x: 1030,
          y: 224,
          w: 140,
          label: t("Save output", "保存输出"),
          tone: "result",
        },
        {
          id: "w-video",
          x: 260,
          y: 372,
          w: 200,
          label: t("Video task", "视频任务"),
          sub: t("per model", "因模型而异"),
          tone: "other",
        },
        {
          id: "w-status",
          x: 780,
          y: 372,
          w: 190,
          label: t("Status handling", "状态处理"),
          sub: t("sync or async", "同步或异步"),
          tone: "other",
        },
      ],
      edges: [
        { from: "f-app", to: "f-submit", verified: false },
        { from: "f-submit", to: "f-track", verified: false },
        { from: "f-track", to: "f-fetch", verified: false },
        { from: "f-fetch", to: "f-out", verified: false },
        { from: "w-app", to: "w-map", verified: true },
        { from: "w-map", to: "w-api", verified: true },
        { from: "w-api", to: "w-resp", verified: true },
        { from: "w-resp", to: "w-save", verified: true },
        { from: "w-map", to: "w-video", verified: false, dir: "down" },
        { from: "w-video", to: "w-status", verified: false },
        { from: "w-status", to: "w-save", verified: false },
      ],
      evidence: {
        endpoint: `${env.apiUrl}/v1/images/generations`,
        protocol: t("OpenAI Images", "OpenAI Images"),
        boundary: t(
          "fal task IDs and queue calls are not translated",
          "不转换 fal 任务标识与队列调用",
        ),
        tested: t(
          "Image generation. Video: per model",
          "图片生成；视频因模型而异",
        ),
      },
    },
    pricing: {
      title: t("Prices for matching settings", "同型号同设置价格"),
      assumption: t(
        "Same model and settings only. Failed runs and extra inputs are not included.",
        "仅限同型号、同设置；不含失败任务与额外输入费用。",
      ),
    },
    matrix: {
      title: t("Choosing other media APIs", "其他媒体 API 怎么选"),
      rows: [
        {
          provider: "wanmo",
          workload: {
            status: "verified",
            text: t("Hosted image and video models", "托管图片与视频模型"),
          },
          billing: {
            status: "verified",
            text: t("Per image, call or token", "按张、次或 token"),
          },
          protocol: {
            status: "verified",
            text: t("OpenAI Images endpoint", "OpenAI Images 接口"),
          },
          deployment: {
            status: "unsupported",
            text: t("No custom deployment", "不承接自定义部署"),
          },
          limits: {
            status: "unverified",
            text: t("LoRA, webhooks", "LoRA、Webhook"),
          },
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
          provider: "apimart",
          workload: {
            status: "unverified",
            text: t("Media APIs", "媒体 API"),
          },
          billing: { status: "unverified", text: "—" },
          protocol: { status: "unverified", text: "—" },
          deployment: { status: "unverified", text: "—" },
          limits: { status: "unverified", text: "—" },
        },
      ],
    },
    strengths: {
      title: t(`Verified ${W} media capabilities`, `${W} 已验证的媒体能力`),
      cards: [
        {
          mock: "request",
          capability: t("Image generation", "图片生成"),
          scope: t("Documented images endpoint", "文档记载的 images 接口"),
          evidence: t("Integration guides", "接入文档"),
          evidenceHref: "/docs/integrations",
          limit: t("Parameters vary by model", "参数支持因模型而异"),
        },
        {
          mock: "catalog",
          capability: t("Unit pricing", "按单位计价"),
          scope: t("Per image, call or token", "按张、次或 token"),
          evidence: t("Public catalog", "公开目录"),
          evidenceHref: "/models",
          limit: t(
            "Video billing unit: see the model page",
            "视频计价单位以模型页为准",
          ),
        },
        {
          mock: "bill",
          capability: t("Usage and cost log", "用量与费用记录"),
          scope: t("Cost per request", "逐请求费用"),
          evidence: t("Billing rules", "计费规则"),
          evidenceHref: "/pricing",
          limit: t(
            "Output quality is not claimed to be better",
            "不承诺效果优于同源模型",
          ),
        },
      ],
    },
    teams: {
      title: t("Which teams fit", "哪些团队适用"),
      rows: [
        {
          icon: "image",
          team: t("Content teams", "内容团队"),
          job: t("Product images and covers", "商品图、封面"),
          fit: t(
            "Output, license and cost meet the need",
            "输出、许可和成本满足要求",
          ),
          keep: t(
            "Parameters or editing are not covered",
            "参数或编辑能力未覆盖",
          ),
          href: "/models",
          link: t("Image models", "图片模型"),
        },
        {
          icon: "layers",
          team: t("Asset pipelines", "素材工厂"),
          job: t("Batch image generation", "批量出图"),
          fit: t("The model is priced per image", "所用模型按张计价"),
          keep: t("You depend on the provider queue", "依赖原平台的队列能力"),
          href: "/pricing",
          link: t("Current rates", "当前单价"),
        },
        {
          icon: "video",
          team: t("Video apps", "视频应用"),
          job: t("Short video production", "短视频生产"),
          fit: t(
            "Duration, audio and async are verified",
            "时长、音频、异步处理已验证",
          ),
          keep: t(
            "A model, callback or quota is missing",
            "特定模型、回调或配额未覆盖",
          ),
          href: "/docs/integrations",
          link: t("Integration guides", "接入文档"),
        },
        {
          icon: "cpu",
          team: t("Model R&D", "模型研发"),
          job: t("LoRA and custom deployment", "LoRA 与自定义部署"),
          fit: t("Only for calls to hosted models", "仅调用已托管模型的部分"),
          keep: t("You must control weights or GPUs", "必须控制权重或 GPU"),
          href: "/enterprise",
          link: t("Enterprise", "企业服务"),
        },
      ],
    },
    faq: [
      {
        question: t(
          `How much cheaper is ${W} than fal.ai?`,
          `${W} 比 fal.ai 便宜多少？`,
        ),
        answer: t(
          "There is no site-wide discount. A difference appears only on a row where both prices are current and use the same unit and settings.",
          "没有全站折扣。只有两边价格都有效、单位与设置一致的行，才会显示差价。",
        ),
      },
      {
        question: t(
          "Do models with the same name produce identical results?",
          "同名模型效果一样吗？",
        ),
        answer: t(
          "Not guaranteed. Version, parameters, randomness and processing all have to match.",
          "不保证。版本、参数、随机性和处理流程都需要对齐。",
        ),
      },
      {
        question: t(
          "Can I keep using the fal SDK unchanged?",
          "能直接沿用 fal SDK 吗？",
        ),
        answer: t(
          "No compatibility is promised. Use the field mapping above and rewrite the request and status handling.",
          "不承诺兼容。请按上方字段映射改写请求与状态处理。",
        ),
      },
      {
        question: t(
          "Are failed requests and retries billed?",
          "失败与重试是否收费？",
        ),
        answer: t(
          "It differs by platform and by failure type. Read each side's current terms and check your own bill.",
          "各平台、各类失败的规则不同。请阅读双方当前条款并核对自己的账单。",
        ),
      },
      {
        question: t(
          "Are LoRA and custom deployments supported?",
          "是否支持 LoRA 与自定义部署？",
        ),
        answer: t(
          `Custom deployment is not offered on ${W}. LoRA support is not verified, so treat it as unavailable.`,
          `${W} 不提供自定义部署。LoRA 支持尚未核实，请按不可用处理。`,
        ),
      },
      {
        question: t("When should I keep fal.ai?", "何时继续用 fal.ai？"),
        answer: t(
          "When a deployment, model or workflow you run today is not covered by a verified path here.",
          "当你现有的部署、模型或工作流未被本页已验证路径覆盖时。",
        ),
      },
      {
        question: t("How current are these prices?", "这些价格有多新？"),
        answer: t(
          `${W} prices are read from the public catalog, with up to about 6 minutes of cache delay. fal.ai prices are not copied here: follow the dated link to its official page.`,
          `${W} 价格读自公开目录，缓存延迟最长约 6 分钟。本页不转抄 fal.ai 价格，请通过带日期的链接到其官方页面核对。`,
        ),
      },
    ],
  };
}
