# 交接文档（HANDOFF）

> 用途：新对话 / 新接手者快速恢复上下文。最后更新：2026-12-11。
> 项目：`F:\First_single_blog`（Quartz v5 数字花园博客），线上 <https://homewardbird.dpdns.org>。

---

## 0. 一句话现状

性能与可访问性（P0）全部完成；SCSS 分层（P1-5）全部完成；JS 模块化（P1-6）完成了彩蛋/音乐两个按需模块，设置面板重逻辑**主动暂缓**。所有改动已本地提交在 `release-ver` 分支，**尚未 push / 部署**。工作区干净。

- 当前 HEAD：`a1efdc3`（docs: P1-5 完成…）
- 基线标签：`baseline-2026-12-05`（P0 完成时的快照，可回滚）
- 未部署：以上全部改动只在本地 git，线上仍是旧版。

---

## 1. 部署与构建（重要）

- **部署**：运行 `push.bat`。它只做 `git add .` → `git commit -m "update blog"` → `git push origin HEAD:release-ver`；**服务器端负责构建**。
- **因此**：生成的 `quartz/static/custom.js` 必须提交（服务器不跑本地脚本）。同理 `.quartz/plugins/*/dist` 是提交进仓库的。
- **本地完整构建**：`npm run site:build`
  = 先用 esbuild 打 `quartz/static-src/custom/index.js` → `quartz/static/custom.js`，再 `node quartz/bootstrap-cli.mjs build`，输出到 `public/`（已 gitignore）。
- 只改 TS/SCSS 时也可 `node quartz/bootstrap-cli.mjs build`，但**改了 JS 源码必须先** `npm run custom-js:build`（或直接 `npm run site:build`）。

---

## 2. 已完成

### P0（全部完成）
- **P0-1 灯箱按需加载**：灯箱拆到 `quartz/static/lightbox.js`，仅文章页含图片时动态注入。
- **P0-2 contentIndex 拆分**：
  - `contentIndexSlim.json`（约 15KB，无正文）每页立即拉取，供目录树 / 最新文章 / 上下篇。
  - `contentIndex.json`（145KB，含正文）仅打开搜索时懒加载（`fetchSearchIndex()`）。
  - 插件 `content-index` / `search` 的源码与 `dist` 都已改并提交。
- **P0-3 基线**：commit + tag `baseline-2026-12-05`。
- **P0-4 可访问性**：抽屉/设置 Esc 关闭、焦点陷阱、`:focus-visible`、skip link、`prefers-reduced-motion` 全覆盖。
- 另：字体缓存头、`custom.js` 缓存冲突修复、背景图 head 内预热、入场动画减负。

### P1-5 SCSS 分层（全部完成）
- `custom.scss` 现仅约 25 行：一堆 `@use` + 空 `@layer quartz-custom {}`。
- 21 个 `quartz/styles/_hb-*.scss`（mixins/vars/base/bg/home/shell/theme-text/title/cards/responsive/topbar/mobile/panels/rail/mobile-ext/details/egg/sections/nav-content/ui/polish）。
- `!important` 清理：分 7 批移除约 350/442（≈79%）。**剩余 92 处是必要的**：
  - 布局覆盖（`nav-content` 68、`_hb-shell` 1、`_hb-rail` 1）——去掉会破版，已验证；
  - `prefers-reduced-motion`（polish 8、details 3、cards 2、egg 1、ui 3）——必须压动画；
  - 隐藏插件重复 UI（ui 2）；
  - mixins 2 处只是注释。
  - **不要**再尝试删 `nav-content` 里那 68 处，除非重写布局/去掉内联依赖。

### P1-6 JS 模块化（部分完成）
- 第 1 步：源码迁到 `quartz/static-src/custom/index.js`，esbuild 打包成 `quartz/static/custom.js`。
- 第 2 步：
  - [x] 彩蛋 → `quartz/static/egg.js`（空闲/首次交互加载）
  - [x] 音乐 → `quartz/static/music.js`（空闲/打开设置面板加载；`window.__music`、`window.__hbCreateToast`、`window.__hbSyncMusicUI` 为跨模块接口）
  - [ ] 设置面板重逻辑 / 其它特效：**暂缓**（见下）
- 首屏 `custom.js` 变化：145.5KB → 86.3KB。
- 新增文件都要在 `content/_headers` 里加 `Cache-Control: public, max-age=0, must-revalidate`（未带 hash，否则会被 1 年 immutable 卡住）。已加：`custom.js`、`lightbox.js`、`egg.js`、`music.js`。

---

## 3. 剩余任务

| 项 | 状态 | 说明 / 风险 |
|---|---|---|
| **P1-6 设置面板重逻辑** | 暂缓 | 与顶栏核心按钮、每次 SPA 重建菜单深度耦合；且**没有打开设置面板的自动测试**，拆坏不会被发现。若要做：先补交互测试，再拆。 |
| **P1-6 第 3 步** 统一 nav/cleanup | 未做 | 统一 `nav` 事件、幂等初始化、清理零散监听。 |
| **P1-7 自定义 UI 插件化** | 未做 | 顶栏/抽屉/背景从 core 移到本地插件；风险高、对用户不可见。 |
| **P1-8 SW 版本化** | 未做 | Workbox 式缓存策略；写错会白屏/卡旧版，需谨慎。 |
| **P2-9 Lighthouse CI** | 未做 | 移动端 LCP/INP/CLS 预算门禁。 |
| **P2-10 季度升级** | 未做 | 每季度看 Quartz release notes。 |
| **补内容** | 未做 | **对"首页显得空"最有效**；用户自己写，AI 不代笔。 |

另有两个**待用户决定**：
1. 两个可选字体 `public/fonts/lxgwwenkai-regular.ttf`(25.5MB) + `noto-sans-sc-variable.ttf`(17.7MB) 共约 42MB。默认访客不加载（只有字体选择器选它才用），只占部署体积。不用可从仓库删除。
2. 是否部署（`push.bat`）。

---

## 4. 命令速查

```bash
# 本地完整构建（改了 SPA/JS 源码后必须）
npm run site:build

# 只打包 custom.js 源码
npm run custom-js:build

# 单元测试（jsdom）
npm test
# 说明：当前 154 测试 / 140 通过 / 14 失败。这 14 个是既有的 jsdom fetch 资源问题，
# 与改动前完全一致，不是回归。lightbox 9/9 通过。

# 视觉回归（13 张：4 页 × 浅/深 + 手机首页/文章 + 抽屉 + 设置 + 搜索）
npm run visual:test
# 更新基线（仅在确认视觉变化是预期时）
npm run visual:baseline

# 部署（会 commit + push）
push.bat
```

---

## 5. 工程约定与踩坑（务必看）

1. **构建前先清残留进程**：如果之前开过 `npx quartz build --serve` 或 `bootstrap-cli.mjs build --serve`，会占用 `public/` 导致 `ENOTEMPTY`。先结束这些 node 进程，再 `rm -rf public`，然后构建。
2. **不要对老文件跑 `prettier --write`**：`custom.test.ts`、`index.js` 等会重排大量无关代码，产生巨大 diff。只做最小手工编辑。
3. **手机截图会偶发抖动**：`mobile-home` / `essay` 偶尔整页差异，**单独重跑**若通过即为 flake；`mobile-drawer` 的失败通常是真回归。
4. **视觉测试稳定性**：已用注入 CSS 关动画、`#quartz-root` 强制 opacity 1、隐藏 `#random-quote` 与 `.giscus`、固定时钟、等 `document.fonts.ready`。
5. **改插件源码**：构建读的是 `.quartz/plugins/*/dist`。当前 `content-index` / `search` 的 dist 已改好并提交。若要再改插件 src，需要重建 dist；本地没有 tsup，之前用根目录 esbuild 的临时脚本完成，插件本地 node_modules 已删（需要时重装）。**不要**把插件 `node_modules` 提交。
6. **新拆出的静态 JS**：记得在 `content/_headers` 加 `max-age=0, must-revalidate`，并在对应测试里 `readFileSync + window.eval`（参考 `lightbox.test.ts`、`custom.test.ts` 对 `egg.js` 的写法）。
7. **SCSS `@use` 顺序**：所有 partial 的 CSS 在 `@use` 处按顺序输出，必须保持 `custom.scss` 里的 `@use` 顺序以维持层叠顺序。每个 partial 内部都包 `@layer quartz-custom {}`（同名层按源码顺序合并）。
8. **未知函数检查**：拆模块后主文件不能再引用被移走的函数（例如曾出现 `initEasterEggs is not defined`）。构建后 `grep` 一下确认。

---

## 6. 关键文件

```
quartz/static-src/custom/index.js      ← custom.js 源码（改这里）
quartz/static/custom.js                ← esbuild 产物（会提交，别手改）
quartz/static/lightbox.js | egg.js | music.js   ← 按需模块
quartz/styles/custom.scss              ← 仅 @use 入口
quartz/styles/_hb-*.scss               ← 21 个 partial
quartz/components/{Head,CustomElements,renderPage}.tsx
quartz/components/scripts/spa.inline.ts
quartz/static/custom.test.ts | lightbox.test.ts
tests/visual/{visual,interactions}.spec.ts + *-snapshots/
playwright.config.ts
content/_headers                       ← 缓存规则（会复制到 public）
TODO.md                                ← 详细待办清单
```

---

## 7. 新对话怎么继续

把本文件路径发给新会话即可。建议下一步优先级：
1. 先让用户决定：**是否 push 部署**、**是否删 42MB 字体**。
2. 若继续开发：P1-6 第 3 步（nav/cleanup）> P1-8 SW > P1-7 插件化。
3. 若目标是"更好看/不显空"：优先**补内容**，而不是继续重构。
