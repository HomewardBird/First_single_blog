import type { Page } from "@playwright/test"
import { expect } from "./local-site"

// 截图只比较静止画面，转场、主题揭幕和减少动态效果由 transitions.spec.ts 单独验证。
const stabilize = `
*, *::before, *::after { animation: none !important; transition: none !important; }
#quartz-root { animation: none !important; opacity: 1 !important; transform: none !important; }
html.is-navigating #quartz-root { opacity: 1 !important; }
.hb-reveal, .hb-in { opacity: 1 !important; transform: none !important; }
#random-quote, .giscus { visibility: hidden !important; }
`

export async function prep(page: Page, path: string, theme: "light" | "dark" = "light") {
  await page.clock.setFixedTime(new Date("2026-01-01T08:00:00Z"))
  // 引言虽不可见，长度仍会影响标题背后的渐变宽度。
  if (path === "/")
    await page.route("**/quotes.json", (route) =>
      route.fulfill({ json: [{ text: "所有的大人都曾是小孩。", cat: "lit" }] }),
    )
  await page.goto(path, { waitUntil: "networkidle" })
  if (theme === "dark") {
    await page.evaluate(() => {
      document.documentElement.setAttribute("saved-theme", "dark")
      document.documentElement.setAttribute("data-theme", "dark")
    })
  }
  await page.addStyleTag({ content: stabilize })
  await expect(page.locator(".explorer-ul .tree-item-self").first()).toBeAttached()
  if (path === "/")
    await expect(page.locator("#latest-posts [data-hb-entered]").first()).toBeAttached()
  await page.evaluate(async () => {
    // local-site 已隔离外站。用空 iframe 保留评论加载前的默认尺寸和行高。
    const comments = document.querySelector('body:not([data-slug="index"]) .giscus')
    if (comments && !comments.querySelector("iframe")) {
      const frame = document.createElement("iframe")
      frame.className = "giscus-frame"
      comments.appendChild(frame)
    }
    await document.fonts.ready
    await Promise.all(
      Array.from(document.querySelectorAll<HTMLImageElement>("article img, .post-card img")).map(
        async (img) => {
          img.loading = "eager"
          await img.decode()
        },
      ),
    )
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    )
  })
}

export async function fullPage(page: Page, name: string) {
  await page.evaluate(() =>
    window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
  )
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
  await expect(page).toHaveScreenshot(name, { fullPage: true })
}
