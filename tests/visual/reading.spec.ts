import { test, expect } from "./local-site"

const hardware = "/计算机入门指南/01-基础入门/01-硬件相关知识"
for (const width of [390, 1440]) {
  test(`${width} 像素下隐藏控件不能被 Tab 选中，开关后恢复焦点`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto("/")
    for (let i = 0; i < 24; i++) {
      await page.keyboard.press("Tab")
      expect(
        await page.evaluate(
          () =>
            document.activeElement?.closest("#hamburger-menu, .left.sidebar")?.className ?? null,
        ),
      ).toBeNull()
    }
    const settings = page.locator("#hamburger-btn")
    await settings.focus()
    await page.keyboard.press("Enter")
    await expect(page.locator("#hamburger-close-btn")).toBeFocused()
    await expect(page.locator('[data-sz="medium"]')).toHaveAttribute("aria-pressed", "true")
    await page.keyboard.press("Escape")
    await expect(settings).toBeFocused()
    await page.locator('[data-sz="large"]').evaluate((el: HTMLElement) => el.focus())
    await expect(settings).toBeFocused()
    await expect(page.locator("html")).toHaveCSS("font-size", "16px")
    if (width === 390) {
      const drawer = page.locator("#nav-toggle-btn")
      await drawer.focus()
      await page.keyboard.press("Enter")
      await expect(page.locator(".mobile-drawer-brand")).toBeFocused()
      await page.keyboard.press("Escape")
      await expect(drawer).toBeFocused()
    }
    const search = page.locator("#tb-search-btn")
    await search.focus()
    await page.keyboard.press("Enter")
    await expect(page.locator(".search-bar")).toBeFocused()
    await page.locator(".search-bar").fill("5060")
    await expect(page.locator(".result-card").filter({ hasText: "硬件相关知识" })).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(search).toBeFocused()
  })
}

for (const width of [390, 900, 1440]) {
  test(`${width} 像素长文更改字号和字体后进度与滚动位置一致`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(hardware)
    const progress = page.locator("#reading-progress")
    await page.evaluate(async () => {
      await document.fonts.ready
      window.scrollTo({
        top: (document.documentElement.scrollHeight - innerHeight) * 0.4,
        behavior: "instant",
      })
    })
    const error = () =>
      progress.evaluate((el) => {
        const root = document.documentElement
        const expected = scrollY / (root.scrollHeight - root.clientHeight)
        return Math.abs(expected - el.getBoundingClientRect().width / innerWidth)
      })
    await expect.poll(error).toBeLessThan(0.002)
    if (width > 800) {
      await page.evaluate(() => window.scrollBy({ top: -60, behavior: "instant" }))
      await expect(page.locator("#top-bar")).not.toHaveClass(/tb-hidden/)
    }
    await page.locator("#hamburger-btn").click()
    await page.locator(width === 390 ? '[data-sz="large"]' : '[data-sz="small"]').click()
    await expect.poll(error).toBeLessThan(0.002)
    if (width === 900) {
      await page.locator(".hb-font-manager-toggle").click()
      const font = page.locator('.hb-font-manager-btn[data-font="lxgw"]')
      await font.click()
      await expect(font).toHaveText("应用")
      await font.click()
      await expect(font).toHaveText("取消应用")
      await page.evaluate(() => document.fonts.ready)
      await expect.poll(error).toBeLessThan(0.002)
    }
    await page.keyboard.press("Escape")
    await expect.poll(error).toBeLessThan(0.002)
    await page.locator("#back-to-top").click()
    await expect
      .poll(() => progress.evaluate((el) => el.getBoundingClientRect().width))
      .toBeLessThan(1)
  })
}
test("长文图片下载前已按实际比例预留空间，解码后不改变图高", async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(/\/(?:images|static\/previews)\//, async (route) => {
    await gate
    await route.continue()
  })
  await page.setViewportSize({ width: 390, height: 844 })
  const photo = page.locator("article img").first()
  try {
    await page.goto(hardware, { waitUntil: "domcontentloaded" })
    await photo.evaluate((el) => el.scrollIntoView())
    const height = () => photo.evaluate((el) => el.getBoundingClientRect().height)
    const before = await height()
    expect(before).toBeGreaterThan(20)
    release()
    await photo.evaluate((el: HTMLImageElement) => el.decode())
    expect(Math.abs((await height()) - before)).toBeLessThan(1)
  } finally {
    release()
  }
})

test("教程与随笔的面包屑只保留上级，手机正文留出足够行宽", async ({ page }) => {
  for (const [path, parents] of [
    [hardware, ["主页", "计算机入门指南", "01 基础入门"]],
    ["/文章/安巢鸟二三事", ["主页", "随笔与杂谈"]],
  ] as const) {
    await page.goto(path)
    const crumbs = page.locator(".breadcrumb-container")
    await expect(crumbs.locator("a:visible")).toHaveText([...parents])
    await expect(crumbs.locator("p:visible")).toHaveCount(parents.length - 1)
    for (const width of [1440, 390, 360, 320]) {
      await page.setViewportSize({ width, height: 844 })
      const gap = await page
        .locator(".center")
        .evaluate(
          (center) =>
            center.querySelector(".breadcrumb-container")!.getBoundingClientRect().top -
            center.getBoundingClientRect().top,
        )
      expect(gap).toBeGreaterThan(12)
      expect(gap).toBeLessThan(48)
      const article = await page.locator("article").first().boundingBox()
      if (width <= 390) {
        expect(article!.width).toBeGreaterThanOrEqual(width - 60)
        expect(article!.x).toBeGreaterThanOrEqual(20)
        expect(Math.abs(article!.x * 2 + article!.width - width)).toBeLessThan(2)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
  }
})

test("正文引用、配图与署名的间距层次清晰，保留折叠提示和来源链接", async ({ page }) => {
  for (const width of [360, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto("/文章/安巢鸟二三事")
    const quote = page.locator("article blockquote").first()
    await expect(quote).toHaveCSS("border-left-width", "2px")
    await expect(quote.locator("p").last()).toHaveCSS("margin-bottom", "0px")
    await page.goto(hardware)
    const callout = page.locator("article .callout").first()
    await expect(callout).toHaveClass(/is-collapsed/)
    await callout.locator(".callout-title").click()
    await expect(callout).not.toHaveClass(/is-collapsed/)
    for (const name of ["cpu.webp", "hdd.jpg"]) {
      const row = page.locator(`article p:has(> img[src*="/${name}"])`).first()
      const caption = row.locator("xpath=following-sibling::*[1]")
      await expect(caption.locator("small a")).toHaveCount(name === "cpu.webp" ? 1 : 2)
      const metrics = await caption.evaluate((el) => {
        const bounds = el.getBoundingClientRect()
        const after = el.nextElementSibling!
        return {
          above: bounds.top - el.previousElementSibling!.getBoundingClientRect().bottom,
          below: after.getBoundingClientRect().top - bounds.bottom,
          font: parseFloat(getComputedStyle(el.querySelector("small")!).fontSize),
          body: parseFloat(getComputedStyle(el.closest("article")!).fontSize),
          overflow: el.scrollWidth - el.clientWidth,
        }
      })
      expect(metrics.above).toBeGreaterThan(4)
      expect(metrics.below).toBeGreaterThan(metrics.above)
      expect(metrics.font).toBeGreaterThanOrEqual(14)
      expect(metrics.font).toBeLessThan(metrics.body)
      expect(metrics.overflow).toBeLessThanOrEqual(1)
    }
  }
})

test("桌面目录只标记当前章节，读到页尾时进度为 100%", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 760 })
  await page.goto(hardware)
  const current = page.locator('.toc-content a[aria-current="location"]')
  await page.locator('.toc-content a[data-for="cpu"]').click()
  await expect(current).toHaveText("CPU")
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }))
  await expect(page.getByRole("progressbar", { name: "阅读进度" })).toHaveAttribute("aria-valuenow", "100")
  await expect(page.locator(".toc-header")).not.toContainText("%")
  await expect(current).toBeInViewport()
  await expect(page.locator(".toc-content a").last()).toHaveAttribute("aria-current", "location")
})

test("手机目录支持退出、跳转和切换宽屏", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto(hardware)
  const button = page.locator("#chapter-button")
  const menu = page.getByRole("dialog", { name: "本文目录" })
  await button.click()
  await page.keyboard.press("Escape")
  await expect(button).toBeFocused()
  await button.click()
  await menu.getByRole("link", { name: "CPU", exact: true }).click()
  await expect(menu).toBeHidden()
  await expect(page.locator("#cpu")).toBeInViewport()
  await expect(button).toHaveText("CPU")
  await button.click()
  await expect(menu.locator('[aria-current="location"]')).toBeFocused()
  await page.setViewportSize({ width: 1440, height: 850 })
  await expect(menu).toBeHidden()
  await expect(button).toBeHidden()
})

test("窄屏表格能滑到两端，横屏目录的末项完整可见", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto(hardware)
  const table = page.locator("article .scroll-hint.sh-top .table-container").first()
  await expect(table).toBeVisible()
  const limits = await table.evaluate((el) => {
    const left = el.getBoundingClientRect().left
    el.scrollLeft = el.scrollWidth
    return [left, innerWidth - el.getBoundingClientRect().right, el.scrollLeft]
  })
  expect(Math.min(...limits)).toBeGreaterThan(0)
  await page.setViewportSize({ width: 568, height: 260 })
  await page.locator("#chapter-button").click()
  const last = page.locator("#chapter-menu a").last()
  await last.scrollIntoViewIfNeeded()
  await expect(last).toBeInViewport({ ratio: 1 })
  await expect(page.locator("#chapter-menu button")).toBeInViewport({ ratio: 1 })
  await last.click()
  await expect(page.locator("#chapter-menu")).toBeHidden()
})

test("深色模式只降低正文配图亮度，切回浅色恢复", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(hardware)
  const photo = page.locator("article img").first()
  const theme = page.locator("#tb-theme-btn")
  await theme.click()
  await expect(photo).toHaveCSS("filter", "brightness(0.88)")
  await photo.click()
  await expect(page.locator("#lightbox-img")).toBeVisible()
  await expect(page.locator("#lightbox-img")).toHaveCSS("filter", "none")
  await page.keyboard.press("Escape")
  await theme.click()
  await expect(photo).toHaveCSS("filter", "none")
})
