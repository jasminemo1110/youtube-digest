# Reusable Translation Architecture

这份文档记录一套可跨产品复用的翻译底层机制。它最初来自 YouTube
Digest 上游 `v1.2.0` 的全局语言显示功能，但目标不局限于 YouTube：未来
可用于 Xdigest、网页翻译，以及 AI 日语答疑助手中的多语言内容呈现。

## Status and evidence boundary

- 记录日期：2026-08-25。
- 已验证基线：`zarazhangrui/youtube-digest` 的 `v1.2.0`，commit
  `5462cae`。
- 上游版本已通过 62 项自动化测试、发布检查和扩展打包。
- 本文的“上游已实现”描述来自该版本源码。
- 本文的“可复用核心”和“产品适配器”是我们的架构建议，尚不代表它们已
  经进入当前 Mobai Fork 的 `main`。

## Why this should be a shared mechanism

不同产品看起来在翻译不同内容，但核心问题高度一致：

1. 从产品内容中提取可翻译的最小完整语义单元。
2. 为每个单元保留稳定身份，不让 AI 重建顺序或数据结构。
3. 小批次、按需地调用翻译服务，避免一次发送过多内容。
4. 严格校验返回值，只把译文写回对应的原文位置。
5. 缓存已验证的结果，并提供原文、译文和双语三种显示方式。
6. 在切换页面、目标语言或内容版本后，阻止迟到结果污染当前界面。

这套机制应当和 YouTube 字幕获取、X 帖子读取、网页 DOM 扫描、日语答疑
生成等产品逻辑分离。

## Verified upstream mechanism

### One display-language control

上游在侧边栏顶部提供一个统一控制：

```text
Original / 中文 / 双语
          |
          +-- Transcript
          +-- Overview
          +-- Notes
```

显示选择按 YouTube video ID 保存在 `chrome.storage.local`。新视频默认
`Original`，并只保留最近 50 个视频的选择。

当前上游只支持把内容翻译为简体中文。`targetLanguage` 在后台被限制为
`zh`；它还不是任意源语言和目标语言之间的通用翻译器。

### Stable segment contract

翻译请求不是整页 HTML，而是带稳定 ID 的结构化片段：

```json
{
  "segments": [
    { "id": "chapter-0-title", "text": "Why language learning matters" },
    { "id": "chapter-0-summary", "text": "The speaker explains..." }
  ]
}
```

模型只能返回相同 ID 的译文：

```json
{
  "segments": [
    { "id": "chapter-0-title", "text": "语言学习为什么重要" },
    { "id": "chapter-0-summary", "text": "演讲者解释了……" }
  ]
}
```

后台校验批次数量、ID 唯一性、文本长度和返回对齐关系。AI 不负责重建
时间戳、字幕段、笔记或页面结构。

### Two translation surfaces

上游把请求分成两类：

- `transcriptBatch`：完整语义字幕段；
- `interfaceBatch`：Overview 的标题、摘要、引用，以及 Notes 文本。

两类请求共用结构验证、Provider 调用和 `id -> translated text` 对齐机制，
但使用不同的 prompt section。

### Progressive batching

- 每个实际请求通常包含 3 个片段；后台允许 1–4 个片段。
- 队列按顺序执行，避免同时向 Provider 发出大量请求。
- 每批返回后立即渲染并写入缓存，不等待整份内容结束。
- 只翻译当前可见的 Transcript、Overview 或 Notes，隐藏栏目不消耗 token。

Transcript 还使用 `IntersectionObserver`：先翻译第一小批，再在字幕接近
可视区域时加入后续片段。Overview 和 Notes 则依次处理当前栏目中缺失的
片段。

### Cache and stale-response protection

缓存身份包含：

```text
document/video identity
+ target language
+ surface
+ stable segment ID
+ source text
```

原文变化后，旧译文不会被错误复用。字幕缓存和界面缓存随该视频的 Digest
记录保存在 `chrome.storage.local`。

`translationGeneration` 充当本次翻译世代标记。用户切换视频、显示模式或
重新开始翻译后，旧请求即使迟到，也不能覆盖当前界面。

### Safe rendering and data flow

```text
product adapter
  -> stable segments
  -> batch scheduler
  -> background/service worker
  -> request validation
  -> translation provider
  -> response alignment
  -> local cache
  -> Original / Translation / Bilingual renderer
```

API Key 留在扩展设置与本地存储中，不进入源码或翻译片段。译文在进入页面
前需要安全转义。

## Proposed reusable core

未来不应直接复制整份 `sidepanel.js`。更合理的边界是一套与产品无关的
translation core，再由不同产品提供 adapter。

### Core responsibilities

```text
translation-core
  - segment contract and validation
  - stable ID alignment
  - target-language-aware cache keys
  - sequential batch scheduling
  - viewport/lazy-work hooks
  - stale request invalidation
  - retry and failure state
  - provider boundary
  - safe three-mode rendering model
```

核心不应知道 `videoId`、Tweet DOM、YouTube tab 或日语语法题是什么。

### Recommended segment model

```js
{
  id: "stable-domain-id",
  text: "source text",
  surface: "transcript | overview | note | post | answer",
  sourceLanguage: "en",
  targetLanguage: "zh-CN",
  contextGroupId: "optional-neighboring-context",
  policy: "translate | preserve | annotate"
}
```

`policy` 很重要：专有名词、代码、URL、日语例句或学习目标文本不一定应该
被直接翻译。产品 adapter 应先决定教学和显示功能，再交给翻译核心。

### Recommended cache identity

通用版本不应把 `zh` 写死：

```text
schema version
+ document identity
+ source language
+ target language
+ surface
+ stable segment ID
+ source-text hash
+ prompt/policy version
```

加入 prompt 或 policy version，可以在翻译规则发生实质变化时安全失效旧
缓存。API Key、Provider 登录信息和浏览器会话不得进入缓存。

### Display state

把上游的 `currentTranscriptMode` 泛化为：

```js
displayMode      // original | translation | bilingual
sourceLanguage   // en, ja, zh-CN, ...
targetLanguage   // zh-CN, en, ja, ...
```

显示方式和目标语言是两个不同概念，不应继续绑定在 `zh` 或 Transcript 上。

## Product adapters

### YouTube Digest

Adapter 负责：

- 把原生字幕合并为保留时间戳的完整语义段；
- 使用视频 ID、语义段 ID、Note ID 和 Overview 字段身份；
- 决定哪些区域使用视口懒加载；
- 保持播放跳转、字幕证据和 Wordbook 身份不变。

Mobai Fork 的 Overview 已经一次生成并保存中英双语字段。因此整合上游时，
Overview 应直接切换已有字段，不再重复调用 `interfaceBatch`；Transcript 和
Notes 仍可复用通用翻译队列。

### Xdigest

Adapter 可以把以下内容转成稳定片段：

- 单条帖子正文；
- Thread 中每条帖子的独立 ID；
- 引用帖子；
- 图片说明或已获得的替代文本。

需要额外保护：

- `@handle`、URL、hashtag、数字和代码默认保留；
- 帖子编辑后通过 source-text hash 使旧翻译失效；
- 无限滚动时只翻译进入可视范围的帖子；
- Thread 顺序和帖子身份不能由 AI 重建；
- 目标可配置为英文、中文或双语，而不是固定中文。

### General web-page translation

普通网页需要额外的 DOM adapter，上游 `v1.2.0` 尚未实现这一层。它至少
需要：

- 提取标题、段落、列表项、表格单元格和图片说明；
- 排除脚本、样式、代码块、输入框、编辑器和不可见内容；
- 为 DOM 节点建立可恢复的稳定映射；
- 使用 `MutationObserver` 处理动态页面；
- 支持恢复原文，不破坏事件监听、链接和页面布局；
- 对登录页面、私人内容和超长页面设置明确的发送与容量边界。

### AI Japanese Q&A assistant

翻译核心可以负责多语言呈现和缓存，但不能替代答疑推理本身。Adapter 应把
回答拆成有教学意义的字段，例如：

- 学习者原问题；
- 简短结论；
- 日语例句；
- 中文或英文解释；
- 语法规则；
- 对比例句与纠错说明。

日语例句通常应标记为 `preserve`，中文或英文解释才进入 `translate`；必要时
假名、罗马音或语法标注应使用 `annotate`，不能被普通翻译覆盖。这样可以
避免把学习目标语言本身翻走。

## Non-negotiable invariants

1. AI 只返回 `id -> text`，不重建产品数据结构。
2. 时间戳、帖子 ID、Note ID、消息 ID 和学习记录 ID 始终由产品持有。
3. 原文永久可恢复；译文不能覆盖唯一的原始证据。
4. 默认只发送当前需要的最小内容和必要上下文。
5. 所有返回值都视为不可信输入：校验、限长、安全渲染。
6. 翻译缓存有 schema、容量、过期和失效边界。
7. Provider 与 API Key 可替换，产品数据身份不依赖 Provider。
8. 翻译失败应局部降级为原文，不能让整个页面不可用。

## Acceptance checklist for future reuse

- 同一片段在原文、译文、双语模式之间切换时身份不变。
- 切换目标语言后不会误用另一种语言的缓存。
- 内容修改后旧译文不会继续显示。
- 快速切换页面或文档时，迟到请求不会写入当前页面。
- 长内容按视口和小批次渐进处理，不会同时触发大量请求。
- Provider 返回缺失、重复、乱序或超长 ID 时被安全拒绝或局部降级。
- 刷新或重启后，已验证的本地缓存可以恢复。
- 原文、时间戳、帖子身份和学习记录始终可导出与追溯。
- 日语例句、代码、URL 等受策略保护的内容不会被普通翻译误改。
- 自动化测试之外，还在真实产品页面验证滚动、切换、复制和恢复原文。

## Open design decisions

在第一次跨项目抽取前，需要明确：

1. translation core 是共享源码包、各项目内的小模块，还是独立本地服务；
2. source language 是由产品已知、用户选择，还是自动检测；
3. 哪些缓存属于可再生成数据，哪些译文需要作为长期学习记录保留；
4. Xdigest 和日语答疑助手是否共用 Provider 设置，但保持各自的数据空间；
5. 网页私人内容发送到外部 Provider 前，需要怎样的显式提示和排除规则。

在这些问题确定之前，应先复用数据契约和不变量，不急于建立一个过早、过重
的共享服务。
