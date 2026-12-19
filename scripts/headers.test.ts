// 校验 content/_headers 里不会出现互相冲突的缓存规则。
//
// 托管方解析 _headers 的规则（见 Cloudflare Pages 文档）：
//   1. 一条请求命中的所有规则都会生效，按文件中的先后顺序应用；
//   2. 同名响应头出现多次时，值会用逗号拼接，而不是后者覆盖前者；
//   3. 要覆盖先前的值，必须在后面的规则里先用「! 响应头」解绑。
// 对 Cache-Control 来说，拼接后会出现两个 max-age，浏览器取第一个，
// 结果与文件里的意图相反，而且不会报任何错。sw.js 曾经因此被缓存了一年。
import test from "node:test"
import assert from "node:assert"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const rules = parseHeaders(
  readFileSync(fileURLToPath(new URL("../content/_headers", import.meta.url)), "utf8"),
)

test("_headers 的解析结果非空，且包含全局规则", () => {
  assert.ok(rules.length > 10)
  assert.ok(rules.some((r) => r.pattern === "/*"))
})

test("sw.js 只得到 no-cache，不会带上 /*.js 的一年缓存", () => {
  const values = resolve("/sw.js", "Cache-Control")
  assert.deepEqual(values, ["public, no-cache"])
})

test("带内容哈希的 js 仍然长期缓存", () => {
  assert.deepEqual(resolve("/postscript-92b4f756.js", "Cache-Control"), [
    "public, max-age=31536000, immutable",
  ])
  assert.deepEqual(resolve("/index-8be786a1.css", "Cache-Control"), [
    "public, max-age=31536000, immutable",
  ])
})

test("字体文件只应用一条一周缓存规则", () => {
  assert.deepEqual(resolve("/fonts/lxgwwenkai-regular.woff2", "Cache-Control"), [
    "public, max-age=604800",
  ])
})

test("nested assets have one policy and fixed URLs remain revalidatable", () => {
  assert.ok(matches("/*.woff2", "/static/fonts/banner-abc.woff2"))
  for (const path of ["/static/fonts/banner-abc.woff2", "/static/resource-after-abc.js"]) {
    assert.deepEqual(resolve(path, "Cache-Control"), ["public, max-age=31536000, immutable"])
  }
  assert.deepEqual(resolve("/images/随笔/cover.webp", "Cache-Control"), ["public, max-age=86400"])
  assert.deepEqual(resolve("/static/custom.js", "Cache-Control"), ["public, no-cache"])
  assert.deepEqual(resolve("/static/contentIndexSlim.json", "Cache-Control"), [
    "public, max-age=0, must-revalidate",
  ])
})

test("任何路径的 Cache-Control 都只出现一次", () => {
  // 覆盖文件里出现的每条规则路径，以及若干固定路径。
  const paths = [
    ...rules.map((r) => r.pattern.replace(/\*/g, "x")),
    "/",
    "/index.html",
    "/sw.js",
    "/static/custom.js",
    "/static/contentIndex.json",
    "/quotes.json",
    "/fonts/a.ttf",
    "/images/a.webp",
    "/static/fonts/a.woff2",
  ]
  const offenders = []
  for (const path of paths) {
    if (resolve(path, "Cache-Control").length > 1) offenders.push(path)
  }
  assert.deepEqual(offenders, [])
})

// ---- 极简实现：只支持本文件用到的语法（字面路径、单个 * 通配、! 解绑） ----

type Rule = { pattern: string; headers: { name: string; value: string | null }[] }

function parseHeaders(text: string): Rule[] {
  const out: Rule[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd()
    if (!line.trim() || line.trimStart().startsWith("#")) continue
    if (!/^\s/.test(raw)) {
      out.push({ pattern: line.trim(), headers: [] })
      continue
    }
    const match = /^(!?)\s*([A-Za-z0-9-]+)\s*(?::\s*(.*))?$/.exec(line.trim())
    assert.ok(match && out.length > 0, `无法解析的行: ${raw}`)
    const detach = match[1] === "!"
    assert.ok(detach || match[3] !== undefined, `无法解析的行: ${raw}`)
    out
      .at(-1)!
      .headers.push({ name: match[2].toLowerCase(), value: detach ? null : match[3]!.trim() })
  }
  return out
}

function matches(pattern: string, path: string): boolean {
  // Pages splats can span multiple path segments.
  const escaped = pattern
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*")
  return new RegExp(`^${escaped}$`).test(path)
}

/** 返回某条请求最终收到的某个响应头的全部值（已按解绑规则处理）。 */
function resolve(path: string, headerName: string): string[] {
  const name = headerName.toLowerCase()
  const values: string[] = []
  for (const rule of rules) {
    if (!matches(rule.pattern, path)) continue
    for (const header of rule.headers) {
      if (header.name !== name) continue
      if (header.value === null) values.length = 0
      else values.push(header.value)
    }
  }
  return values
}
