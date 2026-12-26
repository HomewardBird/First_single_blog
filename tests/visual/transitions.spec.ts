import { test, expect } from "@playwright/test"

const shot = (name: string) => test.info().outputPath(name)

function watchTransitionClasses(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const seen: string[] = []
    ;(window as any).__vtSeen = seen
    const names = ["hb-vt-page", "hb-nav-fallback", "hb-theme-vt"]
    new MutationObserver(() => {
      for (const name of names) {
        if (document.documentElement.classList.contains(name) && !seen.includes(name))
          seen.push(name)
      }
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
  })
}
const seenClasses = (page: import("@playwright/test").Page) =>
  page.evaluate(() => (window as any).__vtSeen as string[])

function trackErrors(page: import("@playwright/test").Page) {
  const errors: string[] = []
  page.on("console", (msg) => {
    if (msg.type() === "error" && !/giscus/i.test(msg.text())) errors.push(msg.text())
  })
  return errors
}

test.describe("motion", () => {
  test.use({ reducedMotion: "no-preference" })

  test("desktop: page fade-through, fixed topbar, back home, theme circle", async ({ page }) => {
    const errors = trackErrors(page)
    await page.goto("/", { waitUntil: "networkidle" })
    await expect(page.locator("#latest-posts .post-card").first()).toBeVisible()
    const count = await page.locator("#latest-posts .post-card").count()
    await page.waitForTimeout(800)
    await page.screenshot({ path: shot("desktop-01-home.png") })

    await watchTransitionClasses(page)
    const card = page.locator("#latest-posts .post-card").filter({ hasText: "讨厌励志" })
    await card.hover()
    await page.waitForTimeout(150)
    await card.click()
    await expect.poll(() => decodeURIComponent(page.url())).toContain("/posts/pep-talks")
    await expect(page.locator(".article-title")).toContainText("讨厌励志的故事")
    await expect(page.locator("html")).toHaveClass(/hb-spa-nav/)
    await expect(page.locator("html")).not.toHaveClass(/is-navigating|hb-theme-vt/)
    await expect(page.locator("[style*='view-transition-name']")).toHaveCount(0)
    expect(await seenClasses(page)).toContain("hb-nav-fallback")
    expect(await seenClasses(page)).not.toContain("hb-vt-page")
    await page.waitForTimeout(500)
    await page.screenshot({ path: shot("desktop-02-article.png") })

    await page.goBack()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator("#latest-posts .post-card")).toHaveCount(count)
    await expect(page.locator("#latest-posts .post-card").first()).toBeVisible()
    await expect(page.locator("html")).not.toHaveClass(/hb-theme-vt|is-navigating/)
    await expect(page.locator("#top-bar")).toHaveCSS("position", "fixed")
    await page.waitForTimeout(500)
    await page.screenshot({ path: shot("desktop-03-back-home.png") })

    await page.locator("#tb-theme-btn").click()
    await expect(page.locator("html")).toHaveAttribute("saved-theme", "dark")
    expect(await seenClasses(page)).toContain("hb-theme-vt")
    await expect(page.locator("html")).not.toHaveClass(/hb-theme-vt/)
    await page.waitForTimeout(600)
    await page.screenshot({ path: shot("desktop-04-dark-home.png") })
    await page.locator("#tb-theme-btn").click()
    await expect(page.locator("html")).toHaveAttribute("saved-theme", "light")
    await expect(page.locator("html")).not.toHaveClass(/hb-theme-vt/)
    await page.waitForTimeout(600)

    expect(errors).toEqual([])
  })

  test.describe("mobile", () => {
    test.use({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    })

    test("mobile: page transition, back home, theme circle, no overflow", async ({ page }) => {
      const errors = trackErrors(page)
      await page.goto("/", { waitUntil: "networkidle" })
      await expect(page.locator("#latest-posts .post-card").first()).toBeVisible()
      const count = await page.locator("#latest-posts .post-card").count()
      await page.waitForTimeout(800)
      await page.screenshot({ path: shot("mobile-01-home.png") })

      await watchTransitionClasses(page)
      const card = page.locator("#latest-posts .post-card").filter({ hasText: "讨厌励志" })
      await card.scrollIntoViewIfNeeded()
      await page.waitForTimeout(150)
      await card.click()
      await expect.poll(() => decodeURIComponent(page.url())).toContain("/posts/pep-talks")
      await expect(page.locator(".article-title")).toContainText("讨厌励志的故事")
      await expect(page.locator("html")).not.toHaveClass(/is-navigating|hb-theme-vt/)
      await expect.poll(() => seenClasses(page)).toContain("hb-nav-fallback")
      expect(await seenClasses(page)).not.toContain("hb-vt-page")
      await page.waitForTimeout(500)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBe(0)
      await page.screenshot({ path: shot("mobile-02-article.png") })

      await page.goBack()
      await expect(page).toHaveURL(/\/$/)
      await expect(page.locator("#latest-posts .post-card")).toHaveCount(count)
      await expect(page.locator("#latest-posts .post-card").first()).toBeVisible()
      await expect(page.locator("html")).not.toHaveClass(/is-navigating|hb-theme-vt/)
      await page.waitForTimeout(500)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBe(0)
      await page.screenshot({ path: shot("mobile-03-back-home.png") })

      await page.locator("#tb-theme-btn").click()
      await expect(page.locator("html")).toHaveAttribute("saved-theme", "dark")
      expect(await seenClasses(page)).toContain("hb-theme-vt")
      await expect(page.locator("html")).not.toHaveClass(/hb-theme-vt/)
      await page.waitForTimeout(600)
      await page.screenshot({ path: shot("mobile-04-dark-home.png") })
      await page.locator("#tb-theme-btn").click()
      await expect(page.locator("html")).toHaveAttribute("saved-theme", "light")
      await page.waitForTimeout(600)

      expect(errors).toEqual([])
    })
  })
})

test("reduced motion: no view transitions, page still updates", async ({ page }) => {
  const errors = trackErrors(page)
  await page.goto("/", { waitUntil: "networkidle" })
  await page.locator("#latest-posts .post-card").filter({ hasText: "讨厌励志" }).click()
  await expect.poll(() => decodeURIComponent(page.url())).toContain("/posts/pep-talks")
  await expect(page.locator(".article-title")).toContainText("讨厌励志的故事")
  await expect(page.locator("html")).not.toHaveClass(/hb-nav-fallback|hb-theme-vt/)
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.locator("#latest-posts .post-card").first()).toBeVisible()
  await expect(page.locator("#latest-posts .post-card").first()).toBeVisible()
  expect(errors).toEqual([])
})

test("手机顶栏按钮按压反馈遵循减少动态效果设置", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")
  const button = page.locator("#hamburger-btn")
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion })
    await button.hover()
    await page.mouse.down()
    await expect(button).toHaveCSS("scale", reducedMotion === "reduce" ? "none" : "0.96")
    await page.mouse.up()
    await expect(page.locator("#hamburger-close-btn")).toBeFocused()
    await page.keyboard.press("Escape")
    await expect(button).toBeFocused()
  }
})
