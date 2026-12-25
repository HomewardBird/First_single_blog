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
export function syncPwaInstallButton() {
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

export function installPwa() {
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
  } else if (
    /Macintosh|Mac OS X/i.test(ua) &&
    /Safari/i.test(ua) &&
    !/Chrome|CriOS|Edg/i.test(ua)
  ) {
    showPwaInstallMessage("Safari 菜单栏中选“文件”→“添加到程序坞”。")
  } else if (/Firefox/i.test(ua)) {
    showPwaInstallMessage("此浏览器不支持安装为应用；可用 Chrome 或 Edge 打开后安装。")
  } else {
    showPwaInstallMessage(
      "Chrome：点地址栏安装图标或在菜单中选“安装页面为应用”；Edge：菜单 →“应用”→“将此网站安装为应用”。",
    )
  }
}
