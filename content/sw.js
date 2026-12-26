/* 整页、文章索引和未带版本的 custom.js 联网优先，失败时读离线副本。
 * 站内文章请求同样联网优先。普通静态文件先读缓存再更新。带内容哈希的资源命中即可复用。
 * 保留现有缓存名称，更新策略时不清空访客已离线保存的文章。
 */
var VERSION = "v21"
var CACHE_NAME = "homewardbird-site-" + VERSION

function saveBandwidth() {
  var net = self.navigator && self.navigator.connection
  return net && (net.saveData || /^(slow-2g|2g|3g)$/.test(net.effectiveType) || net.downlink < 1.5)
}

var PRECACHE_URLS = [
  "/quotes.json",
  // 与 slimIndexResource 保持一致，支持首次访问后的离线刷新。
  "/static/contentIndexSlim.json?v=2",
  "/static/site.webmanifest",
  "/static/icon.png",
  "/static/pwa-icon-192-v19.png",
  "/static/pwa-icon-512-v19.png",
  "/static/pwa-icon-maskable-v19.png",
]

// 托管平台可能用状态码 200 的 HTML 兜底页响应缺失的资源，不能覆盖有效副本。
function usableAsset(response) {
  return (
    response.status === 200 && !/^text\/html\b/i.test(response.headers.get("content-type") || "")
  )
}

async function refreshAsset(cache, url) {
  const path = new URL(url, self.location.origin).pathname
  if (buildResource.test(path) && (await cache.match(url))) return
  const response = await fetch(url, { cache: buildResource.test(path) ? "default" : "no-cache" })
  if (usableAsset(response)) await cache.put(url, response)
}

function collectAssetUrls(html, base) {
  var urls = new Set()
  var m
  var assetRe = /(?:href|src)="([^"]+\.(?:css|js)(?:\?[^"]*)?)"/g
  while ((m = assetRe.exec(html))) urls.add(m[1])
  var imgRe = /src="([^"]*\/static\/[^"]+\.(?:webp|png|jpe?g|gif|svg|avif)(?:\?[^"]*)?)"/gi
  while ((m = imgRe.exec(html))) urls.add(m[1])
  return Array.from(urls)
    .map(function (u) {
      try {
        return new URL(u, base).href
      } catch (e) {
        return null
      }
    })
    .filter((url) => url && new URL(url).origin === self.location.origin)
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(function (cache) {
        // Optional install icons can wait for actual use on a metered connection.
        var assets = saveBandwidth()
          ? PRECACHE_URLS.filter(function (path) {
              return (
                !path.endsWith(".png") ||
                path === "/static/icon.png" ||
                path === "/static/pwa-icon-192-v19.png"
              )
            })
          : PRECACHE_URLS
        var staticPrecache = Promise.allSettled(assets.map((asset) => refreshAsset(cache, asset)))

        // 从最新首页解析随构建变化的样式、脚本和封面地址。
        var indexPrecache = fetch("/", { cache: "no-store" })
          .then(function (res) {
            if (!res || !res.ok) return null
            event.waitUntil(cache.put("/", res.clone()).catch(() => {}))
            return res.text()
          })
          .then(function (html) {
            if (!html) return
            var urls = collectAssetUrls(html, self.location.origin + "/")
            if (saveBandwidth())
              urls = urls.filter(function (url) {
                return /\.(css|js)$/.test(new URL(url).pathname)
              })
            if (!urls.length) return
            return Promise.allSettled(
              urls.map(function (u) {
                return refreshAsset(cache, u)
              }),
            )
          })
          .catch(function () {})

        return Promise.all([staticPrecache, indexPrecache])
      })
      .then(function () {
        self.skipWaiting()
      }),
  )
})

self.addEventListener("activate", function (event) {
  // Start HTML delivery in parallel with a cold worker startup.
  if (self.registration.navigationPreload) {
    // Firefox 的预加载在断网时可能直接中止导航，无法交给缓存兜底。
    // 老访客已启用过该选项，升级时需要显式关闭。
    const preload = self.registration.navigationPreload
    const firefox = /Firefox\//.test(self.navigator?.userAgent || "")
    event.waitUntil((firefox ? preload.disable() : preload.enable()).catch(function () {}))
  }
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (k) {
              return k.startsWith("homewardbird-site-") && k !== CACHE_NAME
            })
            .map(function (k) {
              return caches.delete(k)
            }),
        )
      })
      .then(function () {
        return self.clients.claim()
      }),
  )
})

// 首次直接打开文章时，导航发生在离线程序接管前。只保存发消息的窗口本身，
// 不从消息中接受任意页面地址，也不把重定向或错误页当成文章。
async function cacheEntryPage(cache, client) {
  if (client?.type !== "window") return
  const url = new URL(client.url)
  url.hash = ""
  if (url.origin !== self.location.origin || url.pathname.startsWith("/__")) return
  // 安装时只预存 /，带查询参数的首页要按原地址匹配，预存失败时也能补齐。
  if (await cache.match(url.href)) return
  const response = await fetch(url, {
    mode: "same-origin",
    cache: saveBandwidth() ? "only-if-cached" : "force-cache",
    redirect: "error",
  })
  if (response.ok && response.headers.get("content-type")?.startsWith("text/html"))
    await cache.put(url.href, response)
}

// 安装时从首页预取的文件可能下载失败，或和打开的文章属于不同构建。
// 只补当前页面实际请求的带指纹文件，不扫描其他版本。
const buildResource =
  /^\/(?:(?:pre|post)script-[a-f0-9]{8,}\.js|index-[a-f0-9]{8,}\.css|static\/resource-after-[a-f0-9]{8,}\.js)$/

// 公式资源由文章按需引入，首页的预缓存清单不含这些文件。
const mathResource =
  /^\/static\/katex\/(?:katex\.min\.css|copy-tex\.min\.js|fonts\/KaTeX_[\w-]+\.woff2)$/

// 不遍历整站图片或字体。只补齐接管前页面用过、且离线缓存中缺少的资源。
self.addEventListener("message", function (event) {
  if (event.data?.type !== "cache-current-assets" || !Array.isArray(event.data.urls)) return
  const assets =
    /^\/(?:static\/(?:hero-[\w-]+\.webp|(?:light|dark)\.webp|fonts\/[\w.-]+\.woff2|covers\/.+\.webp|previews\/[\da-f]+\.webp|(?:egg|lightbox)\.js)|images\/.+\.(?:jpe?g|webp|png))$/i
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // 入口页回源慢时，仍可并行保存已加载的图片和字体。
      const entry = cacheEntryPage(cache, event.source).catch(() => {})
      for (const href of new Set(event.data.urls)) {
        try {
          const url = new URL(href)
          if (url.origin !== self.location.origin) continue
          if (
            !assets.test(url.pathname) &&
            !buildResource.test(url.pathname) &&
            !mathResource.test(url.pathname)
          )
            continue
          if (await cache.match(url.href)) continue
          // 省流量模式仅使用现有 HTTP 缓存，避免额外下载。
          const request = new Request(url, {
            mode: "same-origin",
            cache: saveBandwidth() ? "only-if-cached" : "force-cache",
          })
          const response = await fetch(request)
          if (usableAsset(response)) await cache.put(request, response)
        } catch {
          // 一个资源不可用不影响剩余资源或已缓存的文章。
        }
      }
      await entry
    }),
  )
})

var AUDIO_RE = /\.(mp3|m4a|aac|ogg|oga|wav|flac|opus)(\?|#|$)/i

// 索引会被页面复用到下次刷新。先返回旧值再后台更新，会让新文章整次访问都不可见。
async function networkFirst(event, article, asset) {
  const request = event.request
  const early = await Promise.resolve(event.preloadResponse).catch(() => undefined)
  const lookup = () => caches.match(request, { cacheName: CACHE_NAME }).catch(() => undefined)
  // 首次阅读没有副本可回退，不能因慢网提前中断正文请求。
  const fallback = article && !early ? await lookup() : undefined
  let response
  try {
    const options = asset ? { cache: "no-cache" } : {}
    if (fallback) options.signal = AbortSignal.timeout?.(4000)
    response = early || (await fetch(request, options))
  } catch (error) {
    const offline = fallback || (await lookup())
    if (offline) return offline
    throw error
  }
  if (asset && response.ok && !usableAsset(response)) return (await lookup()) || response
  if (response.ok) {
    const copy = response.clone()
    event.waitUntil(
      caches
        .open(CACHE_NAME)
        .then((cache) => cache.put(request, copy))
        .catch((error) => console.warn("无法保存离线副本", error)),
    )
  } else if (response.status >= 500) {
    return fallback || (await lookup()) || response
  }
  return response
}

self.addEventListener("fetch", function (event) {
  var request = event.request
  if (request.method !== "GET") return

  var url
  try {
    url = new URL(request.url)
  } catch (e) {
    return
  }
  if (url.origin !== self.location.origin) return
  if (AUDIO_RE.test(url.pathname)) return
  if (url.pathname.indexOf("/cdn-cgi/") === 0) return
  // 可选阅读字体由设置面板单独缓存，保留原响应头供下载进度使用。
  if (url.pathname.indexOf("/fonts/") === 0) return

  const index = /^\/static\/contentIndex(?:Slim)?\.json$/.test(url.pathname)
  const article = request.headers?.get("accept") === "text/html"
  const asset = index || url.pathname === "/static/custom.js"
  if (request.mode === "navigate" || article || asset) {
    event.respondWith(networkFirst(event, article, asset))
    return
  }

  // 普通静态资源命中时立即返回，后台更新离线副本。
  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(request).then(function (hit) {
        // 灯箱和彩蛋的版本由构建脚本按内容生成。离线命中时不再发起后台请求。
        if (
          hit &&
          /^\/static\/(?:lightbox|egg)\.js$/.test(url.pathname) &&
          /^\?v=[a-f0-9]{10}$/.test(url.search)
        )
          return hit
        // 头图随内容哈希换地址，命中后无需再次回源。
        if (
          hit &&
          /^\/static\/(?:hero-(?:mobile-)?)?(?:light|dark)\.webp$/.test(url.pathname) &&
          /^\?v=[a-f0-9]{8}$/.test(url.search)
        )
          return hit
        if (
          hit &&
          (buildResource.test(url.pathname) ||
            /^\/static\/previews\/[a-f0-9]{16}\.webp$/.test(url.pathname) ||
            /^\/static\/fonts\/banner-[a-f0-9]{8,}\.woff2$/.test(url.pathname))
        )
          return hit
        // 只对可能被同名替换的图片主动校验，避免每次回访都校验公式字体等资源。
        const revalidate = hit && !url.search && /^\/(?:images|static\/covers)\//.test(url.pathname)
        var update = fetch(request, revalidate ? { cache: "no-cache" } : undefined)
          .then(function (res) {
            if (res && usableAsset(res)) {
              var copy = res.clone()
              event.waitUntil(cache.put(request, copy).catch(() => {}))
            }
            return res
          })
          .catch(function () {
            return hit
          })
        if (hit) event.waitUntil(update)
        return hit || update
      })
    }),
  )
})
