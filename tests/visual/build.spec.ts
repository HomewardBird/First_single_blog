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
