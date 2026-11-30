# Wanmo 品牌资产清单

本表列出前台所有品牌视觉资产的现状：哪些已经换成可直接上线的临时 SVG，哪些还是占位符，以及拿到正式设计稿后怎么替换。临时主色为 `#4f46e5`，字标为白色或深色描边。

类型说明：

- **已内置临时 SVG**：本仓库自绘的矢量图或由它导出的位图，无外链，可以上线，等正式设计稿到位后替换。
- **占位符**：醒目的本地占位图，文件名为 `WANMO_ASSET_PLACEHOLDER_<ID>.svg`，尺寸与原图一致，不影响页面布局，上线前应替换。

## 资产表

| 编号 | 类型                       | 文件路径                                                                          | 建议尺寸 / 比例                                           | 展示位置                                                                                                                                    | 深浅色要求                                                               | 替换步骤                                                                                                                                                                                                                                                   |
| ---- | -------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A01  | 已内置临时 SVG             | `public/images/logo/logo.svg`                                                     | 矢量，1:1，`viewBox="0 0 250 250"`                        | 顶部导航、移动端导航、页脚、侧边栏、登录注册页、授权同意页、状态页、首页聊天示意、浏览器标签页 SVG 图标；同时内嵌进所有动态分享图（见 A10） | 页面会把它裁成圆形，且深浅背景都会出现，所以图形要自带底色，四角不放内容 | 同路径覆盖。必须保留 `viewBox="0 0 250 250"`，不要使用 `id`、`<defs>`、渐变或 `<text>`（分享图会把 SVG 内容原样内联，见 `src/server/ops/badge/lib/utils.ts` 的 `LOGO_VIEWBOX`）。覆盖后重新导出 A02、A03                                                   |
| A02  | 已内置临时 SVG（导出位图） | `public/images/logo/logo.png`                                                     | 512×512，透明底 PNG                                       | 搜索引擎结构化数据里的机构 Logo（`src/lib/seo/structured-data.ts`）                                                                         | 透明底，深浅背景都要清晰                                                 | 由 A01 导出 512×512 PNG 后同路径覆盖                                                                                                                                                                                                                       |
| A03  | 已内置临时 SVG（导出位图） | `public/favicon.ico`                                                              | 含 16、32、48 三个尺寸                                    | 浏览器标签页、书签                                                                                                                          | 16 像素下仍可辨认，深浅标签栏都要清晰                                    | 由 A01 导出三个尺寸合成 ICO 后同路径覆盖                                                                                                                                                                                                                   |
| A04  | 已内置临时 SVG             | `public/images/icons/icon.svg`                                                    | 矢量，1:1，满版方形                                       | 运行时不直接引用，是 A05–A07 的源文件                                                                                                       | 满版底色，图形放在中央 80% 安全区内                                      | 同路径覆盖，然后重新导出 A05–A07                                                                                                                                                                                                                           |
| A05  | 已内置临时 SVG（导出位图） | `public/images/icons/icon-192.png`                                                | 192×192 PNG                                               | PWA 清单、推送通知图标与角标、页面图标声明                                                                                                  | 满版底色，不依赖页面主题                                                 | 由 A04 导出后同路径覆盖                                                                                                                                                                                                                                    |
| A06  | 已内置临时 SVG（导出位图） | `public/images/icons/icon-512.png`                                                | 512×512 PNG                                               | PWA 清单（同时用作 maskable 图标）、页面图标声明                                                                                            | 满版底色；系统会裁成圆形或圆角，图形须在中央 80% 内                      | 由 A04 导出后同路径覆盖                                                                                                                                                                                                                                    |
| A07  | 已内置临时 SVG（导出位图） | `public/images/icons/apple-icon.png`                                              | 180×180 PNG，不透明                                       | iOS 主屏幕图标（`/apple-touch-icon.png` 也指向它）                                                                                          | 必须不透明，iOS 会给透明区域填黑                                         | 由 A04 导出后同路径覆盖                                                                                                                                                                                                                                    |
| A08  | 已内置临时 SVG             | `public/images/logo/wordmark-light.svg`                                           | 矢量，484×130（约 3.7:1）                                 | README 顶部（浅色模式）；站内尚未使用，站内字标是文字渲染（`src/components/elements/brand/brand.tsx`）                                      | 深色字，用于浅色背景                                                     | 同路径覆盖；如要在站内使用，需按主题切换 A08 / A09                                                                                                                                                                                                         |
| A09  | 已内置临时 SVG             | `public/images/logo/wordmark-dark.svg`                                            | 矢量，484×130（约 3.7:1）                                 | README 顶部（深色模式）；站内尚未使用                                                                                                       | 浅色字，用于深色背景                                                     | 同 A08                                                                                                                                                                                                                                                     |
| A10  | 已内置临时 SVG（动态生成） | `src/server/ops/badge/templates/*.tsx`，访问路径 `/api/ops/badge/<模板>`          | 分享图 1200×630；另有 Discord、方形等尺寸，由请求参数决定 | 全站 Open Graph / Twitter 分享图、博客与对比页封面、可嵌入徽章                                                                              | 模板自带深色和浅色两套配色（`src/server/ops/badge/lib/theme.ts`）        | 无需换文件：替换 A01 后自动更新；品牌名取自 `NEXT_PUBLIC_APP_NAME`。若要定制版式或品牌色，改模板和 `theme.ts`（其中 `brandRed` 等强调色沿用旧配色，待品牌色确定后调整）                                                                                    |
| P01  | 占位符                     | `public/images/placeholders/WANMO_ASSET_PLACEHOLDER_DOCS_CHAT_OVERVIEW.svg`       | 2550×1280（约 2:1）                                       | 文档「聊天 → 快速开始」首图（`/docs/chat/getting-started`）                                                                                 | 原图为深色界面截图；建议提供深色主题截图，四周无需留白                   | 用 Wanmo 站点重新截取聊天主界面，存为 `public/images/docs/chat-overview.webp`，把 `src/components/pages/docs/chat/content/getting-started-content.tsx` 里的 `src` 改回该路径并核对 `width`/`height`，然后删除占位文件                                      |
| P02  | 占位符                     | `public/images/placeholders/WANMO_ASSET_PLACEHOLDER_DOCS_DISCORD_INVITE_MENU.svg` | 486×397（约 1.2:1）                                       | 文档「平台 → Discord 奖励」邀请步骤配图（`/docs/platform/discord-rewards`）                                                                 | 原图为 Discord 深色界面截图                                              | 待 Wanmo 有自己的 Discord 服务器后，截取其频道右键菜单，存为 `public/images/docs/discord-invite-menu.webp`，改回 `src/components/pages/docs/platform/content/discord-rewards-content.tsx` 的 `src`；若不运营 Discord，应连同该文档页一并下线               |
| P03  | 已撤下 | 博客 `agent-ready` 评分占位图 | 1472×1486 | 原 `/blog/agent-ready` | — | Wanmo 实测后再发布评分与截图 |
| P04  | 占位符 | `public/images/placeholders/WANMO_ASSET_PLACEHOLDER_DOCS_CONSENTS_DIALOG.svg` | 560×1105 | 文档「平台 → 供应商同意」的确认弹窗 | 深色界面 | 用 Wanmo 弹窗截图替换，再更新 `consents-content.tsx` 的图片路径及尺寸 |

## 已移除、未设占位的素材

这些素材属于原项目自身的账号或收录记录，换个名字放在 Wanmo 上会构成不实声明，所以直接移除，没有放占位图。需要时按下表补回。

| 编号 | 原素材                                                                           | 现状                                                                | 补回方式                                                                                                         |
| ---- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| R01  | 页脚「收录于」目录徽章（约 400 条链接、36 个本地徽章图）及 `/listed-on` 页面内容 | 列表清空，页脚不再渲染该区块，`/listed-on` 仍可访问但为空           | Wanmo 被某目录收录后，在 `src/components/layout/nav/footer-badges.ts` 添加条目，徽章图放 `public/images/badges/` |
| R02  | 博客文章「featured-on」及其外链徽章图                                            | 文章与 18 种语言文案已删除                                          | 有真实收录后重写                                                                                                 |
| R03  | `public/images/logo/logo.gif`、`logo.webp`（旧 Logo 动图与 WebP）                | 已删除，站内无引用                                                  | 如需动图 Logo，由设计提供后放回同目录                                                                            |
| R04  | `public/ads.txt` 与页面里的 AdSense 账号声明                                     | 已删除；账号改由 `NEXT_PUBLIC_ADSENSE_ACCOUNT` 配置，未设置时不输出 | 开通 Wanmo 自己的 AdSense 后设置该变量并新建 `public/ads.txt`                                                    |
| R05  | `public/<key>.txt`（IndexNow 校验文件）与 `.env.public` 里的密钥                 | 已删除并置空                                                        | 为 `wanmo.ai` 生成新密钥，放 `public/<key>.txt` 并填入 `INDEXNOW_KEY`                                            |
| R06  | `public/images/icons/nevika.png`                                                 | 随 Nevika 接入指南一并删除                                          | 恢复该指南时放回                                                                                                 |

## 保留未动的图片

- `public/images/docs/` 下其余 32 张文档截图是功能界面的局部截图，画面里没有品牌名或 Logo，保持原样。其中的模型名、价格等为示例数据，正式上线前可视需要用 Wanmo 站点重截。
- `public/images/icons/` 下的第三方应用与模型厂商图标（SillyTavern、OpenAI 等）是接入指南里对应产品的标识，不属于 Wanmo 品牌资产。

## 待取证的第三方客户端图标

下列接入教程暂时用产品名文字代替图标（`src/components/pages/docs/guide-icon.tsx` 的 `TEXT_MARKS`）。从表中的官方来源取到原版 SVG，并登记来源、版本和使用条件之后，放入 `public/images/icons/`，在 `setup-guides.ts` 给对应教程补上 `logoSrc`，再从 `TEXT_MARKS` 删除该项。不要用母公司或模型厂商的图标顶替客户端。

| 教程 slug     | 现状         | 官方来源（待核对授权范围）                                                                   |
| ------------- | ------------ | -------------------------------------------------------------------------------------------- |
| `dsh-desktop` | 文字 `DSH`   | Dataelem 维护者仓库 `dataelement/dsh-desktop` 的 `docs/images/readme-logo-black-rounded.svg` |
| `amp`         | 文字 `Amp`   | Amp 官网 `https://ampcode.com/favicon.svg`                                                   |
| `goose`       | 文字 `Goose` | Goose 项目仓库 `aaif-goose/goose` 的 `documentation/static/img/logo.svg`                     |
| `pi`          | 文字 `Pi`    | Pi 官网 `https://pi.dev/`，可用 SVG 与授权范围待人工核实                                     |

## 导出位图的方法

仓库依赖里已有 `sharp`，可以直接用它从 SVG 导出 PNG。在仓库根目录运行（示例为导出 512×512 的 `logo.png`，其余尺寸同理）：

```bash
bun -e 'import sharp from "sharp"; await sharp("public/images/logo/logo.svg", { density: 600 }).resize(512, 512).png().toFile("public/images/logo/logo.png")'
```

`favicon.ico` 可用任意 ICO 工具由 16、32、48 三张 PNG 合成。
