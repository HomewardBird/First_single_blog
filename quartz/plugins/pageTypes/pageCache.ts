import { createHash, randomUUID } from "node:crypto"
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { assetUrl } from "../../components/CustomElements"
import type { BuildCtx } from "../../util/ctx"
import { simplifySlug } from "../../util/path"
import type { ProcessedContent, QuartzPluginData } from "../vfile"

export type PageCache = NonNullable<Awaited<ReturnType<typeof openPageCache>>>

type Entry = { key: string; html: string; checksum: string }
const hash = (data: string | Buffer) => createHash("sha256").update(data).digest("hex")

// 只复用经过过滤的普通内容页。全站解析、虚拟页面、索引和图片后处理每次运行。
export async function openPageCache(ctx: BuildCtx, files: QuartzPluginData[]) {
  if (ctx.argv.serve || ctx.argv.watch || process.env.HB_NO_CACHE === "1") return
  const dir = ".quartz-cache/hb-pages"
  const path = join(dir, hash(resolve(ctx.argv.directory)) + ".json")
  let common: string
  try {
    // import.meta.url 指向 esbuild 打包后的渲染代码，源码、布局和内置组件变化都需失效。
    const renderer = await Promise.all(
      [
        new URL(import.meta.url),
        "quartz.config.yaml",
        "quartz.lock.json",
        "package-lock.json",
        ".quartz/plugins/content-meta/dist/components/index.js",
      ].map(async (file) => hash(await readFile(file))),
    )
    const heroes = ["", "hero-", "hero-mobile-"].flatMap((prefix) =>
      ["light", "dark"].map((theme) => assetUrl("", "static/" + prefix + theme + ".webp")),
    )
    common = hash(
      JSON.stringify([
        renderer,
        heroes,
        ctx.hashedResourceNames,
        ctx.cfg.configuration,
        process.version,
        new Date().getFullYear(),
        Intl.DateTimeFormat().resolvedOptions(),
      ]),
    )
  } catch (error) {
    console.warn("无法校验页面依赖，本轮完整渲染", error)
    return
  }

  let previous = new Map<string, Entry>()
  try {
    previous = new Map(JSON.parse(await readFile(path, "utf8")))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.warn("页面缓存损坏，重新生成")
  }
  const next = new Map<string, Entry>()
  const backlinks = new Map<string, unknown[]>()
  for (const file of files) {
    if (file.unlisted === true) continue
    for (const slug of new Set(file.links ?? [])) {
      const list = backlinks.get(slug) ?? []
      list.push([file.slug, file.frontmatter?.title])
      backlinks.set(slug, list)
    }
  }
  let hits = 0
  function render(tree: ProcessedContent[0], data: QuartzPluginData, produce: () => string) {
    const slug = data.slug!
    if (slug === "index" || slug.endsWith("/index") || data.encrypted || data.frontmatter?.password)
      return produce()
    let key: string
    try {
      const body = JSON.stringify(tree)
      // 嵌入、动态查询的依赖可能跨多篇文章，保守重算。
      if (body.includes("transclude") || body.includes("language-base")) return produce()
      const crumbs = ctx.trie?.ancestryChain(slug.split("/"))?.map((n) => [n.slug, n.displayName])
      // 日期插件会为未设置的 published 填入构建时刻，当前站点按 created 渲染。
      const metadata = {
        ...data,
        htmlAst: undefined,
        dates: data.dates && {
          ...data.dates,
          published:
            data.frontmatter?.published || data.defaultDateType === "published"
              ? data.dates.published
              : undefined,
        },
      }
      key = hash(
        JSON.stringify([common, body, metadata, crumbs, backlinks.get(simplifySlug(slug))]),
      )
    } catch {
      return produce()
    }
    const old = previous.get(slug)
    if (old?.key === key && typeof old.html === "string" && old.checksum === hash(key + old.html)) {
      hits++
      next.set(slug, old)
      return old.html
    }
    const html = produce()
    next.set(slug, { key, html, checksum: hash(key + html) })
    return html
  }
  async function save() {
    console.log(`[缓存] 普通页面 命中 ${hits}，生成 ${next.size - hits}`)
    // 没有新增、修改或删除时，避免重写整份缓存。
    if (hits === next.size && previous.size === next.size) return
    const temp = path + "." + randomUUID()
    try {
      await mkdir(dir, { recursive: true })
      await writeFile(temp, JSON.stringify([...next]))
      await rename(temp, path)
    } catch (error) {
      await unlink(temp).catch(() => {})
      console.warn("无法保存页面缓存，本轮输出不受影响", error)
    }
  }
  return { render, save }
}
