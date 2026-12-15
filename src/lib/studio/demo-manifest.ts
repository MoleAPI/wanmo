import type { IconName } from "@/lib/config/icon-map";
import { t, type Static } from "elysia";

/**
 * Versioned demo manifest for /ai-image, /ai-video and /create (Wave-3B A1).
 *
 * Honesty rules this file exists to enforce:
 * - no price lives here: cards read the live public catalog by `modelId`;
 * - a prompt reaches /create only through `template` + `v`, looked up here.
 *   A URL never carries a prompt, a private asset URL or a key;
 * - local image posters are real generated samples attributed to their model;
 * - local video posters are image-generated reference stills, not video output.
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
  t.Literal("image-edit"),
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
  /** Describes the sample image or video reference still. */
  alt: StudioText;
  /** Public catalog model id. Price and availability are read live. */
  modelId: string;
  mode: StudioMode;
  prompt: StudioText;
  params: DemoParams;
  /** CDN path of the full asset: an AVIF image, or the MP4 preview. */
  cdnAssetPath: string;
  /** CDN path of the card poster (AVIF). The WebP twin sits next to it. */
  cdnPosterPath: string;
  /** Intrinsic size of the poster. */
  width: number;
  height: number;
  durationSeconds?: number;
};

type DemoInput = Omit<
  StudioDemo,
  "cdnAssetPath" | "cdnPosterPath" | "durationSeconds"
>;

const CDN_ROOT = "/studio/demos";

function demo(input: DemoInput): StudioDemo {
  const rest = input;
  const base = `${CDN_ROOT}/${rest.id}/v${rest.version}`;
  return {
    ...rest,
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
    title: {
      en: "Sneaker on white",
      "zh-CN": "运动鞋白底主图",
    },
    alt: {
      en: "A white running shoe on a plain white studio background",
      "zh-CN": "纯白背景上的一只白色跑鞋",
    },
    modelId: "gpt-image-2",
    mode: "text-to-image",
    prompt: {
      en: "Product photo of a white running shoe, three-quarter view, plain white background, soft even studio light, sharp detail on the knit upper, no text, no logo",
      "zh-CN":
        "白色跑鞋产品图，四分之三侧视角，纯白背景，柔和均匀的棚拍光，鞋面针织纹理清晰，无文字，无标志",
    },
    params: {
      aspectRatio: "1:1",
      resolution: "1024px",
    },
    width: 640,
    height: 640,
  }),
  demo({
    id: "img-portrait-film-street",
    version: 1,
    mediaType: "image",
    scene: "portrait",
    title: {
      en: "Rainy neon street portrait",
      "zh-CN": "雨夜霓虹街头写真",
    },
    alt: {
      en: "A woman holding a transparent umbrella outside a neon-lit shop at night",
      "zh-CN": "夜晚霓虹店铺前，一位女子撑着透明雨伞",
    },
    prompt: {
      en: "Film portrait of a woman in a beige coat holding a transparent umbrella outside a neon-lit convenience shop at night, wet pavement, green and pink reflections, natural grain",
      "zh-CN":
        "米色风衣女子撑透明雨伞站在夜间霓虹便利店前，湿润路面，绿色与粉色倒影，自然胶片颗粒",
    },
    mode: "text-to-image",
    params: {
      aspectRatio: "3:4",
      resolution: "1024px",
    },
    modelId: "gemini-3-pro-image",
    width: 600,
    height: 800,
  }),
  demo({
    id: "img-poster-type",
    version: 2,
    mediaType: "image",
    scene: "poster",
    title: {
      en: "Chinese title poster",
      "zh-CN": "中文标题海报",
    },
    alt: {
      en: "A vertical tea brand poster with a large Chinese headline",
      "zh-CN": "带大号中文标题的竖版茶饮品牌海报",
    },
    modelId: "gemini-3-pro-image",
    mode: "text-to-image",
    prompt: {
      en: 'Vertical tea poster on textured cream paper, pale green ink-wash mountains in the upper half, Chinese brush headline "春茶上新" beneath them, one small line below, generous empty space',
      "zh-CN":
        "纹理奶油色纸张上的竖版茶饮海报，上半部淡绿色水墨远山，山下毛笔标题“春茶上新”，下方一行小字，大面积留白",
    },
    params: {
      aspectRatio: "9:16",
      resolution: "1024px",
    },
    width: 450,
    height: 800,
  }),
  demo({
    id: "img-ui-dashboard",
    version: 2,
    mediaType: "image",
    scene: "ui-concept",
    title: {
      en: "Analytics dashboard",
      "zh-CN": "数据看板概念稿",
    },
    alt: {
      en: "A dark analytics dashboard on a monitor with four stat tiles, a multicolour chart and a table",
      "zh-CN": "显示器上的深色数据看板，包含四个指标卡、多色曲线图与表格",
    },
    modelId: "gemini-3-pro-image-preview",
    mode: "text-to-image",
    prompt: {
      en: "Front view of a desktop monitor displaying a dark analytics dashboard, left sidebar, four stat tiles, large multicolour chart and table below, subdued studio background",
      "zh-CN":
        "桌面显示器正面展示深色数据看板，左侧导航栏，四个指标卡，大幅多色曲线图与下方表格，低调棚拍背景",
    },
    params: {
      aspectRatio: "16:9",
      resolution: "1024px",
    },
    width: 800,
    height: 450,
  }),
  demo({
    id: "img-ecom-skincare",
    version: 2,
    mediaType: "image",
    scene: "ecommerce",
    title: {
      en: "Skincare set, lifestyle",
      "zh-CN": "护肤套装场景图",
    },
    alt: {
      en: "Four skincare bottles on a stone tray beside linen and eucalyptus in window light",
      "zh-CN": "窗光下，石质托盘上有四瓶护肤品，旁边是亚麻布和尤加利",
    },
    modelId: "gemini-3-pro-image",
    mode: "text-to-image",
    prompt: {
      en: "Four frosted glass skincare bottles on a grey stone tray by a window, linen cloth and eucalyptus beside them, warm morning light, blank labels",
      "zh-CN":
        "窗边灰色石质托盘上放着四瓶磨砂玻璃护肤品，旁边是亚麻布与尤加利，温暖晨光，标签留白",
    },
    params: {
      aspectRatio: "4:3",
      resolution: "1024px",
    },
    width: 640,
    height: 480,
  }),
  demo({
    id: "img-ui-popout-social",
    version: 1,
    mediaType: "image",
    scene: "ui-concept",
    title: {
      en: "Sports car breaking the frame",
      "zh-CN": "跑车破框卡片",
    },
    alt: {
      en: "An orange sports car emerging from a floating white social card on grey",
      "zh-CN": "灰色背景中，一辆橙色跑车冲出悬浮白色卡片",
    },
    prompt: {
      en: "3D social card concept, orange sports car bursting through a floating white picture frame, small fragments at the edge, soft shadow below, clean grey studio background",
      "zh-CN":
        "3D 社媒卡片概念，橙色跑车冲出悬浮的白色相框，边缘有细小碎片，下方柔和投影，干净的灰色棚拍背景",
    },
    mode: "text-to-image",
    params: {
      aspectRatio: "3:4",
      resolution: "1024px",
    },
    modelId: "gemini-3-pro-image",
    width: 600,
    height: 800,
  }),
  demo({
    id: "img-portrait-restyle",
    version: 1,
    mediaType: "image",
    scene: "portrait",
    title: {
      en: "Restyle a portrait",
      "zh-CN": "写真风格重绘",
    },
    alt: {
      en: "A young woman looking to the side in a peach and blue watercolour portrait on textured paper",
      "zh-CN": "纹理纸张上，一位年轻女子侧望的桃色与蓝色水彩肖像",
    },
    modelId: "gemini-nano-banana-2.1",
    mode: "image-to-image",
    prompt: {
      en: "Redraw this portrait as a soft watercolour illustration. Keep the face, pose and framing. Pale background wash, visible paper texture",
      "zh-CN":
        "把这张人像重绘成柔和的水彩插画。保留面部、姿势和构图。背景淡彩晕染，保留纸张纹理",
    },
    params: {
      aspectRatio: "1:1",
      resolution: "1024px",
    },
    width: 640,
    height: 640,
  }),
  demo({
    id: "img-social-cover",
    version: 1,
    mediaType: "image",
    scene: "social-video",
    title: {
      en: "Short-video cover",
      "zh-CN": "短视频封面",
    },
    alt: {
      en: "A vertical short-video cover of a bowl of noodles with a bold caption",
      "zh-CN": "一碗面的竖版短视频封面，带醒目标题字",
    },
    modelId: "gemini-3.1-flash-image-preview",
    mode: "text-to-image",
    prompt: {
      en: 'Vertical short-video cover, a steaming bowl of noodles shot from above on a dark table, bright saturated colour, the caption "5 MIN LUNCH" in bold white letters across the top third',
      "zh-CN":
        "竖版短视频封面，深色桌面上俯拍一碗热气腾腾的面，色彩明亮饱和，上三分之一处用白色粗体写“5 MIN LUNCH”",
    },
    params: {
      aspectRatio: "9:16",
      resolution: "1024px",
    },
    width: 450,
    height: 800,
  }),
  demo({
    id: "img-story-anime-frame",
    version: 1,
    mediaType: "image",
    scene: "storyboard",
    title: {
      en: "Summer coastal railway",
      "zh-CN": "夏日海岸铁道",
    },
    alt: {
      en: "A cream train at a seaside railway crossing beneath blue sky and summer clouds",
      "zh-CN": "蓝天夏云下，奶油色列车驶过海边铁路道口",
    },
    prompt: {
      en: "Hand-painted animation still of a cream commuter train at a coastal railway crossing, turquoise sea to the left, lush green plants and blue hydrangeas, overhead wires, bright summer sky with towering white clouds",
      "zh-CN":
        "手绘动画静帧，奶油色通勤列车驶过海岸铁路道口，左侧碧蓝海面，茂盛绿植与蓝色绣球花，空中电线，明亮夏日天空与高耸白云",
    },
    mode: "text-to-image",
    params: {
      aspectRatio: "16:9",
      resolution: "1024px",
    },
    modelId: "gemini-3-pro-image",
    width: 800,
    height: 450,
  }),
  demo({
    id: "img-ecom-scene-swap",
    version: 1,
    mediaType: "image",
    scene: "ecommerce",
    title: {
      en: "Swap the product scene",
      "zh-CN": "产品场景替换",
    },
    alt: {
      en: "A speckled ceramic coffee mug on a wooden cafe table beside a window",
      "zh-CN": "窗边咖啡馆木桌上，一只带斑点的陶瓷杯盛着咖啡",
    },
    modelId: "gemini-3.1-flash-image",
    mode: "image-to-image",
    prompt: {
      en: "Keep the product exactly as it is. Place it on a wooden cafe table by a window, warm afternoon light, soft shadow under the product, blurred background",
      "zh-CN":
        "产品本身保持不变。把它放到靠窗的咖啡馆木桌上，午后暖光，产品下方有柔和投影，背景虚化",
    },
    params: {
      aspectRatio: "1:1",
      resolution: "1024px",
    },
    width: 640,
    height: 640,
  }),
  demo({
    id: "img-poster-collage-zine",
    version: 1,
    mediaType: "image",
    scene: "poster",
    title: {
      en: "Weekend archive collage",
      "zh-CN": "周末档案拼贴",
    },
    alt: {
      en: "A paper collage of iced coffee, headphones, a record and botanical scraps beneath WEEKEND ARCHIVE",
      "zh-CN": "WEEKEND ARCHIVE 标题下，冰咖啡、耳机、唱片与植物纸片组成的拼贴",
    },
    prompt: {
      en: 'Vintage paper zine collage, headline "WEEKEND ARCHIVE", instant photos of iced coffee and headphones, a vinyl record, fern cutouts, handwritten scraps, cream and forest green palette',
      "zh-CN":
        "复古纸质手账拼贴，标题“WEEKEND ARCHIVE”，冰咖啡与耳机的拍立得照片、黑胶唱片、蕨叶剪纸和手写纸片，奶油白与森林绿配色",
    },
    mode: "text-to-image",
    params: {
      aspectRatio: "3:4",
      resolution: "1024px",
    },
    modelId: "gemini-nano-banana-2.1",
    width: 600,
    height: 800,
  }),
  demo({
    id: "img-ui-mobile",
    version: 2,
    mediaType: "image",
    scene: "ui-concept",
    title: {
      en: "Mobile onboarding",
      "zh-CN": "移动端引导页",
    },
    alt: {
      en: "Three phones standing on a wooden table, each showing a light onboarding screen",
      "zh-CN": "木桌上竖立三部手机，每部显示一张浅色引导页",
    },
    modelId: "gemini-3.1-flash-lite-image",
    mode: "text-to-image",
    prompt: {
      en: "Three phones standing side by side on a light wooden table, each showing a light onboarding screen with an illustration, short headline, progress dots and a blue primary button, soft daylight",
      "zh-CN":
        "三部手机并排竖立在浅色木桌上，各显示一张浅色引导页，包含插画、短标题、进度圆点与蓝色主按钮，柔和日光",
    },
    params: {
      aspectRatio: "9:16",
      resolution: "1024px",
    },
    width: 450,
    height: 800,
  }),
  demo({
    id: "img-story-sheet",
    version: 1,
    mediaType: "image",
    scene: "storyboard",
    title: {
      en: "Six-panel storyboard",
      "zh-CN": "六格分镜表",
    },
    alt: {
      en: "A six-panel pencil storyboard sheet of a chase scene",
      "zh-CN": "一张六格铅笔分镜表，内容是追逐戏",
    },
    modelId: "gemini-3-pro-image-preview",
    mode: "text-to-image",
    prompt: {
      en: "Storyboard sheet with six numbered panels in two rows, loose pencil sketch style, a rooftop chase scene, arrows marking camera moves, empty caption box under each panel",
      "zh-CN":
        "两行共六格带编号的分镜表，松散铅笔草图风格，屋顶追逐戏，用箭头标出镜头运动，每格下方留空白说明框",
    },
    params: {
      aspectRatio: "16:9",
      resolution: "1024px",
    },
    width: 800,
    height: 450,
  }),
  demo({
    id: "img-portrait-golden-hour",
    version: 1,
    mediaType: "image",
    scene: "portrait",
    title: {
      en: "Rooftop in golden light",
      "zh-CN": "天台落日写真",
    },
    alt: {
      en: "A woman in a denim jacket on a rooftop with warm sunset light and a city skyline",
      "zh-CN": "落日暖光下，一位穿牛仔外套的女子站在城市天台",
    },
    prompt: {
      en: "Natural portrait of a woman in a denim jacket beside a rooftop railing, city buildings behind her, golden sunset backlight catching loose hair, candid expression, soft film grain",
      "zh-CN":
        "穿牛仔外套的女子站在天台栏杆旁，身后是城市楼群，落日逆光照亮散落发丝，自然神态，柔和胶片颗粒",
    },
    mode: "text-to-image",
    params: {
      aspectRatio: "3:4",
      resolution: "1024px",
    },
    modelId: "gemini-nano-banana-2.1",
    width: 600,
    height: 800,
  }),
  demo({
    id: "img-portrait-studio",
    version: 2,
    mediaType: "image",
    scene: "portrait",
    title: {
      en: "Studio headshot",
      "zh-CN": "棚拍头像",
    },
    alt: {
      en: "A studio headshot of a woman against a grey backdrop",
      "zh-CN": "灰色背景前的一张女性棚拍头像",
    },
    modelId: "gemini-2.5-flash-image",
    mode: "text-to-image",
    prompt: {
      en: "Studio headshot of a woman in her thirties, navy blazer, neutral grey backdrop, soft key light from the left, natural skin texture, looking at the camera",
      "zh-CN":
        "三十多岁女性的棚拍头像，藏青色西装外套，中性灰背景，左侧柔和主光，保留自然肤质，目视镜头",
    },
    params: {
      aspectRatio: "1:1",
      resolution: "1024px",
    },
    width: 640,
    height: 640,
  }),
  demo({
    id: "img-ecom-perfume",
    version: 1,
    mediaType: "image",
    scene: "ecommerce",
    title: {
      en: "Citrus perfume on ice",
      "zh-CN": "冰感柑橘香水",
    },
    alt: {
      en: "An amber perfume bottle on ice with lime slices and water droplets",
      "zh-CN": "琥珀色香水瓶置于冰块上，周围有青柠切片与水珠",
    },
    prompt: {
      en: "Commercial product photograph of a faceted amber perfume bottle with a blank cream label, crushed ice, fresh lime slices and water droplets, cool blue background, crisp highlights",
      "zh-CN":
        "切面琥珀色香水瓶商业产品摄影，奶油色空白标签，碎冰、新鲜青柠切片与水珠，冷蓝背景，清晰高光",
    },
    mode: "text-to-image",
    params: {
      aspectRatio: "3:4",
      resolution: "1024px",
    },
    modelId: "gemini-3-pro-image",
    width: 600,
    height: 800,
  }),
  demo({
    id: "img-story-keyframe",
    version: 2,
    mediaType: "image",
    scene: "storyboard",
    title: {
      en: "Film keyframe",
      "zh-CN": "影片关键帧",
    },
    alt: {
      en: "A wide cinematic frame of a figure on a rain-soaked street at night",
      "zh-CN": "夜晚湿漉漉的街道上一个人影的电影感宽画幅",
    },
    modelId: "gemini-3-pro-image",
    mode: "text-to-image",
    prompt: {
      en: "Cinematic keyframe, a lone figure with an umbrella on a rain-soaked street at night, neon reflections on wet asphalt, low wide angle, shallow haze, 35mm film look",
      "zh-CN":
        "电影关键帧，夜晚被雨水打湿的街道上一个撑伞的人影，霓虹倒映在湿沥青上，低机位广角，薄雾，35mm 胶片质感",
    },
    params: {
      aspectRatio: "16:9",
      resolution: "1024px",
    },
    width: 800,
    height: 450,
  }),
  demo({
    id: "img-poster-festival",
    version: 2,
    mediaType: "image",
    scene: "poster",
    title: {
      en: "Music festival poster",
      "zh-CN": "音乐节海报",
    },
    alt: {
      en: "A bold two-colour music festival poster with a large sun shape",
      "zh-CN": "以大面积太阳图形为主的双色音乐节海报",
    },
    modelId: "gemini-3-pro-image",
    mode: "text-to-image",
    prompt: {
      en: 'Music festival poster on cream paper, flat orange and deep blue print, a large sun above a simple skyline and flowing blue hills, heavy headline "SUMMER SOUND" at the top',
      "zh-CN":
        "奶油色纸张上的音乐节海报，橙色与深蓝平面印刷，大太阳下是简洁天际线与流动蓝色山丘，顶部粗体标题“SUMMER SOUND”",
    },
    params: {
      aspectRatio: "3:4",
      resolution: "1024px",
    },
    width: 600,
    height: 800,
  }),
  demo({
    id: "img-social-ootd-grid",
    version: 1,
    mediaType: "image",
    scene: "social-video",
    title: {
      en: "Everyday moodboard",
      "zh-CN": "日常风格四宫格",
    },
    alt: {
      en: "Four photos of headphones, an iced green drink, a brown bag and white sneakers",
      "zh-CN": "耳机、冰绿色饮品、棕色包与白色帆布鞋组成的四宫格",
    },
    prompt: {
      en: "Four-panel lifestyle moodboard with thin white dividers: cream headphones on rumpled linen, iced matcha on a wooden table, brown leather bag on a cafe chair, white sneakers from above, soft daylight",
      "zh-CN":
        "细白线分隔的生活方式四宫格：褶皱亚麻布上的奶油色耳机、木桌上的冰抹茶、咖啡馆椅上的棕色皮包、俯视白色帆布鞋，柔和日光",
    },
    mode: "text-to-image",
    params: {
      aspectRatio: "3:4",
      resolution: "1024px",
    },
    modelId: "gemini-nano-banana-2.1",
    width: 600,
    height: 800,
  }),
  demo({
    id: "img-poster-scifi-expo",
    version: 1,
    mediaType: "image",
    scene: "poster",
    title: {
      en: "Orbit exhibition poster",
      "zh-CN": "轨道展览海报",
    },
    alt: {
      en: "An ORBIT 2027 poster with black typography, a silver sphere and a blue perspective grid",
      "zh-CN": "ORBIT 2027 海报，黑色文字、银色球体与蓝色透视网格",
    },
    prompt: {
      en: 'Swiss grid exhibition poster on off-white paper, large black headline "ORBIT 2027" at upper left, reflective chrome sphere floating above a blue perspective grid, precise typography, black outer margin',
      "zh-CN":
        "米白纸张上的瑞士网格展览海报，左上大号黑色标题“ORBIT 2027”，反光银色球体悬浮于蓝色透视网格上方，精确排版，黑色外边距",
    },
    mode: "text-to-image",
    params: {
      aspectRatio: "3:4",
      resolution: "1024px",
    },
    modelId: "gemini-3-pro-image",
    width: 600,
    height: 800,
  }),
];

const VIDEO_DEMOS: readonly StudioDemo[] = [
  demo({
    id: "vid-social-unboxing",
    version: 1,
    mediaType: "video",
    scene: "social-video",
    title: {
      en: "Unboxing clip",
      "zh-CN": "开箱短片",
    },
    alt: {
      en: "Reference still of hands opening an earbud gift box on a wooden desk",
      "zh-CN": "参考静帧：双手在木桌上打开装有耳机的礼盒",
    },
    modelId: "veo-3.1-fast-generate-preview",
    mode: "text-to-video",
    prompt: {
      en: "Vertical clip, top-down view of hands opening a small gift box on a wooden desk, tissue paper unfolds, a pair of wireless earbuds is lifted out, bright daylight, quick handheld energy",
      "zh-CN":
        "竖版短片，俯拍一双手在木桌上打开小礼盒，掀开棉纸，取出一副无线耳机，明亮日光，轻快的手持感",
    },
    params: {
      aspectRatio: "9:16",
      resolution: "720p",
      durationSeconds: 8,
    },
    width: 450,
    height: 800,
  }),
  demo({
    id: "vid-poster-motion",
    version: 1,
    mediaType: "video",
    scene: "poster",
    title: {
      en: "Motion poster",
      "zh-CN": "动态海报",
    },
    alt: {
      en: "Reference still of misty mountains under clouds with the title BEYOND THE RIDGE",
      "zh-CN": "参考静帧：云层下的雾中山峰，带 BEYOND THE RIDGE 标题",
    },
    modelId: "veo-3.1-generate-preview",
    mode: "image-to-video",
    prompt: {
      en: "Turn this poster into a motion poster: background clouds drift slowly to the right, light flickers gently, the headline and layout stay perfectly still",
      "zh-CN":
        "把这张海报做成动态海报：背景云层缓慢向右飘动，光线轻微闪烁，标题与版式保持完全静止",
    },
    params: {
      aspectRatio: "9:16",
      resolution: "1080p",
      durationSeconds: 6,
    },
    width: 450,
    height: 800,
  }),
  demo({
    id: "vid-ecom-turntable",
    version: 1,
    mediaType: "video",
    scene: "ecommerce",
    title: {
      en: "Product turntable",
      "zh-CN": "产品旋转展示",
    },
    alt: {
      en: "Reference still of a silver wristwatch on a black turntable",
      "zh-CN": "参考静帧：黑色转台上的银色腕表",
    },
    modelId: "veo-3.0-fast-generate-001",
    mode: "image-to-video",
    prompt: {
      en: "Animate this product photo into a slow full turntable rotation, camera locked, dark backdrop, a single soft highlight sweeping across the product",
      "zh-CN":
        "把这张产品图做成缓慢的转台整圈旋转，机位固定，深色背景，一道柔和高光扫过产品表面",
    },
    params: {
      aspectRatio: "16:9",
      resolution: "720p",
      durationSeconds: 6,
    },
    width: 800,
    height: 450,
  }),
  demo({
    id: "vid-portrait-cinematic",
    version: 1,
    mediaType: "video",
    scene: "portrait",
    title: {
      en: "Cinematic portrait",
      "zh-CN": "电影感人像",
    },
    alt: {
      en: "Reference still of a man looking through a train window in warm evening light",
      "zh-CN": "参考静帧：傍晚暖光下，一名男子望向火车窗外",
    },
    modelId: "veo-3.0-generate-001",
    mode: "text-to-video",
    prompt: {
      en: "Slow push-in on a man looking out of a train window at dusk, warm light passing across his face, reflections sliding over the glass, quiet mood, shallow depth of field",
      "zh-CN":
        "缓慢推镜，黄昏时一名男子望向火车窗外，暖光掠过脸庞，倒影在玻璃上滑过，安静的氛围，浅景深",
    },
    params: {
      aspectRatio: "16:9",
      resolution: "1080p",
      durationSeconds: 8,
    },
    width: 800,
    height: 450,
  }),
  demo({
    id: "vid-ui-walkthrough",
    version: 1,
    mediaType: "video",
    scene: "ui-concept",
    title: {
      en: "App walkthrough",
      "zh-CN": "应用界面演示",
    },
    alt: {
      en: "Reference still of a phone with a colourful dashboard on a light desk",
      "zh-CN": "参考静帧：浅色桌面上，一部手机显示彩色数据看板",
    },
    modelId: "veo-3.1-fast-generate-preview",
    mode: "text-to-video",
    prompt: {
      en: "A phone lying on a light desk, its screen scrolls smoothly through three app screens with cards and charts, camera drifts slightly closer, clean daylight, no hands",
      "zh-CN":
        "浅色桌面上平放一部手机，屏幕平滑滑过三个带卡片和图表的应用界面，镜头略微推近，干净的日光，画面中没有手",
    },
    params: {
      aspectRatio: "16:9",
      resolution: "720p",
      durationSeconds: 6,
    },
    width: 800,
    height: 450,
  }),
  demo({
    id: "vid-story-shot",
    version: 1,
    mediaType: "video",
    scene: "storyboard",
    title: {
      en: "Establishing shot",
      "zh-CN": "开场定场镜头",
    },
    alt: {
      en: "Reference still of an aerial view of a coastal town and harbour in low sunlight",
      "zh-CN": "参考静帧：低角度阳光下，海边小镇与港口的航拍视图",
    },
    modelId: "veo-3.1-generate-preview",
    mode: "text-to-video",
    prompt: {
      en: "Establishing shot, aerial camera gliding forward over a coastal town at sunrise, long shadows across the rooftops, fishing boats leaving the harbour, steady motion",
      "zh-CN":
        "定场镜头，日出时航拍镜头向前掠过海边小镇，屋顶上拉出长长的影子，渔船驶出港口，运动平稳",
    },
    params: {
      aspectRatio: "16:9",
      resolution: "1080p",
      durationSeconds: 8,
    },
    width: 800,
    height: 450,
  }),
];

/** 20 image demos, then 6 video demos. Order is the display order. */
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
  /** "local": generated images and image-generated video reference stills. */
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
 * local poster pair, with no video URL at all. The env read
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
      posterAvif: `/images/studio-demos/${entry.id}/poster.avif`,
      posterWebp: `/images/studio-demos/${entry.id}/poster.webp`,
      previewVideoUrl: null,
      width: entry.width,
      height: entry.height,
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
