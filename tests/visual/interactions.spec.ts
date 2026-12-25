import { test, expect } from "./local-site"
import { prep, fullPage } from "./screenshots"

test.use({ timezoneId: "Asia/Shanghai" })

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test("mobile: home", async ({ page }) => {
    await prep(page, "/")
    await fullPage(page, "mobile-home.png")
  })

  test("mobile: essay", async ({ page }) => {
    await prep(page, "/文章/安巢鸟二三事")
    await fullPage(page, "mobile-essay.png")
  })

  test("mobile: drawer open", async ({ page }) => {
    await prep(page, "/")
    await page.locator("#nav-toggle-btn").click()
    await expect(page.locator(".mobile-drawer-brand")).toBeInViewport()
    await expect(page).toHaveScreenshot("mobile-drawer.png")
  })
})

test.describe("desktop panels", () => {
  test("desktop: settings open", async ({ page }) => {
    await prep(page, "/")
    await page.locator("#hamburger-btn").click()
    await expect(page.locator("#hamburger-close-btn")).toBeFocused()
    await expect(page).toHaveScreenshot("desktop-settings.png")
  })

  test("desktop: search open", async ({ page }) => {
    await prep(page, "/")
    await page.locator("#tb-search-btn").click()
    await expect(page.locator(".search-bar")).toBeFocused()
    await expect(page).toHaveScreenshot("desktop-search.png")
  })
})
