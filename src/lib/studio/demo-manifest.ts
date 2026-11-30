import type { ModelCoverSlug } from "@/lib/api/multimodal-cover";
import { COVER_HEIGHT, COVER_WIDTH } from "@/lib/api/multimodal-cover";
import type { IconName } from "@/lib/config/icon-map";
import { t, type Static } from "elysia";

/**
 * Versioned demo manifest for /ai-image, /ai-video and /create (Wave-3B A1).
 *
 * Honesty rules this file exists to enforce:
 * - no price lives here: cards read the live public catalog by `modelId`;
 * - a prompt reaches /create only through `template` + `v`, looked up here.
 *   A URL never carries a prompt, a private asset URL or a key;
 * - until `NEXT_PUBLIC_DEMO_CDN_ORIGIN` is set, a card shows the MODEL'S OWN
 *   cover art from public/images/models/ and says so. The cover is not a
 *   generated result and is never labelled as one.
 */

/** The two languages with real copy (BILINGUAL_SEO_LOCALES). */
export type StudioLocale = "en" | "zh-CN";
export type StudioText = Record<StudioLocale, string>;

export function studioLocale(locale: string): StudioLocale {
  return locale === "zh-CN" ? "zh-CN" : "en";
}

export const STUDIO_MEDIA_TYPES = t.Union([
  t.Literal("image"),
  t.Literal("video"),
]);
export type StudioMediaType = Static<typeof STUDIO_MEDIA_TYPES>;

export const STUDIO_MODES = t.Union([
  t.Literal("text-to-image"),
  t.Literal("image-to-image"),
  t.Literal("text-to-video"),
  t.Literal("image-to-video"),
]);
export type StudioMode = Static<typeof STUDIO_MODES>;

export const DEMO_SCENE_IDS = t.Union([
  t.Literal("ecommerce"),
  t.Literal("poster"),
  t.Literal("portrait"),
  t.Literal("ui-concept"),
  t.Literal("storyboard"),
  t.Literal("social-video"),
]);
export type DemoSceneId = Static<typeof DEMO_SCENE_IDS>;

export type DemoScene = { id: DemoSceneId; icon: IconName; label: StudioText };

/** The six fixed scene filters, in display order. */
export const DEMO_SCENES: readonly DemoScene[] = [
  {
    id: "ecommerce",
    icon: "tag",
    label: { en: "E-commerce", "zh-CN": "电商产品" },
  },
  {
    id: "poster",
    icon: "paintbrush",
    label: { en: "Poster", "zh-CN": "海报设计" },
  },
  {
    id: "portrait",
    icon: "user",
    label: { en: "Portrait", "zh-CN": "人物写真" },
  },
  {
    id: "ui-concept",
    icon: "layout-grid",
    label: { en: "UI concept", "zh-CN": "UI 概念" },
  },
  {
    id: "storyboard",
    icon: "grid-3x3",
    label: { en: "Storyboard", "zh-CN": "影视分镜" },
  },
  {
    id: "social-video",
    icon: "play",
    label: { en: "Social video", "zh-CN": "社媒短视频" },
  },
];

export type DemoParams = {
  aspectRatio: string;
  /** "1024px" (image long edge) or "720p" / "1080p" (video). */
  resolution?: string;
  durationSeconds?: number;
};

export type StudioDemo = {
  id: string;
  /** Bumped whenever prompt, model, mode or params change. */
  version: number;
  mediaType: StudioMediaType;
  scene: DemoSceneId;
  title: StudioText;
  /** Describes the CDN asset. The local fallback carries its own cover alt. */
  alt: StudioText;
  /** Public catalog model id. Price and availability are read live. */
  modelId: string;
  mode: StudioMode;
  prompt: StudioText;
  params: DemoParams;
  /** The model's own cover pair in public/images/models/, without extension. */
  localFallback: `/images/models/${ModelCoverSlug}`;
  /** CDN path of the full asset: an AVIF image, or the MP4 preview. */
  cdnAssetPath: string;
  /** CDN path of the card poster (AVIF). The WebP twin sits next to it. */
  cdnPosterPath: string;
  /** Intrinsic size of the CDN poster. */
  width: number;
  height: number;
  durationSeconds?: number;
};

type DemoInput = Omit<
  StudioDemo,
  "localFallback" | "cdnAssetPath" | "cdnPosterPath" | "durationSeconds"
> & { cover: ModelCoverSlug };

const CDN_ROOT = "/studio/demos";

function demo(input: DemoInput): StudioDemo {
  const { cover, ...rest } = input;
  const base = `${CDN_ROOT}/${rest.id}/v${rest.version}`;
  return {
    ...rest,
    localFallback: `/images/models/${cover}`,
    cdnAssetPath:
      rest.mediaType === "video" ? `${base}/preview.mp4` : `${base}/full.avif`,
    cdnPosterPath: `${base}/poster.avif`,
    ...(rest.params.durationSeconds === undefined
      ? {}
      : { durationSeconds: rest.params.durationSeconds }),
  };
}

const IMAGE_DEMOS: readonly StudioDemo[] = [
  demo({
    id: "img-ecom-sneaker",
    version: 1,
    mediaType: "image",
    scene: "ecommerce",
    title: { en: "Sneaker on white", "zh-CN": "运动鞋白底主图" },
    alt: {
      en: "A white running shoe on a plain white studio background",
      "zh-CN": "纯白背景上的一只白色跑鞋",
    },
    modelId: "gpt-image-2",
    cover: "gpt-image-2",
    mode: "text-to-image",
    prompt: {
      en: "Product photo of a white running shoe, three-quarter view, plain white background, soft even studio light, sharp detail on the knit upper, no text, no logo",
      "zh-CN":
        "白色跑鞋产品图，四分之三侧视角，纯白背景，柔和均匀的棚拍光，鞋面针织纹理清晰，无文字，无标志",
    },
    params: { aspectRatio: "1:1", resolution: "1024px" },
    width: 640,
    height: 640,
  }),
  demo({
    id: "img-ecom-skincare",
    version: 1,
    mediaType: "image",
    scene: "ecommerce",
    title: { en: "Skincare set, lifestyle", "zh-CN": "护肤套装场景图" },
    alt: {
      en: "Three skincare bottles on a stone tray beside a linen towel",
      "zh-CN": "石质托盘上的三瓶护肤品，旁边是一条亚麻毛巾",
    },
    modelId: "doubao-seedream-5-5-261028",
    cover: "doubao-seedream-5-5-261028",
    mode: "text-to-image",
    prompt: {
      en: "Three frosted glass skincare bottles on a grey stone tray, linen towel and a eucalyptus sprig beside them, morning window light, shallow depth of field, blank labels",
      "zh-CN":
        "灰色石质托盘上放着三瓶磨砂玻璃护肤品，旁边是亚麻毛巾和一枝尤加利，清晨窗光，浅景深，标签留白",
    },
    params: { aspectRatio: "4:3", resolution: "1024px" },
    width: 640,
    height: 480,
  }),
  demo({
    id: "img-ecom-scene-swap",
    version: 1,
    mediaType: "image",
    scene: "ecommerce",
    title: { en: "Swap the product scene", "zh-CN": "产品场景替换" },
    alt: {
      en: "A ceramic mug moved from a plain backdrop onto a wooden cafe table",
      "zh-CN": "一只陶瓷杯从纯色背景换到咖啡馆木桌上",
    },
    modelId: "gemini-3.1-flash-image",
    cover: "gemini-3.1-flash-image",
    mode: "image-to-image",
    prompt: {
      en: "Keep the product exactly as it is. Place it on a wooden cafe table by a window, warm afternoon light, soft shadow under the product, blurred background",
      "zh-CN":
        "产品本身保持不变。把它放到靠窗的咖啡馆木桌上，午后暖光，产品下方有柔和投影，背景虚化",
    },
    params: { aspectRatio: "1:1", resolution: "1024px" },
    width: 640,
    height: 640,
  }),
  demo({
    id: "img-poster-festival",
    version: 1,
    mediaType: "image",
    scene: "poster",
    title: { en: "Music festival poster", "zh-CN": "音乐节海报" },
    alt: {
      en: "A bold two-colour music festival poster with a large sun shape",
      "zh-CN": "以大面积太阳图形为主的双色音乐节海报",
    },
    modelId: "gpt-image-1.5",
    cover: "gpt-image-1.5",
    mode: "text-to-image",
    prompt: {
      en: 'Music festival poster, flat two-colour print style in orange and deep blue, a large sun over a simple skyline, the headline "SUMMER SOUND" in heavy sans-serif at the top, wide margins',
      "zh-CN":
        "音乐节海报，橙色与深蓝双色平面印刷风格，简洁天际线上方一轮大太阳，顶部用粗黑无衬线字体写“SUMMER SOUND”，留出宽边距",
    },
    params: { aspectRatio: "3:4", resolution: "1024px" },
    width: 480,
    height: 640,
  }),
  demo({
    id: "img-poster-type",
    version: 1,
    mediaType: "image",
    scene: "poster",
    title: { en: "Chinese title poster", "zh-CN": "中文标题海报" },
    alt: {
      en: "A vertical tea brand poster with a large Chinese headline",
      "zh-CN": "带大号中文标题的竖版茶饮品牌海报",
    },
    modelId: "gemini-3-pro-image",
    cover: "gemini-3-pro-image",
    mode: "text-to-image",
    prompt: {
      en: 'Vertical poster for a tea brand, ink-wash mountains in pale green, the Chinese headline "春茶上新" in large brush lettering, one line of small text below, generous white space',
      "zh-CN":
        "茶饮品牌竖版海报，淡绿色水墨远山，大号毛笔字标题“春茶上新”，下方一行小字，大面积留白",
    },
    params: { aspectRatio: "9:16", resolution: "1024px" },
    width: 360,
    height: 640,
  }),
  demo({
    id: "img-portrait-studio",
    version: 1,
    mediaType: "image",
    scene: "portrait",
    title: { en: "Studio headshot", "zh-CN": "棚拍头像" },
    alt: {
      en: "A studio headshot of a woman against a grey backdrop",
      "zh-CN": "灰色背景前的一张女性棚拍头像",
    },
    modelId: "gemini-2.5-flash-image",
    cover: "gemini-2.5-flash-image",
    mode: "text-to-image",
    prompt: {
      en: "Studio headshot of a woman in her thirties, navy blazer, neutral grey backdrop, soft key light from the left, natural skin texture, looking at the camera",
      "zh-CN":
        "三十多岁女性的棚拍头像，藏青色西装外套，中性灰背景，左侧柔和主光，保留自然肤质，目视镜头",
    },
    params: { aspectRatio: "3:4", resolution: "1024px" },
    width: 480,
    height: 640,
  }),
  demo({
    id: "img-portrait-restyle",
    version: 1,
    mediaType: "image",
    scene: "portrait",
    title: { en: "Restyle a portrait", "zh-CN": "写真风格重绘" },
    alt: {
      en: "A portrait photo redrawn as a soft watercolour illustration",
      "zh-CN": "一张人像照片被重绘成柔和的水彩插画",
    },
    modelId: "gemini-nano-banana-2.1",
    cover: "gemini-nano-banana-2.1",
    mode: "image-to-image",
    prompt: {
      en: "Redraw this portrait as a soft watercolour illustration. Keep the face, pose and framing. Pale background wash, visible paper texture",
      "zh-CN":
        "把这张人像重绘成柔和的水彩插画。保留面部、姿势和构图。背景淡彩晕染，保留纸张纹理",
    },
    params: { aspectRatio: "1:1", resolution: "1024px" },
    width: 640,
    height: 640,
  }),
  demo({
    id: "img-ui-dashboard",
    version: 1,
    mediaType: "image",
    scene: "ui-concept",
    title: { en: "Analytics dashboard", "zh-CN": "数据看板概念稿" },
    alt: {
      en: "A dark analytics dashboard mockup with a line chart and four stat tiles",
      "zh-CN": "带折线图和四个指标卡的深色数据看板概念稿",
    },
    modelId: "gpt-image-2.5-flare",
    cover: "gpt-image-2.5-flare",
    mode: "text-to-image",
    prompt: {
      en: "UI mockup of an analytics dashboard, dark theme, left sidebar, four stat tiles in a row, one large line chart, a small table below, consistent 8px grid, placeholder labels",
      "zh-CN":
        "数据分析看板界面稿，深色主题，左侧导航栏，一行四个指标卡，一张大折线图，下方一个小表格，统一 8px 栅格，标签用占位文字",
    },
    params: { aspectRatio: "16:9", resolution: "1024px" },
    width: 640,
    height: 360,
  }),
  demo({
    id: "img-ui-mobile",
    version: 1,
    mediaType: "image",
    scene: "ui-concept",
    title: { en: "Mobile onboarding", "zh-CN": "移动端引导页" },
    alt: {
      en: "Three mobile onboarding screens side by side in a light theme",
      "zh-CN": "并排的三张浅色移动端引导页",
    },
    modelId: "gemini-3.1-flash-lite-image",
    cover: "gemini-3.1-flash-lite-image",
    mode: "text-to-image",
    prompt: {
      en: "Three mobile onboarding screens side by side, light theme, one simple illustration per screen, a short headline, a progress dot row and one primary button, placeholder text",
      "zh-CN":
        "并排三张移动端引导页，浅色主题，每屏一幅简洁插画、一行短标题、一排进度圆点和一个主按钮，文字用占位内容",
    },
    params: { aspectRatio: "9:16", resolution: "1024px" },
    width: 360,
    height: 640,
  }),
  demo({
    id: "img-story-keyframe",
    version: 1,
    mediaType: "image",
    scene: "storyboard",
    title: { en: "Film keyframe", "zh-CN": "影片关键帧" },
    alt: {
      en: "A wide cinematic frame of a figure on a rain-soaked street at night",
      "zh-CN": "夜晚湿漉漉的街道上一个人影的电影感宽画幅",
    },
    modelId: "gpt-image-2.5-sunburst",
    cover: "gpt-image-2.5-sunburst",
    mode: "text-to-image",
    prompt: {
      en: "Cinematic keyframe, a lone figure with an umbrella on a rain-soaked street at night, neon reflections on wet asphalt, low wide angle, shallow haze, 35mm film look",
      "zh-CN":
        "电影关键帧，夜晚被雨水打湿的街道上一个撑伞的人影，霓虹倒映在湿沥青上，低机位广角，薄雾，35mm 胶片质感",
    },
    params: { aspectRatio: "16:9", resolution: "1024px" },
    width: 640,
    height: 360,
  }),
  demo({
    id: "img-story-sheet",
    version: 1,
    mediaType: "image",
    scene: "storyboard",
    title: { en: "Six-panel storyboard", "zh-CN": "六格分镜表" },
    alt: {
      en: "A six-panel pencil storyboard sheet of a chase scene",
      "zh-CN": "一张六格铅笔分镜表，内容是追逐戏",
    },
    modelId: "gemini-3-pro-image-preview",
    cover: "gemini-3-pro-image-preview",
    mode: "text-to-image",
    prompt: {
      en: "Storyboard sheet with six numbered panels in two rows, loose pencil sketch style, a rooftop chase scene, arrows marking camera moves, empty caption box under each panel",
      "zh-CN":
        "两行共六格带编号的分镜表，松散铅笔草图风格，屋顶追逐戏，用箭头标出镜头运动，每格下方留空白说明框",
    },
    params: { aspectRatio: "16:9", resolution: "1024px" },
    width: 640,
    height: 360,
  }),
  demo({
    id: "img-social-cover",
    version: 1,
    mediaType: "image",
    scene: "social-video",
    title: { en: "Short-video cover", "zh-CN": "短视频封面" },
    alt: {
      en: "A vertical short-video cover of a bowl of noodles with a bold caption",
      "zh-CN": "一碗面的竖版短视频封面，带醒目标题字",
    },
    modelId: "gemini-3.1-flash-image-preview",
    cover: "gemini-3.1-flash-image-preview",
    mode: "text-to-image",
    prompt: {
      en: 'Vertical short-video cover, a steaming bowl of noodles shot from above on a dark table, bright saturated colour, the caption "5 MIN LUNCH" in bold white letters across the top third',
      "zh-CN":
        "竖版短视频封面，深色桌面上俯拍一碗热气腾腾的面，色彩明亮饱和，上三分之一处用白色粗体写“5 MIN LUNCH”",
    },
    params: { aspectRatio: "9:16", resolution: "1024px" },
    width: 360,
    height: 640,
  }),
];

const VIDEO_DEMOS: readonly StudioDemo[] = [
  demo({
    id: "vid-social-unboxing",
    version: 1,
    mediaType: "video",
    scene: "social-video",
    title: { en: "Unboxing clip", "zh-CN": "开箱短片" },
    alt: {
      en: "Hands opening a small gift box on a desk, vertical video",
      "zh-CN": "一双手在桌面上打开小礼盒的竖版视频",
    },
    modelId: "veo-3.1-fast-generate-preview",
    cover: "veo-3.1-fast-generate-preview",
    mode: "text-to-video",
    prompt: {
      en: "Vertical clip, top-down view of hands opening a small gift box on a wooden desk, tissue paper unfolds, a pair of wireless earbuds is lifted out, bright daylight, quick handheld energy",
      "zh-CN":
        "竖版短片，俯拍一双手在木桌上打开小礼盒，掀开棉纸，取出一副无线耳机，明亮日光，轻快的手持感",
    },
    params: { aspectRatio: "9:16", resolution: "720p", durationSeconds: 8 },
    width: 360,
    height: 640,
  }),
  demo({
    id: "vid-ecom-turntable",
    version: 1,
    mediaType: "video",
    scene: "ecommerce",
    title: { en: "Product turntable", "zh-CN": "产品旋转展示" },
    alt: {
      en: "A wristwatch rotating slowly on a turntable against a dark backdrop",
      "zh-CN": "深色背景前在转台上缓慢旋转的腕表",
    },
    modelId: "veo-3.0-fast-generate-001",
    cover: "veo-3.0-fast-generate-001",
    mode: "image-to-video",
    prompt: {
      en: "Animate this product photo into a slow full turntable rotation, camera locked, dark backdrop, a single soft highlight sweeping across the product",
      "zh-CN":
        "把这张产品图做成缓慢的转台整圈旋转，机位固定，深色背景，一道柔和高光扫过产品表面",
    },
    params: { aspectRatio: "16:9", resolution: "720p", durationSeconds: 6 },
    width: 640,
    height: 360,
  }),
  demo({
    id: "vid-poster-motion",
    version: 1,
    mediaType: "video",
    scene: "poster",
    title: { en: "Motion poster", "zh-CN": "动态海报" },
    alt: {
      en: "A poster whose background clouds drift while the headline stays still",
      "zh-CN": "背景云层流动而标题保持静止的动态海报",
    },
    modelId: "veo-3.1-generate-preview",
    cover: "veo-3.1-generate-preview",
    mode: "image-to-video",
    prompt: {
      en: "Turn this poster into a motion poster: background clouds drift slowly to the right, light flickers gently, the headline and layout stay perfectly still",
      "zh-CN":
        "把这张海报做成动态海报：背景云层缓慢向右飘动，光线轻微闪烁，标题与版式保持完全静止",
    },
    params: { aspectRatio: "9:16", resolution: "1080p", durationSeconds: 6 },
    width: 360,
    height: 640,
  }),
  demo({
    id: "vid-portrait-cinematic",
    version: 1,
    mediaType: "video",
    scene: "portrait",
    title: { en: "Cinematic portrait", "zh-CN": "电影感人像" },
    alt: {
      en: "A slow push-in on a man looking out of a train window at dusk",
      "zh-CN": "黄昏时分一名男子望向火车窗外的缓慢推镜",
    },
    modelId: "veo-3.0-generate-001",
    cover: "veo-3.0-generate-001",
    mode: "text-to-video",
    prompt: {
      en: "Slow push-in on a man looking out of a train window at dusk, warm light passing across his face, reflections sliding over the glass, quiet mood, shallow depth of field",
      "zh-CN":
        "缓慢推镜，黄昏时一名男子望向火车窗外，暖光掠过脸庞，倒影在玻璃上滑过，安静的氛围，浅景深",
    },
    params: { aspectRatio: "16:9", resolution: "1080p", durationSeconds: 8 },
    width: 640,
    height: 360,
  }),
  demo({
    id: "vid-ui-walkthrough",
    version: 1,
    mediaType: "video",
    scene: "ui-concept",
    title: { en: "App walkthrough", "zh-CN": "应用界面演示" },
    alt: {
      en: "A phone on a desk showing an app scrolling through three screens",
      "zh-CN": "桌面上的手机依次滑过三个应用界面",
    },
    modelId: "veo-3.1-fast-generate-preview",
    cover: "veo-3.1-fast-generate-preview",
    mode: "text-to-video",
    prompt: {
      en: "A phone lying on a light desk, its screen scrolls smoothly through three app screens with cards and charts, camera drifts slightly closer, clean daylight, no hands",
      "zh-CN":
        "浅色桌面上平放一部手机，屏幕平滑滑过三个带卡片和图表的应用界面，镜头略微推近，干净的日光，画面中没有手",
    },
    params: { aspectRatio: "16:9", resolution: "720p", durationSeconds: 6 },
    width: 640,
    height: 360,
  }),
  demo({
    id: "vid-story-shot",
    version: 1,
    mediaType: "video",
    scene: "storyboard",
    title: { en: "Establishing shot", "zh-CN": "开场定场镜头" },
    alt: {
      en: "An aerial shot gliding over a coastal town at sunrise",
      "zh-CN": "日出时掠过海边小镇的航拍镜头",
    },
    modelId: "veo-3.1-generate-preview",
    cover: "veo-3.1-generate-preview",
    mode: "text-to-video",
    prompt: {
      en: "Establishing shot, aerial camera gliding forward over a coastal town at sunrise, long shadows across the rooftops, fishing boats leaving the harbour, steady motion",
      "zh-CN":
        "定场镜头，日出时航拍镜头向前掠过海边小镇，屋顶上拉出长长的影子，渔船驶出港口，运动平稳",
    },
    params: { aspectRatio: "16:9", resolution: "1080p", durationSeconds: 8 },
    width: 640,
    height: 360,
  }),
];

/** 12 image demos, then 6 video demos. Order is the display order. */
export const STUDIO_DEMOS: readonly StudioDemo[] = [
  ...IMAGE_DEMOS,
  ...VIDEO_DEMOS,
];

export function demosFor(mediaType: StudioMediaType): StudioDemo[] {
  return STUDIO_DEMOS.filter((entry) => entry.mediaType === mediaType);
}

// ---------------------------------------------------------------------------
// Media URLs
// ---------------------------------------------------------------------------

/**
 * A usable CDN origin, or null. Only a bare https origin passes: no path,
 * query, fragment or credentials, so a typo or a hostile value can never
 * turn into an image request to somewhere unexpected. A trailing slash is
 * dropped.
 */
export function normalizeDemoCdnOrigin(
  raw: string | null | undefined,
): string | null {
  const value = raw?.trim();
  if (!value || !/^https:\/\//i.test(value)) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !url.hostname) return null;
  if (url.username || url.password || url.search || url.hash) return null;
  if (url.pathname !== "/" && url.pathname !== "") return null;
  return url.origin;
}

export type DemoMedia = {
  /** "local": the model's cover art, not a generated result. */
  source: "cdn" | "local";
  posterAvif: string;
  posterWebp: string;
  /** Only a CDN video demo has one. Never fetched before a click. */
  previewVideoUrl: string | null;
  width: number;
  height: number;
};

/**
 * Where a demo's pictures come from. With `NEXT_PUBLIC_DEMO_CDN_ORIGIN` set
 * to a valid https origin they are the published demo assets; otherwise the
 * model's verified local cover pair, with no video URL at all. The env read
 * is a literal `process.env.NEXT_PUBLIC_*`, so the server render and the
 * browser bundle resolve the same value.
 */
export function resolveDemoMediaUrl(
  entry: StudioDemo,
  cdnOrigin: string | null | undefined = process.env
    .NEXT_PUBLIC_DEMO_CDN_ORIGIN,
): DemoMedia {
  const origin = normalizeDemoCdnOrigin(cdnOrigin);
  if (!origin)
    return {
      source: "local",
      posterAvif: `${entry.localFallback}.avif`,
      posterWebp: `${entry.localFallback}.webp`,
      previewVideoUrl: null,
      width: COVER_WIDTH,
      height: COVER_HEIGHT,
    };
  return {
    source: "cdn",
    posterAvif: `${origin}${entry.cdnPosterPath}`,
    posterWebp: `${origin}${entry.cdnPosterPath.replace(/\.avif$/, ".webp")}`,
    previewVideoUrl:
      entry.mediaType === "video" ? `${origin}${entry.cdnAssetPath}` : null,
    width: entry.width,
    height: entry.height,
  };
}

// ---------------------------------------------------------------------------
// Template deep links
// ---------------------------------------------------------------------------

const TEMPLATE_ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const MODEL_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/;

function firstValue(value: unknown): string | undefined {
  const head = Array.isArray(value) ? value[0] : value;
  return typeof head === "string" ? head : undefined;
}

function parseVersion(value: unknown): number | null {
  if (typeof value === "number")
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  const text = firstValue(value);
  if (!text || !/^[1-9]\d{0,5}$/.test(text)) return null;
  return Number(text);
}

/** A catalog-shaped model id, or null. The catalog decides if it exists. */
export function sanitizeStudioModelId(value: unknown): string | null {
  const text = firstValue(value)?.trim();
  return text && MODEL_ID_RE.test(text) ? text : null;
}

export type ResolvedStudioTemplate = {
  demo: StudioDemo;
  /** The link asked for another version: the current preset is loaded and
   *  the workspace says it changed. */
  stale: boolean;
};

/**
 * The preset behind `?template=<id>&v=<version>`, read from this manifest
 * only. An unknown, malformed or tampered id is null and the workspace opens
 * blank.
 */
export function resolveStudioTemplate(
  templateId: unknown,
  version?: unknown,
): ResolvedStudioTemplate | null {
  const id = firstValue(templateId);
  if (!id || !TEMPLATE_ID_RE.test(id)) return null;
  const entry = STUDIO_DEMOS.find((candidate) => candidate.id === id);
  if (!entry) return null;
  const asked = parseVersion(version);
  return { demo: entry, stale: asked !== null && asked !== entry.version };
}

export type StudioHref = {
  pathname: "/create";
  query?: {
    tab?: "image" | "video" | "text";
    template?: string;
    v?: string;
    model?: string;
  };
};

/**
 * The only way a link into /create is built. It can carry a manifest
 * template id with its version, or a model id, and nothing else: there is no
 * parameter a prompt, an asset URL or a key could ride in.
 */
export function buildSafeStudioHref(
  input: {
    tab?: unknown;
    templateId?: unknown;
    version?: unknown;
    model?: unknown;
  } = {},
): StudioHref {
  const template = resolveStudioTemplate(input.templateId);
  if (template)
    return {
      pathname: "/create",
      query: {
        tab: template.demo.mediaType,
        template: template.demo.id,
        v: String(template.demo.version),
      },
    };
  const model = sanitizeStudioModelId(input.model);
  const { tab } = input;
  const query: StudioHref["query"] = {};
  if (tab === "image" || tab === "video" || tab === "text") query.tab = tab;
  if (model) query.model = model;
  if (Object.keys(query).length) return { pathname: "/create", query };
  return { pathname: "/create" };
}
