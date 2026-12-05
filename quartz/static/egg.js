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
    var _poemEl = null
    var _veilEl = null
    var _poemTm = null
    var _logoTaps = []
    var _lastBirdAt = 0
    var _buffer = ""

    // 线性矢量小鸟（Lucide bird，与首页卡片图标同风格）：用于弹窗徽章/页脚
    var BIRD_SVG =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M16 7h.01"/><path d="M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20"/>' +
      '<path d="m20 7 2 .5-2 .5"/></svg>'

    // 白羽精灵：三种形态（长飞羽 / 宽绒羽 / 窄羽）共用一份 defs 与渐变，
    // 每根羽毛只渲染一个 <use>；柔和投影用 SVG 径向渐变"软斑"预烘焙，
    // 不再用 CSS filter: drop-shadow（逐帧栅格化滤镜是性能大头）。
    // 造型：两侧羽片深浅过渡、微弯羽轴、细密羽枝，底部羽根收尖。
    var FEATHER_SPRITE =
      '<svg class="egg-feather-sprite" width="0" height="0" aria-hidden="true" focusable="false">' +
      "<defs>" +
      '<radialGradient id="egg-fsh" cx="50%" cy="50%" r="52%">' +
      '<stop offset="0" stop-color="#1f2d3d" stop-opacity="0.55"/>' +
      '<stop offset="0.7" stop-color="#1f2d3d" stop-opacity="0.2"/>' +
      '<stop offset="1" stop-color="#1f2d3d" stop-opacity="0"/>' +
      "</radialGradient>" +
      '<linearGradient id="egg-fbody" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#ffffff"/><stop offset="0.68" stop-color="#f3f7fb"/><stop offset="1" stop-color="#dbe5ee"/>' +
      "</linearGradient>" +
      '<linearGradient id="egg-fshade" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0" stop-color="#8ea3b8" stop-opacity="0"/><stop offset="1" stop-color="#8ea3b8" stop-opacity="0.3"/>' +
      "</linearGradient>" +
      '<path id="egg-fp-a" d="M18 4 C25.6 12.6 27.9 29.2 26.3 46 C24.7 62.8 21.9 81.8 18 104 C14.1 81.8 11.3 62.8 9.7 46 C8.1 29.2 10.4 12.6 18 4 Z"/>' +
      '<path id="egg-fp-b" d="M18 7 C27.6 15.2 30.6 33 28.9 49.2 C27.1 65.4 23.6 82.6 18 100 C12.4 82.6 8.9 65.4 7.1 49.2 C5.4 33 8.4 15.2 18 7 Z"/>' +
      '<path id="egg-fp-c" d="M18 3 C24.2 12 26 30 24.8 48.2 C23.5 66.4 20.7 84.4 18 106 C15.3 84.4 12.5 66.4 11.2 48.2 C10 30 11.8 12 18 3 Z"/>' +
      '<g id="egg-f-a">' +
      '<use href="#egg-fp-a" class="egg-f-shadow" fill="url(#egg-fsh)" transform="translate(1.5 2.6)"/>' +
      '<use href="#egg-fp-a" fill="url(#egg-fbody)"/>' +
      '<path d="M18 4 C25.6 12.6 27.9 29.2 26.3 46 C25.1 58.8 23.2 71.6 19.8 85.6 C22.8 71 23.6 54.4 21.8 38.4 C20.5 25.4 19.2 13.4 18 4 Z" fill="url(#egg-fshade)"/>' +
      '<path d="M18 12 C17.6 40 18.4 71 18 102" class="egg-f-shaft"/>' +
      '<g class="egg-f-barb">' +
      '<path d="M17.6 24 L10.4 15 M17.4 36 L9 27 M17.2 48 L8.6 39 M17.4 60 L9.6 51 M17.8 72 L11.8 64 M18.2 84 L14.4 77"/>' +
      '<path d="M18.4 24 L25.6 15 M18.6 36 L27 27 M18.8 48 L27.4 39 M18.6 60 L26.4 51 M18.2 72 L24.2 64 M17.8 84 L21.6 77"/>' +
      "</g></g>" +
      '<g id="egg-f-b">' +
      '<use href="#egg-fp-b" class="egg-f-shadow" fill="url(#egg-fsh)" transform="translate(1.5 2.6)"/>' +
      '<use href="#egg-fp-b" fill="url(#egg-fbody)"/>' +
      '<path d="M18 7 C27.6 15.2 30.6 33 28.9 49.2 C27.6 61.6 25.2 73.6 21.2 86.4 C24.4 71.8 25.4 55 23.4 40 C22 27 19.6 15.4 18 7 Z" fill="url(#egg-fshade)"/>' +
      '<path d="M18 15 C17.5 41 18.5 70 18 99" class="egg-f-shaft"/>' +
      '<g class="egg-f-barb">' +
      '<path d="M17.6 26 L11.2 18 M17.4 38 L9.8 30 M17.2 50 L9.4 42 M17.4 62 L10.2 54 M17.8 74 L12.4 67 M18.2 86 L15 80"/>' +
      '<path d="M18.4 26 L24.8 18 M18.6 38 L26.2 30 M18.8 50 L26.6 42 M18.6 62 L25.8 54 M18.2 74 L23.6 67 M17.8 86 L21 80"/>' +
      "</g></g>" +
      '<g id="egg-f-c">' +
      '<use href="#egg-fp-c" class="egg-f-shadow" fill="url(#egg-fsh)" transform="translate(1.5 2.6)"/>' +
      '<use href="#egg-fp-c" fill="url(#egg-fbody)"/>' +
      '<path d="M18 3 C24.2 12 26 30 24.8 48.2 C23.7 62.4 21.9 76.6 19 90.6 C21.6 75.6 22.4 57.4 20.8 41.2 C19.7 27.2 18.8 13.2 18 3 Z" fill="url(#egg-fshade)"/>' +
      '<path d="M18 10 C17.7 41 18.3 73 18 104" class="egg-f-shaft"/>' +
      '<g class="egg-f-barb">' +
      '<path d="M17.7 22 L11.4 14 M17.5 34 L10.2 26 M17.3 46 L9.8 38 M17.5 58 L10.6 50 M17.9 70 L12.6 62 M18.3 82 L15 76"/>' +
      '<path d="M18.3 22 L24.6 14 M18.5 34 L25.8 26 M18.7 46 L26.2 38 M18.5 58 L25.4 50 M18.1 70 L23.4 62 M17.7 82 L21 76"/>' +
      "</g></g>" +
      "</defs></svg>"
    var FEATHER_IDS = ["egg-f-a", "egg-f-b", "egg-f-c"]

    // 诗词池（只保留与鸟相关的诗句，中外古今，随机浮现）
    var BIRD_POEMS = [
      { t: "月出惊山鸟，时鸣春涧中。", a: "王维《鸟鸣涧》" },
      { t: "春眠不觉晓，处处闻啼鸟。", a: "孟浩然《春晓》" },
      { t: "千山鸟飞绝，万径人踪灭。", a: "柳宗元《江雪》" },
      { t: "众鸟高飞尽，孤云独去闲。", a: "李白《独坐敬亭山》" },
      { t: "江碧鸟逾白，山青花欲燃。", a: "杜甫《绝句二首》" },
      { t: "山气日夕佳，飞鸟相与还。", a: "陶渊明《饮酒·其五》" },
      { t: "鸟宿池边树，僧敲月下门。", a: "贾岛《题李凝幽居》" },
      { t: "感时花溅泪，恨别鸟惊心。", a: "杜甫《春望》" },
      { t: "两个黄鹂鸣翠柳，一行白鹭上青天。", a: "杜甫《绝句》" },
      { t: "无可奈何花落去，似曾相识燕归来。", a: "晏殊《浣溪沙》" },
      { t: "东走无复忆鲈鱼，南飞觉有安巢鸟。", a: "安巢鸟的出处" },
      { t: "希望是长着羽毛的东西，栖落在灵魂里。", a: "艾米莉·狄金森《希望》" },
      { t: "鸟翼系上了黄金，这鸟便永不能再在天上翱翔。", a: "泰戈尔《飞鸟集》" },
      { t: "你不为死亡而生，不朽的鸟儿！", a: "济慈《夜莺颂》" },
    ]
    var QQ_GROUP = "1075229021"
    var CLOSE_SVG =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>'

    function reducedMotion() {
      return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    }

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
        '<div class="egg-emblem" aria-hidden="true">' +
        BIRD_SVG +
        "</div>" +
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
        '<a class="egg-btn" href="' + getBp() + '/杂谈/01%20%E7%BD%91%E5%90%8D%E7%9A%84%E6%95%85%E4%BA%8B">网名的故事</a>' +
        '<a class="egg-btn" href="' + getBp() + '/关于">关于本站</a>' +
        "</div>" +
        "</div>"
      document.body.appendChild(d)
      _dlgEl = d
      return d
    }
    function openEggDialog() {
      var d = ensureDialog()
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
    }

    // ---- bird 彩蛋：白羽漫天 + 鸟诗浮现 ----
    // 运动模型（倾角驱动）：
    //   θ(t) = 双频正弦叠加 —— 准周期摆动，没有节拍感；
    //   θ 同时决定三件事：
    //     1) 横向滑翔 vx = glide·term·sinθ（越倾斜滑得越快）
    //     2) 下落速度趋近 term·(1 - drag·|sinθ|)（展平兜风变慢、侧立加速）
    //     3) 画面内旋转 rotate(θ)
    //   再叠加绕羽轴的伪 3D 翻面 scaleX(cosφ) 与缓慢风漂；近大远小、
    //   近实远虚。全程只写 transform/opacity，羽毛走共享精灵 <use>，
    //   无滤镜。节奏：开场 0.8s 洒一波，随后细雨式补充；退场不瞬删——
    //   加 .leaving 让图层淡出，羽毛继续飘完再移除。
    var _featherRaf = null
    var _featherKillTm = null
    function spawnFeathers() {
      var old = document.getElementById("egg-feathers")
      if (old && old.parentNode) old.parentNode.removeChild(old)
      if (_featherRaf) {
        cancelAnimationFrame(_featherRaf)
        _featherRaf = null
      }
      clearTimeout(_featherKillTm)
      _featherKillTm = null
      var W = window.innerWidth
      var H = window.innerHeight
      var layer = document.createElement("div")
      layer.id = "egg-feathers"
      layer.setAttribute("aria-hidden", "true")
      layer.innerHTML = FEATHER_SPRITE
      document.body.appendChild(layer)

      var rnd = function (min, max) {
        return min + Math.random() * (max - min)
      }
      var now0 = performance.now()
      var count = W < 720 ? 7 : 10
      var states = []
      for (var i = 0; i < count; i++) {
        var depth = Math.random() // 0 远 → 1 近
        states.push({
          el: null,
          id: FEATHER_IDS[i % FEATHER_IDS.length],
          x: rnd(0.06, 0.94) * W,
          y: rnd(-0.2, -0.04) * H,
          vy: 0,
          // 终端速度 / 尺寸 / 透明度按景深分层：近处更大、更快、更实
          term: (0.18 + depth * 0.12) * H,
          scale: 0.3 + depth * 0.32,
          alpha: 0.5 + depth * 0.35,
          glide: rnd(0.65, 1),
          drag: rnd(0.3, 0.46),
          // 倾角：主摆 30°~55°（周期 2~3.5s）+ 高频小幅扰动
          a1: rnd(0.55, 0.95),
          w1: rnd(1.8, 3.1),
          p1: rnd(0, Math.PI * 2),
          a2: rnd(0.12, 0.3),
          w2: rnd(3.8, 6.2),
          p2: rnd(0, Math.PI * 2),
          // 绕羽轴翻面 + 缓慢风漂
          fw: rnd(0.8, 1.7),
          fp: rnd(0, Math.PI * 2),
          dw: rnd(0.25, 0.6),
          dp: rnd(0, Math.PI * 2),
          da: rnd(8, 26),
          // 开场一波集中在 0.8s 内，其余 1.2~3.8s 陆续补入
          t0: now0 + (i < Math.round(count * 0.55) ? rnd(0, 800) : rnd(1200, 3800)),
          lastA: -1,
        })
      }

      var last = performance.now()
      var step = function (now) {
        var dt = Math.min(0.05, (now - last) / 1000)
        last = now
        var leaving = layer.classList.contains("leaving")
        var alive = 0
        for (var i = 0; i < states.length; i++) {
          var s = states[i]
          // 懒创建：到点才建节点，避免一批 SVG 同时入场；
          // 退场淡出期间不再补充新羽毛，让画面自然收尾
          if (!s.el) {
            if (leaving) continue
            if (now < s.t0) {
              alive++
              continue
            }
            s.el = document.createElement("span")
            s.el.className = "egg-feather"
            s.el.innerHTML =
              '<svg viewBox="0 0 36 116" aria-hidden="true"><use href="#' + s.id + '"/></svg>'
            layer.appendChild(s.el)
          }
          if (!s.el.isConnected) continue
          var t = (now - s.t0) / 1000
          // 倾角：双频正弦叠加（准周期），sinθ 驱动滑翔、兜风与旋转
          var theta = s.a1 * Math.sin(s.w1 * t + s.p1) + s.a2 * Math.sin(s.w2 * t + s.p2)
          var sinT = Math.sin(theta)
          // 垂直：展平兜风变慢、侧立加速；平滑趋近目标，形成"一顿一飘"
          var vTarget = s.term * (1 - s.drag * Math.abs(sinT))
          s.vy += (vTarget - s.vy) * Math.min(1, dt * 3)
          s.y += s.vy * dt
          // 横向：倾斜滑翔 + 缓慢风漂；贴近左右边缘时软回推
          var vx = s.glide * s.term * sinT + s.da * Math.sin(s.dw * t + s.dp)
          if (s.x < W * 0.07) vx += (W * 0.07 - s.x) * 1.5
          else if (s.x > W * 0.93) vx -= (s.x - W * 0.93) * 1.5
          s.x += vx * dt
          // 伪 3D 翻面：绕羽轴翻转，保留最小宽度避免完全消失
          var flip = Math.cos(s.fw * t + s.fp)
          var sx = (flip < 0 ? -1 : 1) * Math.max(0.12, Math.abs(flip))
          // 透明度：入场渐显、侧立略透、接近底部渐隐；变化极小则跳过写样式
          var alpha = s.alpha * Math.min(1, t / 0.5) * (0.76 + 0.24 * Math.abs(sx))
          if (s.y > H - 170) alpha *= Math.max(0, Math.min(1, (H * 1.05 - s.y) / 190))
          if (Math.abs(alpha - s.lastA) > 0.004) {
            s.el.style.opacity = alpha.toFixed(3)
            s.lastA = alpha
          }
          s.el.style.transform =
            "translate3d(" +
            s.x.toFixed(1) +
            "px," +
            s.y.toFixed(1) +
            "px,0) rotate(" +
            (theta * 57.2958).toFixed(1) +
            "deg) scale(" +
            s.scale.toFixed(3) +
            ") scaleX(" +
            sx.toFixed(3) +
            ")"
          if (s.y < H * 1.05) alive++
        }
        if (alive > 0) {
          _featherRaf = requestAnimationFrame(step)
        } else {
          _featherRaf = null
          clearTimeout(_featherKillTm)
          _featherKillTm = null
          if (layer.isConnected && layer.parentNode) layer.parentNode.removeChild(layer)
        }
      }
      _featherRaf = requestAnimationFrame(step)
    }
    function ensurePoem() {
      if (_poemEl && _poemEl.isConnected) return _poemEl
      var p = document.createElement("div")
      p.id = "egg-poem"
      p.setAttribute("aria-hidden", "true")
      document.body.appendChild(p)
      _poemEl = p
      return p
    }
    // 背景幕：彩蛋期间压暗并模糊页面（搜索无结果、候选列表等杂讯），
    // 让诗句与白羽成为唯一焦点；z-index 位于羽毛/诗句之下、搜索之上。
    function ensureVeil() {
      if (_veilEl && _veilEl.isConnected) return _veilEl
      var v = document.createElement("div")
      v.id = "egg-veil"
      v.setAttribute("aria-hidden", "true")
      document.body.appendChild(v)
      _veilEl = v
      return v
    }
    function eggPoemEffect() {
      var now = Date.now()
      if (now - _lastBirdAt < 12000) return
      _lastBirdAt = now

      var poem = BIRD_POEMS[Math.floor(Math.random() * BIRD_POEMS.length)]
      var p = ensurePoem()
      // 按句读拆行：五言/七言每句单独一行（五言五行、七言七字），
      // 自动排版成"词牌卡"样式，而非按屏幕宽度随意折行
      var clauses = poem.t.match(/[^，。、；]+[，。]?/g) || [poem.t]
      var html = ""
      for (var i = 0; i < clauses.length; i++) {
        var line = clauses[i].replace(/^\s+|\s+$/g, "")
        if (line) html += '<div class="egg-poem-line">' + line + "</div>"
      }
      p.innerHTML =
        '<div class="egg-poem-box">' +
        html +
        '</div><div class="egg-poem-src">—— ' +
        poem.a +
        "</div>"
      p.classList.remove("show")
      void p.offsetWidth
      p.classList.add("show")
      // 背景幕同步淡入，遮住搜索浮层/页面杂讯
      var v = ensureVeil()
      v.classList.remove("show")
      void v.offsetWidth
      v.classList.add("show")

      // 减少动效偏好：只显示诗句，不飘羽毛
      if (!reducedMotion()) {
        spawnFeathers()
      }
      clearTimeout(_poemTm)
      _poemTm = setTimeout(function () {
        hidePoem()
      }, 7000)
    }

    // 主动清除诗句与羽毛（点空白处/SPA 切页/到点自动）
    // 退场不瞬删：羽毛层加 .leaving 整体淡出、羽毛继续飘，之后再移除；
    // 与搜索浮层关闭同帧触发时，视觉上自然"跟着浮层一起走"。
    function killFeathers() {
      var fe = document.getElementById("egg-feathers")
      if (!fe || fe.classList.contains("leaving")) return
      fe.classList.add("leaving")
      clearTimeout(_featherKillTm)
      _featherKillTm = setTimeout(function () {
        _featherKillTm = null
        if (_featherRaf) {
          cancelAnimationFrame(_featherRaf)
          _featherRaf = null
        }
        if (fe.parentNode) fe.parentNode.removeChild(fe)
      }, 460)
    }
    function hidePoem() {
      clearTimeout(_poemTm)
      var p = _poemEl
      _poemEl = null
      if (p && p.isConnected) {
        p.classList.remove("show")
        setTimeout(function () {
          if (p.parentNode) p.parentNode.removeChild(p)
        }, 520)
      }
      var v = _veilEl
      _veilEl = null
      if (v && v.isConnected) {
        v.classList.remove("show")
        setTimeout(function () {
          if (v.parentNode) v.parentNode.removeChild(v)
        }, 520)
      }
    }

    // 捕获阶段 pointerdown：诗句/羽毛展示期间任何按下都清场。
    // 捕获在最前端执行，即使浮层/插件调用了 stopPropagation 也拦不住。
    document.addEventListener(
      "pointerdown",
      function () {
        if (_poemEl && _poemEl.isConnected) hidePoem()
        if (document.getElementById("egg-feathers")) killFeathers()
      },
      true,
    )

    document.addEventListener("click", function (e) {
      var t = e.target
      if (!t || !t.closest) return
      // 弹窗内外层点击关闭
      if (t.closest("[data-egg-close]")) {
        closeEggDialog()
        hideToast()
        return
      }
      // 复制群号
      var copyBtn = t.closest("[data-egg-copy]")
      if (copyBtn) {
        copyBtn.textContent = "已复制"
        setTimeout(function () {
          copyBtn.textContent = "复制群号"
        }, 2000)
        var done = function () {
          toast("已复制，去 QQ 搜索 " + QQ_GROUP + " 加入秘密基地")
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(QQ_GROUP).then(done, done)
        } else {
          try {
            var ta = document.createElement("textarea")
            ta.value = QQ_GROUP
            ta.style.cssText = "position:fixed;opacity:0;pointer-events:none"
            document.body.appendChild(ta)
            ta.select()
            document.execCommand("copy")
            document.body.removeChild(ta)
            done()
          } catch (err) {
            done()
          }
        }
        return
      }
      // 首页标题三连击：前两下轻抖反馈，第三下（开启隐藏入口）换成
      // 安静的"吸入回弹"，弹窗立即出现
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

    // 搜索框输入监听（capture：输入事件不会冒泡到 document）
    document.addEventListener(
      "input",
      function (e) {
        var t = e.target
        if (!t || !t.classList || !t.classList.contains("search-bar")) return
        var v = t.value || ""
        var prev = parseInt(t.getAttribute("data-egg-prev") || "0", 10) || 0
        t.setAttribute("data-egg-prev", String(v.length))
        if (v.length < prev) {
          _buffer = ""
          return
        }
        _buffer = (_buffer + v.slice(prev)).toLowerCase()
        if (_buffer.length > 10) _buffer = _buffer.slice(-10)
        if (_buffer.slice(-4) === "bird") {
          _buffer = ""
          eggPoemEffect()
        }
      },
      true,
    )
    // 重新聚焦搜索框时重置缓冲，避免上次残留拼出 bird
    document.addEventListener(
      "focusin",
      function (e) {
        if (e.target && e.target.classList && e.target.classList.contains("search-bar")) {
          _buffer = ""
        }
      },
      true,
    )

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeEggDialog()
        // Esc 也会被搜索插件用来退出搜索：同步收掉诗词/羽毛
        hidePoem()
        killFeathers()
      }
    })

    // 监控搜索浮层关闭（任何途径：Esc/按钮切换/失焦/换页）→ 立即收掉彩蛋
    var _searchObs = []
    function watchSearchClose() {
      for (var i = 0; i < _searchObs.length; i++) {
        try {
          _searchObs[i].disconnect()
        } catch (e) {}
      }
      _searchObs = []
      document.querySelectorAll(".search-container").forEach(function (c) {
        var ob = new MutationObserver(function () {
          if (!c.classList.contains("active")) {
            hidePoem()
            killFeathers()
          }
        })
        ob.observe(c, { attributes: true, attributeFilter: ["class"] })
        _searchObs.push(ob)
      })
    }
    watchSearchClose()

    // SPA 换页：清理现场（body 会整体替换，旧节点自动消失）
    document.addEventListener("nav", function () {
      _buffer = ""
      _logoTaps = []
      hideToast()
      closeEggDialog()
      hidePoem()
      killFeathers()
      // body 被整体替换，需重新挂搜索关闭监控
      watchSearchClose()
    })
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initEasterEggs)
  } else {
    initEasterEggs()
  }
})()
