import { test, expect } from "./local-site"

test("站内切页后保留字号、文字颜色和独立的阅读背景", async ({ page }) => {
  await page.goto("/")
  await page.locator("#hamburger-btn").click()
  await page.locator('.hb-font-btn[data-sz="large"]').click()
  await page.locator('.hb-fc-btn[data-fc="sepia"]').click()
  await page.locator('.hb-bg-btn[data-bg="blue"]').click()
  await page.locator("#hamburger-close-btn").click()
  await expect(page.locator("body")).toHaveAttribute("data-bg-color", "white")
  await page.locator('.top-nav [data-nav="about"]').click()
  await expect(page.locator("body")).toHaveAttribute("data-bg-color", "blue")
  await expect(page.locator("body")).toHaveAttribute("data-font-sepia", "true")
  await page.locator("#hamburger-btn").click()
  await expect(page.locator(".hb-font-btn.active")).toHaveAttribute("data-sz", "large")
  await expect(page.locator(".hb-fc-btn.active")).toHaveAttribute("data-fc", "sepia")
  await page.screenshot({ path: test.info().outputPath("saved-settings.png") })
  await page.locator("#hamburger-close-btn").click()
  await page.goBack()
  await expect(page.locator("body")).toHaveAttribute("data-bg-color", "white")
  await expect(page.locator("body")).toHaveAttribute("data-font-sepia", "true")
})

test("正文实际使用选中的文字颜色，刷新后保留", async ({ page }) => {
  await page.goto("/文章/安巢鸟二三事")
  const ink = () =>
    page
      .locator("article p")
      .first()
      .evaluate((p) => getComputedStyle(p).color)
  const initial = await ink()
  await page.locator("#hamburger-btn").click()
  for (const [option, expected] of [
    ["gray", "rgb(78, 78, 78)"],
    ["sepia", "rgb(100, 71, 17)"],
    ["blue", "rgb(40, 75, 99)"],
  ]) {
    await page.locator('.hb-fc-btn[data-fc="' + option + '"]').click()
    await expect.poll(ink).toBe(expected)
  }
  await page.reload()
  await expect.poll(ink).toBe("rgb(40, 75, 99)")
  await page.locator("#tb-theme-btn").click()
  await expect.poll(ink).toBe("rgb(164, 200, 240)")
  await page.locator("#tb-theme-btn").click()
  await page.locator("#hamburger-btn").click()
  await page.locator('.hb-fc-btn[data-fc="auto"]').click()
  await expect.poll(ink).toBe(initial)
})

test("首页跟随主题，浅色与深色阅读背景分别保存", async ({ page }) => {
  await page.goto("/")
  const menu = page.locator("#hamburger-btn")
  const theme = page.locator("#tb-theme-btn")
  const body = page.locator("body")
  await menu.click()
  await expect(page.getByText("主页背景", { exact: true })).toHaveCount(0)
  await expect(page.getByRole("button", { name: /锁定/ })).toHaveCount(0)
  await page.locator('.hb-bg-btn[data-bg="gray"]').click()
  await expect(body).toHaveAttribute("data-bg-color", "white")
  await page.screenshot({ path: test.info().outputPath("home-settings.png") })
  await menu.click()
  await page.locator('.top-nav [data-nav="about"]').click()
  await expect(body).toHaveAttribute("data-bg-color", "gray")
  await theme.click()
  await expect(body).toHaveAttribute("data-bg-color", "dark")
  await menu.click()
  await page.locator('.hb-bg-btn[data-bg="black"]').click()
  await expect(body).toHaveAttribute("data-bg-color", "black")
  await menu.click()
  await page.reload()
  await expect(body).toHaveAttribute("data-bg-color", "black")
  await theme.click()
  await expect(body).toHaveAttribute("data-bg-color", "gray")
})

test("深色主题切页后保留浏览器主题色，浅色模式不丢失偏好", async ({ page }) => {
  await page.goto("/")
  await page.locator("#hamburger-btn").click()
  await page.locator('.hb-fc-btn[data-fc="gray"]').click()
  await page.locator("#hamburger-close-btn").click()
  const theme = page.locator("#tb-theme-btn")
  await theme.click()
  await expect(page.locator("html")).toHaveAttribute("saved-theme", "dark")
  await expect(page.locator("body")).not.toHaveAttribute("data-font-gray", "true")
  await page.locator('.top-nav [data-nav="about"]').click()
  await expect(page.locator("body")).toHaveAttribute("data-slug", "关于")
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#161618")
  await theme.click()
  await expect(page.locator("body")).toHaveAttribute("data-font-gray", "true")
})

for (const old of ["dark", "light"]) {
  test(`旧版文字颜色 ${old} 继承自动模式，保留旧值`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem("fontColor", value), old)
    await page.goto("/文章/安巢鸟二三事")
    for (const dark of [false, true]) {
      if (dark) await page.locator("#tb-theme-btn").click()
      await page.locator("#hamburger-btn").click()
      await expect(page.locator(".hb-fc-btn")).toHaveText(
        dark ? ["自动", "复古", "蓝调"] : ["自动", "灰色", "复古", "蓝调"],
      )
      await expect(page.locator(".hb-fc-btn.active")).toHaveAttribute("data-fc", "auto")
      await expect(page.locator("article p").first()).toHaveCSS(
        "color",
        dark ? "rgb(235, 235, 236)" : "rgb(43, 43, 43)",
      )
      await page.locator("#hamburger-close-btn").click()
    }
    expect(await page.evaluate(() => localStorage.getItem("fontColor"))).toBe(old)
  })
}

test("引言加载较慢时离开并返回首页，仍显示本次引言", async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let requests = 0
  await page.route("**/quotes.json", async (route) => {
    requests++
    await gate
    await route.continue()
  })
  await page.goto("/", { waitUntil: "domcontentloaded" })
  try {
    await page.locator('.top-nav [data-nav="about"]').click()
    await expect(page.locator("#random-quote")).toHaveCount(0)
    await page.locator('.top-nav [data-nav="home"]').click()
    await expect(page.locator("#random-quote")).toBeAttached()
  } finally {
    release()
  }
  const history = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("homewardbird-recent-quotes") || "[]"))
  await expect.poll(history).toHaveLength(1)
  const [text] = await history()
  await expect(page.locator("#random-quote")).toHaveText("「 " + text + " 」")
  expect(requests).toBe(1)
})

test("计算机专栏只有一组翻页链接，跨章节后目录同步", async ({ page }) => {
  await page.goto("/计算机入门指南/01-基础入门/01-硬件相关知识")
  await expect(page.locator(".cs-nav")).toHaveCount(1)
  const next = page.locator(".page-pagination .pagination-next")
  await expect(next).toBeVisible()
  await next.click()
  await expect(page.locator(".cs-nav a.active")).toContainText("你该知道的电脑认知")
  await expect(page.locator(".page-pagination")).toHaveCount(1)
  await page.screenshot({ path: test.info().outputPath("chapter.png") })
  await page.locator('.top-nav [data-nav="home"]').click()
  await expect(page.locator(".cs-nav")).toHaveCount(0)
})

test("字体下载、应用、切页、取消都能同步到面板", async ({ page }) => {
  await page.goto("/")
  const open = async () => {
    await page.locator("#hamburger-btn").click()
    await page.locator(".hb-font-manager-toggle").click()
  }
  await open()
  const font = page.locator('.hb-font-manager-btn[data-font="lxgw"]')
  await font.click()
  await expect(font).toHaveText("应用")
  await font.click()
  await expect(font).toHaveText("取消应用")
  await expect(page.locator(".post-card-title").first()).not.toHaveCSS("font-family", /HB-CardTitle/)
  await page.locator("#hamburger-close-btn").click()
  await page.locator('.top-nav [data-nav="about"]').click()
  await expect(page.locator("body")).toHaveAttribute("data-slug", "关于")
  await open()
  await expect(font).toHaveText("取消应用")
  await font.click()
  await expect(font).toHaveText("应用")
  await expect(page.locator("html")).not.toHaveAttribute("data-font-family", "lxgw")
})

test.describe("手机阅读设置", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 680 } })
  test("小屏能看清并点到每个底色，旧版偏好继续有效", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("bgColorHome", "blue")
      localStorage.setItem("bgColorContent", "black")
      localStorage.setItem("bgLocked", "true")
    })
    await page.goto("/")
    await expect(page.locator("body")).toHaveAttribute("data-bg-color", "white")
    await page.locator("#hamburger-btn").tap()
    const buttons = page.locator(".hb-bg-btn")
    await expect(buttons).toHaveCount(4)
    await page.locator('[data-sz="large"]').tap()
    await buttons.last().tap()
    await expect(buttons.last()).toHaveAttribute("aria-pressed", "true")
    const menu = page.locator("#hamburger-menu")
    expect(await menu.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    for (const button of await buttons.all()) {
      const rect = await button.boundingBox()
      expect(rect!.height).toBeGreaterThanOrEqual(44)
      expect(rect!.x + rect!.width).toBeLessThanOrEqual(320)
    }
    await page.screenshot({ path: test.info().outputPath("mobile-settings.png") })
    await page.locator("#hamburger-close-btn").tap()
    await expect(menu).toHaveJSProperty("inert", true)
    const title = page.locator("#latest-posts [data-hb-entered] .post-card-title").first()
    await title.scrollIntoViewIfNeeded()
    await expect(title).toBeInViewport()
    await title.tap()
    await expect(page.locator("body")).not.toHaveAttribute("data-slug", "index")
    await expect(page.locator("body")).toHaveAttribute("data-bg-color", "blue")
    await page.locator("#tb-theme-btn").tap()
    await expect(page.locator("body")).toHaveAttribute("data-bg-color", "black")
    await page.locator("#hamburger-btn").tap()
    await expect(buttons).toHaveCount(2)
    const fills = await buttons.evaluateAll((items) =>
      items.map((button) => getComputedStyle(button).backgroundColor),
    )
    expect(fills[0]).not.toEqual(fills[1])
    await page.screenshot({ path: test.info().outputPath("mobile-dark-settings.png") })
  })
})
