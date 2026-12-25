var FONT_FAMILY_KEY = "fontFamily"
var FONT_CACHE_NAME = "homewardbird-fonts-v1"
export const fontOptions = [
  // bytes：静态字体的实际文件字节数。content-length 会被 Service Worker
  // 转发时剥离，作为进度百分比的分母兜底；替换字体文件后需同步更新。
  { id: "lxgw", label: "落霞文楷", file: "/fonts/lxgwwenkai-regular.woff2", bytes: 1989284 },
  { id: "noto", label: "思源黑体", file: "/fonts/noto-sans-sc-variable.woff2", bytes: 2229668 },
]

function fontFileUrl(option) {
  return (document.body.dataset.basepath || "") + option.file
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
  var total = parseInt(response.headers.get("content-length") || "0", 10) || option.bytes || 0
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
    new Response(new Blob(chunks, { type: "font/woff2" }), {
      headers: { "Content-Type": "font/woff2" },
    }),
  )
}

let currentFace
let selection = 0
const downloads = new Set()

export function refreshFontButtons() {
  for (const option of fontOptions) {
    fontIsCached(option)
      .catch(() => false)
      .then((cached) => {
        if (downloads.has(option.id)) return
        const active = document.documentElement.dataset.fontFamily === option.id
        fontButtonState(option.id, active ? "applied" : cached ? "ready" : "idle")
      })
  }
}

async function applyFont(option) {
  const request = ++selection
  const family = "HB-" + option.id
  const cache = await caches.open(FONT_CACHE_NAME)
  const response = await cache.match(fontFileUrl(option))
  if (!response) throw Error("font is not cached")
  const face = new FontFace(family, await response.arrayBuffer())
  await face.load()
  if (request !== selection) return
  if (currentFace) document.fonts.delete(currentFace)
  document.fonts.add(face)
  currentFace = face
  document.documentElement.dataset.fontFamily = option.id
  document.documentElement.style.setProperty("--hb-selected-font", '"' + family + '"', "important")
  localStorage.setItem(FONT_FAMILY_KEY, option.id)
}

function unapplyFont() {
  selection++
  if (currentFace) document.fonts.delete(currentFace)
  currentFace = undefined
  delete document.documentElement.dataset.fontFamily
  document.documentElement.style.removeProperty("--hb-selected-font")
  localStorage.removeItem(FONT_FAMILY_KEY)
  refreshFontButtons()
}

export function initFontManager() {
  const saved = localStorage.getItem(FONT_FAMILY_KEY)
  const option = fontOptions.find((item) => item.id === saved)
  if (option) applyFont(option).then(refreshFontButtons, refreshFontButtons)
  else refreshFontButtons()
}

export async function chooseFont(id, notify) {
  const option = fontOptions.find((item) => item.id === id)
  if (!option || downloads.has(id)) return
  if (document.documentElement.dataset.fontFamily === id) return unapplyFont()
  downloads.add(id)
  let cached = false
  try {
    cached = await fontIsCached(option)
    if (cached) await applyFont(option)
    else {
      fontButtonState(id, "downloading", 0)
      await downloadFont(option)
    }
  } catch {
    notify(cached ? "字体应用失败，请刷新后重试" : "字体下载失败，请稍后重试")
  } finally {
    downloads.delete(id)
    refreshFontButtons()
  }
}
