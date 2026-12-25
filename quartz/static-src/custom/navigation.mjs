export function getBp() {
  return document.body?.dataset.basepath || ""
}
export function getSlug() {
  return window.location.pathname.replace(/^\/|\/$/g, "") || "index"
}
export function highlightSection() {
  const section = document.body.dataset.slug?.split("/")[0]
  const links = document.querySelectorAll(".top-nav a[data-nav]")
  let key = section === "index" ? "home" : undefined
  for (const link of links) {
    if (link.getAttribute("href") === "/" + section) key = link.dataset.nav
  }
  for (const link of document.querySelectorAll(
    ".top-nav a[data-nav], .mobile-nav-menu a[data-nav], .mobile-drawer-brand[data-nav]",
  )) {
    if (link.dataset.nav === key) link.setAttribute("aria-current", "page")
    else link.removeAttribute("aria-current")
  }
}
function injectHomeLink() {
  var s = document.querySelector(".left.sidebar")
  if (!s || s.querySelector(".home-link")) return
  var a = document.createElement("a")
  a.className = "home-link"
  a.href = getBp() + "/"
  a.textContent = "羽栖"
  s.insertBefore(a, s.firstChild)
}

// 插件先创建空列表，再异步插入条目。树可用前沿用顶栏的栏目入口。
function syncMobileMenu(side, tree) {
  let head = side.querySelector(".mobile-drawer-head")
  if (!head) {
    head = document.createElement("div")
    head.className = "mobile-drawer-head"
    head.innerHTML =
      '<a class="mobile-drawer-brand" data-nav="home" href="' + getBp() + '/">羽栖</a>'
    side.insertBefore(head, side.querySelector(".explorer"))
  }
  const menu = side.querySelector(".mobile-nav-menu")
  if (tree?.querySelector(".tree-item-self")) {
    menu?.remove()
    return
  }
  if (menu) return
  const nav = document.createElement("nav")
  nav.className = "mobile-nav-menu"
  nav.setAttribute("aria-label", "主导航")
  for (const link of document.querySelectorAll('.top-nav a[data-nav]:not([data-nav="home"])')) {
    const copy = link.cloneNode(true)
    copy.setAttribute("href", getBp() + link.getAttribute("href"))
    nav.appendChild(copy)
  }
  if (!nav.childElementCount) return
  head.after(nav)
  highlightSection()
}

function hideNavItem(name) {
  document.querySelectorAll(".left.sidebar .explorer .tree-item-self").forEach(function (el) {
    var t = el.matches(".nav-file-title, .folder-title")
      ? el
      : el.querySelector(".nav-file-title, .folder-title")
    if (t && t.textContent.trim() === name) {
      var li = el.closest("li")
      if (li) li.style.display = "none"
    }
  })
}

// 左栏还承载全站搜索。仅禁用屏外导航，保留代理按钮和搜索浮层的事件。
export function syncDrawerFocus() {
  const side = document.querySelector(".left.sidebar")
  if (!side) return
  // 可滚动容器即使没有可见链接，也可能自行成为 Tab 停靠点。
  side.tabIndex = -1
  const mobile = window.matchMedia?.("(max-width: 800px)").matches
  const hidden = mobile
    ? !side.classList.contains("open")
    : !document.body.classList.contains("cs-page")
  for (const item of side.querySelectorAll(
    ".home-link, .explorer, .mobile-drawer-head, .mobile-nav-menu, .readermode",
  )) {
    item.inert = hidden
  }
  const proxy = side.querySelector(".search-button")
  if (proxy) proxy.tabIndex = -1
}

let treeObserver
export function syncNavigation() {
  injectHomeLink()
  treeObserver?.disconnect()
  const side = document.querySelector(".left.sidebar")
  if (!side) return
  const tree = side.querySelector(".explorer-ul")
  const filter = () => {
    hideNavItem("个人博客")
    syncMobileMenu(side, tree)
    syncDrawerFocus()
  }
  filter()
  if (!tree) return
  // 文件树可能异步填充。只观察根列表，切页后释放旧节点。
  treeObserver = new MutationObserver(filter)
  treeObserver.observe(tree, { childList: true })
}
