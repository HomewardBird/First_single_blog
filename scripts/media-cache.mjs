// 缓存放在 public 外。每个逻辑输出只保留一个版本，输入或编码参数变化即替换。
import { createHash, randomUUID } from "node:crypto"
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises"
import { join } from "node:path"
import sharp from "sharp"

export const digest = (bytes) => createHash("sha256").update(bytes).digest("hex")

export function mediaCache(group, directory = ".quartz-cache/hb-media") {
  const stats = { hits: 0, misses: 0 }
  let warned = false
  function warn(error) {
    if (!warned) console.warn("媒体缓存不可用，继续构建", error.message)
    warned = true
  }
  async function get(slot, inputs, produce) {
    if (process.env.HB_NO_CACHE === "1" || !directory) return produce()
    const key = digest(JSON.stringify([group, inputs]))
    const file = join(directory, digest(JSON.stringify([group, slot])) + ".bin")
    try {
      const bytes = await readFile(file)
      const data = bytes.subarray(64)
      if (
        data.length &&
        bytes.toString("ascii", 0, 64) === digest(Buffer.concat([Buffer.from(key), data]))
      ) {
        stats.hits++
        return data
      }
    } catch (error) {
      if (error.code !== "ENOENT") warn(error)
    }
    stats.misses++
    const data = await produce()
    const tmp = file + "." + randomUUID()
    try {
      await mkdir(directory, { recursive: true })
      const checksum = digest(Buffer.concat([Buffer.from(key), data]))
      await writeFile(tmp, Buffer.concat([Buffer.from(checksum), data]))
      await rename(tmp, file)
    } catch (error) {
      await unlink(tmp).catch(() => {})
      warn(error)
    }
    return data
  }

  async function webp(slot, source, width, options, rotate = false) {
    return get(slot, [digest(source), sharp.versions, width, options, rotate], () => {
      const image = sharp(source)
      if (rotate) image.rotate()
      return image.resize({ width, withoutEnlargement: true }).webp(options).toBuffer()
    })
  }

  function report() {
    if (stats.hits + stats.misses)
      console.log(`[缓存] ${group} 命中 ${stats.hits}，生成 ${stats.misses}`)
  }
  return { get, webp, stats, report }
}

export async function writeChanged(file, data) {
  try {
    if ((await readFile(file)).equals(data)) return
  } catch (error) {
    if (error.code !== "ENOENT") throw error
  }
  await writeFile(file, data)
}
