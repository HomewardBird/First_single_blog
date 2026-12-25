import { createHash } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { readdirSync, statSync } from "node:fs"
import { join, posix } from "node:path"
import { parse } from "parse5"
import sharp from "sharp"

// 只为正文中明确指定小尺寸的大 JPEG 生成预览。保留 src，灯箱仍可打开原图。
export async function optimizeArticleImages(output) {
  const files = readdirSync(output, { recursive: true }).map((name) => name.replaceAll("\\", "/"))
  const photos = new Set(
    files.filter(
      (name) =>
        /^images\/.+\.jpe?g$/i.test(name) && statSync(join(output, name)).size > 1024 * 1024,
    ),
  )
  const images = new Set(files.filter((file) => /^images\/.+\.(?:jpe?g|webp|png)$/i.test(file)))
  if (!images.size) return
  const ratios = new Map()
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
      if (inArticle && node.tagName === "img") {
        const attrs = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]))
        const width = Number(attrs.width)
        if (!(width > 0) || !attrs.src || "srcset" in attrs) return
        const src = attrs.src.split(/[?#]/)[0]
        if (!src.startsWith("./") && !src.startsWith("../")) return
        const name = posix.join(posix.dirname(file), src)
        if (!images.has(name)) return
        const reserve = !("style" in attrs) && (!attrs.height || attrs.height === "auto")
        const preview = width <= 512 && photos.has(name)
        if (reserve || preview)
          edits.push({
            name,
            offset: node.sourceCodeLocation.attrs.src.endOffset,
            reserve,
            preview,
          })
      }
      for (const child of node.childNodes || [])
        visit(child, inArticle || node.tagName === "article")
    }
    visit(parse(html, { sourceCodeLocationInfo: true }))
    let result = html
    for (const { name, offset, reserve, preview: needsPreview } of edits.reverse()) {
      // 只为未指定高度的本地图片占位。下载后浏览器仍采用实际图片的固有比例。
      if (reserve) {
        if (!ratios.has(name)) {
          const info = await sharp(join(output, name))
            .metadata()
            .catch(() => null)
          const size = info?.autoOrient ?? info
          ratios.set(name, size?.width && size?.height ? `${size.width} / ${size.height}` : null)
        }
        const ratio = ratios.get(name)
        if (ratio)
          result =
            result.slice(0, offset) + ` style="aspect-ratio: auto ${ratio}"` + result.slice(offset)
      }
      if (!needsPreview) continue
      if (!previews.has(name)) {
        const preview = await sharp(join(output, name))
          .rotate()
          .resize({ width: 1024, withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer()
          .catch((error) => {
            console.warn("无法生成预览，保留原图", name, error.message)
            return null
          })
        if (!preview || preview.length >= statSync(join(output, name)).size) continue
        const hash = createHash("sha256").update(preview).digest("hex").slice(0, 16)
        const path = `static/previews/${hash}.webp`
        await mkdir(join(output, "static/previews"), { recursive: true })
        await writeFile(join(output, path), preview)
        previews.set(name, path)
      }
      const extra = ` srcset="${base}/${previews.get(name)} 1x" data-hb-preview`
      result = result.slice(0, offset) + extra + result.slice(offset)
    }
    if (result !== html) await writeFile(join(output, file), result)
  }
}
