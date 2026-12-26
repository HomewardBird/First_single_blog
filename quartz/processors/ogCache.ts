import { readFile, readdir } from "node:fs/promises"
import { join } from "node:path"
import type { FilePath, FullSlug } from "../util/path"
import type { QuartzEmitterPluginInstance } from "../plugins/types"
import { write } from "../plugins/emitters/helpers"
// @ts-expect-error 与独立 Node 构建脚本共享缓存实现。
import { digest, mediaCache } from "../../scripts/media-cache.mjs"

// 保留原插件的图片生成逻辑。仅生产构建使用，每次只写回当前仍需生成的分享图。
export const emitCachedOgImages = async function* (
  plugin: QuartzEmitterPluginInstance,
  ...[ctx, content, resources]: Parameters<QuartzEmitterPluginInstance["emit"]>
) {
  const fonts = "quartz/.quartz-cache/fonts"
  let common: string
  try {
    const files = [
      "quartz/static/icon.png",
      "quartz.config.yaml",
      "package-lock.json",
      ".quartz/plugins/og-image/dist/index.js",
      ...(await readdir(fonts)).sort().map((name) => join(fonts, name)),
    ]
    const inputs = await Promise.all(
      files.map(async (file) => [file, digest(await readFile(file))]),
    )
    common = digest(
      JSON.stringify([
        inputs,
        ctx.cfg.configuration,
        process.version,
        Intl.DateTimeFormat().resolvedOptions(),
      ]),
    )
  } catch {
    // 首次构建字体可能尚未就绪，交给原插件处理。
    yield* await plugin.emit(ctx, content, resources)
    return
  }

  const cache = mediaCache("分享图", process.env.HB_OG_CACHE_DIR)
  for (const item of content) {
    const data = item[1].data
    if (data.frontmatter?.socialImage !== undefined) continue
    const date = data.defaultDateType && data.dates?.[data.defaultDateType]
    const inputs = [common, data.frontmatter, data.description, data.text, date]
    let generated: FilePath | undefined
    const bytes = await cache.get(data.slug, inputs, async () => {
      for await (const file of await plugin.emit(ctx, [item], resources)) generated = file
      if (!generated) throw new Error("未生成分享图：" + data.slug)
      return readFile(generated)
    })
    if (generated) yield generated
    else
      yield await write({
        ctx,
        slug: (data.slug + "-og-image") as FullSlug,
        ext: ".webp",
        content: bytes,
      })
  }
  cache.report()
}
