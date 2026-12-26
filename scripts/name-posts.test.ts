import assert from "node:assert/strict"
import test from "node:test"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
// @ts-ignore Node 直接运行的维护脚本。
import { namePosts } from "./name-posts.mjs"

test("仅发送新文章标题，拒绝冲突并持久化一次", async t => {
  const root = mkdtempSync(join(tmpdir(), "names-"))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const dir = join(root, "文章")
  mkdirSync(dir)
  const file = join(dir, "新.md")
  const raw = "\uFEFF---\r\ntitle: 秋雨\r\n---\r\n正文"
  writeFileSync(file, raw)
  writeFileSync(join(dir, "旧.md"), "---\nenglishTitle: Soft Rain\n---\n")
  writeFileSync(join(dir, "草稿.md"), "---\ndraft: true\n---\n")
  assert.equal(await namePosts(root, ""), 1)
  let calls = 0
  const mock = (slug: string) => (_url: string, init: RequestInit) => {
    calls++
    const messages = JSON.parse(String(init.body)).messages
    assert.deepEqual(JSON.parse(messages[1].content), { title: "秋雨" })
    return Response.json({ choices: [{ finish_reason: "stop", message: { content: slug } }] })
  }
  for (const bad of ["soft-rain", "index", "../abc", "a-b-c"]) {
    await assert.rejects(namePosts(root, "test", mock(bad)), /无效或重复/)
    assert.equal(readFileSync(file, "utf8"), raw)
  }
  await namePosts(root, "test", mock("autumn-rain"))
  assert.equal(readFileSync(file, "utf8"), raw.replace("title:", 'englishSlug: "autumn-rain"\r\ntitle:'))
  assert.equal(await namePosts(root, "test", mock("unused")), 0)
  assert.equal(calls, 5)
})
