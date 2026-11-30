import type { IconName } from "@/lib/config/icon-map";
import { t, type Static } from "elysia";
import { MCP_SLUGS, WANMO_MCP_SLUG } from "./mcp-registry";

/**
 * The Skill Hub registry behind /skills and /skills/[slug] (Wave-3B B).
 *
 * What this file is allowed to hold, and nothing else:
 * - a skill that exists in a public GitHub repository, at a path and a
 *   pinned ref that were opened and read, under a licence file that was
 *   read at that ref. A repository's top-level licence is not enough when
 *   the skill directory ships its own;
 * - summaries, use cases and workflow steps written here, in English and
 *   Simplified Chinese. Nothing is copied or translated from an upstream
 *   description, from another directory site, or from a marketplace;
 * - no star count, download count, rating or popularity figure. There is no
 *   field for one.
 *
 * `schemas/ecosystem.schema.json` is the same contract as JSON Schema, and
 * the test suite validates every entry against it.
 */

/** The two languages with real copy (BILINGUAL_SEO_LOCALES). */
export type SkillLocale = "en" | "zh-CN";
export type SkillText = Record<SkillLocale, string>;
export type SkillTextList = Record<SkillLocale, readonly string[]>;

export function skillLocale(locale: string): SkillLocale {
  return locale === "zh-CN" ? "zh-CN" : "en";
}

export const SKILL_CATEGORY_IDS = t.Union([
  t.Literal("development"),
  t.Literal("design"),
  t.Literal("commerce"),
  t.Literal("office"),
  t.Literal("data"),
  t.Literal("research"),
  t.Literal("automation"),
]);
export type SkillCategoryId = Static<typeof SKILL_CATEGORY_IDS>;

export type SkillCategory = {
  id: SkillCategoryId;
  icon: IconName;
  label: SkillText;
};

/** The seven fixed categories, in display order. One per skill. */
export const SKILL_CATEGORIES: readonly SkillCategory[] = [
  {
    id: "development",
    icon: "code",
    label: { en: "Development", "zh-CN": "开发工程" },
  },
  {
    id: "design",
    icon: "paintbrush",
    label: { en: "Design & Creative", "zh-CN": "设计创作" },
  },
  {
    id: "commerce",
    icon: "tag",
    label: { en: "Commerce & Marketing", "zh-CN": "电商营销" },
  },
  {
    id: "office",
    icon: "file-text",
    label: { en: "Office & Docs", "zh-CN": "办公文档" },
  },
  {
    id: "data",
    icon: "chart-column",
    label: { en: "Data Analysis", "zh-CN": "数据分析" },
  },
  {
    id: "research",
    icon: "book-open",
    label: { en: "Research", "zh-CN": "知识研究" },
  },
  {
    id: "automation",
    icon: "zap",
    label: { en: "Automation", "zh-CN": "自动化集成" },
  },
];

/** Licences an entry may carry. Anything else stays out of the registry. */
export const SKILL_LICENSES = t.Union([
  t.Literal("MIT"),
  t.Literal("Apache-2.0"),
  t.Literal("BSD-3-Clause"),
  t.Literal("AGPL-3.0"),
]);
export type SkillLicenseId = Static<typeof SKILL_LICENSES>;
export const SKILL_LICENSE_IDS: readonly SkillLicenseId[] = [
  "MIT",
  "Apache-2.0",
  "BSD-3-Clause",
  "AGPL-3.0",
];

export const SKILL_PERMISSIONS = t.Union([
  t.Literal("network"),
  t.Literal("filesystem-read"),
  t.Literal("filesystem-write"),
  t.Literal("shell"),
  t.Literal("paid-generation"),
  t.Literal("none"),
]);
export type SkillPermission = Static<typeof SKILL_PERMISSIONS>;

export const SKILL_PERMISSION_META: Record<
  SkillPermission,
  { icon: IconName; label: SkillText }
> = {
  network: { icon: "globe", label: { en: "Network", "zh-CN": "联网" } },
  "filesystem-read": {
    icon: "eye",
    label: { en: "Reads files", "zh-CN": "读文件" },
  },
  "filesystem-write": {
    icon: "pencil",
    label: { en: "Writes files", "zh-CN": "写文件" },
  },
  shell: {
    icon: "terminal",
    label: { en: "Runs commands", "zh-CN": "执行命令" },
  },
  "paid-generation": {
    icon: "wallet",
    label: { en: "Spends balance", "zh-CN": "消耗额度" },
  },
  none: {
    icon: "lock",
    label: { en: "No access needed", "zh-CN": "无需权限" },
  },
};

export const SKILL_CLIENT_IDS = t.Union([
  t.Literal("claude-code"),
  t.Literal("codex"),
  t.Literal("cursor"),
  t.Literal("dsh"),
  t.Literal("workbuddy"),
]);
export type SkillClientId = Static<typeof SKILL_CLIENT_IDS>;

/** The five install tabs, in display order. `logoSrc` marks are our own files. */
export const SKILL_CLIENTS: readonly {
  id: SkillClientId;
  name: string;
  logoSrc?: string;
}[] = [
  { id: "claude-code", name: "Claude Code" },
  { id: "codex", name: "Codex" },
  { id: "cursor", name: "Cursor" },
  { id: "dsh", name: "DSH", logoSrc: "/images/icons/dsh.svg" },
  {
    id: "workbuddy",
    name: "WorkBuddy",
    logoSrc: "/images/icons/workbuddy.svg",
  },
];

/**
 * `reviewed`: the source was read at the pinned ref and is in the format
 * this client documents for skills. It is NOT an install test: nobody at
 * Wanmo has run the install in that client. `unverified`: not even that.
 */
export const SKILL_CLIENT_STATUSES = t.Union([
  t.Literal("reviewed"),
  t.Literal("unverified"),
]);
export type SkillClientStatus = Static<typeof SKILL_CLIENT_STATUSES>;

export const SKILL_CLIENT_SCOPES = t.Union([
  t.Literal("project"),
  t.Literal("user"),
  t.Literal("unspecified"),
]);
export type SkillClientScope = Static<typeof SKILL_CLIENT_SCOPES>;

export type SkillClientSupport = {
  status: SkillClientStatus;
  scope: SkillClientScope;
  notes: SkillText;
};

/**
 * One badge per skill, never a blanket "certified":
 * - `source-official`: the author publishes it in their own repository;
 * - `open-source-reviewed`: an open-source skill hosted in someone else's
 *   repository, licence and files read at the pinned ref;
 * - `client-unverified`: no client has even been reviewed for it yet.
 * `deriveVerificationStatus` is the rule, and the tests hold every entry to it.
 */
export const SKILL_VERIFICATION_STATUSES = t.Union([
  t.Literal("source-official"),
  t.Literal("open-source-reviewed"),
  t.Literal("client-unverified"),
]);
export type SkillVerificationStatus = Static<
  typeof SKILL_VERIFICATION_STATUSES
>;

export const SKILL_VERIFICATION_META: Record<
  SkillVerificationStatus,
  { icon: IconName; label: SkillText }
> = {
  "source-official": {
    icon: "circle-check",
    label: { en: "Source official", "zh-CN": "来源方官方" },
  },
  "open-source-reviewed": {
    icon: "eye",
    label: { en: "Open-source reviewed", "zh-CN": "开源已核查" },
  },
  "client-unverified": {
    icon: "circle-dashed",
    label: { en: "Client unverified", "zh-CN": "适配待验证" },
  },
};

/** The controlled tag vocabulary. A skill takes at most five. */
export const SKILL_TAGS = t.Union([
  t.Literal("testing"),
  t.Literal("browser"),
  t.Literal("debugging"),
  t.Literal("cli"),
  t.Literal("deploy"),
  t.Literal("cloudflare"),
  t.Literal("ui"),
  t.Literal("frontend"),
  t.Literal("poster"),
  t.Literal("image"),
  t.Literal("video"),
  t.Literal("product-photo"),
  t.Literal("storyboard"),
  t.Literal("documents"),
  t.Literal("slides"),
  t.Literal("pdf"),
  t.Literal("spreadsheet"),
  t.Literal("pricing"),
  t.Literal("api"),
  t.Literal("notion"),
  t.Literal("research"),
  t.Literal("knowledge-base"),
  t.Literal("mcp"),
  t.Literal("skill-authoring"),
  t.Literal("evals"),
]);
export type SkillTag = Static<typeof SKILL_TAGS>;

export const MAX_SKILL_TAGS = 5;
/** The day every entry below was last read at its pinned ref. */
export const SKILLS_VERIFIED_AT = "2026-11-30";

export type SkillEntry = {
  slug: string;
  title: SkillText;
  /** One sentence, written here. Never an upstream description. */
  summary: SkillText;
  useCases: SkillTextList;
  notFor: SkillTextList;
  /** Three short steps of one example task, written here. */
  workflow: SkillTextList;
  category: SkillCategoryId;
  tags: readonly SkillTag[];
  author: { name: string; url: string };
  /** `https://github.com/<owner>/<repo>`, nothing after the repository. */
  sourceRepo: string;
  /** Skill directory, relative to the repository root. */
  sourcePath: string;
  /** A full commit SHA, or a branch name for skills kept in our own repo. */
  pinnedRef: string;
  license: { spdx: SkillLicenseId; url: string };
  permissions: readonly SkillPermission[];
  clients: Record<SkillClientId, SkillClientSupport>;
  verificationStatus: SkillVerificationStatus;
  verifiedAt: string;
  relatedMcpSlugs: readonly string[];
  uninstallNote: SkillText;
};

// ---------------------------------------------------------------------------
// Sources. One pinned commit per third-party repository, read on
// SKILLS_VERIFIED_AT. Bumping a SHA means re-reading the skill directory and
// its licence file at the new commit.

const ANTHROPIC = {
  author: { name: "Anthropic", url: "https://github.com/anthropics" },
  sourceRepo: "https://github.com/anthropics/skills",
  pinnedRef: "e4bb5d960d87126ff3b3a8af1a104b7db67560ba",
} as const;

const OPENAI_PLUGINS = {
  sourceRepo: "https://github.com/openai/plugins",
  pinnedRef: "981b02c0c44058b595f3b4180002c3ae3c806d40",
} as const;

const SUPERPOWERS = {
  author: { name: "Jesse Vincent", url: "https://github.com/obra" },
  sourceRepo: "https://github.com/obra/superpowers",
  pinnedRef: "22f0b463e7a5e579904dd6211a520321035526f7",
} as const;

/**
 * Our own skills live in this repository under `skills/`. They are pinned
 * to the default branch: a commit SHA cannot name the commit that adds it,
 * and a squash merge would orphan one taken from a feature branch.
 */
const WANMO = {
  author: { name: "MoleAPI", url: "https://github.com/MoleAPI" },
  sourceRepo: "https://github.com/MoleAPI/wanmo",
  pinnedRef: "dev",
  license: {
    spdx: "AGPL-3.0",
    url: "https://github.com/MoleAPI/wanmo/blob/dev/LICENSE",
  },
} as const;

function licenseAt(
  source: { sourceRepo: string; pinnedRef: string },
  spdx: SkillLicenseId,
  file: string,
): SkillEntry["license"] {
  return { spdx, url: `${source.sourceRepo}/blob/${source.pinnedRef}/${file}` };
}

// ---------------------------------------------------------------------------
// Client support. Only two statements are made anywhere in this file, and
// both describe a reading of the source, not an install.

const NOT_RUN: SkillText = {
  en: "Wanmo has not run this skill in this client. Follow the client's current skill documentation.",
  "zh-CN":
    "Wanmo 尚未在此客户端运行过该 Skill，请以客户端当前的 Skill 文档为准。",
};

const UNVERIFIED: SkillClientSupport = {
  status: "unverified",
  scope: "unspecified",
  notes: NOT_RUN,
};

const AGENT_SKILL_FORMAT: SkillClientSupport = {
  status: "reviewed",
  scope: "project",
  notes: {
    en: "The source is a SKILL.md folder, the format Claude Code documents for skills. Read at the pinned commit; the install itself was not run by Wanmo.",
    "zh-CN":
      "来源是 SKILL.md 目录，即 Claude Code 文档约定的 Skill 格式。已在固定提交核对内容，Wanmo 未实际执行安装。",
  },
};

const CODEX_PLUGIN_REPO: SkillClientSupport = {
  status: "reviewed",
  scope: "unspecified",
  notes: {
    en: "Published in OpenAI's plugin repository for Codex, inside a plugin folder. Read at the pinned commit; the install itself was not run by Wanmo.",
    "zh-CN":
      "发布在 OpenAI 面向 Codex 的插件仓库中，位于插件目录内。已在固定提交核对内容，Wanmo 未实际执行安装。",
  },
};

function clients(
  reviewed: Partial<Record<SkillClientId, SkillClientSupport>> = {},
): SkillEntry["clients"] {
  return {
    "claude-code": UNVERIFIED,
    codex: UNVERIFIED,
    cursor: UNVERIFIED,
    dsh: UNVERIFIED,
    workbuddy: UNVERIFIED,
    ...reviewed,
  };
}

const CLAUDE_CODE_REVIEWED = clients({ "claude-code": AGENT_SKILL_FORMAT });
const CODEX_REVIEWED = clients({ codex: CODEX_PLUGIN_REPO });

// ---------------------------------------------------------------------------
// Uninstall notes. A skill is a folder: removing it is the uninstall. What
// the folder cannot take with it is said per kind.

const UNINSTALL_FOLDER: SkillText = {
  en: "Delete the skill folder from the place your client installed it. It keeps no state elsewhere.",
  "zh-CN": "从客户端安装的位置删除该 Skill 目录即可，它不在其他位置保留状态。",
};

const UNINSTALL_OUTPUT: SkillText = {
  en: "Delete the skill folder. Files it produced in your project stay until you remove them, and so do tools it asked you to install.",
  "zh-CN":
    "删除该 Skill 目录。它在项目里生成的文件，以及安装过的依赖工具会保留，需要你自行清理。",
};

const UNINSTALL_NOTION: SkillText = {
  en: "Delete the skill folder. Pages it created in Notion stay; disconnect the Notion connector in your client separately.",
  "zh-CN":
    "删除该 Skill 目录。它在 Notion 中创建的页面会保留；Notion 连接需要在客户端里另行断开。",
};

const UNINSTALL_WANMO_PAID: SkillText = {
  en: "Delete the skill folder. Generated media stays in your Wanmo account; revoke the API key on the tokens page if nothing else uses it.",
  "zh-CN":
    "删除该 Skill 目录。已生成的媒体保留在你的 Wanmo 账户中；若密钥不再使用，请在令牌页撤销。",
};

// ---------------------------------------------------------------------------

export const SKILLS: readonly SkillEntry[] = [
  // --- development ---------------------------------------------------------
  {
    slug: "webapp-testing",
    title: { en: "Web App Testing", "zh-CN": "Web 应用测试" },
    summary: {
      en: "Drives a locally running web app with Playwright scripts to check UI behaviour, take screenshots and read browser logs.",
      "zh-CN":
        "用 Playwright 脚本操作本地运行的 Web 应用，验证界面行为、截取页面并读取浏览器日志，适合改动后的回归检查。",
    },
    useCases: {
      en: [
        "Check a form or flow after a frontend change",
        "Capture screenshots of a local build",
        "Read console errors while reproducing a bug",
      ],
      "zh-CN": [
        "前端改动后验证表单或流程",
        "给本地构建截图留档",
        "复现问题时读取控制台报错",
      ],
    },
    notFor: {
      en: ["Load or performance testing", "Sites you do not operate"],
      "zh-CN": ["压测或性能测试", "非自有站点"],
    },
    workflow: {
      en: [
        "Start the dev server through the helper script",
        "Run a Playwright script against localhost",
        "Report screenshots and console output",
      ],
      "zh-CN": [
        "用辅助脚本启动开发服务",
        "对 localhost 运行 Playwright 脚本",
        "汇报截图与控制台输出",
      ],
    },
    category: "development",
    tags: ["testing", "browser", "frontend"],
    ...ANTHROPIC,
    sourcePath: "skills/webapp-testing",
    license: licenseAt(
      ANTHROPIC,
      "Apache-2.0",
      "skills/webapp-testing/LICENSE.txt",
    ),
    permissions: ["shell", "filesystem-read", "filesystem-write"],
    clients: CLAUDE_CODE_REVIEWED,
    verificationStatus: "source-official",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: [],
    uninstallNote: UNINSTALL_OUTPUT,
  },
  {
    slug: "systematic-debugging",
    title: { en: "Systematic Debugging", "zh-CN": "系统化调试" },
    summary: {
      en: "A four-phase debugging routine that makes the agent find the root cause before it proposes any fix.",
      "zh-CN":
        "四阶段调试流程：先调查根因、比对正常与异常的差异，再提出假设并验证，最后才动手修复，避免凭猜测改代码。",
    },
    useCases: {
      en: [
        "A test fails and the cause is unclear",
        "A fix was tried and the bug came back",
        "Behaviour differs between two environments",
      ],
      "zh-CN": [
        "测试失败但原因不明",
        "修过一次问题又复现",
        "两个环境表现不一致",
      ],
    },
    notFor: {
      en: ["Typos with an obvious cause", "Writing new features"],
      "zh-CN": ["原因一目了然的笔误", "编写新功能"],
    },
    workflow: {
      en: [
        "Reproduce and read the full error",
        "Trace the failing value back to its origin",
        "Test one hypothesis, then fix the cause",
      ],
      "zh-CN": [
        "复现并读完整报错",
        "把异常值追溯到来源",
        "验证单一假设后修复根因",
      ],
    },
    category: "development",
    tags: ["debugging", "testing"],
    ...SUPERPOWERS,
    sourcePath: "skills/systematic-debugging",
    license: licenseAt(SUPERPOWERS, "MIT", "LICENSE"),
    permissions: ["shell", "filesystem-read"],
    clients: CLAUDE_CODE_REVIEWED,
    verificationStatus: "source-official",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: [],
    uninstallNote: UNINSTALL_FOLDER,
  },
  {
    slug: "cloudflare-wrangler",
    title: {
      en: "Cloudflare Wrangler CLI",
      "zh-CN": "Cloudflare Wrangler 命令行",
    },
    summary: {
      en: "Reference for the Wrangler CLI: develop, deploy and manage Cloudflare Workers and their storage, checking current docs first.",
      "zh-CN":
        "Wrangler 命令行参考：开发、部署并管理 Cloudflare Workers 及其存储资源，执行前先查阅当前官方文档而不是凭记忆。",
    },
    useCases: {
      en: [
        "Set up and deploy a Worker",
        "Create KV, R2 or D1 bindings",
        "Check a wrangler config before a release",
      ],
      "zh-CN": [
        "初始化并部署 Worker",
        "创建 KV、R2 或 D1 绑定",
        "发布前检查 wrangler 配置",
      ],
    },
    notFor: {
      en: ["Other cloud platforms", "Deploys you have not approved"],
      "zh-CN": ["其他云平台", "未经你确认的部署"],
    },
    workflow: {
      en: [
        "Verify the installed Wrangler version",
        "Look up the command in current docs",
        "Run it and report the result",
      ],
      "zh-CN": [
        "确认已安装的 Wrangler 版本",
        "在当前文档中查证命令",
        "执行并汇报结果",
      ],
    },
    category: "development",
    tags: ["cli", "deploy", "cloudflare"],
    author: { name: "Cloudflare", url: "https://github.com/cloudflare" },
    ...OPENAI_PLUGINS,
    sourcePath: "plugins/cloudflare/skills/wrangler",
    // The skill directory ships its own Apache-2.0 text; the plugin manifest
    // above it says MIT. The directory's own file is the one recorded.
    license: licenseAt(
      OPENAI_PLUGINS,
      "Apache-2.0",
      "plugins/cloudflare/skills/wrangler/LICENSE.txt",
    ),
    permissions: ["shell", "network", "filesystem-write"],
    clients: CODEX_REVIEWED,
    verificationStatus: "open-source-reviewed",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: [],
    uninstallNote: UNINSTALL_OUTPUT,
  },

  // --- design --------------------------------------------------------------
  {
    slug: "frontend-design",
    title: { en: "Frontend Design", "zh-CN": "前端界面设计" },
    summary: {
      en: "Design guidance for building or reshaping a UI: a clear aesthetic direction, deliberate typography, no template look.",
      "zh-CN":
        "构建或重塑界面时的设计指引：先定明确的视觉方向，再认真选择字体与版式，避免千篇一律的模板感。",
    },
    useCases: {
      en: [
        "Start a landing page with a point of view",
        "Rework a UI that looks generic",
        "Choose type and colour for a component set",
      ],
      "zh-CN": [
        "带着明确风格起一个落地页",
        "改造看起来很模板的界面",
        "为组件库选定字体与配色",
      ],
    },
    notFor: {
      en: ["Backend or data work", "Pixel-exact copies of an existing site"],
      "zh-CN": ["后端或数据任务", "逐像素复刻现有站点"],
    },
    workflow: {
      en: [
        "State the audience and the tone",
        "Commit to one visual direction",
        "Build the UI and review it against that direction",
      ],
      "zh-CN": ["说明受众与调性", "确定一个视觉方向", "实现界面并对照方向复查"],
    },
    category: "design",
    tags: ["ui", "frontend"],
    ...ANTHROPIC,
    sourcePath: "skills/frontend-design",
    license: licenseAt(
      ANTHROPIC,
      "Apache-2.0",
      "skills/frontend-design/LICENSE.txt",
    ),
    permissions: ["filesystem-write"],
    clients: CLAUDE_CODE_REVIEWED,
    verificationStatus: "source-official",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: [],
    uninstallNote: UNINSTALL_FOLDER,
  },
  {
    slug: "canvas-design",
    title: { en: "Canvas Design", "zh-CN": "画布视觉设计" },
    summary: {
      en: "Makes a static visual piece as PNG or PDF: writes a short design philosophy first, then renders an original composition from it.",
      "zh-CN":
        "生成 PNG 或 PDF 的静态视觉作品：先写一段设计理念，再据此渲染原创构图，适合海报与封面类需求。",
    },
    useCases: {
      en: [
        "An event poster",
        "A cover image for a report",
        "An abstract piece in a set style",
      ],
      "zh-CN": ["活动海报", "报告封面图", "指定风格的抽象作品"],
    },
    notFor: {
      en: ["Imitating a living artist's work", "Photo editing or retouching"],
      "zh-CN": ["模仿在世艺术家的作品", "照片编辑或修图"],
    },
    workflow: {
      en: [
        "Write the design philosophy",
        "Render the composition to PNG or PDF",
        "Refine spacing and type in a second pass",
      ],
      "zh-CN": [
        "写下设计理念",
        "把构图渲染为 PNG 或 PDF",
        "第二轮打磨留白与字体",
      ],
    },
    category: "design",
    tags: ["poster", "image"],
    ...ANTHROPIC,
    sourcePath: "skills/canvas-design",
    license: licenseAt(
      ANTHROPIC,
      "Apache-2.0",
      "skills/canvas-design/LICENSE.txt",
    ),
    permissions: ["filesystem-read", "filesystem-write", "shell"],
    clients: CLAUDE_CODE_REVIEWED,
    verificationStatus: "source-official",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: [],
    uninstallNote: UNINSTALL_OUTPUT,
  },

  // --- commerce ------------------------------------------------------------
  {
    slug: "wanmo-product-photo-workflow",
    title: {
      en: "Wanmo Product Photo Workflow",
      "zh-CN": "Wanmo 商品图工作流",
    },
    summary: {
      en: "Plans white-background, lifestyle and hand-held product shots and runs them on the Wanmo image API, one priced step at a time.",
      "zh-CN":
        "规划白底图、场景图与手持图，并通过 Wanmo 图像接口逐张生成；每次付费调用前先报出当前价格并等待你确认。",
    },
    useCases: {
      en: [
        "A 1:1 white-background main image",
        "A lifestyle scene around your own product",
        "Three channel variants with one budget",
      ],
      "zh-CN": [
        "1:1 白底主图",
        "围绕自有商品的场景图",
        "一份预算下的三张渠道图",
      ],
    },
    notFor: {
      en: [
        "Products or likenesses you have no rights to",
        "Health or safety claims on packaging",
      ],
      "zh-CN": ["无权使用的商品或肖像", "包装上的功效或安全声明"],
    },
    workflow: {
      en: [
        "Confirm the brief and what must not change",
        "Approve the shot plan and its total price",
        "Generate one image, review, then the next",
      ],
      "zh-CN": [
        "确认需求与不可改动项",
        "确认拍摄清单与总价",
        "生成一张、检查后再生成下一张",
      ],
    },
    category: "commerce",
    tags: ["product-photo", "image", "api"],
    ...WANMO,
    sourcePath: "skills/wanmo-product-photo-workflow",
    permissions: ["network", "paid-generation"],
    clients: clients(),
    verificationStatus: "client-unverified",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: ["wanmo"],
    uninstallNote: UNINSTALL_WANMO_PAID,
  },
  {
    slug: "wanmo-short-video-storyboard",
    title: { en: "Wanmo Short Video Storyboard", "zh-CN": "Wanmo 短视频分镜" },
    summary: {
      en: "Turns a brief into a shot list and submits each approved shot as an async task on the Wanmo video API.",
      "zh-CN":
        "把需求拆成逐镜头分镜表，并将你确认的镜头作为异步任务提交到 Wanmo 视频接口；先看方案与价格，再决定是否生成。",
    },
    useCases: {
      en: [
        "A vertical product teaser in six shots or fewer",
        "A storyboard table before any spend",
        "Image-to-video from your own product photo",
      ],
      "zh-CN": [
        "六个镜头以内的竖屏商品短片",
        "花钱之前先出分镜表",
        "用自有商品图做图生视频",
      ],
    },
    notFor: {
      en: [
        "Imitating a real person",
        "Long-form video or editing existing footage",
      ],
      "zh-CN": ["模仿真实人物", "长视频或剪辑现有素材"],
    },
    workflow: {
      en: [
        "Write the shot table and get edits",
        "Quote each shot in the catalog's own unit",
        "Submit one shot, poll the task, review",
      ],
      "zh-CN": [
        "写出分镜表并收集修改",
        "按目录计价单位逐镜头报价",
        "提交一个镜头、轮询任务、检查",
      ],
    },
    category: "commerce",
    tags: ["storyboard", "video", "api"],
    ...WANMO,
    sourcePath: "skills/wanmo-short-video-storyboard",
    permissions: ["network", "paid-generation"],
    clients: clients(),
    verificationStatus: "client-unverified",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: ["wanmo"],
    uninstallNote: UNINSTALL_WANMO_PAID,
  },

  // --- office --------------------------------------------------------------
  {
    slug: "docx",
    title: { en: "Word Documents (DOCX)", "zh-CN": "Word 文档（DOCX）" },
    summary: {
      en: "Creates, reads and edits Word files: headings, tables, images, tracked changes and comments, through bundled scripts.",
      "zh-CN":
        "创建、读取并编辑 Word 文件：标题、表格、图片、修订与批注都可处理，依靠随 Skill 附带的脚本完成。",
    },
    useCases: {
      en: [
        "Draft a report or memo as a .docx",
        "Apply edits as tracked changes",
        "Pull text out of an existing document",
      ],
      "zh-CN": [
        "把报告或备忘录写成 .docx",
        "以修订模式落实修改",
        "从现有文档中提取文字",
      ],
    },
    notFor: {
      en: ["Spreadsheets or slides", "Scanned documents that need OCR"],
      "zh-CN": ["表格或幻灯片", "需要 OCR 的扫描件"],
    },
    workflow: {
      en: [
        "Read the source document or outline",
        "Build or edit the file with the scripts",
        "Re-open the result to verify it",
      ],
      "zh-CN": [
        "读取原文档或提纲",
        "用脚本生成或修改文件",
        "重新打开结果进行核对",
      ],
    },
    category: "office",
    tags: ["documents"],
    ...ANTHROPIC,
    sourcePath: "skills/docx",
    license: licenseAt(ANTHROPIC, "Apache-2.0", "skills/docx/LICENSE.txt"),
    permissions: ["shell", "filesystem-read", "filesystem-write"],
    clients: CLAUDE_CODE_REVIEWED,
    verificationStatus: "source-official",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: [],
    uninstallNote: UNINSTALL_OUTPUT,
  },
  {
    slug: "pptx",
    title: { en: "Slide Decks (PPTX)", "zh-CN": "幻灯片（PPTX）" },
    summary: {
      en: "Builds and edits PowerPoint decks, reads text out of them, and works with templates, layouts and speaker notes.",
      "zh-CN":
        "生成并编辑 PowerPoint 演示文稿，可提取其中文字，也能处理模板、版式与演讲者备注，适合汇报类材料。",
    },
    useCases: {
      en: [
        "Turn an outline into a deck",
        "Update numbers in an existing presentation",
        "Extract slide text for a summary",
      ],
      "zh-CN": [
        "把提纲做成演示文稿",
        "更新现有演示里的数字",
        "提取幻灯片文字用于摘要",
      ],
    },
    notFor: {
      en: ["Video or animation editing", "Decks you may not modify"],
      "zh-CN": ["视频或动画剪辑", "无权修改的演示文稿"],
    },
    workflow: {
      en: [
        "Read the template or outline",
        "Generate or edit slides with the scripts",
        "Render and check every slide",
      ],
      "zh-CN": ["读取模板或提纲", "用脚本生成或修改页面", "渲染后逐页检查"],
    },
    category: "office",
    tags: ["slides", "documents"],
    ...ANTHROPIC,
    sourcePath: "skills/pptx",
    license: licenseAt(ANTHROPIC, "Apache-2.0", "skills/pptx/LICENSE.txt"),
    permissions: ["shell", "filesystem-read", "filesystem-write"],
    clients: CLAUDE_CODE_REVIEWED,
    verificationStatus: "source-official",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: [],
    uninstallNote: UNINSTALL_OUTPUT,
  },
  {
    slug: "pdf",
    title: { en: "PDF Processing", "zh-CN": "PDF 处理" },
    summary: {
      en: "Reads text and tables from PDFs, merges and splits files, fills forms, and makes scanned pages searchable with OCR.",
      "zh-CN":
        "读取 PDF 中的文字与表格，合并或拆分文件，填写表单，并可对扫描页做 OCR 使其可检索。",
    },
    useCases: {
      en: [
        "Extract a table from a report",
        "Merge several files into one",
        "Fill a PDF form from structured data",
      ],
      "zh-CN": [
        "从报告中提取表格",
        "把多个文件合并为一个",
        "用结构化数据填写 PDF 表单",
      ],
    },
    notFor: {
      en: [
        "Removing protection you are not entitled to remove",
        "Editing Word or slide files",
      ],
      "zh-CN": ["解除你无权解除的保护", "编辑 Word 或幻灯片文件"],
    },
    workflow: {
      en: [
        "Inspect the file and its pages",
        "Run the matching script",
        "Check the output file page by page",
      ],
      "zh-CN": ["查看文件与页面结构", "运行对应的脚本", "逐页核对输出文件"],
    },
    category: "office",
    tags: ["pdf", "documents"],
    ...ANTHROPIC,
    sourcePath: "skills/pdf",
    license: licenseAt(ANTHROPIC, "Apache-2.0", "skills/pdf/LICENSE.txt"),
    permissions: ["shell", "filesystem-read", "filesystem-write"],
    clients: CLAUDE_CODE_REVIEWED,
    verificationStatus: "source-official",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: [],
    uninstallNote: UNINSTALL_OUTPUT,
  },

  // --- data ----------------------------------------------------------------
  {
    slug: "xlsx",
    title: { en: "Spreadsheets (XLSX)", "zh-CN": "电子表格（XLSX）" },
    summary: {
      en: "Opens, cleans and builds spreadsheets and CSV files, writes formulas and charts, then recalculates to check the values.",
      "zh-CN":
        "打开、清洗并生成电子表格与 CSV 文件，可编写公式和图表，并在完成后重新计算以核对数值。",
    },
    useCases: {
      en: [
        "Clean a messy CSV export",
        "Add formulas and a chart to a sheet",
        "Convert between tabular formats",
      ],
      "zh-CN": [
        "清洗杂乱的 CSV 导出",
        "为表格添加公式与图表",
        "在表格格式之间转换",
      ],
    },
    notFor: {
      en: ["Databases or live dashboards", "Macros you have not reviewed"],
      "zh-CN": ["数据库或实时看板", "未经审阅的宏"],
    },
    workflow: {
      en: [
        "Load the file and profile the columns",
        "Apply the edits or formulas",
        "Recalculate and report what could not be computed",
      ],
      "zh-CN": [
        "加载文件并查看各列",
        "落实修改或公式",
        "重新计算并说明无法计算的部分",
      ],
    },
    category: "data",
    tags: ["spreadsheet", "documents"],
    ...ANTHROPIC,
    sourcePath: "skills/xlsx",
    license: licenseAt(ANTHROPIC, "Apache-2.0", "skills/xlsx/LICENSE.txt"),
    permissions: ["shell", "filesystem-read", "filesystem-write"],
    clients: CLAUDE_CODE_REVIEWED,
    verificationStatus: "source-official",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: [],
    uninstallNote: UNINSTALL_OUTPUT,
  },
  {
    slug: "wanmo-multi-model-pricing-audit",
    title: {
      en: "Wanmo Multi-Model Pricing Audit",
      "zh-CN": "Wanmo 多模型价格核算",
    },
    summary: {
      en: "Compares the public Wanmo prices of candidate models for your workload and shows the arithmetic. Read-only, spends nothing.",
      "zh-CN":
        "按你的实际用量比较多个候选模型在 Wanmo 的公开价格，并列出计算过程；全程只读，不发起任何付费调用。",
    },
    useCases: {
      en: [
        "Choose between models on cost",
        "Estimate a 30-day bill from request volume",
        "Check an integration's current model choice",
      ],
      "zh-CN": [
        "按成本在模型间做选择",
        "按请求量估算 30 天费用",
        "复核现有接入的模型选择",
      ],
    },
    notFor: {
      en: ["Quality or latency ranking", "Reading your bill or balance"],
      "zh-CN": ["质量或延迟排名", "读取你的账单或余额"],
    },
    workflow: {
      en: [
        "Describe the workload in numbers",
        "Read each price with its unit from the live list",
        "Get one table with formulas and assumptions",
      ],
      "zh-CN": [
        "用数字描述用量",
        "从实时列表读取带单位的价格",
        "得到一张含公式与假设的表",
      ],
    },
    category: "data",
    tags: ["pricing", "api"],
    ...WANMO,
    sourcePath: "skills/wanmo-multi-model-pricing-audit",
    permissions: ["network"],
    clients: clients(),
    verificationStatus: "client-unverified",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: ["wanmo"],
    uninstallNote: UNINSTALL_FOLDER,
  },

  // --- research ------------------------------------------------------------
  {
    slug: "notion-research-documentation",
    title: {
      en: "Notion Research & Documentation",
      "zh-CN": "Notion 调研与成文",
    },
    summary: {
      en: "Gathers material from several Notion pages and writes a cited brief, comparison or report back into the workspace.",
      "zh-CN":
        "从多个 Notion 页面收集资料，整理成带引用的简报、对比或报告，并写回你的工作区，需要先连接 Notion。",
    },
    useCases: {
      en: [
        "A brief from scattered project pages",
        "A comparison with sources cited",
        "Updating an existing report in place",
      ],
      "zh-CN": [
        "把分散的项目页面汇成简报",
        "带来源引用的对比文档",
        "就地更新已有报告",
      ],
    },
    notFor: {
      en: ["Web research outside Notion", "Workspaces you cannot access"],
      "zh-CN": ["Notion 之外的网络调研", "你无权访问的工作区"],
    },
    workflow: {
      en: [
        "Search and fetch the relevant pages",
        "Pick a format and synthesise with citations",
        "Create the document in Notion",
      ],
      "zh-CN": [
        "检索并读取相关页面",
        "选定格式并带引用地综合",
        "在 Notion 中创建文档",
      ],
    },
    category: "research",
    tags: ["notion", "research", "documents"],
    author: { name: "Notion Labs, Inc.", url: "https://github.com/makenotion" },
    ...OPENAI_PLUGINS,
    sourcePath: "plugins/notion/skills/notion-research-documentation",
    license: licenseAt(
      OPENAI_PLUGINS,
      "MIT",
      "plugins/notion/skills/notion-research-documentation/LICENSE.txt",
    ),
    permissions: ["network"],
    clients: CODEX_REVIEWED,
    verificationStatus: "open-source-reviewed",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: [],
    uninstallNote: UNINSTALL_NOTION,
  },
  {
    slug: "notion-knowledge-capture",
    title: { en: "Notion Knowledge Capture", "zh-CN": "Notion 知识沉淀" },
    summary: {
      en: "Turns a conversation or notes into a structured Notion page: a decision record, how-to or FAQ, linked to related pages.",
      "zh-CN":
        "把一段对话或笔记整理成结构化的 Notion 页面，如决策记录、操作指南或常见问题，并链接到相关页面。",
    },
    useCases: {
      en: [
        "Record a decision after a discussion",
        "Write a how-to from a solved problem",
        "Add an FAQ entry to a team wiki",
      ],
      "zh-CN": [
        "讨论后记录决策",
        "把已解决的问题写成操作指南",
        "给团队知识库补一条常见问题",
      ],
    },
    notFor: {
      en: [
        "Content with secrets or credentials",
        "Bulk imports from other tools",
      ],
      "zh-CN": ["含密钥或凭证的内容", "从其他工具批量导入"],
    },
    workflow: {
      en: [
        "Extract the facts worth keeping",
        "Find the existing pages to link or update",
        "Create the page under the right parent",
      ],
      "zh-CN": [
        "提炼值得保留的事实",
        "找到需要链接或更新的现有页面",
        "在合适的父级下创建页面",
      ],
    },
    category: "research",
    tags: ["notion", "knowledge-base", "documents"],
    author: { name: "Notion Labs, Inc.", url: "https://github.com/makenotion" },
    ...OPENAI_PLUGINS,
    sourcePath: "plugins/notion/skills/notion-knowledge-capture",
    license: licenseAt(
      OPENAI_PLUGINS,
      "MIT",
      "plugins/notion/skills/notion-knowledge-capture/LICENSE.txt",
    ),
    permissions: ["network"],
    clients: CODEX_REVIEWED,
    verificationStatus: "open-source-reviewed",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: [],
    uninstallNote: UNINSTALL_NOTION,
  },

  // --- automation ----------------------------------------------------------
  {
    slug: "mcp-builder",
    title: { en: "MCP Server Builder", "zh-CN": "MCP 服务构建指南" },
    summary: {
      en: "A guide for building an MCP server in TypeScript or Python: plan the tools, implement them, then evaluate with real questions.",
      "zh-CN":
        "用 TypeScript 或 Python 构建 MCP 服务的指南：先规划工具，再实现，最后用真实问题评测工具是否好用。",
    },
    useCases: {
      en: [
        "Wrap an internal API as MCP tools",
        "Review tool names and schemas before release",
        "Write evaluation questions for a server",
      ],
      "zh-CN": [
        "把内部接口封装为 MCP 工具",
        "发布前复查工具命名与参数定义",
        "为服务编写评测问题",
      ],
    },
    notFor: {
      en: [
        "Installing an existing MCP server",
        "APIs you have no credentials for",
      ],
      "zh-CN": ["安装现成的 MCP 服务", "没有凭证的接口"],
    },
    workflow: {
      en: [
        "Study the target API and the MCP docs",
        "Implement tools with clear inputs and errors",
        "Run the evaluation questions",
      ],
      "zh-CN": [
        "研究目标接口与 MCP 文档",
        "实现输入与报错都清晰的工具",
        "运行评测问题",
      ],
    },
    category: "automation",
    tags: ["mcp", "api"],
    ...ANTHROPIC,
    sourcePath: "skills/mcp-builder",
    license: licenseAt(
      ANTHROPIC,
      "Apache-2.0",
      "skills/mcp-builder/LICENSE.txt",
    ),
    permissions: ["network", "shell", "filesystem-write"],
    clients: CLAUDE_CODE_REVIEWED,
    verificationStatus: "source-official",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: [],
    uninstallNote: UNINSTALL_OUTPUT,
  },
  {
    slug: "skill-creator",
    title: { en: "Skill Creator", "zh-CN": "Skill 编写助手" },
    summary: {
      en: "Writes a new skill or improves an existing one, then runs evals to measure whether it triggers and performs as intended.",
      "zh-CN":
        "编写新的 Skill 或改进现有 Skill，并通过评测衡量它是否在该触发时触发、表现是否符合预期。",
    },
    useCases: {
      en: [
        "Package a repeated workflow as a skill",
        "Tune a description that triggers too rarely",
        "Compare two versions of a skill",
      ],
      "zh-CN": [
        "把重复的流程封装成 Skill",
        "调整触发率偏低的描述",
        "对比 Skill 的两个版本",
      ],
    },
    notFor: {
      en: ["One-off tasks", "Skills that would hold secrets"],
      "zh-CN": ["一次性任务", "需要内置密钥的 Skill"],
    },
    workflow: {
      en: [
        "Describe the task and its triggers",
        "Draft SKILL.md and supporting files",
        "Run evals and revise from the results",
      ],
      "zh-CN": [
        "描述任务与触发场景",
        "起草 SKILL.md 与配套文件",
        "运行评测并据结果修改",
      ],
    },
    category: "automation",
    tags: ["skill-authoring", "evals"],
    ...ANTHROPIC,
    sourcePath: "skills/skill-creator",
    license: licenseAt(
      ANTHROPIC,
      "Apache-2.0",
      "skills/skill-creator/LICENSE.txt",
    ),
    permissions: ["shell", "filesystem-read", "filesystem-write"],
    clients: CLAUDE_CODE_REVIEWED,
    verificationStatus: "source-official",
    verifiedAt: SKILLS_VERIFIED_AT,
    relatedMcpSlugs: [],
    uninstallNote: UNINSTALL_OUTPUT,
  },
];

export const SKILL_SLUGS: readonly string[] = SKILLS.map((skill) => skill.slug);

export function getSkill(slug: string): SkillEntry | undefined {
  return SKILLS.find((skill) => skill.slug === slug);
}

export function getSkillCategory(id: SkillCategoryId): SkillCategory {
  return SKILL_CATEGORIES.find((category) => category.id === id)!;
}

/** `owner` of a `https://github.com/<owner>/...` URL, lower-cased. */
function githubOwner(url: string): string | undefined {
  return /^https:\/\/github\.com\/([^/]+)/.exec(url)?.[1]?.toLowerCase();
}

/** The one rule behind the verification badge. */
export function deriveVerificationStatus(
  skill: Pick<SkillEntry, "author" | "sourceRepo" | "clients">,
): SkillVerificationStatus {
  const reviewed = Object.values(skill.clients).some(
    (client) => client.status === "reviewed",
  );
  if (!reviewed) return "client-unverified";
  return githubOwner(skill.author.url) === githubOwner(skill.sourceRepo)
    ? "source-official"
    : "open-source-reviewed";
}

/**
 * MCP pages a skill may link to: the official server (/mcp/wanmo) and every
 * third-party entry of the MCP registry (/mcp/[slug]). The detail page
 * links only a `relatedMcpSlugs` value listed here, so no page ever points
 * at a route that does not exist.
 */
export const LIVE_MCP_SLUGS: readonly string[] = [WANMO_MCP_SLUG, ...MCP_SLUGS];

/** Other skills of the same category, registry order, without the skill itself. */
export function relatedSkills(skill: SkillEntry, limit = 3): SkillEntry[] {
  return SKILLS.filter(
    (other) => other.category === skill.category && other.slug !== skill.slug,
  ).slice(0, limit);
}
