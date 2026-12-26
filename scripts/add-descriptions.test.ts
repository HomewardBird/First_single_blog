import assert from "node:assert/strict"
import test from "node:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
// @ts-ignore Node 直接运行的维护脚本。
import { updateDescriptions, withDescription } from "./add-descriptions.mjs"

test("补摘要保留 BOM、换行、注释与正文，重复运行不覆盖作者摘要", () => {
  const body = "\r\n原文  \r\n---\r\n"
  const header = "\uFEFF---\r\ntitle: 标题 # 保留\r\n"
  for (const source of [body, header + "---\r\n" + body]) {
    const result = withDescription(source, "内容: #1")
    assert.ok(result.endsWith(body))
    assert.ok(result.includes('description: "内容: #1"\r\n'))
    if (source.startsWith("\uFEFF")) assert.ok(result.startsWith(header))
    assert.equal(withDescription(result, "覆盖"), result)
  }
  const original = "---\ndescription: |\n  第一行\n  第二行\n---\n正文"
  assert.equal(withDescription(original, "覆盖"), original)
})

test("默认预览，文件缺失或元数据异常时在首次写入前停止", (t) => {
  const root = mkdtempSync(join(tmpdir(), "hb-desc-"))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const a = join(root, "a.md")
  const b = join(root, "b.md")
  const entries = { [a]: "摘要", [b]: "已有" }
  writeFileSync(a, "原文")
  assert.throws(() => updateDescriptions(entries, true), /ENOENT/)
  writeFileSync(b, "---\ntitle: 错误")
  assert.throws(() => updateDescriptions(entries, true), /未闭合/)
  writeFileSync(b, "---\ndescription: 保留\n---\n")
  assert.equal(updateDescriptions(entries), 1)
  assert.equal(readFileSync(a, "utf8"), "原文")
  assert.equal(updateDescriptions(entries, true), 1)
  assert.equal(readFileSync(a, "utf8"), '---\ndescription: "摘要"\n---\n\n原文')
  assert.equal(updateDescriptions(entries, true), 0)
})
