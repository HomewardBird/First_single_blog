import { test, expect } from "@playwright/test"
import { existsSync, readFileSync } from "node:fs"

test("验收服务使用当前生产构建，交互脚本同步且不发布本地工具", async ({ request }) => {
  const home = await request.get("/")
  expect(home.ok()).toBe(true)
  const html = await home.text()
  expect(html).toBe(readFileSync("public/index.html", "utf8"))
  expect(html).toMatch(/postscript-[a-f0-9]{8}\.js/)
  expect(html).toMatch(/prescript-[a-f0-9]{8}\.js/)
  expect(readFileSync("public/static/custom.js", "utf8")).toBe(
    readFileSync("quartz/static/custom.js", "utf8"),
  )
  expect(existsSync("public/static/tools")).toBe(false)
  for (const path of [
    "/static/tools/cover-crop.html",
    "/static/tools/git-squash.html",
    "/__posts-covers",
  ]) {
    expect((await request.get(path)).status(), path).toBe(404)
  }
})

test("历次中文地址直达英文正文，栏目仍指向归档", async ({ request }) => {
  const index = await (await request.get("/static/contentIndexSlim.json")).json()
  const paths: Record<string, string> = {
    "随笔/": "文章/",
    "杂谈/": "文章/",
    "随笔/杭州雪夜": "posts/hangzhou-snow",
    "随笔/人工智能时代中现代人的浮躁": "posts/ai-rush",
    "随笔/讨厌励志的故事......": "posts/pep-talks",
    "杂谈/安巢鸟二三事": "posts/about-anchao",
    "杂谈/01 网名的故事": "posts/about-anchao",
  }
  for (const [slug, item] of Object.entries(index as Record<string, { publicSlug?: string }>)) {
    if (item.publicSlug) paths[slug] = item.publicSlug
  }
  expect(paths["计算机入门指南/01-基础入门/01-硬件相关知识"]).toBe("guide/hardware")
  expect(paths["文章/杭州雪夜"]).toBe("posts/hangzhou-snow")
  for (const [old, target] of Object.entries(paths)) {
    const redirect = await request.get("/" + old)
    expect(redirect.ok(), old).toBe(true)
    expect(await redirect.text(), old).toContain(
      `location.replace("/${target}"+location.search+location.hash)`,
    )
    const page = await request.get("/" + target)
    expect(page.ok(), target).toBe(true)
    if (target !== "文章/") {
      expect(target).toMatch(/^(guide|posts)\/[a-z0-9-]+$/)
      expect(await page.text()).toContain(`data-public-slug="${target}"`)
    }
  }
})
