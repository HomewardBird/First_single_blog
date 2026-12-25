const backgrounds = {
  white: ["纯白", "rgba(250,248,248,0.95)"],
  cream: ["米白", "rgba(252,244,230,0.95)"],
  gray: ["浅灰", "rgba(200,200,200,0.95)"],
  blue: ["雾蓝", "rgba(210,225,240,0.95)"],
  dark: ["深灰", "rgba(30,30,32,0.95)"],
  black: ["纯黑", "rgba(10,10,10,0.98)"],
}
const fontColors = {
  auto: "自动",
  gray: "灰色",
  sepia: "复古",
  blue: "蓝调",
}
const sizes = { small: "14px", medium: "16px", large: "19px" }

function isDark() {
  const root = document.documentElement
  return root.dataset.theme === "dark" || root.getAttribute("saved-theme") === "dark"
}
function readingKey() {
  return isDark() ? "bgColorContentDark" : "bgColorContent"
}

function fillRow(row, ids, type) {
  if (!row || row.dataset.options === ids.join(",")) return
  row.dataset.options = ids.join(",")
  row.replaceChildren(
    ...ids.map((id) => {
      const button = document.createElement("button")
      button.type = "button"
      button.className = "hb-" + type + "-btn"
      button.dataset[type] = id
      if (type === "bg") button.style.setProperty("--swatch", backgrounds[id][1])
      button.textContent = type === "bg" ? backgrounds[id][0] : fontColors[id]
      return button
    }),
  )
}

// 重建菜单、切页和切换主题都从同一份偏好恢复。另一主题不可用的选项只暂时回退。
export function syncAppearance() {
  const root = document.documentElement
  const body = document.body
  const dark = isDark()
  const colors = dark ? ["auto", "sepia", "blue"] : ["auto", "gray", "sepia", "blue"]
  const options = dark ? ["dark", "black"] : ["white", "cream", "gray", "blue"]
  const saved = localStorage.getItem("fontColor")
  // 旧版深色和浅色文字与自动模式同色，按自动显示，不重写旧偏好。
  const color = colors.includes(saved) ? saved : "auto"
  const savedSize = localStorage.getItem("fontSize")
  const size = Object.hasOwn(sizes, savedSize) ? savedSize : "medium"
  const slug = body.dataset.slug || location.pathname.replace(/^\/|\/$/g, "")
  const home = !slug || slug === "index" || slug === "index.html"
  const key = readingKey()
  // 旧版共用一个键。先迁移深色选项，再允许用户独立更改浅色底色。
  const legacy = localStorage.getItem("bgColorContent")
  if (["black", "dark"].includes(legacy) && !localStorage.getItem("bgColorContentDark")) {
    localStorage.setItem("bgColorContentDark", legacy)
  }
  const savedBackground = localStorage.getItem(key)
  const reading = options.includes(savedBackground) ? savedBackground : dark ? "dark" : "cream"
  const background = home ? (dark ? "dark" : "white") : reading
  body.dataset.bgColor = background
  const overlay = document.getElementById("bg-overlay")
  if (overlay) overlay.style.background = backgrounds[background][1]
  if (size === savedSize) root.style.fontSize = sizes[size]
  for (const key of Object.keys(fontColors)) body.removeAttribute("data-font-" + key)
  body.removeAttribute("data-bg-light")
  body.removeAttribute("data-bg-dark")
  const attr = color === "auto" ? (dark ? "bg-dark" : "bg-light") : "font-" + color
  body.setAttribute("data-" + attr, "true")
  let meta = document.querySelector('meta[name="theme-color"]')
  if (!meta) {
    meta = document.createElement("meta")
    meta.name = "theme-color"
    document.head.appendChild(meta)
  }
  meta.content = dark ? "#161618" : "#faf8f8"

  const menu = document.getElementById("hamburger-menu")
  if (!menu) return
  fillRow(menu.querySelector(".hb-fc-row"), colors, "fc")
  fillRow(menu.querySelector(".hb-bg-row"), options, "bg")
  for (const [type, active] of [
    ["sz", size],
    ["fc", color],
    ["bg", reading],
  ]) {
    for (const button of menu.querySelectorAll("button[data-" + type + "]")) {
      const selected = button.dataset[type] === active
      // 初次访问沿用原有中性外观，辅助技术也能读到实际生效的默认字号。
      button.classList.toggle("active", selected && (type !== "sz" || savedSize === size))
      button.setAttribute("aria-pressed", String(selected))
    }
  }
}

// 外观选项会随主题替换，事件只绑定在菜单上一次。
export function handleAppearanceClick(event) {
  const button = event.target.closest("button")
  if (!button) return
  const { sz, fc, bg } = button.dataset
  if (sz) localStorage.setItem("fontSize", sz)
  else if (fc) localStorage.setItem("fontColor", fc)
  else if (bg) {
    localStorage.setItem(readingKey(), bg)
  } else return
  syncAppearance()
}
