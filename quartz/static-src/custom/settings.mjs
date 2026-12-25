import { fontOptions } from "./fonts.mjs"
import { getBp } from "./navigation.mjs"
export function buildMenuHTML() {
  var fHtml = [
    { sz: "small", l: "A\u207B" },
    { sz: "medium", l: "A" },
    { sz: "large", l: "A\u207A" },
  ]
    .map(function (b) {
      return '<button class="hb-font-btn" data-sz="' + b.sz + '">' + b.l + "</button>"
    })
    .join("")

  return [
    '<div class="hb-header">',
    '<div class="hb-title">设置</div>',
    '<button id="hamburger-close-btn" class="hb-close-btn" type="button" aria-label="关闭菜单">✕</button>',
    "</div>",
    '<div class="hb-section hb-install-section">',
    '<div class="hb-install-card">',
    '<img class="hb-install-icon" src="' +
      getBp() +
      '/static/pwa-icon-192-v19.png" alt="" aria-hidden="true">',
    '<div class="hb-install-copy"><strong>羽栖</strong><span>安装到桌面</span></div>',
    '<button id="pwa-install-btn" class="hb-install-btn" type="button">安装</button>',
    "</div>",
    '<div id="pwa-install-help" class="hb-install-help" role="status" aria-live="polite" hidden></div>',
    "</div>",
    '<div class="hb-section"><div class="hb-title">🔅 外观</div>',
    '<div class="hb-sub">字体大小</div><div class="hb-row">',
    fHtml,
    "</div>",
    '<div class="hb-sub">文字颜色</div><div class="hb-row hb-fc-row"></div>',
    '<div class="hb-sub">阅读页背景</div><div class="hb-row hb-bg-row"></div>',
    "</div>",
    '<div class="hb-section hb-font-manager"><button class="hb-title hb-font-manager-toggle" type="button" aria-expanded="false">字体管理<span aria-hidden="true">⌄</span></button>',
    '<div class="hb-font-manager-list" hidden>',
    fontOptions
      .map(function (o) {
        return (
          '<div class="hb-font-item"><div><strong>' +
          o.label +
          '</strong><span class="hb-font-status" data-font="' +
          o.id +
          '">未下载</span></div><button class="hb-font-manager-btn" type="button" data-font="' +
          o.id +
          '">下载</button><progress class="hb-font-progress" data-font="' +
          o.id +
          '" max="100" value="0" hidden></progress></div>'
        )
      })
      .join(""),
    "</div></div>",
  ].join("")
}
