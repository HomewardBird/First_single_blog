import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { createDecipheriv } from "node:crypto"

const ENC_FILE = resolve(import.meta.dirname ?? process.cwd(), "..", "..", "GFW补充词库.txt.enc")
const PLAIN_FILE = resolve(import.meta.dirname ?? process.cwd(), "..", "..", "GFW补充词库.txt")

const STRIP_RE =
  /[\s.,，。、·•\u200B-\u200F\uFEFF\-/|\\@#$%^&*()_+={}\[\]:";'<>,?/!~`\u2000-\u206F]+/g

export function normalize(text: string): string {
  return text.normalize("NFKC").replace(STRIP_RE, "").toLowerCase()
}

export function decryptWords(encPath: string, keyHex: string): string {
  if (!/^[0-9a-fA-F]{64}$/.test(keyHex)) {
    throw new Error("BANNED_WORDS_KEY 格式错误，应为 64 位 hex 字符串")
  }
  const key = Buffer.from(keyHex, "hex")
  const buf = readFileSync(encPath)
  if (buf.length < 28) throw new Error("加密文件损坏")
  const iv = buf.subarray(0, 12)
  const tag = buf.subarray(12, 28)
  const encrypted = buf.subarray(28)
  const decipher = createDecipheriv("aes-256-gcm", key, iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf-8")
}

export function loadBannedWords(): string[] {
  const key = process.env.BANNED_WORDS_KEY
  let raw: string

  if (key && existsSync(ENC_FILE)) {
    raw = decryptWords(ENC_FILE, key)
  } else if (existsSync(PLAIN_FILE)) {
    raw = readFileSync(PLAIN_FILE, "utf-8")
  } else {
    throw new Error("请设置 BANNED_WORDS_KEY 环境变量")
  }

  const patterns = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"))
    .map((line) =>
      line.startsWith("/") && line.endsWith("/") ? line.toLowerCase() : normalize(line),
    )

  patterns.sort((a, b) => b.length - a.length)
  console.log(`📖 已加载 ${patterns.length} 个违禁词`)
  return patterns
}

export function containsBannedWord(text: string, patterns: string[]): string[] {
  const matched: string[] = []
  const normalized = normalize(text)

  for (const pattern of patterns) {
    if (pattern.startsWith("/") && pattern.endsWith("/")) {
      try {
        if (new RegExp(pattern.slice(1, -1), "i").test(normalized)) matched.push(pattern)
      } catch {
        if (normalized.includes(normalize(pattern.slice(1, -1)))) matched.push(pattern)
      }
    } else if (normalized.includes(pattern)) {
      matched.push(pattern)
    }
  }

  return matched
}

export async function graphql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const token = process.env.GH_TOKEN
  if (!token) throw new Error("GH_TOKEN 未设置")
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "blog-comment-moderator",
    },
    body: JSON.stringify({ query, variables }),
  })
  if (!response.ok) {
    throw new Error(`GitHub API 错误 (${response.status}): ${await response.text()}`)
  }
  const json = (await response.json()) as { data?: T; errors?: unknown }
  if (json.errors) throw new Error(`GraphQL 错误: ${JSON.stringify(json.errors)}`)
  return json.data as T
}

export async function githubRest(method: string, path: string, body?: unknown): Promise<Response> {
  const token = process.env.GH_TOKEN
  if (!token) throw new Error("GH_TOKEN 未设置")
  return fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "blog-comment-moderator",
    },
    body: body ? JSON.stringify(body) : undefined,
  })
}

export function getRepository(): { owner: string; name: string } {
  const repository = process.env.GITHUB_REPOSITORY ?? "HomewardBird/First_single_blog"
  const separator = repository.indexOf("/")
  if (separator <= 0 || separator === repository.length - 1) {
    throw new Error(`GITHUB_REPOSITORY 格式错误: ${repository}`)
  }
  return {
    owner: repository.slice(0, separator),
    name: repository.slice(separator + 1),
  }
}
