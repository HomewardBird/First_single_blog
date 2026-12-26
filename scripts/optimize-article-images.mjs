import { digest, mediaCache } from "./media-cache.mjs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { readdirSync, statSync } from "node:fs"
import { join, posix } from "node:path"
import { parse } from "parse5"
import sharp from "sharp"

// 指定宽度时取两倍和三倍像素。通栏图按正文最大宽度准备两档，不放大原图。
async function makePreviews(output, name, width, originalWidth, cache) {
  const path = join(output, name)
  const widths = width ? [Math.max(640, width * 2), Math.max(1024, width * 3)] : [1000, 2000]
  const targets = [...new Set(widths.map((w) => Math.min(2048, w)))].filter(
    (target) => target < originalWidth && target >= width,
  )
  if (!targets.length) return null
  const size = statSync(path).size
  // 小图至少要有两档预览才会采用，提前跳过注定会被丢弃的编码。
  const minimum = size < 256 * 1024 ? 2 : 1
  if (targets.length < minimum) return null
  const source = await readFile(path)
  const variants = []
  for (const target of targets) {
    const preview = await cache.webp(
      [name, width, target],
      source,
      target,
      { quality: 90, smartSubsample: true },
      true,
    )
    if (preview.length >= size) {
      if (minimum === 2) return null
      continue
    }
    variants.push({ target, preview })
  }
  // 小体积截图若高分屏版本反而更大，就沿用源图，避免为省少量流量损失文字细节。
  if (variants.length < minimum) return null
  const candidates = []
  await mkdir(join(output, "static/previews"), { recursive: true })
  for (const { target, preview } of variants) {
    const file = `static/previews/${digest(preview).slice(0, 16)}.webp`
    await writeFile(join(output, file), preview)
    candidates.push(`/${file} ${target}w`)
  }
  return { candidates, version: digest(source).slice(0, 16) }
}

// 只处理本站正文。保留原图作灯箱和无 srcset 浏览器的后备，避免改写作者指定的响应式图片。
export async function optimizeArticleImages(output, cache = mediaCache("正文预览", null)) {
  const files = readdirSync(output, { recursive: true }).map((name) => name.replaceAll("\\", "/"))
  const images = new Set(files.filter((file) => /^images\/.+\.(?:jpe?g|webp|png)$/i.test(file)))
  if (!images.size) return
  const metadata = new Map()
  const previews = new Map()
  for (const file of files.filter((name) => name.endsWith(".html"))) {
    const html = await readFile(join(output, file), "utf8")
    if (!html.includes("<img")) continue
    const edits = []
    let base = ""
    function visit(node, inArticle = false) {
      if (node.tagName === "body") {
        base = node.attrs.find((attr) => attr.name === "data-basepath")?.value || ""
      }
      if (node.tagName === "picture") return
      if (inArticle && node.tagName === "img") {
        const attrs = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]))
        if (!attrs.src || "srcset" in attrs || "sizes" in attrs) return
        const src = attrs.src.split(/[?#]/)[0]
        if (!src || /^(?:[a-z]+:|\/\/)/i.test(src)) return
        let name
        try {
          name = posix
            .join(src.startsWith("/") ? "" : posix.dirname(file), decodeURI(src))
            .replace(/^\//, "")
        } catch {
          return
        }
        if (!images.has(name)) return
        const width = /^\d+$/.test(attrs.width) ? Number(attrs.width) : 0
        const reserve = !("style" in attrs) && (!attrs.height || attrs.height === "auto")
        edits.push({ name, width, reserve, loc: node.sourceCodeLocation.attrs.src })
      }
      for (const child of node.childNodes || [])
        visit(child, inArticle || node.tagName === "article")
    }
    visit(parse(html, { sourceCodeLocationInfo: true }))
    let result = html
    for (const { name, width, reserve, loc } of edits.reverse()) {
      if (!metadata.has(name)) {
        metadata.set(
          name,
          await sharp(join(output, name))
            .metadata()
            .catch(() => null),
        )
      }
      const info = metadata.get(name)
      const size = info?.autoOrient ?? info
      if (!size?.width || !size.height || info.pages > 1) continue
      const key = name + ":" + width
      if (!previews.has(key)) {
        const preview = await makePreviews(output, name, width, size.width, cache).catch(
          (error) => {
            console.warn("无法生成预览，保留原图", name, error.message)
            return null
          },
        )
        previews.set(key, preview)
      }
      const preview = previews.get(key)
      let attr = html.slice(loc.startOffset, loc.endOffset)
      if (preview) {
        // 原图同名替换后，灯箱不应继续使用旧的压缩副本。保留 #center 等排版标记。
        if (!attr.includes("?")) attr = attr.replace(/(?=#|["']?$)/, "?v=" + preview.version)
        const srcset = preview.candidates.map((item) => base + item).join(", ")
        const slot = width || 1000
        attr += ` srcset="${srcset}" sizes="(max-width: ${slot}px) 100vw, ${slot}px" data-hb-preview`
      }
      if (reserve && (width || preview))
        attr += ` style="aspect-ratio: auto ${size.width} / ${size.height}"`
      result = result.slice(0, loc.startOffset) + attr + result.slice(loc.endOffset)
    }
    if (result !== html) await writeFile(join(output, file), result)
  }
  cache.report()
}
