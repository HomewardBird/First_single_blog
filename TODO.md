# 前端体验优化计划（P0 → P2）

> 记录待办，避免遗忘。完成一项就把 `[ ]` 改成 `[x]`。
> 构建：`node quartz/bootstrap-cli.mjs build`（输出到 `public/`，已被 git 忽略）。
> 部署：`push.bat` → 推 `release-ver` 分支，由服务器构建。

---

## P0 立即做（低风险，1–2 天/项）

- [x] **P0-1 JS 按需加载（部分完成）**
  已把最独立的**图片灯箱**（约 17.5KB）从 `custom.js` 拆出为 `quartz/static/lightbox.js`，仅在"非首页且正文含图片"时动态注入；`custom.js` 由 145KB → 129KB（gzip 42.6KB → 38.6KB）。
  - 未拆：音乐、季节特效、设置面板。它们与设置 UI / 全局状态耦合较深，全量拆成模块风险高，留到 P1-6 模块化一起做。

- [x] **P0-2 contentIndex 瘦身 / 分源**
  拆成两份：`contentIndexSlim.json`（约 15KB，无正文，供目录树/最新文章/prev-next 每页立即拉取）与 `contentIndex.json`（145KB，含正文，仅打开搜索时懒加载 `fetchSearchIndex()`）。
  - explorer / graph / custom.js 走 slim；search 走完整索引且改为按需初始化。

- [x] **P0-3 核心改动拍基线**
  已 `git commit` 并打标签 `baseline-2026-12-05`，记录当前核心 fork 改动，方便回滚 / 对比。
  - 后续可再做：添加 `upstream` remote、把改动整理成 `patches/`（当前仅做了基线快照）。

- [x] **P0-4 可访问性补齐**
  - [x] 抽屉 / 设置面板 Esc 关闭
  - [x] `:focus-visible` 全局样式
  - [x] 焦点陷阱（Tab 在打开的抽屉/面板内循环）
  - [x] Skip link（跳到正文）
  - [x] `prefers-reduced-motion` 全覆盖（统一降级动效）

---

## P1 结构性（2–5 天/项，需视觉回归）

- [x] **P1-5 SCSS 分层**
  把 5400+ 行拆成 `tokens / layout / components / themes / motion`，用 `@use`，并用 `@layer` 压低 `!important`。
  - [x] 安全网：Playwright 视觉回归基线（4 页 × 浅/深，`tests/visual`）
  - [x] 第 1 步：抽出 `@mixin dark` / `@mixin fc-override` 到 `_hb-mixins.scss`，整体包 `@layer quartz-custom`（视觉 8/8 通过）
  - [x] 第 2 步：按连续区块拆 partials（`tokens / layout / components / themes / motion`）
    - [x] `_hb-vars`（字体变量）、`_hb-mixins`（dark / fc-override）
    - [x] `_hb-base`（基础排版）、`_hb-bg`（加载/背景/遮罩）
    - [x] `_hb-home`（侧栏/首页布局）、`_hb-shell`（毛玻璃/暗黑/音乐/响应式）
    - [x] `_hb-theme-text`（字体颜色模式）、`_hb-title`（首页标题/彩蛋）
    - [x] `_hb-cards`（友链/公告/卡片/动效/书架三卡）
    - [x] `_hb-responsive`（首页/书架 ≤800px）、`_hb-topbar`（顶栏/汉堡/遮罩）
    - [x] `_hb-mobile`（移动端适配/平板抽屉）
    - [x] `_hb-panels`（图片对齐/搜索弹窗/音量+循环按钮）
    - [x] `_hb-rail`（左侧栏 Grid/平板双栏/左栏链接/导航精致化/右栏/侧栏 fixed/顶栏快捷按钮/主题按钮）
    - [x] `_hb-mobile-ext`（移动端适配/禁用插件 explorer/面板顺序/右栏隐藏/隐藏目录按钮）
    - [x] `_hb-details`（键盘焦点环/灯箱/spinner/GPU 降级/回到顶部/锚点/阅读进度/reduced-motion/移动端最终覆盖）
    - [x] `_hb-egg`（面包屑 hover/提示气泡/彩蛋入口/鸟诗等）、`_hb-sections`（上下篇/公式/公告/焦点/首页头图/卡片）
    - [x] `_hb-nav-content`（C 方案顶部导航/文章列表/CS 页/置顶卡/友链/翻页/封面卡）
    - [x] `_hb-ui`（进度条/页面转场/手机端抽屉）、`_hb-polish`（PREMIUM POLISH 全部打磨）
    - [x] 视觉测试隐藏 giscus 消除偶发抖动
    - [x] 拆分完成：`custom.scss` 现仅为 `@use` 入口 + 空 `@layer`（约 25 行）
  - [x] 第 3 步：分批去掉 `!important`（批 1–7，共移除约 350/442 ≈ 79%，每批视觉 13/13 通过）
    - 剩余 92 处均为**必要**：布局覆盖（`nav-content` 68、`_hb-shell` 1、`_hb-rail` 1，去掉会破版）、`prefers-reduced-motion`（`_hb-polish` 8、`_hb-details` 3、`_hb-cards` 2、`_hb-egg` 1、`_hb-ui` 3，必须用 important 压动画）、隐藏插件重复 UI（`_hb-ui` 2）、`_hb-mixins` 2 处只是注释

- [ ] **P1-6 JS 模块化**
  拆成 8–10 个模块，统一 `nav` 事件 + cleanup，停止各处零散 `querySelector` 绑定，做幂等初始化。
  - [x] 第 1 步：源码移到 `quartz/static-src/custom/index.js`，用 esbuild 打包回 `quartz/static/custom.js`（行为不变，测试+视觉 4/4 通过）
  - [ ] 第 2 步：逐个抽出独立模块，每次提交单独验证
    - [x] 彩蛋 → `static/egg.js` 按需加载（首帧后空闲 / 首次交互触发；`custom.js` 113.6KB→94.6KB）
    - [x] 音乐 → `static/music.js` 按需加载（首帧后空闲 / 打开设置面板触发；`custom.js` 94.6KB→86.3KB，−8.3KB）
    - [ ] 设置面板重逻辑 / 其它特效（暂缓：与核心按钮/导航重建深度耦合，且无打开面板的交互测试覆盖，拆分风险高）
  - [ ] 第 3 步：统一 `nav` 事件与 cleanup，幂等初始化

- [ ] **P1-7 自定义 UI 插件化**
  顶栏、抽屉、背景层从核心 `CustomElements.tsx` / `renderPage.tsx` 挪到本地 component plugin，不再改 core。

- [ ] **P1-8 SW 缓存版本化**
  参考 Workbox：hashed 静态资源 CacheFirst、HTML NetworkFirst（已用网络优先）、索引/图片 StaleWhileRevalidate，缓存版本化 + 离线页。

---

## P2 长期

- [ ] **P2-9 Lighthouse CI 门禁**
  移动端 LCP / INP / CLS 预算，部署前自动跑。

- [ ] **P2-10 季度升级**
  每季度看一次 Quartz release notes，跑 `plugin doctor`，不追每个 minor。

---

## 额外建议（性价比高，先做）

- [ ] **补内容**（最有效）
  - 多写文章；首页加"关于我 / 站点入口"区块，现在首页只有 1 张文章卡 + 1 个友链，显得空。
- [x] **顶栏滚动隐藏 / 上滑显现**
  桌面端下滑收起、上滑露出，回到顶部常显；移动端不启用。
- [x] **文章页阅读进度条 + TOC 当前小节高亮**
  阅读进度条与 Quartz 自带 TOC 当前小节高亮均已存在。
- [x] **图片灯箱动效打磨**
  已有开合过渡与缩放动画。

---

## 备注

- 本库/项目只有用户本人可写；本文档为交付物，按用户要求保留。
- 未经明确同意，不做 `git commit` / `push`。
