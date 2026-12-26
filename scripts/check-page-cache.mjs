import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"

// 独立生产构建，所有测试文章、输出都放在一次性目录内。不要并行运行其他构建。
const root = mkdtempSync("page-check-")
const input = join(root, "source")
const cache = join(
  ".quartz-cache/hb-pages",
  createHash("sha256").update(resolve(input)).digest("hex") + ".json",
)
const post = "文章/杭州雪夜"
const moved = "文章/新地址"
function write(slug, title, body, properties = "", modified = "2025-05-03") {
  writeFileSync(
    join(input, slug + ".md"),
    `---
title: ${title}
modified: ${modified}T12:00:00.000Z
${properties}
---
${body}
`,
  )
}
function build(full) {
  const out = join(root, full ? "full" : "incremental")
  const log = execFileSync(
    process.execPath,
    ["quartz/bootstrap-cli.mjs", "build", "-d", input, "-o", out],
    {
      encoding: "utf8",
      windowsHide: true,
      env: {
        ...process.env,
        HB_OG_CACHE_DIR: join(root, "og-cache"),
        HB_NO_CACHE: full ? "1" : "0",
      },
    },
  )
  const ogStats = log.match(/分享图 命中 (\d+)，生成 (\d+)/)
  const stats = log.match(/普通页面 命中 (\d+)，生成 (\d+)/)
  if (!full) {
    assert.ok(stats, log)
    console.log(stats[0])
    assert.ok(Number(stats[1]) + Number(stats[2]) >= 2, log)
  } else assert.equal(stats, null)
  const names = readdirSync(out, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) =>
      join(e.parentPath, e.name)
        .slice(out.length + 1)
        .replaceAll("\\", "/"),
    )
    .sort()
  const read = (name) => readFileSync(join(out, name), "utf8")
  const bytes = (name) => readFileSync(join(out, name))
  return { names, read, bytes, hits: Number(stats?.[1]), ogHits: Number(ogStats?.[1]) }
}
function check(label, slug = "", title = "") {
  console.log(label)
  const actual = build(false)
  const full = build(true)
  assert.deepEqual(actual.names, full.names)
  for (const name of actual.names.filter((n) => n.endsWith("-og-image.webp")))
    assert.ok(actual.bytes(name).equals(full.bytes(name)), name + " 与完整构建不一致")
  if (label !== "初始" && label !== "缓存损坏") assert.ok(actual.hits >= 1, label)
  else assert.equal(actual.hits, 0)
  for (const name of actual.names.filter((n) => n.endsWith(".html"))) {
    const a = actual.read(name),
      b = full.read(name)
    if (a !== b) {
      let i = 0
      while (a[i] === b[i]) i++
      console.log(name, a.slice(i - 55, i + 70), b.slice(i - 55, i + 70))
    }
    assert.ok(a === b, name + " 与完整渲染不一致")
  }
  for (const name of ["static/contentIndex.json", "static/contentIndexSlim.json"]) {
    const index = JSON.parse(actual.read(name))
    // 自动生成的标签页日期取本轮运行时刻，文章日期仍严格比较。
    const stable = (text) =>
      Object.fromEntries(
        Object.entries(JSON.parse(text)).map(([k, v]) => [
          k,
          k.startsWith("tags/") ? { ...v, date: undefined } : v,
        ]),
      )
    assert.deepEqual(stable(actual.read(name)), stable(full.read(name)))
    if (slug) assert.equal(index[slug].title, title)
    for (const old of [post, moved]) if (old !== slug) assert.ok(!(old in index))
  }
  for (const path of [post, moved]) {
    assert.equal(actual.names.includes(path + ".html"), path === slug)
    assert.equal(
      decodeURI(actual.read("sitemap.xml")).includes("/" + path + "</loc>"),
      path === slug,
    )
    assert.equal(
      decodeURI(actual.read("index.xml")).includes("/" + path + "</link>"),
      path === slug,
    )
  }
  assert.equal(actual.names.includes("随笔/杭州雪夜.html"), slug === post)
  for (const name of ["index.html", "文章/index.html", "target.html"]) {
    const html = actual.read(name)
    for (const expected of ["新增文章", "修改标题"])
      assert.equal(html.includes(expected), expected === title, name + " " + expected)
  }
  if (slug) assert.ok(actual.read(slug + ".html").includes("测试正文"))
  return actual
}

try {
  mkdirSync(join(input, "文章"), { recursive: true })
  write("index", "测试站", '<div id="latest-posts"></div>')
  write("文章/index", "测试归档", '<div id="article-archive"></div>')
  write("target", "被链接的页面", "固定正文")
  write("unchanged", "始终不变", "保持不变")
  write("文章/固定", "固定页面", "测试面包屑")
  check("初始")
  const body = "测试正文 [[target]]"
  write(post, "新增文章", body, "created: 2025-05-03\ntags: [旧标签]")
  const added = check("新增", post, "新增文章")
  assert.ok(added.names.includes("tags/旧标签.html"))
  assertWritingDate(added)
  write(post, "新增文章", body + " 仅正文更新", "created: 2025-05-03\ntags: [旧标签]", "2026-05-03")
  const edited = check("只改正文", post, "新增文章")
  assertWritingDate(edited)
  function assertWritingDate(site) {
    assert.equal(site.read(post + ".html").match(/<time [^>]*>([^<]*)/)?.[1], "2025年5月3日")
    assert.ok(site.read("index.html").includes("2025年5月3日"))
    assert.ok(site.read("文章/index.html").includes('datetime="2025-05-03"'))
    assert.ok(!site.read("文章/固定.html").includes("<time "))
    assert.equal(JSON.parse(site.read("static/contentIndexSlim.json"))["文章/固定"].date, undefined)
  }
  assert.equal(edited.hits, 3)
  assert.ok(edited.ogHits >= 3, "未复用其他文章的分享图")
  assert.ok(edited.read(post + ".html").includes("仅正文更新"))
  write("文章/index", "新栏目名", '<div id="article-archive"></div>')
  write(post, "修改标题", body + " 改后", "tags: [新标签]")
  const changed = check("修改", post, "修改标题")
  assert.ok(changed.read(post + ".html").includes("改后"))
  assert.ok(changed.read("文章/固定.html").includes("新栏目名"))
  assert.ok(!changed.names.includes("tags/旧标签.html"))
  assert.ok(changed.names.includes("tags/新标签.html"))
  rmSync(join(input, post + ".md"))
  write(moved, "修改标题", body, "socialImage: custom.webp")
  const renamed = check("改名", moved, "修改标题")
  assert.ok(!renamed.names.includes(moved + "-og-image.webp"))
  write(moved, "修改标题", body, "draft: true")
  check("转为草稿")
  write(moved, "修改标题", body)
  writeFileSync(cache, "invalid")
  check("缓存损坏", moved, "修改标题")
  rmSync(join(input, moved + ".md"))
  check("删除")
  console.log("增量页面与完整构建对照通过")
} finally {
  rmSync(cache, { force: true })
  rmSync(root, { recursive: true, force: true, maxRetries: 3 })
}
