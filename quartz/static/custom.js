"use strict";
(() => {
  // quartz/static-src/custom/appearance.mjs
  var backgrounds = {
    white: ["纯白", "rgba(250,248,248,0.95)"],
    cream: ["米白", "rgba(252,244,230,0.95)"],
    gray: ["浅灰", "rgba(200,200,200,0.95)"],
    blue: ["雾蓝", "rgba(210,225,240,0.95)"],
    dark: ["深灰", "rgba(30,30,32,0.95)"],
    black: ["纯黑", "rgba(10,10,10,0.98)"]
  };
  var fontColors = {
    auto: "自动",
    gray: "灰色",
    sepia: "复古",
    blue: "蓝调"
  };
  var sizes = { small: "14px", medium: "16px", large: "19px" };
  function isDark() {
    const root = document.documentElement;
    return root.dataset.theme === "dark" || root.getAttribute("saved-theme") === "dark";
  }
  function readingKey() {
    return isDark() ? "bgColorContentDark" : "bgColorContent";
  }
  function fillRow(row, ids, type) {
    if (!row || row.dataset.options === ids.join(",")) return;
    row.dataset.options = ids.join(",");
    row.replaceChildren(
      ...ids.map((id) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "hb-" + type + "-btn";
        button.dataset[type] = id;
        button.textContent = type === "bg" ? backgrounds[id][0] : fontColors[id];
        return button;
      })
    );
  }
  function syncAppearance() {
    const root = document.documentElement;
    const body = document.body;
    const dark = isDark();
    const colors = dark ? ["auto", "sepia", "blue"] : ["auto", "gray", "sepia", "blue"];
    const options = dark ? ["dark", "black"] : ["white", "cream", "gray", "blue"];
    const saved = localStorage.getItem("fontColor");
    const color = colors.includes(saved) ? saved : "auto";
    const savedSize = localStorage.getItem("fontSize");
    const size = Object.hasOwn(sizes, savedSize) ? savedSize : "medium";
    const slug = body.dataset.slug || location.pathname.replace(/^\/|\/$/g, "");
    const home = !slug || slug === "index" || slug === "index.html";
    const key = readingKey();
    const legacy = localStorage.getItem("bgColorContent");
    if (["black", "dark"].includes(legacy) && !localStorage.getItem("bgColorContentDark")) {
      localStorage.setItem("bgColorContentDark", legacy);
    }
    const savedBackground = localStorage.getItem(key);
    const reading = options.includes(savedBackground) ? savedBackground : dark ? "dark" : "cream";
    const background = home ? dark ? "dark" : "white" : reading;
    body.dataset.bgColor = background;
    const overlay = document.getElementById("bg-overlay");
    if (overlay) overlay.style.background = home ? "var(--home-paper)" : backgrounds[background][1];
    if (size === savedSize) root.style.fontSize = sizes[size];
    for (const key2 of Object.keys(fontColors)) body.removeAttribute("data-font-" + key2);
    body.removeAttribute("data-bg-light");
    body.removeAttribute("data-bg-dark");
    const attr = color === "auto" ? dark ? "bg-dark" : "bg-light" : "font-" + color;
    body.setAttribute("data-" + attr, "true");
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = dark ? "#161618" : "#faf8f8";
    const menu = document.getElementById("hamburger-menu");
    if (!menu) return;
    fillRow(menu.querySelector(".hb-fc-row"), colors, "fc");
    fillRow(menu.querySelector(".hb-bg-row"), options, "bg");
    for (const [type, active] of [
      ["sz", size],
      ["fc", color],
      ["bg", reading]
    ]) {
      for (const button of menu.querySelectorAll("button[data-" + type + "]")) {
        const selected = button.dataset[type] === active;
        button.classList.toggle("active", selected && (type !== "sz" || savedSize === size));
        button.setAttribute("aria-pressed", String(selected));
      }
    }
  }
  function handleAppearanceClick(event) {
    const button = event.target.closest("button");
    if (!button) return;
    const { sz, fc, bg } = button.dataset;
    if (sz) localStorage.setItem("fontSize", sz);
    else if (fc) localStorage.setItem("fontColor", fc);
    else if (bg) {
      localStorage.setItem(readingKey(), bg);
    } else return;
    syncAppearance();
  }

  // quartz/static-src/custom/fonts.mjs
  var FONT_FAMILY_KEY = "fontFamily";
  var FONT_CACHE_NAME = "homewardbird-fonts-v1";
  var fontOptions = [
    // bytes：静态字体的实际文件字节数。content-length 会被 Service Worker
    // 转发时剥离，作为进度百分比的分母兜底；替换字体文件后需同步更新。
    { id: "lxgw", label: "落霞文楷", file: "/fonts/lxgwwenkai-regular.woff2", bytes: 1989284 },
    { id: "noto", label: "思源黑体", file: "/fonts/noto-sans-sc-variable.woff2", bytes: 2229668 }
  ];
  function fontFileUrl(option) {
    return (document.body.dataset.basepath || "") + option.file;
  }
  function fontButtonState(id, state, detail) {
    var button = document.querySelector('.hb-font-manager-btn[data-font="' + id + '"]');
    var progress = document.querySelector('.hb-font-progress[data-font="' + id + '"]');
    var status = document.querySelector('.hb-font-status[data-font="' + id + '"]');
    if (!button || !progress || !status) return;
    button.disabled = state === "downloading";
    button.classList.toggle("ready", state === "ready");
    button.classList.toggle("active", state === "applied");
    button.textContent = state === "downloading" ? "下载中..." : state === "ready" ? "应用" : state === "applied" ? "取消应用" : "下载";
    progress.value = detail || (state === "ready" || state === "applied" ? 100 : 0);
    progress.hidden = state !== "downloading";
    status.textContent = state === "downloading" ? Math.round(detail || 0) + "%" : state === "ready" ? "已下载，请再次点击应用" : state === "applied" ? "当前使用中" : "未下载";
  }
  async function fontIsCached(option) {
    if (!window.caches) return false;
    var cache = await caches.open(FONT_CACHE_NAME);
    return !!await cache.match(fontFileUrl(option));
  }
  async function downloadFont(option) {
    var url = fontFileUrl(option);
    var response = await fetch(url, { cache: "no-cache" });
    if (!response.ok) throw new Error("font download failed");
    var total = parseInt(response.headers.get("content-length") || "0", 10) || option.bytes || 0;
    var received = 0;
    var reader = response.body && response.body.getReader();
    var chunks = [];
    var lastShownPct = -1;
    var lastShownAt = 0;
    if (reader) {
      while (true) {
        var part = await reader.read();
        if (part.done) break;
        chunks.push(part.value);
        received += part.value.length;
        var pct = total ? Math.min(99, received / total * 100) : 0;
        var now = Date.now();
        if (pct - lastShownPct >= 1 || now - lastShownAt >= 200) {
          lastShownPct = pct;
          lastShownAt = now;
          fontButtonState(option.id, "downloading", pct);
        }
      }
    } else {
      chunks.push(new Uint8Array(await response.arrayBuffer()));
      received = chunks[0].length;
      fontButtonState(option.id, "downloading", 100);
    }
    var cache = await caches.open(FONT_CACHE_NAME);
    await cache.put(
      url,
      new Response(new Blob(chunks, { type: "font/woff2" }), {
        headers: { "Content-Type": "font/woff2" }
      })
    );
  }
  var currentFace;
  var selection = 0;
  var downloads = /* @__PURE__ */ new Set();
  function refreshFontButtons() {
    for (const option of fontOptions) {
      fontIsCached(option).catch(() => false).then((cached) => {
        if (downloads.has(option.id)) return;
        const active = document.documentElement.dataset.fontFamily === option.id;
        fontButtonState(option.id, active ? "applied" : cached ? "ready" : "idle");
      });
    }
  }
  async function applyFont(option) {
    const request = ++selection;
    const family = "HB-" + option.id;
    const cache = await caches.open(FONT_CACHE_NAME);
    const response = await cache.match(fontFileUrl(option));
    if (!response) throw Error("font is not cached");
    const face = new FontFace(family, await response.arrayBuffer());
    await face.load();
    if (request !== selection) return;
    if (currentFace) document.fonts.delete(currentFace);
    document.fonts.add(face);
    currentFace = face;
    document.documentElement.dataset.fontFamily = option.id;
    document.documentElement.style.setProperty("--hb-selected-font", '"' + family + '"', "important");
    localStorage.setItem(FONT_FAMILY_KEY, option.id);
  }
  function unapplyFont() {
    selection++;
    if (currentFace) document.fonts.delete(currentFace);
    currentFace = void 0;
    delete document.documentElement.dataset.fontFamily;
    document.documentElement.style.removeProperty("--hb-selected-font");
    localStorage.removeItem(FONT_FAMILY_KEY);
    refreshFontButtons();
  }
  function initFontManager() {
    const saved = localStorage.getItem(FONT_FAMILY_KEY);
    const option = fontOptions.find((item) => item.id === saved);
    if (option) applyFont(option).then(refreshFontButtons, refreshFontButtons);
    else refreshFontButtons();
  }
  async function chooseFont(id, notify) {
    const option = fontOptions.find((item) => item.id === id);
    if (!option || downloads.has(id)) return;
    if (document.documentElement.dataset.fontFamily === id) return unapplyFont();
    downloads.add(id);
    let cached = false;
    try {
      cached = await fontIsCached(option);
      if (cached) await applyFont(option);
      else {
        fontButtonState(id, "downloading", 0);
        await downloadFont(option);
      }
    } catch {
      notify(cached ? "字体应用失败，请刷新后重试" : "字体下载失败，请稍后重试");
    } finally {
      downloads.delete(id);
      refreshFontButtons();
    }
  }

  // quartz/static-src/custom/navigation.mjs
  function getBp() {
    return document.body?.dataset.basepath || "";
  }
  function getSlug() {
    return window.location.pathname.replace(/^\/|\/$/g, "") || "index";
  }
  function highlightSection() {
    const section = document.body.dataset.slug?.split("/")[0];
    const links = document.querySelectorAll(".top-nav a[data-nav]");
    let key = section === "index" ? "home" : void 0;
    for (const link of links) {
      if (link.getAttribute("href") === "/" + section) key = link.dataset.nav;
    }
    for (const link of document.querySelectorAll(
      ".top-nav a[data-nav], .mobile-nav-menu a[data-nav], .mobile-drawer-brand[data-nav]"
    )) {
      if (link.dataset.nav === key) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
  }
  function injectHomeLink() {
    var s = document.querySelector(".left.sidebar");
    if (!s || s.querySelector(".home-link")) return;
    var a = document.createElement("a");
    a.className = "home-link";
    a.href = getBp() + "/";
    a.textContent = "羽栖";
    s.insertBefore(a, s.firstChild);
  }
  function syncMobileMenu(side, tree) {
    let head = side.querySelector(".mobile-drawer-head");
    if (!head) {
      head = document.createElement("div");
      head.className = "mobile-drawer-head";
      head.innerHTML = '<a class="mobile-drawer-brand" data-nav="home" href="' + getBp() + '/">羽栖</a>';
      side.insertBefore(head, side.querySelector(".explorer"));
    }
    const menu = side.querySelector(".mobile-nav-menu");
    if (tree?.querySelector(".tree-item-self")) {
      menu?.remove();
      return;
    }
    if (menu) return;
    const nav = document.createElement("nav");
    nav.className = "mobile-nav-menu";
    nav.setAttribute("aria-label", "主导航");
    for (const link of document.querySelectorAll('.top-nav a[data-nav]:not([data-nav="home"])')) {
      const copy = link.cloneNode(true);
      copy.setAttribute("href", getBp() + link.getAttribute("href"));
      nav.appendChild(copy);
    }
    if (!nav.childElementCount) return;
    head.after(nav);
    highlightSection();
  }
  function hideNavItem(name) {
    document.querySelectorAll(".left.sidebar .explorer .tree-item-self").forEach(function(el) {
      var t = el.matches(".nav-file-title, .folder-title") ? el : el.querySelector(".nav-file-title, .folder-title");
      if (t && t.textContent.trim() === name) {
        var li = el.closest("li");
        if (li) li.style.display = "none";
      }
    });
  }
  function syncDrawerFocus() {
    const side = document.querySelector(".left.sidebar");
    if (!side) return;
    side.tabIndex = -1;
    const mobile = window.matchMedia?.("(max-width: 800px)").matches;
    const hidden = mobile ? !side.classList.contains("open") : !document.body.classList.contains("cs-page");
    for (const item of side.querySelectorAll(
      ".home-link, .explorer, .mobile-drawer-head, .mobile-nav-menu, .readermode"
    )) {
      item.inert = hidden;
    }
    const proxy = side.querySelector(".search-button");
    if (proxy) proxy.tabIndex = -1;
  }
  var treeObserver;
  function syncNavigation() {
    injectHomeLink();
    treeObserver?.disconnect();
    const side = document.querySelector(".left.sidebar");
    if (!side) return;
    const tree = side.querySelector(".explorer-ul");
    const filter = () => {
      hideNavItem("个人博客");
      syncMobileMenu(side, tree);
      syncDrawerFocus();
    };
    filter();
    if (!tree) return;
    treeObserver = new MutationObserver(filter);
    treeObserver.observe(tree, { childList: true });
  }

  // quartz/static-src/custom/toast.mjs
  var _toastTimer = null;
  function showToast(text, link, dur = 5e3) {
    const cls = "toast-notification";
    var old = document.querySelector("." + cls);
    if (old) old.remove();
    if (_toastTimer) {
      clearTimeout(_toastTimer);
      _toastTimer = null;
    }
    var t = document.createElement("div");
    t.className = cls;
    var base = "position:fixed;bottom:calc(6rem + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);z-index:10050;background:rgba(255,255,255,0.85);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,0.3);border-radius:14px;padding:0.85rem 1.5rem;font-size:0.92rem;color:var(--dark);opacity:0;transition:opacity 0.4s ease;pointer-events:auto;box-shadow:0 8px 32px rgba(0,0,0,0.12)";
    t.style.cssText = base;
    if (link) {
      const a = document.createElement("a");
      a.href = link;
      a.style.cssText = "color:var(--secondary);font-weight:600;text-decoration:none";
      a.textContent = text;
      t.appendChild(a);
    } else {
      t.textContent = text;
    }
    t.setAttribute("role", "status");
    t.style.maxWidth = "90vw";
    t.style.transform = "translateX(-50%) translateY(16px)";
    t.style.display = "flex";
    t.style.alignItems = "center";
    t.style.gap = "0.8rem";
    const close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", "关闭提示");
    close.textContent = "×";
    close.style.cssText = "background:none;border:none;font-size:1.2rem;cursor:pointer;opacity:0.5;padding:0;line-height:1;flex-shrink:0";
    close.onclick = () => {
      clearTimeout(_toastTimer);
      t.remove();
    };
    t.appendChild(close);
    document.body.appendChild(t);
    requestAnimationFrame(function() {
      t.style.opacity = "1";
      t.style.transform = "translateX(-50%)";
    });
    _toastTimer = setTimeout(function() {
      t.style.opacity = "0";
      _toastTimer = setTimeout(function() {
        if (t.parentNode) t.remove();
      }, 400);
    }, dur);
  }

  // quartz/static-src/custom/install.mjs
  var deferredPwaInstall = null;
  window.addEventListener("beforeinstallprompt", function(event) {
    event.preventDefault();
    deferredPwaInstall = event;
    syncPwaInstallButton();
  });
  window.addEventListener("appinstalled", function() {
    deferredPwaInstall = null;
    syncPwaInstallButton();
    showPwaInstallMessage("已安装到桌面。");
  });
  function syncPwaInstallButton() {
    var button = document.getElementById("pwa-install-btn");
    if (!button) return;
    var installed = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    button.disabled = !!installed;
    button.textContent = installed ? "已安装" : deferredPwaInstall ? "安装" : "查看方法";
  }
  function showPwaInstallMessage(message) {
    var help = document.getElementById("pwa-install-help");
    if (!help) return;
    help.textContent = message;
    help.hidden = false;
  }
  function installPwa() {
    if (deferredPwaInstall) {
      var promptEvent = deferredPwaInstall;
      deferredPwaInstall = null;
      syncPwaInstallButton();
      promptEvent.prompt();
      promptEvent.userChoice.then(function(choice) {
        if (choice.outcome === "accepted") showPwaInstallMessage("已开始安装，可从桌面打开。");
        else showPwaInstallMessage("安装已取消；需要时可再次点击地址栏的安装图标。");
      });
      return;
    }
    var ua = navigator.userAgent || "";
    var isIOS = /iPhone|iPad|iPod/i.test(ua) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
    if (isIOS) {
      showPwaInstallMessage("Safari 中点分享按钮，再选“添加到主屏幕”。");
    } else if (/Android/i.test(ua)) {
      showPwaInstallMessage("浏览器菜单 ⋮ →“安装应用”或“添加到主屏幕”。");
    } else if (/Macintosh|Mac OS X/i.test(ua) && /Safari/i.test(ua) && !/Chrome|CriOS|Edg/i.test(ua)) {
      showPwaInstallMessage("Safari 菜单栏中选“文件”→“添加到程序坞”。");
    } else if (/Firefox/i.test(ua)) {
      showPwaInstallMessage("此浏览器不支持安装为应用；可用 Chrome 或 Edge 打开后安装。");
    } else {
      showPwaInstallMessage(
        "Chrome：点地址栏安装图标或在菜单中选“安装页面为应用”；Edge：菜单 →“应用”→“将此网站安装为应用”。"
      );
    }
  }

  // quartz/static-src/custom/settings.mjs
  function buildMenuHTML() {
    var fHtml = [
      { sz: "small", l: "A⁻" },
      { sz: "medium", l: "A" },
      { sz: "large", l: "A⁺" }
    ].map(function(b) {
      return '<button class="hb-font-btn" data-sz="' + b.sz + '">' + b.l + "</button>";
    }).join("");
    return [
      '<div class="hb-header">',
      '<div class="hb-title">设置</div>',
      '<button id="hamburger-close-btn" class="hb-close-btn" type="button" aria-label="关闭菜单">✕</button>',
      "</div>",
      '<div class="hb-section hb-install-section">',
      '<div class="hb-install-card">',
      '<img class="hb-install-icon" src="' + getBp() + '/static/pwa-icon-192-v19.png" alt="" aria-hidden="true">',
      '<div class="hb-install-copy"><strong>羽栖</strong><span>安装到桌面</span></div>',
      '<button id="pwa-install-btn" class="hb-install-btn" type="button">安装</button>',
      "</div>",
      '<div id="pwa-install-help" class="hb-install-help" role="status" aria-live="polite" hidden></div>',
      "</div>",
      '<div class="hb-section"><div class="hb-title">🔅 外观</div>',
      '<div class="hb-sub">字体大小</div><div class="hb-row">',
      fHtml,
      "</div>",
      '<div class="hb-sub">文字颜色</div><div class="hb-row hb-fc-row"></div>',
      '<div class="hb-sub">阅读页背景</div><div class="hb-row hb-bg-row"></div>',
      "</div>",
      '<div class="hb-section hb-font-manager"><button class="hb-title hb-font-manager-toggle" type="button" aria-expanded="false">字体管理<span aria-hidden="true">⌄</span></button>',
      '<div class="hb-font-manager-list" hidden>',
      fontOptions.map(function(o) {
        return '<div class="hb-font-item"><div><strong>' + o.label + '</strong><span class="hb-font-status" data-font="' + o.id + '">未下载</span></div><button class="hb-font-manager-btn" type="button" data-font="' + o.id + '">下载</button><progress class="hb-font-progress" data-font="' + o.id + '" max="100" value="0" hidden></progress></div>';
      }).join(""),
      "</div></div>"
    ].join("");
  }

  // quartz/static-src/custom/panels.mjs
  var _handlerSet = /* @__PURE__ */ new WeakSet();
  var _eventBound = /* @__PURE__ */ new WeakMap();
  function rebuildUI() {
    var bar = document.getElementById("top-bar");
    if (!bar) return;
    var tbt = bar.querySelector(".top-bar-title");
    if (tbt) tbt.textContent = document.title || "羽栖";
    if (!document.getElementById("hamburger-menu")) {
      var menu = document.createElement("div");
      menu.id = "hamburger-menu";
      menu.inert = true;
      menu.innerHTML = buildMenuHTML();
      menu.addEventListener("click", function(e) {
        e.stopPropagation();
        handleAppearanceClick(e);
        const font = e.target.closest(".hb-font-manager-btn");
        if (font) chooseFont(font.dataset.font, showToast);
      });
      document.body.appendChild(menu);
      var backdrop = document.createElement("div");
      backdrop.id = "hamburger-backdrop";
      document.body.appendChild(backdrop);
    }
    if (!document.getElementById("sidebar-backdrop")) {
      var sidebarBackdrop = document.createElement("div");
      sidebarBackdrop.id = "sidebar-backdrop";
      sidebarBackdrop.setAttribute("aria-hidden", "true");
      document.body.appendChild(sidebarBackdrop);
    }
    attachHandlers();
  }
  function attachHandlers() {
    var sidebar = document.querySelector(".left.sidebar");
    const search = sidebar?.querySelector(".search-button");
    if (search && !_handlerSet.has(search)) {
      _handlerSet.add(search);
      const observer = new MutationObserver(() => {
        if (search.isConnected && search.getAttribute("aria-expanded") === "false")
          document.getElementById("tb-search-btn")?.focus({ preventScroll: true });
      });
      observer.observe(search, { attributes: true, attributeFilter: ["aria-expanded"] });
    }
    if (sidebar) {
      var sidebarCloseBtn = sidebar.querySelector("#sidebar-close-btn");
      if (!sidebarCloseBtn) {
        sidebarCloseBtn = document.createElement("button");
        sidebarCloseBtn.id = "sidebar-close-btn";
        sidebarCloseBtn.type = "button";
        sidebarCloseBtn.className = "sidebar-close-btn";
        sidebarCloseBtn.setAttribute("aria-label", "关闭导航");
        sidebarCloseBtn.textContent = "✕";
        sidebar.insertBefore(sidebarCloseBtn, sidebar.firstChild);
      }
      if (!_handlerSet.has(sidebarCloseBtn)) {
        _handlerSet.add(sidebarCloseBtn);
        sidebarCloseBtn.addEventListener("click", function(e) {
          e.stopPropagation();
          closeSidebar();
        });
      }
    }
    var sidebarBackdrop = document.getElementById("sidebar-backdrop");
    if (sidebarBackdrop && !_handlerSet.has(sidebarBackdrop)) {
      _handlerSet.add(sidebarBackdrop);
      sidebarBackdrop.addEventListener("click", function() {
        closeSidebar();
      });
    }
    var fontToggle = document.querySelector(".hb-font-manager-toggle");
    var fontList = document.querySelector(".hb-font-manager-list");
    if (fontToggle && fontList && !_handlerSet.has(fontToggle)) {
      _handlerSet.add(fontToggle);
      fontToggle.addEventListener("click", function() {
        var expanded = fontToggle.getAttribute("aria-expanded") === "true";
        fontToggle.setAttribute("aria-expanded", expanded ? "false" : "true");
        fontList.hidden = expanded;
      });
    }
    var pwaInstallButton = document.getElementById("pwa-install-btn");
    if (pwaInstallButton && !_handlerSet.has(pwaInstallButton)) {
      _handlerSet.add(pwaInstallButton);
      pwaInstallButton.addEventListener("click", installPwa);
    }
    syncPwaInstallButton();
    var closeBtn = document.getElementById("hamburger-close-btn");
    if (closeBtn && !_handlerSet.has(closeBtn)) {
      _handlerSet.add(closeBtn);
      closeBtn.addEventListener("click", function(e) {
        e.stopPropagation();
        closeHamburger();
      });
    }
    ;
    [
      [
        "#nav-toggle-btn",
        "click",
        function(e) {
          e.stopPropagation();
          toggleSidebar();
        }
      ],
      [
        "#tb-search-btn",
        "click",
        function() {
          var b = document.querySelector(".search-button");
          if (b) b.click();
        }
      ],
      [
        "#tb-theme-btn",
        "click",
        function() {
          var b = document.querySelector("button.darkmode");
          if (!b) return;
          var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          var root = document.documentElement;
          if (!document.startViewTransition || reduce) {
            b.click();
            return;
          }
          if (root.classList.contains("hb-theme-vt")) return;
          var r = this.getBoundingClientRect();
          var x = r.left + r.width / 2;
          var y = r.top + r.height / 2;
          var endR = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
          );
          root.style.setProperty("--hb-theme-vt-x", x + "px");
          root.style.setProperty("--hb-theme-vt-y", y + "px");
          root.style.setProperty("--hb-theme-vt-r", endR + "px");
          root.classList.add("hb-theme-vt");
          function cleanupThemeVt() {
            root.classList.remove("hb-theme-vt");
            root.style.removeProperty("--hb-theme-vt-x");
            root.style.removeProperty("--hb-theme-vt-y");
            root.style.removeProperty("--hb-theme-vt-r");
          }
          function beginThemeVt() {
            try {
              document.startViewTransition(function() {
                b.click();
              }).finished.then(cleanupThemeVt, cleanupThemeVt);
            } catch (e) {
              cleanupThemeVt();
              b.click();
            }
          }
          var warm = window.__hbWarmOppositeTheme;
          if (typeof warm !== "function") {
            beginThemeVt();
            return;
          }
          Promise.race([
            Promise.resolve(warm()).catch(function() {
            }),
            new Promise(function(resolve) {
              setTimeout(resolve, 160);
            })
          ]).then(beginThemeVt);
        }
      ],
      [
        "#tb-theme-btn",
        "pointerenter",
        function() {
          var warm = window.__hbWarmOppositeTheme;
          if (typeof warm === "function") Promise.resolve(warm()).catch(function() {
          });
        }
      ]
    ].forEach(function(a) {
      var el = document.querySelector(a[0]);
      if (!el) return;
      var bound = _eventBound.get(el);
      if (!bound) _eventBound.set(el, bound = {});
      if (bound[a[1]]) return;
      bound[a[1]] = true;
      el.addEventListener(a[1], a[2]);
    });
  }
  var _hbDelegateBound = false;
  function bindHamburgerDelegate() {
    if (_hbDelegateBound) return;
    _hbDelegateBound = true;
    document.addEventListener("click", function(e) {
      var btn = e.target && e.target.closest ? e.target.closest("#hamburger-btn") : null;
      if (btn) {
        e.stopPropagation();
        toggleHamburger();
        return;
      }
      var menu = document.getElementById("hamburger-menu");
      var bar = document.getElementById("top-bar");
      if (menu && menu.classList.contains("open")) {
        var inMenu = e.target && menu.contains(e.target);
        var inBar = e.target && bar && bar.contains(e.target);
        if (!inMenu && !inBar) closeHamburger();
      }
    });
  }
  function isMobileUI() {
    return window.matchMedia && window.matchMedia("(max-width: 800px)").matches;
  }
  var _hbLastFocus = null;
  function saveFocus() {
    var a = document.activeElement;
    _hbLastFocus = a && a !== document.body ? a : null;
  }
  function restoreFocus() {
    if (_hbLastFocus && document.contains(_hbLastFocus)) {
      try {
        _hbLastFocus.focus();
      } catch (e) {
      }
    }
    _hbLastFocus = null;
  }
  function focusPanel(panel) {
    if (!panel) return;
    var first = panel.querySelector('button, [href], input, [tabindex]:not([tabindex="-1"])');
    if (first) {
      try {
        first.focus();
      } catch (e) {
      }
    }
  }
  var _navToggleSVG = {
    menu: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="15" y2="6"></line><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="18" x2="15" y2="18"></line></svg>',
    close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>'
  };
  function setNavToggleIcon(open) {
    var btn = document.getElementById("nav-toggle-btn");
    if (!btn) return;
    btn.classList.toggle("is-open", !!open);
    btn.setAttribute("aria-expanded", String(open));
    if (btn.dataset.iconOpen !== String(open)) {
      btn.innerHTML = open ? _navToggleSVG.close : _navToggleSVG.menu;
      btn.dataset.iconOpen = String(open);
    }
    btn.setAttribute("aria-label", open ? "关闭导航" : "导航");
  }
  function setSidebarBackdrop(open) {
    var bd = document.getElementById("sidebar-backdrop");
    if (!bd) return;
    bd.classList.toggle("open", !!open);
    bd.setAttribute("aria-hidden", open ? "false" : "true");
  }
  function toggleMobileDrawer(forceOpen) {
    var sidebar = document.querySelector(".left.sidebar");
    var wasOpen = sidebar?.classList.contains("open");
    var open = forceOpen === void 0 ? !wasOpen : forceOpen;
    if (open && !sidebar) return;
    if (open && document.querySelector("#hamburger-menu.open")) closeHamburger();
    sidebar?.classList.toggle("open", open);
    syncDrawerFocus();
    setNavToggleIcon(open);
    setSidebarBackdrop(open);
    document.documentElement.classList.toggle("mobile-no-scroll", open);
    if (open) {
      saveFocus();
      focusPanel(sidebar.querySelector(".mobile-drawer-head") || sidebar);
    } else if (wasOpen) {
      restoreFocus();
    }
    updateScrollLock();
  }
  function toggleHamburger() {
    var m = document.getElementById("hamburger-menu");
    if (!m) return;
    if (document.querySelector(".left.sidebar.open")) closeSidebar();
    var open = m.classList.toggle("open");
    m.inert = !open;
    var btn = document.querySelector("#hamburger-btn");
    if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
    var bd = document.getElementById("hamburger-backdrop");
    if (bd) bd.classList.toggle("open", open);
    if (open) {
      saveFocus();
      focusPanel(m);
    } else {
      restoreFocus();
    }
    updateScrollLock();
  }
  function closeHamburger() {
    var m = document.getElementById("hamburger-menu");
    if (m) {
      m.classList.remove("open");
      m.inert = true;
    }
    var bd = document.getElementById("hamburger-backdrop");
    if (bd) bd.classList.remove("open");
    var btn = document.querySelector("#hamburger-btn");
    if (btn) btn.setAttribute("aria-expanded", "false");
    restoreFocus();
    updateScrollLock();
  }
  function updateScrollLock() {
    var sidebarOpen = document.querySelector(".left.sidebar")?.classList.contains("open");
    var menuOpen = document.getElementById("hamburger-menu")?.classList.contains("open");
    var locked = sidebarOpen || menuOpen;
    document.body.style.overflow = locked ? "hidden" : "";
    document.documentElement.style.overflow = locked ? "hidden" : "";
  }
  function toggleSidebar() {
    var s = document.querySelector(".left.sidebar");
    if (!s) return;
    if (isMobileUI()) {
      toggleMobileDrawer();
      return;
    }
    var tb = document.querySelector(".explorer .desktop-explorer");
    if (tb) tb.click();
  }
  function closeSidebar() {
    toggleMobileDrawer(false);
  }
  function initMobilePanel() {
    if (!window.matchMedia) return;
    var mobile = window.matchMedia("(max-width: 800px)");
    mobile.addEventListener("change", closeSidebar);
    if (mobile.matches) closeSidebar();
  }
  document.addEventListener("keydown", function(e) {
    if (e.key !== "Escape") return;
    if (document.querySelector("#hamburger-menu.open")) closeHamburger();
    else if (document.querySelector(".left.sidebar.open")) closeSidebar();
  });
  function activeTrapContainer() {
    if (isMobileUI()) {
      var s = document.querySelector(".left.sidebar.open");
      if (s) return s;
    }
    var m = document.getElementById("hamburger-menu");
    if (m && m.classList.contains("open")) return m;
    return null;
  }
  function trapFocusables(container) {
    return Array.prototype.slice.call(
      container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter(function(el) {
      return el.offsetParent !== null || el === document.activeElement;
    });
  }
  document.addEventListener("keydown", function(e) {
    if (e.key !== "Tab") return;
    var c = activeTrapContainer();
    if (!c) return;
    var f = trapFocusables(c);
    if (!f.length) return;
    var first = f[0];
    var last = f[f.length - 1];
    var active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !c.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last || !c.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  });
  function resetPanels() {
    rebuildUI();
    closeHamburger();
    closeSidebar();
  }
  function initPanels() {
    rebuildUI();
    initMobilePanel();
    bindHamburgerDelegate();
    document.addEventListener("click", function(e) {
      var sidebar = document.querySelector(".left.sidebar");
      var navT = document.querySelector("#nav-toggle-btn");
      var hb = document.querySelector("#hamburger-btn");
      var inHb = hb && e.target && hb.contains(e.target);
      var inExplorer = e.target && e.target.closest && e.target.closest(".explorer");
      if (!inHb && !inExplorer && sidebar && sidebar.classList.contains("open") && !sidebar.contains(e.target) && navT && !navT.contains(e.target)) {
        closeSidebar();
      }
    });
  }

  // quartz/static-src/custom/scroll.mjs
  var desktopQuery = window.matchMedia?.("(min-width: 801px)");
  var _tbLastY = 0;
  function topbarScroll(y) {
    var bar = document.getElementById("top-bar");
    if (!bar) return;
    bar.classList.toggle("scrolled", y > 6);
    var desktop = desktopQuery?.matches;
    if (!desktop) {
      bar.classList.remove("tb-hidden");
      _tbLastY = y;
      return;
    }
    var dy = y - _tbLastY;
    if (y <= 120) bar.classList.remove("tb-hidden");
    else if (dy > 4) bar.classList.add("tb-hidden");
    else if (dy < -4) bar.classList.remove("tb-hidden");
    _tbLastY = y;
  }
  function initBackToTop() {
    if (document.getElementById("back-to-top")) return;
    var btn = document.createElement("button");
    btn.id = "back-to-top";
    btn.type = "button";
    btn.setAttribute("aria-label", "回到顶部");
    btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"></polyline></svg>';
    document.body.appendChild(btn);
    btn.addEventListener("click", function() {
      try {
        window.scrollTo({ top: 0 });
      } catch (e) {
        window.scrollTo(0, 0);
      }
    });
  }
  function ensureReadingProgress() {
    var slug = getSlug();
    try {
      slug = decodeURIComponent(slug);
    } catch (e) {
    }
    slug = slug.replace(/\.html$/, "");
    var noBar = ["index", "个人博客", "关于", "留言", "tags"];
    var isArticle = slug !== "404" && !slug.endsWith("/index") && noBar.indexOf(slug.split("/")[0]) === -1;
    var el = document.getElementById("reading-progress");
    if (isArticle) {
      if (!el) {
        var d = document.createElement("div");
        d.id = "reading-progress";
        d.setAttribute("role", "progressbar");
        d.setAttribute("aria-label", "阅读进度");
        document.body.appendChild(d);
      }
    } else if (el && el.parentNode) {
      el.parentNode.removeChild(el);
    }
  }
  function setupReadingToc(progress) {
    const list = document.querySelector(".right.sidebar .toc-content");
    const header = list?.previousElementSibling;
    const bar = document.querySelector(".top-bar-title");
    if (!progress || !header || !bar) return;
    const sections = Array.from(list.querySelectorAll("a[data-for]"), (link) => ({
      link,
      heading: document.getElementById(link.dataset.for)
    })).filter(({ heading }) => heading);
    if (!sections.length) return;
    header.setAttribute("aria-controls", list.id);
    const button = document.createElement("button");
    button.id = "chapter-button";
    button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    button.innerHTML = "<span>本文目录</span>";
    bar.after(button);
    let current;
    let dialog;
    button.onclick = () => {
      if (!dialog) {
        dialog = document.createElement("dialog");
        dialog.id = "chapter-menu";
        dialog.setAttribute("aria-label", "本文目录");
        dialog.innerHTML = '<header>本文目录<button type="button" aria-label="关闭目录">×</button></header><nav></nav>';
        const nav = dialog.querySelector("nav");
        for (const section of sections) {
          const item = document.createElement("a");
          item.href = section.link.getAttribute("href");
          item.textContent = section.link.textContent;
          item.className = section.link.parentElement.className;
          section.item = item;
          nav.append(item);
        }
        dialog.onclick = (event) => {
          if (event.target.closest("a, button") || event.target === dialog) dialog.close();
        };
        document.body.append(dialog);
      }
      current?.item.setAttribute("aria-current", "location");
      dialog.showModal();
      const target2 = current?.item || sections[0].item;
      target2.focus({ preventScroll: true });
      reveal(target2.parentElement, target2);
    };
    return {
      clear() {
        dialog?.close();
        dialog?.remove();
        button.remove();
        current?.link.removeAttribute("aria-current");
      },
      update(atEnd) {
        if (desktopQuery.matches && dialog?.open) dialog.close();
        let low = 0;
        let high = sections.length;
        while (low < high) {
          const mid = low + high >> 1;
          if (sections[mid].heading.getBoundingClientRect().top <= 140) low = mid + 1;
          else high = mid;
        }
        const next = sections[atEnd ? sections.length - 1 : low - 1];
        if (current !== next) {
          current?.link.removeAttribute("aria-current");
          current?.item?.removeAttribute("aria-current");
          current = next;
          current?.link.setAttribute("aria-current", "location");
          current?.item?.setAttribute("aria-current", "location");
          button.firstChild.textContent = current?.link.textContent || "本文目录";
          if (current) button.setAttribute("aria-label", "本文目录，" + current.link.textContent);
          else button.removeAttribute("aria-label");
          if (current && desktopQuery.matches) reveal(list, current.link);
        }
      }
    };
  }
  function reveal(list, item) {
    const bounds = list.getBoundingClientRect();
    const rect = item.getBoundingClientRect();
    if (rect.top < bounds.top || rect.bottom > bounds.bottom)
      list.scrollTop += rect.top - bounds.top - (bounds.height - rect.height) / 2;
  }
  var readingToc;
  var pending = false;
  function scheduleScroll() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const progress = document.getElementById("reading-progress");
      const root = document.documentElement;
      const max = progress ? root.scrollHeight - root.clientHeight : 0;
      if (progress) {
        const ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
        const atEnd = max > 0 && max - y < 1;
        const value = String(atEnd ? 100 : Math.floor(ratio * 100));
        readingToc?.update(atEnd);
        if (progress.getAttribute("aria-valuenow") !== value) progress.setAttribute("aria-valuenow", value);
        progress.style.transform = "scaleX(" + ratio + ")";
      }
      topbarScroll(y);
      document.getElementById("back-to-top")?.classList.toggle("show", y > 500);
    });
  }
  var layoutObserver;
  function refresh() {
    initBackToTop();
    ensureReadingProgress();
    readingToc?.clear();
    readingToc = setupReadingToc(document.getElementById("reading-progress"));
    layoutObserver?.disconnect();
    if (window.ResizeObserver && document.getElementById("reading-progress")) {
      layoutObserver ?? (layoutObserver = new ResizeObserver(scheduleScroll));
      layoutObserver.observe(document.body);
    }
    scheduleScroll();
  }
  function initScroll() {
    window.addEventListener("scroll", scheduleScroll, { passive: true });
    window.addEventListener("resize", scheduleScroll, { passive: true });
    window.addEventListener("pageshow", scheduleScroll);
    document.addEventListener("nav", refresh);
    document.addEventListener("render", scheduleScroll);
    refresh();
  }

  // quartz/static-src/custom/quotes.mjs
  var RECENT_QUOTES_KEY = "homewardbird-recent-quotes";
  var RECENT_QUOTES_LIMIT = 5;
  function debugSeason() {
    var m = /[?&]season=(spring|summer|autumn|winter)/.exec(window.location.search);
    return m ? m[1] : null;
  }
  function debugDate() {
    var m = /[?&]date=(\d{4})-(\d{1,2})-(\d{1,2})/.exec(window.location.search);
    if (!m) return null;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return isNaN(d.getTime()) ? null : d;
  }
  function currentDate() {
    return debugDate() || /* @__PURE__ */ new Date();
  }
  function seasonNow(date) {
    var forced = debugSeason();
    if (forced) return forced;
    var d = date || currentDate();
    var md = (d.getMonth() + 1) * 100 + d.getDate();
    if (md >= 1107 || md < 204) return "winter";
    if (md < 505) return "spring";
    if (md < 807) return "summer";
    return "autumn";
  }
  var LUNAR_INFO = [
    19416,
    19168,
    42352,
    21717,
    53856,
    55632,
    91476,
    22176,
    39632,
    21970,
    19168,
    42422,
    42192,
    53840,
    119381,
    46400,
    54944,
    44450,
    38320,
    84343,
    18800,
    42160,
    46261,
    27216,
    27968,
    109396,
    11104,
    38256,
    21234,
    18800,
    25958,
    54432,
    59984,
    28309,
    23248,
    11104,
    100067,
    37600,
    116951,
    51536,
    54432,
    120998,
    46416,
    22176,
    107956,
    9680,
    37584,
    53938,
    43344,
    46423,
    27808,
    46416,
    86869,
    19872,
    42416,
    83315,
    21168,
    43432,
    59728,
    27296,
    44710,
    43856,
    19296,
    43748,
    42352,
    21088,
    62051,
    55632,
    23383,
    22176,
    38608,
    19925,
    19152,
    42192,
    54484,
    53840,
    54616,
    46400,
    46752,
    103846,
    38320,
    18864,
    43380,
    42160,
    45690,
    27216,
    27968,
    44870,
    43872,
    38256,
    19189,
    18800,
    25776,
    29859,
    59984,
    27480,
    23232,
    43872,
    38613,
    37600,
    51552,
    55636,
    54432,
    55888,
    30034,
    22176,
    43959,
    9680,
    37584,
    51893,
    43344,
    46240,
    47780,
    44368,
    21977,
    19360,
    42416,
    86390,
    21168,
    43312,
    31060,
    27296,
    44368,
    23378,
    19296,
    42726,
    42208,
    53856,
    60005,
    54576,
    23200,
    30371,
    38608,
    19195,
    19152,
    42192,
    118966,
    53840,
    54560,
    56645,
    46496,
    22224,
    21938,
    18864,
    42359,
    42160,
    43600,
    111189,
    27936,
    44448,
    84835,
    37744,
    18936,
    18800,
    25776,
    92326,
    59984,
    27424,
    108228,
    43744,
    37600,
    53987,
    51552,
    54615,
    54432,
    55888,
    23893,
    22176,
    42704,
    21972,
    21200,
    43448,
    43344,
    46240,
    46758,
    44368,
    21920,
    43940,
    42416,
    21168,
    45683,
    26928,
    29495,
    27296,
    44368,
    84821,
    19296,
    42352,
    21732,
    53600,
    59752,
    54560,
    55968,
    92838,
    22224,
    19168,
    43476,
    42192,
    53584,
    62034,
    54560
  ];
  function lunarLeapMonth(y) {
    return LUNAR_INFO[y - 1900] & 15;
  }
  function lunarLeapDays(y) {
    if (!lunarLeapMonth(y)) return 0;
    return LUNAR_INFO[y - 1900] & 65536 ? 30 : 29;
  }
  function lunarMonthDays(y, m) {
    return LUNAR_INFO[y - 1900] & 65536 >> m ? 30 : 29;
  }
  function lunarYearDays(y) {
    var sum = 348;
    for (var i = 32768; i > 8; i >>= 1) sum += LUNAR_INFO[y - 1900] & i ? 1 : 0;
    return sum + lunarLeapDays(y);
  }
  function solarToLunar(y, m, d) {
    var offset = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(1900, 0, 31)) / 864e5);
    var i, temp = 0;
    for (i = 1900; i < 2101 && offset > 0; i++) {
      temp = lunarYearDays(i);
      offset -= temp;
    }
    if (offset < 0) {
      offset += temp;
      i--;
    }
    var year = i;
    var leap = lunarLeapMonth(i);
    var isLeap = false;
    for (i = 1; i < 13 && offset > 0; i++) {
      if (leap > 0 && i === leap + 1 && !isLeap) {
        --i;
        isLeap = true;
        temp = lunarLeapDays(year);
      } else {
        temp = lunarMonthDays(year, i);
      }
      if (isLeap && i === leap + 1) isLeap = false;
      offset -= temp;
    }
    if (offset === 0 && leap > 0 && i === leap + 1) {
      if (isLeap) {
        isLeap = false;
      } else {
        isLeap = true;
        --i;
      }
    }
    if (offset < 0) {
      offset += temp;
      --i;
    }
    return { y: year, m: i, d: offset + 1, leap: isLeap };
  }
  var SOLAR_HOLIDAYS = [
    { key: "holiday:new-year", from: [1, 1], to: [1, 1] },
    { key: "holiday:labour", from: [5, 1], to: [5, 1] },
    { key: "holiday:national-day", from: [10, 1], to: [10, 1] }
  ];
  var SOLAR_TERMS = {
    "term:小寒": [
      [1, 5],
      [1, 6]
    ],
    "term:大寒": [
      [1, 20],
      [1, 21]
    ],
    "term:立春": [
      [2, 3],
      [2, 4],
      [2, 5]
    ],
    "term:雨水": [
      [2, 18],
      [2, 19],
      [2, 20]
    ],
    "term:惊蛰": [
      [3, 5],
      [3, 6]
    ],
    "term:春分": [
      [3, 20],
      [3, 21]
    ],
    "term:清明": [
      [4, 4],
      [4, 5]
    ],
    "term:谷雨": [
      [4, 19],
      [4, 20],
      [4, 21]
    ],
    "term:立夏": [
      [5, 5],
      [5, 6]
    ],
    "term:小满": [
      [5, 20],
      [5, 21],
      [5, 22]
    ],
    "term:芒种": [
      [6, 5],
      [6, 6]
    ],
    "term:夏至": [
      [6, 21],
      [6, 22]
    ],
    "term:小暑": [
      [7, 6],
      [7, 7],
      [7, 8]
    ],
    "term:大暑": [
      [7, 22],
      [7, 23],
      [7, 24]
    ],
    "term:立秋": [
      [8, 7],
      [8, 8]
    ],
    "term:处暑": [
      [8, 22],
      [8, 23],
      [8, 24]
    ],
    "term:白露": [
      [9, 7],
      [9, 8]
    ],
    "term:秋分": [
      [9, 22],
      [9, 23],
      [9, 24]
    ],
    "term:寒露": [
      [10, 8],
      [10, 9]
    ],
    "term:霜降": [
      [10, 23],
      [10, 24]
    ],
    "term:立冬": [
      [11, 7],
      [11, 8]
    ],
    "term:小雪": [
      [11, 22],
      [11, 23]
    ],
    "term:大雪": [
      [12, 6],
      [12, 7],
      [12, 8]
    ],
    "term:冬至": [
      [12, 21],
      [12, 22],
      [12, 23]
    ]
  };
  var LUNAR_HOLIDAYS = [
    { key: "holiday:spring-festival", m: 1, d: 1, span: 3 },
    { key: "holiday:lantern", m: 1, d: 15 },
    { key: "holiday:dragon-boat", m: 5, d: 5 },
    { key: "holiday:qixi", m: 7, d: 7 },
    { key: "holiday:mid-autumn", m: 8, d: 15 },
    { key: "holiday:double-ninth", m: 9, d: 9 },
    { key: "holiday:laba", m: 12, d: 8 }
  ];
  function activeOccasions(date) {
    var y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
    var keys = [];
    for (var i = 0; i < SOLAR_HOLIDAYS.length; i++) {
      var h = SOLAR_HOLIDAYS[i];
      var afterFrom = m > h.from[0] || m === h.from[0] && d >= h.from[1];
      var beforeTo = m < h.to[0] || m === h.to[0] && d <= h.to[1];
      if (afterFrom && beforeTo) keys.push(h.key);
    }
    for (var term in SOLAR_TERMS) {
      var days = SOLAR_TERMS[term];
      for (var j = 0; j < days.length; j++) {
        if (days[j][0] === m && days[j][1] === d) {
          keys.push(term);
          break;
        }
      }
    }
    var lunar = solarToLunar(y, m, d);
    if (!lunar.leap) {
      for (var k = 0; k < LUNAR_HOLIDAYS.length; k++) {
        var lh = LUNAR_HOLIDAYS[k];
        if (lunar.m === lh.m && lunar.d >= lh.d && lunar.d < lh.d + (lh.span || 1)) {
          keys.push(lh.key);
          break;
        }
      }
    }
    var tomorrow = new Date(y, m - 1, d + 1);
    var nl = solarToLunar(tomorrow.getFullYear(), tomorrow.getMonth() + 1, tomorrow.getDate());
    if (nl.m === 1 && nl.d === 1 && !nl.leap) keys.push("holiday:new-year-eve");
    return keys;
  }
  function pickFromPool(pool, rand) {
    return pool[Math.floor(rand() * pool.length)];
  }
  function pickQuote(qs, date, rand, recentlyShown) {
    if (!qs || !qs.length) return null;
    date = date || currentDate();
    rand = rand || Math.random;
    var season = seasonNow(date);
    var occasions = activeOccasions(date);
    var occasionPool = [], seasonPool = [], generalPool = [];
    for (var i = 0; i < qs.length; i++) {
      var q = qs[i];
      var tags = q.tags || [];
      if (!tags.length) {
        generalPool.push(q);
        continue;
      }
      var hitOccasion = false;
      var hasOccasionTag = false;
      for (var j = 0; j < tags.length; j++) {
        if (tags[j].indexOf("holiday:") === 0 || tags[j].indexOf("term:") === 0) {
          hasOccasionTag = true;
          if (occasions.indexOf(tags[j]) !== -1) hitOccasion = true;
        }
      }
      if (hitOccasion) occasionPool.push(q);
      else if (!hasOccasionTag && tags.indexOf(season) !== -1) seasonPool.push(q);
    }
    var eligiblePool = occasionPool.concat(seasonPool, generalPool);
    if (!eligiblePool.length) eligiblePool = qs;
    if (recentlyShown && recentlyShown.length) {
      var unseenPool = eligiblePool.filter(function(q2) {
        return recentlyShown.indexOf(q2.text) === -1;
      });
      if (unseenPool.length) eligiblePool = unseenPool;
    }
    return pickFromPool(eligiblePool, rand);
  }
  function getRecentQuoteTexts() {
    var saved = localStorage.getItem(RECENT_QUOTES_KEY);
    if (!saved) return [];
    var texts;
    try {
      texts = JSON.parse(saved);
    } catch (error) {
      console.warn("Invalid recent quote history; clearing it.", error);
      localStorage.removeItem(RECENT_QUOTES_KEY);
      return [];
    }
    if (!Array.isArray(texts) || texts.some(function(text) {
      return typeof text !== "string";
    })) {
      console.warn("Invalid recent quote history; clearing it.");
      localStorage.removeItem(RECENT_QUOTES_KEY);
      return [];
    }
    return texts.slice(-RECENT_QUOTES_LIMIT);
  }
  function pickDailyQuote(qs, rand) {
    var recent = getRecentQuoteTexts();
    var quote = pickQuote(qs, void 0, rand, recent);
    if (!quote) return null;
    recent.push(quote.text);
    localStorage.setItem(RECENT_QUOTES_KEY, JSON.stringify(recent.slice(-RECENT_QUOTES_LIMIT)));
    return quote;
  }
  window.__quoteApi = {
    pickQuote,
    pickDailyQuote,
    activeOccasions,
    seasonNow,
    solarToLunar
  };
  var pending2;
  var target;
  async function fetchQuotes(base) {
    const initial = window.__hbQuoteRequest;
    delete window.__hbQuoteRequest;
    const response = await (initial ?? fetch(base + "/quotes.json", { signal: AbortSignal.timeout?.(5e3) }));
    if (!response?.ok) throw Error("quotes unavailable");
    const quotes = await response.json();
    if (!Array.isArray(quotes) || !quotes.length) throw Error("empty quotes");
    return quotes;
  }
  async function loadDailyQuote(base) {
    const el = document.getElementById("random-quote");
    if (!el || target === el) return;
    target = el;
    pending2 ?? (pending2 = fetchQuotes(base).catch(() => {
      pending2 = void 0;
      return null;
    }));
    const quotes = await pending2;
    if (el !== target || !el.isConnected) return;
    const offline = navigator.onLine === false;
    const recent = offline && getRecentQuoteTexts().at(-1);
    const previous = recent && quotes?.find((item) => item.text === recent);
    const quote = previous || quotes && pickDailyQuote(quotes);
    if (offline && !previous) el.style.fontFamily = "serif";
    if (!quote) target = void 0;
    el.textContent = "「 " + (quote?.text || "欢迎你的到来") + " 」";
    el.title = quote?.source || "";
  }
  document.addEventListener("prenav", () => {
    target = void 0;
  });

  // quartz/static-src/custom/masonry.mjs
  function mountMasonry(container) {
    const wrap = container.querySelector(".post-cards");
    if (!wrap) return;
    const cards = Array.from(wrap.querySelectorAll(".post-card"));
    if (!cards.length) return;
    const wide = window.matchMedia("(min-width: 701px)");
    let columns;
    let frame;
    function layout() {
      frame = void 0;
      if (!wrap.isConnected) return;
      if (!wide.matches) {
        if (columns) wrap.replaceChildren(...cards);
        columns = void 0;
        return;
      }
      if (!columns) {
        columns = [document.createElement("div"), document.createElement("div")];
        for (const column of columns) column.className = "masonry-col";
        columns[0].append(...cards);
        wrap.replaceChildren(...columns);
      }
      const gap = parseFloat(getComputedStyle(columns[0]).rowGap) || 0;
      const heights = [0, 0];
      const groups = [[], []];
      for (const card of cards) {
        const side = heights[0] <= heights[1] ? 0 : 1;
        groups[side].push(card);
        heights[side] += card.offsetHeight + gap;
      }
      columns.forEach((column, side) => {
        groups[side].forEach((card, index) => {
          const current = column.children[index];
          if (current !== card) column.insertBefore(card, current || null);
        });
      });
    }
    function schedule2() {
      if (frame === void 0) frame = requestAnimationFrame(layout);
    }
    layout();
    const observer = window.ResizeObserver && new ResizeObserver(schedule2);
    if (observer) {
      for (const card of cards) observer.observe(card);
    } else {
      window.addEventListener("resize", schedule2);
      wrap.addEventListener("load", schedule2, true);
    }
    wide.addEventListener("change", schedule2);
    return () => {
      observer?.disconnect();
      wide.removeEventListener("change", schedule2);
      window.removeEventListener("resize", schedule2);
      wrap.removeEventListener("load", schedule2, true);
      if (frame !== void 0) cancelAnimationFrame(frame);
    };
  }

  // quartz/static-src/custom/cards.mjs
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function excerpt(s) {
    var t = String(s == null ? "" : s).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    if (t.length > 110) t = t.slice(0, 110) + "…";
    return t;
  }
  var homeDate = new Intl.DateTimeFormat("zh-CN", { dateStyle: "long", timeZone: "Asia/Shanghai" });
  function fmtDate(d) {
    if (!d) return "";
    var dt = new Date(d);
    if (isNaN(dt.getTime())) return "";
    return homeDate.format(dt);
  }
  function wordCount(s) {
    return String(s == null ? "" : s).replace(/\s+/g, "").length;
  }
  var articleSections = ["文章"];
  var PAGE_SIZE = 12;
  var urlOrder = new Intl.Collator("en-US", { numeric: true });
  function collectPosts(ci, sections) {
    var posts = [];
    Object.keys(ci).forEach(function(k) {
      var segs = k.split("/");
      if (segs[segs.length - 1] === "index") return;
      var section = segs.length > 1 ? segs[0] : "";
      if (sections && sections.indexOf(section) === -1) return;
      var item = ci[k] || {};
      posts.push({
        title: item.title || segs[segs.length - 1],
        url: "/" + k,
        href: "/" + (item.publicSlug || k),
        section,
        tags: Array.isArray(item.tags) ? item.tags.filter((t) => typeof t === "string" && t.trim()) : [],
        text: item.content || "",
        date: item.date || "",
        desc: item.description || "",
        cover: item.cover || ""
      });
    });
    posts.sort(function(a, b) {
      var ta = a.date ? new Date(a.date).getTime() : 0;
      var tb = b.date ? new Date(b.date).getTime() : 0;
      if (ta !== tb) return tb - ta;
      return urlOrder.compare(a.url, b.url);
    });
    return posts;
  }
  function cardPage(posts, page, basePath) {
    if (!posts.length) return '<p class="latest-empty">暂无文章</p>';
    const pages = Math.ceil(posts.length / PAGE_SIZE);
    function cardHTML(p, index) {
      var desc = p.desc ? String(p.desc).replace(/\s+/g, " ").trim() : excerpt(p.text);
      var meta = fmtDate(p.date);
      var wc = wordCount(p.text);
      if (wc) meta += (meta ? " · " : "") + wc + " 字";
      var inner = '<span class="post-card-meta">' + esc(meta) + '</span><span class="post-card-title">' + esc(p.title) + "</span>" + (desc ? '<span class="post-card-desc">' + esc(desc) + "</span>" : "");
      if (p.cover) {
        var coverSrc = p.cover;
        var coverPath = coverSrc.split(/[?#]/)[0];
        if (coverPath.startsWith("/images/")) {
          coverSrc = basePath + "/static/covers/" + coverPath.slice("/images/".length).replace(/\.[^.]+$/, ".webp");
        }
        const original = coverPath.startsWith("/images/") ? basePath + p.cover : "";
        const srcset = original ? ' srcset="' + esc(original.replaceAll(" ", "%20")) + ' 1.5x"' : "";
        return '<a class="post-card has-cover" href="' + esc(p.href || p.url) + '"><span class="post-card-thumb"><img src="' + esc(coverSrc) + '"' + srcset + ' alt="" decoding="async" loading="' + (index < 2 ? "eager" : "lazy") + '"></span><span class="post-card-body">' + inner + "</span></a>";
      }
      return '<a class="post-card" href="' + esc(p.href || p.url) + '">' + inner + "</a>";
    }
    var start = page * PAGE_SIZE;
    var slice = posts.slice(start, start + PAGE_SIZE);
    var html = '<div class="post-cards">';
    slice.forEach(function(p, index) {
      html += cardHTML(p, index);
    });
    html += "</div>";
    if (pages > 1) {
      html += '<div class="post-pager"><button type="button" class="pager-btn" data-dir="prev"' + (page === 0 ? " disabled" : "") + '>← 上一页</button><span class="pager-info">' + (page + 1) + " / " + pages + '</span><button type="button" class="pager-btn" data-dir="next"' + (page >= pages - 1 ? " disabled" : "") + ">下一页 →</button></div>";
    }
    return html;
  }
  function archiveHTML(posts) {
    if (!posts.length) return '<p class="latest-empty">暂无文章</p>';
    const used = new Set(posts.flatMap((post) => post.tags));
    const tags = ["生活", "思考", "文艺", "科技"].filter((tag) => used.delete(tag));
    tags.push(...used);
    const filters = ["", ...tags].map(
      (tag) => `<button type="button" data-tag="${esc(tag)}" aria-pressed="${!tag}">${esc(tag || "全部")}</button>`
    );
    const dateFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" });
    const years = /* @__PURE__ */ new Map();
    for (const post of posts) {
      const date = Date.parse(post.date);
      const day = Number.isFinite(date) ? dateFormat.format(date) : "";
      const year = day.slice(0, 4) || "未注明日期";
      if (!years.has(year)) years.set(year, []);
      const time = day ? `<time datetime="${day}">${day.slice(5)}</time>` : "<span></span>";
      years.get(year).push(
        `<li data-tags="${esc(JSON.stringify(post.tags))}">${time}<div><a href="${esc(post.href || post.url)}">${esc(post.title)}</a></div></li>`
      );
    }
    const groups = [...years].map(
      ([year, rows]) => `<section><h2>${year}</h2><ul>${rows.join("")}</ul></section>`
    );
    const tools = tags.length ? `<div class="archive-tools" role="group" aria-label="按标签筛选">${filters.join("")}</div>` : "";
    return `${tools}<div class="timeline">${groups.join("")}</div>`;
  }

  // quartz/static-src/custom/page-content.mjs
  function boot() {
    const epoch = ++generation;
    var bp = document.body && document.body.getAttribute("data-basepath") || "";
    highlightSection();
    function renderInto(el, sections) {
      if (el.__hbCardsReady && el.__hbCardsReady === el.firstElementChild) return;
      let posts, pages;
      var page = 0;
      let disposeLayout;
      document.addEventListener(
        "prenav",
        () => {
          disposeLayout?.();
          delete el.__hbCardsReady;
          el.onclick = null;
        },
        { once: true }
      );
      function paint() {
        disposeLayout?.();
        var html = cardPage(posts, page, bp);
        if (el.innerHTML !== html) el.innerHTML = html;
        mount();
      }
      function mount() {
        el.__hbCardsReady = el.firstElementChild;
        const wrap = el.querySelector(".post-cards");
        const visible = !posts && wrap && getComputedStyle(wrap).visibility === "visible";
        wrap?.setAttribute("data-layout-ready", "");
        disposeLayout = mountMasonry(el);
        animateCards(el, visible);
      }
      function animateCards(root, alreadyVisible) {
        if (!root || typeof root.querySelectorAll !== "function") return;
        var list = root.querySelectorAll(".post-card:not([data-hb-entered])");
        if (!list.length) return;
        var skip = alreadyVisible || document.documentElement.classList.contains("hb-spa-nav") || window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        for (var i = 0; i < list.length; i++) {
          var card = list[i];
          card.setAttribute("data-hb-entered", "true");
          if (skip || typeof card.animate !== "function") continue;
          card.animate(
            [
              { opacity: 0, transform: "translateY(10px)" },
              { opacity: 1, transform: "translateY(0)" }
            ],
            {
              duration: 560,
              delay: 120 + Math.min(i, 5) * 55,
              easing: "cubic-bezier(0.16, 1, 0.3, 1)",
              fill: "backwards"
            }
          );
        }
      }
      el.onclick = onPage;
      function onPage(ev) {
        var t = ev.target && ev.target.closest ? ev.target.closest(".pager-btn") : null;
        if (!posts || !t || t.disabled) return;
        var dir = t.getAttribute("data-dir");
        if (dir === "prev" && page > 0) page--;
        else if (dir === "next" && page < pages - 1) page++;
        else return;
        paint();
        try {
          el.scrollIntoView({ block: "start" });
        } catch (e) {
        }
      }
      const prerendered = el.querySelector(".post-cards > .post-card");
      if (prerendered) mount();
      fetchData.then((ci) => {
        if (!el.isConnected || el.onclick !== onPage) return;
        posts = collectPosts(ci, sections);
        pages = Math.ceil(posts.length / PAGE_SIZE);
        if (!prerendered) paint();
      }).catch((error) => {
        if (!el.isConnected || el.onclick !== onPage) return;
        console.warn("文章列表加载失败", error);
        if (!prerendered) el.innerHTML = '<p class="latest-empty">文章列表加载失败</p>';
      });
    }
    function buildCsNav() {
      var slug = document.body && document.body.getAttribute("data-slug") || "";
      var isCs = slug.indexOf("计算机入门指南") === 0;
      document.body.classList.toggle("cs-page", isCs);
      if (!isCs) {
        document.querySelector(".left.sidebar .cs-nav")?.remove();
        return;
      }
      syncTabletToc();
      var side = document.querySelector(".left.sidebar");
      if (!side) return;
      if (side.querySelector(".cs-nav")?.dataset.slug === slug) return;
      fetchData.then(function(ci) {
        if (epoch !== generation || !side.isConnected) return;
        var rootPrefix = "计算机入门指南/";
        var rootTitle = "计算机入门指南";
        var groups = {};
        var groupOrder = [];
        Object.keys(ci).forEach(function(k) {
          if (k.indexOf(rootPrefix) !== 0) return;
          var rest = k.slice(rootPrefix.length);
          if (rest === "index") {
            rootTitle = ci[k].title || rootTitle;
            return;
          }
          var parts = rest.split("/");
          if (parts.length !== 2) return;
          var sub = parts[0];
          if (!groups[sub]) {
            groups[sub] = { title: sub, posts: [] };
            groupOrder.push(sub);
          }
          if (parts[1] === "index") {
            groups[sub].title = ci[k].title || groups[sub].title;
          } else {
            groups[sub].posts.push({ url: "/" + k, href: "/" + (ci[k].publicSlug || k), title: ci[k].title || parts[1] });
          }
        });
        groupOrder.sort(function(a, b) {
          return a.localeCompare(b, void 0, { numeric: true });
        });
        var here = "/" + slug.replace(/\/index$/, "");
        var rootUrl = "/" + rootPrefix.slice(0, -1);
        var html = '<div class="cs-nav"><a class="cs-nav-head" href="' + esc(rootUrl) + '">' + esc(rootTitle) + "</a>";
        groupOrder.forEach(function(sub) {
          var g = groups[sub];
          var gUrl = "/" + rootPrefix + sub;
          var gActive = here === gUrl ? ' class="cs-nav-group-title active"' : ' class="cs-nav-group-title"';
          html += '<div class="cs-nav-group"><a' + gActive + ' href="' + esc(gUrl) + '">' + esc(g.title) + "</a>";
          g.posts.sort(function(a, b) {
            return a.url.localeCompare(b.url, void 0, { numeric: true });
          });
          g.posts.forEach(function(p) {
            var active = here === p.url ? ' class="active"' : "";
            html += "<a" + active + ' href="' + esc(p.href) + '">' + esc(p.title) + "</a>";
          });
          html += "</div>";
        });
        html += "</div>";
        side.querySelector(".cs-nav")?.remove();
        side.insertAdjacentHTML("afterbegin", html);
        side.querySelector(".cs-nav").dataset.slug = slug;
      }).catch(function(error) {
        console.warn("专栏目录加载失败", error);
      });
    }
    function loadCards() {
      var boxes = [];
      var home = document.getElementById("latest-posts");
      if (home) boxes.push({ el: home, sections: articleSections });
      var list = document.querySelectorAll(".section-posts[data-section]");
      for (var i = 0; i < list.length; i++)
        boxes.push({ el: list[i], sections: [list[i].getAttribute("data-section")] });
      for (const box of boxes) renderInto(box.el, box.sections);
    }
    const archive = document.getElementById("article-archive");
    if (archive) {
      archive.onclick = (event) => {
        const button = event.target.closest("button[data-tag]");
        if (!button || button.getAttribute("aria-pressed") === "true") return;
        const tag = button.dataset.tag;
        for (const option of archive.querySelectorAll("button[data-tag]"))
          option.setAttribute("aria-pressed", String(option === button));
        for (const row of archive.querySelectorAll("li")) {
          row.hidden = !!tag && !JSON.parse(row.dataset.tags).includes(tag);
        }
        for (const year of archive.querySelectorAll("section"))
          year.hidden = !year.querySelector("li:not([hidden])");
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
          archive.querySelector(".timeline").animate?.([{ opacity: 0.45 }, { opacity: 1 }], 180);
      };
      if (!archive.firstElementChild)
        fetchData.then((ci) => {
          if (epoch === generation && archive.isConnected)
            archive.innerHTML = archiveHTML(collectPosts(ci, articleSections));
        }).catch(() => {
          if (epoch === generation) archive.textContent = "文章列表加载失败";
        });
    }
    loadCards();
    buildCsNav();
  }
  var generation = 0;
  var timer;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(boot, 0);
  }
  var tablet;
  var savedToc;
  function syncTabletToc() {
    const button = document.querySelector("body.cs-page .right.sidebar .toc-header");
    if (!button || !tablet) return;
    const list = button.nextElementSibling;
    if (!list) return;
    if (list.id) button.setAttribute("aria-controls", list.id);
    let collapsed;
    if (tablet.matches) {
      if (savedToc?.button === button) return;
      savedToc = { button, collapsed: button.classList.contains("collapsed") };
      collapsed = true;
    } else {
      if (savedToc?.button !== button) return;
      collapsed = savedToc.collapsed;
      savedToc = void 0;
    }
    button.classList.toggle("collapsed", collapsed);
    list.classList.toggle("collapsed", collapsed);
    button.setAttribute("aria-expanded", String(!collapsed));
  }
  function initPageContent() {
    tablet = window.matchMedia?.("(min-width: 801px) and (max-width: 1199px)");
    tablet?.addEventListener?.("change", syncTabletToc);
    document.addEventListener("prenav", () => {
      savedToc = void 0;
      generation++;
      clearTimeout(timer);
    });
    document.addEventListener("nav", schedule);
    document.addEventListener("render", schedule);
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) schedule();
    });
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", schedule, { once: true });
    else schedule();
  }

  // quartz/static-src/custom/index.js
  window.__hbToast = showToast;
  (function() {
    var LAZY_REV = true ? "?v=e467be4539" : "";
    function handleNav() {
      syncNavigation();
      resetPanels();
      syncAppearance();
      refreshFontButtons();
      loadDailyQuote(getBp());
    }
    document.addEventListener("nav", handleNav);
    var _lbScriptLoading = false;
    function ensureLightboxScript() {
      if (window.__hbLightboxReady || _lbScriptLoading) return;
      if (getSlug() === "index") return;
      var article = document.querySelector("article");
      if (!article || !article.querySelector("img")) return;
      _lbScriptLoading = true;
      var sc = document.createElement("script");
      sc.src = getBp() + "/static/lightbox.js" + LAZY_REV;
      sc.async = true;
      sc.onload = function() {
        window.__hbLightboxReady = true;
      };
      sc.onerror = function() {
        _lbScriptLoading = false;
      };
      document.body.appendChild(sc);
    }
    ensureLightboxScript();
    document.addEventListener("nav", ensureLightboxScript);
    function initCardSpotlight() {
      var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      if (!fine) return;
      let hasCards = false;
      function ensureSpots() {
        const cards = document.querySelectorAll(".shelf-card");
        hasCards = cards.length > 0;
        cards.forEach(function(card) {
          if (!card.querySelector(".card-spot")) {
            var s = document.createElement("span");
            s.className = "card-spot";
            card.appendChild(s);
          }
        });
      }
      ensureSpots();
      document.addEventListener("nav", ensureSpots);
      let latestPointer;
      let pending3 = false;
      document.addEventListener(
        "pointermove",
        function(event) {
          if (!hasCards) return;
          latestPointer = event;
          if (pending3) return;
          pending3 = true;
          requestAnimationFrame(function() {
            pending3 = false;
            const { target: target2, clientX, clientY } = latestPointer;
            latestPointer = null;
            const card = target2.closest?.(".shelf-card");
            if (!card?.isConnected || !card.querySelector(".card-spot")) return;
            const r = card.getBoundingClientRect();
            card.style.setProperty("--mx", (clientX - r.left).toFixed(1) + "px");
            card.style.setProperty("--my", (clientY - r.top).toFixed(1) + "px");
          });
        },
        { passive: true }
      );
    }
    var _swRegistered = false;
    function registerSW() {
      if (_swRegistered) return;
      _swRegistered = true;
      if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
      if (!navigator.serviceWorker.controller) {
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          async () => {
            if (document.readyState !== "complete")
              await new Promise((resolve) => window.addEventListener("load", resolve, { once: true }));
            await document.fonts?.ready;
            const urls = performance.getEntriesByType("resource").map((entry) => entry.name);
            navigator.serviceWorker.controller?.postMessage({
              type: "cache-current-assets",
              urls: urls.filter((url) => url.startsWith(location.origin + "/"))
            });
          },
          { once: true }
        );
      }
      if (location.hostname === "localhost" || location.hostname === "127.0.0.1") return;
      navigator.serviceWorker.register(getBp() + "/sw.js", { updateViaCache: "none" }).then(function(reg) {
        if (reg && reg.update) reg.update().catch(function() {
        });
        document.addEventListener("visibilitychange", function() {
          if (document.visibilityState === "visible" && reg && reg.update)
            reg.update().catch(function() {
            });
        });
      }).catch(function() {
      });
    }
    var _warmCache = {};
    function warmImage(src) {
      if (!src) return Promise.resolve();
      if (_warmCache[src]) return _warmCache[src];
      var pre = new Image();
      pre.fetchPriority = "low";
      pre.decoding = "async";
      pre.src = src;
      var promise = pre.decode ? pre.decode().catch(function() {
        delete _warmCache[src];
      }) : Promise.resolve();
      _warmCache[src] = promise;
      return promise;
    }
    window.__hbWarmHero = function() {
      return typeof window.__hbHeroSrc === "function" ? warmImage(window.__hbHeroSrc()) : Promise.resolve();
    };
    window.__hbWarmOppositeTheme = function() {
      if (getSlug() !== "index" || typeof window.__hbHeroSrc !== "function") return Promise.resolve();
      return warmImage(window.__hbHeroSrc(true));
    };
    async function loadEggScript() {
      if (window.__eggLoaded) return;
      window.__eggLoaded = true;
      const src = getBp() + "/static/egg.js" + LAZY_REV;
      if (navigator.onLine === false) {
        let cached;
        try {
          cached = await caches.match(src);
        } catch {
        }
        if (!cached && navigator.onLine === false) {
          window.addEventListener(
            "online",
            () => {
              window.__eggLoaded = false;
              loadEggScript();
            },
            { once: true }
          );
          return;
        }
      }
      var s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onerror = function() {
        window.__eggLoaded = false;
      };
      document.body.appendChild(s);
    }
    function initScrollHints() {
      function attach(el) {
        var wrap = el.parentElement;
        if (!wrap || !wrap.classList.contains("scroll-hint")) {
          wrap = document.createElement("div");
          wrap.className = "scroll-hint";
          el.parentNode.insertBefore(wrap, el);
          wrap.appendChild(el);
          var host = wrap.parentElement;
          if (host && (host.tagName === "ARTICLE" || host.classList.contains("markdown-preview-view"))) {
            wrap.classList.add("sh-top");
          }
        }
        if (el.__shUpdate) {
          el.__shUpdate();
          return;
        }
        var update = function() {
          var max = el.scrollWidth - el.clientWidth;
          wrap.classList.toggle("sh-left", el.scrollLeft > 2);
          wrap.classList.toggle("sh-right", max > 2 && el.scrollLeft < max - 2);
        };
        el.__shUpdate = update;
        el.addEventListener("scroll", update, { passive: true });
        var observer = window.ResizeObserver && new ResizeObserver(update);
        if (observer) observer.observe(el);
        else window.addEventListener("resize", update);
        document.addEventListener(
          "prenav",
          function() {
            observer?.disconnect();
            window.removeEventListener("resize", update);
            el.removeEventListener("scroll", update);
            delete el.__shUpdate;
          },
          { once: true }
        );
        update();
      }
      Array.prototype.forEach.call(
        document.querySelectorAll(".table-container, .katex-display"),
        attach
      );
      Array.prototype.forEach.call(document.querySelectorAll("article p"), function(p) {
        var math = p.firstElementChild;
        if (!math || math !== p.lastElementChild || !math.classList.contains("katex")) return;
        if (p.textContent.trim() !== math.textContent.trim()) return;
        if (p.classList.contains("math-scroll")) {
          attach(p);
          return;
        }
        if (math.getClientRects().length <= 1 && p.scrollWidth <= p.clientWidth + 2) return;
        p.classList.add("math-scroll");
        attach(p);
      });
    }
    document.addEventListener("nav", initScrollHints);
    window.addEventListener("load", initScrollHints);
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(initScrollHints);
    }
    function init() {
      registerSW();
      initScroll();
      initPanels();
      syncNavigation();
      initCardSpotlight();
      syncAppearance();
      initFontManager();
      var rq = window.requestIdleCallback || function(fn) {
        setTimeout(fn, 2e3);
      };
      loadDailyQuote(getBp());
      var net = navigator.connection;
      if (!net || !(net.saveData || /^(slow-2g|2g|3g)$/.test(net.effectiveType) || net.downlink < 1.5)) {
        rq(loadEggScript, { timeout: 2500 });
      } else {
        document.addEventListener("keydown", loadEggScript, { once: true, capture: true });
      }
      document.addEventListener(
        "pointerdown",
        function() {
          loadEggScript();
        },
        { once: true, capture: true }
      );
      initScrollHints();
    }
    function startObserver() {
      new MutationObserver(syncAppearance).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme", "saved-theme"]
      });
    }
    function start() {
      init();
      startObserver();
    }
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", start, { once: true });
    else start();
  })();
  initPageContent();
})();
