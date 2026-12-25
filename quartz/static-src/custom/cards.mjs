export function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  })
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
export const PAGE_SIZE = 12

// 预渲染和浏览器共用固定的 URL 排序，避免发布时间相同的卡片随系统语言换位。
// 仅比较链接，不改变访客看到的日期格式。
const urlOrder = new Intl.Collator("en-US", { numeric: true })

export function collectPosts(ci, sections) {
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
    return urlOrder.compare(a.url, b.url)
  })
  return posts
}

export function cardPage(posts, page, basePath) {
  if (!posts.length) return '<p class="latest-empty">暂无文章</p>'
  const pages = Math.ceil(posts.length / PAGE_SIZE)
  function cardHTML(p, index) {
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
      var coverSrc = p.cover
      var coverPath = coverSrc.split(/[?#]/)[0]
      if (coverPath.startsWith("/images/")) {
        coverSrc =
          basePath +
          "/static/covers/" +
          coverPath.slice("/images/".length).replace(/\.[^.]+$/, ".webp")
      }
      // Keep the original artwork available on dense screens.
      const original = coverPath.startsWith("/images/") ? basePath + p.cover : ""
      const srcset = original ? ' srcset="' + esc(original.replaceAll(" ", "%20")) + ' 1.5x"' : ""
      return (
        '<a class="post-card has-cover" href="' +
        esc(p.url) +
        '">' +
        '<span class="post-card-thumb"><img src="' +
        esc(coverSrc) +
        '"' +
        srcset +
        ' alt="" decoding="async" loading="' +
        (index < 2 ? "eager" : "lazy") +
        '"></span>' +
        '<span class="post-card-body">' +
        inner +
        "</span>" +
        "</a>"
      )
    }
    return '<a class="post-card" href="' + esc(p.url) + '">' + inner + "</a>"
  }

  var start = page * PAGE_SIZE
  var slice = posts.slice(start, start + PAGE_SIZE)
  var html = '<div class="post-cards">'
  slice.forEach(function (p, index) {
    html += cardHTML(p, index)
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
  return html
}
