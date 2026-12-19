import { statSync } from "node:fs"
import path from "node:path"
import sharp from "sharp"

const staticDir = path.join(process.cwd(), "quartz", "static")
const variants = [
  ["hero-light.webp", "hero-light-1920.webp", 1920, 88],
  ["hero-dark.webp", "hero-dark-1920.webp", 1920, 88],
  ["light.webp", "hero-light-1280.webp", 1280, 82],
  ["dark.webp", "hero-dark-1280.webp", 1280, 82],
]

for (const [sourceName, outputName, width, quality] of variants) {
  const source = path.join(staticDir, sourceName)
  const output = path.join(staticDir, outputName)
  const before = statSync(source).size

  await sharp(source)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, effort: 6 })
    .toFile(output)

  const after = statSync(output).size
  console.log(
    `${outputName}: ${(before / 1024).toFixed(0)}KB -> ${(after / 1024).toFixed(0)}KB`,
  )
}
