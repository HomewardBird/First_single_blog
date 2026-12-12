import { test, expect } from "@playwright/test"

const stabilize = `
*, *::before, *::after { animation: none !important; transition: none !important; }
#quartz-root { animation: none !important; opacity: 1 !important; transform: none !important; }
html.is-navigating #quartz-root { opacity: 1 !important; }
.hb-reveal, .hb-in { opacity: 1 !important; transform: none !important; }
#random-quote { visibility: hidden !important; }
.giscus { visibility: hidden !important; }
`

async function prep(page: import("@playwright/test").Page, path: string) {
  await page.clock.setFixedTime(new Date("2026-01-01T08:00:00Z"))
  await page.goto(path, { waitUntil: "networkidle" })
  await page.addStyleTag({ content: stabilize })
  await page.waitForTimeout(250)
  await page.evaluate(() => document.fonts.ready)
}

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test("mobile: home", async ({ page }) => {
    await prep(page, "/")
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(400)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(400)
    await expect(page).toHaveScreenshot("mobile-home.png", { fullPage: true })
  })

  test("mobile: essay", async ({ page }) => {
    await prep(page, "/杂谈/安巢鸟二三事")
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(400)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(400)
    await expect(page).toHaveScreenshot("mobile-essay.png", { fullPage: true })
  })

  test("mobile: drawer open", async ({ page }) => {
    await prep(page, "/")
    await page.locator("#nav-toggle-btn").click()
    await page.waitForTimeout(500)
    await expect(page).toHaveScreenshot("mobile-drawer.png")
  })
})

test.describe("desktop panels", () => {
  test("desktop: settings open", async ({ page }) => {
    await prep(page, "/")
    await page.locator("#hamburger-btn").click()
    await page.waitForTimeout(600)
    await expect(page).toHaveScreenshot("desktop-settings.png")
  })

  test("desktop: search open", async ({ page }) => {
    await prep(page, "/")
    await page.locator("#tb-search-btn").click()
    await page.waitForTimeout(800)
    await expect(page).toHaveScreenshot("desktop-search.png")
  })
})
