// 仅在 Quartz 组件闭包内提供插件用到的三种操作，不修改浏览器的存储对象。
function scopedStorage(name) {
  const temporary = new Map()
  let notified = false

  function save(key, value) {
    try {
      if (value === null) window[name].removeItem(key)
      else window[name].setItem(key, value)
      temporary.delete(key)
    } catch {
      // 写失败时，临时选择优先于旧偏好。null 表示本次访问中已删除。
      temporary.set(key, value)
      if (
        !notified &&
        /^(fontSize|fontColor|fontFamily|bgColorContent|bgColorContentDark)$/.test(key)
      ) {
        notified = true
        window.__hbToast?.("浏览器无法保存设置，刷新后可能需要重新选择。")
      }
    }
  }

  return {
    getItem(key) {
      if (temporary.has(key)) return temporary.get(key)
      try {
        return window[name].getItem(key)
      } catch {
        return null
      }
    },
    setItem(key, value) {
      save(key, String(value))
    },
    removeItem(key) {
      save(key, null)
    },
  }
}

const localStorage = scopedStorage("localStorage")
const sessionStorage = scopedStorage("sessionStorage")
