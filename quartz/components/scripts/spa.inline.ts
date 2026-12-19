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
  if ("routerIgnore" in a.dataset) return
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
const prefetchCache = new Map<string, string>()
// 记录正在进行的预取请求，避免「touchstart 预取」和随后的点击导航各发一次、重复占用连接。
const prefetchInflight = new Map<string, Promise<string>>()

function prefetchLink(url: URL): Promise<string> {
  const cached = prefetchCache.get(url.href)
  if (cached !== undefined) return Promise.resolve(cached)
  const inflight = prefetchInflight.get(url.href)
  if (inflight) return inflight
  const req = fetchCanonical(url)
    .then((res) => res.text())
    .then((text) => {
      prefetchCache.set(url.href, text)
      return text
    })
    .catch(() => "")
    .finally(() => {
      prefetchInflight.delete(url.href)
    })
  prefetchInflight.set(url.href, req)
  return req
}

document.addEventListener(
  "mouseover",
  (e) => {
    if (!(e.target instanceof Element)) return
    if (!window.matchMedia("(hover: hover)").matches) return
    const opts = getOpts({ target: e.target } as unknown as Event)
    if (opts) {
      prefetchLink(opts.url)
      const p = opts.url.pathname
      if (p === "/" || p === "" || /^\/index(\.html)?$/.test(p)) {
        const warm = (window as any).__hbWarmHero
        if (typeof warm === "function") Promise.resolve(warm()).catch(() => {})
      }
    }
  },
  true,
)

// Touch devices have no hover; prefetch on touchstart (usually fires well before click)
document.addEventListener(
  "touchstart",
  (e) => {
    if (!(e.target instanceof Element)) return
    const opts = getOpts({ target: e.target } as unknown as Event)
    if (opts) prefetchLink(opts.url)
  },
  true,
)

// Aggressive prefetch: warm the cache for every internal link in idle time,
// so even the very first click navigates instantly.
// 限量：每次最多预热 MAX_IDLE_PREFETCH 个链接，避免切页后瞬间朝服务器连发几十个请求、挤占带宽。
const MAX_IDLE_PREFETCH = 12
function prefetchAllLinks() {
  if (!("requestIdleCallback" in window)) return
  const links = Array.from(document.querySelectorAll("a[href]")).slice(0, MAX_IDLE_PREFETCH)
  let i = 0
  const worker = () => {
    const end = Math.min(i + 3, links.length)
    for (; i < end; i++) {
      const href = links[i].getAttribute("href")
      if (!href || !isLocalUrl(href)) continue
      try {
        prefetchLink(new URL(href, window.location.origin))
      } catch (e) {}
    }
    if (i < links.length) requestIdleCallback(worker)
  }
  requestIdleCallback(worker)
}
document.addEventListener("DOMContentLoaded", prefetchAllLinks)
document.addEventListener("nav", prefetchAllLinks)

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

let isNavigating = false
let p: DOMParser

function waitForCards(timeoutMs: number): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now()
    const check = () => {
      if (document.querySelector("#latest-posts .post-card") || performance.now() - start > timeoutMs) {
        resolve()
      } else {
        setTimeout(check, 8)
      }
    }
    check()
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
  await Promise.race([
    Promise.all(tasks),
    new Promise((resolve) => setTimeout(resolve, 260)),
  ])
}

async function _navigate(url: URL, isBack: boolean = false) {
  isNavigating = true
  p = p || new DOMParser()
  let contents: string | undefined
  const cached = prefetchCache.get(url.href)
  const inflight = prefetchInflight.get(url.href)
  if (cached) {
    // 命中预取缓存时不删除：保留下来，避免下次导航后又把它当"未访问"重新拉一遍。
    contents = cached
  } else if (inflight) {
    startLoading()
    // 预取还在路上（移动端 touchstart 触发的常见情况）：等同一个请求，不再重复发。
    contents = await inflight
  } else {
    startLoading()
    contents = await fetchCanonical(url)
      .then((res) => {
        const contentType = res.headers.get("content-type")
        if (contentType?.startsWith("text/html")) {
          return res.text()
        }
        window.location.assign(url)
        return undefined
      })
      .catch(() => {
        window.location.assign(url)
        return undefined
      })
  }

  if (!contents) return

  // notify about to nav
  const event: CustomEventMap["prenav"] = new CustomEvent("prenav", { detail: {} })
  document.dispatchEvent(event)

  const html = p.parseFromString(contents, "text/html")
  normalizeRelativeURLs(html, url)

  let title = html.querySelector("title")?.textContent
  if (title) {
    document.title = title
  } else {
    const h1 = document.querySelector("h1")
    title = h1?.innerText ?? h1?.textContent ?? url.pathname
  }
  if (announcer.textContent !== title) {
    announcer.textContent = title
  }
  announcer.dataset.persist = ""
  html.body.appendChild(announcer)

  const isHomeTarget = html.body.getAttribute("data-slug") === "index"

  const applyDom = () => {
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
        window.scrollTo({ top: 0 })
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

    notifyNav(getFullSlug(window))
    delete announcer.dataset.persist
  }

  // SPA 切页后首页不再重播首屏入场动画（转场本身负责进入，避免快照只截到半透明状态造成闪屏）
  document.documentElement.classList.add("hb-spa-nav")

  const animatePage = !prefersReducedMotion()
  const doc = document as any
  const canViewTransition = typeof doc.startViewTransition === "function"
  if (animatePage && canViewTransition) {
    // 页面层级推入/退回（和主题切换的圆形揭幕完全不同的逻辑）：
    // - 前进：新页像一张纸片从右侧滑入盖住旧页，旧页只向左让出一小段做视差
    // - 后退：只让旧页向右滑走，新页在下面纹丝不动，避免“两层一起动、新页被盖住”的观感
    // 只做水平位移，不用缩放/滤镜，快照在合成层上移动，不会卡。
    const root = document.documentElement
    const vtClass = isBack ? "hb-vt-back" : "hb-vt-nav"
    let vt: any
    try {
      root.classList.add(vtClass)
      vt = doc.startViewTransition(async () => {
        applyDom()
        await waitForTargetReady(isHomeTarget)
      })
    } catch (e) {
      root.classList.remove(vtClass)
      vt = null
    }
    if (vt) {
      const easing = "cubic-bezier(0.32, 0.72, 0, 1)"
      const cleanup = () => root.classList.remove(vtClass)
      vt.finished.then(cleanup, cleanup)
      vt.ready
        .then(() => {
          if (isBack) {
            document.documentElement.animate(
              { transform: ["translateX(0)", "translateX(100%)"] },
              {
                duration: 380,
                easing,
                fill: "forwards",
                pseudoElement: "::view-transition-old(root)",
              } as any,
            )
          } else {
            document.documentElement.animate(
              { transform: ["translateX(0)", "translateX(-8%)"] },
              {
                duration: 460,
                easing,
                pseudoElement: "::view-transition-old(root)",
              } as any,
            )
            document.documentElement.animate(
              { transform: ["translateX(100%)", "translateX(0)"] },
              {
                duration: 460,
                easing,
                pseudoElement: "::view-transition-new(root)",
              } as any,
            )
          }
        })
        .catch(() => {})
      await vt.updateCallbackDone.catch(() => {})
      return
    }
  }

  if (animatePage) {
    // 不支持 View Transition 的浏览器退回淡出淡入，同样两段不重叠。
    document.documentElement.classList.add("hb-nav-fallback", "is-navigating")
    await new Promise((resolve) => setTimeout(resolve, 140))
    applyDom()
    await waitForTargetReady(isHomeTarget)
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
  if (isNavigating) return
  isNavigating = true
  try {
    await _navigate(url, isBack)
  } catch (e) {
    console.error(e)
    window.location.assign(url)
  } finally {
    stopLoading()
    isNavigating = false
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

      if (isSamePage(url) && url.hash) {
        const el = document.getElementById(decodeURIComponent(url.hash.substring(1)))
        el?.scrollIntoView()
        history.pushState({}, "", url)
        return
      }

      navigate(url, false)
    })

    window.addEventListener("popstate", (event) => {
      const { url } = getOpts(event) ?? {}
      if (window.location.hash && window.location.pathname === url?.pathname) return
      navigate(new URL(window.location.toString()), true)
      return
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
