;(function () {
  var _bp = ""
  function getBp() {
    if (!_bp) {
      var b = document.body
      _bp = (b && b.getAttribute("data-basepath")) || ""
    }
    return _bp
  }
  function createToast(text, link, dur, cls) {
    var t = window.__hbCreateToast
    if (t) t(text, link, dur, cls)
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

  function initMusic() {
    var savedVol = localStorage.getItem("musicVolume")
    if (savedVol !== null) audio.volume = parseFloat(savedVol)
    if (localStorage.getItem("musicLoop") === "1") audio.loop = true
    if (window.__hbSyncMusicUI) window.__hbSyncMusicUI()
    window.__music.onChange(function (st) {
      var pb = document.querySelector(".hb-music-play")
      if (pb) pb.textContent = st.playing ? "⏸" : "▶"
      var tn = document.querySelector(".hb-music-track")
      if (tn) tn.textContent = st.track || "未播放"
    })
    if (window.__hbSyncMusicUI) window.__hbSyncMusicUI()
  }
  window.__musicLoaded = true
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMusic)
  } else {
    initMusic()
  }
  document.addEventListener("nav", function () {
    if (window.__hbSyncMusicUI) window.__hbSyncMusicUI()
  })
})()
