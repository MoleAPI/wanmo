# Wanmo 首批 API 特性的前台缺口

2026-11-28。前台基线为 `wanmo` 的 `190632a7`（本工作树创建时的 `origin/dev`）。API 对照基线为 `bd33ba3a`，另只读查看了 `ClarenceDan/qc-turnstile` 正在开发的验证逻辑。Vertex 和 Imagen 的目标行为取自同日的《WANMO-API-MERGE-REVIEW》和评审列出的供体提交。下文的验收项均待目标 API 就绪后联调。

| 特性 | wanmo 最小改动 | wanmo-api 责任 |
|---|---|---|
| Turnstile | 优先修注册发码和绑定邮箱重发时的一次性凭证处理。沿用现有表单。 | 网关验证凭证并保留会话行为。控制台沿用自身的验证设置、登录及签到页面。 |
| Vertex 文本 Responses | API 验收通过后，在支持的模型详情页给出可复制的 Responses 示例。现有聊天可继续使用 Chat。 | 实现并发布按模型区分的协议支持，在已有渠道测试窗口验证。 |
| Imagen | 现有出图页可接 Images 的同步结果。部分成功时说明实际张数；若开放 Chat 多图或 Responses 出图，再补对应解析。 | 按请求协议返回图片，剔除无效结果，按有效图数结算。 |

## 1. Turnstile 验证

前台从公开状态读取 `turnstile_check` 和 `turnstile_site_key`。网关从查询参数 `turnstile` 取一次性凭证。登录、注册和联系表单把凭证放在发给 wanmo 的请求体里，wanmo 转发时将它放入网关查询参数。发邮件、启动 OAuth 的路径直接传查询参数。服务端验证密钥只归网关管理。

| 用户操作 | 网关调用 | 现状与建议 |
|---|---|---|
| 密码登录、注册 | POST `/api/user/login`、`/api/user/register` | 表单已接验证组件，提交失败会重置。保留登录后的二次验证流程。 |
| 注册时发送邮箱验证码 | GET `/api/verification` | 发码按钮只检查邮箱、发送中和倒计时，缺少“验证已完成”的条件。失败后也未清空凭证。按钮和处理函数都应检查，发码结束即清空，注册时取新凭证。 |
| 设置页绑定邮箱时发码 | 同上 | 首次发送已检查凭证，成功后仅启动倒计时。应同时重置验证，避免用户点重发时沿用已消费的凭证。 |
| 忘记密码、联系表单 | GET `/api/reset_password`、POST `/api/contact` | 已传凭证，请求结束会重置。验证覆盖的是申请重置邮件这一步。 |
| 匿名第三方登录、已登录绑定 | GET `/api/oauth/state` | 登录和注册页共用 OAuth 按钮，已传父表单凭证。网关仅对匿名启动验证；绑定时应保留登录会话。 |
| 控制台签到 | POST `/api/user/checkin` | 归 API 仓库的 `web/src/features/profile`。验证设置位于 `web/src/features/system-settings/auth`。均已有界面。 |

**定位。** wanmo 的 `src/components/pages/auth/`、`src/components/pages/legal/contact-form.tsx`、`src/components/pages/sidebar/settings/account-card.tsx` 对应上述表单。转发见 `src/server/auth/account/route.ts` 和 `src/server/ops/contact/route.ts`。API 路由和验证条件见 `router/api-router.go`、`middleware/turnstile-check.go`。

**验收。** 开关关闭时可直接提交；开启后，过期、组件出错或请求已消费凭证时应清除页面保存的凭证并允许重试。现有组件只绑定成功回调，需核对过期后按钮状态。开关开启但缺少公开站点密钥时应提示验证不可用。分别测试发码后注册、发码失败后重试、绑定邮箱重发、匿名 OAuth 和已登录绑定。工作分支的网关验证失败可返回 HTTP 200 加 `success:false`；页面应显示失败，不能进入“已发送”或跳转成功状态。

## 2. Vertex 文本 Responses

- **模型详情与接入文档。** `src/components/pages/navbar/models/detail/model-detail.tsx` 已读取 `supported_endpoint_types`，但除 Decisions 外，三种语言的调用示例均使用 Chat。`llms.txt` 和 `src/components/pages/docs/setup-guides.ts` 已提到 Responses，未提供按 Vertex 模型核实的调用。建议网关先为支持的文本模型准确公布 `openai-response`，详情页再为这些模型提供 `POST /v1/responses` 示例。请求用 `model`、`input`；原始 JSON 从 `output` 中取文本，SDK 示例可读 `output_text`。同时支持两种协议的模型保留 Chat 示例。
- **独立聊天。** `src/server/ai/chat/forward.service.ts` 当前转发到 `/v1/chat/completions`。首批只需让开发者能找到并使用新 API，无需迁移整个聊天页。如果要求在站内实际试用 Responses，需按能力选择协议，同时接入普通响应、流式文本事件、错误和工具调用 ID；只替换 URL 会留下不兼容的请求和结果读取逻辑。
- **控制台与验收。** API 仓库的 `web/src/features/channels/components/dialogs/channel-test-dialog.tsx` 已列出 Responses。当前核对的 Vertex 适配器 `ConvertOpenAIResponsesRequest` 仍返回未实现。先经正常网关入口测 Gemini 和支持的合作方模型，覆盖一次返回、流式完成、工具调用及结果 ID 配对、不支持的模型拒绝和既有 Chat/Messages 回归；再核对页面展示与实测一致。普通 Responses 的通过不能证明 compact 可用。

## 3. Imagen 返回格式与实际出图数

- **独立出图页。** `src/server/ai/image/image-submit.service.ts` 根据目录的 `metadata.imageParams.endpoint` 选协议。Images 路径可一次请求多张。`src/lib/ai/image/dispatch.ts` 遍历 `data[]`，读取 URL 或非空 `b64_json`，没有可用结果时提交服务报错。先确认 Imagen 的目录配置能选到已验证的端点。图片编码选项 `output_format` 与 Images、Chat、Responses 三种返回结构是两件事。
- **结果、历史与费用。** `src/hooks/ai/image-hook.ts` 分开保存请求张数与实际图片，历史按 `result.images.length` 累加，并通过请求 ID 回填费用。`src/components/pages/sidebar/image/image-result.tsx` 已按实际图片绘制结果，但“当前/请求”只出现在等待状态。建议仅在成功且少图时显示“请求 3 张，实际生成 1 张”。没有过滤原因时不推测原因。费用以网关结算记录为准。
- **聊天内出图。** Chat 图片解析支持结构化图片列表，但对文本中的 Markdown 图片只取首张。供体会把多图写成多段 Markdown。当前 Chat 构造器单次请求 1 张，批量由多次调用完成；若要支持一次返回多张，应在共用解析函数保留全部图片，同时覆盖聊天插图与独立出图调用方。若引入 Responses 图片协议，还需增加端点选择，并读取 `output[]` 中完成的 `image_generation_call` 结果。
- **流式范围。** `src/server/ai/image/upstream.ts` 当前将整个响应按 JSON 解析。`src/server/ai/chat/media/media-stream.ts` 会向聊天界面发送事件，但其出图调用仍取上游同步结果。最小方案保持同步。若页面明确需要上游流式预览，再按协议处理事件，并只把最终图片计入历史。
- **网关与控制台。** 当前 `GeminiImageHandler` 已跳过标记为过滤的项，但仍会把无图片数据的项加入结果并计算用量。应由网关统一过滤、保留媒体标记、按实际张数完成预扣后的结算。控制台沿用渠道测试和用量记录核对，不需要复制出图页。

**验收。** 用模拟上游返回 1 张有效图、1 个空项、1 个带过滤标记的项。请求 3 张时，页面、历史和最终结算都应为 1 张；全部为空或全部过滤时应提示失败，成功历史和最终出图费用均为零。网关按迁移评审覆盖 Images、Chat、Responses 各自的 JSON 和事件流：依次核对图片数组、聊天内容、Responses 输出项，以及对应结束事件。检查预览和最终事件不会重复计数。

**本次验证范围。** 已对照前后台源码、路由与迁移用例，并在隔离的 Bun 进程调用前台现有图片解析函数。混合 Images 样例（一个非空图片字段加两个空项）得到 1 项，全空得到 0 项；Chat 消息含两张 Markdown 图片时只得到 1 项。该检查验证字段提取，不涉及图片下载、真实账户、上游服务或账单。
