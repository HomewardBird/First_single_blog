type Entry = { slug: string; title: string; content?: string; tags?: string[] }
type Index = Record<string, Entry>

async function loadIndex(url: URL, full: boolean): Promise<Index> {
  const response = await fetch(url, { signal: AbortSignal.timeout?.(10000) })
  if (!response.ok) throw Error(`文章索引请求失败 (${response.status})`)
  const data = await response.json()
  const index: Index = data?.content ?? data
  // 此站点至少有首页。有效索引中某个栏目没有文章，才属于真正的空列表。
  if (!index || Array.isArray(index) || !Object.keys(index).length) throw Error("文章索引为空")
  for (const [slug, item] of Object.entries(index)) {
    if (
      item?.slug !== slug ||
      typeof item.title !== "string" ||
      (item.tags != null &&
        (!Array.isArray(item.tags) || item.tags.some((t) => typeof t !== "string"))) ||
      (full && typeof item.content !== "string")
    )
      throw Error("文章索引格式错误")
    // 搜索插件按前缀匹配，左引号会把 “5060” 的开头变成引号。只调整搜索副本。
    if (full) item.content = item.content!.replace(/([“‘"（(「【])(?=\d)/g, "$1 ")
  }
  return index
}

function showListFailure() {
  for (const list of document.querySelectorAll("#latest-posts, .section-posts")) {
    if (!list.querySelector(".post-card")) {
      list.innerHTML = '<p class="latest-empty">文章列表加载失败</p>'
    }
  }
}

// 文件树插件只等待一次 fetchData。让同一个 Promise 等到恢复，不向插件传入错误对象，
// 也无需重新广播 nav 或 render 让整页重复绑定事件。
async function loadSlim(url: URL): Promise<Index> {
  for (;;) {
    try {
      return await loadIndex(url, false)
    } catch (error) {
      console.warn("文章索引加载失败", error)
      if (document.readyState === "loading")
        document.addEventListener("DOMContentLoaded", showListFailure, { once: true })
      else showListFailure()
      await new Promise<void>((resolve) => {
        const controller = new AbortController()
        const retry = () => {
          controller.abort()
          resolve()
        }
        window.addEventListener("online", retry, { signal: controller.signal })
        document.addEventListener("prenav", retry, { signal: controller.signal })
      })
    }
  }
}

function initContentIndex(slimPath: string, fullPath: string) {
  const fullURL = new URL(fullPath, document.baseURI)
  let search: Promise<Index> | undefined
  const status = document.createElement("p")
  status.setAttribute("role", "status")
  status.textContent = "搜索加载失败，请联网后重试。"
  function retryQuery() {
    search = undefined
    const input = document.querySelector<HTMLInputElement>(".search-container.active .search-bar")
    if (input?.value.trim()) input.dispatchEvent(new Event("input"))
  }
  // 插件读取 globalThis 上的函数，顶层 const 声明不会成为它的属性。
  function fetchSearchIndex() {
    if (search) return search
    window.removeEventListener("online", retryQuery)
    search = loadIndex(fullURL, true).then(
      (data) => {
        status.remove()
        return data
      },
      (error) => {
        // 首次离线也要允许 Service Worker 返回缓存。确认失败后才暂停逐字请求。
        if (navigator.onLine) search = undefined
        document.querySelector(".search-container.active .search-space")?.append(status)
        window.addEventListener("online", retryQuery, { once: true })
        throw error
      },
    )
    return search
  }
  Object.assign(globalThis, { fetchSearchIndex })
  return loadSlim(new URL(slimPath, document.baseURI))
}

Object.assign(globalThis, { initContentIndex })
