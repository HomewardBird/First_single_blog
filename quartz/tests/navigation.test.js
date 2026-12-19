import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"

const script = readFileSync(new URL("../../content/sw.js", import.meta.url), "utf8")

function worker() {
  const handlers = {}
  const calls = []
  const cached = {
    ok: true,
    clone() {
      return this
    },
  }
  const cache = { put: async () => {}, match: async () => cached }
  const self = {
    location: new URL("https://blog.example/"),
    addEventListener: (name, fn) => (handlers[name] = fn),
    clients: { claim: async () => {} },
    registration: { navigationPreload: { enable: async () => calls.push("enable") } },
  }
  const caches = {
    keys: async () => ["homewardbird-site-old", "homewardbird-fonts-v1"],
    delete: async (key) => calls.push(key),
    match: cache.match,
    open: async () => cache,
  }
  const fetch = async () => {
    calls.push("fetch")
    throw new Error("offline")
  }
  runInNewContext(script, { self, caches, fetch, URL })
  function navigate(preloadResponse) {
    let response
    handlers.fetch({
      request: { url: self.location.href, method: "GET", mode: "navigate" },
      preloadResponse,
      respondWith: (promise) => (response = promise),
    })
    return response
  }
  return { handlers, cached, calls, navigate }
}

test("activation enables parallel navigation without clearing downloaded fonts", async () => {
  const { handlers, calls } = worker()
  const tasks = []
  handlers.activate({ waitUntil: (promise) => tasks.push(promise) })
  await Promise.all(tasks)
  assert.deepEqual(calls.sort(), ["enable", "homewardbird-site-old"])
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
