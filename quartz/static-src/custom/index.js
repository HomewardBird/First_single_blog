import { syncAppearance } from "./appearance.mjs"
import { initFontManager, refreshFontButtons } from "./fonts.mjs"
import { initPanels, resetPanels } from "./panels.mjs"
import { getBp, getSlug, syncNavigation } from "./navigation.mjs"
import { initScroll } from "./scroll.mjs"
import { loadDailyQuote } from "./quotes.mjs"
import { showToast } from "./toast.mjs"
import { initPageContent } from "./page-content.mjs"

window.__hbToast = showToast
;(function () {
  // ====================================================================
  //  Constants & Keys
  // ====================================================================
  // 按需加载的 lightbox.js / egg.js 文件名不带内容哈希。构建时
  // （scripts/build-custom-js.mjs）会把它们的内容哈希注入为 __HB_LAZY_REV__，
  // 这里拼成 ?v= 查询参数：文件一变地址就变，浏览器缓存和 Service Worker 缓存自动失效。
  // 直接读源码运行时（例如单元测试）没有注入，退化为不带版本号。
  var LAZY_REV = typeof __HB_LAZY_REV__ === "string" ? "?v=" + __HB_LAZY_REV__ : ""

  function handleNav() {
    syncNavigation()
    resetPanels()
    syncAppearance()
    refreshFontButtons()
    loadDailyQuote(getBp())
  }
  document.addEventListener("nav", handleNav)
  // ====================================================================
  //  Image Lightbox：按需加载（仅正文含图片的页面注入 lightbox.js）
  // ====================================================================
  var _lbScriptLoading = false
  function ensureLightboxScript() {
    if (window.__hbLightboxReady || _lbScriptLoading) return
    if (getSlug() === "index") return
    var article = document.querySelector("article")
    if (!article || !article.querySelector("img")) return
    _lbScriptLoading = true
    var sc = document.createElement("script")
    sc.src = getBp() + "/static/lightbox.js" + LAZY_REV
    sc.async = true
    sc.onload = function () {
      window.__hbLightboxReady = true
    }
    sc.onerror = function () {
      _lbScriptLoading = false
    }
    document.body.appendChild(sc)
  }
  ensureLightboxScript()
  document.addEventListener("nav", ensureLightboxScript)

  // ====================================================================
  //  Card spotlight：鼠标跟随光晕（仅桌面 hover + 精确指针设备）
  // ====================================================================
  function initCardSpotlight() {
    var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches
    if (!fine) return
    // SPA 导航后 DOM 重建，需要重新注入光晕层
    let hasCards = false
    function ensureSpots() {
      const cards = document.querySelectorAll(".shelf-card")
      hasCards = cards.length > 0
      cards.forEach(function (card) {
        if (!card.querySelector(".card-spot")) {
          var s = document.createElement("span")
          s.className = "card-spot"
          card.appendChild(s)
        }
      })
    }
    ensureSpots()
    document.addEventListener("nav", ensureSpots)
    let latestPointer
    let pending = false
    document.addEventListener(
      "pointermove",
      function (event) {
        if (!hasCards) return
        latestPointer = event
        if (pending) return
        pending = true
        requestAnimationFrame(function () {
          pending = false
          const { target, clientX, clientY } = latestPointer
          latestPointer = null
          const card = target.closest?.(".shelf-card")
          if (!card?.isConnected || !card.querySelector(".card-spot")) return
          const r = card.getBoundingClientRect()
          card.style.setProperty("--mx", (clientX - r.left).toFixed(1) + "px")
          card.style.setProperty("--my", (clientY - r.top).toFixed(1) + "px")
        })
      },
      { passive: true },
    )
  }

  // ====================================================================
  //  Service Worker：缓存页面 / 图片 / 静态资源，弱网下跳转和图片显著变快
  // ====================================================================
  var _swRegistered = false
  function registerSW() {
    if (_swRegistered) return
    _swRegistered = true
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return
    // 首次接管之前已经发出的请求不会经过离线程序。只交给它本页实际使用的资源，
    // 包括浏览器按像素密度选中的封面、当前主题头图和实际下载的字体分片。
    if (!navigator.serviceWorker.controller) {
      navigator.serviceWorker.addEventListener(
        "controllerchange",
        async () => {
          if (document.readyState !== "complete")
            await new Promise((resolve) => window.addEventListener("load", resolve, { once: true }))
          await document.fonts?.ready
          const urls = performance.getEntriesByType("resource").map((entry) => entry.name)
          navigator.serviceWorker.controller?.postMessage({
            type: "cache-current-assets",
            urls: urls.filter((url) => url.startsWith(location.origin + "/")),
          })
        },
        { once: true },
      )
    }
    if (location.hostname === "localhost" || location.hostname === "127.0.0.1") return
    // updateViaCache:"none" 让浏览器每次检查 sw.js 都绕过 HTTP 缓存，
    // 发版后能尽快从旧 SW 换成新版；打开标签页时再主动查一次，避免长期停留在旧缓存策略。
    navigator.serviceWorker
      .register(getBp() + "/sw.js", { updateViaCache: "none" })
      .then(function (reg) {
        if (reg && reg.update) reg.update().catch(function () {})
        document.addEventListener("visibilitychange", function () {
          if (document.visibilityState === "visible" && reg && reg.update)
            reg.update().catch(function () {})
        })
      })
      .catch(function () {})
  }
  // 合并同一张头图的预热请求，失败后允许重试。
  var _warmCache = {}
  function warmImage(src) {
    if (!src) return Promise.resolve()
    if (_warmCache[src]) return _warmCache[src]
    var pre = new Image()
    pre.fetchPriority = "low"
    pre.decoding = "async"
    pre.src = src
    var promise = pre.decode
      ? pre.decode().catch(function () {
          delete _warmCache[src]
        })
      : Promise.resolve()
    _warmCache[src] = promise
    return promise
  }

  // 仅在用户准备返回首页时预热当前主题，避免抢占正文图片带宽。
  window.__hbWarmHero = function () {
    return typeof window.__hbHeroSrc === "function"
      ? warmImage(window.__hbHeroSrc())
      : Promise.resolve()
  }

  // 首页在手指按住/鼠标移到主题按钮时预热另一主题头图，切主题前就解码好。
  window.__hbWarmOppositeTheme = function () {
    if (getSlug() !== "index" || typeof window.__hbHeroSrc !== "function") return Promise.resolve()
    return warmImage(window.__hbHeroSrc(true))
  }

  // ====================================================================
  //  Easter eggs：拆分到 static/egg.js，首帧后按需加载（减少首屏解析）
  // ====================================================================
  async function loadEggScript() {
    if (window.__eggLoaded) return
    window.__eggLoaded = true
    const src = getBp() + "/static/egg.js" + LAZY_REV
    if (navigator.onLine === false) {
      // 离线时仅使用已缓存的彩蛋，首次未下载完则等联网后再加载。
      let cached
      try {
        cached = await caches.match(src)
      } catch {}
      if (!cached && navigator.onLine === false) {
        window.addEventListener(
          "online",
          () => {
            window.__eggLoaded = false
            loadEggScript()
          },
          { once: true },
        )
        return
      }
    }
    var s = document.createElement("script")
    s.src = src
    s.async = true
    s.onerror = function () {
      window.__eggLoaded = false
    }
    document.body.appendChild(s)
  }

  // ====================================================================
  //  Scroll hints：宽表格 / 块级公式横向可滑时显示两端渐隐
  //  （滚动条全局隐藏，不给提示容易被误以为内容被裁掉）
  // ====================================================================
  function initScrollHints() {
    function attach(el) {
      var wrap = el.parentElement
      if (!wrap || !wrap.classList.contains("scroll-hint")) {
        wrap = document.createElement("div")
        wrap.className = "scroll-hint"
        el.parentNode.insertBefore(wrap, el)
        wrap.appendChild(el)
        // 顶层块（正文容器 / article 直下）才在移动端破边全宽
        var host = wrap.parentElement
        if (
          host &&
          (host.tagName === "ARTICLE" || host.classList.contains("markdown-preview-view"))
        ) {
          wrap.classList.add("sh-top")
        }
      }
      if (el.__shUpdate) {
        el.__shUpdate()
        return
      }
      var update = function () {
        var max = el.scrollWidth - el.clientWidth
        wrap.classList.toggle("sh-left", el.scrollLeft > 2)
        wrap.classList.toggle("sh-right", max > 2 && el.scrollLeft < max - 2)
      }
      el.__shUpdate = update
      el.addEventListener("scroll", update, { passive: true })
      var observer = window.ResizeObserver && new ResizeObserver(update)
      if (observer) observer.observe(el)
      else window.addEventListener("resize", update)
      document.addEventListener(
        "prenav",
        function () {
          observer?.disconnect()
          window.removeEventListener("resize", update)
          el.removeEventListener("scroll", update)
          delete el.__shUpdate
        },
        { once: true },
      )
      update()
    }

    Array.prototype.forEach.call(
      document.querySelectorAll(".table-container, .katex-display"),
      attach,
    )

    // 兜底：Obsidian 习惯把块级公式写成单行 $$…$$，remark-math 会解析成行内公式；
    // “整段只有一个公式”且折行/超宽时，让段落自身可横向滑动（短公式段落不受影响）
    Array.prototype.forEach.call(document.querySelectorAll("article p"), function (p) {
      var math = p.firstElementChild
      if (!math || math !== p.lastElementChild || !math.classList.contains("katex")) return
      if (p.textContent.trim() !== math.textContent.trim()) return
      if (p.classList.contains("math-scroll")) {
        attach(p) // 已处理过：刷新渐隐状态（字体/尺寸变化后）
        return
      }
      // 公式被折行成多段（getClientRects > 1）或直接溢出行宽时才处理
      if (math.getClientRects().length <= 1 && p.scrollWidth <= p.clientWidth + 2) return
      p.classList.add("math-scroll")
      attach(p)
    })
  }
  document.addEventListener("nav", initScrollHints)
  window.addEventListener("load", initScrollHints)
  // KaTeX 字体较晚载入，字形宽度变化可能改变折行结果，就绪后再校准一次
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
    document.fonts.ready.then(initScrollHints)
  }

  // ====================================================================
  //  Init
  // ====================================================================
  function init() {
    registerSW()
    initScroll()
    initPanels()
    syncNavigation()
    initCardSpotlight()
    syncAppearance()
    initFontManager()

    var rq =
      window.requestIdleCallback ||
      function (fn) {
        setTimeout(fn, 2000)
      }
    loadDailyQuote(getBp())
    // Easter eggs 较大，首帧后空闲加载；首次交互也立即加载
    var net = navigator.connection
    if (
      !net ||
      !(net.saveData || /^(slow-2g|2g|3g)$/.test(net.effectiveType) || net.downlink < 1.5)
    ) {
      rq(loadEggScript, { timeout: 2500 })
    } else {
      document.addEventListener("keydown", loadEggScript, { once: true, capture: true })
    }
    document.addEventListener(
      "pointerdown",
      function () {
        loadEggScript()
      },
      { once: true, capture: true },
    )
    initScrollHints()
  }

  function startObserver() {
    new MutationObserver(syncAppearance).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "saved-theme"],
    })
  }

  function start() {
    init()
    startObserver()
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", start, { once: true })
  else start()
})()

initPageContent()
