// 保留文章顺序。宽屏按短列优先分配，窄屏恢复原顺序，避免移动端反复拆装卡片。
export function mountMasonry(container) {
  const wrap = container.querySelector(".post-cards")
  if (!wrap) return
  const cards = Array.from(wrap.querySelectorAll(".post-card"))
  if (!cards.length) return

  const wide = window.matchMedia("(min-width: 701px)")
  let columns
  let frame

  function layout() {
    frame = undefined
    if (!wrap.isConnected) return
    if (!wide.matches) {
      if (columns) wrap.replaceChildren(...cards)
      columns = undefined
      return
    }

    if (!columns) {
      columns = [document.createElement("div"), document.createElement("div")]
      for (const column of columns) column.className = "masonry-col"
      columns[0].append(...cards)
      wrap.replaceChildren(...columns)
    }

    // 两列等宽，先批量读完高度再移动节点。图片、字体改变高度时只调整受影响的卡片。
    const gap = parseFloat(getComputedStyle(columns[0]).rowGap) || 0
    const heights = [0, 0]
    const groups = [[], []]
    for (const card of cards) {
      const side = heights[0] <= heights[1] ? 0 : 1
      groups[side].push(card)
      heights[side] += card.offsetHeight + gap
    }
    columns.forEach((column, side) => {
      groups[side].forEach((card, index) => {
        const current = column.children[index]
        if (current !== card) column.insertBefore(card, current || null)
      })
    })
  }

  function schedule() {
    if (frame === undefined) frame = requestAnimationFrame(layout)
  }

  layout()
  const observer = window.ResizeObserver && new ResizeObserver(schedule)
  if (observer) {
    for (const card of cards) observer.observe(card)
  } else {
    window.addEventListener("resize", schedule)
    wrap.addEventListener("load", schedule, true)
  }
  wide.addEventListener("change", schedule)

  return () => {
    observer?.disconnect()
    wide.removeEventListener("change", schedule)
    window.removeEventListener("resize", schedule)
    wrap.removeEventListener("load", schedule, true)
    if (frame !== undefined) cancelAnimationFrame(frame)
  }
}
