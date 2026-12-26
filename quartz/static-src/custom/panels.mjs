import { syncDrawerFocus } from "./navigation.mjs"
import { handleAppearanceClick } from "./appearance.mjs"
import { chooseFont } from "./fonts.mjs"
import { showToast } from "./toast.mjs"
import { installPwa, syncPwaInstallButton } from "./install.mjs"
import { buildMenuHTML } from "./settings.mjs"
const _handlerSet = new WeakSet()
const _eventBound = new WeakMap()
function rebuildUI() {
  // 顶栏由 CustomElements.tsx 服务端渲染保证存在，无需 JS 兜底创建
  var bar = document.getElementById("top-bar")
  if (!bar) return
  var tbt = bar.querySelector(".top-bar-title")
  if (tbt) tbt.textContent = document.title || "羽栖"

  if (!document.getElementById("hamburger-menu")) {
    var menu = document.createElement("div")
    menu.id = "hamburger-menu"
    menu.inert = true
    menu.innerHTML = buildMenuHTML()
    menu.addEventListener("click", function (e) {
      e.stopPropagation()
      handleAppearanceClick(e)
      const font = e.target.closest(".hb-font-manager-btn")
      if (font) chooseFont(font.dataset.font, showToast)
    })
    document.body.appendChild(menu)
    var backdrop = document.createElement("div")
    backdrop.id = "hamburger-backdrop"
    document.body.appendChild(backdrop)
  }
  if (!document.getElementById("sidebar-backdrop")) {
    var sidebarBackdrop = document.createElement("div")
    sidebarBackdrop.id = "sidebar-backdrop"
    sidebarBackdrop.setAttribute("aria-hidden", "true")
    document.body.appendChild(sidebarBackdrop)
  }
  attachHandlers()
}

function attachHandlers() {
  var sidebar = document.querySelector(".left.sidebar")
  const search = sidebar?.querySelector(".search-button")
  if (search && !_handlerSet.has(search)) {
    _handlerSet.add(search)
    // 插件关闭时会聚焦自己的按钮。移动端与专栏页的代理按钮不可见，
    // 因此直接跟踪展开状态，在所有布局下都把焦点交还顶栏。
    const observer = new MutationObserver(() => {
      if (search.isConnected && search.getAttribute("aria-expanded") === "false")
        document.getElementById("tb-search-btn")?.focus({ preventScroll: true })
    })
    observer.observe(search, { attributes: true, attributeFilter: ["aria-expanded"] })
  }
  if (sidebar) {
    var sidebarCloseBtn = sidebar.querySelector("#sidebar-close-btn")
    if (!sidebarCloseBtn) {
      sidebarCloseBtn = document.createElement("button")
      sidebarCloseBtn.id = "sidebar-close-btn"
      sidebarCloseBtn.type = "button"
      sidebarCloseBtn.className = "sidebar-close-btn"
      sidebarCloseBtn.setAttribute("aria-label", "关闭导航")
      sidebarCloseBtn.textContent = "✕"
      sidebar.insertBefore(sidebarCloseBtn, sidebar.firstChild)
    }
    if (!_handlerSet.has(sidebarCloseBtn)) {
      _handlerSet.add(sidebarCloseBtn)
      sidebarCloseBtn.addEventListener("click", function (e) {
        e.stopPropagation()
        closeSidebar()
      })
    }
  }
  var sidebarBackdrop = document.getElementById("sidebar-backdrop")
  if (sidebarBackdrop && !_handlerSet.has(sidebarBackdrop)) {
    _handlerSet.add(sidebarBackdrop)
    sidebarBackdrop.addEventListener("click", function () {
      closeSidebar()
    })
  }
  var fontToggle = document.querySelector(".hb-font-manager-toggle")
  var fontList = document.querySelector(".hb-font-manager-list")
  if (fontToggle && fontList && !_handlerSet.has(fontToggle)) {
    _handlerSet.add(fontToggle)
    fontToggle.addEventListener("click", function () {
      var expanded = fontToggle.getAttribute("aria-expanded") === "true"
      fontToggle.setAttribute("aria-expanded", expanded ? "false" : "true")
      fontList.hidden = expanded
    })
  }
  var pwaInstallButton = document.getElementById("pwa-install-btn")
  if (pwaInstallButton && !_handlerSet.has(pwaInstallButton)) {
    _handlerSet.add(pwaInstallButton)
    pwaInstallButton.addEventListener("click", installPwa)
  }
  syncPwaInstallButton()
  var closeBtn = document.getElementById("hamburger-close-btn")
  if (closeBtn && !_handlerSet.has(closeBtn)) {
    _handlerSet.add(closeBtn)
    closeBtn.addEventListener("click", function (e) {
      e.stopPropagation()
      closeHamburger()
    })
  }
  ;[
    [
      "#nav-toggle-btn",
      "click",
      function (e) {
        e.stopPropagation()
        toggleSidebar()
      },
    ],
    [
      "#tb-search-btn",
      "click",
      function () {
        var b = document.querySelector(".search-button")
        if (b) b.click()
      },
    ],
    [
      "#tb-theme-btn",
      "click",
      function () {
        var b = document.querySelector("button.darkmode")
        if (!b) return
        var reduce =
          window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
        var root = document.documentElement
        if (!document.startViewTransition || reduce) {
          b.click()
          return
        }
        // 正在揭幕时忽略连点，避免叠两个 View Transition
        if (root.classList.contains("hb-theme-vt")) return
        // 以按钮为圆心做圆形揭幕，盖住换主题/换图的瞬间。
        // 初始 0 半径裁剪写在 CSS 里（html.hb-theme-vt），新快照第一帧就是裁剪态，
        // 手机端不会出现“先整页变黑白、再播圆圈”的闪帧。
        var r = this.getBoundingClientRect()
        var x = r.left + r.width / 2
        var y = r.top + r.height / 2
        var endR = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y),
        )
        root.style.setProperty("--hb-theme-vt-x", x + "px")
        root.style.setProperty("--hb-theme-vt-y", y + "px")
        root.style.setProperty("--hb-theme-vt-r", endR + "px")
        root.classList.add("hb-theme-vt")
        function cleanupThemeVt() {
          root.classList.remove("hb-theme-vt")
          root.style.removeProperty("--hb-theme-vt-x")
          root.style.removeProperty("--hb-theme-vt-y")
          root.style.removeProperty("--hb-theme-vt-r")
        }
        function beginThemeVt() {
          try {
            document
              .startViewTransition(function () {
                b.click()
              })
              .finished.then(cleanupThemeVt, cleanupThemeVt)
          } catch (e) {
            cleanupThemeVt()
            b.click()
          }
        }
        // 首页先把另一主题头图解码完再换快照：新图没解码完就截快照，解码会卡在揭幕里。
        var warm = window.__hbWarmOppositeTheme
        if (typeof warm !== "function") {
          beginThemeVt()
          return
        }
        Promise.race([
          Promise.resolve(warm()).catch(function () {}),
          new Promise(function (resolve) {
            setTimeout(resolve, 160)
          }),
        ]).then(beginThemeVt)
      },
    ],
    [
      "#tb-theme-btn",
      "pointerenter",
      function () {
        var warm = window.__hbWarmOppositeTheme
        if (typeof warm === "function") Promise.resolve(warm()).catch(function () {})
      },
    ],
  ].forEach(function (a) {
    var el = document.querySelector(a[0])
    if (!el) return
    var bound = _eventBound.get(el)
    if (!bound) _eventBound.set(el, (bound = {}))
    if (bound[a[1]]) return
    bound[a[1]] = true
    el.addEventListener(a[1], a[2])
  })
}
// ====================================================================
//  Hamburger 事件委托（一次性绑定在 document 上，SPA 导航后依然有效）
// ====================================================================
var _hbDelegateBound = false
function bindHamburgerDelegate() {
  if (_hbDelegateBound) return
  _hbDelegateBound = true
  document.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("#hamburger-btn") : null
    if (btn) {
      e.stopPropagation()
      toggleHamburger()
      return
    }
    var menu = document.getElementById("hamburger-menu")
    var bar = document.getElementById("top-bar")
    if (menu && menu.classList.contains("open")) {
      var inMenu = e.target && menu.contains(e.target)
      var inBar = e.target && bar && bar.contains(e.target)
      if (!inMenu && !inBar) closeHamburger()
    }
  })
}

// ====================================================================
//  Hamburger helpers
// ====================================================================
function isMobileUI() {
  return window.matchMedia && window.matchMedia("(max-width: 800px)").matches
}

// ====================================================================
//  焦点管理（面板开关时保存/恢复焦点，支持键盘导航）
// ====================================================================
var _hbLastFocus = null
function saveFocus() {
  var a = document.activeElement
  _hbLastFocus = a && a !== document.body ? a : null
}
function restoreFocus() {
  if (_hbLastFocus && document.contains(_hbLastFocus)) {
    try {
      _hbLastFocus.focus()
    } catch (e) {}
  }
  _hbLastFocus = null
}
function focusPanel(panel) {
  if (!panel) return
  var first = panel.querySelector('button, [href], input, [tabindex]:not([tabindex="-1"])')
  if (first) {
    try {
      first.focus()
    } catch (e) {}
  }
}

// 移动端：顶栏导航按钮 ☰ / ✕ 切换（抽屉打开时变成关闭按钮）
var _navToggleSVG = {
  menu: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="15" y2="6"></line><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="18" x2="15" y2="18"></line></svg>',
  close:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>',
}
function setNavToggleIcon(open) {
  var btn = document.getElementById("nav-toggle-btn")
  if (!btn) return
  btn.classList.toggle("is-open", !!open)
  btn.setAttribute("aria-expanded", String(open))
  if (btn.dataset.iconOpen !== String(open)) {
    btn.innerHTML = open ? _navToggleSVG.close : _navToggleSVG.menu
    btn.dataset.iconOpen = String(open)
  }
  btn.setAttribute("aria-label", open ? "关闭导航" : "导航")
}
function setSidebarBackdrop(open) {
  var bd = document.getElementById("sidebar-backdrop")
  if (!bd) return
  bd.classList.toggle("open", !!open)
  bd.setAttribute("aria-hidden", open ? "false" : "true")
}

// 移动端的抽屉独立于桌面目录折叠状态。跨断点时释放遮罩与滚动锁。
function toggleMobileDrawer(forceOpen) {
  var sidebar = document.querySelector(".left.sidebar")
  var wasOpen = sidebar?.classList.contains("open")
  var open = forceOpen === undefined ? !wasOpen : forceOpen
  if (open && !sidebar) return
  if (open && document.querySelector("#hamburger-menu.open")) closeHamburger()
  sidebar?.classList.toggle("open", open)
  syncDrawerFocus()
  setNavToggleIcon(open)
  setSidebarBackdrop(open)
  document.documentElement.classList.toggle("mobile-no-scroll", open)
  if (open) {
    saveFocus()
    focusPanel(sidebar.querySelector(".mobile-drawer-head") || sidebar)
  } else if (wasOpen) {
    restoreFocus()
  }
  updateScrollLock()
}

function toggleHamburger() {
  // 顶栏最右侧汉堡按钮 = 设置面板（外观/音乐）
  var m = document.getElementById("hamburger-menu")
  if (!m) return
  if (document.querySelector(".left.sidebar.open")) closeSidebar()
  var open = m.classList.toggle("open")
  m.inert = !open
  var btn = document.querySelector("#hamburger-btn")
  if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false")
  var bd = document.getElementById("hamburger-backdrop")
  if (bd) bd.classList.toggle("open", open)
  if (open) {
    saveFocus()
    focusPanel(m)
  } else {
    restoreFocus()
  }
  updateScrollLock()
}

function closeHamburger() {
  var m = document.getElementById("hamburger-menu")
  if (m) {
    m.classList.remove("open")
    m.inert = true
  }
  var bd = document.getElementById("hamburger-backdrop")
  if (bd) bd.classList.remove("open")
  var btn = document.querySelector("#hamburger-btn")
  if (btn) btn.setAttribute("aria-expanded", "false")
  restoreFocus()
  updateScrollLock()
}

function updateScrollLock() {
  var sidebarOpen = document.querySelector(".left.sidebar")?.classList.contains("open")
  var menuOpen = document.getElementById("hamburger-menu")?.classList.contains("open")
  var locked = sidebarOpen || menuOpen
  document.body.style.overflow = locked ? "hidden" : ""
  // 必须同时锁 html：body 的 overflow 不会传递给视口（Quartz 源码注释已说明），
  // 否则抽屉内滚动/触摸仍会带动主页滚动
  document.documentElement.style.overflow = locked ? "hidden" : ""
}

// ====================================================================
//  Sidebar slide panel
// ====================================================================
function toggleSidebar() {
  var s = document.querySelector(".left.sidebar")
  if (!s) return
  // 移动端：顶栏 ☰ = 打开/关闭抽屉（普通页显示主导航，专栏页附带章节目录）
  if (isMobileUI()) {
    toggleMobileDrawer()
    return
  }
  // PC 端：顶栏左侧按钮 = 折叠 / 展开左栏（复用 explorer 原生标题栏折叠）
  var tb = document.querySelector(".explorer .desktop-explorer")
  if (tb) tb.click()
}
function closeSidebar() {
  toggleMobileDrawer(false)
}

function initMobilePanel() {
  if (!window.matchMedia) return
  var mobile = window.matchMedia("(max-width: 800px)")
  mobile.addEventListener("change", closeSidebar)
  if (mobile.matches) closeSidebar()
}

document.addEventListener("keydown", function (e) {
  if (e.key !== "Escape") return
  if (document.querySelector("#hamburger-menu.open")) closeHamburger()
  else if (document.querySelector(".left.sidebar.open")) closeSidebar()
})

// 焦点陷阱：抽屉 / 设置面板打开时，Tab 在面板内循环，避免焦点跑到背景
function activeTrapContainer() {
  if (isMobileUI()) {
    var s = document.querySelector(".left.sidebar.open")
    if (s) return s
  }
  var m = document.getElementById("hamburger-menu")
  if (m && m.classList.contains("open")) return m
  return null
}
function trapFocusables(container) {
  return Array.prototype.slice
    .call(
      container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    )
    .filter(function (el) {
      return el.offsetParent !== null || el === document.activeElement
    })
}
document.addEventListener("keydown", function (e) {
  if (e.key !== "Tab") return
  var c = activeTrapContainer()
  if (!c) return
  var f = trapFocusables(c)
  if (!f.length) return
  var first = f[0]
  var last = f[f.length - 1]
  var active = document.activeElement
  if (e.shiftKey) {
    if (active === first || !c.contains(active)) {
      e.preventDefault()
      last.focus()
    }
  } else if (active === last || !c.contains(active)) {
    e.preventDefault()
    first.focus()
  }
})

export function resetPanels() {
  rebuildUI()
  closeHamburger()
  closeSidebar()
}
export function initPanels() {
  rebuildUI()
  initMobilePanel()
  bindHamburgerDelegate()
  // 点击抽屉外侧时关闭
  // NOTE: 汉堡按钮/目录面板由事件委托统一处理，这里排除，避免与移动端目录开关冲突
  document.addEventListener("click", function (e) {
    var sidebar = document.querySelector(".left.sidebar")
    var navT = document.querySelector("#nav-toggle-btn")
    var hb = document.querySelector("#hamburger-btn")
    var inHb = hb && e.target && hb.contains(e.target)
    var inExplorer = e.target && e.target.closest && e.target.closest(".explorer")
    if (
      !inHb &&
      !inExplorer &&
      sidebar &&
      sidebar.classList.contains("open") &&
      !sidebar.contains(e.target) &&
      navT &&
      !navT.contains(e.target)
    ) {
      closeSidebar()
    }
  })
}
