import micromorph from "micromorph"
import { FullSlug, RelativeURL, getFullSlug, normalizeRelativeURLs } from "../../util/path"
import { fetchCanonical } from "./util"

// adapted from `micromorph`
// https://github.com/natemoo-re/micromorph
const NODE_TYPE_ELEMENT = 1
let announcer = document.createElement("route-announcer")
const isElement = (target: EventTarget | null): target is Element =>
  (target as Node)?.nodeType === NODE_TYPE_ELEMENT
const isLocalUrl = (href: string) => {
  try {
    const url = new URL(href)
    if (window.location.origin === url.origin) {
      return true
    }
  } catch (e) {}
  return false
}

const isSamePage = (url: URL): boolean => {
  const sameOrigin = url.origin === window.location.origin
  const samePath = url.pathname === window.location.pathname
  return sameOrigin && samePath
}

const getOpts = ({ target }: Event): { url: URL; scroll?: boolean } | undefined => {
  if (!isElement(target)) return
  if (target.attributes.getNamedItem("target")?.value === "_blank") return
  const a = target.closest("a")
  if (!a) return
  if ("routerIgnore" in a.dataset || a.hasAttribute("download") || a.target === "_blank") return
  const { href } = a
  if (!isLocalUrl(href)) return
  return { url: new URL(href), scroll: "routerNoscroll" in a.dataset ? false : undefined }
}

function notifyNav(url: FullSlug) {
  const event: CustomEventMap["nav"] = new CustomEvent("nav", { detail: { url } })
  document.dispatchEvent(event)
}

// ====================================================================
//  Hover prefetch: pre-download page HTML so navigation feels instant
// ====================================================================
// 只给站内页面请求标明 HTML，供离线程序区分文章和普通资源。
const pageRequest = { headers: { Accept: "text/html" }, cache: "no-cache" } as const
const prefetchCache = new Map<string, string>()
function constrainedNetwork() {
  const net = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string; downlink?: number }
    }
  ).connection
  return (
    navigator.onLine === false ||
    net?.saveData ||
    /^(slow-2g|2g|3g)$/.test(net?.effectiveType ?? "") ||
    (net?.downlink ?? Infinity) < 1.5
  )
}

function pageKey(url: URL) {
  return url.origin + url.pathname + url.search
}

// 记录正在进行的预取请求，避免「touchstart 预取」和随后的点击导航各发一次、重复占用连接。
const prefetchInflight = new Map<string, Promise<string>>()

function prefetchLink(url: URL): Promise<string> {
  const cached = prefetchCache.get(pageKey(url))
  if (cached !== undefined) return Promise.resolve(cached)
  const inflight = prefetchInflight.get(pageKey(url))
  if (inflight) return inflight
  const req = fetchCanonical(url, {
    ...pageRequest,
    signal: AbortSignal.timeout?.(6000),
    priority: "low",
  })
    .then((res) =>
      res.ok && res.headers.get("content-type")?.startsWith("text/html") ? res.text() : "",
    )
    .then((text) => {
      if (!text) return ""
      const key = pageKey(url)
      if (prefetchCache.size >= 12) prefetchCache.delete(prefetchCache.keys().next().value!)
      prefetchCache.set(key, text)
      setTimeout(() => {
        if (prefetchCache.get(key) === text) prefetchCache.delete(key)
      }, 60000)
      return text
    })
    .catch(() => "")
    .finally(() => {
      prefetchInflight.delete(pageKey(url))
    })
  prefetchInflight.set(pageKey(url), req)
  return req
}

function candidate(target: EventTarget | null) {
  if (!(target instanceof Element) || constrainedNetwork() || document.hidden) return
  const a = target.closest<HTMLAnchorElement>("a[href]")
  if (
    !(a instanceof HTMLAnchorElement) ||
    a.hasAttribute("download") ||
    a.target ||
    a.dataset.routerIgnore !== undefined
  )
    return
  const url = new URL(a.href, document.baseURI)
  if (
    !isLocalUrl(url.href) ||
    isSamePage(url) ||
    url.search ||
    (/\.[a-z0-9]{1,8}$/i.test(url.pathname) && !/\.html?$/i.test(url.pathname))
  )
    return
  return url
}

function prefetchIntent(event: Event) {
  const url = candidate(event.target)
  if (!url) return
  void prefetchLink(url)
  if (/^\/(index(\.html)?)?$/.test(url.pathname)) {
    const warm = (window as any).__hbWarmHero
    if (typeof warm === "function") Promise.resolve(warm()).catch(() => {})
  }
}
document.addEventListener("touchstart", prefetchIntent, { passive: true, capture: true })
document.addEventListener("focusin", prefetchIntent)
let hoverTimer: number | undefined
document.addEventListener("mouseover", (event) => {
  clearTimeout(hoverTimer)
  if (window.matchMedia("(hover: hover)").matches && candidate(event.target)) {
    hoverTimer = window.setTimeout(() => prefetchIntent(event), 100)
  }
})
document.addEventListener("mouseout", () => clearTimeout(hoverTimer))

// One idle request at a time. A new navigation invalidates the old queue.
let generation = 0
let nextObserver: IntersectionObserver | undefined
function scheduleReading() {
  nextObserver?.disconnect()
  const current = ++generation
  if (document.readyState !== "complete" || !window.requestIdleCallback || constrainedNetwork())
    return
  window.setTimeout(() => {
    if (current !== generation || document.hidden) return
    window.requestIdleCallback(async () => {
      if (current !== generation || constrainedNetwork()) return
      const next = "body.cs-page .page-pagination a.pagination-next"
      const chapter = document.querySelector<HTMLAnchorElement>(next)
      if (chapter && window.IntersectionObserver) {
        // 接近章末才预取下一篇，避免在阅读首屏和打开大图时占用网络。
        nextObserver = new IntersectionObserver(([entry], observer) => {
          if (!entry.isIntersecting || current !== generation || isNavigating || document.hidden) return
          const url = candidate(chapter)
          if (url) {
            observer.disconnect()
            void prefetchLink(url)
          }
        }, { rootMargin: "0px 0px 800px" })
        nextObserver.observe(chapter)
      }
      const links = [...document.querySelectorAll<HTMLAnchorElement>("a.post-card, a.pinned-card")]
        .filter((a) => a.getBoundingClientRect().top < innerHeight && a.getBoundingClientRect().bottom > 0)
      const queued = new Set<string>()
      for (const link of links) {
        if (current !== generation || isNavigating || constrainedNetwork() || document.hidden)
          return
        const url = candidate(link)
        if (!url || queued.has(pageKey(url))) continue
        queued.add(pageKey(url))
        await prefetchLink(url)
        if (queued.size >= 2) break
      }
    })
  }, 1200)
}
window.addEventListener("load", scheduleReading, { once: true })
document.addEventListener("nav", scheduleReading)

const cleanupFns: Set<(...args: any[]) => void> = new Set()
window.addCleanup = (fn) => cleanupFns.add(fn)

const prefersReducedMotion = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

function startLoading() {
  document.querySelector(".navigation-progress")?.remove()
  const loadingBar = document.createElement("div")
  loadingBar.className = "navigation-progress"
  loadingBar.setAttribute("aria-hidden", "true")
  loadingBar.style.width = "0"
  document.body.prepend(loadingBar)
  // 先强制一次回流，再推进宽度，保证 0 → 75% 走过渡动画
  void loadingBar.offsetWidth
  requestAnimationFrame(() => {
    loadingBar.style.width = "75%"
  })
}

function stopLoading() {
  const loadingBar = document.querySelector<HTMLElement>(".navigation-progress")
  if (!loadingBar) return
  loadingBar.style.width = "100%"
  setTimeout(() => {
    loadingBar.style.opacity = "0"
    setTimeout(() => loadingBar.remove(), 260)
  }, 180)
}

let activeTransition: ViewTransition | undefined
let isNavigating = false
let navigationId = 0
let displayedPage = pageKey(new URL(location.href))
let p: DOMParser

// 静态页面已有卡片，只有需要异步填充的首页才观察 DOM。
function waitForCards(timeoutMs: number): Promise<void> {
  const list = document.getElementById("latest-posts")
  if (!list || list.querySelector(".post-card, .latest-empty")) return Promise.resolve()
  return new Promise((resolve) => {
    function done() {
      observer.disconnect()
      clearTimeout(timer)
      resolve()
    }
    const observer = new MutationObserver(() => {
      if (list.querySelector(".post-card, .latest-empty")) done()
    })
    const timer = window.setTimeout(done, timeoutMs)
    observer.observe(list, { childList: true, subtree: true })
  })
}

// 新页面在滑入前要“画得出来”：首页等卡片渲染完、头图解码完，
// 这样滑入的就是完整页面，不会滑到一半才弹出内容或重新解码顶图。
async function waitForTargetReady(isHome: boolean) {
  if (!isHome) return
  const warmHero = (window as any).__hbWarmHero
  const tasks: Promise<unknown>[] = [waitForCards(220)]
  if (typeof warmHero === "function") {
    tasks.push(Promise.resolve(warmHero()).catch(() => {}))
  }
  await Promise.race([Promise.all(tasks), new Promise((resolve) => setTimeout(resolve, 260))])
}

async function _navigate(url: URL, isBack: boolean, id: number) {
  p = p || new DOMParser()
  const key = pageKey(url)
  const cached = prefetchCache.get(key)
  startLoading()
  // 点击时复用仍在途的请求。已完成的预取只用于断网、超时与服务器故障，
  // 正常联网时让浏览器按 HTTP 缓存策略向服务器确认正文是否有更新。
  let contents = await prefetchInflight.get(key)
  if (id !== navigationId) return
  if (!contents) {
    try {
      const res = await fetchCanonical(url, {
        ...pageRequest,
        signal: cached ? AbortSignal.timeout?.(4500) : undefined,
      })
      if (res.status >= 500) contents = cached
      else if (res.headers.get("content-type")?.startsWith("text/html")) contents = await res.text()
    } catch {
      contents = cached
    }
  }
  if (id !== navigationId) return
  if (!contents) {
    window.location.assign(url)
    return
  }
  prefetchCache.delete(key)

  const html = p.parseFromString(contents, "text/html")
  const publicSlug = html.body.dataset.publicSlug
  if (publicSlug) url.pathname = "/" + publicSlug
  normalizeRelativeURLs(html, url)

  const title = html.querySelector("title")?.textContent
  const isHomeTarget = html.body.getAttribute("data-slug") === "index"

  const applyDom = () => {
    // 转场回调也可能在下一次点击后才执行。只有最终生效的页面能清理旧页、写标题及历史。
    if (id !== navigationId) return
    document.dispatchEvent(new CustomEvent("prenav", { detail: {} }))
    document.title = title || html.querySelector("h1")?.textContent || url.pathname
    if (announcer.textContent !== document.title) announcer.textContent = document.title
    announcer.dataset.persist = ""
    html.body.appendChild(announcer)
    // cleanup old
    cleanupFns.forEach((fn) => fn())
    cleanupFns.clear()

    micromorph(document.body, html.body)

    // scroll into place and add history
    if (!isBack) {
      if (url.hash) {
        const el = document.getElementById(decodeURIComponent(url.hash.substring(1)))
        el?.scrollIntoView()
      } else {
        window.scrollTo({ top: 0, behavior: "instant" })
      }
    }

    // now, patch head, re-executing scripts
    const elementsToRemove = document.head.querySelectorAll(":not([data-persist])")
    elementsToRemove.forEach((el) => el.remove())
    const elementsToAdd = html.head.querySelectorAll(":not([data-persist])")
    elementsToAdd.forEach((el) => document.head.appendChild(el))

    // delay setting the url until now
    // at this point everything is loaded so changing the url should resolve to the correct addresses
    if (!isBack) {
      history.pushState({}, "", url)
    }

    displayedPage = pageKey(url)
    notifyNav(getFullSlug(window))
    delete announcer.dataset.persist
  }

  // SPA 切页后首页不再重播首屏入场动画（转场本身负责进入，避免快照只截到半透明状态造成闪屏）
  document.documentElement.classList.add("hb-spa-nav")

  const animatePage = !prefersReducedMotion()
  const canViewTransition = typeof document.startViewTransition === "function"

  if (animatePage && canViewTransition) {
    // 换页 = 旧页轻轻上浮淡出、露出纸面，新页再带一点上浮淡入；
    // 顶栏单独成层固定不动，不与页面一起闪。动画都写在 CSS 里，从第一帧就生效。
    const root = document.documentElement
    let vt: ViewTransition | undefined
    try {
      root.classList.add("hb-vt-page")
      vt = document.startViewTransition(async () => {
        applyDom()
        await waitForTargetReady(isHomeTarget)
      })
    } catch (e) {
      root.classList.remove("hb-vt-page")
      vt = undefined
    }
    if (vt) {
      activeTransition = vt
      const cleanup = () => {
        if (activeTransition !== vt) return
        activeTransition = undefined
        root.classList.remove("hb-vt-page")
      }
      vt.finished.then(cleanup, cleanup)
      await vt.updateCallbackDone.catch(() => {})
      return
    }
  }

  if (animatePage) {
    // 不支持 View Transition 的浏览器退回淡出淡入，同样两段不重叠。
    document.documentElement.classList.add("hb-nav-fallback", "is-navigating")
    await new Promise((resolve) => setTimeout(resolve, 140))
    if (id !== navigationId) return
    applyDom()
    await waitForTargetReady(isHomeTarget)
    if (id !== navigationId) return
    document.documentElement.classList.remove("is-navigating")
    document.documentElement.classList.add("is-entering")
    void document.documentElement.offsetWidth
    requestAnimationFrame(() => {
      document.documentElement.classList.remove("is-entering")
      setTimeout(() => document.documentElement.classList.remove("hb-nav-fallback"), 300)
    })
  } else {
    applyDom()
  }
}

async function navigate(url: URL, isBack: boolean = false) {
  const id = ++navigationId
  if (isNavigating) {
    activeTransition?.skipTransition()
    document.documentElement.classList.remove("hb-nav-fallback", "is-navigating", "is-entering")
  }
  isNavigating = true
  try {
    if (pageKey(url) === displayedPage && (isBack || url.hash)) {
      if (!isBack) history.pushState({}, "", url)
      if (url.hash) document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView()
      return
    }
    await _navigate(url, isBack, id)
  } catch (e) {
    if (id !== navigationId) return
    console.error(e)
    window.location.assign(url)
  } finally {
    if (id === navigationId) {
      stopLoading()
      isNavigating = false
    }
  }
}

window.spaNavigate = navigate

function createRouter() {
  if (typeof window !== "undefined") {
    window.addEventListener("click", async (event) => {
      const { url } = getOpts(event) ?? {}
      // dont hijack behaviour, just let browser act normally
      if (!url || event.ctrlKey || event.metaKey) return
      event.preventDefault()

      navigate(url, false)
    })

    window.addEventListener("popstate", () => {
      navigate(new URL(window.location.href), true)
    })
  }

  return new (class Router {
    go(pathname: RelativeURL) {
      const url = new URL(pathname, window.location.toString())
      return navigate(url, false)
    }

    back() {
      return window.history.back()
    }

    forward() {
      return window.history.forward()
    }
  })()
}

createRouter()
notifyNav(getFullSlug(window))

if (!customElements.get("route-announcer")) {
  const attrs = {
    "aria-live": "assertive",
    "aria-atomic": "true",
    style:
      "position: absolute; left: 0; top: 0; clip: rect(0 0 0 0); clip-path: inset(50%); overflow: hidden; white-space: nowrap; width: 1px; height: 1px",
  }

  customElements.define(
    "route-announcer",
    class RouteAnnouncer extends HTMLElement {
      constructor() {
        super()
      }
      connectedCallback() {
        for (const [key, value] of Object.entries(attrs)) {
          this.setAttribute(key, value)
        }
      }
    },
  )
}
