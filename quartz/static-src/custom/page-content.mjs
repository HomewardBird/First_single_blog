import { highlightSection } from "./navigation.mjs"
import { mountMasonry } from "./masonry.mjs"
import { archiveHTML, articleSections, esc, collectPosts, cardPage, PAGE_SIZE } from "./cards.mjs"

function boot() {
  const epoch = ++generation
  var bp = (document.body && document.body.getAttribute("data-basepath")) || ""

  highlightSection()

  /* --- 文章卡片列表（首页抓全部文章；分区页抓本区） --- */
  function renderInto(el, sections) {
    if (el.__hbCardsReady && el.__hbCardsReady === el.firstElementChild) return
    let posts, pages
    var page = 0
    let disposeLayout
    document.addEventListener(
      "prenav",
      () => {
        disposeLayout?.()
        delete el.__hbCardsReady
        el.onclick = null
      },
      { once: true },
    )
    function paint() {
      disposeLayout?.()
      var html = cardPage(posts, page, bp)
      if (el.innerHTML !== html) el.innerHTML = html
      mount()
    }
    function mount() {
      el.__hbCardsReady = el.firstElementChild
      const wrap = el.querySelector(".post-cards")
      const visible = !posts && wrap && getComputedStyle(wrap).visibility === "visible"
      wrap?.setAttribute("data-layout-ready", "")
      disposeLayout = mountMasonry(el)
      animateCards(el, visible)
    }
    function animateCards(root, alreadyVisible) {
      if (!root || typeof root.querySelectorAll !== "function") return
      var list = root.querySelectorAll(".post-card:not([data-hb-entered])")
      if (!list.length) return
      var skip =
        alreadyVisible ||
        document.documentElement.classList.contains("hb-spa-nav") ||
        (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      for (var i = 0; i < list.length; i++) {
        var card = list[i]
        card.setAttribute("data-hb-entered", "true")
        if (skip || typeof card.animate !== "function") continue
        card.animate(
          [
            { opacity: 0, transform: "translateY(10px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          {
            duration: 560,
            delay: 120 + Math.min(i, 5) * 55,
            easing: "cubic-bezier(0.16, 1, 0.3, 1)",
            fill: "backwards",
          },
        )
      }
    }
    el.onclick = onPage
    function onPage(ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest(".pager-btn") : null
      if (!posts || !t || t.disabled) return
      var dir = t.getAttribute("data-dir")
      if (dir === "prev" && page > 0) page--
      else if (dir === "next" && page < pages - 1) page++
      else return
      paint()
      try {
        el.scrollIntoView({ block: "start" })
      } catch (e) {}
    }
    const prerendered = el.querySelector(".post-cards > .post-card")
    if (prerendered) mount()
    fetchData
      .then((ci) => {
        if (!el.isConnected || el.onclick !== onPage) return
        posts = collectPosts(ci, sections)
        pages = Math.ceil(posts.length / PAGE_SIZE)
        if (!prerendered) paint()
      })
      .catch((error) => {
        if (!el.isConnected || el.onclick !== onPage) return
        console.warn("文章列表加载失败", error)
        if (!prerendered) el.innerHTML = '<p class="latest-empty">文章列表加载失败</p>'
      })
  }
  // 计算机专栏页：在左栏注入“本章节目录”，只列该专栏章节
  function buildCsNav() {
    var slug = (document.body && document.body.getAttribute("data-slug")) || ""
    var isCs = slug.indexOf("计算机入门指南") === 0
    // 用 toggle 且一次性设定，避免先 remove 再 add 造成布局闪动（CS 页宽度规则会瞬间切换）
    document.body.classList.toggle("cs-page", isCs)
    if (!isCs) {
      document.querySelector(".left.sidebar .cs-nav")?.remove()
      return
    }
    syncTabletToc()
    var side = document.querySelector(".left.sidebar")
    if (!side) return
    if (side.querySelector(".cs-nav")?.dataset.slug === slug) return
    fetchData
      .then(function (ci) {
        if (epoch !== generation || !side.isConnected) return
        var rootPrefix = "计算机入门指南/"
        var rootTitle = "计算机入门指南"
        var groups = {}
        var groupOrder = []
        Object.keys(ci).forEach(function (k) {
          if (k.indexOf(rootPrefix) !== 0) return
          var rest = k.slice(rootPrefix.length)
          if (rest === "index") {
            rootTitle = ci[k].title || rootTitle
            return
          }
          var parts = rest.split("/")
          if (parts.length !== 2) return
          var sub = parts[0]
          if (!groups[sub]) {
            groups[sub] = { title: sub, posts: [] }
            groupOrder.push(sub)
          }
          if (parts[1] === "index") {
            groups[sub].title = ci[k].title || groups[sub].title
          } else {
            groups[sub].posts.push({ url: "/" + k, href: "/" + (ci[k].publicSlug || k), title: ci[k].title || parts[1] })
          }
        })
        groupOrder.sort(function (a, b) {
          return a.localeCompare(b, undefined, { numeric: true })
        })
        var here = "/" + slug.replace(/\/index$/, "")
        var rootUrl = "/" + rootPrefix.slice(0, -1)
        var html =
          '<div class="cs-nav"><a class="cs-nav-head" href="' +
          esc(rootUrl) +
          '">' +
          esc(rootTitle) +
          "</a>"
        groupOrder.forEach(function (sub) {
          var g = groups[sub]
          var gUrl = "/" + rootPrefix + sub
          var gActive =
            here === gUrl ? ' class="cs-nav-group-title active"' : ' class="cs-nav-group-title"'
          html +=
            '<div class="cs-nav-group"><a' +
            gActive +
            ' href="' +
            esc(gUrl) +
            '">' +
            esc(g.title) +
            "</a>"
          g.posts.sort(function (a, b) {
            return a.url.localeCompare(b.url, undefined, { numeric: true })
          })
          g.posts.forEach(function (p) {
            var active = here === p.url ? ' class="active"' : ""
            html += "<a" + active + ' href="' + esc(p.href) + '">' + esc(p.title) + "</a>"
          })
          html += "</div>"
        })
        html += "</div>"
        side.querySelector(".cs-nav")?.remove()
        side.insertAdjacentHTML("afterbegin", html)
        side.querySelector(".cs-nav").dataset.slug = slug
      })
      .catch(function (error) {
        console.warn("专栏目录加载失败", error)
      })
  }

  function loadCards() {
    var boxes = []
    var home = document.getElementById("latest-posts")
    if (home) boxes.push({ el: home, sections: articleSections })
    var list = document.querySelectorAll(".section-posts[data-section]")
    for (var i = 0; i < list.length; i++)
      boxes.push({ el: list[i], sections: [list[i].getAttribute("data-section")] })
    for (const box of boxes) renderInto(box.el, box.sections)
  }
  const archive = document.getElementById("article-archive")
  if (archive) {
    archive.onclick = (event) => {
      const button = event.target.closest("button[data-tag]")
      if (!button || button.getAttribute("aria-pressed") === "true") return
      const tag = button.dataset.tag
      for (const option of archive.querySelectorAll("button[data-tag]"))
        option.setAttribute("aria-pressed", String(option === button))
      for (const row of archive.querySelectorAll("li")) {
        row.hidden = !!tag && !JSON.parse(row.dataset.tags).includes(tag)
      }
      for (const year of archive.querySelectorAll("section"))
        year.hidden = !year.querySelector("li:not([hidden])")
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        archive.querySelector(".timeline").animate?.([{ opacity: 0.45 }, { opacity: 1 }], 180)
    }
    if (!archive.firstElementChild)
      fetchData
        .then((ci) => {
          if (epoch === generation && archive.isConnected)
            archive.innerHTML = archiveHTML(collectPosts(ci, articleSections))
        })
        .catch(() => {
          if (epoch === generation) archive.textContent = "文章列表加载失败"
        })
  }
  loadCards()
  buildCsNav()
}

let generation = 0
let timer
function schedule() {
  clearTimeout(timer)
  timer = setTimeout(boot, 0)
}

// 只在进入窄屏时折叠一次，后续开合仍由 Quartz 目录按钮处理。
let tablet, savedToc
function syncTabletToc() {
  const button = document.querySelector("body.cs-page .right.sidebar .toc-header")
  if (!button || !tablet) return
  const list = button.nextElementSibling
  if (!list) return
  if (list.id) button.setAttribute("aria-controls", list.id)
  let collapsed
  if (tablet.matches) {
    if (savedToc?.button === button) return
    savedToc = { button, collapsed: button.classList.contains("collapsed") }
    collapsed = true
  } else {
    if (savedToc?.button !== button) return
    collapsed = savedToc.collapsed
    savedToc = undefined
  }
  button.classList.toggle("collapsed", collapsed)
  list.classList.toggle("collapsed", collapsed)
  button.setAttribute("aria-expanded", String(!collapsed))
}

export function initPageContent() {
  tablet = window.matchMedia?.("(min-width: 801px) and (max-width: 1199px)")
  tablet?.addEventListener?.("change", syncTabletToc)
  document.addEventListener("prenav", () => {
    savedToc = undefined
    generation++
    clearTimeout(timer)
  })
  document.addEventListener("nav", schedule)
  document.addEventListener("render", schedule)
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) schedule()
  })
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", schedule, { once: true })
  else schedule()
}
