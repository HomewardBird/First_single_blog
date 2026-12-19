;(function () {
  var _bp = ""
  function getBp() {
    if (!_bp) {
      var b = document.body
      _bp = (b && b.getAttribute("data-basepath")) || ""
    }
    return _bp
  }
  function getSlug() {
    return (document.body && document.body.getAttribute("data-slug")) || "index"
  }
  function initEasterEggs() {
    var _toastEl = null
    var _dlgEl = null
    var _logoTaps = []
    var _eggLastFocus = null
    var QQ_GROUP = "1075229021"
    var CLOSE_SVG =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>'

    function ensureToast() {
      if (_toastEl && _toastEl.isConnected) return _toastEl
      var t = document.createElement("div")
      t.id = "egg-toast"
      t.setAttribute("role", "status")
      document.body.appendChild(t)
      _toastEl = t
      return t
    }
    function toast(text, ms) {
      var t = ensureToast()
      t.textContent = text
      t.classList.add("show")
      clearTimeout(t._tm)
      t._tm = setTimeout(function () {
        t.classList.remove("show")
      }, ms || 1800)
    }
    function hideToast() {
      if (_toastEl && _toastEl.isConnected) _toastEl.classList.remove("show")
    }

    function ensureDialog() {
      if (_dlgEl && _dlgEl.isConnected) return _dlgEl
      var d = document.createElement("div")
      d.id = "egg-dialog"
      d.setAttribute("aria-hidden", "true")
      d.innerHTML =
        '<div class="egg-backdrop" data-egg-close></div>' +
        '<div class="egg-card" role="dialog" aria-modal="true" aria-labelledby="egg-dlg-title">' +
        '<button class="egg-close" type="button" data-egg-close aria-label="关闭">' +
        CLOSE_SVG +
        "</button>" +
        '<div class="egg-title" id="egg-dlg-title">你发现了隐藏入口</div>' +
        '<p class="egg-desc">欢迎来到安巢鸟的小茶馆，技术交流、生活闲聊都可以。</p>' +
        '<div class="egg-secret">' +
        '<div class="egg-sec-title">小秘密 · 我的群聊</div>' +
        '<div class="egg-sec-row">' +
        '<span class="egg-sec-num">' +
        QQ_GROUP +
        "</span>" +
        '<button class="egg-copy" type="button" data-egg-copy>复制群号</button>' +
        "</div>" +
        '<div class="egg-sec-hint">技术交流、闲聊都可以，搜到这个群号就找到我了。</div>' +
        "</div>" +
        '<div class="egg-links">' +
        '<a class="egg-btn" href="' +
        getBp() +
        '/杂谈/01%20%E7%BD%91%E5%90%8D%E7%9A%84%E6%95%85%E4%BA%8B">网名的故事</a>' +
        '<a class="egg-btn" href="' +
        getBp() +
        '/关于">关于本站</a>' +
        "</div>" +
        "</div>"
      document.body.appendChild(d)
      _dlgEl = d
      return d
    }
    function openEggDialog() {
      var d = ensureDialog()
      var active = document.activeElement
      _eggLastFocus = active && active !== document.body ? active : null
      d.setAttribute("aria-hidden", "false")
      d.classList.add("open")
      var b = d.querySelector(".egg-close")
      if (b) {
        try {
          b.focus()
        } catch (e) {}
      }
    }
    function closeEggDialog() {
      if (_dlgEl && _dlgEl.isConnected) {
        _dlgEl.classList.remove("open")
        _dlgEl.setAttribute("aria-hidden", "true")
      }
      if (_eggLastFocus && document.contains(_eggLastFocus)) {
        try {
          _eggLastFocus.focus()
        } catch (e) {}
      }
      _eggLastFocus = null
    }

    function trapEggFocus(e) {
      if (e.key !== "Tab" || !_dlgEl || !_dlgEl.classList.contains("open")) return
      var focusables = Array.prototype.slice.call(
        _dlgEl.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'),
      )
      if (!focusables.length) return
      var first = focusables[0]
      var last = focusables[focusables.length - 1]
      var active = document.activeElement
      if (e.shiftKey && (active === first || !_dlgEl.contains(active))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (active === last || !_dlgEl.contains(active))) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener("click", function (e) {
      var t = e.target
      if (!t || !t.closest) return
      if (t.closest("[data-egg-close]")) {
        closeEggDialog()
        hideToast()
        return
      }
      var copyBtn = t.closest("[data-egg-copy]")
      if (copyBtn) {
        copyBtn.textContent = "复制中..."
        var done = function (success) {
          copyBtn.textContent = success ? "已复制" : "复制失败"
          toast(
            success
              ? "已复制，去 QQ 搜索 " + QQ_GROUP + " 加入秘密基地"
              : "复制失败，请手动复制群号 " + QQ_GROUP,
          )
          clearTimeout(copyBtn._copyTm)
          copyBtn._copyTm = setTimeout(function () {
            copyBtn.textContent = "复制群号"
          }, 2000)
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(QQ_GROUP).then(
            function () {
              done(true)
            },
            function () {
              done(false)
            },
          )
        } else {
          var ta = null
          try {
            ta = document.createElement("textarea")
            ta.value = QQ_GROUP
            ta.style.cssText = "position:fixed;opacity:0;pointer-events:none"
            document.body.appendChild(ta)
            ta.select()
            done(document.execCommand("copy"))
          } catch (err) {
            done(false)
          } finally {
            if (ta && ta.parentNode) ta.parentNode.removeChild(ta)
          }
        }
        return
      }
      if (getSlug() === "index" && t.closest(".site-title")) {
        var title = t.closest(".site-title")
        var now = Date.now()
        _logoTaps.push(now)
        _logoTaps = _logoTaps.filter(function (x) {
          return now - x < 1500
        })
        var isOpen = _logoTaps.length >= 3
        var cls = isOpen ? "egg-logo-open" : "egg-logo-tap"
        title.classList.remove("egg-logo-tap", "egg-logo-open")
        void title.offsetWidth
        title.classList.add(cls)
        clearTimeout(title._eggTapT)
        title._eggTapT = setTimeout(function () {
          title.classList.remove(cls)
        }, 460)
        if (isOpen) {
          _logoTaps = []
          openEggDialog()
        }
      }
    })

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeEggDialog()
      else trapEggFocus(e)
    })

    document.addEventListener("nav", function () {
      _logoTaps = []
      hideToast()
      closeEggDialog()
    })
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initEasterEggs)
  } else {
    initEasterEggs()
  }
})()
