import { test, expect } from "./local-site"

test.use({
  // Firefox 的手机模拟会卡在首次 setViewportSize，保留同样的屏宽、触屏和像素密度。
  isMobile: async ({ browserName }, use) => use(browserName !== "firefox"),
  hasTouch: true,
  deviceScaleFactor: 2,
})

for (const width of [320, 768, 769, 1440, 1920]) {
  test(`首页只下载当前主题的头图，宽度 ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.emulateMedia({ colorScheme: width === 768 || width === 1440 ? "dark" : "light" })
    const images: string[] = []
    page.on("request", (req) => {
      if (/\/static\/(?:hero-.*|light|dark)\.webp/.test(req.url())) images.push(req.url())
    })
    await page.goto("/")
    const hero = page.locator(".home-hero")
    await expect(hero).toBeVisible()
    const image = await hero.evaluate((el) => getComputedStyle(el).backgroundImage)
    expect(images).toHaveLength(1)
    expect(image).toContain(images[0])
    const theme = width === 768 || width === 1440 ? "dark" : "light"
    const name =
      width <= 768
        ? "hero-mobile-" + theme + ".webp"
        : width <= 1600
          ? theme + ".webp"
          : "hero-" + theme + ".webp"
    expect(new URL(images[0]).pathname).toBe("/static/" + name)
    await expect(page.locator('link[rel="preload"][as="image"]')).toHaveAttribute(
      "href",
      new URL(images[0]).pathname + new URL(images[0]).search,
    )
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    await page.screenshot({ path: test.info().outputPath(`home-${width}.png`) })
  })
}

test.describe("普通桌面屏", () => {
  test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1.25, isMobile: false })
  test("首页预加载与显示共用 2560 头图，暖白站名只加载两字文楷", async ({ page }) => {
    const images: string[] = []
    const fonts: string[] = []
    page.on("request", (request) => {
      if (request.resourceType() === "font") fonts.push(request.url())
      if (/\/static\/(?:hero-.*|light|dark)\.webp/.test(request.url())) images.push(request.url())
    })
    await page.goto("/")
    const title = page.locator(".home-hero .site-title")
    await expect(title).toHaveCSS("color", "rgb(255, 250, 240)")
    await expect(title).toHaveCSS("font-family", /^["']?HB-Wordmark/)
    const info = await page.evaluate(async () => {
      await document.fonts.ready
      const hero = getComputedStyle(document.querySelector(".home-hero")!).backgroundImage
      const image = new Image()
      image.src = hero.split('"')[1]
      await image.decode()
      return {
        width: image.naturalWidth,
        url: image.src,
        preloaded: document.querySelector<HTMLLinkElement>('link[rel="preload"][as="image"]')?.href,
        ready: [...document.fonts].some(
          (face) => face.family === "HB-Wordmark" && face.status === "loaded",
        ),
      }
    })
    expect(info.width).toBe(2560)
    expect(info.preloaded).toBe(info.url)
    expect(images).toEqual([info.url])
    expect(info.ready).toBe(true)
    await expect(page.locator(".pinned-card .post-card-title")).toHaveCSS("font-family", /HB-CardTitle/)
    await expect(page.locator(".post-card-title").last()).toHaveCSS("font-family", /HB-CardTitle/)
    await expect(page.locator(".post-card-desc").first()).not.toHaveCSS("font-family", /HB-CardTitle/)
    expect(
      await page.evaluate(() =>
        [...document.fonts].some((font) => font.family === "HB-CardTitle" && font.status === "loaded"),
      ),
    ).toBe(true)
    expect(fonts.some((url) => /\/fonts\/lxgwwenkai/i.test(url))).toBe(false)
    await page.locator("#tb-theme-btn").click()
    await expect(page.locator(".home-hero")).toHaveCSS("background-image", /\/static\/dark\.webp/)
    await expect(title).toHaveCSS("color", "rgb(255, 250, 240)")
  })
})

test("封面加载较慢时首页仍预留空间，图片出现后卡片保持原位", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route("**/*.cover.webp", async (route) => {
    await gate
    await route.continue()
  })
  const cover = page.locator("#latest-posts .post-card-thumb img").first()
  const columns = page.locator("#latest-posts .masonry-col")
  const layout = () => columns.evaluateAll((cols) => cols.map((col) => col.textContent))
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" })
    await expect(columns).toHaveCount(2)
    // WebKit 可能等被测试拦住的封面加载完才兑现 fonts.ready。
    // 只等待卡片实际使用的字体，放行封面后再等完整布局。
    await page
      .locator(".post-card-title")
      .first()
      .evaluate(async (title) => {
        const style = getComputedStyle(title)
        await document.fonts.load(
          style.fontWeight + " " + style.fontSize + " " + style.fontFamily,
          title.textContent || "",
        )
      })
    await expect(cover).toHaveJSProperty("complete", false)
    await expect(cover).toBeVisible()
    const before = await layout()
    release()
    await cover.evaluate((img: HTMLImageElement) => img.decode())
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    )
    expect(await layout()).toEqual(before)
  } finally {
    release()
  }
})

test("抽屉打开时旋转屏幕，恢复滚动并保持卡片顺序", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")
  // 同一时间发布的文章按访客语言排序。测旋转前先等浏览器完成首次排版。
  await expect(page.locator("#latest-posts [data-hb-entered]").first()).toBeAttached()
  const cards = page.locator("#latest-posts .post-card")
  const titles = await cards.allTextContents()
  expect(titles.length).toBeGreaterThan(1)
  const toggle = page.locator("#nav-toggle-btn")
  await toggle.tap()
  await expect(toggle).toHaveAttribute("aria-expanded", "true")
  await expect(page.locator("html")).toHaveCSS("overflow", "hidden")
  await page.screenshot({ path: test.info().outputPath("drawer-open.png") })
  await page.setViewportSize({ width: 900, height: 390 })
  await expect(page.locator("#sidebar-backdrop")).not.toHaveClass(/open/)
  await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden")
  await page.evaluate(() => window.scrollTo({ top: 250, behavior: "instant" }))
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0)
  await page.screenshot({ path: test.info().outputPath("landscape.png") })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
  await expect.poll(() => cards.allTextContents()).toEqual(titles)
  await toggle.tap()
  await page.keyboard.press("Escape")
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
})

test("正文使用照片预览，点开灯箱才下载原图，阅读进度跟随滚动", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const originals: string[] = []
  page.on("request", (req) => {
    if (/雪景\d+\.jpg/.test(decodeURI(req.url()))) originals.push(req.url())
  })
  await page.goto("/")
  await page.locator("#latest-posts .post-card").filter({ hasText: "杭州雪夜" }).tap()
  await expect(page.locator(".article-title")).toContainText("杭州雪夜")
  const photo = page.locator("article img").first()
  await expect(photo).toBeVisible()
  await photo.scrollIntoViewIfNeeded()
  await photo.evaluate((img: HTMLImageElement) => img.decode())
  const original = await photo.evaluate((img: HTMLImageElement) => img.src)
  expect(new URL(original).search).toMatch(/^\?v=[a-f0-9]{16}$/)
  expect(originals).toEqual([])
  await expect.poll(() => page.evaluate(() => !!(window as any).__hbLightboxReady)).toBeTruthy()
  await page.screenshot({ path: test.info().outputPath("preview.png") })
  await photo.tap()
  const full = page.locator("#lightbox-img")
  await expect(full).toBeVisible()
  await full.evaluate((img: HTMLImageElement) => img.decode())
  expect(originals).toEqual([original])
  await page.screenshot({ path: test.info().outputPath("photo.png") })
  await page.keyboard.press("Escape")
  await page.evaluate(() =>
    window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
  )
  const progress = page.locator("#reading-progress")
  await expect
    .poll(() => progress.evaluate((el) => el.getBoundingClientRect().width / innerWidth))
    .toBeGreaterThan(0.98)
  await page.locator("#back-to-top").tap()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect
    .poll(() => progress.evaluate((el) => el.getBoundingClientRect().width))
    .toBeLessThan(1)
})
