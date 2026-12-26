import type { Page } from "@playwright/test"
import { test, expect } from "./local-site"

const article = "/计算机入门指南/01-基础入门/01-硬件相关知识"
const full = /\/static\/contentIndex\.json(?:\?|$)/
const slim = /\/static\/contentIndexSlim\.json(?:\?|$)/

async function firstFailure(
  page: Page,
  expectedFailures: Set<string>,
  index: RegExp,
  mode: "中断" | "503" | "错误对象",
) {
  const requests: string[] = []
  await page.route(index, async (route) => {
    const url = route.request().url()
    requests.push(url)
    if (requests.length > 1) return route.continue()
    if (mode !== "错误对象") expectedFailures.add(url)
    if (mode === "中断") return route.abort()
    return route.fulfill({ status: mode === "503" ? 503 : 200, json: { error: "unavailable" } })
  })
  return requests
}

async function search(page: Page, term: string) {
  await page.locator(".search-bar").fill(term)
  const hits = page.locator("a.result-card[href]")
  await expect(hits.filter({ hasText: "硬件相关知识" }).first()).toBeVisible()
  return hits
}

test("标题、中英文正文和带引号的数字均可搜索，切页后复用全文索引", async ({ page }) => {
  const requests: string[] = []
  page.on("request", (request) => {
    if (full.test(request.url())) requests.push(request.url())
  })
  await page.goto("/")
  await expect(page.locator("#latest-posts [data-hb-entered]").first()).toBeVisible()
  expect(requests).toHaveLength(0)
  await page.locator("#tb-search-btn").click()
  await search(page, "硬件相关知识")
  for (const term of ["ASUS", "黑心老板", "5060"]) {
    await page.locator(".search-bar").fill("")
    await expect(page.locator(".result-card")).toHaveCount(0)
    const hits = await search(page, term)
    const urls = await hits.evaluateAll((items) => items.map((item) => item.getAttribute("href")))
    expect(new Set(urls).size).toBe(urls.length)
  }
  await page.locator("a.result-card[href]").filter({ hasText: "硬件相关知识" }).click()
  await expect(page.locator("body")).toHaveAttribute("data-slug", article.slice(1))
  await expect(page).toHaveURL(/\/guide\/hardware(?:#.*)?$/)
  await page.locator("#tb-search-btn").click()
  await search(page, "asus")
  expect(requests).toHaveLength(1)
})

for (const mode of ["中断", "错误对象"] as const) {
  test(`切页后首次搜索遇到${mode}，恢复后能重试`, async ({ page, expectedFailures }) => {
    const requests = await firstFailure(page, expectedFailures, full, mode)
    await page.goto("/")
    await page.locator('.top-nav [data-nav="cs"]').click()
    await expect(page.locator(".cs-nav")).toBeVisible()
    expect(requests).toHaveLength(0)
    await page.locator("#tb-search-btn").click()
    await expect(page.locator(".search-space [role=status]")).toContainText("加载失败")
    expect(requests).toHaveLength(1)
    await page.keyboard.press("Escape")
    await page.locator("#tb-search-btn").click()
    await search(page, "5060")
    expect(requests).toHaveLength(2)
  })
}

test("断网期间输入搜索词，联网后自动显示结果且不逐字重试", async ({
  page,
  context,
  expectedFailures,
}) => {
  const requests: string[] = []
  page.on("request", (request) => {
    if (!full.test(request.url())) return
    requests.push(request.url())
    if (requests.length === 1) expectedFailures.add(request.url())
  })
  // 首次点击也会加载彩蛋脚本，等它完成再断网，避免把无关资源混进故障测试。
  const egg = page.waitForEvent("requestfinished", (request) =>
    request.url().includes("/static/egg.js"),
  )
  await page.goto("/", { waitUntil: "networkidle" })
  await page.mouse.click(1, 1)
  await egg
  await context.setOffline(true)
  try {
    await page.locator("#tb-search-btn").click()
    await expect(page.locator(".search-space [role=status]")).toContainText("加载失败")
    await page.locator(".search-bar").pressSequentially("ASUS")
    expect(requests).toHaveLength(1)
  } finally {
    await context.setOffline(false)
  }
  await expect(
    page.locator("a.result-card[href]").filter({ hasText: "硬件相关知识" }),
  ).toBeVisible()
  await expect(page.locator(".search-space [role=status]")).toHaveCount(0)
  expect(requests).toHaveLength(2)
})

test.describe("触屏抽屉与精简索引", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })
  // 每次构建都以正常加载的首页为对照，新增文章无需改写故障测试里的篇数。
  let titles: string[]
  let tree: string[]
  test.beforeAll(async ({ browser, baseURL }) => {
    const reference = await browser.newPage({ baseURL, serviceWorkers: "block" })
    try {
      await reference.goto("/")
      await expect(reference.locator("#latest-posts [data-hb-entered]").first()).toBeAttached()
      const items = reference.locator(".explorer-ul .tree-item-self")
      await expect(items.first()).toBeAttached()
      tree = (await items.allTextContents()).sort()
      titles = (await reference.locator("#latest-posts .post-card-title").allTextContents()).sort()
      expect(titles.length).toBeGreaterThan(0)
    } finally {
      await reference.close()
    }
  })

  for (const [path, mode] of [
    ["/", "中断"],
    ["/", "503"],
    ["/", "错误对象"],
    ["/文章/安巢鸟二三事", "中断"],
    [article, "503"],
  ] as const) {
    test(`${path} 首次请求${mode}仍有导航，重连和旋转不重复加载`, async ({
      page,
      expectedFailures,
    }) => {
      const requests = await firstFailure(page, expectedFailures, slim, mode)
      await page.goto(path)
      const toggle = page.locator("#nav-toggle-btn")
      await toggle.tap()
      const menu = page.locator(".mobile-nav-menu")
      const items = page.locator(".explorer-ul .tree-item-self")
      if (path === "/") {
        const cards = page.locator("#latest-posts .post-card-title")
        expect((await cards.allTextContents()).sort()).toEqual(titles)
        await expect(page.locator("#latest-posts")).not.toContainText("暂无文章")
      }
      const sections = page.locator('.top-nav a[data-nav]:not([data-nav="home"])')
      await expect(menu.locator("a")).toHaveText(await sections.allTextContents())
      await expect(menu.locator('[data-nav="cs"]')).toBeInViewport()
      await expect(items).toHaveCount(0)
      expect(requests).toHaveLength(1)
      if (path === "/文章/安巢鸟二三事") {
        await menu.locator('[data-nav="cs"]').tap()
        await expect(page.locator("body")).toHaveClass(/cs-page/)
        await toggle.tap()
      } else {
        await page.evaluate(() => {
          window.dispatchEvent(new Event("online"))
          window.dispatchEvent(new Event("online"))
        })
      }
      await expect.poll(async () => (await items.allTextContents()).sort()).toEqual(tree)
      await expect(menu).toHaveCount(0)
      await expect(page.locator(".mobile-drawer-head")).toHaveCount(1)
      if (path === "/")
        await expect(page.locator("#latest-posts [data-hb-entered]")).toHaveCount(titles.length)
      await page.setViewportSize({ width: 844, height: 390 })
      await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden")
      if (path !== "/") await expect(page.locator(".cs-nav")).toBeVisible()
      else {
        // 等横屏头图真正加载后再转回竖屏，避免 Firefox 中途取消解码。
        const hero = page.locator(".home-hero")
        await expect(hero).toHaveCSS("background-image", /\/static\/light\.webp/)
        await hero.evaluate(async (el) => {
          const img = new Image()
          img.src = getComputedStyle(el).backgroundImage.split('"')[1]
          await img.decode()
        })
      }
      await page.setViewportSize({ width: 390, height: 844 })
      await toggle.tap()
      await expect(items.first()).toBeInViewport()
      await expect(menu).toHaveCount(0)
      expect(requests).toHaveLength(2)
    })
  }
})

test("有效索引里没有本栏目文章才显示暂无文章", async ({ page }) => {
  await page.route(slim, async (route) => {
    const data = await (await route.fetch()).json()
    for (const key in data) if (key.startsWith("文章/") && key !== "文章/index") delete data[key]
    await route.fulfill({ json: data })
  })
  await page.route("**/" + encodeURIComponent("文章") + "/", async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace(
      /<div id="article-archive">[\s\S]*?<\/article>/,
      '<div id="article-archive"></div></article>',
    )
    await route.fulfill({ response, body })
  })
  await page.goto("/文章/")
  await expect(page.locator("#article-archive .latest-empty")).toHaveText("暂无文章")
  await expect(page.locator(".explorer-ul .tree-item-self").first()).toBeAttached()
})
