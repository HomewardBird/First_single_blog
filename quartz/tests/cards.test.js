import assert from "node:assert/strict"
import test from "node:test"
import { cardPage, collectPosts, PAGE_SIZE } from "../static-src/custom/cards.mjs"

test("card markup keeps original artwork available and escapes post data", () => {
  const index = {
    "随笔/index": {},
    "随笔/post": { title: "<b>", cover: "/images/a b.webp", description: "x & y" },
    "其他/post": {},
  }
  const posts = collectPosts(index, ["随笔"])
  assert.equal(posts.length, 1)
  const html = cardPage(posts, 0, "/blog")
  assert.match(html, /src="\/blog\/static\/covers\/a b.webp"/)
  assert.match(html, /srcset="\/blog\/images\/a%20b.webp 1.5x"/)
  assert.match(html, /&lt;b&gt;/)
  assert.match(html, /x &amp; y/)
})

test("card pagination preserves order, eager limit and empty state", () => {
  const posts = Array.from({ length: PAGE_SIZE + 1 }, (_, i) => ({
    title: "post-" + i,
    url: "/" + i,
    cover: "/images/a.webp",
  }))
  const first = cardPage(posts, 0, "")
  assert.equal(first.match(/loading="eager"/g).length, 2)
  assert.equal(first.match(/loading="lazy"/g).length, PAGE_SIZE - 2)
  assert.match(first, /data-dir="prev" disabled/)
  const last = cardPage(posts, 1, "")
  assert.match(last, /data-dir="next" disabled/)
  assert.ok(last.includes("post-" + PAGE_SIZE))
  assert.match(cardPage([], 0, ""), /暂无文章/)
})
