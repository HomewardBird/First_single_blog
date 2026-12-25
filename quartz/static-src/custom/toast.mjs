var _toastTimer = null
export function showToast(text, link, dur = 5000) {
  const cls = "toast-notification"
  var old = document.querySelector("." + cls)
  if (old) old.remove()
  if (_toastTimer) {
    clearTimeout(_toastTimer)
    _toastTimer = null
  }
  var t = document.createElement("div")
  t.className = cls
  var base =
    "position:fixed;bottom:calc(6rem + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);z-index:10050;background:rgba(255,255,255,0.85);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,0.3);border-radius:14px;padding:0.85rem 1.5rem;font-size:0.92rem;color:var(--dark);opacity:0;transition:opacity 0.4s ease;pointer-events:auto;box-shadow:0 8px 32px rgba(0,0,0,0.12)"
  t.style.cssText = base
  if (link) {
    const a = document.createElement("a")
    a.href = link
    a.style.cssText = "color:var(--secondary);font-weight:600;text-decoration:none"
    a.textContent = text
    t.appendChild(a)
  } else {
    t.textContent = text
  }
  t.setAttribute("role", "status")
  t.style.maxWidth = "90vw"
  t.style.transform = "translateX(-50%) translateY(16px)"
  t.style.display = "flex"
  t.style.alignItems = "center"
  t.style.gap = "0.8rem"
  const close = document.createElement("button")
  close.type = "button"
  close.setAttribute("aria-label", "关闭提示")
  close.textContent = "×"
  close.style.cssText =
    "background:none;border:none;font-size:1.2rem;cursor:pointer;opacity:0.5;padding:0;line-height:1;flex-shrink:0"
  close.onclick = () => {
    clearTimeout(_toastTimer)
    t.remove()
  }
  t.appendChild(close)
  document.body.appendChild(t)
  requestAnimationFrame(function () {
    t.style.opacity = "1"
    t.style.transform = "translateX(-50%)"
  })
  _toastTimer = setTimeout(function () {
    t.style.opacity = "0"
    _toastTimer = setTimeout(function () {
      if (t.parentNode) t.remove()
    }, 400)
  }, dur)
}
