import http from "node:http"
import fs from "node:fs"
import path from "node:path"

const root = path.join(process.cwd(), "public")
const port = Number(process.env.PORT || 4173)
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg",
}

function send(res, file) {
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" })
      res.end("not found")
      return
    }
    res.writeHead(200, { "content-type": mime[path.extname(file)] || "application/octet-stream" })
    res.end(data)
  })
}

http
  .createServer((req, res) => {
    let url = decodeURIComponent(req.url.split("?")[0])
    if (url.endsWith("/")) url += "index.html"
    const base = path.join(root, url)
    const candidates = path.extname(url)
      ? [base]
      : [base + ".html", path.join(base, "index.html"), base]
    const tryNext = (i) => {
      if (i >= candidates.length) {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" })
        res.end("not found")
        return
      }
      fs.stat(candidates[i], (err, stat) => {
        if (!err && stat.isFile()) send(res, candidates[i])
        else tryNext(i + 1)
      })
    }
    tryNext(0)
  })
  .listen(port, "127.0.0.1", () => console.log("visual server on " + port))
