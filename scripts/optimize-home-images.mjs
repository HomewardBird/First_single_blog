import { readFile } from "node:fs/promises"
import { mediaCache, writeChanged } from "./media-cache.mjs"

const cache = mediaCache("头图")
// 手机沿用原来的横幅构图，覆盖 430px 宽、3 倍像素密度的屏幕。
for (const theme of ["light", "dark"]) {
  const source = await readFile(`quartz/static/${theme}.webp`)
  const data = await cache.webp(theme, source, 1320, { quality: 85, effort: 6 })
  await writeChanged(`quartz/static/hero-mobile-${theme}.webp`, data)
}
cache.report()
