import { test, expect, offlineReload } from "./local-site"
import type { Page } from "@playwright/test"

const about = encodeURI("/关于")
const hardware = "/计算机入门指南/01-基础入门/01-硬件相关知识"

async function slowAbout(page: Page) {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route("**" + about, async (route) => {
    await gate
    await route.continue()
  })
  const started = page.waitForRequest((req) => req.url().endsWith(about))
  const finished = page.waitForEvent("requestfinished", (req) => req.url().endsWith(about))
  await page.locator('.top-nav [data-nav="about"]').click()
  await started
  return async () => {
    release()
    await finished
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    )
  }
}

async function checkPage(page: Page, slug: string, label: string) {
  await expect(page.locator("body")).toHaveAttribute("data-slug", slug)
  await expect(page.locator('.top-nav [aria-current="page"]')).toHaveText(label)
  expect(decodeURI(new URL(page.url()).pathname)).toBe("/" + slug.replace(/(?:^|\/)index$/, ""))
  await expect(page).toHaveTitle(new RegExp(slug === "index" ? "羽栖" : label))
}

for (const action of ["切页", "后退", "锚点"] as const) {
  test(`慢网中点击关于后再${action}，旧响应不能改写页面或历史`, async ({ page }) => {
    await page.goto(action === "锚点" ? hardware : "/")
    if (action === "后退") {
      await page.locator('.top-nav [data-nav="articles"]').click()
      await checkPage(page, "文章/index", "随笔与杂谈")
    }
    const finish = await slowAbout(page)
    if (action === "后退") await page.goBack()
    if (action === "切页") await page.locator('.top-nav [data-nav="articles"]').click()
    if (action === "锚点") await page.locator('.toc-content a[data-for="motherboard"]').click()
    await finish()
    if (action === "锚点") {
      await expect(page.locator("body")).toHaveAttribute("data-slug", hardware.slice(1))
      await expect(page.locator('[id="motherboard"]')).toBeInViewport()
      expect(decodeURI(new URL(page.url()).hash)).toBe("#motherboard")
      await page.goBack()
      expect(new URL(page.url()).hash).toBe("")
      await page.goForward()
      await expect(page.locator('[id="motherboard"]')).toBeInViewport()
    } else {
      if (action === "切页") {
        await checkPage(page, "文章/index", "随笔与杂谈")
        await expect(page.locator("#article-archive")).toContainText("安巢鸟")
        await page.goBack()
      }
      await checkPage(page, "index", "首页")
      await page.goForward()
      await checkPage(page, "文章/index", "随笔与杂谈")
    }
  })
}

test("预取完成后正文有更新，点击时读取最新版", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "connection", {
      value: { saveData: false, effectiveType: "4g", downlink: 10 },
    }),
  )
  let old = true
  await page.route("**" + about, async (route) => {
    const response = await route.fetch()
    if (!old) return route.fulfill({ response })
    await route.fulfill({
      response,
      body: (await response.text()).replace("<article", '<div id="old-copy">旧内容</div><article'),
    })
  })
  await page.goto("/")
  const done = page.waitForEvent("requestfinished", (req) => req.url().endsWith(about))
  await page.locator('.top-nav [data-nav="about"]').focus()
  await done
  old = false
  await page.locator('.top-nav [data-nav="about"]').click()
  await expect(page.locator("body")).toHaveAttribute("data-slug", "关于")
  await expect(page.locator("#old-copy")).toHaveCount(0)
})

test.describe("离线程序", () => {
  test.use({ serviceWorkers: "allow" })
  test("首次从带查询参数的首页链接进入，断网后能按原地址刷新", async ({ page, context }) => {
    const entry = "/?from=share#latest-posts"
    await page.goto(entry, { waitUntil: "networkidle" })
    const cards = page.locator("#latest-posts .post-card-title")
    const titles = await cards.allTextContents()
    expect(titles.length).toBeGreaterThan(0)
    const required = await page.evaluate(async () => {
      await document.fonts.ready
      const assets = performance
        .getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter((url) => /\/static\/(?:fonts\/|covers\/)/.test(url))
      const hero = getComputedStyle(document.querySelector(".home-hero")!).backgroundImage.split(
        '"',
      )[1]
      await navigator.serviceWorker.register("/sw.js")
      await navigator.serviceWorker.ready
      return ["/", location.pathname + location.search, hero, ...assets]
    })
    expect(required).toContainEqual(expect.stringContaining("/static/light.webp?v="))
    // 安装时缓存的 / 不能替代带查询参数的入口，两个地址都要能命中。
    await expect
      .poll(() =>
        page.evaluate(async (urls) => {
          const hits = await Promise.all(urls.map((url) => caches.match(url)))
          return urls.filter((_, i) => !hits[i])
        }, required),
      )
      .toEqual([])
    try {
      await offlineReload(page)
      await expect(page).toHaveURL(entry)
      await expect(page.locator("#latest-posts [data-hb-entered]").first()).toBeVisible()
      await expect(cards).toHaveText(titles)
      await page.evaluate(() => document.fonts.ready)
    } finally {
      await context.setOffline(false)
    }
  })

  test("受控页面联网切页不用过期离线正文，断网仍能读到更新", async ({ page, context }) => {
    await page.goto("/")
    await page.evaluate(async (path) => {
      await navigator.serviceWorker.register("/sw.js")
      await navigator.serviceWorker.ready
      if (!navigator.serviceWorker.controller)
        await new Promise<void>((resolve) =>
          navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), {
            once: true,
          }),
        )
      const cache = await caches.open(
        (await caches.keys()).find((name) => name.startsWith("homewardbird-site-"))!,
      )
      const html = await (await fetch(path)).text()
      await cache.put(
        path,
        new Response(html.replace("<article", '<span id="old-copy">旧版</span><article'), {
          headers: { "content-type": "text/html;charset=utf-8" },
        }),
      )
    }, about)
    await page.locator('.top-nav [data-nav="about"]').click()
    await expect(page.locator("body")).toHaveAttribute("data-slug", "关于")
    await expect(page.locator("#old-copy")).toHaveCount(0)
    // 对缓存的异步读取需要逐次等待结果，避免在旧副本仍存在时就断网。
    await expect
      .poll(() =>
        page.evaluate(async (path) => {
          const cached = await caches.match(path)
          return !!cached && !(await cached.text()).includes("old-copy")
        }, about),
      )
      .toBe(true)
    await page.evaluate(() => document.fonts.ready)
    try {
      await offlineReload(page)
      await expect(page.locator("body")).toHaveAttribute("data-slug", "关于")
      await expect(page.locator("#old-copy")).toHaveCount(0)
    } finally {
      await context.setOffline(false)
    }
  })
})
test.describe("首次手机离线", () => {
  test.use({
    serviceWorkers: "allow",
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    deviceScaleFactor: 2,
  })
  test("从分享链接首次进入文章，断网刷新仍有正文、照片预览和灯箱脚本", async ({
    page,
    context,
  }) => {
    await page.goto("/随笔/杭州雪夜?from=share#照片", { waitUntil: "networkidle" })
    // WebKit 的第二张图在首屏外，点击第一张时才可能触发加载。
    // 联网先读完所有照片，断网后逐张解码，验证已看内容都能恢复。
    const photos = page.locator("article img[data-hb-preview]")
    const photo = photos.first()
    const readPhotos = async () => {
      for (const image of await photos.all()) {
        await image.scrollIntoViewIfNeeded()
        await image.evaluate((img: HTMLImageElement) => img.decode())
      }
      await photo.scrollIntoViewIfNeeded()
    }
    await readPhotos()
    const assets = await page.evaluate(async () => {
      const images = Array.from(document.querySelectorAll<HTMLImageElement>("article img"))
      const previews = images.filter((img) => img.naturalWidth).map((img) => img.currentSrc)
      const originals = images.map((img) => img.src)
      const scripts = Array.from(document.scripts, (script) => script.src).filter(
        (src) => src.startsWith(location.origin + "/") && !src.includes("/static/egg.js"),
      )
      await navigator.serviceWorker.register("/sw.js")
      await navigator.serviceWorker.ready
      return {
        required: [location.href.split("#")[0], ...scripts, ...previews],
        previews,
        originals,
      }
    })
    expect(assets.previews.length).toBeGreaterThanOrEqual(2)
    expect(assets.required).toEqual(
      expect.arrayContaining([
        expect.stringContaining("/static/lightbox.js"),
        expect.stringContaining("/postscript-"),
      ]),
    )
    await expect
      .poll(() =>
        page.evaluate(async ({ required, originals }) => {
          const cache = await caches.open(
            (await caches.keys()).find((name) => name.startsWith("homewardbird-site-"))!,
          )
          const urls = (await cache.keys()).map((r) => r.url)
          return {
            missing: required.filter((url) => !urls.includes(url)),
            unexpected: originals.filter((url) => urls.includes(url)),
          }
        }, assets),
      )
      .toEqual({ missing: [], unexpected: [] })
    try {
      await offlineReload(page)
      await expect(page.locator(".article-title")).toContainText("杭州雪夜")
      await readPhotos()
      await expect.poll(() => page.evaluate(() => !!(window as any).__hbLightboxReady)).toBe(true)
      await photo.tap()
      const full = page.locator("#lightbox-img")
      await expect(full).toHaveJSProperty(
        "src",
        await photo.evaluate((img: HTMLImageElement) => img.currentSrc),
      )
      await full.evaluate((img: HTMLImageElement) => img.decode())
    } finally {
      await context.setOffline(false)
    }
  })

  test("硬件配图按屏幕选预览，仅按需打开大图，断网后复用", async ({ page, context }) => {
    const requests = new Set<string>()
    page.on("request", (req) => requests.add(req.url()))
    await page.goto(hardware, { waitUntil: "networkidle" })
    const photos = page.locator("article img[data-hb-preview]")
    const first = page.locator('article img[src*="/hdd.jpg"]')
    const originals: string[] = []
    for (let index = 0; index < (await photos.count()); index++) {
      const photo = photos.nth(index)
      await photo.scrollIntoViewIfNeeded()
      await expect
        .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0)
      const info = await photo.evaluate(async (img: HTMLImageElement) => {
        await img.decode()
        return {
          src: img.src.split("#")[0],
          preview: img.currentSrc,
          candidates: img.srcset,
          originalWidth: Number(img.style.aspectRatio.match(/\d+/)?.[0]),
          slot: Number(img.getAttribute("width")),
        }
      })
      expect(info.preview).toContain("/static/previews/")
      // 高分屏预览不能超过原图宽度，较小的源图只有一档。
      const widths = info.candidates.split(", ").map((item) => Number(item.match(/(\d+)w$/)?.[1]))
      expect(widths).toEqual(
        [Math.max(640, info.slot * 2), Math.max(1024, info.slot * 3)].filter(
          (width) => width < info.originalWidth,
        ),
      )
      originals.push(info.src)
    }
    expect(originals.filter((src) => requests.has(src))).toEqual([])
    const original = await first.evaluate((img: HTMLImageElement) => img.src.split("#")[0])
    expect(originals).toContain(original)
    await first.scrollIntoViewIfNeeded()
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js")
      await navigator.serviceWorker.ready
    })
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    const full = page.locator("#lightbox-img")
    await first.tap()
    await expect(full).toHaveJSProperty("src", original)
    await full.evaluate((img: HTMLImageElement) => img.decode())
    const width = await full.evaluate((img: HTMLImageElement) => img.naturalWidth)
    expect(width).toBeGreaterThan(2000)
    expect(originals.filter((src) => requests.has(src))).toEqual([original])
    await page.keyboard.press("Escape")
    await expect
      .poll(() => page.evaluate(async (url) => !!(await caches.match(url)), original))
      .toBe(true)
    try {
      await context.setOffline(true)
      await first.tap()
      await expect(full).toBeVisible()
      await expect(full).toHaveJSProperty("naturalWidth", width)
      await expect(full).toHaveJSProperty("src", original)
    } finally {
      await context.setOffline(false)
    }
  })

  test("直接打开专栏后离线刷新，公式样式和已缓存的高清预览可用", async ({ page, context }) => {
    await page.goto(hardware, { waitUntil: "networkidle" })
    // 实际读到主板和 CPU 两节再断网。点击首图时，浏览器也会加载相邻的懒加载图片。
    const photos = page.locator("article img")
    const photo = photos.first()
    for (const item of [photos.nth(1), photo]) {
      await item.scrollIntoViewIfNeeded()
      await expect
        .poll(() => item.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0)
      await item.evaluate((img: HTMLImageElement) => img.decode())
    }
    const files = await page.evaluate(async () => {
      await document.fonts.ready
      const math = performance
        .getEntriesByType("resource")
        .map((r) => r.name)
        .filter((url) => url.includes("/static/katex/"))
      const images = Array.from(document.querySelectorAll<HTMLImageElement>("article img"))
        .filter((img) => img.naturalWidth)
        .map((img) => img.currentSrc.split("#")[0])
      const lightbox = document.querySelector<HTMLScriptElement>('script[src*="/lightbox.js"]')!.src
      await navigator.serviceWorker.register("/sw.js")
      await navigator.serviceWorker.ready
      return [location.href, lightbox, ...images, ...math]
    })
    expect(files).toEqual(
      expect.arrayContaining([
        expect.stringContaining("/katex.min.css"),
        expect.stringContaining("/copy-tex.min.js"),
        expect.stringContaining("/katex/fonts/"),
      ]),
    )
    await expect
      .poll(() =>
        page.evaluate(async (urls) => {
          const hits = await Promise.all(urls.map((url) => caches.match(url)))
          return urls.filter((_, i) => !hits[i])
        }, files),
      )
      .toEqual([])
    try {
      await offlineReload(page)
      await expect(page.locator(".katex").first()).toHaveCSS("font-family", /KaTeX_Main/)
      await photo.evaluate((img: HTMLImageElement) => img.decode())
      await photo.tap()
      const full = page.locator("#lightbox-img")
      await expect(full).toBeVisible()
      await full.evaluate((img: HTMLImageElement) => img.decode())
      await expect(full).toHaveJSProperty(
        "src",
        await photo.evaluate((img: HTMLImageElement) => img.currentSrc.split("#")[0]),
      )
      await page.keyboard.press("Escape")
      await expect(full).toBeHidden()
    } finally {
      await context.setOffline(false)
    }
  })

  test("首次打开后只补齐当前头图、已加载封面和字体，断网刷新可用", async ({ page, context }) => {
    await page.goto("/", { waitUntil: "networkidle" })
    await page.evaluate(() => document.fonts.ready)
    const assets = await page.evaluate(async () => {
      const hero = getComputedStyle(document.querySelector(".home-hero")!).backgroundImage.split(
        '"',
      )[1]
      const covers = Array.from(document.querySelectorAll<HTMLImageElement>(".post-card img"))
        .filter((i) => i.complete && i.naturalWidth)
        .map((i) => i.currentSrc)
      const fonts = performance
        .getEntriesByType("resource")
        .map((r) => r.name)
        .filter((n) => n.includes("/static/fonts/"))
      await navigator.serviceWorker.register("/sw.js")
      await navigator.serviceWorker.ready
      if (!navigator.serviceWorker.controller)
        await new Promise<void>((resolve) =>
          navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), {
            once: true,
          }),
        )
      return { hero, covers, fonts }
    })
    expect(assets.hero).toContain("hero-mobile-light")
    expect(assets.covers.length).toBeGreaterThan(0)
    expect(assets.fonts.length).toBeGreaterThan(0)
    await expect
      .poll(() =>
        page.evaluate(async ({ hero, covers, fonts }) => {
          const cache = await caches.open(
            (await caches.keys()).find((k) => k.startsWith("homewardbird-site-"))!,
          )
          const urls = (await cache.keys()).map((r) => r.url)
          return {
            other: urls.filter(
              (u) => /\/static\/(?:hero-|(?:light|dark)\.webp)/.test(u) && u !== hero,
            ),
            missing: [hero, ...covers, ...fonts].filter((u) => !urls.includes(u)),
          }
        }, assets),
      )
      .toEqual({ other: [], missing: [] })
    try {
      await offlineReload(page)
      await expect(page.locator("#latest-posts [data-hb-entered]").first()).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      await page.evaluate(async ({ hero, covers }) => {
        await Promise.all(
          [hero, ...covers].map((src) => {
            const img = new Image()
            img.src = src
            return img.decode()
          }),
        )
      }, assets)
    } finally {
      await context.setOffline(false)
    }
  })
})

test("首页彩蛋打开网名文章，旧版彩蛋地址保留分享参数与锚点", async ({ page }) => {
  const loaded = page.waitForEvent("requestfinished", (r) => r.url().includes("/static/egg.js"))
  await page.goto("/")
  await page.keyboard.press("Shift")
  await loaded
  await page.locator(".site-title").click({ clickCount: 3 })
  const link = page.getByRole("link", { name: "网名的故事" })
  await expect(link).toHaveAttribute("href", /\/posts\/about-anchao$/)
  await link.click()
  await expect(page.locator("body")).toHaveAttribute("data-slug", "文章/安巢鸟二三事")
  await page.goto("/杂谈/01%20网名的故事?from=egg#故事")
  await expect.poll(() => decodeURI(page.url())).toContain("/posts/about-anchao?from=egg#故事")
  await expect(page.locator("body")).toHaveAttribute("data-slug", "文章/安巢鸟二三事")
})

test("中文教程链接保留参数和锚点，英文地址翻页及返回仍指向原章节", async ({ page }) => {
  await page.goto(hardware + "?from=share#cpu")
  await expect(page).toHaveURL(/\/guide\/hardware\?from=share#cpu$/)
  await expect(page.locator("#cpu")).toBeInViewport()
  const next = page.locator(".page-pagination .pagination-next")
  await expect(next).toHaveAttribute("href", "/guide/basics")
  await next.click()
  await expect(page).toHaveURL(/\/guide\/basics$/)
  await expect(page.locator(".cs-nav a.active")).toContainText("电脑认知")
  await page.goBack()
  await expect(page).toHaveURL(/\/guide\/hardware\?from=share#cpu$/)
  await expect(page.locator("body")).toHaveAttribute("data-slug", hardware.slice(1))
})
