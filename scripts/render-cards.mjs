import { join } from "node:path"
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { parse } from "parse5"
import { collectPosts, cardPage } from "../quartz/static-src/custom/cards.mjs"

export function renderCards(output) {
  const indexPath = join(output, "static/contentIndexSlim.json")
  if (!existsSync(indexPath)) return
  const index = JSON.parse(readFileSync(indexPath, "utf8"))
  // Replace just the placeholder contents. Serializing the whole DOM could change
  // inline scripts or whitespace inside Markdown code blocks.
  for (const name of readdirSync(output, { recursive: true })) {
    if (!name.endsWith(".html")) continue
    const file = join(output, name)
    const html = readFileSync(file, "utf8")
    if (!html.includes("latest-posts") && !html.includes("section-posts")) continue
    let base = ""
    const updates = []
    function walk(node) {
      const attrs = Object.fromEntries((node.attrs ?? []).map((a) => [a.name, a.value]))
      if (node.tagName === "body") base = attrs["data-basepath"] || ""
      const sections =
        attrs.id === "latest-posts"
          ? ["随笔", "杂谈"]
          : attrs.class?.split(/\s+/).includes("section-posts") && attrs["data-section"]
            ? [attrs["data-section"]]
            : null
      if (sections) {
        const { startTag, endTag } = node.sourceCodeLocation
        const cards = cardPage(collectPosts(index, sections), 0, base)
        updates.push([startTag.endOffset, endTag.startOffset, cards])
      }
      node.childNodes?.forEach(walk)
    }
    walk(parse(html, { sourceCodeLocationInfo: true }))
    let out = html
    for (const [start, end, cards] of updates.reverse())
      out = out.slice(0, start) + cards + out.slice(end)
    if (out !== html) writeFileSync(file, out)
  }
}
