import assert from "node:assert/strict"
import { mkdtemp, readFile, readdir, rm, writeFile, mkdir } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"
import sharp from "sharp"
// @ts-ignore 生产脚本直接由 Node 加载。
import { mediaCache } from "./media-cache.mjs"
// @ts-ignore 生产脚本直接由 Node 加载。
import { optimizeArticleImages } from "./optimize-article-images.mjs"

test("标题字符、字体或配置变化、缓存损坏时重建，失败不覆盖有效缓存", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "hb-cache-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  const cache = mediaCache("test", root)
  let calls = 0
  const generate = (inputs: string[]) => cache.get(0, inputs, () => Buffer.from(String(++calls)))
  const a = ["font", "标题", "woff2"]
  assert.equal(String(await generate(a)), "1")
  assert.equal(String(await generate(a)), "1")
  const b = ["font", "新标题", "woff2"]
  await assert.rejects(
    cache.get(0, b, async () => {
      throw new Error("failed")
    }),
    /failed/,
  )
  assert.equal(String(await generate(a)), "1")
  assert.equal(String(await generate(b)), "2")
  assert.equal(String(await generate(["font2", "新标题", "woff2"])), "3")
  const c = ["font2", "新标题", "woff"]
  assert.equal(String(await generate(c)), "4")
  const files = await readdir(root)
  assert.equal(files.length, 1)
  await writeFile(join(root, files[0]), Buffer.alloc(100))
  assert.equal(String(await generate(c)), "5")
})

test("纯文字变动复用预览，同名替换和修改宽度只重算受影响的图片", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "hb-incremental-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, "images"))
  const image = (file: string, color: string) =>
    sharp({ create: { width: 1800, height: 900, channels: 3, background: color } }).toFile(
      join(root, "images", file),
    )
  await image("a.jpg", "#456789")
  await image("b.jpg", "#123456")
  const build = async (text: string, width: number, hits: number) => {
    const cache = mediaCache("preview", join(root, "cache"))
    const page = join(root, "index.html")
    await writeFile(
      page,
      `<article>${text}<img src="/images/a.jpg" width="${width}"><img src="/images/b.jpg" width="300"></article>`,
    )
    await optimizeArticleImages(root, cache)
    assert.deepEqual(cache.stats, { hits, misses: 4 - hits })
    return readFile(page, "utf8")
  }
  const before = await build("原文", 300, 0)
  assert.match(before, /data-hb-preview/)
  await rm(join(root, "static/previews"), { recursive: true })
  const edited = await build("修改", 300, 4)
  assert.equal(edited, before.replace("原文", "修改"))
  for (const [, file] of edited.matchAll(/\/static\/previews\/(\w+\.webp)/g))
    assert.ok((await readFile(join(root, "static/previews", file))).length)
  await image("a.jpg", "#987654")
  const replaced = await build("修改", 300, 2)
  assert.notEqual(replaced.match(/a.jpg\?v=\w+/)?.[0], edited.match(/a.jpg\?v=\w+/)?.[0])
  assert.match(await build("修改", 450, 2), /900w/)
})
