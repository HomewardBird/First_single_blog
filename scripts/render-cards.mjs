import { join } from "node:path"
import { mkdirSync, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { parse } from "parse5"
import { digest, mediaCache } from "./media-cache.mjs"
import subsetFont from "subset-font"
import {
  archiveHTML,
  articleSections,
  collectPosts,
  cardPage,
  PAGE_SIZE,
} from "../quartz/static-src/custom/cards.mjs"

// 每页只补充前面各页未覆盖的字，浏览器按标题实际用字加载。
async function titleFonts(output, pinned, posts) {
  const path = join(output, "fonts/lxgwwenkai-regular.woff2")
  if (!existsSync(path)) return ""
  const source = readFileSync(path)
  const cache = mediaCache("标题字体")
  const fontHash = digest(source)
  const lockHash = digest(readFileSync(new URL("../package-lock.json", import.meta.url)))
  const seen = new Set()
  const rules = []
  for (let i = 0; i < Math.max(1, posts.length); i += PAGE_SIZE) {
    const titles = posts.slice(i, i + PAGE_SIZE).map((post) => post.title)
    if (i === 0) titles.push(pinned)
    const chars = [...new Set(titles.join(""))].filter((c) => !seen.has(c)).sort()
    if (!chars.length) continue
    for (const c of chars) seen.add(c)
    const options = {
      targetFormat: "woff2",
      preserveNameIds: [0, 13, 14],
    }
    const text = chars.join("")
    const data = await cache.get(i, [fontHash, lockHash, text, options], () =>
      subsetFont(source, text, options),
    )
    const hash = digest(data).slice(0, 12)
    const name = `banner-${hash}.woff2`
    writeFileSync(join(output, "static/fonts", name), data)
    const ranges = chars.map((c) => "U+" + c.codePointAt(0).toString(16)).join(",")
    rules.push(`@font-face{font-family:HB-CardTitle;src:url("/static/fonts/${name}") format("woff2");font-display:swap;unicode-range:${ranges}}`)
  }
  cache.report()
  return rules.length ? `<style>${rules.join("")}</style>` : ""
}

function redirect(file, target) {
  writeFileSync(
    file,
    `<!doctype html><meta charset="utf-8"><link rel="canonical" href="${target}"><script>location.replace("${target}"+location.search+location.hash)</script><meta http-equiv="refresh" content="0;url=${target}"><a href="${target}">文章</a>`,
  )
}

export async function renderCards(output) {
  const indexPath = join(output, "static/contentIndexSlim.json")
  if (!existsSync(indexPath)) return
  const index = JSON.parse(readFileSync(indexPath, "utf8"))
  // 兼容早期分享的长链接，文章下线后不再生成跳转。
  const previousPaths = {
    "posts/restlessness-in-the-ai-age": "posts/ai-rush",
    "posts/why-i-dislike-inspirational-stories": "posts/pep-talks",
    "posts/i-dislike-inspirational-stories": "posts/pep-talks",
    "guide/computer-basics": "guide/basics",
    "guide/new-pc-setup": "guide/setup",
    "guide/pc-care-and-troubleshooting": "guide/pc-care"
  }
  for (const [old, target] of Object.entries(previousPaths)) {
    const file = join(output, old + ".html")
    if (!existsSync(file) && existsSync(join(output, target + ".html"))) redirect(file, "/" + target)
  }
  // 只在构建产物保留旧地址，避免在 Obsidian 里重建旧文件夹。
  for (const [folder, names] of Object.entries({
    随笔: ["index", "杭州雪夜", "人工智能时代中现代人的浮躁", "讨厌励志的故事......"],
    杂谈: ["index", "安巢鸟二三事", "01 网名的故事"],
  })) {
    for (const name of names) {
      const file = join(output, folder, name + ".html")
      const destination = name === "01 网名的故事" ? "安巢鸟二三事" : name
      if (existsSync(file) || !index["文章/" + destination]) continue
      if (!existsSync(join(output, "文章", destination + ".html"))) {
        throw new Error(`旧地址 ${folder}/${name} 的目标页未生成：文章/${destination}`)
      }
      mkdirSync(join(output, folder), { recursive: true })
      const english = index["文章/" + destination].publicSlug
      const target = english ? "/" + english : "/文章/" + (destination === "index" ? "" : destination)
      redirect(file, target)
    }
  }
  // Replace just the placeholder contents. Serializing the whole DOM could change
  // inline scripts or whitespace inside Markdown code blocks.
  for (const name of readdirSync(output, { recursive: true })) {
    if (!name.endsWith(".html")) continue
    const file = join(output, name)
    const html = readFileSync(file, "utf8")
    if (
      !html.includes("article-archive") &&
      !html.includes("latest-posts") &&
      !html.includes("section-posts")
    )
      continue
    let base = ""
    let pinned = ""
    let homePosts
    const updates = []
    function walk(node) {
      const attrs = Object.fromEntries((node.attrs ?? []).map((a) => [a.name, a.value]))
      if (node.tagName === "body") base = attrs["data-basepath"] || ""
      if (attrs.class === "post-card-title") pinned = node.childNodes[0]?.value ?? ""
      const sections =
        attrs.id === "latest-posts" || attrs.id === "article-archive"
          ? articleSections
          : attrs.class?.split(/\s+/).includes("section-posts") && attrs["data-section"]
            ? [attrs["data-section"]]
            : null
      if (sections) {
        const { startTag, endTag } = node.sourceCodeLocation
        const posts = collectPosts(index, sections)
        if (attrs.id === "latest-posts") homePosts = posts
        const cards = attrs.id === "article-archive" ? archiveHTML(posts) : cardPage(posts, 0, base)
        updates.push([startTag.endOffset, endTag.startOffset, cards])
      }
      node.childNodes?.forEach(walk)
    }
    walk(parse(html, { sourceCodeLocationInfo: true }))
    let out = html
    for (const [start, end, cards] of updates.reverse())
      out = out.slice(0, start) + cards + out.slice(end)
    if (homePosts) {
      const fonts = await titleFonts(output, pinned, homePosts)
      out = out.replace("</head>", fonts + "</head>")
    }
    if (out !== html) writeFileSync(file, out)
  }
}
