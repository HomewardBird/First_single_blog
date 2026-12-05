;(function () {
  // ====================================================================
  //  Constants & Keys
  // ====================================================================
  var FONT_SIZE_KEY = "fontSize"
  var FONT_FAMILY_KEY = "fontFamily"
  var FONT_CACHE_NAME = "homewardbird-fonts-v1"
  var BG_KEY = "bgColor"
  var BG_KEY_HOME = "bgColorHome"
  var BG_KEY_CONTENT = "bgColorContent"
  var FONT_COLOR_KEY = "fontColor"
  var LOCK_KEY = "bgLocked"
  var RECENT_QUOTES_KEY = "homewardbird-recent-quotes"
  var RECENT_QUOTES_LIMIT = 5

  // Handler dedup set
  var _handlerSet = new WeakSet()
  var deferredPwaInstall = null

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault()
    deferredPwaInstall = event
    syncPwaInstallButton()
  })
  window.addEventListener("appinstalled", function () {
    deferredPwaInstall = null
    syncPwaInstallButton()
    showPwaInstallMessage("已安装到桌面。")
  })

  // ====================================================================
  //  Base path
  // ====================================================================
  var _bp = ""
  function getBp() {
    if (!_bp) {
      var b = document.body
      _bp = (b && b.getAttribute("data-basepath")) || ""
    }
    return _bp
  }

  // ====================================================================
  //  Music Player
  // ====================================================================
  var tracks = [
    "chill-01-nostalgia.mp3",
    "chill-02-fish-step.mp3",
    "chill-03-newings.mp3",
    "chill-04-second-hand.mp3",
    "chill-05-childream.mp3",
    "chill-06-spoon.mp3",
    "chill-07-small-talk.mp3",
    "chill-08-yoriai.mp3",
    "chill-09-memory.mp3",
    "chill-10-still-air.mp3",
    "chill-11-recollections.mp3",
    "chill-12-petals.mp3",
    "chill-13-far-but-near.mp3",
    "chill-14-indigo.mp3",
    "chill-15-timeless.mp3",
    "chill-16-aqua-room.mp3",
    "chill-17-without-you.mp3",
    "chill-18-chilloutmode.mp3",
    "chill-19-di-bawah-laut.mp3",
    "chill-20-inmyquietcinema.mp3",
    "chill-21-melonsoda.mp3",
    "chill-22-petrichor.mp3",
    "chill-23-reverieofsatone.mp3",
    "chill-24-silentnoelnight.mp3",
    "chill-25-tangerine.mp3",
    "chill-26-to-my-friend.mp3",
  ]
  var cur = 0
  var audio = new Audio()
  audio.preload = "metadata"
  audio.loop = false
  audio.playbackRate = 1.0

  // ---- 浏览器缓存（Cache API）：只缓存实际播放的曲目 + 下一首，不做全量预载（会吃光带宽拖慢页面） ----
  var _cacheName = "blog-music-v1"
  var _objUrls = {} // 曲目索引 -> blob URL

  function cacheSupported() {
    return typeof window !== "undefined" && "caches" in window && !!window.isSecureContext
  }
  function trackUrl(i) {
    return getBp() + "/static/" + tracks[i]
  }

  // 从缓存取曲目（blob URL），未命中则回退网络地址
  function getTrackSrc(i, cb) {
    var u = trackUrl(i)
    if (!cacheSupported()) {
      cb(u)
      return
    }
    if (_objUrls[i]) {
      cb(_objUrls[i])
      return
    }
    caches
      .open(_cacheName)
      .then(function (cache) {
        return cache.match(u)
      })
      .then(function (res) {
        if (!res) {
          cb(u)
          return
        }
        return res.blob().then(function (blob) {
          try {
            var obj = URL.createObjectURL(blob)
            if (_objUrls[i]) URL.revokeObjectURL(_objUrls[i])
            _objUrls[i] = obj
            cb(obj)
          } catch (e) {
            cb(u)
          }
        })
      })
      .catch(function () {
        cb(u)
      })
  }

  // 后台缓存一首曲目（已缓存则跳过），并修剪旧曲目防止缓存无限膨胀。
  // 注意：cacheTrack(当前曲) 与 cacheTrack(下一首) 可能并发调用，
  // 共享 __recent 元数据 + 跨删除会互相覆盖，必须串行化。
  var _cacheQ = Promise.resolve()
  var _recentMax = 6
  function pruneMusicCache(keep, cache) {
    var META = "__recent"
    return cache
      .match(META)
      .then(function (r) {
        if (!r) return []
        return r.json()
      })
      .catch(function () {
        return []
      })
      .then(function (recent) {
        recent = recent.filter(function (x) {
          return x !== keep
        })
        recent.unshift(keep)
        if (recent.length > _recentMax) recent.length = _recentMax
        var stale = []
        for (var i = 0; i < tracks.length; i++) {
          if (i !== keep && recent.indexOf(i) === -1) {
            stale.push(i)
          }
        }
        return Promise.all(
          stale.map(function (i) {
            if (_objUrls[i]) {
              URL.revokeObjectURL(_objUrls[i])
              delete _objUrls[i]
            }
            return cache.delete(trackUrl(i)).catch(function () {})
          }),
        ).then(function () {
          return cache.put(
            META,
            new Response(JSON.stringify(recent), {
              headers: { "Content-Type": "application/json" },
            }),
          )
        })
      })
  }
  function cacheTrack(i) {
    _cacheQ = _cacheQ
      .catch(function () {})
      .then(function () {
        return doCacheTrack(i)
      })
    return _cacheQ
  }
  function doCacheTrack(i) {
    if (!cacheSupported()) return Promise.resolve(false)
    var u = trackUrl(i)
    return caches
      .open(_cacheName)
      .then(function (cache) {
        return cache.match(u).then(function (res) {
          var put = res
            ? Promise.resolve(true)
            : fetch(u).then(function (r) {
                if (!r.ok) throw Error("http " + r.status)
                return cache.put(u, r).then(function () {
                  return true
                })
              })
          return put
            .then(function () {
              return pruneMusicCache(i, cache)
            })
            .catch(function () {
              return false
            })
        })
      })
      .catch(function () {
        return false
      })
  }

  // 仅在浏览器空闲时预取下一首；慢速网络 / 省流模式下跳过，
  // 避免整首下载抢占带宽、拖慢页面图片与文章加载
  function prefetchNextTrack() {
    if (!cacheSupported()) return
    try {
      var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection
      if (
        conn &&
        (conn.saveData || conn.effectiveType === "slow-2g" || conn.effectiveType === "2g")
      )
        return
    } catch (e) {}
    var rq =
      window.requestIdleCallback ||
      function (fn) {
        return setTimeout(fn, 4000)
      }
    rq(
      function () {
        cacheTrack((cur + 1) % tracks.length)
      },
      { timeout: 6000 },
    )
  }

  function loadTrack(i, cb) {
    var want = ((i % tracks.length) + tracks.length) % tracks.length
    cur = want
    getTrackSrc(want, function (src) {
      if (want !== cur) return // 期间用户已切歌，丢弃过期结果
      audio.src = src
      audio.load()
      if (cb) cb() // 确保 src 设置完成后才 play，避免播放失败
    })
    // 提前缓存下一首，切歌时可直接用 blob（空闲时进行，避免抢带宽）
    prefetchNextTrack()
  }

  // 播放看门狗：发出播放请求后长时间无进展（网络卡住）则自动跳过。
  // 大文件 + 弱网下 6 秒远远不够（可能还在缓冲），给足 20 秒并区分提示。
  var _watchdog = null
  function clearWatchdog() {
    if (_watchdog) {
      clearTimeout(_watchdog)
      _watchdog = null
    }
  }
  function armWatchdog() {
    clearWatchdog()
    _watchdog = setTimeout(function () {
      if (audio.paused || audio.ended) return
      if (audio.readyState >= 2) return
      var waited = 20000
      var buf = audio.buffered
      var hasProgress = buf && buf.length > 0 && buf.end(buf.length - 1) > 0.5
      if (hasProgress) {
        // 有实际下载进度，再给 20 秒（大文件弱网首载就是慢）
        _showToast("音乐加载中，网络较慢请稍候…")
        _watchdog = setTimeout(function () {
          if (audio.paused || audio.ended) return
          if (audio.readyState >= 2) return
          _showToast("音频加载超时，已跳过")
          loadTrack(cur + 1, safePlay)
          _notify()
        }, waited)
        return
      }
      _showToast("音频加载超时，已跳过")
      loadTrack(cur + 1, safePlay)
      _notify()
    }, 6000)
  }
  function safePlay() {
    armWatchdog()
    audio.play().catch(function () {
      // play() 在缓冲不足时会 reject（AbortError），不是真失败，
      // 交给看门狗继续等待缓冲，避免误报"播放失败"
      if (audio.readyState < 2) return
      clearWatchdog()
      _showToast("播放失败")
    })
  }
  audio.addEventListener("playing", clearWatchdog)
  audio.addEventListener("canplay", clearWatchdog)
  audio.addEventListener("ended", clearWatchdog)
  audio.addEventListener("pause", clearWatchdog)

  var _toastTimer = null
  function createToast(text, link, dur, cls) {
    dur = dur || 2000
    cls = cls || "music-toast"
    var old = document.querySelector("." + cls)
    if (old) old.remove()
    if (_toastTimer) {
      clearTimeout(_toastTimer)
      _toastTimer = null
    }
    var t = document.createElement("div")
    t.className = cls
    var base =
      "position:fixed;bottom:calc(6rem + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);z-index:10050;background:rgba(255,255,255,0.85);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,0.3);border-radius:14px;padding:0.85rem 1.5rem;font-size:0.92rem;color:var(--dark);opacity:0;transition:opacity 0.4s ease;pointer-events:none;box-shadow:0 8px 32px rgba(0,0,0,0.12)"
    t.style.cssText = base
    if (link) {
      t.innerHTML =
        '<a href="' +
        link +
        '" style="color:var(--secondary);font-weight:600;text-decoration:none">' +
        text +
        "</a>"
    } else {
      t.textContent = text
    }
    document.body.appendChild(t)
    requestAnimationFrame(function () {
      t.style.opacity = "1"
    })
    _toastTimer = setTimeout(function () {
      t.style.opacity = "0"
      _toastTimer = setTimeout(function () {
        if (t.parentNode) t.remove()
      }, 400)
    }, dur)
  }

  function _showToast(msg) {
    createToast(msg)
  }

  audio.addEventListener("ended", function () {
    loadTrack(cur + 1, safePlay)
  })
  audio.addEventListener("error", function () {
    clearWatchdog()
    loadTrack(cur + 1, safePlay)
    _showToast("音频加载失败，跳过")
  })

  var _cbs = []
  function _notify() {
    var st = {
      playing: !audio.paused,
      track: tracks[cur]
        .split("/")
        .pop()
        .replace(/\.[^.]+$/, ""),
    }
    _cbs.forEach(function (fn) {
      fn(st)
    })
  }

  // 播放状态以真实事件为准：自动切歌时 ended 会先触发 pause，
  // 但随即会播下一首，此时不要闪回“播放”图标。
  audio.addEventListener("play", _notify)
  audio.addEventListener("pause", function () {
    if (audio.ended) return
    _notify()
  })

  window.__music = {
    toggle: function () {
      if (!audio.src || audio.src === location.href) {
        loadTrack(0, safePlay)
      } else if (audio.paused) {
        safePlay()
      } else {
        audio.pause()
      }
      cacheTrack(cur)
      _notify()
    },
    next: function () {
      loadTrack(cur + 1, safePlay)
      _notify()
    },
    prev: function () {
      loadTrack(cur - 1 + tracks.length, safePlay)
      _notify()
    },
    onChange: function (fn) {
      _cbs.push(fn)
    },
    getState: function () {
      return {
        playing: !audio.paused,
        track: tracks[cur]
          .split("/")
          .pop()
          .replace(/\.[^.]+$/, ""),
      }
    },
    setVolume: function (v) {
      audio.volume = v
      localStorage.setItem("musicVolume", v)
    },
    getVolume: function () {
      return audio.volume
    },
    toggleLoop: function () {
      audio.loop = !audio.loop
      localStorage.setItem("musicLoop", audio.loop ? "1" : "0")
      return audio.loop
    },
    getLoop: function () {
      return audio.loop
    },
  }

  // ====================================================================
  //  引言：按访客本地日期筛选候选，逐句等概率抽取，并避开最近 5 条
  //  - 节日/节气句仅在命中日期出现；其余候选为当季句与通用句
  //  - quotes.json 里无 tags = 通用；标签取值见该文件
  // ====================================================================
  // 农历数据表（1900-2100）：低 4 位闰月，位 4-15 为各月大小，
  // 位 16 为闰月大小；公开的常用农历数据表
  var LUNAR_INFO = [
    19416, 19168, 42352, 21717, 53856, 55632, 91476, 22176, 39632, 21970,
    19168, 42422, 42192, 53840, 119381, 46400, 54944, 44450, 38320, 84343,
    18800, 42160, 46261, 27216, 27968, 109396, 11104, 38256, 21234, 18800,
    25958, 54432, 59984, 28309, 23248, 11104, 100067, 37600, 116951, 51536,
    54432, 120998, 46416, 22176, 107956, 9680, 37584, 53938, 43344, 46423,
    27808, 46416, 86869, 19872, 42416, 83315, 21168, 43432, 59728, 27296,
    44710, 43856, 19296, 43748, 42352, 21088, 62051, 55632, 23383, 22176,
    38608, 19925, 19152, 42192, 54484, 53840, 54616, 46400, 46752, 103846,
    38320, 18864, 43380, 42160, 45690, 27216, 27968, 44870, 43872, 38256,
    19189, 18800, 25776, 29859, 59984, 27480, 23232, 43872, 38613, 37600,
    51552, 55636, 54432, 55888, 30034, 22176, 43959, 9680, 37584, 51893,
    43344, 46240, 47780, 44368, 21977, 19360, 42416, 86390, 21168, 43312,
    31060, 27296, 44368, 23378, 19296, 42726, 42208, 53856, 60005, 54576,
    23200, 30371, 38608, 19195, 19152, 42192, 118966, 53840, 54560, 56645,
    46496, 22224, 21938, 18864, 42359, 42160, 43600, 111189, 27936, 44448,
    84835, 37744, 18936, 18800, 25776, 92326, 59984, 27424, 108228, 43744,
    37600, 53987, 51552, 54615, 54432, 55888, 23893, 22176, 42704, 21972,
    21200, 43448, 43344, 46240, 46758, 44368, 21920, 43940, 42416, 21168,
    45683, 26928, 29495, 27296, 44368, 84821, 19296, 42352, 21732, 53600,
    59752, 54560, 55968, 92838, 22224, 19168, 43476, 42192, 53584, 62034,
    54560,
  ]
  function lunarLeapMonth(y) {
    return LUNAR_INFO[y - 1900] & 0xf
  }
  function lunarLeapDays(y) {
    if (!lunarLeapMonth(y)) return 0
    return LUNAR_INFO[y - 1900] & 0x10000 ? 30 : 29
  }
  function lunarMonthDays(y, m) {
    return LUNAR_INFO[y - 1900] & (0x10000 >> m) ? 30 : 29
  }
  function lunarYearDays(y) {
    var sum = 348
    for (var i = 0x8000; i > 0x8; i >>= 1) sum += LUNAR_INFO[y - 1900] & i ? 1 : 0
    return sum + lunarLeapDays(y)
  }
  function solarToLunar(y, m, d) {
    var offset = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(1900, 0, 31)) / 86400000)
    var i,
      temp = 0
    for (i = 1900; i < 2101 && offset > 0; i++) {
      temp = lunarYearDays(i)
      offset -= temp
    }
    if (offset < 0) {
      offset += temp
      i--
    }
    var year = i
    var leap = lunarLeapMonth(i)
    var isLeap = false
    for (i = 1; i < 13 && offset > 0; i++) {
      if (leap > 0 && i === leap + 1 && !isLeap) {
        --i
        isLeap = true
        temp = lunarLeapDays(year)
      } else {
        temp = lunarMonthDays(year, i)
      }
      if (isLeap && i === leap + 1) isLeap = false
      offset -= temp
    }
    if (offset === 0 && leap > 0 && i === leap + 1) {
      if (isLeap) {
        isLeap = false
      } else {
        isLeap = true
        --i
      }
    }
    if (offset < 0) {
      offset += temp
      --i
    }
    return { y: year, m: i, d: offset + 1, leap: isLeap }
  }
  // 公历节日窗口（含首尾）
  var SOLAR_HOLIDAYS = [
    { key: "holiday:new-year", from: [1, 1], to: [1, 1] },
    { key: "holiday:labour", from: [5, 1], to: [5, 1] },
    { key: "holiday:national-day", from: [10, 1], to: [10, 1] },
  ]
  // 二十四节气近似日期（逐年最多相差一天，列出可能日期即可）
  var SOLAR_TERMS = {
    "term:小寒": [
      [1, 5],
      [1, 6],
    ],
    "term:大寒": [
      [1, 20],
      [1, 21],
    ],
    "term:立春": [
      [2, 3],
      [2, 4],
      [2, 5],
    ],
    "term:雨水": [
      [2, 18],
      [2, 19],
      [2, 20],
    ],
    "term:惊蛰": [
      [3, 5],
      [3, 6],
    ],
    "term:春分": [
      [3, 20],
      [3, 21],
    ],
    "term:清明": [
      [4, 4],
      [4, 5],
    ],
    "term:谷雨": [
      [4, 19],
      [4, 20],
      [4, 21],
    ],
    "term:立夏": [
      [5, 5],
      [5, 6],
    ],
    "term:小满": [
      [5, 20],
      [5, 21],
      [5, 22],
    ],
    "term:芒种": [
      [6, 5],
      [6, 6],
    ],
    "term:夏至": [
      [6, 21],
      [6, 22],
    ],
    "term:小暑": [
      [7, 6],
      [7, 7],
      [7, 8],
    ],
    "term:大暑": [
      [7, 22],
      [7, 23],
      [7, 24],
    ],
    "term:立秋": [
      [8, 7],
      [8, 8],
    ],
    "term:处暑": [
      [8, 22],
      [8, 23],
      [8, 24],
    ],
    "term:白露": [
      [9, 7],
      [9, 8],
    ],
    "term:秋分": [
      [9, 22],
      [9, 23],
      [9, 24],
    ],
    "term:寒露": [
      [10, 8],
      [10, 9],
    ],
    "term:霜降": [
      [10, 23],
      [10, 24],
    ],
    "term:立冬": [
      [11, 7],
      [11, 8],
    ],
    "term:小雪": [
      [11, 22],
      [11, 23],
    ],
    "term:大雪": [
      [12, 6],
      [12, 7],
      [12, 8],
    ],
    "term:冬至": [
      [12, 21],
      [12, 22],
      [12, 23],
    ],
  }
  // 农历节日（春节含初一至初三；除夕 = 正月初一前一天）
  var LUNAR_HOLIDAYS = [
    { key: "holiday:spring-festival", m: 1, d: 1, span: 3 },
    { key: "holiday:lantern", m: 1, d: 15 },
    { key: "holiday:dragon-boat", m: 5, d: 5 },
    { key: "holiday:qixi", m: 7, d: 7 },
    { key: "holiday:mid-autumn", m: 8, d: 15 },
    { key: "holiday:double-ninth", m: 9, d: 9 },
    { key: "holiday:laba", m: 12, d: 8 },
  ]
  function activeOccasions(date) {
    var y = date.getFullYear(),
      m = date.getMonth() + 1,
      d = date.getDate()
    var keys = []
    for (var i = 0; i < SOLAR_HOLIDAYS.length; i++) {
      var h = SOLAR_HOLIDAYS[i]
      var afterFrom = m > h.from[0] || (m === h.from[0] && d >= h.from[1])
      var beforeTo = m < h.to[0] || (m === h.to[0] && d <= h.to[1])
      if (afterFrom && beforeTo) keys.push(h.key)
    }
    for (var term in SOLAR_TERMS) {
      var days = SOLAR_TERMS[term]
      for (var j = 0; j < days.length; j++) {
        if (days[j][0] === m && days[j][1] === d) {
          keys.push(term)
          break
        }
      }
    }
    var lunar = solarToLunar(y, m, d)
    if (!lunar.leap) {
      for (var k = 0; k < LUNAR_HOLIDAYS.length; k++) {
        var lh = LUNAR_HOLIDAYS[k]
        if (lunar.m === lh.m && lunar.d >= lh.d && lunar.d < lh.d + (lh.span || 1)) {
          keys.push(lh.key)
          break
        }
      }
    }
    // 除夕：次日为农历正月初一
    var tomorrow = new Date(y, m - 1, d + 1)
    var nl = solarToLunar(tomorrow.getFullYear(), tomorrow.getMonth() + 1, tomorrow.getDate())
    if (nl.m === 1 && nl.d === 1 && !nl.leap) keys.push("holiday:new-year-eve")
    return keys
  }
  function pickFromPool(pool, rand) {
    return pool[Math.floor(rand() * pool.length)]
  }
  function pickQuote(qs, date, rand, recentlyShown) {
    if (!qs || !qs.length) return null
    date = date || currentDate()
    rand = rand || Math.random
    var season = seasonNow(date)
    var occasions = activeOccasions(date)
    var occasionPool = [],
      seasonPool = [],
      generalPool = []
    for (var i = 0; i < qs.length; i++) {
      var q = qs[i]
      var tags = q.tags || []
      if (!tags.length) {
        generalPool.push(q)
        continue
      }
      var hitOccasion = false
      var hasOccasionTag = false
      for (var j = 0; j < tags.length; j++) {
        if (tags[j].indexOf("holiday:") === 0 || tags[j].indexOf("term:") === 0) {
          hasOccasionTag = true
          if (occasions.indexOf(tags[j]) !== -1) hitOccasion = true
        }
      }
      if (hitOccasion) occasionPool.push(q)
      else if (!hasOccasionTag && tags.indexOf(season) !== -1) seasonPool.push(q)
    }
    var eligiblePool = occasionPool.concat(seasonPool, generalPool)
    if (!eligiblePool.length) eligiblePool = qs
    if (recentlyShown && recentlyShown.length) {
      var unseenPool = eligiblePool.filter(function (q) {
        return recentlyShown.indexOf(q.text) === -1
      })
      if (unseenPool.length) eligiblePool = unseenPool
    }
    return pickFromPool(eligiblePool, rand)
  }
  function getRecentQuoteTexts() {
    var saved = localStorage.getItem(RECENT_QUOTES_KEY)
    if (!saved) return []
    var texts
    try {
      texts = JSON.parse(saved)
    } catch (error) {
      console.warn("Invalid recent quote history; clearing it.", error)
      localStorage.removeItem(RECENT_QUOTES_KEY)
      return []
    }
    if (
      !Array.isArray(texts) ||
      texts.some(function (text) {
        return typeof text !== "string"
      })
    ) {
      console.warn("Invalid recent quote history; clearing it.")
      localStorage.removeItem(RECENT_QUOTES_KEY)
      return []
    }
    return texts.slice(-RECENT_QUOTES_LIMIT)
  }
  function pickDailyQuote(qs, rand) {
    var recent = getRecentQuoteTexts()
    var quote = pickQuote(qs, undefined, rand, recent)
    if (!quote) return null
    recent.push(quote.text)
    localStorage.setItem(RECENT_QUOTES_KEY, JSON.stringify(recent.slice(-RECENT_QUOTES_LIMIT)))
    return quote
  }
  // 单测/调试接口
  window.__quoteApi = {
    pickQuote: pickQuote,
    pickDailyQuote: pickDailyQuote,
    activeOccasions: activeOccasions,
    seasonNow: seasonNow,
    solarToLunar: solarToLunar,
  }

  var _quotesCache = null
  var _quoteFetching = false
  function loadDailyQuote() {
    var el = document.getElementById("random-quote")
    if (!el) return
    if (_quotesCache) {
      var cq = pickDailyQuote(_quotesCache)
      if (cq) {
        el.textContent = "「 " + (cq.text || "") + " 」"
        el.title = cq.source || ""
      }
      return
    }
    if (_quoteFetching) return
    _quoteFetching = true
    try {
      var ctrl = new AbortController()
      var tm = setTimeout(function () {
        ctrl.abort()
      }, 5000)
      fetch(getBp() + "/quotes.json", { signal: ctrl.signal })
        .then(function (r) {
          if (!r.ok) throw Error()
          return r.json()
        })
        .then(function (qs) {
          clearTimeout(tm)
          _quotesCache = qs
          var q = pickDailyQuote(qs)
          if (!q) throw Error()
          el.textContent = "「 " + (q.text || "") + " 」"
          el.title = q.source || ""
        })
        .catch(function () {
          el.textContent = "「 欢迎你的到来 」"
        })
        .finally(function () {
          _quoteFetching = false
        })
    } catch (e) {
      el.textContent = "「 欢迎你的到来 」"
      _quoteFetching = false
    }
  }

  function syncMusicUI() {
    if (!window.__music) return
    var vs = document.querySelector(".hb-vol-slider")
    if (vs) vs.value = audio.volume.toString()
    var vl = document.querySelector(".hb-vol-label")
    if (vl) vl.textContent = audio.volume.toFixed(2)
    var lb = document.querySelector(".hb-loop-btn")
    if (lb) {
      lb.textContent = audio.loop ? "🔂" : "🔁"
      lb.classList.toggle("active", audio.loop)
    }
  }

  // ====================================================================
  //  Reading progress save / restore
  // ====================================================================
  function getSlug() {
    return window.location.pathname.replace(/^\/|\/$/g, "") || "index"
  }

  // 正文图片懒加载：文章切换时只拉视口内的图，大幅加快跳转
  function lazyLoadImages() {
    document.querySelectorAll(".page article img:not([loading])").forEach(function (img) {
      img.setAttribute("loading", "lazy")
      img.setAttribute("decoding", "async")
    })
  }

  // 壁纸 Blur-up：高清背景图加载完成后淡入并隐藏模糊占位
  function setupBgBlurUp() {
    document.querySelectorAll(".bg-layer").forEach(function (layer) {
      var full = layer.querySelector(".bg-full")
      var thumb = layer.querySelector(".bg-thumb")
      if (!full || full.classList.contains("loaded")) return
      var onLoad = function () {
        full.classList.add("loaded")
        if (thumb) thumb.style.opacity = "0"
      }
      if (full.complete && full.naturalWidth > 0) onLoad()
      else full.addEventListener("load", onLoad)
    })
  }

  document.addEventListener("nav", function () {
    lazyLoadImages()
    setupBgBlurUp()
    injectHomeLink()
    injectMobileNavMenu()
    hideNavItem("个人博客")
    // SPA 导航会 micromorph 整个 <body>，重建被清掉的回到顶部按钮
    initBackToTop()
    // explorer 树可能晚于 nav 渲染，延迟重试
    setTimeout(function () {
      hideNavItem("个人博客")
    }, 150)
    // 移动端：导航后强制收起目录面板
    if (isMobileUI()) closeSidebar()
    if (!document.getElementById("hamburger-menu")) {
      rebuildUI()
      syncMusicUI()
    } else {
      closeHamburger()
    }
    closeSidebar()
    var tbT = document.querySelector("#top-bar .top-bar-title")
    if (tbT) tbT.textContent = document.title || "羽栖"
    restoreLock()
    // 首页恢复图片背景；子页面自动纯色；用户手动选过的颜色则全站沿用
    applyAutoBg(getSlug())
    loadDailyQuote()
  })

  // ====================================================================
  //  Toast
  // ====================================================================
  function showToast(text, link, dur) {
    dur = dur || 5000
    createToast(text, link, dur, "toast-notification")
    var t = document.querySelector(".toast-notification:last-child")
    if (t) {
      t.style.maxWidth = "90vw"
      t.style.transform = "translateX(-50%) translateY(16px)"
      t.style.cursor = "default"
      t.style.display = "flex"
      t.style.alignItems = "center"
      t.style.gap = "0.8rem"
      var btn = document.createElement("button")
      btn.textContent = "\u00D7"
      btn.style.cssText =
        "background:none;border:none;font-size:1.2rem;cursor:pointer;opacity:0.5;padding:0;line-height:1;flex-shrink:0"
      btn.onclick = function () {
        t.remove()
      }
      if (!link) {
        var sp = t.querySelector("span") || t
        sp.after(btn)
      }
      requestAnimationFrame(function () {
        t.style.transform = "translateX(-50%) translateY(0)"
      })
    }
  }

  // ====================================================================
  //  Font Size
  // ====================================================================
  function setFontSize(sz) {
    var sizes = { small: "14px", medium: "16px", large: "19px" }
    document.documentElement.style.fontSize = sizes[sz] || "16px"
    localStorage.setItem(FONT_SIZE_KEY, sz)
    document.querySelectorAll(".hb-font-btn").forEach(function (b) {
      b.classList.toggle("active", b.dataset.sz === sz)
    })
  }
  function restoreFontSize() {
    var s = localStorage.getItem(FONT_SIZE_KEY)
    if (s) setFontSize(s)
  }

  // ====================================================================
  //  Font Manager (opt-in download, cached locally, apply on second click)
  // ====================================================================
  var fontOptions = [
    // bytes：静态字体的实际文件字节数。content-length 会被 Service Worker
    // 转发时剥离，作为进度百分比的分母兜底；替换字体文件后需同步更新。
    { id: "lxgw", label: "落霞文楷", file: "/fonts/lxgwwenkai-regular.ttf", bytes: 25575676 },
    { id: "noto", label: "思源黑体", file: "/fonts/noto-sans-sc-variable.ttf", bytes: 17773248 },
  ]

  function fontFileUrl(option) {
    return getBp() + option.file
  }

  function fontButtonState(id, state, detail) {
    var button = document.querySelector('.hb-font-manager-btn[data-font="' + id + '"]')
    var progress = document.querySelector('.hb-font-progress[data-font="' + id + '"]')
    var status = document.querySelector('.hb-font-status[data-font="' + id + '"]')
    if (!button || !progress || !status) return
    button.disabled = state === "downloading"
    button.classList.toggle("ready", state === "ready")
    button.classList.toggle("active", state === "applied")
    button.textContent =
      state === "downloading"
        ? "下载中..."
        : state === "ready"
          ? "应用"
          : state === "applied"
            ? "取消应用"
            : "下载"
    progress.value = detail || (state === "ready" || state === "applied" ? 100 : 0)
    progress.hidden = state !== "downloading"
    status.textContent =
      state === "downloading"
        ? Math.round(detail || 0) + "%"
        : state === "ready"
          ? "已下载，请再次点击应用"
          : state === "applied"
            ? "当前使用中"
            : "未下载"
  }

  async function fontIsCached(option) {
    if (!window.caches) return false
    var cache = await caches.open(FONT_CACHE_NAME)
    return !!(await cache.match(fontFileUrl(option)))
  }

  async function downloadFont(option) {
    var url = fontFileUrl(option)
    var response = await fetch(url, { cache: "no-cache" })
    if (!response.ok) throw new Error("font download failed")
    // 优先用响应头；SW 转发会剥离 content-length，此时退化为内置已知字节数，
    // 保证进度条能随数据块真实递增（上限 99%，100% 由完成态给出）
    var total =
      parseInt(response.headers.get("content-length") || "0", 10) || option.bytes || 0
    var received = 0
    var reader = response.body && response.body.getReader()
    var chunks = []
    var lastShownPct = -1
    var lastShownAt = 0
    if (reader) {
      while (true) {
        var part = await reader.read()
        if (part.done) break
        chunks.push(part.value)
        received += part.value.length
        // 节流：至少 +1% 或间隔 200ms 才写一次 DOM，慢网下小块高频到达时
        // 避免每秒上千次 querySelector/textContent 写入
        var pct = total ? Math.min(99, (received / total) * 100) : 0
        var now = Date.now()
        if (pct - lastShownPct >= 1 || now - lastShownAt >= 200) {
          lastShownPct = pct
          lastShownAt = now
          fontButtonState(option.id, "downloading", pct)
        }
      }
    } else {
      chunks.push(new Uint8Array(await response.arrayBuffer()))
      received = chunks[0].length
      fontButtonState(option.id, "downloading", 100)
    }
    // 直接以 Blob 组装（零拷贝）：避免先拼一份完整 Uint8Array 再把整段
    // 拷进 Response 造成 ~2 倍峰值内存（25MB 字体下载时瞬时省 ~25MB）
    var cache = await caches.open(FONT_CACHE_NAME)
    await cache.put(
      url,
      new Response(new Blob(chunks, { type: "font/ttf" }), {
        headers: { "Content-Type": "font/ttf" },
      }),
    )
  }

  async function applyFont(option) {
    var family = "HB-" + option.id
    var cache = await caches.open(FONT_CACHE_NAME)
    var cachedResponse = await cache.match(fontFileUrl(option))
    if (!cachedResponse) throw new Error("font is not cached")
    var face = new FontFace(family, await cachedResponse.arrayBuffer())
    await face.load()
    document.fonts.add(face)
    document.documentElement.setAttribute("data-font-family", option.id)
    document.documentElement.style.setProperty("--hb-selected-font", '"' + family + '"', "important")
    localStorage.setItem(FONT_FAMILY_KEY, option.id)
    Promise.all(
      fontOptions.map(function (item) {
        return fontIsCached(item).then(function (cached) {
          fontButtonState(item.id, item.id === option.id ? "applied" : cached ? "ready" : "idle")
        })
      }),
    )
  }

  function unapplyFont() {
    document.documentElement.removeAttribute("data-font-family")
    document.documentElement.style.removeProperty("--hb-selected-font")
    localStorage.removeItem(FONT_FAMILY_KEY)
    document.fonts.forEach(function (face) {
      if (face.family && face.family.indexOf("HB-") === 0) document.fonts.delete(face)
    })
    Promise.all(
      fontOptions.map(function (item) {
        return fontIsCached(item).then(function (cached) {
          fontButtonState(item.id, cached ? "ready" : "idle")
        })
      }),
    )
  }

  function initFontManager() {
    fontOptions.forEach(function (option) {
      fontIsCached(option).then(function (cached) {
        fontButtonState(option.id, cached ? "ready" : "idle")
      })
    })
    var saved = localStorage.getItem(FONT_FAMILY_KEY)
    if (saved) {
      var option = fontOptions.find(function (item) {
        return item.id === saved
      })
      if (option) fontIsCached(option).then(function (cached) {
        if (cached) applyFont(option).catch(function () {})
      })
    }
  }

  // ====================================================================
  //  Background Colour (solid colour override)
  // ====================================================================
  // ====================================================================
  //  Theme detection
  // ====================================================================
  function isDark() {
    return (
      document.documentElement.getAttribute("data-theme") === "dark" ||
      document.documentElement.getAttribute("saved-theme") === "dark"
    )
  }
  function currentBgOpts() {
    return isDark()
      ? [
          { id: "dark", label: "深灰" },
          { id: "black", label: "纯黑" },
        ]
      : [
          { id: "white", label: "纯白" },
          { id: "cream", label: "米白" },
          { id: "gray", label: "浅灰" },
          { id: "blue", label: "雾蓝" },
        ]
  }
  function isHomeSlug(slug) {
    return !slug || slug === "index" || slug === "index.html"
  }
  function bgKeyFor(scope) {
    return scope === "home" ? BG_KEY_HOME : BG_KEY_CONTENT
  }
  function currentBgScope() {
    return isHomeSlug(getSlug()) ? "home" : "content"
  }
  function bgDefault(scope) {
    if (isDark()) return "dark"
    return scope === "home" ? "white" : "cream"
  }
  function applyBgVisual(id) {
    document.body.dataset.bgColor = id
    var ov = document.getElementById("bg-overlay")
    if (!ov) return
    var colors = {
      default: null,
      white: "rgba(250,248,248,0.95)",
      cream: "rgba(252,244,230,0.95)",
      gray: "rgba(200,200,200,0.95)",
      dark: "rgba(30,30,32,0.95)",
      black: "rgba(10,10,10,0.98)",
      blue: "rgba(210,225,240,0.95)",
    }
    var c = colors[id]
    if (c) {
      document
        .querySelectorAll("#bg-image-light, #bg-image-dark, #bg-image-light-pc, #bg-image-dark-pc")
        .forEach(function (v) {
          v.style.opacity = "0"
        })
      ov.style.background = c
      ov.style.backdropFilter = "none"
      ov.style.webkitBackdropFilter = "none"
    } else {
      var dark = isDark()
      var li = document.getElementById("bg-image-light"),
        di = document.getElementById("bg-image-dark")
      var liP = document.getElementById("bg-image-light-pc"),
        diP = document.getElementById("bg-image-dark-pc")
      if (li) li.style.opacity = dark ? "0" : "1"
      if (di) di.style.opacity = dark ? "1" : "0"
      // PC：亮/暗各用一张图（light.webp / dark.webp）
      if (liP) liP.style.opacity = dark ? "0" : "1"
      if (diP) diP.style.opacity = dark ? "1" : "0"
      ov.style.background = ""
      ov.style.backdropFilter = ""
      ov.style.webkitBackdropFilter = ""
    }
  }
  function syncBgActive() {
    var opts = currentBgOpts()
    document.querySelectorAll(".hb-bg-btn").forEach(function (b) {
      var scope = b.dataset.bgScope || "content"
      var saved = localStorage.getItem(bgKeyFor(scope))
      var valid = opts.some(function (o) {
        return o.id === saved
      })
      var active = valid ? saved : bgDefault(scope)
      b.classList.toggle("active", b.dataset.bg === active)
    })
  }
  function bindBgButton(b) {
    if (b.dataset.bgBound === "1") return
    b.dataset.bgBound = "1"
    b.addEventListener("click", function () {
      var scope = this.dataset.bgScope || "content"
      localStorage.setItem(bgKeyFor(scope), this.dataset.bg)
      if (scope === currentBgScope()) applyBgVisual(this.dataset.bg)
      syncBgActive()
    })
  }
  function setBg(id, persist, scope) {
    scope = scope || currentBgScope()
    if (persist !== false) localStorage.setItem(bgKeyFor(scope), id)
    if (scope === currentBgScope()) applyBgVisual(id)
    syncBgActive()
  }
  function restoreBg() {
    var scope = currentBgScope()
    var saved = localStorage.getItem(bgKeyFor(scope))
    var ids = currentBgOpts().map(function (o) {
      return o.id
    })
    if (saved && ids.indexOf(saved) !== -1) setBg(saved, false, scope)
    else setBg(bgDefault(scope), false, scope)
  }

  // 主页与阅读页各自记住背景色：
  // 有保存值就沿用；否则 主页=纯白、阅读页=米白（夜间统一深灰）。
  function applyAutoBg(slug) {
    var scope = isHomeSlug(slug) ? "home" : "content"
    var saved = localStorage.getItem(bgKeyFor(scope))
    var ids = currentBgOpts().map(function (o) {
      return o.id
    })
    if (!saved || ids.indexOf(saved) === -1) saved = bgDefault(scope)
    applyBgVisual(saved)
    syncBgActive()
  }

  // ====================================================================
  //  Font Colour mode (data-font-* / data-bg-*)
  // ====================================================================
  var fontColorOpts = [
    { id: "auto", label: "自动" },
    { id: "dark", label: "深色" },
    { id: "light", label: "浅色" },
    { id: "gray", label: "灰色" },
    { id: "sepia", label: "复古" },
    { id: "blue", label: "蓝调" },
  ]

  // 亮色模式不展示「浅色」，暗色模式不展示「深色」「灰色」（深浅无意义且看不清）
  function getFontColorOpts() {
    var dark = isDark()
    return fontColorOpts.filter(function (o) {
      if (o.id === "dark" && dark) return false
      if (o.id === "light" && !dark) return false
      if (o.id === "gray" && dark) return false
      return true
    })
  }

  function setFontColor(id) {
    // Clear all font-colour / bg data-*
    var body = document.body
    body.removeAttribute("data-font-dark")
    body.removeAttribute("data-font-light")
    body.removeAttribute("data-font-gray")
    body.removeAttribute("data-font-sepia")
    body.removeAttribute("data-font-blue")
    body.removeAttribute("data-bg-light")
    body.removeAttribute("data-bg-dark")

    if (id === "auto") {
      // Determine based on current theme
      var dark = isDark()
      body.setAttribute("data-bg-" + (dark ? "dark" : "light"), "true")
    } else {
      body.setAttribute("data-font-" + id, "true")
    }
    localStorage.setItem(FONT_COLOR_KEY, id)
    document.querySelectorAll(".hb-fc-btn").forEach(function (b) {
      b.classList.toggle("active", b.dataset.fc === id)
    })
  }

  function restoreFontColor() {
    var s = localStorage.getItem(FONT_COLOR_KEY)
    if (s && s !== "reading") setFontColor(s)
    else setFontColor("auto")
  }

  // ====================================================================
  //  Lock (prevent accidental bg / font changes)
  // ====================================================================
  function toggleLock() {
    var locked = localStorage.getItem(LOCK_KEY) === "true"
    locked = !locked
    localStorage.setItem(LOCK_KEY, locked ? "true" : "false")
    document.querySelectorAll(".hb-lock-btn").forEach(function (b) {
      b.classList.toggle("locked", locked)
    })
  }

  function restoreLock() {
    var locked = localStorage.getItem(LOCK_KEY) === "true"
    document.querySelectorAll(".hb-lock-btn").forEach(function (b) {
      b.classList.toggle("locked", locked)
    })
  }

  // ====================================================================
  //  首帧提速：把当前主题激活图层的背景大图从 lazy 提升为 eager。
  //  HTML 里统一 lazy 是为了不让隐藏主题的图下载；这里只提升激活那张，
  //  让全图下载提前 ~1.2s（懒加载调度延迟），弱网下背景淡入显著提前。
  // ====================================================================
  function boostActiveBg() {
    var dark = isDark()
    var mobile = window.matchMedia && window.matchMedia("(max-width: 768px)").matches
    var id = mobile ? (dark ? "bg-image-dark" : "bg-image-light") : (dark ? "bg-image-dark-pc" : "bg-image-light-pc")
    var layer = document.getElementById(id)
    if (!layer) return
    var full = layer.querySelector(".bg-full")
    if (full && full.getAttribute("loading") === "lazy") {
      full.loading = "eager"
    }
  }

  // ====================================================================
  //  移动端浏览器主题色：跟随亮/暗主题，顶栏/状态栏不再闪白
  // ====================================================================
  var _themeColors = { light: "#faf8f8", dark: "#161618" }
  function syncThemeColor() {
    var m = document.querySelector('meta[name="theme-color"]')
    if (!m) {
      m = document.createElement("meta")
      m.setAttribute("name", "theme-color")
      document.head.appendChild(m)
    }
    m.setAttribute("content", isDark() ? _themeColors.dark : _themeColors.light)
  }

  // ====================================================================
  //  季节粒子：按访客本地时间飘落花瓣 / 流萤 / 落叶 / 雪花
  //  - 可读性：粒子层固定在内容平面之下（z-index:-1，背景图 -2），
  //    正文、卡片、标题永远绘制在其上层，开启也不影响阅读
  //  - 性能：纯 CSS 动画（合成器只跑 transform/opacity），无 rAF、无滤镜
  //  - 开关：右上角设置面板「季节粒子效果」；首页与子页面各记一份偏好，
  //    未选择时首页默认开、子页面默认关；尊重系统 reduced-motion
  // ====================================================================
  // 本地调试：?season=spring|summer|autumn|winter 强制季节；
  // ?date=YYYY-MM-DD 模拟日期（季节与节日/节气判定都跟随）
  function debugSeason() {
    var m = /[?&]season=(spring|summer|autumn|winter)/.exec(window.location.search)
    return m ? m[1] : null
  }
  function debugDate() {
    var m = /[?&]date=(\d{4})-(\d{1,2})-(\d{1,2})/.exec(window.location.search)
    if (!m) return null
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    return isNaN(d.getTime()) ? null : d
  }
  function currentDate() {
    return debugDate() || new Date()
  }
  // 四季以「四立」为界：立春/立夏/立秋/立冬。
  // 日期取常用近似值（立春 2/4、立夏 5/5、立秋 8/7、立冬 11/7），
  // 与实际节气逐年最多相差一天。
  function seasonNow(date) {
    var forced = debugSeason()
    if (forced) return forced
    var d = date || currentDate()
    var md = (d.getMonth() + 1) * 100 + d.getDate() // 访客本地时区，如 1107
    if (md >= 1107 || md < 204) return "winter" // 立冬 ~ 立春
    if (md < 505) return "spring" // 立春 ~ 立夏
    if (md < 807) return "summer" // 立夏 ~ 立秋
    return "autumn" // 立秋 ~ 立冬
  }
  // ====================================================================
  //  Top bar + hamburger menu
  // ====================================================================
  function rebuildUI() {
    // 顶栏由 CustomElements.tsx 服务端渲染保证存在，无需 JS 兜底创建
    var bar = document.getElementById("top-bar")
    if (!bar) return
    var tbt = bar.querySelector(".top-bar-title")
    if (tbt) tbt.textContent = document.title || "羽栖"

    if (!document.getElementById("hamburger-menu")) {
      var menu = document.createElement("div")
      menu.id = "hamburger-menu"
      menu.innerHTML = buildMenuHTML()
      menu.addEventListener("click", function (e) {
        e.stopPropagation()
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
    if (window.__music) {
      var st = window.__music.getState()
      var pb = document.querySelector(".hb-music-play")
      if (pb) pb.textContent = st.playing ? "\u23F8" : "\u25B6"
      var tn = document.querySelector(".hb-music-track")
      if (tn) tn.textContent = st.track || "未播放"
    }
  }

  function buildMenuHTML() {
    var fHtml = [
      { sz: "small", l: "A\u207B" },
      { sz: "medium", l: "A" },
      { sz: "large", l: "A\u207A" },
    ]
      .map(function (b) {
        return '<button class="hb-font-btn" data-sz="' + b.sz + '">' + b.l + "</button>"
      })
      .join("")

    // Font colour
    var fcHtml = getFontColorOpts()
      .map(function (o) {
        return '<button class="hb-fc-btn" data-fc="' + o.id + '">' + o.label + "</button>"
      })
      .join("")

    // Background colour (主页 / 阅读页 分开)
    function bgButtons(scope) {
      return currentBgOpts()
        .map(function (o) {
          return (
            '<button class="hb-bg-btn" data-bg="' +
            o.id +
            '" data-bg-scope="' +
            scope +
            '">' +
            o.label +
            "</button>"
          )
        })
        .join("")
    }
    var bgHtmlHome = bgButtons("home")
    var bgHtmlContent = bgButtons("content")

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
      '</div>',
      '<div id="pwa-install-help" class="hb-install-help" role="status" aria-live="polite" hidden></div>',
      "</div>",
      '<div class="hb-section"><div class="hb-title">🔅 外观</div>',
      '<div class="hb-sub">字体大小</div><div class="hb-row">',
      fHtml,
      "</div>",
      '<div class="hb-sub">文字颜色</div><div class="hb-row hb-fc-row">',
      fcHtml,
      "</div>",
      '<div class="hb-sub">主页背景</div><div class="hb-row hb-bg-row" data-bg-scope="home">',
      bgHtmlHome,
      "</div>",
      '<div class="hb-sub">阅读页背景</div><div class="hb-row hb-bg-row" data-bg-scope="content">',
      bgHtmlContent,
      "</div>",
      '<div class="hb-inline-row">',
      '<button class="hb-lock-btn" title="锁定背景不变">🔒 锁定</button>',
      "</div>",
      "</div>",
      '<div class="hb-section hb-font-manager"><button class="hb-title hb-font-manager-toggle" type="button" aria-expanded="false">字体管理<span aria-hidden="true">⌄</span></button>',
      '<div class="hb-font-manager-list" hidden>',
      fontOptions
        .map(function (o) {
          return '<div class="hb-font-item"><div><strong>' + o.label + '</strong><span class="hb-font-status" data-font="' + o.id + '">未下载</span></div><button class="hb-font-manager-btn" type="button" data-font="' + o.id + '">下载</button><progress class="hb-font-progress" data-font="' + o.id + '" max="100" value="0" hidden></progress></div>'
        })
        .join(""),
      "</div></div>",
      '<div class="hb-section"><div class="hb-title">🎵 音乐</div>',
      '<div class="hb-music-row">',
      '<button class="hb-music-btn hb-music-prev" title="上一首">⏮</button>',
      '<button class="hb-music-btn hb-music-play" title="播放/暂停">▶</button>',
      '<button class="hb-music-btn hb-music-next" title="下一首">⏭</button>',
      "</div>",
      '<div class="hb-music-track">未播放</div>',
      '<div class="hb-volume-row">',
      '<span class="hb-vol-icon">🔊</span>',
      '<input type="range" class="hb-vol-slider" min="0" max="1" step="0.05" value="1">',
      '<span class="hb-vol-label">1.00</span>',
      "</div>",
      '<div class="hb-loop-row">',
      '<button class="hb-loop-btn" title="循环模式">🔁</button>',
      "</div>",
      "</div>",
    ].join("")
  }

  function attachHandlers() {
    var sidebar = document.querySelector(".left.sidebar")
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
    document.querySelectorAll(".hb-font-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        setFontSize(this.dataset.sz)
      })
    })
    document.querySelectorAll(".hb-fc-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        setFontColor(this.dataset.fc)
      })
    })
    document.querySelectorAll(".hb-bg-btn").forEach(bindBgButton)
    document.querySelectorAll(".hb-lock-btn").forEach(function (b) {
      b.addEventListener("click", toggleLock)
    })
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
    document.querySelectorAll(".hb-font-manager-btn").forEach(function (button) {
      if (_handlerSet.has(button)) return
      _handlerSet.add(button)
      button.addEventListener("click", async function () {
        var option = fontOptions.find(function (item) {
          return item.id === button.dataset.font
        })
        if (!option) return
        if (document.documentElement.getAttribute("data-font-family") === option.id) {
          unapplyFont()
          return
        }
        var cached = await fontIsCached(option)
        if (!cached) {
          fontButtonState(option.id, "downloading", 0)
          try {
            await downloadFont(option)
            fontButtonState(option.id, "ready")
          } catch (e) {
            fontButtonState(option.id, "idle")
            showToast("字体下载失败，请稍后重试")
          }
          return
        }
        try {
          await applyFont(option)
        } catch (e) {
          showToast("字体应用失败，请刷新后重试")
        }
      })
    })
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
        ".hb-music-play",
        "click",
        function () {
          if (window.__music) window.__music.toggle()
        },
      ],
      [
        ".hb-music-next",
        "click",
        function () {
          if (window.__music) window.__music.next()
        },
      ],
      [
        ".hb-music-prev",
        "click",
        function () {
          if (window.__music) window.__music.prev()
        },
      ],
      [
        ".hb-vol-slider",
        "input",
        function () {
          var v = parseFloat(this.value)
          if (window.__music) window.__music.setVolume(v)
          var l = document.querySelector(".hb-vol-label")
          if (l) l.textContent = v.toFixed(2)
        },
      ],
      [
        ".hb-loop-btn",
        "click",
        function () {
          if (!window.__music) return
          var loop = window.__music.toggleLoop()
          this.textContent = loop ? "🔂" : "🔁"
          this.classList.toggle("active", loop)
        },
      ],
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
          if (b) b.click()
        },
      ],
    ].forEach(function (a) {
      var el = document.querySelector(a[0])
      if (el && !_handlerSet.has(el)) {
        _handlerSet.add(el)
        el.addEventListener(a[1], a[2])
      }
    })
  }

  function syncPwaInstallButton() {
    var button = document.getElementById("pwa-install-btn")
    if (!button) return
    var installed =
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      navigator.standalone === true
    button.disabled = !!installed
    button.textContent = installed ? "已安装" : deferredPwaInstall ? "安装" : "查看方法"
  }

  function showPwaInstallMessage(message) {
    var help = document.getElementById("pwa-install-help")
    if (!help) return
    help.textContent = message
    help.hidden = false
  }

  function installPwa() {
    if (deferredPwaInstall) {
      var promptEvent = deferredPwaInstall
      deferredPwaInstall = null
      syncPwaInstallButton()
      promptEvent.prompt()
      promptEvent.userChoice.then(function (choice) {
        if (choice.outcome === "accepted") showPwaInstallMessage("已开始安装，可从桌面打开。")
        else showPwaInstallMessage("安装已取消；需要时可再次点击地址栏的安装图标。")
      })
      return
    }
    var ua = navigator.userAgent || ""
    var isIOS =
      /iPhone|iPad|iPod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    if (isIOS) {
      showPwaInstallMessage("Safari 中点分享按钮，再选“添加到主屏幕”。")
    } else if (/Android/i.test(ua)) {
      showPwaInstallMessage("浏览器菜单 ⋮ →“安装应用”或“添加到主屏幕”。")
    } else if (/Macintosh|Mac OS X/i.test(ua) && /Safari/i.test(ua) && !/Chrome|CriOS|Edg/i.test(ua)) {
      showPwaInstallMessage("Safari 菜单栏中选“文件”→“添加到程序坞”。")
    } else if (/Firefox/i.test(ua)) {
      showPwaInstallMessage("此浏览器不支持安装为应用；可用 Chrome 或 Edge 打开后安装。")
    } else {
      showPwaInstallMessage(
        "Chrome：点地址栏安装图标或在菜单中选“安装页面为应用”；Edge：菜单 →“应用”→“将此网站安装为应用”。",
      )
    }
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
    btn.innerHTML = open ? _navToggleSVG.close : _navToggleSVG.menu
    btn.setAttribute("aria-label", open ? "关闭导航" : "导航")
  }
  // 图标状态跟随目录栏真实展开状态（任何关闭路径后都要调用，避免残留 ✕）
  function syncNavToggleIcon() {
    if (!isMobileUI()) return
    var sidebar = document.querySelector(".left.sidebar")
    var open = !!(sidebar && sidebar.classList.contains("open"))
    setNavToggleIcon(open)
  }
  function setSidebarBackdrop(open) {
    var bd = document.getElementById("sidebar-backdrop")
    if (!bd) return
    bd.classList.toggle("open", !!open)
    bd.setAttribute("aria-hidden", open ? "false" : "true")
  }

  function toggleMobileExplorer(forceOpen) {
    var exp = document.querySelector(".explorer")
    var sidebar = document.querySelector(".left.sidebar")
    if (!exp) return false
    var open = typeof forceOpen === "boolean" ? forceOpen : !sidebar.classList.contains("open")
    var content = exp.querySelector(".explorer-content")
    if (open) {
      exp.classList.remove("collapsed")
      exp.setAttribute("aria-expanded", "true")
      if (content) {
        content.setAttribute("role", "dialog")
        content.setAttribute("aria-modal", "true")
      }
      if (sidebar) sidebar.classList.add("open")
      document.documentElement.classList.add("mobile-no-scroll")
      saveFocus()
      focusPanel(content || exp)
    } else {
      exp.classList.add("collapsed")
      exp.setAttribute("aria-expanded", "false")
      if (content) {
        content.removeAttribute("role")
        content.removeAttribute("aria-modal")
      }
      if (sidebar) sidebar.classList.remove("open")
      document.documentElement.classList.remove("mobile-no-scroll")
      restoreFocus()
    }
    setNavToggleIcon(open)
    setSidebarBackdrop(open)
    updateScrollLock()
    return true
  }

  // 移动端统一抽屉：普通页 = 主导航菜单；专栏页 = 主导航 + 本章节目录
  function toggleMobileDrawer(forceOpen) {
    var s = document.querySelector(".left.sidebar")
    if (!s) return
    var open = typeof forceOpen === "boolean" ? forceOpen : !s.classList.contains("open")
    s.classList.toggle("open", open)
    setNavToggleIcon(open)
    setSidebarBackdrop(open)
    document.documentElement.classList.toggle("mobile-no-scroll", open)
    if (open) {
      saveFocus()
      focusPanel(s.querySelector(".mobile-nav-menu, .cs-nav") || s)
    } else {
      restoreFocus()
    }
    updateScrollLock()
  }

  function toggleHamburger() {
    // 顶栏最右侧汉堡按钮 = 设置面板（外观/音乐）
    var m = document.getElementById("hamburger-menu")
    if (!m) return
    var open = m.classList.toggle("open")
    var btn = document.querySelector("#hamburger-btn")
    if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false")
    var bd = document.getElementById("hamburger-backdrop")
    if (bd) bd.classList.toggle("open", open)
    if (open) {
      saveFocus()
      focusPanel(m)
      refreshFcButtons()
      refreshBgButtons()
    } else {
      restoreFocus()
    }
    updateScrollLock()
  }

  // 文字颜色选项随主题增减（白天无「浅色」、夜间无「深色」）
  var _fcButtonsKey = null
  function refreshFcButtons() {
    var row = document.querySelector(".hb-fc-row")
    if (!row) return
    var opts = getFontColorOpts()
    var key = opts
      .map(function (o) {
        return o.id
      })
      .join(",")
    if (_fcButtonsKey === key) {
      var fc = localStorage.getItem(FONT_COLOR_KEY)
      row.querySelectorAll(".hb-fc-btn").forEach(function (b) {
        b.classList.toggle("active", b.dataset.fc === fc)
      })
      return
    }
    _fcButtonsKey = key
    row.innerHTML = opts
      .map(function (o) {
        return '<button class="hb-fc-btn" data-fc="' + o.id + '">' + o.label + "</button>"
      })
      .join("")
    row.querySelectorAll(".hb-fc-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        setFontColor(this.dataset.fc)
      })
    })
    var fc = localStorage.getItem(FONT_COLOR_KEY)
    if (fc)
      row.querySelectorAll(".hb-fc-btn").forEach(function (b) {
        b.classList.toggle("active", b.dataset.fc === fc)
      })
  }
  // 背景颜色选项随主题增减（白天浅色、夜间深色），主页/阅读页各自高亮
  var _bgButtonsKey = null
  function refreshBgButtons() {
    var rows = document.querySelectorAll(".hb-bg-row")
    if (!rows.length) return
    var opts = currentBgOpts()
    var key = opts
      .map(function (o) {
        return o.id
      })
      .join(",")
    if (_bgButtonsKey !== key) {
      _bgButtonsKey = key
      rows.forEach(function (row) {
        var scope = row.dataset.bgScope || "content"
        row.innerHTML = opts
          .map(function (o) {
            return (
              '<button class="hb-bg-btn" data-bg="' +
              o.id +
              '" data-bg-scope="' +
              scope +
              '">' +
              o.label +
              "</button>"
            )
          })
          .join("")
      })
    }
    document.querySelectorAll(".hb-bg-btn").forEach(bindBgButton)
    syncBgActive()
  }
  function closeHamburger() {
    var m = document.getElementById("hamburger-menu")
    if (m) m.classList.remove("open")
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
  //  Left sidebar extras: home link + nav cleanup
  // ====================================================================
  function injectHomeLink() {
    var s = document.querySelector(".left.sidebar")
    if (!s || s.querySelector(".home-link")) return
    var a = document.createElement("a")
    a.className = "home-link"
    a.href = getBp() + "/"
    a.textContent = "羽栖"
    s.insertBefore(a, s.firstChild)
  }

  // 移动端抽屉：品牌「羽栖」（首页）+ 主导航；进入专栏后只留品牌 + 章节目录
  function injectMobileNavMenu() {
    var s = document.querySelector(".left.sidebar")
    if (!s || s.querySelector(".mobile-nav-menu")) return
    var bp = getBp()
    var head = document.createElement("div")
    head.className = "mobile-drawer-head"
    head.innerHTML =
      '<a class="mobile-drawer-brand" data-nav="home" href="' + bp + '/">羽栖</a>'
    var items = [
      ["/计算机入门指南", "计算机专栏", "cs"],
      ["/随笔", "随笔", "essay"],
      ["/杂谈", "杂谈", "misc"],
      ["/留言", "留言", "guest"],
      ["/关于", "关于", "about"],
    ]
    var nav = document.createElement("nav")
    nav.className = "mobile-nav-menu"
    nav.setAttribute("aria-label", "主导航")
    nav.innerHTML = items
      .map(function (it) {
        return '<a href="' + bp + it[0] + '" data-nav="' + it[2] + '">' + it[1] + "</a>"
      })
      .join("")
    var exp = s.querySelector(".explorer")
    if (exp) {
      s.insertBefore(nav, exp)
      s.insertBefore(head, nav)
    } else {
      s.appendChild(head)
      s.appendChild(nav)
    }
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
  // 移动端初始化：目录面板默认收起（否则插件默认展开导致首屏被面板盖住）
  function initMobilePanel() {
    if (!isMobileUI()) return
    setNavToggleIcon(false)
    var exp = document.querySelector(".explorer")
    if (exp) {
      exp.classList.add("collapsed")
      exp.setAttribute("aria-expanded", "false")
    }
    var sidebar = document.querySelector(".left.sidebar")
    if (sidebar) sidebar.classList.remove("open")
    setSidebarBackdrop(false)
    updateScrollLock()
  }
  function closeSidebar() {
    var s = document.querySelector(".left.sidebar")
    var exp = document.querySelector(".explorer")
    if (isMobileUI()) {
      if (exp) {
        exp.classList.add("collapsed")
        exp.setAttribute("aria-expanded", "false")
        var content = exp.querySelector(".explorer-content")
        if (content) {
          content.removeAttribute("role")
          content.removeAttribute("aria-modal")
        }
      }
      if (s) s.classList.remove("open")
      document.documentElement.classList.remove("mobile-no-scroll")
      setSidebarBackdrop(false)
      restoreFocus()
      setNavToggleIcon(false)
      updateScrollLock()
      return
    }
    if (s) s.classList.remove("open")
    setSidebarBackdrop(false)
    syncNavToggleIcon()
    updateScrollLock()
  }
  // Esc 统一关闭：设置面板 / 侧边栏 / 移动端目录
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return
    var menu = document.getElementById("hamburger-menu")
    var menuOpen = menu && menu.classList.contains("open")
    var explorerOpen =
      isMobileUI() &&
      document.querySelector(".explorer") &&
      !document.querySelector(".explorer").classList.contains("collapsed")
    if (menuOpen) {
      closeHamburger()
      return
    }
    if (explorerOpen) {
      toggleMobileExplorer(false)
      return
    }
    closeSidebar()
  })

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
        showToast("图片加载超时，请检查网络（点击空白处可关闭）")
      }
    }, 10000)
  }

  function lbShow() {
    var s = _lbState
    var img = s.list[s.idx]
    if (!img) return
    var el = document.getElementById("lightbox-img")
    var loader = document.getElementById("lightbox-loader")
    var src = (img.currentSrc || img.src || "").split("#")[0]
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

  function lbPointerUp(e) {
    if (!_lbOpen || !_lbG || !_lbG.pointers || !_lbG.pointers[e.pointerId]) return
    delete _lbG.pointers[e.pointerId]
    var n = Object.keys(_lbG.pointers).length
    if (n === 0) {
      var g = _lbG
      _lbG = null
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
      img.setAttribute("data-lb-error", "1")
      var loader = document.getElementById("lightbox-loader")
      if (loader) loader.classList.remove("show")
      lbUpdateUI()
      showToast("图片加载失败")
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
    stage.addEventListener("pointercancel", lbPointerUp)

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

  // ====================================================================
  //  Home entrance：首页入场动画（PC + 移动端统一）
  // ====================================================================
  // 只在"初次以首页为入口的整页加载"播放一次：init 时若入口不是首页
  // （子页面/SPA 直达），整个会话都不再播放——从子页面 SPA 返回首页、
  // 浏览器后退回到首页都保持静态，不重演入场。
  // 触发方式：给 <html> 加 data-home-cards（CSS 全部动画由它门控），
  // 遮罩（#page-loader）基本透明后加上、动画播完移除。属性重复设置幂等。
  function initCardEntrance() {
    if (getSlug() !== "index") return

    var ANIM_KEEP_MS = 1200
    var removeTimer = null

    function activate() {
      document.documentElement.setAttribute("data-home-cards", "on")
      if (removeTimer) clearTimeout(removeTimer)
      removeTimer = setTimeout(function () {
        document.documentElement.removeAttribute("data-home-cards")
      }, ANIM_KEEP_MS)
    }

    // 遮罩处于遮挡状态时轮询其实际透明度，降到 ~0.35 以下（基本揭开）再触发。
    // 不依赖遮罩的 DOM 移除/定时器，冷启动、慢网、后台标签都自适应。
    var loader = document.getElementById("page-loader")
    var occluding =
      loader &&
      loader.isConnected &&
      (loader.classList.contains("show") || loader.classList.contains("fade-out"))
    if (!occluding) {
      activate()
      return
    }
    var started = Date.now()
    var check = function () {
      var l = document.getElementById("page-loader")
      var still =
        l &&
        l.isConnected &&
        (l.classList.contains("show") || l.classList.contains("fade-out"))
      if (!still) {
        activate()
        return
      }
      var opacity = parseFloat(window.getComputedStyle(l).opacity)
      if (!isNaN(opacity) && opacity <= 0.35) {
        activate()
        return
      }
      if (Date.now() - started > 5000) {
        // 极端兜底：遮罩异常不透明也照常触发，避免动画永远不播
        activate()
        return
      }
      setTimeout(check, 50)
    }
    setTimeout(check, 50)
  }

  // ====================================================================
  //  Card spotlight：鼠标跟随光晕（仅桌面 hover + 精确指针设备）
  // ====================================================================
  function initCardSpotlight() {
    var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches
    if (!fine) return
    // SPA 导航后 DOM 重建，需要重新注入光晕层
    function ensureSpots() {
      document.querySelectorAll(".glass-card, .shelf-card").forEach(function (card) {
        if (!card.querySelector(".card-spot")) {
          var s = document.createElement("span")
          s.className = "card-spot"
          card.appendChild(s)
        }
      })
    }
    ensureSpots()
    document.addEventListener("nav", ensureSpots)
    var ticking = false
    document.addEventListener(
      "pointermove",
      function (e) {
        var card = e.target && e.target.closest ? e.target.closest(".glass-card, .shelf-card") : null
        if (!card || !card.querySelector(".card-spot")) return
        if (ticking) return
        ticking = true
        requestAnimationFrame(function () {
          var r = card.getBoundingClientRect()
          card.style.setProperty("--mx", (e.clientX - r.left).toFixed(1) + "px")
          card.style.setProperty("--my", (e.clientY - r.top).toFixed(1) + "px")
          ticking = false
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
    if (location.hostname === "localhost" || location.hostname === "127.0.0.1") return
    navigator.serviceWorker.register(getBp() + "/sw.js").catch(function () {})
  }

  // ====================================================================
  //  回到顶部按钮：滚动超过一屏才淡入，平时完全不可见，不干扰阅读
  //  注意：SPA 导航会 micromorph 整个 <body>，直接挂在 body 上的节点
  //  会被清掉，所以 nav 时也要重新创建（initBackToTop 幂等）。
  // ====================================================================
  var _bttShown = false
  function bttOnScroll() {
    var btn = document.getElementById("back-to-top")
    if (!btn) return
    var y = window.scrollY || document.documentElement.scrollTop || 0
    var show = y > 500
    if (show !== _bttShown) {
      _bttShown = show
      btn.classList.toggle("show", show)
    }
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
        window.scrollTo({ top: 0, behavior: "smooth" })
      } catch (e) {
        window.scrollTo(0, 0)
      }
    })
  }
  window.addEventListener("scroll", bttOnScroll, { passive: true })
  document.addEventListener("nav", bttOnScroll)

  // ====================================================================
  //  阅读进度条：顶部细条显示文章阅读进度
  //  注意：SPA 导航会 micromorph 整个 <body>，进度条节点会被清掉，
  //  所以 nav 时也要幂等重建（ensureReadingProgress）。
  // ====================================================================
  var _rpTicking = false
  function rpOnScroll() {
    if (_rpTicking) return
    _rpTicking = true
    requestAnimationFrame(function () {
      var h = document.documentElement
      var max = h.scrollHeight - h.clientHeight
      var p = max > 0 ? window.scrollY / max : 0
      var bar = document.getElementById("reading-progress")
      if (bar) bar.style.width = Math.min(100, Math.max(0, p * 100)).toFixed(2) + "%"
      _rpTicking = false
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
  window.addEventListener("scroll", rpOnScroll, { passive: true })
  document.addEventListener("nav", ensureReadingProgress)

  // ====================================================================
  //  背景图空闲预载：首屏只下载当前主题的图（display:none 的图层不下载），
  //  尽早用低优先级预载另一主题的图，切主题时直接命中缓存、秒换不卡。
  // ====================================================================
  var _bgPreloaded = false
  function preloadOtherThemeBg() {
    if (_bgPreloaded) return
    _bgPreloaded = true
    var dark = isDark()
    var isMobile = window.matchMedia && window.matchMedia("(max-width: 768px)").matches
    var otherId = isMobile
      ? dark
        ? "bg-image-light"
        : "bg-image-dark"
      : dark
        ? "bg-image-light-pc"
        : "bg-image-dark-pc"
    var other = document.getElementById(otherId)
    if (!other) return
    var full = other.querySelector(".bg-full")
    var thumb = other.querySelector(".bg-thumb")
    ;[full, thumb].forEach(function (img) {
      if (img && img.getAttribute("src")) {
        var pre = new Image()
        pre.fetchPriority = "low"
        pre.src = img.getAttribute("src")
      }
    })
    // 预载后切主题：display 由 CSS 切换，setBg 只改 opacity，
    // 另一主题的图已在浏览器缓存中，无网络等待。
  }

  // ====================================================================
  //  Easter eggs：轻量彩蛋
  //   1) 首页标题连点 3 次（每次轻抖反馈）→ 立刻弹出隐藏入口小窗（群聊小秘密）
  //   2) 搜索框里敲出 …bird → 白羽漫天 + 鸟诗随机浮现
  //  性能约束：事件全部委托在 document（SPA 换页不重绑）；DOM 节点懒创建
  //  （body 会被 micromorph 整体替换，不缓存跨页引用）；动画只用
  //  transform/opacity；带冷却与 reduced-motion 保护。
  // ====================================================================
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
      window.addEventListener("resize", update)
      if (window.ResizeObserver) {
        new ResizeObserver(update).observe(el)
      }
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
    getBp()
    registerSW()
    initBackToTop()
    ensureReadingProgress()
    boostActiveBg()
    syncThemeColor()
    document.addEventListener("themechange", syncThemeColor)
    rebuildUI()
    injectHomeLink()
    injectMobileNavMenu()
    hideNavItem("个人博客")
    initMobilePanel()
    bindHamburgerDelegate()
    initCardEntrance()
    initCardSpotlight()
    restoreFontSize()
    restoreBg()
    restoreFontColor()
    restoreLock()
    initFontManager()

    /* 首页自动锁定滚动已停用，保持浏览器默认滚动行为。 */

    // 不等 window.load：首帧渲染后立即用低优先级预载另一主题的图，
    // 首次切主题时基本已缓存，不会卡。
    var rq =
      window.requestIdleCallback ||
      function (fn) {
        setTimeout(fn, 2000)
      }
    rq(preloadOtherThemeBg, { timeout: 2500 })

    applyAutoBg(getSlug())

    // Restore music volume & loop
    var savedVol = localStorage.getItem("musicVolume")
    if (savedVol !== null) audio.volume = parseFloat(savedVol)
    var savedLoop = localStorage.getItem("musicLoop")
    if (savedLoop === "1") audio.loop = true
    syncMusicUI()

    if (window.__music && window.__music.onChange) {
      window.__music.onChange(function (st) {
        var pb = document.querySelector(".hb-music-play")
        if (pb) pb.textContent = st.playing ? "⏸" : "▶"
        var tn = document.querySelector(".hb-music-track")
        if (tn) tn.textContent = st.track || "未播放"
      })
    }

    // Close sidebar when clicking outside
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

    loadDailyQuote()
    lazyLoadImages()
    setupBgBlurUp()
    initEasterEggs()
    initScrollHints()
  }

  // ====================================================================
  //  Prev / Next chapter
  // ====================================================================
  // ====================================================================
  //  上一章 / 下一章：读取 contentIndex（115KB），校园网卡死时必须有超时兜底
  // ====================================================================
  var _ci = null
  function loadCI() {
    if (_ci) return Promise.resolve(_ci)
    // Reuse global fetchData promise if available
    if (typeof fetchData !== "undefined" && typeof fetchData.then === "function") {
      return fetchData
        .then(function (d) {
          _ci = d.content || d
          return _ci
        })
        .catch(function () {
          return null
        })
    }
    var ctrl = new AbortController()
    var tm = setTimeout(function () {
      ctrl.abort()
    }, 10000)
    return fetch(getBp() + "/static/contentIndex.json", { signal: ctrl.signal })
      .then(function (r) {
        if (!r.ok) throw Error()
        return r.json()
      })
      .then(function (d) {
        clearTimeout(tm)
        _ci = d.content || d
        return _ci
      })
      .catch(function () {
        clearTimeout(tm)
        return null
      })
  }

  function insertPrevNext() {
    function escHtml(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
      })
    }
    var slug = getSlug()
    if (!slug || slug === "index") return
    var parts = slug.split("/")
    if (parts.length < 2) return
    var parent = parts.slice(0, -1).join("/")

    loadCI().then(function (data) {
      if (!data) return
      var siblings = Object.keys(data).filter(function (k) {
        var p = k.split("/")
        p.pop()
        return p.join("/") === parent && k !== slug && k !== parent + "/index"
      })
      if (!siblings.length) return

      siblings.sort(function (a, b) {
        return a
          .split("/")
          .pop()
          .localeCompare(b.split("/").pop(), undefined, { numeric: true, sensitivity: "base" })
      })

      var idx = siblings.findIndex(function (s) {
        return s.localeCompare(slug, undefined, { numeric: true, sensitivity: "base" }) > 0
      })
      if (idx === -1) idx = siblings.length
      var prev = idx > 0 ? siblings[idx - 1] : null
      var next = idx < siblings.length ? siblings[idx] : null

      var el = document.getElementById("chapter-nav")
      if (!el) {
        el = document.createElement("div")
        el.id = "chapter-nav"
        var ins = document.querySelector(".center > hr") || document.querySelector(".center")
        if (ins) ins.parentNode.insertBefore(el, ins.nextSibling)
      }

      var p = prev
        ? '<a href="/' +
          escHtml(prev) +
          '" class="cn-prev">← ' +
          escHtml(data[prev]?.title || prev.split("/").pop()) +
          "</a>"
        : ""
      var n = next
        ? '<a href="/' +
          escHtml(next) +
          '" class="cn-next">' +
          escHtml(data[next]?.title || next.split("/").pop()) +
          " →</a>"
        : ""
      el.innerHTML = p + '<span class="cn-spacer"></span>' + n

      if (!document.getElementById("cn-styles")) {
        var st = document.createElement("style")
        st.id = "cn-styles"
        st.textContent =
          "#chapter-nav{display:flex;align-items:center;justify-content:space-between;margin:1.2rem 0 0.8rem;padding:0 0.5rem;gap:1rem}" +
          ".cn-prev,.cn-next{color:var(--secondary);text-decoration:none;font-weight:600;font-size:0.88rem;transition:opacity 0.2s;max-width:45%;word-break:break-word}" +
          ".cn-prev:hover,.cn-next:hover{opacity:0.65}.cn-next{text-align:right}.cn-spacer{flex:1}"
        document.head.appendChild(st)
      }
    })
  }

  // nav 事件触发时 DOM 已完成 morph，直接插入即可（无需 setTimeout 猜测时机）
  document.addEventListener("nav", function () {
    insertPrevNext()
  })
  document.addEventListener("DOMContentLoaded", function () {
    insertPrevNext()
  })

  // ====================================================================
  //  Watch theme changes → refresh bg buttons
  // ====================================================================
  var themeObserver = new MutationObserver(function () {
    refreshFcButtons()
    refreshBgButtons()
    applyAutoBg(getSlug())
    var fc = localStorage.getItem(FONT_COLOR_KEY)
    if (fc === "auto" || !fc) setFontColor("auto")
  })
  function startObserver() {
    var el = document.documentElement
    themeObserver.observe(el, { attributes: true, attributeFilter: ["data-theme", "saved-theme"] })
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", function () {
      init()
      startObserver()
    })
  else {
    init()
    startObserver()
  }
})()

/* ==================================================================
   顶部导航高亮 + 首页文章列表
   ================================================================== */
;(function () {
  function boot() {
    var bp = (document.body && document.body.getAttribute("data-basepath")) || ""

    /* --- 顶部导航当前页高亮 --- */
    var path = decodeURIComponent(location.pathname)
    var navKey = ""
    if (path === "/" || path === "/index.html") navKey = "home"
    else if (path.indexOf("/计算机入门指南") === 0) navKey = "cs"
    else if (path.indexOf("/随笔") === 0) navKey = "essay"
    else if (path.indexOf("/杂谈") === 0) navKey = "misc"
    else if (path.indexOf("/留言") === 0) navKey = "guest"
    else if (path.indexOf("/关于") === 0) navKey = "about"
    if (navKey) {
      var links = document.querySelectorAll(
        ".top-nav a[data-nav], .mobile-nav-menu a[data-nav], .mobile-drawer-brand[data-nav]",
      )
      for (var i = 0; i < links.length; i++) {
        if (links[i].getAttribute("data-nav") === navKey)
          links[i].setAttribute("aria-current", "page")
      }
    }

    /* --- 文章卡片列表（首页抓随笔+杂谈；分区页抓本区） --- */
    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
      })
    }
    function sectionLabel(seg) {
      if (seg === "计算机入门指南") return "计算机专栏"
      if (seg === "随笔") return "随笔"
      if (seg === "杂谈") return "杂谈"
      return ""
    }
    function excerpt(s) {
      var t = String(s == null ? "" : s)
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
      if (t.length > 110) t = t.slice(0, 110) + "…"
      return t
    }
    function fmtDate(d) {
      if (!d) return ""
      var dt = new Date(d)
      if (isNaN(dt.getTime())) return ""
      var m = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]
      return m[dt.getMonth()] + " " + ("0" + dt.getDate()).slice(-2) + ", " + dt.getFullYear()
    }
    function wordCount(s) {
      return String(s == null ? "" : s).replace(/\s+/g, "").length
    }
    var PAGE_SIZE = 12
    function renderInto(el, ci, sections) {
      var posts = []
      Object.keys(ci).forEach(function (k) {
        var segs = k.split("/")
        if (segs[segs.length - 1] === "index") return
        var section = segs.length > 1 ? segs[0] : ""
        if (sections && sections.indexOf(section) === -1) return
        var item = ci[k] || {}
        posts.push({
          title: item.title || segs[segs.length - 1],
          url: "/" + k,
          section: section,
          text: item.content || "",
          date: item.date || "",
          desc: item.description || "",
          cover: item.cover || "",
        })
      })
      posts.sort(function (a, b) {
        var ta = a.date ? new Date(a.date).getTime() : 0
        var tb = b.date ? new Date(b.date).getTime() : 0
        if (ta !== tb) return tb - ta
        return a.url.localeCompare(b.url, undefined, { numeric: true })
      })
      if (!posts.length) {
        el.innerHTML = '<p class="latest-empty">暂无文章</p>'
        return
      }
      var page = 0
      var pages = Math.ceil(posts.length / PAGE_SIZE)
      function cardHTML(p) {
        var desc = p.desc ? String(p.desc).replace(/\s+/g, " ").trim() : excerpt(p.text)
        var meta = fmtDate(p.date)
        var wc = wordCount(p.text)
        if (wc) meta += (meta ? " · " : "") + wc + " 字"
        var inner =
          '<span class="post-card-meta">' +
          esc(meta) +
          "</span>" +
          '<span class="post-card-title">' +
          esc(p.title) +
          "</span>" +
          (desc ? '<span class="post-card-desc">' + esc(desc) + "</span>" : "")
        if (p.cover) {
          return (
            '<a class="post-card has-cover" href="' +
            esc(p.url) +
            '">' +
            '<span class="post-card-thumb"><img src="' +
            esc(p.cover) +
            '" alt="" loading="lazy"></span>' +
            '<span class="post-card-body">' +
            inner +
            "</span>" +
            "</a>"
          )
        }
        return '<a class="post-card" href="' + esc(p.url) + '">' + inner + "</a>"
      }
      function paint() {
        var start = page * PAGE_SIZE
        var slice = posts.slice(start, start + PAGE_SIZE)
        var html = '<div class="post-cards">'
        slice.forEach(function (p) {
          html += cardHTML(p)
        })
        html += "</div>"
        if (pages > 1) {
          html +=
            '<div class="post-pager">' +
            '<button type="button" class="pager-btn" data-dir="prev"' +
            (page === 0 ? " disabled" : "") +
            ">上一页</button>" +
            '<span class="pager-info">' +
            (page + 1) +
            " / " +
            pages +
            "</span>" +
            '<button type="button" class="pager-btn" data-dir="next"' +
            (page >= pages - 1 ? " disabled" : "") +
            ">下一页</button>" +
            "</div>"
        }
        el.innerHTML = html
      }
      el.onclick = function (ev) {
        var t = ev.target && ev.target.closest ? ev.target.closest(".pager-btn") : null
        if (!t || t.disabled) return
        var dir = t.getAttribute("data-dir")
        if (dir === "prev" && page > 0) page--
        else if (dir === "next" && page < pages - 1) page++
        else return
        paint()
        try {
          el.scrollIntoView({ behavior: "smooth", block: "start" })
        } catch (e) {}
      }
      paint()
    }
    // 计算机专栏页：在左栏注入“本章节目录”，只列该专栏章节
    function buildCsNav() {
      var slug = (document.body && document.body.getAttribute("data-slug")) || ""
      document.body.classList.remove("cs-page")
      var old = document.querySelector(".left.sidebar .cs-nav")
      if (old && old.parentNode) old.parentNode.removeChild(old)
      if (slug.indexOf("计算机入门指南") !== 0) return
      var side = document.querySelector(".left.sidebar")
      if (!side) return
      document.body.classList.add("cs-page")
      fetch(bp + "/static/contentIndex.json", { cache: "no-cache" })
        .then(function (r) {
          if (!r.ok) throw new Error()
          return r.json()
        })
        .then(function (d) {
          var ci = (d && d.content) || d || {}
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
              groups[sub].posts.push({ url: "/" + k, title: ci[k].title || parts[1] })
            }
          })
          groupOrder.sort(function (a, b) {
            return a.localeCompare(b, undefined, { numeric: true })
          })
          var here = decodeURIComponent(location.pathname).replace(/\/+$/, "")
          var rootUrl = "/" + rootPrefix.slice(0, -1)
          var html =
            '<div class="cs-nav"><a class="cs-nav-head" href="' + esc(rootUrl) + '">' + esc(rootTitle) + "</a>"
          groupOrder.forEach(function (sub) {
            var g = groups[sub]
            var gUrl = "/" + rootPrefix + sub
            var gActive = here === gUrl ? ' class="cs-nav-group-title active"' : ' class="cs-nav-group-title"'
            html +=
              '<div class="cs-nav-group"><a' + gActive + ' href="' + esc(gUrl) + '">' + esc(g.title) + "</a>"
            g.posts.sort(function (a, b) {
              return a.url.localeCompare(b.url, undefined, { numeric: true })
            })
            g.posts.forEach(function (p) {
              var active = here === p.url ? ' class="active"' : ""
              html +=
                "<a" + active + ' href="' + esc(p.url) + '">' + esc(p.title) + "</a>"
            })
            html += "</div>"
          })
          html += "</div>"
          var prev = side.querySelectorAll(".cs-nav")
          for (var q = 0; q < prev.length; q++) prev[q].parentNode.removeChild(prev[q])
          side.insertAdjacentHTML("afterbegin", html)
        })
        .catch(function () {})
    }

    function loadCards() {
      var boxes = []
      var home = document.getElementById("latest-posts")
      if (home) boxes.push({ el: home, sections: ["随笔", "杂谈"] })
      var list = document.querySelectorAll(".section-posts[data-section]")
      for (var i = 0; i < list.length; i++)
        boxes.push({ el: list[i], sections: [list[i].getAttribute("data-section")] })
      if (!boxes.length) return
      fetch(bp + "/static/contentIndex.json", { cache: "no-cache" })
        .then(function (r) {
          if (!r.ok) throw new Error()
          return r.json()
        })
        .then(function (d) {
          var ci = (d && d.content) || d || {}
          boxes.forEach(function (b) {
            renderInto(b.el, ci, b.sections)
          })
        })
        .catch(function () {
          boxes.forEach(function (b) {
            b.el.innerHTML = '<p class="latest-empty">文章列表加载失败</p>'
          })
        })
    }
    loadCards()
    buildCsNav()
  }

  var _cardTimer = null
  function schedule() {
    clearTimeout(_cardTimer)
    _cardTimer = setTimeout(boot, 0)
  }
  document.addEventListener("nav", schedule)
  document.addEventListener("render", schedule)
  window.addEventListener("pageshow", schedule)
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", schedule)
  else schedule()
})()
