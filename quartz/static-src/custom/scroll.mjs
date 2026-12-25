import { getSlug } from "./navigation.mjs"
const desktopQuery = window.matchMedia?.("(min-width: 801px)")
var _tbLastY = 0
function topbarScroll(y) {
  var bar = document.getElementById("top-bar")
  if (!bar) return
  bar.classList.toggle("scrolled", y > 6)

  // 桌面端：下滑收起顶栏、上滑露出（手机端顶栏承载抽屉按钮，不做隐藏）
  var desktop = desktopQuery?.matches
  if (!desktop) {
    bar.classList.remove("tb-hidden")
    _tbLastY = y
    return
  }
  var dy = y - _tbLastY
  if (y <= 120) bar.classList.remove("tb-hidden")
  else if (dy > 4) bar.classList.add("tb-hidden")
  else if (dy < -4) bar.classList.remove("tb-hidden")
  _tbLastY = y
}

function initBackToTop() {
  if (document.getElementById("back-to-top")) return
  var btn = document.createElement("button")
  btn.id = "back-to-top"
  btn.type = "button"
  btn.setAttribute("aria-label", "回到顶部")
  btn.innerHTML =
    '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"></polyline></svg>'
  document.body.appendChild(btn)
  btn.addEventListener("click", function () {
    try {
      window.scrollTo({ top: 0 })
    } catch (e) {
      window.scrollTo(0, 0)
    }
  })
}
function ensureReadingProgress() {
  var slug = getSlug()
  try {
    slug = decodeURIComponent(slug)
  } catch (e) {}
  slug = slug.replace(/\.html$/, "")
  var noBar = ["index", "个人博客", "关于", "留言", "tags"]
  var isArticle =
    slug !== "404" && !slug.endsWith("/index") && noBar.indexOf(slug.split("/")[0]) === -1
  var el = document.getElementById("reading-progress")
  if (isArticle) {
    if (!el) {
      var d = document.createElement("div")
      d.id = "reading-progress"
      document.body.appendChild(d)
    }
  } else if (el && el.parentNode) {
    el.parentNode.removeChild(el)
  }
}

let pending = false
function scheduleScroll() {
  if (pending) return
  pending = true
  requestAnimationFrame(() => {
    pending = false
    // 先读取滚动和文档尺寸，再统一更新三个控件，避免样式写入后立即测量布局。
    const y = window.scrollY || document.documentElement.scrollTop || 0
    const progress = document.getElementById("reading-progress")
    const root = document.documentElement
    const max = progress ? root.scrollHeight - root.clientHeight : 0
    topbarScroll(y)
    document.getElementById("back-to-top")?.classList.toggle("show", y > 500)
    if (progress)
      progress.style.transform = "scaleX(" + (max > 0 ? Math.min(1, Math.max(0, y / max)) : 0) + ")"
  })
}
// 文档高度也会因字号、字体或图片变化而改变，仍由同一个动画帧更新进度。
let layoutObserver
function refresh() {
  initBackToTop()
  ensureReadingProgress()
  layoutObserver?.disconnect()
  if (window.ResizeObserver && document.getElementById("reading-progress")) {
    layoutObserver ??= new ResizeObserver(scheduleScroll)
    layoutObserver.observe(document.body)
  }
  scheduleScroll()
}
export function initScroll() {
  window.addEventListener("scroll", scheduleScroll, { passive: true })
  window.addEventListener("resize", scheduleScroll, { passive: true })
  window.addEventListener("pageshow", scheduleScroll)
  document.addEventListener("nav", refresh)
  document.addEventListener("render", scheduleScroll)
  refresh()
}
