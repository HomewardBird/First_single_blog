# 后端与发布任务清单

审查日期：2026-12-12

本项目是 Quartz 静态站点，没有常驻后端。任务按影响和紧急程度排列。

## P0

- [x] 修复评论审核警告计数，禁止普通访客伪造警告回复
- [x] 使用机器人账号和隐藏标记共同识别审核通知
- [x] 仓库名改为读取 `GITHUB_REPOSITORY`，保留本仓库作为本地兜底
- [x] 部署前执行类型检查、测试、依赖审计和完整构建
- [x] 部署后复核 `sw.js` 与字体的线上 `Cache-Control`
- [x] 将 Cloudflare Browser Cache TTL 改为“遵循现有标头”

## P1

- [x] 抽取审核脚本公共模块，统一词库解密和 GitHub API 调用
- [x] 审核脚本补充密钥格式、仓库名、警告标记和匹配测试
- [x] 移除自动封禁，审核工作流改用仅具备必要讨论权限的内置令牌（推送后生效）
- [x] 删除或弃用旧版 `moderate-comments.ts`（保留为兼容旧调用并标注弃用）
- [ ] 轮换并确认 `BANNED_WORDS_KEY` 已安全设置为仓库 Secret
- [x] 为部署恢复独立 CI 工作流
- [ ] 统一本地插件与锁定插件来源（当前构建/预构建按配置使用本地插件；锁文件仍留有上游来源记录，主要影响锁文件式插件管理）
- [ ] 在构建时自动生成 CSP 内联脚本哈希
- [ ] 修复换行和格式差异
- [x] 增加 COOP、CORP 和 HSTS 子域名响应头
- [x] 删除未实际使用的 CSP 埋点域名（保留 Mermaid 使用的 cdnjs）
- [x] 让 `push.bat` 按暂存变更范围选择本地检查，完整检查可用 `--full` 强制运行

## P2

- [ ] 清理仓库历史中的已删除 mp3 和超大字体
- [x] 检查并忽略个人 Obsidian 状态目录
- [ ] 为 Linux CI 提供独立视觉基线
- [ ] 为 Service Worker 版本号增加构建期自动化
- [ ] 将 `quartz/static-src/custom/index.js` 拆分模块并补类型检查
- [ ] 删除一次性脚本 `scripts/add-descriptions.mjs`

## 验证基线

- `push.bat` 默认对内容/文档改动只做暂存差异检查；代码改动才运行类型检查、测试和构建，依赖清单变化时才运行审计。传入 `--full` 可强制执行全套本地验证；GitHub CI 仍会在推送后运行。
- `npx tsc --noEmit`
- `npm test`
- `npm audit --omit=dev`
- `npm run site:build`
