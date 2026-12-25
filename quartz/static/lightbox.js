// 图片灯箱（Pan & Zoom）—— 按需加载：仅当文章含图片时由 custom.js 注入
// 由 quartz/static/custom.js 动态加载 /static/lightbox.js
;(function () {
  "use strict"
  var _lbLastFocus = null
  function saveFocus() {
    var a = document.activeElement
    _lbLastFocus = a && a !== document.body ? a : null
  }
  function restoreFocus() {
    if (_lbLastFocus && document.contains(_lbLastFocus)) {
      try {
        _lbLastFocus.focus()
      } catch (e) {}
    }
    _lbLastFocus = null
  }
  // ====================================================================
  //  Image Lightbox (Pan & Zoom) —— 点击正文图片放大查看
  // ====================================================================
  var _lb = null // 灯箱根元素（懒创建、全站复用）
  var _lbOpen = false
  var _lbState = {
    list: [],
    idx: 0,
    scale: 1,
    fit: 1,
    min: 1,
    max: 10,
    rot: 0,
    tx: 0,
    ty: 0,
    natW: 0,
    natH: 0,
    stageW: 0,
    stageH: 0,
    lastTap: 0,
    lastTapX: 0,
    lastTapY: 0,
  }
  var _lbG = null // 当前手势状态

  function lbIcon(inner) {
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      inner +
      "</svg>"
    )
  }

  function lbStageSize() {
    var st = document.getElementById("lightbox-stage")
    if (!st) return
    _lbState.stageW = st.clientWidth
    _lbState.stageH = st.clientHeight
  }

  function lbComputeFit() {
    var s = _lbState
    var el = document.getElementById("lightbox-img")
    if (!el) return
    s.natW = el.naturalWidth
    s.natH = el.naturalHeight
    if (!s.natW || !s.natH) return
    lbStageSize()
    var m = window.innerWidth < 800 ? 16 : 48
    var maxW = Math.max(s.stageW - m * 2, 40)
    var maxH = Math.max(s.stageH - m * 2, 40)
    s.fit = Math.min(maxW / s.natW, maxH / s.natH, 1)
    s.min = s.fit
    s.max = Math.max(s.fit * 8, 1.5)
  }

  function lbClamp() {
    var s = _lbState
    var swap = s.rot % 180 !== 0
    var effW = (swap ? s.natH : s.natW) * s.scale
    var effH = (swap ? s.natW : s.natH) * s.scale
    var mx = Math.max((effW - s.stageW) / 2, 0)
    var my = Math.max((effH - s.stageH) / 2, 0)
    s.tx = Math.max(-mx, Math.min(mx, s.tx))
    s.ty = Math.max(-my, Math.min(my, s.ty))
  }

  function lbApply(animate) {
    var s = _lbState
    var el = document.getElementById("lightbox-img")
    if (!el) return
    if (animate) {
      el.classList.add("lb-anim")
      setTimeout(function () {
        el.classList.remove("lb-anim")
      }, 280)
    }
    el.classList.toggle("lb-zoomed", s.scale > s.fit * 1.02)
    // left:50%/top:50% 已使图片居中，tx/ty 是相对中心的偏移
    el.style.transform =
      "translate(" +
      s.tx +
      "px," +
      s.ty +
      "px) translate(-50%,-50%) rotate(" +
      s.rot +
      "deg) scale(" +
      s.scale +
      ")"
  }

  function lbReset(animate) {
    var s = _lbState
    s.scale = s.fit
    s.tx = 0
    s.ty = 0
    lbApply(animate)
  }

  function lbSetScale(next, cx, cy, animate) {
    var s = _lbState
    if (cx === undefined) {
      cx = 0
      cy = 0
    }
    next = Math.max(s.min, Math.min(s.max, next))
    var k = next / s.scale
    s.tx = cx - (cx - s.tx) * k
    s.ty = cy - (cy - s.ty) * k
    s.scale = next
    lbClamp()
    lbApply(animate)
  }

  function lbRotate(dir) {
    var s = _lbState
    s.rot = (((s.rot + dir * 90) % 360) + 360) % 360
    lbClamp()
    lbApply(true)
  }

  function lbPrev() {
    var s = _lbState
    if (s.list.length < 2) return
    s.idx = (s.idx - 1 + s.list.length) % s.list.length
    lbShow()
  }

  function lbNext() {
    var s = _lbState
    if (s.list.length < 2) return
    s.idx = (s.idx + 1) % s.list.length
    lbShow()
  }

  function lbUpdateUI() {
    var s = _lbState
    var n = s.list.length
    var c = document.getElementById("lightbox-count")
    if (c) c.textContent = n ? s.idx + 1 + " / " + n : ""
    var p = document.querySelector('#lightbox [data-act="prev"]')
    var nx = document.querySelector('#lightbox [data-act="next"]')
    if (p) p.disabled = n < 2
    if (nx) nx.disabled = n < 2
    // 图片未加载完成时禁用缩放 / 旋转 / 1:1，避免在空图上操作
    var el = document.getElementById("lightbox-img")
    var ready = !!el && !el.hasAttribute("data-lb-error") && el.naturalWidth > 0
    document
      .querySelectorAll(
        '#lightbox [data-act="zoomin"], #lightbox [data-act="zoomout"], #lightbox [data-act="fit"], #lightbox [data-act="rotl"], #lightbox [data-act="rotr"]',
      )
      .forEach(function (b) {
        b.disabled = !ready
      })
  }

  // 图片加载超时提示（弱网下避免用户对着空白界面干等）
  var _lbLoadTimer = null
  function clearLbTimer() {
    if (_lbLoadTimer) {
      clearTimeout(_lbLoadTimer)
      _lbLoadTimer = null
    }
  }
  function lbArmTimer() {
    clearLbTimer()
    _lbLoadTimer = setTimeout(function () {
      _lbLoadTimer = null
      if (!_lbOpen) return
      var el = document.getElementById("lightbox-img")
      if (el && !el.hasAttribute("data-lb-error") && el.naturalWidth === 0) {
        hbToast("图片加载超时，请检查网络（点击空白处可关闭）")
      }
    }, 10000)
  }

  async function lbShow() {
    var s = _lbState
    var img = s.list[s.idx]
    if (!img) return
    var el = document.getElementById("lightbox-img")
    var loader = document.getElementById("lightbox-loader")
    var hasPreview = img.hasAttribute("data-hb-preview")
    var fullSize = hasPreview ? img.src : img.currentSrc || img.src
    var src = (fullSize || "").split("#")[0]
    // 断网时先查本机是否已有大图。没打开过原图也能放大已下载的预览。
    if (hasPreview && navigator.onLine === false && img.currentSrc) {
      var cached
      try {
        cached = await caches.match(src)
      } catch {}
      if (!_lbOpen || s.list[s.idx] !== img) return
      if (!cached) src = img.currentSrc
    }
    if (el.src !== src || el.hasAttribute("data-lb-error")) {
      // 换图或上次加载失败：先清空 src 再赋值（相同 URL 需清空才能重新加载）
      if (el.hasAttribute("data-lb-error")) el.src = ""
      el.src = src
      el.removeAttribute("data-lb-error")
      if (loader) loader.classList.add("show")
      lbArmTimer()
    } else {
      clearLbTimer()
      if (loader) loader.classList.remove("show")
    }
    el.alt = img.alt || ""
    s.rot = 0
    lbStageSize()
    lbComputeFit()
    lbReset(false)
    lbUpdateUI()
  }

  function lbTap(x, y) {
    var s = _lbState
    var el = document.getElementById("lightbox-img")
    if (!el) return
    var rect = el.getBoundingClientRect()
    var inImg = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
    var now = Date.now()
    if (inImg) {
      // 双击图片：放大 / 还原
      if (now - s.lastTap < 300 && Math.hypot(x - s.lastTapX, y - s.lastTapY) < 40) {
        if (s.scale > s.fit * 1.02) lbReset(true)
        else lbSetScale(s.fit * 2.5, x - s.stageW / 2, y - s.stageH / 2, true)
        s.lastTap = 0
      } else {
        s.lastTap = now
        s.lastTapX = x
        s.lastTapY = y
      }
    } else {
      // 点击遮罩空白处关闭
      lbClose()
    }
  }

  function lbPointerDown(e) {
    if (!_lbOpen) return
    var stage = document.getElementById("lightbox-stage")
    if (stage && stage.setPointerCapture) {
      try {
        stage.setPointerCapture(e.pointerId)
      } catch (err) {}
    }
    _lbG = _lbG || { pointers: {} }
    var n = Object.keys(_lbG.pointers).length
    _lbG.pointers[e.pointerId] = { x: e.clientX, y: e.clientY }
    if (n === 0) {
      _lbG.mode = "idle"
      _lbG.tapped = true
      _lbG.startX = e.clientX
      _lbG.startY = e.clientY
      _lbG.swipeX = 0
      _lbG.swipeY = 0
      _lbG.startTx = _lbState.tx
      _lbG.startTy = _lbState.ty
      _lbG.startS = _lbState.scale
    } else if (n === 1) {
      // 第二根手指：进入双指缩放
      _lbG.mode = "pinch"
      _lbG.tapped = false
      _lbG.startTx = _lbState.tx
      _lbG.startTy = _lbState.ty
      _lbG.startS = _lbState.scale
      var ids = Object.keys(_lbG.pointers)
      var p1 = _lbG.pointers[ids[0]],
        p2 = _lbG.pointers[ids[1]]
      _lbG.pinchD = Math.max(Math.hypot(p1.x - p2.x, p1.y - p2.y), 1)
      _lbG.ax = (p1.x + p2.x) / 2 - _lbState.stageW / 2
      _lbG.ay = (p1.y + p2.y) / 2 - _lbState.stageH / 2
    }
  }

  function lbPointerMove(e) {
    if (!_lbOpen || !_lbG || !_lbG.pointers || !_lbG.pointers[e.pointerId]) return
    var p = _lbG.pointers[e.pointerId]
    var dx = e.clientX - p.x
    var dy = e.clientY - p.y
    p.x = e.clientX
    p.y = e.clientY
    var n = Object.keys(_lbG.pointers).length
    if (n >= 2 && _lbG.mode === "pinch") {
      var ids = Object.keys(_lbG.pointers)
      var p1 = _lbG.pointers[ids[0]],
        p2 = _lbG.pointers[ids[1]]
      var d = Math.max(Math.hypot(p1.x - p2.x, p1.y - p2.y), 1)
      var next = Math.max(_lbState.min, Math.min(_lbState.max, _lbG.startS * (d / _lbG.pinchD)))
      var k = next / _lbG.startS
      _lbState.scale = next
      _lbState.tx = _lbG.ax - (_lbG.ax - _lbG.startTx) * k
      _lbState.ty = _lbG.ay - (_lbG.ay - _lbG.startTy) * k
      lbClamp()
      lbApply(false)
    } else if (n === 1) {
      _lbG.swipeX += dx
      _lbG.swipeY += dy
      if (Math.abs(_lbG.swipeX) + Math.abs(_lbG.swipeY) > 6) _lbG.tapped = false
      if (_lbG.mode !== "pinch" && _lbState.scale > _lbState.fit * 1.02) {
        // 放大后单指拖拽平移
        _lbG.mode = "pan"
        _lbState.tx = _lbG.startTx + _lbG.swipeX
        _lbState.ty = _lbG.startTy + _lbG.swipeY
        lbClamp()
        lbApply(false)
      }
    }
  }

  function lbPointerUp(e, cancelled) {
    if (!_lbOpen || !_lbG || !_lbG.pointers || !_lbG.pointers[e.pointerId]) return
    delete _lbG.pointers[e.pointerId]
    var n = Object.keys(_lbG.pointers).length
    if (n === 0) {
      var g = _lbG
      _lbG = null
      if (cancelled) return
      if (g.tapped) {
        lbTap(e.clientX, e.clientY)
      } else if (g.mode !== "pan" && _lbState.scale <= _lbState.fit * 1.02) {
        // 未放大时横向滑动：切换上一张 / 下一张
        var sx = g.swipeX || 0
        var sy = g.swipeY || 0
        if (Math.abs(sx) > 60 && Math.abs(sx) > Math.abs(sy) * 1.5) {
          if (sx > 0) lbPrev()
          else lbNext()
        }
      }
    } else if (n === 1) {
      // 剩一根手指：重置手势基线，继续平移
      var ids = Object.keys(_lbG.pointers)
      var p = _lbG.pointers[ids[0]]
      _lbG.mode = _lbState.scale > _lbState.fit * 1.02 ? "pan" : "idle"
      _lbG.tapped = false
      _lbG.startX = p.x
      _lbG.startY = p.y
      _lbG.swipeX = 0
      _lbG.swipeY = 0
      _lbG.startTx = _lbState.tx
      _lbG.startTy = _lbState.ty
    }
  }

  function lbAct(act) {
    var s = _lbState
    if (act === "zoomin") lbSetScale(s.scale * 1.25, 0, 0, true)
    else if (act === "zoomout") lbSetScale(s.scale / 1.25, 0, 0, true)
    else if (act === "fit") lbReset(true)
    else if (act === "rotl") lbRotate(-1)
    else if (act === "rotr") lbRotate(1)
    else if (act === "prev") lbPrev()
    else if (act === "next") lbNext()
  }

  function lbOpen(img, list) {
    if (!_lb) lbCreate()
    if (!_lb) return
    _lbState.list = list
    _lbState.idx = list.indexOf(img)
    if (_lbState.idx < 0) _lbState.idx = 0
    _lb.classList.add("open")
    _lbOpen = true
    document.documentElement.classList.add("lb-lock")
    saveFocus()
    lbShow()
    var b = document.getElementById("lightbox-close")
    if (b) {
      try {
        b.focus()
      } catch (err) {}
    }
  }

  function lbClose() {
    if (!_lbOpen) return
    _lbOpen = false
    _lbG = null
    clearLbTimer()
    _lb.classList.remove("open")
    document.documentElement.classList.remove("lb-lock")
    restoreFocus()
  }

  function lbTrapFocus(e) {
    if (e.key !== "Tab") return
    var ov = document.getElementById("lightbox")
    if (!ov) return
    var focusables = Array.prototype.slice.call(
      ov.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'),
    )
    if (!focusables.length) return
    var first = focusables[0]
    var last = focusables[focusables.length - 1]
    var active = document.activeElement
    if (e.shiftKey && (active === first || !ov.contains(active))) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && (active === last || !ov.contains(active))) {
      e.preventDefault()
      first.focus()
    }
  }

  function lbCreate() {
    var ov = document.createElement("div")
    ov.id = "lightbox"
    ov.setAttribute("role", "dialog")
    ov.setAttribute("aria-modal", "true")
    ov.setAttribute("aria-label", "图片预览")
    ov.innerHTML = [
      '<button id="lightbox-close" type="button" aria-label="关闭">' +
        lbIcon(
          '<line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line>',
        ) +
        "</button>",
      '<div id="lightbox-stage"><img id="lightbox-img" alt="" loading="eager" decoding="async"><div id="lightbox-loader" aria-hidden="true"></div></div>',
      '<div id="lightbox-bar">',
      '<span id="lightbox-count"></span>',
      '<div id="lightbox-controls">',
      '<button type="button" data-act="zoomout" title="缩小" aria-label="缩小">' +
        lbIcon('<line x1="5" y1="12" x2="19" y2="12"></line>') +
        "</button>",
      '<button type="button" data-act="zoomin" title="放大" aria-label="放大">' +
        lbIcon(
          '<line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line>',
        ) +
        "</button>",
      '<button type="button" data-act="fit" title="1:1 实际尺寸" aria-label="1:1 实际尺寸">1:1</button>',
      '<button type="button" data-act="rotl" title="左旋转" aria-label="左旋转">' +
        lbIcon(
          '<polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>',
        ) +
        "</button>",
      '<button type="button" data-act="rotr" title="右旋转" aria-label="右旋转">' +
        lbIcon(
          '<polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>',
        ) +
        "</button>",
      '<button type="button" data-act="prev" title="上一张" aria-label="上一张">' +
        lbIcon('<polyline points="15 18 9 12 15 6"></polyline>') +
        "</button>",
      '<button type="button" data-act="next" title="下一张" aria-label="下一张">' +
        lbIcon('<polyline points="9 18 15 12 9 6"></polyline>') +
        "</button>",
      "</div>",
      "</div>",
    ].join("")
    _lb = ov
    document.body.appendChild(ov)

    var stage = ov.querySelector("#lightbox-stage")
    var img = ov.querySelector("#lightbox-img")
    var close = ov.querySelector("#lightbox-close")
    var controls = ov.querySelector("#lightbox-controls")

    close.addEventListener("click", function (e) {
      e.stopPropagation()
      lbClose()
    })
    controls.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-act]") : null
      if (!b) return
      lbAct(b.getAttribute("data-act"))
    })

    img.addEventListener("load", function () {
      if (!_lbOpen) return
      clearLbTimer()
      img.removeAttribute("data-lb-error")
      var loader = document.getElementById("lightbox-loader")
      if (loader) loader.classList.remove("show")
      // 新图尺寸与当前不同（或首次加载成功）时重新计算适配比例
      if (img.naturalWidth !== _lbState.natW || img.naturalHeight !== _lbState.natH) {
        lbComputeFit()
        lbReset(true)
      }
      lbUpdateUI()
    })

    img.addEventListener("error", function () {
      if (!_lbOpen) return
      clearLbTimer()
      var source = _lbState.list[_lbState.idx]
      if (
        source?.hasAttribute("data-hb-preview") &&
        source.currentSrc &&
        img.src === source.src.split("#")[0] &&
        img.src !== source.currentSrc
      ) {
        img.src = source.currentSrc
        lbArmTimer()
        hbToast("原图暂时无法加载，显示预览图")
        return
      }
      img.setAttribute("data-lb-error", "1")
      var loader = document.getElementById("lightbox-loader")
      if (loader) loader.classList.remove("show")
      lbUpdateUI()
      hbToast("图片加载失败")
    })

    stage.addEventListener(
      "wheel",
      function (e) {
        if (!_lbOpen) return
        e.preventDefault()
        var dir = e.deltaY > 0 ? -1 : 1
        lbSetScale(
          _lbState.scale * Math.pow(1.15, dir),
          e.clientX - _lbState.stageW / 2,
          e.clientY - _lbState.stageH / 2,
        )
      },
      { passive: false },
    )

    stage.addEventListener("pointerdown", lbPointerDown)
    stage.addEventListener("pointermove", lbPointerMove)
    stage.addEventListener("pointerup", lbPointerUp)
    stage.addEventListener("pointercancel", function (e) {
      lbPointerUp(e, true)
    })

    // 老浏览器（无 PointerEvent）兜底：点击空白处关闭灯箱，避免界面无响应
    if (!window.PointerEvent) {
      stage.addEventListener("click", function () {
        if (_lbOpen) lbClose()
      })
    }
  }

  // 打开灯箱：事件委托，SPA 导航后依然有效
  document.addEventListener("click", function (e) {
    if (_lbOpen) return
    var t = e.target
    if (!t || !t.closest) return
    var img = t.closest("img")
    if (!img || img.closest("a[href]") || img.hasAttribute("data-lightbox-ignore")) return
    var article = img.closest(".markdown-rendered") || img.closest("article")
    if (!article) return
    var list = Array.prototype.slice.call(article.querySelectorAll("img")).filter(function (im) {
      return !im.closest("a[href]") && !im.hasAttribute("data-lightbox-ignore")
    })
    lbOpen(img, list)
  })

  // 键盘：Esc 关闭，方向键切图，+/- 缩放，0 还原，R 右旋
  document.addEventListener("keydown", function (e) {
    if (!_lbOpen) return
    if (e.key === "Tab") {
      lbTrapFocus(e)
      return
    }
    var k = e.key
    if (k === "Escape") {
      e.stopPropagation()
      lbClose()
      return
    }
    if (k === "ArrowLeft") {
      e.preventDefault()
      lbPrev()
    } else if (k === "ArrowRight") {
      e.preventDefault()
      lbNext()
    } else if (k === "+" || k === "=") {
      e.preventDefault()
      lbSetScale(_lbState.scale * 1.25, 0, 0, true)
    } else if (k === "-" || k === "_") {
      e.preventDefault()
      lbSetScale(_lbState.scale / 1.25, 0, 0, true)
    } else if (k === "0") {
      e.preventDefault()
      lbReset(true)
    } else if (k === "r" || k === "R") {
      e.preventDefault()
      lbRotate(1)
    }
  })

  // SPA 页面切换时关闭灯箱（旧页面图片已失效）
  document.addEventListener("nav", function () {
    if (_lbOpen) lbClose()
  })

  // 窗口尺寸变化：重新适配
  window.addEventListener("resize", function () {
    if (!_lbOpen) return
    lbStageSize()
    if (_lbState.scale < _lbState.fit) lbReset(false)
    else {
      lbClamp()
      lbApply(false)
    }
  })
  function hbToast(msg) {
    try {
      if (window.__hbToast) window.__hbToast(msg)
    } catch (e) {}
  }
})()
