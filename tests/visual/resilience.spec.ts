import { test, expect, offlineReload } from "./local-site"

for (const mode of ["禁止访问", "写入失败"] as const) {
  test(`本地存储${mode}时仍可阅读、切换主题和临时调整设置`, async ({ page }) => {
    await page.addInitScript((failure) => {
      if (failure === "禁止访问") {
        for (const key of ["localStorage", "sessionStorage"])
          Object.defineProperty(window, key, {
            get() {
              throw new DOMException("Storage disabled", "SecurityError")
            },
          })
      } else {
        localStorage.setItem("fontSize", "small")
        Storage.prototype.setItem = () => {
          throw new DOMException("Full", "QuotaExceededError")
        }
      }
    }, mode)
    await page.goto("/")
    const menu = page.locator("#hamburger-btn")
    await menu.click()
    await expect(page.locator(".hb-bg-btn")).toHaveCount(4)
    await expect(page.locator("#random-quote")).toHaveText(/「\s*[^…\s」]+.*」/)
    if (mode === "写入失败") await expect(page.locator("html")).toHaveCSS("font-size", "14px")
    await page.locator('[data-sz="large"]').click()
    await expect(page.locator("html")).toHaveCSS("font-size", "19px")
    await expect(page.getByRole("status").filter({ hasText: "浏览器无法保存设置" })).toBeVisible()
    await page.locator('.hb-bg-btn[data-bg="blue"]').click()
    await page.locator('.hb-fc-btn[data-fc="sepia"]').click()
    await menu.click()
    await page.locator('.top-nav [data-nav="about"]').click()
    const body = page.locator("body")
    await expect(body).toHaveAttribute("data-bg-color", "blue")
    await expect(body).toHaveAttribute("data-font-sepia", "true")
    await page.locator("#tb-theme-btn").click()
    await expect(body).toHaveAttribute("data-bg-color", "dark")
    await page.locator("#tb-theme-btn").click()
    await expect(body).toHaveAttribute("data-bg-color", "blue")
    await expect(page.locator("html")).toHaveCSS("font-size", "19px")
  })
}

test.describe("老访客的文章索引", () => {
  test.use({ serviceWorkers: "allow" })
  test("联网首次返回就看到新文章，离线刷新仍能阅读更新后的列表", async ({ page, context }) => {
    const index = page.waitForRequest(/\/static\/contentIndexSlim\.json(?:\?|$)/)
    await page.goto("/")
    await page.waitForFunction(() => document.querySelector("#latest-posts [data-hb-entered]"))
    const cards = page.locator("#latest-posts .post-card-title")
    const titles = (await cards.allTextContents()).sort()
    expect(titles.length).toBeGreaterThan(1)
    const missing = await page.evaluate(
      async (path) => {
        await navigator.serviceWorker.register("/sw.js")
        await navigator.serviceWorker.ready
        if (!navigator.serviceWorker.controller) {
          await new Promise((resolve) =>
            navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }),
          )
        }
        const name = (await caches.keys()).find((k) => k.startsWith("homewardbird-site-"))!
        const cache = await caches.open(name)
        const data = await (await cache.match(path))!.json()
        const article = Object.keys(data).find(
          (k) =>
            /^(随笔|杂谈)\//.test(k) &&
            !k.endsWith("/index") &&
            Array.from(document.querySelectorAll(".post-card-title")).some(
              (el) => el.textContent === data[k].title,
            ),
        )!
        const title = data[article].title
        delete data[article]
        await cache.put(path, Response.json(data))
        return title
      },
      (await index).url(),
    )
    expect(titles).toContain(missing)
    async function checkList() {
      await expect(page.locator("#latest-posts [data-hb-entered]").first()).toBeAttached()
      await expect.poll(async () => (await cards.allTextContents()).sort()).toEqual(titles)
    }
    await page.reload()
    await checkList()
    // 切走前让浏览器完成首页字体加载。
    await page.evaluate(() => document.fonts.ready)
    await page.locator('.top-nav [data-nav="about"]').click()
    await expect(page.locator("body")).toHaveAttribute("data-slug", "关于")
    await page.locator('.top-nav [data-nav="home"]').click()
    await expect(page.locator("body")).toHaveAttribute("data-slug", "index")
    await checkList()
    const quote = page.locator("#random-quote")
    await expect(quote).toHaveText(/「\s*[^…\s」]+.*」/)
    const lastQuote = await quote.innerText()
    await page.evaluate(() => document.fonts.ready)
    try {
      await offlineReload(page)
      await checkList()
      await expect(quote).toHaveText(lastQuote)
      await page.evaluate(() => document.fonts.ready)
    } finally {
      await context.setOffline(false)
    }
  })
})
