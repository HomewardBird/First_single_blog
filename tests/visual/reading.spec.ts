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
