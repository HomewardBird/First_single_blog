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
      d.setAttribute("role", "progressbar")
      d.setAttribute("aria-label", "阅读进度")
      document.body.appendChild(d)
    }
  } else if (el && el.parentNode) {
    el.parentNode.removeChild(el)
  }
}

// 仅使用文章已有的目录。手机目录按需生成，避免复制 Quartz 的 id 和事件。
function setupReadingToc(progress) {
  const list = document.querySelector(".right.sidebar .toc-content")
  const header = list?.previousElementSibling
  const bar = document.querySelector(".top-bar-title")
  if (!progress || !header || !bar) return
  const sections = Array.from(list.querySelectorAll("a[data-for]"), (link) => ({
    link,
    heading: document.getElementById(link.dataset.for),
  })).filter(({ heading }) => heading)
  if (!sections.length) return

  header.setAttribute("aria-controls", list.id)
  const button = document.createElement("button")
  button.id = "chapter-button"
  button.type = "button"
  button.setAttribute("aria-haspopup", "dialog")
  button.innerHTML = '<span>本文目录</span>'
  bar.after(button)

  let current
  let dialog
  button.onclick = () => {
    if (!dialog) {
      dialog = document.createElement("dialog")
      dialog.id = "chapter-menu"
      dialog.setAttribute("aria-label", "本文目录")
      dialog.innerHTML =
        '<header>本文目录<button type="button" aria-label="关闭目录">×</button></header><nav></nav>'
      const nav = dialog.querySelector("nav")
      for (const section of sections) {
        const item = document.createElement("a")
        item.href = section.link.getAttribute("href")
        item.textContent = section.link.textContent
        item.className = section.link.parentElement.className
        section.item = item
        nav.append(item)
      }
      dialog.onclick = (event) => {
        if (event.target.closest("a, button") || event.target === dialog) dialog.close()
      }
      document.body.append(dialog)
    }
    current?.item.setAttribute("aria-current", "location")
    dialog.showModal()
    const target = current?.item || sections[0].item
    target.focus({ preventScroll: true })
    reveal(target.parentElement, target)
  }

  return {
    clear() {
      dialog?.close()
      dialog?.remove()
      button.remove()
      current?.link.removeAttribute("aria-current")
    },
    update(atEnd) {
      if (desktopQuery.matches && dialog?.open) dialog.close()
      // 锚点留白为顶部 64px 加标题 72px。二分查找避免逐个测量长目录。
      let low = 0
      let high = sections.length
      while (low < high) {
        const mid = (low + high) >> 1
        if (sections[mid].heading.getBoundingClientRect().top <= 140) low = mid + 1
        else high = mid
      }
      const next = sections[atEnd ? sections.length - 1 : low - 1]
      if (current !== next) {
        current?.link.removeAttribute("aria-current")
        current?.item?.removeAttribute("aria-current")
        current = next
        current?.link.setAttribute("aria-current", "location")
        current?.item?.setAttribute("aria-current", "location")
        button.firstChild.textContent = current?.link.textContent || "本文目录"
        if (current) button.setAttribute("aria-label", "本文目录，" + current.link.textContent)
        else button.removeAttribute("aria-label")
        if (current && desktopQuery.matches) reveal(list, current.link)
      }
    },
  }
}

// 只滚动目录，避免 scrollIntoView 带动正文。
function reveal(list, item) {
  const bounds = list.getBoundingClientRect()
  const rect = item.getBoundingClientRect()
  if (rect.top < bounds.top || rect.bottom > bounds.bottom)
    list.scrollTop += rect.top - bounds.top - (bounds.height - rect.height) / 2
}

let readingToc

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
    if (progress) {
      const ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0
      const atEnd = max > 0 && max - y < 1
      const value = String(atEnd ? 100 : Math.floor(ratio * 100))
      readingToc?.update(atEnd)
      if (progress.getAttribute("aria-valuenow") !== value) progress.setAttribute("aria-valuenow", value)
      progress.style.transform = "scaleX(" + ratio + ")"
    }
    topbarScroll(y)
    document.getElementById("back-to-top")?.classList.toggle("show", y > 500)
  })
}
// 文档高度也会因字号、字体或图片变化而改变，仍由同一个动画帧更新进度。
let layoutObserver
function refresh() {
  initBackToTop()
  ensureReadingProgress()
  readingToc?.clear()
  readingToc = setupReadingToc(document.getElementById("reading-progress"))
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
