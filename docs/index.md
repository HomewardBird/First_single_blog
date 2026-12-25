---
title: 羽栖博客交接文档
---

# 羽栖博客交接文档

项目位于 `F:\First_single_blog`，使用 Quartz v5。先读本页、[工作进度与验收记录](工作进度.md) 和根目录 `README.md`，再以当前代码与 Git 状态为准。

**接手位置**　首页标题已启用霞鹜文楷子集。最近讨论的是能否让正文也自动使用文楷，尚未决定，更未启用。继续前先确认作者要不要做本地对照实验。没有新指示时，先汇报现状和优先级，等作者安排。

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

交接时为 `release-ver`，HEAD `2f21d2b`，暂存区空，工作区有大量未提交改动。尤其核对以下成对变化。

- 旧栏目删除与 `content/文章/` 新增，硬件图片换格式及文章引用。新目录、`quartz/styles/_hb-archive.scss`、`scripts/optimize-article-images.test.ts`、`tests/visual/archive.spec.ts` 均未跟踪，单看 diff 会漏掉。
- `content/计算机入门指南/02 知识分享/` 下的 `02 资源搜索能力.md` 显示删除，另有前置点的同名文件。保留现状，不推断作者意图。
- `docs/` 删除的大量 Quartz 示例和教程属于此前清理。保留本页和进度记录即可。

## 当前页面与写作规则

| 页面 | 已确认的行为 |
| --- | --- |
| 首页 | 明暗插画、暖白文楷站名、细宋体引言。计算机入门指南置顶，普通文章瀑布流每页 12 篇，超过一页显示无框翻页，友链在末尾。保留精简布局，不恢复「最新文章／全部文章」横栏。 |
| 随笔与杂谈 | 导航名与目录名不同。地址 `/文章/`，入口 `content/文章/index.md`。按年倒序，上海时区中文日期，平铺已使用的标签，单选、窄屏换行，标题下不重复列标签。无标签文章仍在「全部」。 |
| 计算机入门指南 | `content/计算机入门指南/` 独立维护。800px 及以下用抽屉，801–1199px 保留左栏、页内目录默认收起，1200px 起宽屏布局。 |
| 关于 | `content/关于.md`。标题「关于羽栖」，隐藏面包屑和日期。居中介绍和致谢正文默认 17px，作品说明 13.6px。保留六位创作者的段落式致谢、作品链接、GitHub 和邮箱。 |
| 留言 | `content/留言.md`。原文居中，无介绍卡片和发布日期。保留联系方式和 Giscus。 |

**标签**　按主旨选一个，通常不超过两个。生活记经历，思考谈观点，文艺写作品感受，科技写技术体验。例如 `tags: [思考, 科技]`。这是写作建议，程序未限制新标签。四篇迁移文章用 `modified` 保留原日期，修改会影响排序。生产构建为两个旧栏目及四篇旧文生成跳转，不重建旧目录。

**图片**　沿用 `content/images/` 与 Obsidian 语法，如 `![[雪景1.jpg|319]]`。生产构建按尺寸和体积生成高清预览，不裁切原件。灯箱按需加载原图，离线可回退至已加载预览。历史配图由作者决定构图，电源铭牌可读性待复核。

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

需要全量回归时运行 `npm run visual:test -- --update-snapshots=none`。不用 `visual:baseline`。交接时只读预览在 `http://127.0.0.1:4186/`，新会话先检查端口。若未运行，可用以下命令启动。

```powershell
$env:PORT = '4186'
node tests/visual/serve.mjs --read-only
```

该服务不模拟托管方缓存头。待办、已知差异和测试边界见[工作进度](工作进度.md)。
