import assert from "node:assert/strict"
import test from "node:test"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import sharp from "sharp"
// @ts-ignore The production build runs this module directly in Node.
import { optimizeArticleImages } from "./optimize-article-images.mjs"

test("正文按显示尺寸生成高清预览，保留图源、锚点和自定义图片", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "hb-previews-"))
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 4 }))
  await mkdir(join(root, "images"))
  await mkdir(join(root, "post"))
  const image = sharp({ create: { width: 2400, height: 1600, channels: 3, background: "#38546a" } })
  for (const file of ["a.jpg", "b.webp", "图.png"]) {
    await image.clone().toFile(join(root, "images", file))
  }
  await image
    .clone()
    .resize(250)
    .toFile(join(root, "images", "small.jpg"))
  const file = join(root, "post/index.html")
  const other = '<img src="../images/a.jpg" width="300" srcset="custom.jpg 2x">'
  await writeFile(
    file,
    `<body><img src="../images/a.jpg" width="320"><article>
    <img src="../images/a.jpg#center" width="320">
    <img src="../images/b.webp" width="700">
    <img src="/images/%E5%9B%BE.png">
    <img src="../images/small.jpg" width="320">
    <img src="https://example.org/external.jpg" width="320">
    ${other}</article></body>`,
  )
  await optimizeArticleImages(root)
  const html = await readFile(file, "utf8")
  const doc = new JSDOM(html).window.document
  const previews = [...doc.querySelectorAll<HTMLImageElement>("img[data-hb-preview]")]
  assert.equal(previews.length, 3)
  assert.match(previews[0].src, /a\.jpg\?v=[a-f0-9]+#center$/)
  assert.equal(previews[0].width, 320)
  assert.match(previews[0].getAttribute("style")!, /2400 \/ 1600/)
  assert.ok(html.includes(other))
  for (const img of previews) {
    assert.ok(img.sizes)
    const widths = []
    for (const candidate of img.srcset.split(", ")) {
      const [src, size] = candidate.split(" ")
      const info = await sharp(await readFile(join(root, src))).metadata()
      assert.equal(info.format, "webp")
      assert.equal(size, info.width + "w")
      widths.push(info.width)
    }
    assert.ok(widths.length >= 2)
    assert.ok(widths[0] >= 640 && widths[1] > widths[0] && widths[1] <= 2400)
  }
  await optimizeArticleImages(root)
  assert.equal(await readFile(file, "utf8"), html)
})

test("不足 256 KiB 且只能生成一档预览时保留原图和占位比例", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "hb-small-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, "images"))
  await sharp({ create: { width: 900, height: 600, channels: 3, background: "#38546a" } }).toFile(
    join(root, "images/a.jpg"),
  )
  const file = join(root, "index.html")
  await writeFile(file, '<article><img src="/images/a.jpg" width="300"></article>')
  await optimizeArticleImages(root)
  const html = await readFile(file, "utf8")
  assert.match(html, /aspect-ratio: auto 900 \/ 600/)
  assert.doesNotMatch(html, /srcset|data-hb-preview/)
})
