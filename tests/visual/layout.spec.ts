import { test, expect } from "./local-site"

test("专栏在 800 与 801 像素间切换时只显示一套可操作的目录", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 900 })
  await page.goto("/计算机入门指南/")
  const nav = page.locator(".top-nav")
  const toggle = page.locator("#nav-toggle-btn")
  const side = page.locator(".left.sidebar")
  const chapters = side.locator(".cs-nav")
  const tree = side.locator(".explorer")
  await expect(chapters).toBeAttached()
  await expect(nav).toBeHidden()
  await toggle.click()
  await expect(side).toBeInViewport()
  await expect(tree).toBeVisible()
  await expect(tree.locator(".explorer-content")).toBeVisible()
  await expect(chapters).toBeHidden()
  await page.setViewportSize({ width: 801, height: 900 })
  await expect(toggle).toBeHidden()
  await expect(nav.locator('[aria-current="page"]')).toHaveText("计算机入门指南")
  await expect(tree).toBeHidden()
  await expect(chapters).toBeInViewport()
  await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden")
  await expect(page.locator(".page-pagination")).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
  await toggle.click()
  await expect(tree).toBeInViewport()
  await page.keyboard.press("Escape")
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
})

test("文章列表和阅读页保持各自的列宽，首页封面按断点换列", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/文章/")
  const center = page.locator("#quartz-body .center")
  await expect(center).toHaveCSS("max-width", "860px")
  await page.locator("#article-archive a").filter({ hasText: "安巢鸟二三事" }).click()
  await expect(center).toHaveCSS("max-width", "900px")
  await expect(page.locator(".page-pagination")).toBeHidden()
  const article = page.locator("article").first()
  await expect(article).toHaveCSS("font-size", "20px")
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(article).toHaveCSS("font-size", "18px")
  await page.goto("/")
  const columns = page.locator("#latest-posts .masonry-col")
  const cover = page.locator("#latest-posts .post-card-thumb img").first()
  await page.setViewportSize({ width: 701, height: 850 })
  await expect(columns).toHaveCount(2)
  await expect(cover).toHaveCSS("max-height", "300px")
  await page.setViewportSize({ width: 700, height: 850 })
  await expect(columns).toHaveCount(0)
  await expect(cover).toHaveCSS("max-height", "240px")
})

test("深色首页的置顶卡片在悬停结束后恢复阴影", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/")
  const pinned = page.locator(".pinned-card").first()
  await expect(pinned).toBeVisible()
  await page.locator("#tb-theme-btn").click()
  await expect(page.locator("html")).toHaveAttribute("saved-theme", "dark")
  await expect(pinned).not.toHaveCSS("box-shadow", "none")
  await pinned.hover()
  await expect(pinned).toHaveCSS("box-shadow", "none")
  await page.mouse.move(1, 1)
  await expect(pinned).not.toHaveCSS("box-shadow", "none")
})

test("专栏窄窗口让出右栏，目录可展开跳转，宽屏恢复原状态", async ({ page }) => {
  await page.setViewportSize({ width: 801, height: 900 })
  await page.goto("/计算机入门指南/01-基础入门/01-硬件相关知识")
  await expect(page.locator(".cs-nav")).toBeVisible()
  const toc = page.locator(".right.sidebar .toc-header")
  const article = page.locator("article").first()
  for (const width of [801, 900, 1199]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
    await expect.poll(() => article.evaluate((el) => el.clientWidth)).toBeGreaterThan(width - 400)
    await expect(toc).toHaveAttribute("aria-expanded", "false")
    await expect(toc).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )
  }
  await toc.click()
  await page.locator('.toc-content a[data-for="motherboard"]').click()
  await expect(page.locator('[id="motherboard"]')).toBeInViewport()
  await page.setViewportSize({ width: 800, height: 900 })
  await expect(toc).toBeHidden()
  // WebKit 可先应用隐藏样式，再派发媒体查询变化。让 800 像素状态完成一帧，
  // 避免同一帧里又切回 900，浏览器合并两次变更。
  await page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  )
  await page.setViewportSize({ width: 900, height: 900 })
  await expect(toc).toHaveAttribute("aria-expanded", "false")
  await page.setViewportSize({ width: 1200, height: 900 })
  await expect(toc).toHaveAttribute("aria-expanded", "true")
  await expect(toc).toBeVisible()
})

test("反复切页后滚动、回顶和面板开关保持同步", async ({ page }) => {
  await page.goto("/")
  for (const label of ["随笔与杂谈", "关于", "计算机入门指南"]) {
    await page.locator(".top-nav a").getByText(label, { exact: true }).click()
    await expect(page.locator('.top-nav a[aria-current="page"]')).toHaveText(label)
    await page.locator("#hamburger-btn").click()
    await expect(page.locator("#hamburger-menu")).toHaveClass(/open/)
    await page.keyboard.press("Escape")
    await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden")
  }
  await page.locator(".cs-nav a").filter({ hasText: "硬件相关知识" }).first().click()
  await expect(page.locator("article")).toContainText("主板")
  await page.evaluate(() => window.scrollTo(0, 900))
  await expect(page.locator("#back-to-top")).toHaveClass(/show/)
  await expect(page.locator("#top-bar")).toHaveClass(/tb-hidden/)
  await expect(page.locator("#reading-progress")).not.toHaveCSS(
    "transform",
    "matrix(0, 0, 0, 1, 0, 0)",
  )
  await page.locator("#back-to-top").click()
  await expect(page.locator("#top-bar")).not.toHaveClass(/tb-hidden/)
  await expect(page.locator("#back-to-top")).not.toHaveClass(/show/)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

for (const locale of ["zh-CN", "zh-TW", "en-US"]) {
  test.describe(locale, () => {
    test.use({ locale, viewport: { width: 390, height: 844 } })
    test("首页静态卡片和索引加载后的文章顺序一致", async ({ page }) => {
      const response = await page.goto("/")
      const before = await page.evaluate(
        (html) => {
          const template = document.createElement("template")
          template.innerHTML = html
          return Array.from(template.content.querySelectorAll("#latest-posts .post-card"), (card) =>
            card.getAttribute("href"),
          )
        },
        await response!.text(),
      )
      expect(before.length).toBeGreaterThan(1)
      const cards = page.locator("#latest-posts .post-card[data-hb-entered]")
      await expect(cards).toHaveCount(before.length)
      expect(
        await cards.evaluateAll((items) => items.map((item) => item.getAttribute("href"))),
      ).toEqual(before)
    })
  })
}

test("首页分列后才显示卡片，每张只入场一次", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => {
    const animate = Element.prototype.animate
    Element.prototype.animate = function (...args) {
      if (this.matches("#latest-posts .post-card")) {
        const root = document.documentElement
        root.dataset.entries = String(Number(root.dataset.entries || 0) + 1)
      }
      return animate.apply(this, args)
    }
    function checkFrame() {
      const wrap = document.querySelector("#latest-posts .post-cards")
      if (wrap?.querySelector(".masonry-col")) return
      if (wrap?.querySelector(".post-card") && getComputedStyle(wrap).visibility === "visible")
        document.documentElement.dataset.earlyPaint = "true"
      requestAnimationFrame(checkFrame)
    }
    requestAnimationFrame(checkFrame)
  })
  await page.route("**/postscript-*.js", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 250))
    await route.continue()
  })
  await page.goto("/")
  await expect(page.locator("#latest-posts .masonry-col")).toHaveCount(2)
  const count = await page.locator("#latest-posts .post-card").count()
  await expect(page.locator("html")).not.toHaveAttribute("data-early-paint", "true")
  await expect(page.locator("html")).toHaveAttribute("data-entries", String(count))
})
