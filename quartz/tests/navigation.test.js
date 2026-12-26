import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"

const script = readFileSync(new URL("../../content/sw.js", import.meta.url), "utf8")

function worker(reply, userAgent = "", hasCopy = true) {
  const handlers = {}
  const calls = []
  const cached = {
    ok: true,
    clone() {
      return this
    },
  }
  const saved = []
  const cache = {
    put: async (key) => saved.push(key.url ?? key),
    match: async () => (hasCopy ? cached : undefined),
  }
  const self = {
    navigator: { userAgent },
    location: new URL("https://blog.example/"),
    addEventListener: (name, fn) => (handlers[name] = fn),
    clients: { claim: async () => {} },
    registration: {
      navigationPreload: {
        enable: async () => calls.push("enable"),
        disable: async () => calls.push("disable"),
      },
    },
  }
  const caches = {
    keys: async () => ["homewardbird-site-old", "homewardbird-fonts-v1"],
    delete: async (key) => calls.push(key),
    match: cache.match,
    open: async () => cache,
  }
  const signals = []
  const policies = []
  const fetch = async (request, options) => {
    policies.push(options?.cache ?? request.cache)
    signals.push(options?.signal ?? request.signal)
    calls.push("fetch")
    if (reply) return reply
    throw new Error("offline")
  }
  runInNewContext(script, { self, caches, fetch, URL, Request, AbortSignal })
  function navigate(preloadResponse) {
    let response
    handlers.fetch({
      request: { url: self.location.href, method: "GET", mode: "navigate" },
      preloadResponse,
      waitUntil: () => {},
      respondWith: (promise) => (response = promise),
    })
    return response
  }
  return { handlers, cached, calls, navigate, signals, saved, policies }
}

test("activation enables parallel navigation without clearing downloaded fonts", async () => {
  const { handlers, calls } = worker()
  const tasks = []
  handlers.activate({ waitUntil: (promise) => tasks.push(promise) })
  await Promise.all(tasks)
  assert.deepEqual(calls.sort(), ["enable", "homewardbird-site-old"])
})

test("Firefox 升级时关闭会阻断离线回退的导航预加载", async () => {
  const { handlers, calls } = worker(undefined, "Mozilla/5.0 Gecko/20100101 Firefox/159.0")
  const tasks = []
  handlers.activate({ waitUntil: (task) => tasks.push(task) })
  await Promise.all(tasks)
  assert.deepEqual(calls.sort(), ["disable", "homewardbird-site-old"])
})

test("a navigation preload response does not trigger a second request", async () => {
  const { navigate, calls } = worker()
  const early = new Response("fresh")
  assert.equal(await navigate(Promise.resolve(early)), early)
  assert.deepEqual(calls, [])
})

test("missing or rejected preload still allows offline navigation", async () => {
  const { navigate, cached, calls } = worker()
  assert.equal(await navigate(undefined), cached)
  assert.equal(await navigate(Promise.reject(new Error("offline"))), cached)
  assert.deepEqual(calls, ["fetch", "fetch"])
})

test("站内切页只有已有离线副本时才缩短等待时间", async () => {
  for (const hasCopy of [false, true]) {
    const fresh = new Response("fresh")
    const { handlers, signals } = worker(fresh, "", hasCopy)
    let result
    handlers.fetch({
      request: {
        url: "https://blog.example/关于",
        method: "GET",
        headers: new Headers({ accept: "text/html" }),
      },
      waitUntil: () => {},
      respondWith: (promise) => (result = promise),
    })
    assert.equal(await result, fresh)
    assert.equal(signals.length, 1)
    assert.equal(signals[0] !== undefined, hasCopy)
  }
})

test("首次接管只保存当前窗口的同源页面，保留查询参数，忽略锚点和错误响应", async () => {
  const html = new Response("article", { headers: { "content-type": "text/html; charset=utf-8" } })
  const home = "https://blog.example/"
  const path = home + "post"
  const share = home + "?from=share"
  for (const [url, reply, hasCopy, expected] of [
    [path + "#section", html, false, [path]],
    [share + "#latest-posts", html, false, [share]],
    [home, html, true, []],
    [home, html, false, [home]],
    [
      path,
      new Response("error", { status: 503, headers: { "content-type": "text/html" } }),
      false,
      [],
    ],
    [path, Response.json({ error: true }), false, []],
    ["https://elsewhere.example/post", html, false, []],
  ]) {
    const { handlers, calls, saved } = worker(reply, "", hasCopy)
    const tasks = []
    handlers.message({
      source: { type: "window", url },
      data: { type: "cache-current-assets", urls: ["https://blog.example/other-post"] },
      waitUntil: (task) => tasks.push(task),
    })
    await Promise.all(tasks)
    assert.deepEqual(saved, expected, url)
    assert.deepEqual(calls, url.startsWith(home) && !hasCopy ? ["fetch"] : [], url)
  }
})

test("安装预缓存缺少入口脚本时，只补齐当前使用的同源构建文件", async () => {
  const root = "https://blog.example"
  const used = [
    "/prescript-aabbccdd.js",
    "/postscript-01234567.js",
    "/index-76543210.css",
    "/static/resource-after-abcdef01.js",
    "/static/lightbox.js?v=0123456789",
  ].map((path) => root + path)
  for (const hasCopy of [false, true]) {
    const { handlers, saved } = worker(new Response("script"), "", hasCopy)
    const tasks = []
    handlers.message({
      data: {
        type: "cache-current-assets",
        urls: [
          ...used,
          ...used,
          root + "/postscript.js",
          root + "/tools/index-76543210.css",
          "https://other.example/postscript-01234567.js",
        ],
      },
      waitUntil: (task) => tasks.push(task),
    })
    await Promise.all(tasks)
    assert.deepEqual(saved, hasCopy ? [] : used)
  }
})

test("带构建版本的灯箱命中离线副本后不再重复请求", async () => {
  const { handlers, calls, cached } = worker()
  for (const suffix of ["?v=0123456789", ""]) {
    let result
    handlers.fetch({
      request: { url: "https://blog.example/static/lightbox.js" + suffix, method: "GET" },
      waitUntil: () => {},
      respondWith: (promise) => (result = promise),
    })
    assert.equal(await result, cached)
    assert.equal(calls.length, suffix ? 0 : 1)
  }
})

test("versioned hero cache hits do not need a network round trip", async () => {
  const { handlers, calls, cached } = worker()
  for (const path of [
    "hero-light.webp?v=01234567",
    "light.webp?v=01234567",
    "dark.webp?v=1234abcd",
    "hero-mobile-dark.webp?v=1234abcd",
    "hero-dark.webp",
  ]) {
    let response
    handlers.fetch({
      request: { url: "https://blog.example/static/" + path, method: "GET", mode: "cors" },
      waitUntil: () => {},
      respondWith: (promise) => (response = promise),
    })
    assert.equal(await response, cached)
  }
  assert.deepEqual(calls, ["fetch"])
})

for (const index of ["contentIndexSlim", "contentIndex", "article"]) {
  test(`${index} 优先返回新版本，离线或服务器故障时保留缓存`, async () => {
    const fresh = Response.json({ title: "new" })
    for (const reply of [fresh, new Response(null, { status: 503 }), undefined]) {
      const { handlers, cached, calls } = worker(reply)
      const writes = []
      let result
      handlers.fetch({
        request: {
          url:
            index === "article"
              ? "https://blog.example/随笔/杭州雪夜"
              : "https://blog.example/static/" + index + ".json?v=2",
          headers: new Headers({ accept: index === "article" ? "text/html" : "*/*" }),
          method: "GET",
          mode: "cors",
        },
        waitUntil: (task) => writes.push(task),
        respondWith: (promise) => (result = promise),
      })
      assert.equal(await result, reply === fresh ? fresh : cached)
      await Promise.all(writes)
      assert.deepEqual(calls, ["fetch"])
      assert.equal(writes.length, reply === fresh ? 1 : 0)
    }
  })
}

test("内容指纹预览不回源，普通同名图片仍在后台更新", async () => {
  for (const [path, expected] of [
    ["/static/previews/0123456789abcdef.webp", 0],
    ["/static/previews/cover.webp", 1],
    ["/images/cover.webp", 1],
  ]) {
    const { handlers, calls, saved, cached, policies } = worker(new Response("new"))
    const tasks = []
    let response
    handlers.fetch({
      request: new Request("https://blog.example" + path),
      waitUntil: (task) => tasks.push(task),
      respondWith: (value) => (response = value),
    })
    assert.equal(await response, cached)
    await Promise.all(tasks)
    assert.equal(calls.length, expected)
    assert.equal(saved.length, expected)
    if (expected) assert.equal(policies[0], path.startsWith("/images/") ? "no-cache" : "default")
  }
})

test("HTML 兜底页不能覆盖索引、入口脚本或离线图片", async () => {
  for (const path of ["/static/contentIndexSlim.json?v=2", "/static/custom.js", "/images/a.jpg"]) {
    const { handlers, saved, cached } = worker(
      new Response("fallback", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    )
    const tasks = []
    let response
    handlers.fetch({
      request: new Request("https://blog.example" + path),
      waitUntil: (task) => tasks.push(task),
      respondWith: (value) => (response = value),
    })
    assert.equal(await response, cached)
    await Promise.all(tasks)
    assert.deepEqual(saved, [])
  }
})
