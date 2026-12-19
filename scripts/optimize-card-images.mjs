import { mkdirSync, readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import sharp from "sharp"

const root = process.cwd()
const contentDir = path.join(root, "content")
const imageDir = path.join(contentDir, "images")
const outputDir = path.join(root, "quartz", "static", "covers")

function markdownFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) return markdownFiles(fullPath)
    return entry.name.endsWith(".md") ? [fullPath] : []
  })
}

function imageFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) return imageFiles(fullPath)
    return entry.isFile() ? [fullPath] : []
  })
}

const imagesByName = new Map(
  imageFiles(imageDir).map((file) => [path.basename(file).toLowerCase(), file]),
)
const coverSources = new Set()

for (const markdown of markdownFiles(contentDir)) {
  const text = readFileSync(markdown, "utf8")
  const frontmatter = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? ""
  const cover = frontmatter.match(/^cover:\s*(.+)$/m)?.[1]?.trim() ?? ""
  const coverValue = cover.replace(/^["']|["']$/g, "")
  const wikiName = coverValue.match(/^\s*!?\[\[([^\]|]+)(?:\|[^\]]*)?\]\]\s*$/)?.[1]
  const name = wikiName
    ? path.posix.basename(wikiName.split("#")[0].trim())
    : coverValue
  if (!name || /^(https?:)?\/\//i.test(name) || name.startsWith("/")) continue

  const source = imagesByName.get(path.basename(name).toLowerCase())
  if (source) coverSources.add(source)
}

for (const source of coverSources) {
  const relative = path.relative(imageDir, source)
  const output = path.join(
    outputDir,
    relative.replace(/\.[^.]+$/, ".webp"),
  )
  mkdirSync(path.dirname(output), { recursive: true })
  const before = statSync(source).size

  await sharp(source)
    .resize({ width: 800, withoutEnlargement: true })
    .webp({ quality: 72, effort: 6 })
    .toFile(output)

  const after = statSync(output).size
  console.log(
    `${relative}: ${(before / 1024).toFixed(0)}KB -> ${(after / 1024).toFixed(0)}KB`,
  )
}
