# YouTube Digest 项目约定

## Fork 与分支

- `origin` 是茉白维护的公开 Fork：`jasminemo1110/youtube-digest`。
- `upstream` 是 Zara Zhang 的原始项目：`zarazhangrui/youtube-digest`。
- `main` 始终保持为可加载、可测试、可公开发布的茉白版本，并跟踪 `origin/main`。
- 上游更新先获取并审查，再合并到茉白版本；不得用 force push 改写已公开历史。
- 不确定或实验性改动使用 `codex/` 或语义清楚的 feature 分支，验证后再进入 `main`。

## 产品与数据边界

- 项目是无构建步骤的 Chrome Manifest V3 扩展。
- 字幕来自 Supadata 返回的 YouTube 原生字幕轨道；当前没有无字幕视频的本地 ASR 回退。
- AI 功能使用用户自带密钥，密钥只保存在 `chrome.storage.local`，不得进入源码、提交、日志、截图或发布 ZIP。
- 茉白版本的长期功能包括双语 Overview、对齐翻译、保守的字幕纠错、语境 Explain 和统一 Wordbook。
- 字幕文本、时间戳、视频 ID、语义分段 ID 和 Wordbook 稳定 ID 属于数据身份，不得在 AI 处理或迁移时随意重建。
- AI 返回值一律视为不可信输入，必须校验结构、限制长度并安全渲染；确凿纠错应保留原始字幕证据。

## 主要文件

- `background.js`：Supadata、AI Provider、缓存、Notes 和 Wordbook 的后台协调。
- `sidepanel.js`：视频阅读、翻译、Explain、Notes、Wordbook 与导出交互。
- `wordbook.js`：学习记录校验、稳定 ID、兼容升级与 Markdown 导出。
- `settings.js` / `options.js`：Provider 设置、本地密钥和设置迁移。
- `prompts/`：分析、翻译、解释与 Note 清理提示词。
- `scripts/check-release.sh`：发布白名单、引用完整性和敏感信息检查。
- `scripts/package-extension.sh`：生成可发布 ZIP；`dist/` 不进入 Git。

## 开发与验证

- 每个独立且已验证的逻辑改动及时提交；精确添加文件，不使用 `git add -A`。
- 基础测试：`npm test`。
- 公开发布检查：`npm run check`。
- 发布包验证：`npm run package`。
- 涉及 YouTube DOM、字幕、播放跳转或扩展交互的改动，还需要 Load unpacked 后在真实 `youtube.com/watch` 页面验证。
- 打包成功不等于已经创建 GitHub Release；发布前需单独核对版本、ZIP、校验值和远程 Release 状态。
