import { test as base, expect, type Page } from "@playwright/test"

// Firefox 在有请求拦截时会直接拒绝离线重载。先断网，再解除评论拦截，
// 让请求能到达 Service Worker，同时避免测试访问评论服务。
export async function offlineReload(page: Page) {
  const context = page.context()
  await context.setOffline(true)
  if (context.browser()?.browserType().name() === "firefox")
    await page.unroute("https://giscus.app/**")
  await page.reload()
}

// 只测本地站点，隔离第三方评论服务，同时检查脚本与资源加载错误。
export const test = base.extend<{ expectedFailures: Set<string> }>({
  expectedFailures: async ({}, use) => {
    await use(new Set())
  },
  page: async ({ page, baseURL, expectedFailures }, use) => {
    await page.route("https://giscus.app/**", (route) => route.fulfill({ status: 204 }))
    const origin = new URL(baseURL!).origin
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    page.on("console", (message) => {
      if (message.type() !== "error") return
      const url = message.location().url
      // WebKit 离线时可能在路由拦截前就拒绝第三方评论脚本。
      if (
        url === "https://giscus.app/client.js" &&
        message.text().startsWith("Failed to load resource")
      )
        return
      // 仅忽略用例主动中断或返回 503 的资源，脚本异常仍须失败。
      if (expectedFailures.has(url) && /Failed to load resource|NS_ERROR/.test(message.text()))
        return
      // 断网测试中，浏览器插件也可能向外站发请求。站内资源和脚本错误始终记录。
      if (
        message.text().includes("net::ERR_INTERNET_DISCONNECTED") &&
        /^https?:/.test(url) &&
        new URL(url).origin !== origin
      )
        return
      // Firefox 对离线时的跨域请求只在消息中给出外站 URL，location 可能为空。
      if (message.text().includes("CORS request did not succeed")) {
        const remote = message.text().match(/remote resource at (https?:\/\/[^\s]+)/)?.[1]
        if (remote?.startsWith("https://giscus.app/")) return
        if (expectedFailures.size && remote && new URL(remote).origin !== origin) return
      }
      errors.push([url, message.text()].filter(Boolean).join(" "))
    })
    page.on("response", (response) => {
      if (response.status() >= 400 && !expectedFailures.has(response.url()))
        errors.push(response.url())
    })
    await use(page)
    expect(errors).toEqual([])
  },
})
export { expect }
