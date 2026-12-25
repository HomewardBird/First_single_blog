import { test } from "./local-site"
import { prep, fullPage } from "./screenshots"

test.use({ timezoneId: "Asia/Shanghai" })

const pages = [
  { name: "home", path: "/" },
  { name: "about", path: "/关于" },
  { name: "essay", path: "/文章/安巢鸟二三事" },
  { name: "cs", path: "/计算机入门指南/" },
]

for (const theme of ["light", "dark"] as const) {
  for (const p of pages) {
    const suffix = theme === "light" ? "" : "-dark"
    test(`visual: ${p.name} (${theme})`, async ({ page }) => {
      await prep(page, p.path, theme)
      await fullPage(page, `${p.name}${suffix}.png`)
    })
  }
}
