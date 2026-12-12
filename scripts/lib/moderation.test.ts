import test from "node:test"
import assert from "node:assert"
import { containsBannedWord, normalize, getRepository } from "./moderation"
import { MODERATION_MARKER } from "./notice"

test("normalize 使用 NFKC 并移除标点、空白和大小写差异", () => {
  assert.equal(normalize("  ＡＢＣ，测试! "), "abc测试")
})

test("containsBannedWord 支持普通词和正则词", () => {
  assert.deepEqual(
    containsBannedWord("这里包含 forbid 和不合规内容", ["forbid", "/不合.{1}内容/"]),
    ["forbid", "/不合.{1}内容/"],
  )
})

test("containsBannedWord 对无效正则回退为普通子串匹配", () => {
  assert.deepEqual(containsBannedWord("包含 [abc 内容", ["/[abc/"]), ["/[abc/"])
})

test("getRepository 优先读取 GITHUB_REPOSITORY", () => {
  const previous = process.env.GITHUB_REPOSITORY
  process.env.GITHUB_REPOSITORY = "Example/Blog"
  assert.deepEqual(getRepository(), { owner: "Example", name: "Blog" })
  if (previous === undefined) delete process.env.GITHUB_REPOSITORY
  else process.env.GITHUB_REPOSITORY = previous
})

test("审核通知包含隐藏标记且不会暴露具体词库", () => {
  assert.equal(MODERATION_MARKER, "<!-- hb-moderation:warning -->")
  assert.ok(!MODERATION_MARKER.includes("forbid"))
})
