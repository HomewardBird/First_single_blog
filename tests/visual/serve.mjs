import http from "node:http"
import fs from "node:fs"
import path from "node:path"
import { spawnSync } from "node:child_process"

const root = path.join(process.cwd(), "public")
const readOnly = process.argv.includes("--read-only")
const port = Number(process.env.PORT || (readOnly ? 4174 : 4173))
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

function resolveOriginal(srcAbs) {
  const m = srcAbs.match(/^(.*).cover.webp$/)
  if (!m) return srcAbs
  const dir = path.dirname(srcAbs)
  const stem = path.basename(m[1])
  const hits = fs.readdirSync(dir).filter(
    (f) => f.startsWith(stem + ".") && f !== stem + ".cover.webp" && !f.endsWith(".cover.webp"),
  )
  return hits.length ? path.join(dir, hits[0]) : srcAbs
}

function cropCover(data) {  const y = Math.min(1, Math.max(0, Number(data.y) || 0.5))
  const srcRel = String(data.cover || "")
  const filePath = String(data.filePath || "")
  if (!srcRel.startsWith("/") || !filePath.endsWith(".md")) throw new Error("bad input")
  const srcAbs = resolveOriginal(path.join(process.cwd(), "content", srcRel.slice(1)))
  if (!fs.existsSync(srcAbs)) throw new Error("source image not found: " + srcRel)
  const dir = path.dirname(srcAbs)
  const base = path.basename(srcAbs, path.extname(srcAbs))
  const name = base + ".cover.webp"
  const outAbs = path.join(dir, name)
  const vf =
    "scale=1200:-2,crop=1200:min(ih\\,800):0:(ih-min(ih\\,800))*" + y.toFixed(4)
  const r = spawnSync(
    "ffmpeg",
    ["-y", "-hide_banner", "-loglevel", "error", "-i", srcAbs, "-vf", vf, "-c:v", "libwebp", "-quality", "82", outAbs],
    { windowsHide: true },
  )
  if (r.status !== 0) throw new Error("ffmpeg failed: " + String(r.stderr || "").slice(0, 300))
  const pubDir = path.join(root, path.dirname(srcRel).slice(1))
  fs.mkdirSync(pubDir, { recursive: true })
  fs.copyFileSync(outAbs, path.join(pubDir, name))
  const mdPath = path.join(process.cwd(), "content", filePath)
  let md = fs.readFileSync(mdPath, "utf8")
  const ref = 'cover: "[[' + name + ']]"'
  if (/^cover:.*$/m.test(md)) md = md.replace(/^cover:.*$/m, ref)
  else md = md.replace(/^---\r?\n/, "---\n" + ref + "\n")
  fs.writeFileSync(mdPath, md)
  return { name }
}

import os from "node:os"

function git(args, extraEnv) {
  const r = spawnSync("git", args, {
    cwd: process.cwd(),
    encoding: "utf8",
    windowsHide: true,
    env: Object.assign({}, process.env, extraEnv || {}),
  })
  if (r.status !== 0) {
    const msg = String((r.stderr || "") + (r.stdout || "")).trim().slice(0, 800)
    throw new Error("git " + args.join(" ") + " 失败: " + msg)
  }
  return String(r.stdout || "")
}

function gitSoft(args) {
  const r = spawnSync("git", args, { cwd: process.cwd(), encoding: "utf8", windowsHide: true })
  return { status: r.status, out: String(r.stdout || ""), err: String(r.stderr || "") }
}

const EDITOR_NOOP = 'const fs=require("node:fs");process.exit(0)'
const EDITOR_SEQ = `const fs=require("node:fs");
const p=process.argv[2];
const hashes=(process.env.HB_SQUASH_HASHES||"").split(",").filter(Boolean);
const target=(process.env.HB_SQUASH_TARGET||"").trim();
const cmd=process.env.HB_SQUASH_MODE==="squash"?"squash":"fixup";
const match=(a,b)=>a&&b&&(a===b||a.startsWith(b)||b.startsWith(a));
const lines=fs.readFileSync(p,"utf8").split(/\\r?\\n/);
const out=lines.map((line)=>{
  const m=/^(pick|p)\\s+([0-9a-f]+)\\s/.exec(line);
  if(!m) return line;
  if(match(m[2],target)) return line;
  if(hashes.some((h)=>match(m[2],h))) return line.replace(/^(pick|p)\\s/, cmd+" ");
  return line;
});
fs.writeFileSync(p,out.join("\\n"));`

function makeEditorScripts() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hb-git-"))
  const seq = path.join(dir, "seq.js")
  const noop = path.join(dir, "noop.js")
  fs.writeFileSync(seq, EDITOR_SEQ)
  fs.writeFileSync(noop, EDITOR_NOOP)
  return { dir, seq, noop }
}

function editorCmd(file) {
  return '"' + process.execPath + '" "' + file + '"'
}

function gitLogInfo() {
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]).trim()
  const dirty = gitSoft(["status", "--porcelain"]).out.trim().length > 0
  let remoteHead = ""
  const rr = gitSoft(["rev-parse", "--verify", "refs/remotes/origin/" + branch])
  if (rr.status === 0) remoteHead = rr.out.trim()
  const raw = git(["log", "-n", "60", "--format=%H%x1f%h%x1f%at%x1f%s"])
  const commits = raw
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [hash, short, at, subject] = line.split("\x1f")
      let pushed = false
      if (remoteHead) {
        pushed = gitSoft(["merge-base", "--is-ancestor", hash, remoteHead]).status === 0
      }
      return { hash, short, time: Number(at) * 1000, subject, pushed }
    })
  return { branch, dirty, remoteHead, head: git(["rev-parse", "HEAD"]).trim(), commits }
}

function isAncestor(a, b) {
  return gitSoft(["merge-base", "--is-ancestor", a, b]).status === 0
}

function gitSquash(data) {
  const commits = [...new Set((data.commits || []).map(String))].filter((h) => /^[0-9a-f]{7,40}$/.test(h))
  const target = String(data.target || "")
  const mode = data.mode === "squash" ? "squash" : "fixup"
  const push = data.push === true
  if (commits.length < 2) throw new Error("至少选择两个提交")
  if (!commits.includes(target)) throw new Error("「合并到」的提交必须在所选提交里")
  if (gitSoft(["status", "--porcelain"]).out.trim()) {
    throw new Error("工作区有未提交的修改，请先提交或暂存后再合并")
  }
  for (const h of commits) {
    if (gitSoft(["rev-parse", "--verify", h + "^{commit}"]).status !== 0) throw new Error("提交不存在: " + h)
    if (!isAncestor(h, "HEAD")) throw new Error("提交不在当前分支上: " + h)
  }
  if (commits.some((h) => h !== target && !isAncestor(target, h))) {
    throw new Error("「合并到」的提交必须比其它选中的提交更早（是它们的祖先）")
  }
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]).trim()
  let backup = "backup-squash-" + new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)
  for (let n = 2; gitSoft(["rev-parse", "--verify", "refs/heads/" + backup]).status === 0; n++) {
    backup = backup.replace(/-(\d+)$/, "") + "-" + n
  }
  git(["branch", backup, "HEAD"])
  const treeBefore = git(["rev-parse", "HEAD^{tree}"]).trim()
  const editors = makeEditorScripts()
  const env = {
    GIT_SEQUENCE_EDITOR: editorCmd(editors.seq),
    GIT_EDITOR: editorCmd(editors.noop),
    HB_SQUASH_HASHES: commits.join(","),
    HB_SQUASH_TARGET: target,
    HB_SQUASH_MODE: mode,
  }
  const parent = gitSoft(["rev-parse", target + "^"])
  const rebaseArgs = parent.status === 0 ? ["rebase", "-i", parent.out.trim()] : ["rebase", "-i", "--root"]
  let rebaseOk = false
  let rebaseErr = ""
  try {
    git(rebaseArgs, env)
    rebaseOk = true
  } catch (e) {
    rebaseErr = String(e.message || e)
    gitSoft(["rebase", "--abort"])
    gitSoft(["reset", "--hard", backup])
  }
  try {
    fs.rmSync(editors.dir, { recursive: true, force: true })
  } catch (e) {}
  if (!rebaseOk) throw new Error("合并失败，已回滚到 " + backup + "。\n" + rebaseErr)
  const treeAfter = git(["rev-parse", "HEAD^{tree}"]).trim()
  if (treeAfter !== treeBefore) {
    gitSoft(["reset", "--hard", backup])
    throw new Error("合并后内容发生变化（不应发生），已回滚到 " + backup)
  }
  const newHead = git(["rev-parse", "HEAD"]).trim()
  let pushed = false
  let pushError = ""
  if (push) {
    const r = gitSoft(["push", "--force-with-lease", "origin", branch])
    pushed = r.status === 0
    if (!pushed) pushError = (r.err || r.out).trim().slice(0, 500)
  }
  return { ok: true, newHead, backup, pushed, pushError, log: gitLogInfo() }
}

function gitRestore(data) {
  const backup = String(data.backup || "").trim()
  if (!/^backup-squash-[0-9T-]+$/.test(backup)) throw new Error("无效的备份分支名")
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]).trim()
  git(["reset", "--hard", backup])
  let pushed = false
  let pushError = ""
  if (data.push === true) {
    const r = gitSoft(["push", "--force-with-lease", "origin", branch])
    pushed = r.status === 0
    if (!pushed) pushError = (r.err || r.out).trim().slice(0, 500)
  }
  return { ok: true, pushed, pushError, log: gitLogInfo() }
}

function gitBranchesInfo() {
  const current = git(["rev-parse", "--abbrev-ref", "HEAD"]).trim()
  const raw = git([
    "for-each-ref",
    "--sort=-committerdate",
    "--format=%(refname:short)<<<%(objectname:short)<<<%(committerdate:unix)<<<%(contents:subject)",
    "refs/heads",
  ])
  const branches = raw
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [name, short, at, subject] = line.split("<<<")
      return {
        name,
        short,
        time: Number(at) * 1000,
        subject,
        current: name === current,
        backup: /^backup-squash-/.test(name),
      }
    })
  return { current, branches }
}

function gitBranchDelete(data) {
  const name = String(data.branch || "").trim()
  if (!/^[A-Za-z0-9._\/-]+$/.test(name) || name.startsWith("-")) throw new Error("无效的分支名")
  const current = git(["rev-parse", "--abbrev-ref", "HEAD"]).trim()
  if (name === current) throw new Error("不能删除当前所在的分支")
  if (gitSoft(["rev-parse", "--verify", "refs/heads/" + name]).status !== 0) {
    throw new Error("分支不存在: " + name)
  }
  git(["branch", "-D", name])
  return { ok: true, branches: gitBranchesInfo() }
}

http
  .createServer((req, res) => {
    let url
    try {
      url = decodeURIComponent(req.url.split("?")[0])
    } catch {
      res.writeHead(400)
      res.end()
      return
    }
    if (url.includes("\\") || url.includes("\0") || url.split("/").includes("..")) {
      res.writeHead(400)
      res.end()
      return
    }
    if (readOnly && (url.startsWith("/__") || url.startsWith("/static/tools/") ||
        !["GET", "HEAD"].includes(req.method))) {
      res.writeHead(404)
      res.end()
      return
    }
    if (url === "/static/tools/cover-crop.html" || url === "/static/tools/git-squash.html") {
      send(res, path.join(process.cwd(), "quartz", url))
      return
    }
    if (req.method === "POST" && url === "/__cover-crop") {
      let body = ""
      req.on("data", (c) => (body += c))
      req.on("end", () => {
        try {
          const out = cropCover(JSON.parse(body))
          res.writeHead(200, { "content-type": "application/json" })
          res.end(JSON.stringify({ ok: true, name: out.name }))
        } catch (e) {
          res.writeHead(500, { "content-type": "text/plain; charset=utf-8" })
          res.end(String(e && e.message ? e.message : e))
        }
      })
      return
    }
    if (req.method === "GET" && url === "/__posts-covers") {
      const contentDir = path.join(process.cwd(), "content")
      const imgRoot = path.join(contentDir, "images")
      const byName = {}
      const walkImgs = (dir) => {
        if (!fs.existsSync(dir)) return
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, ent.name)
          if (ent.isDirectory()) walkImgs(p)
          else if (ent.isFile()) {
            const name = ent.name.toLowerCase()
            if (!byName[name]) byName[name] = p
          }
        }
      }
      walkImgs(imgRoot)
      const out = []
      const walkMd = (dir) => {
        if (!fs.existsSync(dir)) return
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, ent.name)
          if (ent.isDirectory()) {
            if (ent.name.startsWith(".")) continue
            walkMd(p)
          } else if (ent.isFile() && ent.name.toLowerCase().endsWith(".md")) {
            const text = fs.readFileSync(p, "utf8")
            const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
            if (!fm) continue
            const body = fm[1]
            const coverM = /^cover:\s*(.+)$/m.exec(body)
            if (!coverM) continue
            let raw = coverM[1].trim().replace(/^["']|["']$/g, "")
            const wiki = /^!?\[\[([^\]|]+)(?:\|[^\]]*)?\]\]$/.exec(raw)
            let fileUrl = ""
            if (wiki) {
              const base = path.posix.basename(wiki[1].split("#")[0].trim()).toLowerCase()
              const hit = byName[base]
              if (hit) fileUrl = "/images/" + path.relative(imgRoot, hit).split(path.sep).join("/")
            } else if (/^(https?:)?\/\//i.test(raw)) {
              fileUrl = raw
            } else if (raw.startsWith("/")) {
              fileUrl = raw
            } else {
              const base = path.posix.basename(raw).toLowerCase()
              const hit = byName[base]
              if (hit) fileUrl = "/images/" + path.relative(imgRoot, hit).split(path.sep).join("/")
            }
            if (!fileUrl) continue
            const titleM = /^title:\s*(.+)$/m.exec(body)
            const title = titleM
              ? titleM[1].trim().replace(/^["']|["']$/g, "")
              : path.basename(p, ".md")
            out.push({
              filePath: path.relative(contentDir, p).split(path.sep).join("/"),
              title,
              cover: fileUrl,
              processed: /\.cover\.webp$/i.test(fileUrl),
            })
          }
        }
      }
      walkMd(contentDir)
      out.sort((a, b) => a.filePath.localeCompare(b.filePath, "zh"))
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" })
      res.end(JSON.stringify(out))
      return
    }
    if (req.method === "GET" && url === "/__cover-processed") {
      const imgRoot = path.join(process.cwd(), "content", "images")
      const exts = [".webp", ".png", ".jpg", ".jpeg", ".gif", ".avif"]
      const list = []
      const walk = (dir) => {
        if (!fs.existsSync(dir)) return
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, ent.name)
          if (ent.isDirectory()) walk(p)
          else if (ent.isFile() && /\.cover\.webp$/i.test(ent.name)) {
            const stem = ent.name.replace(/\.cover\.webp$/i, "")
            const orig = exts
              .map((e) => path.join(dir, stem + e))
              .find((c) => fs.existsSync(c) && !/\.cover\./.test(c))
            if (!orig) continue
            list.push({
              cover: "/" + path.relative(path.join(process.cwd(), "content"), p).split(path.sep).join("/"),
              original: "/" + path.relative(path.join(process.cwd(), "content"), orig).split(path.sep).join("/"),
              originalKB: Math.round(fs.statSync(orig).size / 1024),
              coverKB: Math.round(fs.statSync(p).size / 1024),
            })
          }
        }
      }
      walk(imgRoot)
      list.sort((a, b) => b.originalKB - a.originalKB)
      res.writeHead(200, { "content-type": "application/json" })
      res.end(JSON.stringify(list))
      return
    }
    if (req.method === "GET" && url === "/__git-branches") {
      try {
        res.writeHead(200, { "content-type": "application/json" })
        res.end(JSON.stringify(gitBranchesInfo()))
      } catch (e) {
        res.writeHead(500, { "content-type": "text/plain; charset=utf-8" })
        res.end(String(e && e.message ? e.message : e))
      }
      return
    }
    if (req.method === "POST" && url === "/__git-branch-delete") {
      let body = ""
      req.on("data", (c) => (body += c))
      req.on("end", () => {
        try {
          const out = gitBranchDelete(JSON.parse(body))
          res.writeHead(200, { "content-type": "application/json" })
          res.end(JSON.stringify(out))
        } catch (e) {
          res.writeHead(500, { "content-type": "text/plain; charset=utf-8" })
          res.end(String(e && e.message ? e.message : e))
        }
      })
      return
    }
    if (req.method === "GET" && url === "/__git-log") {
      try {
        res.writeHead(200, { "content-type": "application/json" })
        res.end(JSON.stringify(gitLogInfo()))
      } catch (e) {
        res.writeHead(500, { "content-type": "text/plain; charset=utf-8" })
        res.end(String(e && e.message ? e.message : e))
      }
      return
    }
    if (req.method === "POST" && url === "/__git-squash") {
      let body = ""
      req.on("data", (c) => (body += c))
      req.on("end", () => {
        try {
          const out = gitSquash(JSON.parse(body))
          res.writeHead(200, { "content-type": "application/json" })
          res.end(JSON.stringify(out))
        } catch (e) {
          res.writeHead(500, { "content-type": "text/plain; charset=utf-8" })
          res.end(String(e && e.message ? e.message : e))
        }
      })
      return
    }
    if (req.method === "POST" && url === "/__git-restore") {
      let body = ""
      req.on("data", (c) => (body += c))
      req.on("end", () => {
        try {
          const out = gitRestore(JSON.parse(body))
          res.writeHead(200, { "content-type": "application/json" })
          res.end(JSON.stringify(out))
        } catch (e) {
          res.writeHead(500, { "content-type": "text/plain; charset=utf-8" })
          res.end(String(e && e.message ? e.message : e))
        }
      })
      return
    }
    if (req.method === "GET" && url === "/__cover-orig") {
      const q = new URLSearchParams(req.url.split("?")[1] || "")
      const cover = q.get("cover") || ""
      const src = resolveOriginal(path.join(process.cwd(), "content", cover.replace(/^\//, "")))
      if (!fs.existsSync(src)) {
        res.writeHead(404); res.end("not found"); return
      }
      res.writeHead(200, { "content-type": mime[path.extname(src)] || "application/octet-stream" })
      res.end(fs.readFileSync(src))
      return
    }
    if (url.endsWith("/")) url += "index.html"
    const base = path.join(root, url)
    const hasExtension = /\.[^./]+$/.test(url)
    const candidates = hasExtension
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
