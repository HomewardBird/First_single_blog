import { test, expect } from "@playwright/test"

const pages = [
  { name: "home", path: "/" },
  { name: "about", path: "/关于" },
  { name: "essay", path: "/杂谈/安巢鸟二三事" },
  { name: "cs", path: "/计算机入门指南/" },
]

const stabilize = `
*, *::before, *::after { animation: none !important; transition: none !important; }
.hb-reveal, .hb-in { opacity: 1 !important; transform: none !important; }
#random-quote { visibility: hidden !important; }
`

for (const theme of ["light", "dark"] as const) {
  for (const p of pages) {
    const suffix = theme === "light" ? "" : "-dark"
    test(`visual: ${p.name} (${theme})`, async ({ page }) => {
      await page.clock.setFixedTime(new Date("2026-01-01T08:00:00Z"))
      await page.goto(p.path, { waitUntil: "networkidle" })
      if (theme === "dark") {
        await page.evaluate(() => {
          document.documentElement.setAttribute("saved-theme", "dark")
          document.documentElement.setAttribute("data-theme", "dark")
        })
      }
      await page.addStyleTag({ content: stabilize })
      await page.evaluate(() => document.fonts.ready)
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await page.waitForTimeout(400)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForTimeout(400)
      await expect(page).toHaveScreenshot(`${p.name}${suffix}.png`, { fullPage: true })
    })
  }
}
