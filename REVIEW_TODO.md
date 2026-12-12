# 后端与构建链路审查任务清单

> 审查日期：2026-12-12
> 审查范围：构建管线（`quartz/`）、脚本（`scripts/`）、CI 工作流、Service Worker、响应头（`content/_headers`）。
> 本站是 Quartz v5 静态站，没有运行时后端。
> 不在仓库内、本次未审查：服务器端的构建脚本与源站配置。
> 完成一项就把 `[ ]` 改成 `[x]`。本次修改均未提交，等待你确认后再 `git commit` 和 `push`。

## 审查时的基线与修复后的结果

| 检查                              | 审查时                       | 修复后                                     |
| --------------------------------- | ---------------------------- | ------------------------------------------ |
| 类型检查 `npx tsc --noEmit`       | 通过（不含 `scripts/`）      | 通过（已包含 `scripts/`）                  |
| 单元测试 `npm test`               | 139 个全部通过               | 149 个全部通过                             |
| 格式检查 `npx prettier . --check` | 失败，333 个文件             | 未处理，原因见 P1-4                        |
| 依赖审计 `npm audit`              | 4 个高危、1 个中危、1 个低危 | 0 个漏洞                                   |
| 完整构建 `npm run site:build`     | 通过                         | 通过                                       |
| 视觉回归 `npm run visual:test`    | 13 项                        | 9 项通过，4 项因新增文章而失败，见下方说明 |

视觉回归失败的 4 项是：`home (light)`、`home (dark)`、`mobile: home`、`desktop: settings open`。它们的差异都出现在首页“最新文章”列表：列表里多了一篇尚未提交的新文章《人工智能时代中现代人的浮躁》，而截图基线是在这篇文章加入之前生成的。其余 9 项通过。依赖升级没有改变页面资源：重新构建后，CSS 文件和预加载脚本的哈希与线上一致。新文章提交后需要执行一次 `npm run visual:baseline` 更新基线。

---

## P0 优先修复（已全部完成）

### P0-1 违禁词不再公开回显

- [x] 已修复

- 问题：`scripts/moderate-single.ts` 会把命中的违禁词写进公开回复。词库加密的目的就是不公开，但这样任何人都可以用候选词试探出词表。
- 另一处同类问题：仓库是公开的，公开仓库的 Actions 运行日志所有人可见，而脚本会把命中的词和评论正文打印到日志里。
- 修复：
  - 公开回复只说明评论被移除及警告次数，不再列出命中的词。回复文本统一由新文件 `scripts/lib/notice.ts` 生成。
  - 运行日志只打印命中的数量和评论长度，不打印命中的词和评论正文。
  - 命中的词仍然会写进私有日志 `moderation-log.jsonl`（已在 `.gitignore` 中）。
- 验证：新增 `scripts/lib/notice.test.ts`（6 个测试），断言通知文本不包含命中的词，并防止旧的写法被加回来。

### P0-2 缓存头不一致

- [x] `_headers` 中的规则冲突
- [x] 按需加载脚本的版本号
- [ ] 部署后用 curl 复核线上响应头（需要你推送后验证）

原因：

1. 同名响应头会被拼接，而不是被覆盖。`/sw.js` 同时命中 `/*.js` 和 `/sw.js`，两个 Cache-Control 被拼在一起，浏览器取第一个 `max-age=31536000`，所以实际生效的是一年缓存，而不是 `no-cache`。
2. `/fonts/*` 与 `/*.ttf` 存在同样的重叠。`/fonts/a.ttf` 会带上两个不同的缓存时间，只是碰巧因为书写顺序得到期望的一周。
3. 线上对不带哈希的 `.js` 文件返回 `max-age=14400`（4 小时），比 `_headers` 里写的值大。这很可能是 Cloudflare 的 Browser Cache TTL 把较小的 `max-age` 抬高了（文档说明它取两者中较大的值）。带内容哈希的文件不受影响；不带哈希的按需脚本 `lightbox.js` 和 `egg.js` 会受影响。
4. 更正审查时的一条说法：`custom.js` 在构建时会被打进带内容哈希的 `static/scripts/script-N-<hash>.js`，页面并不请求 `/static/custom.js`，所以它不存在缓存过期的问题。

修复：

- `content/_headers`：`/sw.js` 和 `/fonts/*` 两条规则都先写 `! Cache-Control` 解绑，再写入新值。
- 新增 `scripts/build-custom-js.mjs`，取代原来直接调用 esbuild 命令行的构建方式（构建参数不变）。它在构建 `custom.js` 时计算 `lightbox.js` 和 `egg.js` 的内容哈希，注入成 `?v=<哈希>` 查询参数。文件变化后地址随之变化，浏览器缓存和 Service Worker 缓存自动失效。
- 新增 `scripts/headers.test.ts`（4 个测试），检查 `_headers` 里任何路径的 Cache-Control 都只出现一次。用修复前的文件运行时有 2 项失败，修复后 4 项全部通过。

需要你在仓库外处理：在 Cloudflare 控制台的缓存设置中，把 Browser Cache TTL 改为“遵循源站”（Respect Existing Headers）。这样 `.js` 文件就会按 `_headers` 里写的 `max-age` 返回。

### P0-3 加密脚本无密钥时拒绝运行

- [x] 已修复

- 问题：`scripts/encrypt-words.ts` 在没有设置 `BANNED_WORDS_KEY` 时，会用一个随机生成的临时密钥直接覆盖 `GFW补充词库.txt.enc`。这个文件之后无法被 Actions 解密。
- 修复：没有密钥就报错退出，不写任何文件。新增 `--gen-key` 参数，只生成并打印密钥，不加密。
- 验证：不设置密钥运行时退出码为 1，`.enc` 文件的哈希没有变化；密钥格式错误时同样退出；`--gen-key` 能生成合法的 64 位十六进制密钥。

### P0-4 依赖漏洞

- [x] 已修复

- 问题：`npm audit` 报告高危 4 个（`isomorphic-git`、`sharp`、`source-map-js`、`ws`）、中危 1 个（`minimatch`）、低危 1 个（`esbuild`）。
- 修复后的版本：

  | 依赖             | 升级前 | 升级后         |
  | ---------------- | ------ | -------------- |
  | `isomorphic-git` | 1.36.x | 1.45.8         |
  | `ws`             | 8.19.x | 8.23.2         |
  | `source-map-js`  | 1.2.x  | 已不在依赖树中 |
  | `sharp`          | 0.34.5 | 0.35.6         |
  | `minimatch`      | 10.2.6 | 11.0.12        |
  | `esbuild`        | 0.27.3 | 0.28.2         |
  | `tsx`            | 4.21.0 | 4.23.15        |

- 验证：`npm audit` 结果为 0 个漏洞；类型检查、单元测试、完整构建都通过。`sharp` 升级后重新生成的 4 张 og 图片与升级前逐字节一致，站内图标解码后的像素一致。
- 需要留意：`sharp`、`minimatch`、`esbuild` 都是跨版本升级，与上游 Quartz 声明的版本范围不同，以后合并上游更新时要留意冲突。`og-image` 和 `favicon` 两个插件声明的 `sharp` 版本范围是 `^0.33.0`，本次构建验证它们在 0.35.6 下工作正常。
- 升级前的 `package.json` 和 `package-lock.json` 仍保留在 git 的最后一次提交里。如需回退依赖升级，只还原这两个文件后执行 `npm ci` 即可。

### P0-5 评论审核工作流加固

- [x] 已修复

- 问题：`.github/workflows/moderate-comments.yml` 没有限定令牌权限，没有超时，action 只固定到大版本号。
- 修复：
  - 增加最小化 `permissions`（`contents: read`、`discussions: write`）、`timeout-minutes: 10`、`concurrency`（同一时间只运行一个审核任务）。
  - `actions/checkout` 和 `actions/setup-node` 从 `@v4` 升级到 `@v6`，并固定到具体 commit。
  - Node 版本改为读取 `.nvmrc`；检出代码时不再保留凭据。
- 关闭自动封禁，审核评论使用工作流自动生成的 `GITHUB_TOKEN`；仓库不再需要存放具备账号封禁权限的 `GH_TOKEN`。
- 验证：YAML 可以正常解析；固定的 commit 与官方发布标签一致；脚本在本地能正常加载（在没有 GitHub 事件文件时按预期退出）。工作流本身需要在推送后由真实的评论事件触发验证。

仍需在仓库外确认 `BANNED_WORDS_KEY` 已作为 Actions Secret 设置；无需把密钥内容分享给任何人。

---

## 修复过程中顺带完成的工作

- [x] `tsconfig.json` 的检查范围加入 `scripts/**/*.ts`。此前脚本目录不在类型检查范围内。加入后发现了 5 个类型问题并已修复：
  - `moderate-single.ts` 有两个未使用的常量。
  - `moderate-comments.ts` 有一个未使用的函数，以及三处隐式 any。
- [x] `npm test` 的范围加入 `scripts/**/*.test.ts`。
- [x] `content/_headers` 的注释更新：标明 CSP 哈希清单已经过期，并说明页面实际加载的是带哈希的脚本副本。

## 环境提醒（与仓库无关）

- 本机设置了环境变量 `NODE_TLS_REJECT_UNAUTHORIZED=0`，它会关闭 Node.js 的 HTTPS 证书校验。`npm install` 等所有 Node 网络请求都不再验证服务器身份。建议删除这个设置；如果它是为了某个代理工具临时设置的，用完后应恢复。

---

## P1 可维护性（本次未处理）

- [ ] P1-1 清理上游残留：5 个工作流带有 `github.repository == 'jackyzha0/quartz'` 的判断，在本仓库不会运行；`.github/FUNDING.yml` 指向原作者；`package.json` 的名称、作者和仓库地址仍是上游的。
- [ ] P1-2 两个审核脚本有约 100 行重复代码（解密、归一化、GitHub 请求），应抽成公共模块并补测试；`scripts/add-descriptions.mjs` 是一次性脚本，可以删除；仓库名是硬编码的，应改读 `GITHUB_REPOSITORY`。
- [x] P1-2b 审核脚本的警告判断可以被伪造：现已要求同时匹配审核机器人账号与隐藏标记；重复违规仅警告，不自动封禁。
- [ ] P1-3 `quartz.config.yaml` 把 `obsidian-flavored-markdown` 指向本地 `./plugins/`，而 `quartz.lock.json` 记录的是 GitHub 来源，两者需要统一。
- [ ] P1-4 工作区是 CRLF 换行，而 `.gitattributes` 要求 LF，导致 `npm run check` 在本地必然失败。执行 `git add --renormalize .` 后重新检出即可。此外，部分文件存在与换行无关的格式差异（例如两个审核脚本），可以单独执行 `npx prettier --write` 修正。
- [ ] P1-5 `push.bat` 会自动暂存所有文件并直接推送到 `release-ver`；默认跳过本地检查（可用 `--full` 手动运行），后续可考虑改为只推送显式暂存的文件。
- [ ] P1-6 `quartz/static-src/custom/index.js` 有 2500 多行，没有类型检查，项目也没有配置 ESLint。
- [ ] P1-7 CSP 仍允许内联脚本。`_headers` 注释里的哈希清单已经过期（当前构建有 7 个内联脚本哈希，21 个页面中有 20 个不被覆盖）。严格的做法是在构建时自动计算哈希并写入 `_headers`。
- [ ] P1-8 CSP 白名单里的 `cdnjs.cloudflare.com` 和 `api.github.com` 在构建产物中没有引用，可以删除。建议 HSTS 增加 `includeSubDomains`，并补充 `Cross-Origin-Opener-Policy` 和 `Cross-Origin-Resource-Policy`。
- [ ] P1-9 视觉测试的截图基线都是 Windows 版本，在 Linux 的 CI 上无法复用。

## P2 可选清理（本次未处理）

- [ ] P2-1 仓库约 200 MB：历史里有 36 个已删除的 mp3，`content/fonts/` 下有两个超过 20 MB 的字体文件。清理需要改写历史，操作前必须备份。
- [ ] P2-2 `content/.echoink/` 的 19 个文件被提交到了公开仓库。如果这是 Obsidian 插件的个人状态，建议加入 `.gitignore`。
- [ ] P2-3 `tests/visual/serve.mjs` 对畸形 URL 的解码没有捕获异常，也没有路径穿越检查。它只监听本机，风险低。

---

## 做得好的地方

- TypeScript 使用严格模式。
- 插件通过 `quartz.lock.json` 固定到具体 commit。
- 明文词库和密钥从未进入 git 历史。
- 词库加密使用 AES-256-GCM 加随机 IV，用法正确。
- 已有安全响应头、单元测试和视觉回归基线。

---

## 本次改动的文件

- 修改：`content/_headers`、`package.json`、`package-lock.json`、`tsconfig.json`
- 修改：`scripts/encrypt-words.ts`、`scripts/moderate-comments.ts`、`scripts/moderate-single.ts`
- 修改：`quartz/static-src/custom/index.js`，以及由它构建出的 `quartz/static/custom.js`
- 修改：`.github/workflows/moderate-comments.yml`
- 新增：`scripts/build-custom-js.mjs`、`scripts/lib/notice.ts`、`scripts/lib/notice.test.ts`、`scripts/headers.test.ts`、`REVIEW_TODO.md`

## 备注

- 未经明确同意，不做 `git commit` 或 `git push`。
- 部署后复核缓存头：

```bash
curl -sSI https://homewardbird.dpdns.org/sw.js | grep -i cache-control
# 期望：Cache-Control: public, no-cache
curl -sSI https://homewardbird.dpdns.org/fonts/lxgwwenkai-regular.ttf | grep -i cache-control
# 期望：Cache-Control: public, max-age=604800
```

- `lightbox.js` 和 `egg.js` 的版本号会在构建时自动生成，查看方法：`npm run site:build` 的输出里有一行 `custom.js built, lazy script revision <版本号>`。
