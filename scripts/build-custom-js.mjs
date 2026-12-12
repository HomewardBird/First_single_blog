/* 构建 quartz/static/custom.js
 *
 * 取代原来直接调用 esbuild 命令行的写法，构建参数保持一致，只多做一件事：
 * 给按需加载的 lightbox.js / egg.js 生成版本号。
 *
 * 这两个脚本的文件名不带内容哈希，线上返回的浏览器缓存时间又比较长。
 * 这里把它们的文件内容做哈希，注入到源码的 __HB_LAZY_REV__ 常量里，
 * 源码用它拼出 ?v=<哈希>。文件一变，地址就变，浏览器缓存和 Service Worker
 * 缓存会自动失效，不需要手动改版本号。
 *
 * 使用：npm run custom-js:build（npm run site:build 会自动调用）
 */
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import path from "node:path"
import { build } from "esbuild"

const root = process.cwd()
const staticDir = path.join(root, "quartz", "static")
const entry = path.join(root, "quartz", "static-src", "custom", "index.js")

// 顺序参与哈希计算，调整顺序会改变版本号，但不影响正确性。
const lazyScripts = ["lightbox.js", "egg.js"]

const hash = createHash("sha256")
for (const name of lazyScripts) {
  hash.update(name)
  hash.update(readFileSync(path.join(staticDir, name)))
}
const rev = hash.digest("hex").slice(0, 10)

await build({
  entryPoints: [entry],
  outfile: path.join(staticDir, "custom.js"),
  bundle: true,
  format: "iife",
  target: "es2020",
  platform: "browser",
  charset: "utf8",
  legalComments: "none",
  logLevel: "warning",
  define: {
    __HB_LAZY_REV__: JSON.stringify(rev),
  },
})

console.log(`custom.js built, lazy script revision ${rev}`)
