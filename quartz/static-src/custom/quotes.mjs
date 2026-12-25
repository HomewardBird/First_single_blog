var RECENT_QUOTES_KEY = "homewardbird-recent-quotes"
var RECENT_QUOTES_LIMIT = 5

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
//  引言：按访客本地日期筛选候选，逐句等概率抽取，并避开最近 5 条
//  - 节日/节气句仅在命中日期出现；其余候选为当季句与通用句
//  - quotes.json 里无 tags = 通用；标签取值见该文件
// ====================================================================
// 农历数据表（1900-2100）：低 4 位闰月，位 4-15 为各月大小，
// 位 16 为闰月大小；公开的常用农历数据表
var LUNAR_INFO = [
  19416, 19168, 42352, 21717, 53856, 55632, 91476, 22176, 39632, 21970, 19168, 42422, 42192, 53840,
  119381, 46400, 54944, 44450, 38320, 84343, 18800, 42160, 46261, 27216, 27968, 109396, 11104,
  38256, 21234, 18800, 25958, 54432, 59984, 28309, 23248, 11104, 100067, 37600, 116951, 51536,
  54432, 120998, 46416, 22176, 107956, 9680, 37584, 53938, 43344, 46423, 27808, 46416, 86869, 19872,
  42416, 83315, 21168, 43432, 59728, 27296, 44710, 43856, 19296, 43748, 42352, 21088, 62051, 55632,
  23383, 22176, 38608, 19925, 19152, 42192, 54484, 53840, 54616, 46400, 46752, 103846, 38320, 18864,
  43380, 42160, 45690, 27216, 27968, 44870, 43872, 38256, 19189, 18800, 25776, 29859, 59984, 27480,
  23232, 43872, 38613, 37600, 51552, 55636, 54432, 55888, 30034, 22176, 43959, 9680, 37584, 51893,
  43344, 46240, 47780, 44368, 21977, 19360, 42416, 86390, 21168, 43312, 31060, 27296, 44368, 23378,
  19296, 42726, 42208, 53856, 60005, 54576, 23200, 30371, 38608, 19195, 19152, 42192, 118966, 53840,
  54560, 56645, 46496, 22224, 21938, 18864, 42359, 42160, 43600, 111189, 27936, 44448, 84835, 37744,
  18936, 18800, 25776, 92326, 59984, 27424, 108228, 43744, 37600, 53987, 51552, 54615, 54432, 55888,
  23893, 22176, 42704, 21972, 21200, 43448, 43344, 46240, 46758, 44368, 21920, 43940, 42416, 21168,
  45683, 26928, 29495, 27296, 44368, 84821, 19296, 42352, 21732, 53600, 59752, 54560, 55968, 92838,
  22224, 19168, 43476, 42192, 53584, 62034, 54560,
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

let pending
let target

async function fetchQuotes(base) {
  const initial = window.__hbQuoteRequest
  delete window.__hbQuoteRequest
  const response = await (initial ??
    fetch(base + "/quotes.json", { signal: AbortSignal.timeout?.(5000) }))
  if (!response?.ok) throw Error("quotes unavailable")
  const quotes = await response.json()
  if (!Array.isArray(quotes) || !quotes.length) throw Error("empty quotes")
  return quotes
}

// 用户可能在请求完成前离开再回到首页。只让当前节点更新引言和历史记录。
export async function loadDailyQuote(base) {
  const el = document.getElementById("random-quote")
  if (!el || target === el) return
  target = el
  pending ??= fetchQuotes(base).catch(() => {
    pending = undefined
    return null
  })
  const quotes = await pending
  if (el !== target || !el.isConnected) return
  // 离线换句可能需要未缓存的字体分片。沿用上次的引言，且不挤占近期记录。
  const offline = navigator.onLine === false
  const recent = offline && getRecentQuoteTexts().at(-1)
  const previous = recent && quotes?.find((item) => item.text === recent)
  const quote = previous || (quotes && pickDailyQuote(quotes))
  if (offline && !previous) el.style.fontFamily = "serif"
  if (!quote) target = undefined
  el.textContent = "「 " + (quote?.text || "欢迎你的到来") + " 」"
  el.title = quote?.source || ""
}

document.addEventListener("prenav", () => {
  target = undefined
})
