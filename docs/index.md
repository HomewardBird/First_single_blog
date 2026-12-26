---
title: 羽栖博客交接文档
---

# 羽栖博客交接文档

项目位于 `F:\First_single_blog`，使用 Quartz v5。先读本页、[工作进度与验收记录](工作进度.md) 和根目录 `README.md`，核对[任务计划](任务计划.md)，再以当前代码与 Git 状态为准。

**接手位置**　已完成手机阅读、深色配图、交互动效与截图基准验收。下一步优先真机核对横屏目录、宽表格和离线阅读。首页标题已启用霞鹜文楷子集，正文仍默认系统字体。没有新指示时，先汇报现状和优先级，等作者安排。

## 协作约定

- 中文简短沟通，及时说明正在做什么、发现什么、完成什么。常规技术细节自行处理，明显影响视觉、交互或加载成本的改动先讨论。
- 作者偏好简洁、统一、留白适当。优先复用现有字体和组件，避免重复入口、装饰卡片和额外字库。保留头图、彩蛋、主题圆形揭幕、切页淡入淡出及减少动态效果偏好。
- `content/` 同时是 Obsidian 仓库。保护文章原文、作品署名与链接、图片、隐藏文件、`.obsidian` 和未提交修改。不要批量格式化、恢复删除项或随意裁图。
- 未经授权不提交、推送、部署、检查线上站点或更新截图基准。报告区分本地浏览器、设备模拟、真机和未验证项。收尾只清理本轮临时产物，更新现有两份文档，避免逐轮重复记录。

## 首次核对

```powershell
Set-Location F:\First_single_blog
git -c core.quotePath=false status --short --branch --untracked-files=all
git log -1 --oneline
git diff
git diff --cached
git -c core.quotePath=false ls-files --others --exclude-standard
```

本轮接手基点为 `release-ver` 的 `da13023`。栏目迁移、图片换格式、归档样式和相关测试已在该提交中。每次接手重新检查未提交修改。

- `content/计算机入门指南/02 知识分享/` 下的 `02 资源搜索能力.md` 已改为前置点的同名文件。保留现状，不推断作者意图。
- `docs/` 删除的大量 Quartz 示例和教程属于此前清理。现有交接、进度与任务计划三份文档需保留。

## 当前页面与写作规则

| 页面 | 已确认的行为 |
| --- | --- |
| 首页 | 明暗插画、暖白文楷站名、细宋体引言。计算机入门指南置顶，普通文章瀑布流每页 12 篇，超过一页显示无框翻页，友链在末尾。保留精简布局，不恢复「最新文章／全部文章」横栏。 |
| 随笔与杂谈 | 导航名与目录名不同。地址 `/文章/`，入口 `content/文章/index.md`。按年倒序，上海时区中文日期，平铺已使用的标签，单选、窄屏换行，标题下不重复列标签。无标签文章仍在「全部」。 |
| 计算机入门指南 | `content/计算机入门指南/` 独立维护。800px 及以下用抽屉，801–1199px 保留左栏、页内目录默认收起，1200px 起宽屏布局。 |
| 关于 | `content/关于.md`。标题「关于羽栖」，隐藏面包屑和日期。居中介绍和致谢正文默认 17px，作品说明 13.6px。保留六位创作者的段落式致谢、作品链接、GitHub 和邮箱。 |
| 留言 | `content/留言.md`。原文居中，无介绍卡片和发布日期。保留联系方式和 Giscus。 |

**正文排版**　随笔和教程正文页在 `quartz/styles/_hb-reading.scss` 中单独设置。面包屑隐藏当前页和末尾分隔符，保留上级链接。800px 及以下按视口调整内外留白，390px 时正文宽约 337px。首页、栏目索引、关于和留言沿用原样式。

**段落、引用和图注**　随笔及教程正文的独立段落间距为 1em，普通引用保留细竖线与浅底。图片上方的居中说明、紧接图片段落的独立小字署名、`figcaption` 和紧随图片的斜体说明沿用统一字号。双图保留原顺序，在窄屏自动换行。普通段落不自动当作图注。

**分享网址**　见[英文链接与新文章写法](英文链接.md)。中文目录与索引键保留，文章使用 `/posts/`，专栏章节使用 `/guide/`。旧中文地址保留参数和锚点跳转。

**写作日期**　Linter 忽略「计算机入门指南」及其子目录，不自动填日期或整理格式。本机 Obsidian Linter 已开启保存时整理和停止编辑 5 秒后更新时间。缺少 created 时取本地文件创建日，已有值优先保留，旧文或同步文件请核对。其他设备需单独检查插件设置。手填时在正文开头的 YAML 属性中填写 `created: 2026-12-13`（换成实际写作日）。首页、归档和正文只显示写作日，按上海时区处理。缺失时不显示日期，归档放在「未注明日期」。同篇大改保留 created，按需更新 modified 供站点地图使用，独立新作另建文章。四篇旧随笔以迁移前显示的日期初始化，作者可按实际写作日校正。

**标签**　按主旨选一个，通常不超过两个。生活记经历，思考谈观点，文艺写作品感受，科技写技术体验。例如 `tags: [思考, 科技]`。这是写作建议，程序未限制新标签。生产构建为两个旧栏目、四篇旧文和旧彩蛋入口生成七个跳转，保留查询参数与锚点，不重建旧目录。

**摘要维护**　从仓库根目录运行 `node scripts/add-descriptions.mjs` 只预览固定清单。显式加 `--write` 会在预检后补写缺少的 description，不覆盖已有摘要。该脚本不参与生产构建。

**图片**　沿用 `content/images/` 与 Obsidian 语法，如 `![[雪景1.jpg|319]]`。生产构建按尺寸和体积生成高清预览，不裁切原件。灯箱按需加载原图，离线可回退至已加载预览。历史配图由作者决定构图，电源铭牌可读性待复核。

**长文目录**　沿用 Quartz 生成的章节。桌面目录突出当前章节，手机顶栏只显示当前章节，点按展开。顶部进度条按页面可滚动距离计算，随字号和图片布局更新，不写入阅读历史。逻辑在 `quartz/static-src/custom/scroll.mjs`，样式在 `quartz/styles/_hb-reading.scss`。

**交互动效**　`quartz/styles/_hb-ui.scss` 统一按压 100ms、淡出 140ms 和面板展开 220ms。调整淡出时间时同步检查 `spa.inline.ts` 的回退等待。静态截图关闭动效，另跑 `transitions.spec.ts` 检查动效与减少动态效果。

## 字体与性能

- 全站正文、导航和摘要默认系统字体。读者可在设置中自行下载并应用霞鹜文楷或思源黑体。阅读底色分明暗主题保存，按钮仅保留文字与选中高亮。
- 首页专栏和文章卡片标题默认文楷，读者的字体选择优先。`scripts/render-cards.mjs` 用 npm 开发依赖 `subset-font` 从现有 WOFF2 按 12 篇一组提取新增字符，浏览器按 `unicode-range` 请求。后页可复用前页分片。新文章随生产构建更新，正文长度不影响标题子集。
- 站名为独立两字子集。更换站名、引言字库或引言集合时核对 `scripts/banner-font.py`、`quartz/styles/_hb-banner-font.scss` 和 `banner-preloads.json`。日常发文不需要手动跑这个 Python 脚本。
- **正文分片仅为提议**。若获同意，用短随笔、长篇硬件教程、含公式文章比较默认方案与分片方案。测冷启动、跨文复用、回访、弱网和离线，记录字体请求数、传输字节、文字闪动、缺字及布局偏移。保留读者切换和取消选项。不要用首页 8.1 KiB 推算正文开销。

## 维护入口与验收

| 工作 | 文件 |
| --- | --- |
| 导航、首页、归档 | `quartz/components/CustomElements.tsx`、`content/index.md`、`quartz/static-src/custom/` 下的 `navigation.mjs`、`cards.mjs`、`page-content.mjs`、`masonry.mjs` |
| 字体、外观与样式 | 同目录 `fonts.mjs`、`appearance.mjs`，以及 `quartz/styles/custom.scss` 引入的 `_hb-*.scss` |
| 构建、图片、离线 | `quartz/cli/handlers.js`、`scripts/render-cards.mjs`、`scripts/optimize-article-images.mjs`、`quartz/static/lightbox.js`、`content/sw.js` |

`.node-version` 指定 Node 22.16.0，`.nvmrc` 指定 22。使用 npm 并安装开发依赖。编辑交互源码后运行 `npm run custom-js:build` 生成 `quartz/static/custom.js`。完整生产构建也会刷新它。构建前检查是否有其他进程写入 `public/`。`--serve` 跳过生产后处理，`npm run docs` 只预览文档。

```powershell
npm run site:build
npx tsc --noEmit --incremental false
npm test
npm run visual:smoke
npm run visual:test -- archive.spec.ts layout.spec.ts preferences.spec.ts performance.spec.ts transitions.spec.ts --update-snapshots=none
git diff --check
```

**页面渲染缓存**　默认生产构建把普通内容页的 HTML 快照保存在 `.quartz-cache/hb-pages/`，按输入目录隔离。Quartz 每次都会清空输出、扫描并解析全部文章，再计算嵌入、上下篇、反向链接与面包屑。依赖匹配时跳过普通页组件渲染，重新写入输出并运行图片后处理。首页、栏目、虚拟页、加密页和全站索引仍重新生成。`--serve` 和 `--watch` 不使用这份快照。改动会读取其他文章的组件时，同步检查 `quartz/plugins/pageTypes/pageCache.ts` 的依赖范围。

**增删改验收**　用 `npm run test:pages` 在临时目录生成测试站，与禁用缓存的完整构建对照。不要和其他 Quartz 构建同时运行，二者共用编译入口。该命令不改 `content/` 或 `public/`。

**媒体增量构建**　日常仍用 `npm run site:build`。`scripts/media-cache.mjs` 在 `.quartz-cache/hb-media/` 中保存头图、封面、正文预览编码结果、分享图与标题字体分片，按输入内容、处理选项和依赖版本校验。分享图由 `quartz/processors/ogCache.ts` 复用，文章或模板、字体、站点图标变更会重新生成。指定 `socialImage` 的文章沿用作者设置。每次构建输出命中和生成数，正文计数包含编码后因体积原因未采用的候选。目录已忽略，不随 Git 迁移。需要无缓存对照时使用以下 PowerShell 命令，跳过本轮页面和媒体缓存读写。

```powershell
$env:HB_NO_CACHE = '1'
try { npm run site:build } finally { Remove-Item Env:HB_NO_CACHE }
```

**离线更新**　保留现有 v21 缓存。索引与主脚本联网校验，已带指纹的预览命中后直接使用。普通无参数配图和封面先显示缓存再后台校验。断网只保证已成功缓存的资源，未看过的懒加载图片可能缺失。

需要全量回归时运行 `npm run visual:test -- --update-snapshots=none`。不用 `visual:baseline`。本地只读预览可使用 `http://127.0.0.1:4186/`，新会话先检查端口。若未运行，可用以下命令启动。

```powershell
$env:PORT = '4186'
node tests/visual/serve.mjs --read-only
```

该服务不模拟托管方缓存头。待办、已知差异和测试边界见[工作进度](工作进度.md)。

## 自动生成英文网址

在项目根目录已被 Git 忽略的 .env 中填写 `DEEPSEEK_API_KEY=你的密钥`。执行 push.bat（含 --full）时，仅向 DeepSeek 发送文章、计算机入门指南中缺少 englishSlug 和 englishTitle 的公开文章标题（无标题时用文件名），可能产生 API 费用。生成的 englishSlug 写回原文头部，改标题时保留。未配置时沿用原发布行为。配置后请求失败或重名会停止发布，可手填 englishSlug 再试。单独运行 `node scripts/name-posts.mjs` 只统计，加 `--write` 可生成并保存，不推送。
